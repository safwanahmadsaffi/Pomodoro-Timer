# 🍅 Pomofocus — Pomodoro Timer

A polished, fully offline browser-based Pomodoro timer with daily history tracking. Built entirely with vanilla HTML, CSS, and JavaScript — zero dependencies, zero build tools, zero excuses.

![Pomofocus App Screenshot](image.png)

**Live demo:** _Open `index.html` in any modern browser or serve with any static file server._

---

## Table of Contents

- [Quick Start](#quick-start)
- [Features](#features)
- [How to Use](#how-to-use)
- [Project Structure](#project-structure)
- [Architecture](#architecture)
- [Tech Stack & Pipeline](#tech-stack--pipeline)
- [Protocol: State Machine](#protocol-state-machine)
- [What I Like About This Project](#what-i-like-about-this-project)
- [Accessibility](#accessibility)
- [Browser Support](#browser-support)

---

## Quick Start

```bash
# No npm install. No build step. No bundler.

# Option 1 — just open the file
open index.html

# Option 2 — serve with Python
python3 -m http.server 8080

# Option 3 — serve with Node
npx serve .
```

Then open `http://localhost:8080` (or wherever your server runs). That's it.

---

## Features

| Feature | Details |
|---|---|
| **Configurable durations** | Focus, break, and long break minutes all adjustable via the settings panel |
| **Auto-cycle** | Automatically transitions Focus → Break → Focus, with a long break every N pomodoros |
| **Daily history** | Completed focus sessions persist in `localStorage` across page reloads, reset each calendar day |
| **Audio cue** | Three-note ascending chime (C5 → E5 → G5) via Web Audio API — no audio files needed |
| **Keyboard shortcuts** | `Space` or `k` to start/pause/resume, `r` to reset |
| **Live tab title** | Tab title shows `[F] 24:30` while running, `⏸ 12:00` when paused, `✓ Complete!` when done |
| **Breathing pulse** | Timer ring pulses gently when a session completes — a visual cue that works in peripheral vision |
| **Responsive** | Works on 360px phones through 1440px desktops, including landscape mode |
| **Accessible** | ARIA live region, `focus-visible` outlines, `prefers-reduced-motion` support |
| **Zero dependencies** | No frameworks, no libraries, no build tools. Open and go. |

---

## How to Use

1. **Start** — Click the **Start** button (or press `Space` / `k`) to begin a focus session
2. **Watch the ring** — The SVG progress ring depletes clockwise as time ticks down
3. **Pause/Resume** — Click **Pause** (or `Space` / `k`) anytime; the ring freezes in place
4. **Session complete** — A chime plays, the ring pulses, and after 4 seconds the timer auto-advances to the next session
5. **Advance manually** — Click **Next** (or `Space` / `k`) during the "DONE!" state to skip ahead immediately
6. **Reset** — Click **Reset** (or press `r`) at any point to go back to the start of a focus session
7. **Change durations** — Open **Settings** (⚙️), adjust the minutes, and click **Apply**
8. **View history** — Completed focus sessions appear in the history panel below the timer, sorted newest first

### Cycle Logic

| Session | Next |
|---|---|
| Focus (25 min) | → Break (5 min) or Long Break (15 min after every 4th pomodoro) |
| Break (5 min) | → Focus (25 min) |
| Long Break (15 min) | → Focus (25 min) |

All durations are configurable in settings.

---

## Project Structure

```
pomodoro-timer/
├── index.html          # Single HTML file — structure & semantics
├── css/
│   └── style.css       # All styles — dark theme, responsive, animations
├── js/
│   └── app.js          # Everything JavaScript in one file:
│                       #   • PomodoroTimer class (state machine)
│                       #   • DailyHistory class (localStorage persistence)
│                       #   • AudioCue (Web Audio API chime)
│                       #   • App glue (DOM bindings, rendering, events)
├── README.md           # This file
├── ANSWERS.md          # Assessment answers
└── .gitignore
```

**Why one JS file?** The entire app is ~450 lines of vanilla JS. Splitting it into `timer.js`, `history.js`, `audio.js`, and `app.js` would be premature modularization — it adds HTTP requests and cognitive overhead for zero runtime benefit at this scale. If the app grew, I'd split by concern.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    index.html                        │
│  ┌──────────────┐  ┌────────────┐  ┌─────────────┐ │
│  │  Timer Ring   │  │  Controls  │  │  Settings   │ │
│  │  (SVG + DOM)  │  │ (Buttons)  │  │ (details)   │ │
│  └──────┬───────┘  └─────┬──────┘  └──────┬──────┘ │
│         │                │                │         │
│  ┌──────┴────────────────┴────────────────┴──────┐ │
│  │              app.js (Glue Layer)               │ │
│  │  • Renders tick updates to DOM                │ │
│  │  • Routes button clicks to timer methods       │ │
│  │  • Manages auto-advance timeout                │ │
│  │  • Updates tab title, aria labels, animations  │ │
│  └────────────────────┬──────────────────────────┘ │
│         │                │                │         │
│  ┌──────┴────┐  ┌───────┴───────┐  ┌────┴──────┐  │
│  │ Pomodoro  │  │ DailyHistory  │  │ AudioCue  │  │
│  │ Timer     │  │ localStorage  │  │ Web Audio │  │
│  │ (FSM)     │  │ persistence   │  │ API       │  │
│  └───────────┘  └───────────────┘  └───────────┘  │
│                                                     │
│  ┌──────────────────────────────────────────────┐   │
│  │           css/style.css                       │   │
│  │  • CSS custom properties (design tokens)      │   │
│  │  • SVG progress ring styling                  │   │
│  │  • Responsive breakpoints                     │   │
│  │  • Animations & reduced-motion                │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

### Data Flow

```
User clicks Start
  → app.js handleStartPauseResume()
    → timer.start()
      → setInterval(_tick, 1000)
        → _tick → _emitTick() → renderTick() → DOM updates
        → when remaining === 0 → _completeSession()
          → _emitTick() + onSessionEnd()
            → AudioCue.sessionEnd()
            → history.addEntry()
            → setTimeout → _advanceToNextSession()
```

### Design Tokens (CSS Custom Properties)

All colors, spacing, and typography are driven by `:root` custom properties in `style.css`. The three session types each have a semantic color:

| Token | Value | Used for |
|---|---|---|
| `--color-focus` | `#e74c3c` | Focus session — ring, label, button |
| `--color-break` | `#27ae60` | Break session — ring, label, button |
| `--color-long-break` | `#2980b9` | Long break session — ring, label, button |
| `--color-bg` | `#1a1a2e` | Page background |
| `--color-surface` | `#16213e` | Card backgrounds |
| `--color-card` | `#0f3460` | History items |
| `--color-text` | `#e8e8e8` | Primary text |
| `--color-text-muted` | `#8899aa` | Secondary text |

---

## Tech Stack & Pipeline

### Stack

| Layer | Choice | Why |
|---|---|---|
| **HTML** | Semantic HTML5 | `role="timer"`, `aria-live="polite"`, `aria-label`, `<details>` for settings |
| **CSS** | Vanilla CSS with custom properties | No preprocessor needed; `color-mix()` for dynamic alpha; CSS custom properties for theming |
| **JavaScript** | Vanilla ES6+ classes | Single-file module pattern with IIFE encapsulation; `Object.freeze` for enums; `requestAnimationFrame` for animation |
| **Audio** | Web Audio API | Programmatic tone synthesis — no audio files to load, zero network requests, works offline |
| **Storage** | `localStorage` | Simple key-value persistence; date-keyed rollover check |
| **Icons** | Emoji | SVG favicon via data URI; emoji for checkmarks and settings gear |
| **Server** | None required | Static files only. Serve with anything. |

### Pipeline

```
Write code → Save file → Refresh browser → See changes

That's it. There is no build pipeline.
```

No bundler (webpack, vite, esbuild), no transpiler (Babel, TypeScript), no CSS preprocessor (Sass, PostCSS), no package manager (npm, yarn). The code you write is the code that runs.

---

## Protocol: State Machine

The timer is a finite state machine with four states and three session types:

```
            ┌──────────┐
            │  READY   │ ◄────────┐
            └────┬─────┘          │
                 │ start()        │ reset()
                 ▼                │
            ┌──────────┐          │
     ┌──────► RUNNING │────┐     │
     │      └────┬─────┘   │     │
     │ pause()   │ tick()  │     │
     │           │ done    │     │
     │      ┌────▼─────┐   │     │
     │      │   DONE   │   │     │
     │      └────┬─────┘   │     │
     │           │ resume()│     │
     │      ┌────▼─────┐   │     │
     └──────┤  PAUSED  │◄──┘     │
            └──────────┘         │
                        ┌────────┴────────┐
                        │ _advanceToNext  │────► READY
                        │ _Session()      │
                        └─────────────────┘
```

**States:**
- **READY** — Waiting for user to start; shows initial countdown
- **RUNNING** — Actively counting down every second
- **PAUSED** — Timer frozen; countdown preserved
- **DONE** — Session completed; ring pulses, awaiting auto-advance or user click

**Session types cycle:**
```
Focus → (Long) Break → Focus → (Long) Break → ...
         ↑ Every N pomodoros, break becomes a long break
```

---

## What I Like About This Project

### 1. The "Done" Moment Feels Physical

When a session completes, three things happen simultaneously:
- A three-note chime plays (C5 → E5 → G5, a C major arpeggio — deliberately musical, not a beep)
- The timer ring starts a **breathing pulse** — a subtle 3.5% scale oscillation via `requestAnimationFrame` — that makes the timer feel alive
- The "DONE!" text pulses with a CSS opacity animation

The ring pulse is the part I'm proudest of. It's a tiny detail (2 lines of CSS vs. 20 lines of JS with `requestAnimationFrame`), but it creates a "the timer just finished breathing" sensation that makes the completion feel like an event rather than a state change.

### 2. Zero-Dependency Architecture

No `npm install`, no `node_modules`, no bundler config, no build step. The project is three files that work when opened directly from the filesystem. This matters because:

- **It works offline** — literally. No CDN, no fetch, no service worker needed.
- **It's auditable** — every line of code is in the repo. No transitive dependencies hiding bugs.
- **It's instantly forkable** — clone and open. No "it works on my machine" problems.

### 3. The Ring Sync

The SVG progress ring uses `stroke-dashoffset` with a CSS transition of `0.35s linear`. I tuned this carefully: too fast and the ring looks jittery, too slow and it lags behind the displayed time (the classic `setInterval` drift problem). At `0.35s`, the ring stays perceptually locked to the ticking seconds while smoothing out the 1-second granularity.

### 4. Tab Title as Second Display

When a tab is backgrounded, the user can see `[F] 04:32` in the tab title — enough information to know "I'm in a focus session with 4 minutes left" without switching back to the tab. This is a small detail that makes the timer usable in real multitasking scenarios.

### 5. Keyboard-First Navigation

`Space`/`k` to toggle, `r` to reset. No tabbing through menus. The keyboard handler explicitly skips `<input>` elements so you can type numbers in settings. This makes the timer usable without looking at the screen.

---

## Accessibility

| Concern | Implementation |
|---|---|
| **Screen readers** | `role="timer"` + `aria-live="polite"` on the timer wrapper; dynamic `aria-label` updates with state, time, and session type |
| **Keyboard nav** | `focus-visible` outlines (visible on keyboard focus, hidden on mouse click); `Space`/`k`/`r` shortcuts |
| **Color contrast** | Primary text `#e8e8e8` on `#1a1a2e` (~12:1 ratio); muted text `#8899aa` on `#1a1a2e` (~5.5:1). Both pass WCAG AA. |
| **Motion sensitivity** | All animations disabled when `prefers-reduced-motion: reduce` is set |
| **Touch targets** | Buttons are ≥44px tall at all viewport sizes |

---

## Browser Support

Modern browsers only (Chromium 90+, Firefox 90+, Safari 15+). The app uses:
- `CSS color-mix()` — Chromium 111+, Firefox 113+, Safari 16.2+
- `font-variant-numeric: tabular-nums` — widely supported
- `Web Audio API` — all modern browsers
- `CSS custom properties` — all modern browsers
- `dvh` (dynamic viewport height) — Chromium 108+, Firefox 101+, Safari 15.4+

No attempt is made to support IE11 or legacy browsers. Life's too short.
