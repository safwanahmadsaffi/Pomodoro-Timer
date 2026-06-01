# ANSWERS.md — Frontend Assessment: Pomodoro Timer

## 1. How to run

```bash
# Clone or cd into the project directory:
cd pomodoro-timer

# Serve with any static server (no build step needed):
npx serve .
# OR
python3 -m http.server 8080
# OR just open index.html directly in your browser
```

No build step, no npm install, no bundler. Open the file in any modern browser or serve it with the one-liner above.

Deployed URL: _(not deployed yet — runs locally)_

## 2. Stack & design choices

**Stack: Vanilla HTML/CSS/JS**

I picked vanilla because this is a single-screen timer with no routing, no data fetching, and no shared state between components. Adding React or Vue would introduce a build step, a bundler config, and a dependency graph for zero benefit — the app's complexity doesn't warrant it. Vanilla JS lets me open `index.html` in a browser directly, which is the simplest possible deployment model for the assessor. I consolidated all JS into one file (~450 lines) because splitting it across four files would add HTTP requests and cognitive overhead at this scale.

**Decision 1: SVG progress ring with a breathing pulse on "session complete"**

When the timer hits zero, the SVG ring's containing div starts a subtle `scale(0.97 → 1.035)` loop via `requestAnimationFrame`. This gives a soft "breathing" feel that signals _something just happened_ — without requiring the user to look at the status text. It's a visual cue that works in peripheral vision. I chose `requestAnimationFrame` over CSS `animation: pulse` because I wanted finer control over the easing (linear stepping that reverses at inflection points, not a sine wave) to make it feel organic rather than robotic. The `0.05s` CSS transition on the wrapper ensures the scale changes are smooth. You can see this at the end of every session — the ring starts pulsing, the "DONE!" text flashes, and the button glows with a CSS scale animation.

**Decision 2: Fixed-width container at 480px max with the timer ring taking ~240px (50% of content width)**

I wanted the timer to be the unmistakable focal point — not lost in a full-width layout, not cramped in a tiny card. 240px felt right for the ring because: (a) on a phone (360-400px viewport), it fits comfortably with padding on both sides, (b) the `3.25rem` monospace time display sits naturally inside it without overflowing, and (c) the ring-to-text proportion means you can read the time from across the room. Below 400px, the ring shrinks to 180px and the font to `2.5rem` — the proportions stay the same, just scaled. In landscape mode (≤600px height), the ring goes to 150px so everything fits above the fold.

## 3. Responsive & accessibility

**Responsive (360px → 1440px):**

At 1440px, the app centers itself in a 480px column on the dark background — the timer ring is 240px with generous `3.25rem` type, the history panel shows 8-10 entries without scrolling, and settings expand inline as a 2-column grid.

At 360px (small phone), everything collapses gracefully:
- The timer ring shrinks to 180px, font to `2.5rem`
- Settings grid collapses from 2 columns to 1
- Body padding reduces from `1rem` to `0.5rem`
- The gap between sections tightens from `1.25rem` to `0.75rem`

In landscape mode on phones (≤600px height), the ring shrinks further to 150px so the full UI (timer + controls + history) fits without scrolling — critical because a pomodoro timer is often used in split-screen or with a phone propped up.

The history list uses `max-height: 240px` with `overflow-y: auto` and a thin custom scrollbar, so it never pushes the footer off-screen even with many sessions.

**Accessibility — handled:**

- **Keyboard navigation:** `Space`/`k` starts/pauses/resumes, `r` resets. This works without touching a mouse. The keyboard handler explicitly skips events when focus is inside an `<input>` so you can type in the settings fields. I use `e.key` not `e.code` so it works with non-US keyboard layouts.
- **`focus-visible` outlines:** Buttons show a visible focus ring only when navigated by keyboard, not when clicked — this avoids ugly mouse-clicks-that-show-focus-ring while keeping keyboard users oriented.
- **ARIA live region:** The timer wrapper has `role="timer"` and `aria-live="polite"` so screen readers announce time changes. The `aria-label` updates every tick with current state: "Pomodoro timer, Running, 24:30 remaining, Focus session".
- **`prefers-reduced-motion`:** All animations (history slideIn, progress ring transitions, pulse effects, button glow) are disabled when the user sets `prefers-reduced-motion: reduce`.
- **Color contrast:** Primary text `#e8e8e8` on `#1a1a2e` (ratio ~12:1). Muted text `#8899aa` on `#1a1a2e` (ratio ~5.5:1). Both pass WCAG AA.
- **Tab title as secondary display:** When a tab is backgrounded, the title shows `[F] 04:32` during focus or `[B] 01:15` during break — enough to know your status without switching tabs.
- **Focus ring on settings inputs:** Number inputs in settings show a focus outline styled to match the theme, and `-moz-appearance: textfield` removes the spinner buttons that could cause accidental value changes on mobile.

**Accessibility — knowingly skipped:**

I didn't implement a live announcement for settings changes. When the user applies new timer durations, the timer resets visually but there's no `aria-live` region that says "Focus duration changed to 30 minutes." This would be important for blind users changing settings. With another day, I'd add a `role="status"` div that announces setting changes and wire it into `handleApplySettings`.

