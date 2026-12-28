'use strict';

const el = id => document.getElementById(id);
const APP_SLUG = 'quiz-buzzer';
const LANG_KEY = APP_SLUG + '.language';
const STATE_KEY = APP_SLUG + '.state';
const SCHEMA_VERSION = 1;
const RESET_GUARD_MS = 120;
const AWARD_DEBOUNCE_MS = 220;
const ZONE_LETTER_KEYS = ['a', 'l', 'q', 'p'];
const KEY_HINTS = ['A', 'L', 'Q', 'P'];
const NUMBER_LABELS = ['1', '2', '3', '4'];
const LETTER_LABELS = ['A', 'B', 'C', 'D'];
const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

const DEFAULT_STATE = () => ({
  schemaVersion: SCHEMA_VERSION,
  zoneCount: 4,
  soundOn: true,
  labelMode: 'numbers',
  orientMode: 'table',
  showDelta: true,
  wakeLock: false,
  scoreEpoch: 0,
  scores: [0, 0, 0, 0]
});

function safeStorageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function safeStorageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

function safeStorageRemove(key) {
  try { localStorage.removeItem(key); } catch {}
}

function loadState() {
  const base = DEFAULT_STATE();
  const raw = safeStorageGet(STATE_KEY);
  if (!raw) return base;
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch { return base; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base;

  const zoneCount = [2, 3, 4].includes(parsed.zoneCount) ? parsed.zoneCount : 4;
  const soundOn = typeof parsed.soundOn === 'boolean' ? parsed.soundOn : true;
  const labelMode = parsed.labelMode === 'letters' ? 'letters' : 'numbers';
  const orientMode = parsed.orientMode === 'upright' ? 'upright' : 'table';
  const showDelta = typeof parsed.showDelta === 'boolean' ? parsed.showDelta : true;
  const wakeLock = typeof parsed.wakeLock === 'boolean' ? parsed.wakeLock : false;
  const scores = Array.isArray(parsed.scores) && parsed.scores.length === 4
    ? parsed.scores.map(v => (Number.isInteger(v) && v >= 0 && v <= 99999 ? v : 0))
    : [0, 0, 0, 0];

  return {
    schemaVersion: SCHEMA_VERSION,
    zoneCount,
    soundOn,
    labelMode,
    orientMode,
    showDelta,
    wakeLock,
    scoreEpoch: Number.isSafeInteger(parsed.scoreEpoch) ? parsed.scoreEpoch : 0,
    scores
  };
}

let state = loadState();

// Round runtime state (transient, not persisted)
let winner = null;           // null or zoneIndex (0..3)
let winnerTime = 0;          // performance.now() timestamp of first lock
let guardUntil = 0;          // brief post-reset guard against accidental hold-over presses
let guardTimer = null;
let lastAwardAt = 0;
let deltas = [null, null, null, null]; // ms behind winner for each zone
let passedZones = new Set(); // zones that already yielded turn in current round
let toastTimer = null;
let undoHandler = null;
let undoScope = null;
let roundId = 0;
let clearConfirmTimer = null;
let wakeLockSentinel = null;
let wakeLockFailed = false;

function isRoundIdle() {
  return winner === null && state.scores.every(s => s === 0);
}

function activeZones() {
  if (state.zoneCount === 2) return [0, 2];
  if (state.zoneCount === 3) return [0, 2, 3];
  return [0, 1, 2, 3];
}

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function dict() {
  return messages[currentLang()] || messages.en;
}

function zoneLabel(index) {
  const active = activeZones();
  const displayPos = active.indexOf(index);
  if (displayPos === -1) return String(index + 1);
  return state.labelMode === 'letters'
    ? LETTER_LABELS[displayPos]
    : NUMBER_LABELS[displayPos];
}

// Each tab owns its live round. Only merge intentional edits into shared storage.
let memoryOnly = false;
function editState(edit) {
  function commit() {
    const latest = memoryOnly ? state : loadState();
    const changed = edit(latest);
    if (changed !== false && !memoryOnly) {
      memoryOnly = !safeStorageSet(STATE_KEY, JSON.stringify(latest));
    }
    syncScores(latest);
  }
  if (!memoryOnly && navigator.locks) {
    return navigator.locks.request(STATE_KEY, commit);
  }
  commit();
}

function savePreference(key) {
  const value = state[key];
  editState(latest => { latest[key] = value; });
}

function syncScores(latest) {
  if (state.scoreEpoch !== latest.scoreEpoch && undoScope === 'score') hideToast();
  state.scores = latest.scores;
  state.scoreEpoch = latest.scoreEpoch;
  renderBoard();
}

window.addEventListener('storage', event => {
  if (!memoryOnly && (event.key === STATE_KEY || event.key === null)) syncScores(loadState());
});

// Language setup
const language = el('language');
const helpDialog = el('helpDialog');
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
if (!choice) choice = matchLanguage(safeStorageGet(LANG_KEY));

language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  language.add(new Option(text.name, code));
}

