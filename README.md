# Quiz Buzzer

Live site: [https://peterkuo.github.io/quiz-buzzer/](https://peterkuo.github.io/quiz-buzzer/) · [All apps](https://peterkuo.github.io/webApps/)

A tactile, zero-dependency tabletop quiz buzzer for phones, tablets, and desktop browsers. Place one device flat on the table, choose **2**, **3**, or **4** high-contrast zones, and let players race to buzz in first with millisecond lockout and distinct synthesized chimes.

> **`v003 · Beta`** includes round-specific pass undo and shared score updates.

## Features

- **2 / 3 / 4 tactile zones**: Switch between 2, 3, or 4 zones inside **?** Preferences (kept off the main play bar to prevent accidental taps during play). Top-row zones rotate 180° to face opposite players (or toggle all upright for projectors and laptops inside **?**).
- **Millisecond first-press lockout**: Uses `pointerdown` and `performance.now()` with multi-touch support so the first press locks instantly, lights up, and ignores accidental bounces. Subsequent presses show how many milliseconds behind (`+XXX ms`) without overriding the winner.
- **Distinct Web Audio chimes**: Four offline synthesized desk-bell tones (no external audio files, zero silent keep-alive loops). Includes a one-tap mute button and chime preview inside **?**.
- **One-tap scoring, runner-up pass & host reset**: Tap **+1** to award a point to the current winner and immediately start the next round (with Undo toast). If the first player misses, tap **→** to pass the turn to the runner-up (with Undo), or tap **Reset / Next round** (`Space` / `Enter`). A brief 120 ms post-reset guard prevents accidental hold-over triggers.
- **Reset all scores safely**: Inside **?**, clearing scores uses a two-step confirmation plus Undo.
- **Undo scope**: A pass can only be undone in its own round. Undoing a point leaves the current winner in place. Tabs share saved points, but each tab runs its own live round. Use one tab for scoring in browsers without Web Locks.
- **Desktop keyboard shortcuts**: `A / L / Q / P` (or `1–4`) to buzz, `Space` / `Enter` to reset, `?` for Help, `Esc` to close, `Ctrl+S` / `⌘S` to download the offline HTML.
- **Screen Wake Lock (optional)**: Uses the standard Screen Wake Lock API when enabled inside **?**; never uses silent audio loops.
- **18 languages**: English default with full UI translations including RTL Arabic (`ar`).

## Privacy & page views

All buzzing, scoring, and preferences stay locally in your browser (`localStorage` with schema validation and safe fallback). Nothing is uploaded.

On the official GitHub Pages site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/quiz-buzzer/` using a fixed title and a random cache buster. URL parameters, fragments, scores, and actions are never sent. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for updates each time you open or reload the page. An installed Home Screen app keeps a separate copy and updates only when you choose **? → Check for updates and install**. Both modes work offline after the first online visit.

Save the current version as a portable single HTML file via `Ctrl+S`, `⌘S`, or **? → Download offline HTML**. The saved HTML never auto-updates.

- **iPhone / iPad**: Open in Safari, tap **Share** → **Add to Home Screen** → **Add**.
- **Android**: Open in Chrome, tap **⋮** → **Install** or **Add to Home screen**.

## Version history

Open **? → Version history** while online to open or download older published single-file versions without affecting your current app. `v001` is the first release, so `history/index.json` starts as `[]`.

## Limitations

- Audio may be muted if your device hardware silent switch is enabled or the screen is locked.
- Screen Wake Lock depends on browser and OS support.
- First-press timing relies on browser pointer events delivered by your device screen.

## Development

Use Node.js 22.15+ or 24+ and Git from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/state-test.mjs
node tools/preview.mjs
```

After release authorization on a clean `main` branch, publish with `node tools/publish.mjs` (or from `webapp-kit`, `node tools/publish-app.mjs quiz-buzzer --publish --queue`).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Knowledge](docs/KNOWLEDGE.md) · [Rights](docs/RIGHTS.md)
