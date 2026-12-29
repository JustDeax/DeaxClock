<div align="center">

<img src="public/icon-192.png" alt="Deax Clock" width="96" height="96" />

# Deax Clock

<!-- Replace # with your live deployment URL -->
[Website](#) | [Local Download](https://github.com/JustDeax/DeaxClock/releases)

Fast, distraction-free Material Design 3 clock website with zero backend.

</div>

## Features

- [x] **World Clock** — local clock with optional seconds, live Open-Meteo city search with offline IANA fallback, and drag-to-reorder
- [x] **Timer** — 3-barrel picker, large countdown ring, looping alerts with gradual volume ramp, and reorderable saved presets
- [x] **Pomodoro** — customizable work, short break, and long break cycles with progress indicators
- [x] **Stopwatch** — centisecond precision with live split laps and fastest/slowest highlights
- [x] **Alarms** — one-time and daily recurring alarms, snooze, fullscreen alert overlay, and browser notifications
- [x] **Material Design 3 Expressive** — System / Light / Dark / AMOLED themes, 12 palettes, custom HEX and image accent extraction, seasonal snowfall, and midnight New Year fireworks
- [x] **Keyboard Shortcuts** — arrow navigation across tabs and settings, `Space` / `Backspace` / `Enter` controls
- [x] **Privacy & Offline First** — local statistics in IndexedDB, EN / RU localization, installable PWA, and JSON Export / Import

## Tech Stack

- React 19
- TypeScript
- Vite
- Tailwind CSS v4
- CSS Custom Properties (M3 tokens)
- Web Audio API
- IndexedDB
- Vitest

## Build

```bash
git clone https://github.com/JustDeax/DeaxClock.git
cd DeaxClock
npm install
npm run dev
```

Verify types, run tests, and build the static bundle into `dist/`:

```bash
npm run typecheck && npm test && npm run build
```

## License

[Apache License 2.0](LICENSE)