// Show release version with Beta tag (keeping RELEASE clean for SW & tooling)
el('version').textContent = RELEASE + ' · Beta';

function hideToast() {
  const box = el('toast');
  if (toastTimer) {
    clearTimeout(toastTimer);
    toastTimer = null;
  }
  undoHandler = null;
  undoScope = null;
  if (typeof box.hidePopover === 'function') {
    try { box.hidePopover(); } catch {}
  }
  box.hidden = true;
}

function moveToast() {
  const box = el('toast');
  const parent = helpDialog.open ? helpDialog : el('srStatus').parentElement;
  if (box.parentElement !== parent) parent.append(box);
  if (!box.hidden && typeof box.showPopover === 'function') {
    try { box.showPopover(); } catch {}
  }
}

function showToast(text, onUndo, scope = 'score') {
  const box = el('toast');
  const label = el('toastText');
  const undoBtn = el('toastUndo');
  if (toastTimer) clearTimeout(toastTimer);
  label.textContent = text;
  undoHandler = typeof onUndo === 'function' ? onUndo : null;
  undoScope = undoHandler ? scope : null;
  undoBtn.hidden = !undoHandler;
  box.hidden = false;
  moveToast();
  toastTimer = setTimeout(hideToast, undoHandler ? 4200 : 1800);
}

function announce(text) {
  const live = el('srStatus');
  live.textContent = '';
  requestAnimationFrame(() => { live.textContent = text; });
}

function formatText(template, vars) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

function renderZone(index) {
  const btn = el('zone' + index);
  const t = dict();
  const label = zoneLabel(index);
  const badge = el('badge' + index);
  const scoreEl = el('score' + index);
  const stateEl = el('state' + index);
  const deltaEl = el('delta' + index);
  const keyHint = el('keyHint' + index);
  const chimeChip = el('chime' + index);

  const active = activeZones();
  const displayPos = active.indexOf(index);
  const visible = displayPos !== -1;

  badge.textContent = label;
  keyHint.textContent = visible ? KEY_HINTS[index] + ' · ' + (displayPos + 1) : KEY_HINTS[index];
  scoreEl.textContent = String(state.scores[index]);

  if (chimeChip) {
    chimeChip.textContent = visible ? label : NUMBER_LABELS[index];
    chimeChip.hidden = !visible;
  }

  let status = 'ready';
  let statusText = t.tapToBuzz;
  let deltaText = '\u00a0';

  const inGuard = winner === null && performance.now() < guardUntil;
  if (inGuard) {
    status = 'cooldown';
    statusText = t.guardWait;
  } else if (winner === index) {
    status = 'winner';
    statusText = t.firstPlace;
    deltaText = deltas[index] !== null ? '+' + deltas[index] + ' ms' : '0 ms';
  } else if (winner !== null) {
    if (passedZones.has(index)) {
      status = 'passed';
      statusText = t.lockedState;
      deltaText = deltas[index] !== null && state.showDelta ? '+' + deltas[index] + ' ms' : '\u00a0';
    } else if (deltas[index] !== null && state.showDelta) {
      status = 'late';
      statusText = t.lockedState;
      deltaText = '+' + deltas[index] + ' ms';
    } else {
      status = 'locked';
      statusText = t.lockedState;
      deltaText = '\u00a0';
    }
  }

  btn.dataset.status = status;
  btn.setAttribute('aria-label', formatText(t.zoneAria, { zone: label, status: statusText, score: state.scores[index] }));
  stateEl.textContent = statusText;
  deltaEl.textContent = deltaText;
}

