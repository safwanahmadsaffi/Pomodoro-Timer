/* ============================================
   Pomofocus — All-in-One
   Timer Engine + History + Audio + App Glue
   ============================================ */

/* ============================================
   Timer Engine — State Machine & Countdown
   ============================================ */

const TimerState = Object.freeze({
  READY: 'ready',
  RUNNING: 'running',
  PAUSED: 'paused',
  DONE: 'done',
});

const SessionType = Object.freeze({
  FOCUS: 'focus',
  BREAK: 'break',
  LONG_BREAK: 'long-break',
});

class PomodoroTimer {
  constructor() {
    this.config = {
      focusMinutes: 25,
      breakMinutes: 5,
      longBreakMinutes: 15,
      pomodorosUntilLongBreak: 4,
    };

    this.state = TimerState.READY;
    this.sessionType = SessionType.FOCUS;
    this.totalSeconds = this.config.focusMinutes * 60;
    this.remainingSeconds = this.totalSeconds;
    this.elapsedSeconds = 0;
    this.pomodoroCount = 0;
    this.intervalId = null;

    this.onTick = null;
    this.onSessionEnd = null;
    this.onStateChange = null;
  }

  loadConfig(newConfig) {
    const wasRunning = this.state === TimerState.RUNNING;
    if (wasRunning) this.pause();

    Object.assign(this.config, newConfig);

    if (this.state === TimerState.READY || this.state === TimerState.DONE) {
      this.sessionType = SessionType.FOCUS;
      this.totalSeconds = this.config.focusMinutes * 60;
      this.remainingSeconds = this.totalSeconds;
      this.elapsedSeconds = 0;
      this._emitTick();
    }

    if (wasRunning) this.start();
  }

  start() {
    if (this.state === TimerState.RUNNING) return;
    if (this.remainingSeconds <= 0) return;

    this.state = TimerState.RUNNING;
    this._emitStateChange();
    this._emitTick();

    this.intervalId = setInterval(() => this._tick(), 1000);
  }

  pause() {
    if (this.state !== TimerState.RUNNING) return;

    this.state = TimerState.PAUSED;
    this._clearInterval();
    this._emitStateChange();
    this._emitTick();
  }

  resume() {
    if (this.state !== TimerState.PAUSED && this.state !== TimerState.DONE) return;
    if (this.remainingSeconds <= 0) return;

    this.state = TimerState.RUNNING;
    this._emitStateChange();
    this._emitTick();

    this.intervalId = setInterval(() => this._tick(), 1000);
  }

  reset() {
    this._clearInterval();

    this.sessionType = SessionType.FOCUS;
    this.totalSeconds = this.config.focusMinutes * 60;
    this.remainingSeconds = this.totalSeconds;
    this.elapsedSeconds = 0;
    this.state = TimerState.READY;

    this._emitStateChange();
    this._emitTick();
  }

  skip() {
    this._clearInterval();
    this.remainingSeconds = 1;
    this._completeSession();
  }

  destroy() {
    this._clearInterval();
    this.onTick = null;
    this.onSessionEnd = null;
    this.onStateChange = null;
  }

  _tick() {
    if (this.state !== TimerState.RUNNING) return;

    this.remainingSeconds = Math.max(0, this.remainingSeconds - 1);
    this.elapsedSeconds++;

    this._emitTick();

    if (this.remainingSeconds <= 0) {
      this._completeSession();
    }
  }

  _completeSession() {
    this._clearInterval();
    this.state = TimerState.DONE;

    const completedType = this.sessionType;
    const count = completedType === SessionType.FOCUS ? ++this.pomodoroCount : this.pomodoroCount;

    this._emitTick();

    if (this.onSessionEnd) {
      this.onSessionEnd(completedType, count);
    }
  }