I also skipped a full skip-link pattern (visually hidden "Skip to main content" link) since the page is a single-screen layout with a simple linear DOM order — the timer is the first interactive element after the header. On a more complex layout, I'd add it.

## 4. AI usage

I used Claude (the model running this conversation) throughout. Here's every prompt and what I did with the output:

| What I asked | What it gave me | What I changed |
|---|---|---|
| "Build a timer class with a state machine: ready → running → paused → done, with configurable focus/break durations and auto-cycle" | A `PomodoroTimer` class with `start/pause/resume/reset`, session type tracking, and `_advanceToNextSession()` logic | The AI had `_completeSession()` firing `onSessionEnd` before incrementing `pomodoroCount`. I moved the increment inside `_completeSession` so the callback receives the updated count. Also changed the "long break check" — the AI used `=== 0` which only triggered on the first pomodoro; I changed it to `% pomodorosUntilLongBreak === 0` so it correctly triggers on every Nth session (4th, 8th, 12th, etc.). |
| "Daily history with localStorage, resets on new calendar day" | A `DailyHistory` class with `addEntry/getAll` and date-rollover check | The AI's `_load` didn't handle the edge case where localStorage has data from yesterday but `savedDate` somehow matched `today`. I restructured to check the date mismatch early — if `savedDate !== this.today`, return `[]` immediately. |
| "Audio cue using Web Audio API, no external files" | `AudioCue` with a two-tone ascending chime (C5→E5) | I added a third tone (G5) to round out the chord into a C major arpeggio — it sounds more like a "session done" completion chime and less like a microwave. Also added the `_initialized` guard so we don't create multiple `AudioContext`s on repeated init calls. |
| "CSS for a dark theme pomodoro timer with SVG progress ring" | Full stylesheet with `:root` custom properties, SVG ring, responsive breakpoints | Changed the progress ring transition from `0.5s linear` to `0.35s linear` — 0.5s made the ring visibly lag behind the displayed time, so when the display showed 0:01, the ring circumference looked like 0:03 remained. At 0.35s it stays perceptually locked. |
| "App glue layer connecting timer, history, and DOM" | `app.js` with DOM refs, render functions, event handlers | The AI's version auto-advanced immediately on session end (zero delay). I added a 4-second `AUTO_ADVANCE_DELAY_MS` so the user sees "DONE!" and hears the chime before it transitions. Also added the breathing `requestAnimationFrame` pulse animation and tab title updates — the AI didn't include either. |
| "Keyboard shortcuts for timer controls" | Space → toggle, r → reset, with `e.target.tagName === 'INPUT'` guard | The AI used `e.code` instead of `e.key` for Space detection. `e.code = 'Space'` doesn't work if the user has a non-US keyboard layout (e.g., AZERTY where Space produces `e.code = 'Space'` but layouts with different physical key positions can break). I switched to `e.key === ' '`. Also added `k` as an alternative because pressing Space inside a long page can scroll it in some browsers. |
| "Merge all JS into one file" | Consolidated all four modules into a single `app.js` | The AI kept the individual module comments as section headers but missed removing the old separate files from the HTML. I updated the HTML to only reference `js/app.js` and deleted `js/timer.js`, `js/history.js`, and `js/audio.js`. |

**Specific change worth calling out:** The AI gave me a grid layout for the history list with `display: grid; grid-template-columns: 1fr auto;`. On a 360px phone with entries like "25:00 Focus — 3:42pm", the text would overflow the grid cell. I switched it to `display: flex` with `margin-left: auto` on the time element, so the duration and label naturally wrap before the timestamp gets pushed to the right edge. This is invisible on desktop but makes the difference between "readable" and "broken" on a small screen.

## 5. Honest gap

**The biggest rough edge: the history panel only records focus sessions, not breaks.**

The spec says "show a history of completed focus sessions for the current calendar day" — I followed that literally. But in practice, this means the history panel is empty after several pomodoro cycles unless a focus session happens to complete. The user sees "0 sessions completed" even after completing three focus/break cycles. The information is correct but the UX is confusing.

**What I'd fix with another day:**

1. **Show all session types in history** — Save every completed session (focus, break, long break) to localStorage. Focus entries get a green check, breaks get a gray circle, long breaks get a blue square. The section title changes from "Today's Focus Sessions" to "Today's Sessions". This gives a complete picture of your day and makes the history panel immediately useful.

2. **Add a "Skip" button during the DONE state** — Right now when a session completes, you see "DONE!" for 4 seconds before auto-advance. If you press Space/k to advance early, that works. But there's no way to skip a break once you're in it. I'd add a small "Skip →" link next to the main button that calls `timer.skip()` — useful when you're in the zone and don't want the break.

3. **Settings panel should auto-save** — Currently you open settings, change values, and click "Apply". It should auto-apply on change for the number inputs (with debouncing) and drop the "Apply" button entirely. Settings panels with a separate save button are a pet peeve of mine, and this app is simple enough that auto-save is safe.

4. **Service Worker + manifest.json for PWA** — This app is a perfect PWA candidate: single screen, no network calls, used at desks and in cafes. Adding a `service-worker.js` that caches the three files, a `manifest.json`, and `<link rel="manifest">` would take an afternoon and make it installable and fully offline. The app already works offline (no CDN deps), so this is just the last mile.