function nextRunnerUp() {
  if (winner === null) return null;
  let best = null;
  let bestDelta = Infinity;
  for (const idx of activeZones()) {
    if (idx === winner || passedZones.has(idx)) continue;
    const d = deltas[idx];
    if (d !== null && d < bestDelta) {
      bestDelta = d;
      best = idx;
    }
  }
  return best;
}

function updateWakeLockUI() {
  const toggle = el('wakeLockToggle');
  const note = el('wakeLockNote');
  const t = dict();
  if (!wakeLockSupported) {
    state.wakeLock = false;
    toggle.checked = false;
    toggle.disabled = true;
    if (note) note.textContent = t.wakeLockUnsupported;
    return;
  }
  toggle.disabled = false;
  toggle.checked = state.wakeLock;
  if (note) note.textContent = wakeLockFailed ? t.wakeLockUnsupported : t.audioNote;
}

function renderBoard() {
  const t = dict();
  const app = el('app');
  const board = el('board');
  app.dataset.count = String(state.zoneCount);
  app.dataset.state = winner === null ? 'ready' : 'locked';
  board.dataset.count = String(state.zoneCount);
  board.dataset.rotate = state.orientMode;

  for (let i = 0; i < 4; i++) renderZone(i);

  for (const n of [2, 3, 4]) {
    const seg = el('count' + n);
    seg.setAttribute('aria-pressed', String(state.zoneCount === n));
  }

  const awardBtn = el('award');
  awardBtn.disabled = winner === null;
  awardBtn.setAttribute('aria-label',
    winner === null
      ? t.awardAriaDisabled
      : formatText(t.awardAria, { zone: zoneLabel(winner) })
  );
  el('awardText').textContent = winner === null ? '+1' : '+1 · ' + zoneLabel(winner);

  const runnerUp = nextRunnerUp();
  const passBtn = el('passBtn');
  passBtn.hidden = runnerUp === null;
  if (runnerUp !== null) {
    const nextLabel = zoneLabel(runnerUp);
    el('passText').textContent = formatText(t.passBtn, { zone: nextLabel });
    passBtn.setAttribute('aria-label', formatText(t.passAria, { zone: nextLabel }));
  }

  const resetBtn = el('reset');
  resetBtn.dataset.active = String(winner !== null);
  el('resetText').textContent = winner === null ? t.resetRound : t.nextRound;
  resetBtn.setAttribute('aria-label', winner === null ? t.resetRound : t.nextRound);

  const soundBtn = el('soundToggle');
  soundBtn.setAttribute('aria-pressed', String(state.soundOn));
  soundBtn.setAttribute('aria-label', state.soundOn ? t.soundOn : t.soundOff);
  el('soundIconOn').hidden = !state.soundOn;
  el('soundIconOff').hidden = state.soundOn;

  el('labelMode').value = state.labelMode;
  el('orientMode').value = state.orientMode;
  el('showDelta').checked = state.showDelta;
  updateWakeLockUI();
}

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle;

  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';

  el('language').setAttribute('aria-label', t.language);
  el('help').setAttribute('aria-label', t.help);
  el('close').setAttribute('aria-label', t.close);
  el('hostConsole').setAttribute('aria-label', t.hostControls);
  el('countGroup').setAttribute('aria-label', t.zoneCountLabel);

  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }

  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: APP_SLUG, v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }

  const other = el('moreApps');
  if (other) {
    other.setAttribute('aria-label', t.otherAppsAria);
  }

  renderBoard();
}