  _advanceToNextSession() {
    if (this.sessionType === SessionType.FOCUS) {
      if (this.pomodoroCount % this.config.pomodorosUntilLongBreak === 0) {
        this.sessionType = SessionType.LONG_BREAK;
      } else {
        this.sessionType = SessionType.BREAK;
      }
    } else {
      this.sessionType = SessionType.FOCUS;
    }

    this.remainingSeconds = this._sessionDuration(this.sessionType);
    this.totalSeconds = this.remainingSeconds;
    this.elapsedSeconds = 0;
    this.state = TimerState.READY;

    this._emitStateChange();
    this._emitTick();
  }

  _sessionDuration(type) {
    switch (type) {
      case SessionType.FOCUS: return this.config.focusMinutes * 60;
      case SessionType.BREAK: return this.config.breakMinutes * 60;
      case SessionType.LONG_BREAK: return this.config.longBreakMinutes * 60;
    }
  }

  _clearInterval() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  _emitTick() {
    if (this.onTick) {
      this.onTick(
        this.remainingSeconds,
        this.totalSeconds,
        this.elapsedSeconds,
        this.state,
        this.sessionType
      );
    }
  }

  _emitStateChange() {
    if (this.onStateChange) {
      this.onStateChange(this.state, this.sessionType);
    }
  }
}

/* ============================================
   Daily History — localStorage persistence
   ============================================ */

const HISTORY_KEY = 'pomofocus_history';
const HISTORY_DATE_KEY = 'pomofocus_history_date';

class DailyHistory {
  constructor() {
    this.today = this._getToday();
    this.entries = this._load();
  }

  addEntry(durationSeconds, sessionType, timestamp) {
    const entry = {
      id: Date.now(),
      duration: durationSeconds,
      type: sessionType,
      time: timestamp || Date.now(),
    };
    this.entries.push(entry);
    this._save();
    return entry;
  }

  getAll() {
    this._checkDateRollover();
    return [...this.entries];
  }

  getCount() {
    this._checkDateRollover();
    return this.entries.length;
  }

  getTotalFocusMinutes() {
    this._checkDateRollover();
    return this.entries
      .filter(e => e.type === 'focus')
      .reduce((sum, e) => sum + e.duration, 0) / 60;
  }

  clear() {
    this.entries = [];
    this._save();
  }

  _getToday() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  _checkDateRollover() {
    const currentToday = this._getToday();
    if (currentToday !== this.today) {
      this.today = currentToday;
      this.entries = [];
      this._save();
    }
  }

  _load() {
    const savedDate = localStorage.getItem(HISTORY_DATE_KEY);
    const savedData = localStorage.getItem(HISTORY_KEY);

    if (savedDate === this.today && savedData) {
      try {
        return JSON.parse(savedData);
      } catch {
        return [];
      }
    }
    this._save();
    return [];
  }

  _save() {
    localStorage.setItem(HISTORY_DATE_KEY, this.today);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(this.entries));
  }
}

/* ============================================
   Audio Cue — Web Audio API (no external files)
   ============================================ */

const AudioCue = {
  _ctx: null,
  _initialized: false,

  init() {
    if (this._initialized) return;
    try {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
      this._initialized = true;
    } catch (e) {
      console.warn('Web Audio API not available:', e);
    }
  },

  sessionEnd() {
    if (!this._initialized) this.init();
    if (!this._ctx) return;

    if (this._ctx.state === 'suspended') {
      this._ctx.resume();
    }

    const now = this._ctx.currentTime;

    // C5 (523.25Hz) → E5 (659.25Hz) → G5 (784Hz) — ascending chime
    this._playTone(523.25, now, 0.15, 0.3);
    this._playTone(659.25, now + 0.2, 0.15, 0.4);
    this._playTone(783.99, now + 0.4, 0.1, 0.25);
  },

  _playTone(frequency, startTime, duration, volume) {
    if (!this._ctx) return;

    const osc = this._ctx.createOscillator();
    const gain = this._ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this._ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  },
};

