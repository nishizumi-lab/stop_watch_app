(() => {
  'use strict';

  // DOM要素（モード切替・共通）
  const tabTimer = document.getElementById('tab-timer');
  const tabStopwatch = document.getElementById('tab-stopwatch');
  const timerPanel = document.getElementById('timer-panel');
  const stopwatchPanel = document.getElementById('stopwatch-panel');
  const timerRunningDot = document.getElementById('timer-running-dot');
  const swRunningDot = document.getElementById('sw-running-dot');
  const shortcutLapDivider = document.getElementById('shortcut-lap-divider');
  const shortcutLapItem = document.getElementById('shortcut-lap-item');

  // DOM要素（タイマー）
  const ringWrapper = document.querySelector('#timer-panel .ring-wrapper');
  const finishBanner = document.getElementById('finish-banner');
  const dismissBannerBtn = document.getElementById('dismiss-banner-btn');
  const progressCircle = document.getElementById('progress-circle');
  const timeDisplay = document.getElementById('time-display');
  const statusText = document.getElementById('status-text');

  const minutesInput = document.getElementById('minutes-input');
  const secondsInput = document.getElementById('seconds-input');
  const minDecBtn = document.getElementById('min-dec');
  const minIncBtn = document.getElementById('min-inc');
  const secDecBtn = document.getElementById('sec-dec');
  const secIncBtn = document.getElementById('sec-inc');

  const quickButtons = document.querySelectorAll('.quick-btn');
  const startPauseBtn = document.getElementById('start-pause-btn');
  const startPauseIcon = document.getElementById('start-pause-icon');
  const startPauseText = document.getElementById('start-pause-text');
  const resetBtn = document.getElementById('reset-btn');

  const alarmToggle = document.getElementById('alarm-toggle');
  const alarmDetails = document.getElementById('alarm-details');
  const testSoundBtn = document.getElementById('test-sound-btn');
  const volumeSlider = document.getElementById('volume-slider');
  const volumeValue = document.getElementById('volume-value');
  const soundSelect = document.getElementById('sound-select');
  const preAlarmToggle = document.getElementById('pre-alarm-toggle');
  const preAlarmInputGroup = document.getElementById('pre-alarm-input-group');
  const preAlarmSecondsInput = document.getElementById('pre-alarm-seconds');

  // DOM要素（ストップウォッチ）
  const swRingWrapper = document.getElementById('sw-ring-wrapper');
  const swProgressCircle = document.getElementById('sw-progress-circle');
  const swTimeDisplay = document.getElementById('sw-time-display');
  const swTimeMain = document.getElementById('sw-time-main');
  const swTimeMs = document.getElementById('sw-time-ms');
  const swStatusText = document.getElementById('sw-status-text');
  const swCurrentLapText = document.getElementById('sw-current-lap-text');
  const swStartPauseBtn = document.getElementById('sw-start-pause-btn');
  const swStartPauseIcon = document.getElementById('sw-start-pause-icon');
  const swStartPauseText = document.getElementById('sw-start-pause-text');
  const swLapBtn = document.getElementById('sw-lap-btn');
  const swResetBtn = document.getElementById('sw-reset-btn');
  const swLapCount = document.getElementById('sw-lap-count');
  const swLapEmpty = document.getElementById('sw-lap-empty');
  const swLapTableWrap = document.getElementById('sw-lap-table-wrap');
  const swLapList = document.getElementById('sw-lap-list');

  // DOM要素（計測履歴）
  const historyCount = document.getElementById('history-count');
  const clearHistoryBtn = document.getElementById('clear-history-btn');
  const historyEmpty = document.getElementById('history-empty');
  const historyList = document.getElementById('history-list');

  // 円形リングの計算
  const CIRCLE_RADIUS = 116;
  const CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;
  progressCircle.style.strokeDasharray = `${CIRCUMFERENCE} ${CIRCUMFERENCE}`;
  progressCircle.style.strokeDashoffset = '0';
  swProgressCircle.style.strokeDasharray = `${CIRCUMFERENCE} ${CIRCUMFERENCE}`;
  swProgressCircle.style.strokeDashoffset = String(CIRCUMFERENCE);

  // モード管理
  const MODE = {
    TIMER: 'timer',
    STOPWATCH: 'stopwatch',
  };
  let activeMode = MODE.TIMER;

  // タイマー状態管理
  const STATE = {
    IDLE: 'idle',
    RUNNING: 'running',
    PAUSED: 'paused',
    FINISHED: 'finished',
  };

  let currentState = STATE.IDLE;
  let configuredSeconds = 180; // デフォルト 03:00
  let remainingMs = configuredSeconds * 1000;
  let endTimeMs = null;
  let rafId = null;
  let alarmLoopId = null;
  let preAlarmFired = false;

  // ストップウォッチ状態管理
  const SW_STATE = {
    IDLE: 'idle',
    RUNNING: 'running',
    PAUSED: 'paused',
  };

  let swState = SW_STATE.IDLE;
  let swAccumulatedMs = 0;
  let swStartPerfMs = null;
  let swRafId = null;
  let swLaps = [];

  // Web Audio API コンテキスト
  let audioCtx = null;

  function getAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  // サウンド生成（Web Audio API）
  function playAlarmSound(isTest = false) {
    if (!isTest && !alarmToggle.checked) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const volume = Number(volumeSlider.value) / 100;
    if (volume <= 0) return;

    const soundType = soundSelect.value;
    const now = ctx.currentTime;

    if (soundType === 'chime') {
      // 澄んだベル・チャイム音（倍音付き和音）
      const notes = [880, 1108.73, 1318.51]; // A5, C#6, E6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = now + idx * 0.14;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime(volume * 0.35, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 1.1);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 1.15);
      });
    } else if (soundType === 'digital') {
      // デジタルアラーム（ピピピッ）
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = now + i * 0.14;

        osc.type = 'square';
        osc.frequency.setValueAtTime(2000, startTime);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.linearRampToValueAtTime(volume * 0.18, startTime + 0.01);
        gain.gain.setValueAtTime(volume * 0.18, startTime + 0.07);
        gain.gain.linearRampToValueAtTime(0.0001, startTime + 0.09);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 0.1);
      }
    } else if (soundType === 'melody') {
      // 優しいメロディ
      const melody = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      melody.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = now + idx * 0.16;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime(volume * 0.35, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.55);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 0.6);
      });
    } else {
      // シンプルなビープ音
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1000, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume * 0.35, now + 0.02);
      gain.gain.setValueAtTime(volume * 0.35, now + 0.35);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.5);
    }
  }

  function playPreAlarmSound() {
    const ctx = getAudioContext();
    if (!ctx) return;

    const volume = Number(volumeSlider.value) / 100;
    if (volume <= 0) return;

    const now = ctx.currentTime;
    // 終了前を知らせる控えめな2音ピピッ通知
    [660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = now + idx * 0.12;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(volume * 0.28, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.12);
    });
  }

  function startAlarmLoop() {
    stopAlarmLoop();
    if (!alarmToggle.checked) return;
    playAlarmSound(false);
    alarmLoopId = window.setInterval(() => {
      if (currentState !== STATE.FINISHED || !alarmToggle.checked) {
        stopAlarmLoop();
        return;
      }
      playAlarmSound(false);
    }, 1800);
  }

  function stopAlarmLoop() {
    if (alarmLoopId !== null) {
      clearInterval(alarmLoopId);
      alarmLoopId = null;
    }
  }

  // 時間フォーマット
  function formatTime(totalSec) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const minStr = mins >= 100 ? String(mins) : String(mins).padStart(2, '0');
    const secStr = String(secs).padStart(2, '0');
    return `${minStr}:${secStr}`;
  }

  // タイトル・タブ状態の共通更新
  function updateDocumentTitle() {
    if (currentState === STATE.FINISHED) {
      document.title = `00:00 - 終了！ | タイマー`;
      return;
    }

    if (activeMode === MODE.TIMER) {
      const displaySec = Math.ceil(remainingMs / 1000);
      const formatted = formatTime(Math.max(0, displaySec));
      if (currentState === STATE.RUNNING) {
        document.title = `${formatted} - 実行中 | タイマー`;
      } else {
        document.title = `${formatted} - カウントダウンタイマー`;
      }
    } else {
      const swFormatted = formatStopwatchTime(getStopwatchElapsedMs());
      if (swState === SW_STATE.RUNNING) {
        document.title = `${swFormatted.main} - 計測中 | ストップウォッチ`;
      } else if (swState === SW_STATE.PAUSED) {
        document.title = `${swFormatted.full} - 一時停止 | ストップウォッチ`;
      } else {
        document.title = `00:00.000 - ストップウォッチ`;
      }
    }
  }

  function updateTabIndicators() {
    if (timerRunningDot) {
      timerRunningDot.hidden = !(activeMode !== MODE.TIMER && currentState === STATE.RUNNING);
    }
    if (swRunningDot) {
      swRunningDot.hidden = !(activeMode !== MODE.STOPWATCH && swState === SW_STATE.RUNNING);
    }
  }

  // UI更新
  function updateDisplay() {
    const displaySec = Math.ceil(remainingMs / 1000);
    const formatted = formatTime(Math.max(0, displaySec));
    timeDisplay.textContent = formatted;
    timeDisplay.classList.toggle('is-long', formatted.length > 5);

    updateDocumentTitle();

    // プログレスリング更新
    const totalMs = configuredSeconds * 1000;
    const progress = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
    const offset = CIRCUMFERENCE * (1 - progress);
    progressCircle.style.strokeDashoffset = String(offset);
  }

  function updateControlsState() {
    const isEditable = currentState === STATE.IDLE || currentState === STATE.FINISHED;
    minutesInput.disabled = !isEditable;
    secondsInput.disabled = !isEditable;
    minDecBtn.disabled = !isEditable;
    minIncBtn.disabled = !isEditable;
    secDecBtn.disabled = !isEditable;
    secIncBtn.disabled = !isEditable;

    ringWrapper.classList.toggle('is-running', currentState === STATE.RUNNING);
    ringWrapper.classList.toggle('is-finished', currentState === STATE.FINISHED);
    if (finishBanner) {
      finishBanner.hidden = currentState !== STATE.FINISHED;
    }

    if (currentState === STATE.IDLE) {
      statusText.textContent = '待機中';
      startPauseIcon.textContent = '▶';
      startPauseText.textContent = 'スタート';
      startPauseBtn.classList.remove('is-paused-style');
    } else if (currentState === STATE.RUNNING) {
      statusText.textContent = '実行中';
      startPauseIcon.textContent = '⏸';
      startPauseText.textContent = '一時停止';
      startPauseBtn.classList.add('is-paused-style');
    } else if (currentState === STATE.PAUSED) {
      statusText.textContent = '一時停止中';
      startPauseIcon.textContent = '▶';
      startPauseText.textContent = '再開';
      startPauseBtn.classList.remove('is-paused-style');
    } else if (currentState === STATE.FINISHED) {
      statusText.textContent = '終了！';
      startPauseIcon.textContent = '▶';
      startPauseText.textContent = 'スタート';
      startPauseBtn.classList.remove('is-paused-style');
    }

    updateTabIndicators();
  }

  function syncQuickButtons() {
    const mins = Number(minutesInput.value);
    const secs = Number(secondsInput.value);
    quickButtons.forEach((btn) => {
      const targetMins = Number(btn.dataset.minutes);
      btn.classList.toggle('active', secs === 0 && mins === targetMins);
    });
  }

  function applyInputValues() {
    let mins = parseInt(minutesInput.value, 10);
    let secs = parseInt(secondsInput.value, 10);

    if (Number.isNaN(mins) || mins < 0) mins = 0;
    if (mins > 999) mins = 999;

    if (Number.isNaN(secs) || secs < 0) secs = 0;
    if (secs > 59) secs = 59;

    minutesInput.value = String(mins);
    secondsInput.value = String(secs);

    configuredSeconds = mins * 60 + secs;
    remainingMs = configuredSeconds * 1000;
    currentState = STATE.IDLE;
    preAlarmFired = false;
    stopAlarmLoop();
    syncQuickButtons();
    updateDisplay();
    updateControlsState();
  }

  // タイマー制御
  function tick() {
    if (currentState !== STATE.RUNNING) return;

    const now = performance.now();
    remainingMs = Math.max(0, endTimeMs - now);
    updateDisplay();

    const preAlarmSec = getPreAlarmSeconds();
    if (
      preAlarmToggle.checked &&
      !preAlarmFired &&
      configuredSeconds > preAlarmSec &&
      remainingMs > 0 &&
      remainingMs <= preAlarmSec * 1000
    ) {
      preAlarmFired = true;
      playPreAlarmSound();
    }

    if (remainingMs <= 0) {
      currentState = STATE.FINISHED;
      updateControlsState();
      updateDisplay();
      startAlarmLoop();
      rafId = null;
      return;
    }

    rafId = requestAnimationFrame(tick);
  }

  function startTimer() {
    // ユーザー操作時にAudioContextを初期化・再開しておく
    getAudioContext();

    if (currentState === STATE.FINISHED) {
      remainingMs = configuredSeconds * 1000;
      preAlarmFired = false;
      stopAlarmLoop();
    }

    if (remainingMs <= 0) {
      // 00:00 の場合はスタートしない
      return;
    }

    currentState = STATE.RUNNING;
    endTimeMs = performance.now() + remainingMs;
    updateControlsState();
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function pauseTimer() {
    if (currentState !== STATE.RUNNING) return;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    remainingMs = Math.max(0, endTimeMs - performance.now());
    currentState = STATE.PAUSED;
    updateControlsState();
    updateDisplay();
  }

  function resetTimer() {
    if (currentState !== STATE.IDLE) {
      const currentRemainingMs =
        currentState === STATE.RUNNING && endTimeMs !== null
          ? Math.max(0, endTimeMs - performance.now())
          : currentState === STATE.FINISHED
            ? 0
            : remainingMs;
      const elapsedMs = Math.max(0, configuredSeconds * 1000 - currentRemainingMs);
      if (elapsedMs > 0 || currentState === STATE.FINISHED) {
        addHistoryEntry({
          mode: MODE.TIMER,
          elapsedMs: Math.round(elapsedMs),
          configuredSeconds,
          finished: currentState === STATE.FINISHED || currentRemainingMs <= 0,
          recordedAt: Date.now(),
        });
      }
    }

    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    stopAlarmLoop();
    currentState = STATE.IDLE;
    preAlarmFired = false;
    remainingMs = configuredSeconds * 1000;
    updateControlsState();
    updateDisplay();
  }

  // イベントリスナー: スタート/一時停止 & リセット
  startPauseBtn.addEventListener('click', () => {
    if (currentState === STATE.RUNNING) {
      pauseTimer();
    } else {
      startTimer();
    }
  });

  resetBtn.addEventListener('click', resetTimer);
  if (dismissBannerBtn) {
    dismissBannerBtn.addEventListener('click', resetTimer);
  }

  // 分・秒ステッパー
  minDecBtn.addEventListener('click', () => {
    const val = Math.max(0, (parseInt(minutesInput.value, 10) || 0) - 1);
    minutesInput.value = String(val);
    applyInputValues();
  });

  minIncBtn.addEventListener('click', () => {
    const val = Math.min(999, (parseInt(minutesInput.value, 10) || 0) + 1);
    minutesInput.value = String(val);
    applyInputValues();
  });

  secDecBtn.addEventListener('click', () => {
    const val = parseInt(secondsInput.value, 10) || 0;
    secondsInput.value = String(val <= 0 ? 59 : val - 1);
    applyInputValues();
  });

  secIncBtn.addEventListener('click', () => {
    const val = parseInt(secondsInput.value, 10) || 0;
    secondsInput.value = String(val >= 59 ? 0 : val + 1);
    applyInputValues();
  });

  minutesInput.addEventListener('change', applyInputValues);
  secondsInput.addEventListener('change', applyInputValues);

  // クイック設定ボタン
  quickButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      const mins = Number(btn.dataset.minutes);
      minutesInput.value = String(mins);
      secondsInput.value = '0';
      applyInputValues();
    });
  });

  // アラーム設定UI
  function updateVolumeSliderUI() {
    const val = volumeSlider.value;
    volumeValue.textContent = `${val}%`;
    volumeSlider.style.setProperty('--val', `${val}%`);
  }

  function updateAlarmToggleUI() {
    const enabled = alarmToggle.checked;
    alarmDetails.classList.toggle('is-disabled', !enabled);
    testSoundBtn.disabled = !enabled;
    if (!enabled) {
      stopAlarmLoop();
    }
  }

  function getPreAlarmSeconds() {
    let sec = parseInt(preAlarmSecondsInput.value, 10);
    if (Number.isNaN(sec) || sec < 1) sec = 1;
    if (sec > 300) sec = 300;
    return sec;
  }

  function updatePreAlarmUI() {
    const enabled = preAlarmToggle.checked;
    preAlarmInputGroup.classList.toggle('is-disabled', !enabled);
    preAlarmSecondsInput.disabled = !enabled;
  }

  volumeSlider.addEventListener('input', () => {
    updateVolumeSliderUI();
    savePreferences();
  });

  alarmToggle.addEventListener('change', () => {
    updateAlarmToggleUI();
    savePreferences();
  });

  soundSelect.addEventListener('change', savePreferences);

  preAlarmToggle.addEventListener('change', () => {
    updatePreAlarmUI();
    savePreferences();
  });

  preAlarmSecondsInput.addEventListener('change', () => {
    preAlarmSecondsInput.value = String(getPreAlarmSeconds());
    savePreferences();
  });

  testSoundBtn.addEventListener('click', () => {
    playAlarmSound(true);
  });

  // ストップウォッチ制御
  function formatStopwatchTime(totalMs) {
    const clamped = Math.max(0, Math.floor(totalMs));
    const mins = Math.floor(clamped / 60000);
    const secs = Math.floor((clamped % 60000) / 1000);
    const millis = clamped % 1000;
    const minStr = mins >= 100 ? String(mins) : String(mins).padStart(2, '0');
    const secStr = String(secs).padStart(2, '0');
    const msStr = String(millis).padStart(3, '0');
    return {
      main: `${minStr}:${secStr}`,
      ms: `.${msStr}`,
      full: `${minStr}:${secStr}.${msStr}`,
    };
  }

  function getStopwatchElapsedMs() {
    if (swState === SW_STATE.RUNNING && swStartPerfMs !== null) {
      return swAccumulatedMs + (performance.now() - swStartPerfMs);
    }
    return swAccumulatedMs;
  }

  function canRecordLap() {
    if (swState === SW_STATE.RUNNING) return true;
    if (swState === SW_STATE.PAUSED) {
      const elapsed = Math.floor(getStopwatchElapsedMs());
      const lastTotal = swLaps.length > 0 ? swLaps[swLaps.length - 1].totalMs : 0;
      return elapsed > lastTotal;
    }
    return false;
  }

  function updateStopwatchDisplay() {
    const elapsedMs = getStopwatchElapsedMs();
    const formatted = formatStopwatchTime(elapsedMs);
    swTimeMain.textContent = formatted.main;
    swTimeMs.textContent = formatted.ms;
    swTimeDisplay.classList.toggle('is-long', formatted.main.length > 5);

    if (elapsedMs <= 0) {
      swProgressCircle.style.strokeDashoffset = String(CIRCUMFERENCE);
    } else {
      const minuteProgress = (elapsedMs % 60000) / 60000;
      const offset = CIRCUMFERENCE * (1 - minuteProgress);
      swProgressCircle.style.strokeDashoffset = String(offset);
    }

    if (swLaps.length > 0 && (swState === SW_STATE.RUNNING || swState === SW_STATE.PAUSED)) {
      const prevTotal = swLaps[swLaps.length - 1].totalMs;
      const currentLapDiff = Math.max(0, Math.floor(elapsedMs) - prevTotal);
      swCurrentLapText.textContent = `現在のラップ +${formatStopwatchTime(currentLapDiff).full}`;
      swCurrentLapText.hidden = false;
    } else {
      swCurrentLapText.hidden = true;
    }

    if (activeMode === MODE.STOPWATCH) {
      updateDocumentTitle();
    }
  }

  function updateStopwatchControls() {
    swRingWrapper.classList.toggle('is-idle', swState === SW_STATE.IDLE);
    swRingWrapper.classList.toggle('is-running', swState === SW_STATE.RUNNING);

    swLapBtn.disabled = !canRecordLap();
    swResetBtn.disabled = swState === SW_STATE.IDLE && swLaps.length === 0;

    if (swState === SW_STATE.IDLE) {
      swStatusText.textContent = '待機中';
      swStartPauseIcon.textContent = '▶';
      swStartPauseText.textContent = 'スタート';
      swStartPauseBtn.classList.remove('is-paused-style');
    } else if (swState === SW_STATE.RUNNING) {
      swStatusText.textContent = '計測中';
      swStartPauseIcon.textContent = '⏸';
      swStartPauseText.textContent = '一時停止';
      swStartPauseBtn.classList.add('is-paused-style');
    } else if (swState === SW_STATE.PAUSED) {
      swStatusText.textContent = '一時停止中';
      swStartPauseIcon.textContent = '▶';
      swStartPauseText.textContent = '再開';
      swStartPauseBtn.classList.remove('is-paused-style');
    }

    updateTabIndicators();
  }

  function renderLapList() {
    swLapCount.textContent = `${swLaps.length}件`;

    if (swLaps.length === 0) {
      swLapEmpty.hidden = false;
      swLapTableWrap.hidden = true;
      swLapList.innerHTML = '';
      return;
    }

    swLapEmpty.hidden = true;
    swLapTableWrap.hidden = false;

    let minSplit = Infinity;
    let maxSplit = -Infinity;
    if (swLaps.length >= 2) {
      swLaps.forEach((lap) => {
        if (lap.splitMs < minSplit) minSplit = lap.splitMs;
        if (lap.splitMs > maxSplit) maxSplit = lap.splitMs;
      });
    }
    const highlightExtremes = swLaps.length >= 2 && minSplit !== maxSplit;

    const fragment = document.createDocumentFragment();
    // 新しい順（降順）で一覧表示
    for (let i = swLaps.length - 1; i >= 0; i--) {
      const lap = swLaps[i];
      const isNewest = i === swLaps.length - 1;
      const isFastest = highlightExtremes && lap.splitMs === minSplit;
      const isSlowest = highlightExtremes && lap.splitMs === maxSplit;

      const li = document.createElement('li');
      li.className = 'lap-item';
      if (isNewest) li.classList.add('is-newest');
      if (isFastest) li.classList.add('is-fastest');
      if (isSlowest) li.classList.add('is-slowest');

      const labelWrap = document.createElement('span');
      labelWrap.className = 'lap-item__label';

      const numSpan = document.createElement('span');
      numSpan.textContent = `ラップ ${lap.number}`;
      labelWrap.appendChild(numSpan);

      if (isFastest || isSlowest) {
        const badge = document.createElement('span');
        badge.className = `lap-badge ${isFastest ? 'lap-badge--fastest' : 'lap-badge--slowest'}`;
        badge.textContent = isFastest ? '最速' : '最遅';
        labelWrap.appendChild(badge);
      }

      const diffSpan = document.createElement('span');
      diffSpan.className = 'lap-item__diff';
      diffSpan.textContent = `+${formatStopwatchTime(lap.splitMs).full}`;

      const totalSpan = document.createElement('span');
      totalSpan.className = 'lap-item__total';
      totalSpan.textContent = formatStopwatchTime(lap.totalMs).full;

      li.appendChild(labelWrap);
      li.appendChild(diffSpan);
      li.appendChild(totalSpan);
      fragment.appendChild(li);
    }

    swLapList.innerHTML = '';
    swLapList.appendChild(fragment);
    swLapList.scrollTop = 0;
  }

  function swTick() {
    if (swState !== SW_STATE.RUNNING) return;
    updateStopwatchDisplay();
    swRafId = requestAnimationFrame(swTick);
  }

  function startStopwatch() {
    if (swState === SW_STATE.RUNNING) return;
    swState = SW_STATE.RUNNING;
    swStartPerfMs = performance.now();
    updateStopwatchControls();
    updateStopwatchDisplay();
    if (swRafId) cancelAnimationFrame(swRafId);
    swRafId = requestAnimationFrame(swTick);
  }

  function pauseStopwatch() {
    if (swState !== SW_STATE.RUNNING) return;
    if (swRafId) {
      cancelAnimationFrame(swRafId);
      swRafId = null;
    }
    swAccumulatedMs = getStopwatchElapsedMs();
    swStartPerfMs = null;
    swState = SW_STATE.PAUSED;
    updateStopwatchControls();
    updateStopwatchDisplay();
  }

  function recordLap() {
    if (!canRecordLap()) return;
    const totalMs = Math.floor(getStopwatchElapsedMs());
    const prevTotalMs = swLaps.length > 0 ? swLaps[swLaps.length - 1].totalMs : 0;
    const splitMs = Math.max(0, totalMs - prevTotalMs);

    swLaps.push({
      number: swLaps.length + 1,
      totalMs,
      splitMs,
    });

    renderLapList();
    updateStopwatchDisplay();
    updateStopwatchControls();
  }

  function resetStopwatch() {
    const elapsedMs = Math.floor(getStopwatchElapsedMs());
    if (elapsedMs > 0 || swLaps.length > 0) {
      addHistoryEntry({
        mode: MODE.STOPWATCH,
        elapsedMs,
        lapCount: swLaps.length,
        recordedAt: Date.now(),
      });
    }

    if (swRafId) {
      cancelAnimationFrame(swRafId);
      swRafId = null;
    }
    swState = SW_STATE.IDLE;
    swAccumulatedMs = 0;
    swStartPerfMs = null;
    swLaps = [];
    renderLapList();
    updateStopwatchControls();
    updateStopwatchDisplay();
  }

  // ストップウォッチボタンイベント
  swStartPauseBtn.addEventListener('click', () => {
    if (swState === SW_STATE.RUNNING) {
      pauseStopwatch();
    } else {
      startStopwatch();
    }
  });

  swLapBtn.addEventListener('click', recordLap);
  swResetBtn.addEventListener('click', resetStopwatch);

  // モード切替タブ制御
  function switchMode(mode) {
    if (mode !== MODE.TIMER && mode !== MODE.STOPWATCH) return;
    activeMode = mode;

    const isTimer = mode === MODE.TIMER;
    tabTimer.classList.toggle('is-active', isTimer);
    tabTimer.setAttribute('aria-selected', String(isTimer));
    tabStopwatch.classList.toggle('is-active', !isTimer);
    tabStopwatch.setAttribute('aria-selected', String(!isTimer));

    timerPanel.hidden = !isTimer;
    stopwatchPanel.hidden = isTimer;

    shortcutLapDivider.hidden = isTimer;
    shortcutLapItem.hidden = isTimer;

    updateTabIndicators();
    updateDocumentTitle();
  }

  tabTimer.addEventListener('click', () => switchMode(MODE.TIMER));
  tabStopwatch.addEventListener('click', () => switchMode(MODE.STOPWATCH));

  [tabTimer, tabStopwatch].forEach((tab) => {
    tab.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
        e.preventDefault();
        const nextMode = activeMode === MODE.TIMER ? MODE.STOPWATCH : MODE.TIMER;
        switchMode(nextMode);
        (nextMode === MODE.TIMER ? tabTimer : tabStopwatch).focus();
      }
    });
  });

  // キーボードショートカット
  document.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement?.tagName;
    const isInputFocused = activeTag === 'INPUT' || activeTag === 'SELECT' || activeTag === 'TEXTAREA';

    if (e.code === 'Space' && !isInputFocused) {
      e.preventDefault();
      if (activeMode === MODE.TIMER) {
        if (currentState === STATE.RUNNING) {
          pauseTimer();
        } else {
          startTimer();
        }
      } else {
        if (swState === SW_STATE.RUNNING) {
          pauseStopwatch();
        } else {
          startStopwatch();
        }
      }
    } else if (e.code === 'KeyL' && !isInputFocused && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (activeMode === MODE.STOPWATCH) {
        e.preventDefault();
        recordLap();
      }
    } else if (e.code === 'Escape') {
      e.preventDefault();
      if (isInputFocused) {
        document.activeElement.blur();
      }
      if (activeMode === MODE.TIMER) {
        resetTimer();
      } else {
        resetStopwatch();
      }
    }
  });

  // 設定の保存・復元
  const STORAGE_KEY = 'stopwatch_timer_prefs_v1';

  function savePreferences() {
    try {
      const prefs = {
        alarmEnabled: alarmToggle.checked,
        volume: Number(volumeSlider.value),
        soundType: soundSelect.value,
        preAlarmEnabled: preAlarmToggle.checked,
        preAlarmSeconds: getPreAlarmSeconds(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_) {
      // localStorage無効環境では無視
    }
  }

  function loadPreferences() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const prefs = JSON.parse(raw);
      if (typeof prefs.alarmEnabled === 'boolean') {
        alarmToggle.checked = prefs.alarmEnabled;
      }
      if (typeof prefs.volume === 'number' && prefs.volume >= 0 && prefs.volume <= 100) {
        volumeSlider.value = String(prefs.volume);
      }
      if (typeof prefs.soundType === 'string') {
        soundSelect.value = prefs.soundType;
      }
      if (typeof prefs.preAlarmEnabled === 'boolean') {
        preAlarmToggle.checked = prefs.preAlarmEnabled;
      }
      if (typeof prefs.preAlarmSeconds === 'number' && prefs.preAlarmSeconds >= 1 && prefs.preAlarmSeconds <= 300) {
        preAlarmSecondsInput.value = String(prefs.preAlarmSeconds);
      }
    } catch (_) {
      // パースエラー時はデフォルト値を使用
    }
  }

  // 計測履歴の保存・復元・表示
  const HISTORY_STORAGE_KEY = 'stopwatch_timer_history_v1';
  const MAX_HISTORY_ITEMS = 5;
  let measurementHistory = [];

  function saveHistory() {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(measurementHistory));
    } catch (_) {
      // localStorage無効環境では無視
    }
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;

      measurementHistory = parsed
        .filter(
          (item) =>
            item &&
            (item.mode === MODE.TIMER || item.mode === MODE.STOPWATCH) &&
            typeof item.elapsedMs === 'number' &&
            Number.isFinite(item.elapsedMs) &&
            item.elapsedMs >= 0 &&
            typeof item.recordedAt === 'number' &&
            Number.isFinite(item.recordedAt)
        )
        .slice(0, MAX_HISTORY_ITEMS);
    } catch (_) {
      measurementHistory = [];
    }
  }

  function formatHistoryTimestamp(timestampMs) {
    const date = new Date(timestampMs);
    if (Number.isNaN(date.getTime())) return '';
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const mins = String(date.getMinutes()).padStart(2, '0');
    return `${month}/${day} ${hours}:${mins}`;
  }

  function renderHistoryList() {
    if (!historyCount || !clearHistoryBtn || !historyEmpty || !historyList) return;

    historyCount.textContent = `${measurementHistory.length}/${MAX_HISTORY_ITEMS}件`;
    clearHistoryBtn.disabled = measurementHistory.length === 0;

    if (measurementHistory.length === 0) {
      historyEmpty.hidden = false;
      historyList.hidden = true;
      historyList.innerHTML = '';
      return;
    }

    historyEmpty.hidden = true;
    historyList.hidden = false;

    const fragment = document.createDocumentFragment();
    measurementHistory.forEach((entry, index) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      if (index === 0) li.classList.add('is-newest');

      const left = document.createElement('div');
      left.className = 'history-item__left';

      const meta = document.createElement('div');
      meta.className = 'history-item__meta';

      const badge = document.createElement('span');
      const isStopwatch = entry.mode === MODE.STOPWATCH;
      badge.className = `history-mode-badge ${isStopwatch ? 'history-mode-badge--stopwatch' : 'history-mode-badge--timer'}`;
      badge.textContent = isStopwatch ? 'ストップウォッチ' : 'タイマー';
      meta.appendChild(badge);

      const sub = document.createElement('span');
      sub.className = 'history-item__sub';
      if (isStopwatch) {
        const lapCount = typeof entry.lapCount === 'number' ? entry.lapCount : 0;
        sub.textContent = lapCount > 0 ? `ラップ ${lapCount}件` : 'ラップなし';
      } else {
        const configuredSec = typeof entry.configuredSeconds === 'number' ? entry.configuredSeconds : 0;
        const statusLabel = entry.finished ? '完了' : '途中リセット';
        sub.textContent = `設定 ${formatTime(configuredSec)} (${statusLabel})`;
      }
      meta.appendChild(sub);

      const dateSpan = document.createElement('span');
      dateSpan.className = 'history-item__date';
      dateSpan.textContent = formatHistoryTimestamp(entry.recordedAt);

      left.appendChild(meta);
      left.appendChild(dateSpan);

      const timeSpan = document.createElement('span');
      timeSpan.className = 'history-item__time';
      if (isStopwatch) {
        timeSpan.textContent = formatStopwatchTime(entry.elapsedMs).full;
      } else {
        const elapsedSec = Math.round(entry.elapsedMs / 1000);
        timeSpan.textContent = formatTime(elapsedSec);
      }

      li.appendChild(left);
      li.appendChild(timeSpan);
      fragment.appendChild(li);
    });

    historyList.innerHTML = '';
    historyList.appendChild(fragment);
  }

  function addHistoryEntry(entry) {
    measurementHistory.unshift(entry);
    if (measurementHistory.length > MAX_HISTORY_ITEMS) {
      measurementHistory = measurementHistory.slice(0, MAX_HISTORY_ITEMS);
    }
    saveHistory();
    renderHistoryList();
  }

  function clearHistory() {
    measurementHistory = [];
    saveHistory();
    renderHistoryList();
  }

  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', clearHistory);
  }

  // 初期化
  loadPreferences();
  loadHistory();
  updateVolumeSliderUI();
  updateAlarmToggleUI();
  updatePreAlarmUI();
  applyInputValues();
  renderLapList();
  renderHistoryList();
  updateStopwatchControls();
  updateStopwatchDisplay();
  switchMode(MODE.TIMER);
})();