function triggerBuzz(zoneIndex, eventTime) {
  if (!activeZones().includes(zoneIndex)) return;
  const now = performance.now();

  // Brief post-reset guard stops fingers held down from accidental false trigger
  if (winner === null && now < guardUntil) return;

  if (winner === null) {
    winner = zoneIndex;
    winnerTime = typeof eventTime === 'number' && eventTime > 0 && eventTime <= now + 50
      ? eventTime
      : now;
    deltas = [null, null, null, null];
    passedZones.clear();
    if (state.soundOn && typeof BuzzerAudio !== 'undefined') {
      BuzzerAudio.playWin(zoneIndex);
    }
    if (navigator.vibrate) {
      try { navigator.vibrate(28); } catch {}
    }
    renderBoard();
    announce(formatText(dict().announceWinner, { zone: zoneLabel(zoneIndex) }));
    return;
  }

  // Subsequent presses by other players record millisecond gap without overriding winner
  if (zoneIndex !== winner && !passedZones.has(zoneIndex) && deltas[zoneIndex] === null) {
    const pressTime = typeof eventTime === 'number' && eventTime >= winnerTime && eventTime <= now + 50
      ? eventTime
      : now;
    deltas[zoneIndex] = Math.max(1, Math.round(pressTime - winnerTime));
    renderBoard();
  }
}

function resetRound(playSound = true) {
  roundId++;
  if (undoScope === 'pass') hideToast();
  const now = performance.now();
  winner = null;
  winnerTime = 0;
  deltas = [null, null, null, null];
  passedZones.clear();
  guardUntil = now + RESET_GUARD_MS;

  if (guardTimer) clearTimeout(guardTimer);
  guardTimer = setTimeout(() => {
    guardTimer = null;
    if (winner === null) renderBoard();
  }, RESET_GUARD_MS + 10);

  if (playSound && state.soundOn && typeof BuzzerAudio !== 'undefined') {
    BuzzerAudio.playReset();
  }
  renderBoard();
  announce(dict().announceReady);
}

function passToRunnerUp() {
  const next = nextRunnerUp();
  if (next === null) return;
  const prevWinner = winner;
  const passRound = roundId;
  const prevPassed = new Set(passedZones);
  passedZones.add(prevWinner);
  winner = next;
  if (state.soundOn && typeof BuzzerAudio !== 'undefined') {
    BuzzerAudio.playWin(next);
  }
  renderBoard();
  const label = zoneLabel(next);
  announce(formatText(dict().passedToast, { zone: label }));
  showToast(formatText(dict().passedToast, { zone: label }), () => {
    if (roundId !== passRound) return;
    winner = prevWinner;
    passedZones = prevPassed;
    renderBoard();
    const message = passedZones.size ? dict().passedToast : dict().announceWinner;
    announce(formatText(message, { zone: zoneLabel(winner) }));
  }, 'pass');
}

function awardWinner() {
  if (winner === null) return;
  const now = performance.now();
  if (lastAwardAt && now - lastAwardAt < AWARD_DEBOUNCE_MS) return;
  lastAwardAt = now;

  const target = winner;
  if (state.soundOn && typeof BuzzerAudio !== 'undefined') {
    BuzzerAudio.playAward();
  }
  const label = zoneLabel(target);
  resetRound(false);
  const nextRound = roundId;
  editState(latest => {
    const epoch = latest.scoreEpoch;
    const added = latest.scores[target] < 99999;
    if (added) latest.scores[target]++;
    if (roundId !== nextRound || undoScope === 'pass') return;
    showToast(formatText(dict().awardedToast, { zone: label, score: latest.scores[target] }), added ? () => {
      lastAwardAt = 0;
      editState(current => {
        if (current.scoreEpoch !== epoch || !current.scores[target]) return false;
        current.scores[target]--;
      });
    } : null);
  });
}

