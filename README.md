<div align="center">

<img src="public/icon-192.png" alt="Deax Clock" width="96" height="96" />

# Deax Clock

<!-- Replace # with your live deployment URL -->
[Website](#) | [Local Download](https://github.com/JustDeax/DeaxClock/releases)

A fast, clean Material Design 3 clock app right in your browser — no accounts, no ads, no clutter.

</div>

## Features

- [x] **World Clock** — See your local time at a glance (with or without seconds) and search any city in the world, even offline.
- [x] **Timer** — Set countdowns in seconds, save favorite presets for one-click reuse, and drag cards into any order.
- [x] **Pomodoro** — Stay focused with customizable work, short break, and long break sessions.
- [x] **Stopwatch** — Measure time accurately with split laps and automatic highlights for your fastest and slowest laps.
- [x] **Alarms** — Create one-time or daily alarms with snooze, gentle volume ramp-up, and browser notifications.
- [x] **Personalization** — Light, Dark, and pure black AMOLED themes, 12 color palettes, custom colors, or colors pulled from any image.
- [x] **Seasonal Touches** — Gentle winter snowfall and a midnight New Year fireworks celebration.
- [x] **Keyboard Shortcuts** — Switch tabs with arrow keys and control timers smoothly with `Space`, `Backspace`, and `Enter`.
- [x] **Private & Offline** — Built-in focus statistics, English & Russian languages, easy backup/restore, and home-screen install on mobile. Everything stays on your device.

## Tech Stack

- React 19, TypeScript, Vite
- Tailwind CSS v4 & Material Design 3 CSS tokens
- Web Audio API & IndexedDB
- Vitest

## Build

```bash
git clone https://github.com/JustDeax/DeaxClock.git
cd DeaxClock
npm install
npm run dev
```

Build the static site into `dist/`:

```bash
npm run typecheck && npm test && npm run build
```

## License

[Apache License 2.0](LICENSE)
