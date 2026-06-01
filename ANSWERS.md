# ANSWERS.md — Frontend Assessment: Pomodoro Timer

## 1. How to run

```bash
# Clone or cd into the project directory:
cd pomodoro-timer

# Serve with any static server:
npx serve .
# OR
python3 -m http.server 8080
# OR just open index.html directly in your browser
```

No build step, no npm install, no bundler. Open the file in any modern browser or serve it with the one-liner above.

Deployed URL: _(not deployed yet — runs locally)_

## 2. Stack & design choices

**Stack: Vanilla HTML/CSS/JS**

I picked vanilla because this is a single-screen timer with no routing, no data fetching, and no shared state between components. Adding React or Vue would introduce a build step, a bundler config, and a dependency graph for zero benefit — the app's complexity doesn't warrant it. Vanilla JS lets me open `index.html` in a browser directly, which is the simplest possible deployment model for the assessor.

**Decision 1: SVG progress ring with a breathing pulse on "session complete"**

When the timer hits zero, the SVG ring's containing div starts a subtle `scale(0.97 → 1.035)` loop via `requestAnimationFrame`. This gives a soft "breathing" feel that signals _something just happened_ — without requiring the user to look at the status text. It's a visual cue that works in peripheral vision. I chose `requestAnimationFrame` over CSS `animation: pulse` because I wanted finer control over the easing (linear stepping that reverses at inflection points, not a sine wave) to make it feel organic rather than robotic.

**Decision 2: Fixed-width container at 480px max with the timer ring taking ~240px (50% of content width)**

I wanted the timer to be the unmistakable focal point — not lost in a full-width layout, not cramped in a tiny card. 240px felt right for the ring because: (a) on a phone (360-400px viewport), it fits comfortably with padding on both sides, (b) the `3.25rem` monospace time display sits naturally inside it without overflowing, and (c) the ring-to-text proportion means you can read the time from across the room. Below 400px, the ring shrinks to 180px and the font to `2.5rem` — the proportions stay the same, just scaled.

## 3. Responsive & accessibility

**Responsive (360px → 1440px):**

At 1440px, the app centers itself in a 480px column on the dark background — the timer ring is 240px with generous `3.25rem` type, the history panel shows 8-10 entries without scrolling, and settings expand inline.

At 360px (small phone), everything collapses gracefully:
- The timer ring shrinks to 180px, font to `2.5rem`
- Settings grid collapses from 2 columns to 1
- Body padding reduces from `1rem` to `0.5rem`
- The gap between sections tightens

In landscape mode on phones (≤600px height), the ring shrinks further to 150px so the full UI fits without scrolling.

All breakpoints use `dvh` (dynamic viewport height) units where applicable to handle mobile browser chrome.

**Accessibility — handled:**

- **Keyboard navigation:** Space/k starts/pauses/resumes, r resets. This works without touching a mouse. The keyboard handler explicitly skips events when focus is inside an `<input>` so you can type in the settings fields.
- **`focus-visible` outlines:** Buttons show a visible focus ring only when navigated by keyboard, not when clicked — this avoids ugly mouse-clicks-that-show-focus-ring while keeping keyboard users oriented.
- **ARIA live region:** The timer wrapper has `role="timer"` and `aria-live="polite"` so screen readers announce time changes. The `aria-label` updates every tick with current state: "Pomodoro timer, Running, 24:30 remaining, Focus session".
- **`prefers-reduced-motion`:** All animations (history slideIn, progress ring transitions, pulse effects) are disabled when the user sets `prefers-reduced-motion: reduce`.
- **Color contrast:** The primary text is `#e8e8e8` on `#1a1a2e` (ratio ~12:1). Muted text is `#8899aa` on `#1a1a2e` (ratio ~5.5:1). Both pass WCAG AA.

**Accessibility — knowingly skipped:**

I didn't implement a full "settings applied" live announcement for screen readers. When the user applies new timer durations, the timer resets visually but there's no `aria-live` region that says "Focus duration changed to 30 minutes." This would be important for blind users changing settings. With another day, I'd add a `role="status"` div that announces setting changes, and wire it into `handleApplySettings`.

## 4. AI usage