function setZoneCount(nextCount) {
  if (![2, 3, 4].includes(nextCount) || state.zoneCount === nextCount) return;
  state.zoneCount = nextCount;
  savePreference('zoneCount');
  resetRound(false);
}

function hideClearConfirm() {
  if (clearConfirmTimer) {
    clearTimeout(clearConfirmTimer);
    clearConfirmTimer = null;
  }
  el('confirmClearScores').hidden = true;
  el('clearScores').hidden = false;
}

async function syncWakeLock() {
  if (!wakeLockSupported) {
    state.wakeLock = false;
    updateWakeLockUI();
    return;
  }
  if (!state.wakeLock) {
    wakeLockFailed = false;
    if (wakeLockSentinel) {
      const current = wakeLockSentinel;
      wakeLockSentinel = null;
      await current.release().catch(() => {});
    }
    updateWakeLockUI();
    return;
  }
  if (document.visibilityState !== 'visible') {
    updateWakeLockUI();
    return;
  }
  try {
    wakeLockSentinel = await navigator.wakeLock.request('screen');
    wakeLockFailed = false;
    wakeLockSentinel.addEventListener('release', () => {
      wakeLockSentinel = null;
    });
  } catch {
    wakeLockSentinel = null;
    wakeLockFailed = true;
    state.wakeLock = false;
    savePreference('wakeLock');
  }
  updateWakeLockUI();
}

async function shareApp() {
  const t = dict();
  const url = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/' + APP_SLUG + '/'
    : location.origin + location.pathname;

  if (navigator.share) {
    try {
      await navigator.share({ title: t.appTitle, text: t.shareText, url });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      showToast(t.copiedToast);
      return;
    }
  } catch {}
  const field = document.createElement('textarea');
  field.value = url;
  field.readOnly = true;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  helpDialog.append(field);
  field.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch {}
  field.remove();
  el('shareBtn').focus({ preventScroll: true });
  showToast(copied ? t.copiedToast : url);
}

// Wire controls
for (let i = 0; i < 4; i++) {
  const btn = el('zone' + i);
  btn.addEventListener('pointerdown', event => {
    if (event.button > 0) return;
    triggerBuzz(i, performance.now());
  });
  // Support assistive click / keyboard activation without double firing after pointerdown
  btn.addEventListener('click', event => {
    if (event.detail === 0) triggerBuzz(i, performance.now());
  });
  const chime = el('chime' + i);
  chime.onclick = () => {
    if (typeof BuzzerAudio !== 'undefined') BuzzerAudio.playWin(i);
  };
}

for (const n of [2, 3, 4]) {
  el('count' + n).onclick = () => setZoneCount(n);
}

el('award').onclick = awardWinner;
el('passBtn').onclick = passToRunnerUp;
el('reset').onclick = () => resetRound(true);

el('soundToggle').onclick = () => {
  state.soundOn = !state.soundOn;
  savePreference('soundOn');
  if (!state.soundOn && typeof BuzzerAudio !== 'undefined') BuzzerAudio.suspend();
  renderBoard();
};

el('labelMode').onchange = event => {
  state.labelMode = event.target.value === 'letters' ? 'letters' : 'numbers';
  savePreference('labelMode');
  renderBoard();
};

el('orientMode').onchange = event => {
  state.orientMode = event.target.value === 'upright' ? 'upright' : 'table';
  savePreference('orientMode');
  renderBoard();
};

el('showDelta').onchange = event => {
  state.showDelta = Boolean(event.target.checked);
  savePreference('showDelta');
  renderBoard();
};

el('wakeLockToggle').onchange = event => {
  state.wakeLock = Boolean(event.target.checked);
  savePreference('wakeLock');
  syncWakeLock();
};