/* ============================================
   App — Glue layer
   ============================================ */

(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);

  const els = {
    timerDisplay: $('#timerDisplay'),
    timerStatus: $('#timerStatus'),
    ringProgress: $('#ringProgress'),
    sessionLabel: $('#sessionLabel'),
    timerWrapper: $('.timer-ring-wrapper'),
    btnStart: $('#btnStart'),
    btnReset: $('#btnReset'),
    historyList: $('#historyList'),
    historyCount: $('#historyCount'),
    cycleSummary: $('#cycleSummary'),
    inpFocus: $('#focusMinutes'),
    inpBreak: $('#breakMinutes'),
    inpLongBreak: $('#longBreakMinutes'),
    inpPomodoros: $('#pomodorosUntilLong'),
    btnApply: $('#btnApplySettings'),
    settingsPanel: $('#settingsPanel'),
  };

  const timer = new PomodoroTimer();
  const history = new DailyHistory();

  const CIRCUMFERENCE = 552.92;
  const AUTO_ADVANCE_DELAY_MS = 4000;

  let autoAdvanceTimer = null;
  let lastSessionTonePlayed = false;
  let isSessionEnding = false;
  let pulseFrame = null;

  /* ---------- Helpers ---------- */

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function formatTimestamp(ts) {
    const d = new Date(ts);
    let h = d.getHours();
    const m = d.getMinutes();
    const ampm = h >= 12 ? 'pm' : 'am';
    h = h % 12 || 12;
    return `${h}:${String(m).padStart(2, '0')}${ampm}`;
  }

  /* ---------- Ring ---------- */

  function setRingProgress(fraction) {
    const offset = CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, fraction)));
    els.ringProgress.style.strokeDashoffset = offset;
  }

  function setRingColor(sessionType) {
    const colorMap = {
      'focus': 'var(--color-focus)',
      'break': 'var(--color-break)',
      'long-break': 'var(--color-long-break)',
    };
    els.ringProgress.style.stroke = colorMap[sessionType] || 'var(--color-focus)';
  }

  /* ---------- Labels & Status ---------- */

  function setSessionLabel(type) {
    const labelMap = { 'focus': 'Focus', 'break': 'Break', 'long-break': 'Long Break' };
    const clsMap = { 'focus': 'state-focus', 'break': 'state-break', 'long-break': 'state-long-break' };
    els.sessionLabel.textContent = labelMap[type] || 'Focus';
    els.sessionLabel.className = 'session-label ' + (clsMap[type] || 'state-focus');
  }

  function setTimerStatus(state) {
    const statusMap = { 'ready': 'READY', 'running': 'RUNNING', 'paused': 'PAUSED', 'done': 'DONE!' };
    els.timerStatus.textContent = statusMap[state] || 'READY';
    els.timerStatus.className = 'timer-status'
      + (state === 'running' ? ' state-active' : '')
      + (state === 'done' ? ' state-done' : '');
  }

  function setButtonState(state, sessionType) {
    const btn = els.btnStart;
    btn.classList.remove('is-break', 'is-long-break', 'is-paused', 'is-done');

    if (state === 'running') {
      btn.textContent = 'Pause';
      btn.setAttribute('aria-label', 'Pause timer');
      if (sessionType === 'break') btn.classList.add('is-break');
      else if (sessionType === 'long-break') btn.classList.add('is-long-break');
    } else if (state === 'paused') {
      btn.textContent = 'Resume';
      btn.setAttribute('aria-label', 'Resume timer');
      btn.classList.add('is-paused');
    } else if (state === 'done') {
      btn.textContent = 'Next';
      btn.setAttribute('aria-label', 'Continue to next session');
      btn.classList.add('is-done');
      if (sessionType === 'break') btn.classList.add('is-break');
      else if (sessionType === 'long-break') btn.classList.add('is-long-break');
    } else {
      btn.textContent = 'Start';
      btn.setAttribute('aria-label', 'Start timer');
    }
  }

  function updateTabTitle(state, sessionType, remaining) {
    if (state === 'running') {
      const label = sessionType === 'focus' ? 'F' : 'B';
      document.title = `[${label}] ${formatTime(remaining)} · Pomofocus`;
    } else if (state === 'paused') {
      document.title = `⏸ ${formatTime(remaining)} · Pomofocus`;
    } else if (state === 'done') {
      document.title = `✓ Complete! · Pomofocus`;
    } else {
      document.title = 'Pomofocus · Pomodoro Timer';
    }
  }

  function updateAriaLabel(state, remaining, sessionType) {
    const stateLabel = state === 'running' ? 'Running'
      : state === 'paused' ? 'Paused'
      : state === 'ready' ? 'Ready' : 'Completed';
    const typeLabel = sessionType === 'focus' ? 'Focus'
      : sessionType === 'break' ? 'Break' : 'Long Break';
    els.timerWrapper.setAttribute('aria-label',
      `Pomodoro timer, ${stateLabel}, ${formatTime(remaining)} remaining, ${typeLabel} session`);
  }

  /* ---------- Pulse Animation ---------- */

  function startPulseAnimation() {
    stopPulseAnimation();
    let growing = true;
    let scale = 1;

    function frame() {
      if (growing) {
        scale += 0.004;
        if (scale >= 1.035) growing = false;
      } else {
        scale -= 0.004;
        if (scale <= 0.97) growing = true;
      }
      els.timerWrapper.style.transform = `scale(${scale})`;
      pulseFrame = requestAnimationFrame(frame);
    }
    pulseFrame = requestAnimationFrame(frame);
  }

  function stopPulseAnimation() {
    if (pulseFrame) {
      cancelAnimationFrame(pulseFrame);
      pulseFrame = null;
    }
    els.timerWrapper.style.transform = '';
  }

  /* ---------- Render ---------- */

  function renderTick(remaining, total, elapsed, state, sessionType) {
    els.timerDisplay.textContent = formatTime(remaining);
    els.timerDisplay.style.color = state === 'done'
      ? (sessionType === 'break' ? 'var(--color-break)' :
         sessionType === 'long-break' ? 'var(--color-long-break)' :
         'var(--color-focus)')
      : 'var(--color-text)';

    const fraction = total > 0 ? remaining / total : 0;
    setRingProgress(fraction);
    setRingColor(sessionType);

    setTimerStatus(state);
    setSessionLabel(sessionType);
    setButtonState(state, sessionType);

    updateAriaLabel(state, remaining, sessionType);
    updateTabTitle(state, sessionType, remaining);

    if (state === 'done') {
      startPulseAnimation();
    } else {
      stopPulseAnimation();
    }
  }

  function renderHistory() {
    const entries = history.getAll();
    els.historyCount.textContent =
      entries.length === 1
        ? '1 session completed'
        : `${entries.length} sessions completed`;

    if (entries.length === 0) {
      els.historyList.innerHTML =
        '<li class="history-empty">No sessions yet today. Start your first pomodoro!</li>';
      return;
    }

    els.historyList.innerHTML = entries
      .slice()
      .reverse()
      .map(e => {
        const label = e.type === 'focus' ? 'Focus' : e.type === 'break' ? 'Break' : 'Long break';
        const checkColor = e.type === 'focus' ? '#27ae60' : '#95a5a6';
        return `<li class="history-item">
          <span class="check" style="color:${checkColor}" aria-hidden="true">✓</span>
          <span class="duration">${formatTime(e.duration)}</span>
          <span>${label}</span>
          <span class="time">${formatTimestamp(e.time)}</span>
        </li>`;
      })
      .join('');
  }

  function renderCycleSummary() {
    const count = timer.pomodoroCount;
    const until = timer.config.pomodorosUntilLongBreak;
    const remainder = until - (count % until);
    els.cycleSummary.textContent = `${count} completed · next long break in ${remainder}`;
  }

  /* ---------- Session End ---------- */

  function handleSessionEnd(completedType, count) {
    if (isSessionEnding) return;
    isSessionEnding = true;

    if (!lastSessionTonePlayed) {
      AudioCue.sessionEnd();
      lastSessionTonePlayed = true;
      setTimeout(() => { lastSessionTonePlayed = false; }, 2000);
    }

    if (completedType === 'focus') {
      history.addEntry(timer.totalSeconds, completedType);
      renderHistory();
    }

    renderTick(timer.remainingSeconds, timer.totalSeconds, timer.elapsedSeconds, timer.state, timer.sessionType);
    renderCycleSummary();

    autoAdvanceTimer = setTimeout(() => {
      timer._advanceToNextSession();
      isSessionEnding = false;
      renderTick(timer.remainingSeconds, timer.totalSeconds, timer.elapsedSeconds, timer.state, timer.sessionType);
      renderCycleSummary();
    }, AUTO_ADVANCE_DELAY_MS);
  }

  /* ---------- Controls ---------- */

  function handleStartPauseResume() {
    if (timer.state === TimerState.DONE) {
      if (autoAdvanceTimer) {
        clearTimeout(autoAdvanceTimer);
        autoAdvanceTimer = null;
      }
      isSessionEnding = false;
      timer._advanceToNextSession();
      renderTick(timer.remainingSeconds, timer.totalSeconds, timer.elapsedSeconds, timer.state, timer.sessionType);
      renderCycleSummary();
      return;
    }

    switch (timer.state) {
      case TimerState.READY:
        AudioCue.init();
        timer.start();
        break;
      case TimerState.RUNNING:
        timer.pause();
        break;
      case TimerState.PAUSED:
        timer.resume();
        break;
    }
  }

  function handleReset() {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    isSessionEnding = false;
    timer.reset();
    renderCycleSummary();
  }

  function handleApplySettings() {
    const focus = parseInt(els.inpFocus.value, 10) || 25;
    const brk = parseInt(els.inpBreak.value, 10) || 5;
    const longBrk = parseInt(els.inpLongBreak.value, 10) || 15;
    const pomodoros = parseInt(els.inpPomodoros.value, 10) || 4;

    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    isSessionEnding = false;

    timer.loadConfig({
      focusMinutes: Math.max(1, Math.min(180, focus)),
      breakMinutes: Math.max(1, Math.min(60, brk)),
      longBreakMinutes: Math.max(1, Math.min(120, longBrk)),
      pomodorosUntilLongBreak: Math.max(1, Math.min(20, pomodoros)),
    });

    renderCycleSummary();
    els.settingsPanel.removeAttribute('open');
  }

  /* ---------- Keyboard ---------- */

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    switch (e.key) {
      case ' ':
      case 'k':
        e.preventDefault();
        handleStartPauseResume();
        break;
      case 'r':
        handleReset();
        break;
    }
  });

  /* ---------- Boot ---------- */

  function init() {
    timer.onTick = renderTick;
    timer.onSessionEnd = handleSessionEnd;

    els.btnStart.addEventListener('click', handleStartPauseResume);
    els.btnReset.addEventListener('click', handleReset);
    els.btnApply.addEventListener('click', handleApplySettings);

    els.inpFocus.value = timer.config.focusMinutes;
    els.inpBreak.value = timer.config.breakMinutes;
    els.inpLongBreak.value = timer.config.longBreakMinutes;
    els.inpPomodoros.value = timer.config.pomodorosUntilLongBreak;

    renderTick(timer.remainingSeconds, timer.totalSeconds, timer.elapsedSeconds, timer.state, timer.sessionType);
    renderHistory();
    renderCycleSummary();

    console.log('🍅 Pomofocus ready. Space/k = start/pause/resume, r = reset');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