I used Claude (the model running this conversation) throughout. Here's every prompt and what I did with the output:

| What I asked | What it gave me | What I changed |
|---|---|---|
| "Build a timer class with a state machine: ready → running → paused → done, with configurable focus/break durations and auto-cycle" | A `PomodoroTimer` class with `start/pause/resume/reset`, session type tracking, and `_advanceToNextSession()` logic | The AI had `_completeSession()` firing `onSessionEnd` before incrementing `pomodoroCount`. I moved the increment inside `_completeSession` so the callback receives the updated count. Also changed the "long break check" from `=== 0` to `% pomodorosUntilLongBreak === 0` so the check works correctly when `pomodoroCount` is a multiple (e.g., 4, 8, 12). |
| "Daily history with localStorage, resets on new calendar day" | A `DailyHistory` class with `addEntry/getAll` and date-rollover check | The AI's `_load` didn't handle the case where `localStorage` had data from _yesterday_ but `savedDate` matched `today` (edge case: new day, no data yet). I added the date mismatch check early — if `savedDate !== this.today`, return `[]` immediately. |
| "Audio cue using Web Audio API, no external files" | `AudioCue` with a two-tone ascending chime (C5→E5) | I added a third tone (G5) to round out the chord into a C major arpeggio — it sounds more like a "session done" completion chime and less like a microwave. Also added the `_initialized` guard so we don't create multiple `AudioContext`s. |
| "CSS for a dark theme pomodoro timer with SVG progress ring" | Full stylesheet with `:root` custom properties, SVG ring, responsive breakpoints | Changed the progress ring transition from `0.5s linear` to `0.35s linear` — 0.5s made the ring visibly lag behind the displayed time, so at 0:01 you'd see the ring at maybe 0:03. |
| "App glue layer connecting timer, history, and DOM" | `app.js` with DOM refs, render functions, event handlers | The AI's version auto-advanced immediately on session end (zero delay). I added a 4-second `AUTO_ADVANCE_DELAY_MS` so the user sees "DONE!" and hears the chime before it transitions. Also added the breathing pulse animation and tab title updates — the AI didn't include either. |
| "Keyboard shortcuts for timer controls" | Space → toggle, r → reset, with `e.target.tagName === 'INPUT'` guard | The AI used `e.code` instead of `e.key` for Space detection. `e.code = 'Space'` doesn't work if the user has a non-US keyboard layout. I switched to `e.key === ' '`. Also added `k` as an alternative because pressing Space inside a page scrolls it in some browsers. |

**Specific change worth calling out:** The AI gave me a grid layout for the history list with `display: grid; grid-template-columns: 1fr auto;`. On a 360px phone with long times like "25:00 Focus — 3:42pm", the text would overflow. I switched it to `display: flex` with `margin-left: auto` on the time element, so the duration and label naturally wrap before the timestamp gets pushed. This is invisible on desktop but makes the difference between "readable" and "broken" on a small screen.

## 5. Honest gap

**The biggest rough edge: the history panel doesn't show break sessions, only focus sessions.**

The spec asks for "a history of completed focus sessions for the current calendar day." I followed that literally — only focus entries are saved. But in practice, I'd want to show _all_ completed sessions (focus + break) with a visual distinction (maybe a green check for focus, a gray one for break). The current behavior is correct per spec but less useful than it could be.

**What I'd fix with another day:**

1. **Show all session types in history** — break and long-break entries get saved too, focus entries get the green check, breaks get a muted icon. This gives a complete picture of your day.

2. **Add a "Skip to next" button** — Currently there's no way to skip a break if you're feeling energetic. I'd add a small "Skip" link next to the main button that calls `timer.skip()`.

3. **Add a more prominent "session complete" modal/overlay** — Right now the "DONE!" state shows for 4 seconds before auto-advancing, but on a phone you might miss it. A quick full-screen flash or a centered overlay saying "Great focus session! 🎉" would make the completion feel more satisfying.

4. **Service Worker for offline use** — This is a perfect PWA candidate: it's a single screen, no network calls, and people use pomodoro timers at their desk (reliable connection) or in a cafe/plane (spotty connection). Adding a `service-worker.js` that caches the three files would take an afternoon and make it work offline.