el('clearScores').onclick = () => {
  if (state.scores.every(s => s === 0)) {
    showToast(dict().scoresAlreadyZero);
    return;
  }
  el('clearScores').hidden = true;
  el('confirmClearScores').hidden = false;
  if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
  clearConfirmTimer = setTimeout(hideClearConfirm, 5000);
};

el('confirmClearScores').onclick = () => {
  hideClearConfirm();
  editState(latest => {
    const backup = latest.scores.slice();
    latest.scores = [0, 0, 0, 0];
    const epoch = ++latest.scoreEpoch;
    syncScores(latest);
    showToast(dict().scoresCleared, () => {
      editState(current => {
        if (current.scoreEpoch !== epoch) return false;
        current.scores = current.scores.map((n, i) => Math.min(99999, n + backup[i]));
      });
    });
  });
};

el('toastUndo').onclick = () => {
  const fn = undoHandler;
  hideToast();
  if (fn) fn();
};

el('shareBtn').onclick = shareApp;

language.onchange = () => {
  choice = matchLanguage(language.value);
  if (choice) safeStorageSet(LANG_KEY, choice);
  else safeStorageRemove(LANG_KEY);
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

el('help').onclick = () => {
  hideClearConfirm();
  helpDialog.showModal();
  moveToast();
};

helpDialog.addEventListener('close', () => {
  hideClearConfirm();
  moveToast();
});

// Keyboard shortcuts
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const targetTag = event.target?.tagName?.toLowerCase();
  const inForm = targetTag === 'select' || targetTag === 'input' || targetTag === 'textarea';

  if (event.key === '?' && !helpDialog.open && !inForm) {
    event.preventDefault();
    el('help').click();
    return;
  }

  if (helpDialog.open || inForm) return;

  const lower = event.key.toLowerCase();
  if (event.target === el('toastUndo') && (lower === 'enter' || lower === ' ')) return;
  const inBoard = Boolean(event.target?.closest?.('#board'));
  if (lower === ' ' || (lower === 'enter' && (targetTag !== 'button' || inBoard || winner !== null))) {
    event.preventDefault();
    if (!event.repeat) resetRound(true);
    return;
  }

  if (event.repeat) return;

  // Dynamic 1–4 mapping follows currently active zones (2-zone: 1→zone0, 2→zone2; 3-zone: 1→zone0, 2→zone2, 3→zone3)
  if (lower >= '1' && lower <= '4') {
    const active = activeZones();
    const mapped = active[Number(lower) - 1];
    if (mapped !== undefined) {
      event.preventDefault();
      triggerBuzz(mapped, performance.now());
    }
    return;
  }

  // Letter keys stay bound to physical seat positions (A / L / Q / P)
  const letterIdx = ZONE_LETTER_KEYS.indexOf(lower);
  if (letterIdx !== -1 && activeZones().includes(letterIdx)) {
    event.preventDefault();
    triggerBuzz(letterIdx, performance.now());
  }
});

// Lifecycle hygiene (release audio & re-acquire wake lock when returning)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    if (typeof BuzzerAudio !== 'undefined') BuzzerAudio.suspend();
  } else {
    syncWakeLock();
  }
});

window.addEventListener('pagehide', () => {
  if (typeof BuzzerAudio !== 'undefined') BuzzerAudio.close();
});

// Global error escape hatch
function showCrashBanner() {
  const bar = el('crashBar');
  if (bar) bar.hidden = false;
}
window.addEventListener('error', showCrashBanner);
window.addEventListener('unhandledrejection', showCrashBanner);
el('crashRecover').onclick = () => {
  safeStorageRemove(STATE_KEY);
  safeStorageRemove(LANG_KEY);
  state = DEFAULT_STATE();
  roundId++;
  choice = null;
  winner = null;
  winnerTime = 0;
  deltas = [null, null, null, null];
  passedZones.clear();
  const bar = el('crashBar');
  if (bar) bar.hidden = true;
  translate();
  showToast(dict().announceReady);
};

translate();
syncWakeLock();
