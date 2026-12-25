import './style.css';
import {
  AUDIO_PRESETS,
  AUDIO_PRESET_ORDER,
  LAMP_TEMPS,
  LED_STRIP_ORDER,
  LED_STRIP_PRESETS,
  MIXER_TRACKS,
  TIME_ORDER,
  TIME_PRESETS,
  WEATHER_ORDER,
  WEATHER_PRESETS,
  getAudioPreset,
  getLampTemp,
  getLedStripPreset,
  getTimePreset,
  getWeatherPreset
} from './core/config.js';
import { PomodoroTimer } from './core/pomodoro.js';
import { SoundscapeEngine } from './audio/soundscape.js';
import { DeskScene } from './scene/deskScene.js';

const RING_CIRCUMFERENCE = 2 * Math.PI * 52;

const state = {
  timeId: 'midnight',
  weatherId: 'rain',
  cameraId: 'overview',
  lampOn: true,
  lampTempId: 'warm',
  ledStripId: 'amber',
  clockMode: 'clock',
  vinylSpinning: true,
  panelCollapsed: window.innerWidth <= 768,
  cinemaMode: false
};

const appRoot = document.getElementById('app');
const soundscape = new SoundscapeEngine();
const toastEl = document.getElementById('toast-pill');
const hoverHintEl = document.getElementById('hover-hint');
const panelEl = document.getElementById('control-panel');
const btnTogglePanel = document.getElementById('btn-toggle-panel');
const btnMobilePanel = document.getElementById('btn-mobile-panel');
const labelMobilePanel = document.getElementById('label-mobile-panel');
const btnCinema = document.getElementById('btn-cinema');
const btnExitCinema = document.getElementById('btn-exit-cinema');
let toastTimer = null;

function showToast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('flash');
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('flash'), 1800);
}

const scene = new DeskScene(document.getElementById('scene-container'), {
  onInteract(tag) {
    if (tag === 'lamp') {
      toggleLamp();
    } else if (tag === 'keyboard') {
      soundscape.playKeyClick(0.92 + Math.random() * 0.18);
      showToast('机械键盘 · 清脆轴体敲击');
    } else if (tag === 'scope') {
      cycleScopeWaveform();
    } else if (tag === 'vinyl') {
      toggleVinyl();
    } else if (tag === 'coffee') {
      soundscape.playCoffeeSip();
      showToast('热拿铁 · 轻啜一口，暖意加满');
    } else if (tag === 'clock') {
      toggleClockMode();
    } else if (tag === 'devboard') {
      soundscape.playDevBoardClick();
      showToast('STM32 开发板 · 已触发软复位');
    }
  },
  onHover(tag, label) {
    if (hoverHintEl) {
      hoverHintEl.textContent = tag
        ? label
        : '拖拽旋转视角 · 滚轮缩放 · 按 H 切换影院模式 · 真键盘打字触发机械轴';
    }
  }
});

// Build dynamic UI controls
const timeGrid = document.getElementById('time-grid');
for (const id of TIME_ORDER) {
  const p = TIME_PRESETS[id];
  const btn = document.createElement('button');
  btn.className = 'seg-btn';
  btn.dataset.time = id;
  btn.innerHTML = `<span class="seg-icon">${p.icon}</span><span>${p.label}</span>`;
  btn.addEventListener('click', () => applyTime(id));
  timeGrid.appendChild(btn);
}

const weatherGrid = document.getElementById('weather-grid');
for (const id of WEATHER_ORDER) {
  const p = WEATHER_PRESETS[id];
  const btn = document.createElement('button');
  btn.className = 'seg-btn';
  btn.dataset.weather = id;
  btn.innerHTML = `<span class="seg-icon">${p.icon}</span><span>${p.label}</span>`;
  btn.addEventListener('click', () => applyWeather(id));
  weatherGrid.appendChild(btn);
}

const lampTempGrid = document.getElementById('lamp-temp-grid');
for (const t of LAMP_TEMPS) {
  const btn = document.createElement('button');
  btn.className = 'seg-btn';
  btn.dataset.lampTemp = t.id;
  btn.innerHTML = `<span>${t.kelvin}K</span><span style="font-size:10px;opacity:.75">${t.label.split(' ')[1]}</span>`;
  btn.addEventListener('click', () => applyLamp(true, t.id));
  lampTempGrid.appendChild(btn);
}

const ledStripGrid = document.getElementById('led-strip-grid');
for (const id of LED_STRIP_ORDER) {
  const p = LED_STRIP_PRESETS[id];
  const btn = document.createElement('button');
  btn.className = 'led-btn';
  btn.dataset.ledStrip = id;
  btn.innerHTML = `<span class="led-swatch" style="background:${p.swatch};color:${p.swatch}"></span><span>${p.label}</span>`;
  btn.addEventListener('click', () => applyLedStrip(id));
  ledStripGrid.appendChild(btn);
}

const presetListEl = document.getElementById('audio-preset-list');
for (const id of AUDIO_PRESET_ORDER) {
  const p = AUDIO_PRESETS[id];
  const btn = document.createElement('button');
  btn.className = 'preset-card';
  btn.dataset.audioPreset = id;
  btn.innerHTML = `<div class="preset-card-title">${p.label}</div><div class="preset-card-desc">${p.desc}</div>`;
  btn.addEventListener('click', () => applyAudioPreset(id));
  presetListEl.appendChild(btn);
}

const mixerTracksEl = document.getElementById('mixer-tracks');
const trackSliders = {};
const trackValueLabels = {};
const trackMeterBars = {};
for (const track of MIXER_TRACKS) {
  const row = document.createElement('div');
  row.className = 'slider-row';
  const pct = Math.round(track.defaultVolume * 100);
  row.innerHTML = `
    <span class="slider-name-wrap">
      <span class="slider-name">${track.icon} ${track.label}</span>
      <span class="audio-meter" aria-hidden="true">
        <span class="audio-meter-bar"></span>
        <span class="audio-meter-bar"></span>
        <span class="audio-meter-bar"></span>
        <span class="audio-meter-bar"></span>
      </span>
    </span>
    <input type="range" min="0" max="100" value="${pct}" data-track="${track.id}" aria-label="${track.label}音量" />
    <span class="slider-val">${pct}%</span>
  `;
  const slider = row.querySelector('input');
  const valEl = row.querySelector('.slider-val');
  trackMeterBars[track.id] = Array.from(row.querySelectorAll('.audio-meter-bar'));
  slider.addEventListener('input', () => {
    const v = Number(slider.value) / 100;
    soundscape.setTrackVolume(track.id, v);
    valEl.textContent = `${slider.value}%`;
    if (track.id === 'lofi') {
      state.vinylSpinning = v > 0.01;
      scene.setVinylSpinning(state.vinylSpinning);
      syncVinylUI();
    }
    syncAudioPresetHighlight(null);
    updateAudioStatusLabel();
  });
  trackSliders[track.id] = slider;
  trackValueLabels[track.id] = valEl;
  mixerTracksEl.appendChild(row);
}

const sliderMaster = document.getElementById('slider-master');
const valMaster = document.getElementById('val-master');
sliderMaster.addEventListener('input', () => {
  const v = Number(sliderMaster.value) / 100;
  soundscape.setMasterVolume(v);
  valMaster.textContent = `${sliderMaster.value}%`;
  updateAudioStatusLabel();
});

// Live bouncing audio meters (~16fps)
let meterTime = 0;
window.setInterval(() => {
  meterTime += 0.065;
  const levels = soundscape.getTrackLevels(meterTime);
  for (const track of MIXER_TRACKS) {
    const bars = trackMeterBars[track.id];
    const lvl = levels[track.id] || 0;
    if (!bars) continue;
    bars.forEach((bar, i) => {
      const wave = 0.55 + 0.45 * Math.sin(meterTime * (5 + i * 2.1) + i * 1.3);
      const px = lvl > 0.01 ? Math.max(2, Math.round(lvl * wave * 13)) : 2;
      bar.style.height = `${px}px`;
      bar.style.opacity = lvl > 0.01 ? '0.95' : '0.28';
    });
  }
}, 65);

function updateAudioStatusLabel() {
  const el = document.getElementById('label-audio-status');
  if (!el) return;
  if (soundscape.state.muted) el.textContent = '已静音';
  else if (soundscape.initialized) el.textContent = '声景播放中';
  else el.textContent = '点击滑块或预设启动';
}

function syncAudioPresetHighlight(activeId) {
  presetListEl.querySelectorAll('.preset-card').forEach((el) => {
    el.classList.toggle('active', el.dataset.audioPreset === activeId);
  });
}

function syncStatusStrip() {
  const t = getTimePreset(state.timeId);
  const w = getWeatherPreset(state.weatherId);
  const el = document.getElementById('status-atmosphere');
  if (el) el.textContent = `${t.icon} ${t.label} · ${w.icon} ${w.label}`;
}

function applyTime(id, silent = false) {
  const preset = getTimePreset(id);
  state.timeId = preset.id;
  scene.setTime(preset.id);
  const labelEn = document.getElementById('label-time-en');
  if (labelEn) labelEn.textContent = preset.en;
  timeGrid.querySelectorAll('.seg-btn').forEach((b) => {
    const isActive = b.dataset.time === preset.id;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-pressed', String(isActive));
  });
  syncStatusStrip();
  if (!silent) showToast(`氛围切换：${preset.label} ${preset.en}`);
}

function applyWeather(id, silent = false) {
  const preset = getWeatherPreset(id);
  state.weatherId = preset.id;
  scene.setWeather(preset.id);
  const labelEn = document.getElementById('label-weather-en');
  if (labelEn) labelEn.textContent = preset.en;
  weatherGrid.querySelectorAll('.seg-btn').forEach((b) => {
    const isActive = b.dataset.weather === preset.id;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-pressed', String(isActive));
  });
  syncStatusStrip();
  if (!silent) showToast(`窗外天气：${preset.label}`);
}

function applyLamp(isOn, tempId = state.lampTempId, silent = false) {
  state.lampOn = Boolean(isOn);
  const temp = getLampTemp(tempId);
  state.lampTempId = temp.id;
  scene.setLamp(state.lampOn, state.lampTempId);

  const toggleBtn = document.getElementById('btn-lamp-toggle');
  toggleBtn.classList.toggle('active', state.lampOn);
  toggleBtn.setAttribute('aria-pressed', String(state.lampOn));
  toggleBtn.textContent = state.lampOn ? '已开启' : '已关闭';

  lampTempGrid.querySelectorAll('.seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.lampTemp === state.lampTempId);
  });
  if (!silent) showToast(state.lampOn ? `台灯已开启 · ${temp.label}` : '台灯已关闭');
}

function applyLedStrip(presetId, silent = false) {
  const p = getLedStripPreset(presetId);
  state.ledStripId = p.id;
  scene.setLedStrip(p.id);
  const labelEl = document.getElementById('label-led-name');
  if (labelEl) labelEl.textContent = p.label;
  ledStripGrid.querySelectorAll('.led-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.ledStrip === p.id);
  });
  if (!silent) showToast(`桌后灯带：${p.label}`);
}

function toggleLamp() {
  applyLamp(!state.lampOn, state.lampTempId);
  soundscape.playLampSwitch(state.lampOn);
}

function syncClockModeUI() {
  const btn = document.getElementById('btn-clock-mode');
  const lbl = document.getElementById('label-clock-mode');
  if (btn) btn.classList.toggle('active', state.clockMode === 'pomodoro');
  if (lbl) lbl.textContent = state.clockMode === 'pomodoro' ? '番茄倒计时' : '实时时钟';
}

function setClockMode(mode, silent = false) {
  state.clockMode = scene.setClockMode(mode);
  syncClockModeUI();
  if (!silent) {
    showToast(state.clockMode === 'pomodoro' ? '辉光管时钟 · 切换为番茄倒计时' : '辉光管时钟 · 切换为实时时钟');
  }
}

function toggleClockMode() {
  soundscape.playClockTick();
  setClockMode(state.clockMode === 'clock' ? 'pomodoro' : 'clock');
}

function cycleScopeWaveform() {
  const wf = scene.cycleWaveform();
  document.getElementById('label-scope-wave').textContent = wf.label;
  soundscape.playScopeBeep();
  showToast(`示波器波形：${wf.label}`);
}

function syncVinylUI() {
  const btn = document.getElementById('btn-vinyl-toggle');
  const label = document.getElementById('label-vinyl-state');
  btn.classList.toggle('active', state.vinylSpinning);
  label.textContent = state.vinylSpinning ? '旋转中' : '已暂停';
}

function toggleVinyl() {
  state.vinylSpinning = !state.vinylSpinning;
  scene.setVinylSpinning(state.vinylSpinning);
  syncVinylUI();
  const nextLofi = state.vinylSpinning ? Math.max(0.45, Number(trackSliders.lofi.value) / 100) : 0;
  soundscape.setTrackVolume('lofi', nextLofi);
  const pct = Math.round(nextLofi * 100);
  trackSliders.lofi.value = String(pct);
  trackValueLabels.lofi.textContent = `${pct}%`;
  updateAudioStatusLabel();
  showToast(state.vinylSpinning ? '黑胶唱机 · 开始旋转' : '黑胶唱机 · 已暂停');
}

function applyAudioPreset(presetId) {
  const p = getAudioPreset(presetId);
  applyTime(p.time, true);
  applyWeather(p.weather, true);
  applyLamp(p.lampOn, p.lampTemp, true);
  if (p.ledStrip) applyLedStrip(p.ledStrip, true);
  soundscape.applyTracks(p.tracks, p.id);

  for (const [k, v] of Object.entries(p.tracks)) {
    const pct = Math.round(v * 100);
    if (trackSliders[k]) trackSliders[k].value = String(pct);
    if (trackValueLabels[k]) trackValueLabels[k].textContent = `${pct}%`;
  }
  state.vinylSpinning = p.tracks.lofi > 0.01;
  scene.setVinylSpinning(state.vinylSpinning);
  syncVinylUI();
  syncAudioPresetHighlight(p.id);
  updateAudioStatusLabel();
  showToast(`已套用氛围预设：${p.label}`);
}

// Camera bookmarks
document.querySelectorAll('[data-camera]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const camId = btn.dataset.camera;
    state.cameraId = camId;
    scene.setCamera(camId);
    document.querySelectorAll('[data-camera]').forEach((b) => {
      b.classList.toggle('active', b.dataset.camera === camId);
    });
  });
});

// Panel collapse & tabs
function syncPanelCollapsed() {
  panelEl.classList.toggle('collapsed', state.panelCollapsed);
  const expanded = String(!state.panelCollapsed);
  if (btnTogglePanel) btnTogglePanel.setAttribute('aria-expanded', expanded);
  if (btnMobilePanel) btnMobilePanel.setAttribute('aria-expanded', expanded);
  if (labelMobilePanel) labelMobilePanel.textContent = state.panelCollapsed ? '控制台' : '收起';
}

function togglePanel() {
  state.panelCollapsed = !state.panelCollapsed;
  syncPanelCollapsed();
}

btnTogglePanel.addEventListener('click', togglePanel);
if (btnMobilePanel) btnMobilePanel.addEventListener('click', togglePanel);

// Cinema / Focus Mode (H key or top button)
function setCinemaMode(active) {
  state.cinemaMode = Boolean(active);
  appRoot.classList.toggle('cinema-mode', state.cinemaMode);
  btnCinema.setAttribute('aria-pressed', String(state.cinemaMode));
  if (!state.cinemaMode) {
    showToast('已退出影院模式');
  }
}

function toggleCinemaMode() {
  setCinemaMode(!state.cinemaMode);
}

btnCinema.addEventListener('click', toggleCinemaMode);
btnExitCinema.addEventListener('click', () => setCinemaMode(false));

function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    const active = b.dataset.tab === tabId;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.tab-pane').forEach((pane) => {
    pane.classList.toggle('active', pane.id === `tab-${tabId}`);
  });
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Scene interactive buttons
document.getElementById('btn-lamp-toggle').addEventListener('click', toggleLamp);
document.getElementById('btn-clock-mode').addEventListener('click', toggleClockMode);
document.getElementById('btn-scope-wave').addEventListener('click', cycleScopeWaveform);
document.getElementById('btn-vinyl-toggle').addEventListener('click', toggleVinyl);
document.getElementById('btn-key-test').addEventListener('click', () => {
  scene.triggerKeyPress();
  soundscape.playKeyClick(0.92 + Math.random() * 0.2);
  showToast('机械键盘 · 轴体敲击');
});

// Mute button
const btnMute = document.getElementById('btn-mute');
btnMute.addEventListener('click', () => {
  const nextMuted = !soundscape.state.muted;
  soundscape.setMuted(nextMuted);
  btnMute.setAttribute('aria-pressed', String(nextMuted));
  updateAudioStatusLabel();
  showToast(nextMuted ? '已全局静音' : '已恢复声景输出');
});

// Postcard PNG export
document.getElementById('btn-postcard').addEventListener('click', () => {
  const dataUrl = scene.exportPostcardDataURL();
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  link.download = `deskscape-postcard-${stamp}.png`;
  link.href = dataUrl;
  link.click();
  showToast('高清明信片已导出为 PNG');
});

// Physical keyboard: H toggles Cinema Mode; any other key maps spatially to 3D mechanical keyboard + ripple!
window.addEventListener('keydown', (e) => {
  if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyH' && !e.repeat) {
    toggleCinemaMode();
    return;
  }
  scene.triggerKeyByCode(e.code);
  const hash = e.code.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  soundscape.playKeyClick(0.88 + (hash % 15) * 0.018);
});

// Pomodoro Timer integration
const pomoRingFg = document.getElementById('pomo-ring-fg');
const pomoClockEl = document.getElementById('pomo-clock');
const pomoPhaseBadge = document.getElementById('pomo-phase-badge');
const btnPomoToggle = document.getElementById('btn-pomo-toggle');
const statusPomoEl = document.getElementById('status-pomo');
const statCountEl = document.getElementById('stat-count');
const statMinutesEl = document.getElementById('stat-minutes');
const customRowEl = document.getElementById('pomo-custom-row');

function renderPomodoro(s) {
  pomoClockEl.textContent = s.formatted;
  pomoPhaseBadge.textContent = s.phase === 'focus'
    ? (s.status === 'running' ? '专注进行中' : '专注准备')
    : (s.status === 'running' ? '休息放松中' : '休息准备');

  const offset = RING_CIRCUMFERENCE * (1 - s.progress);
  pomoRingFg.style.strokeDashoffset = String(offset);
  pomoRingFg.style.stroke = s.phase === 'focus' ? '#f6ad55' : '#48ffab';

  btnPomoToggle.textContent = s.status === 'running' ? '暂停' : (s.status === 'paused' ? '继续' : '开始专注');
  statusPomoEl.textContent = `${s.phase === 'focus' ? '🍅' : '☕'} ${s.formatted}`;
  statCountEl.textContent = String(s.stats.completedCount);
  statMinutesEl.textContent = `${s.stats.focusedMinutes} 分钟`;

  document.querySelectorAll('[data-pomo-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.pomoMode === s.mode);
  });
  customRowEl.classList.toggle('hidden', s.mode !== 'custom');

  // Sync 3D Nixie clock display; auto-switch to pomodoro mode when timer starts running
  scene.updatePomodoroDisplay(s);
  if (s.status === 'running' && state.clockMode !== 'pomodoro') {
    setClockMode('pomodoro', true);
  }
}

const pomodoro = new PomodoroTimer({
  onChange: renderPomodoro,
  onPhaseComplete({ completedPhase }) {
    soundscape.playChime();
    showToast(completedPhase === 'focus' ? '🎉 完成一个番茄专注！休息一下吧' : '☕ 休息结束，准备进入下一轮专注');
  }
});

window.setInterval(() => {
  if (pomodoro.status === 'running') {
    pomodoro.tick(1);
  }
}, 1000);

btnPomoToggle.addEventListener('click', () => {
  soundscape.ensureStarted();
  pomodoro.toggle();
});
document.getElementById('btn-pomo-reset').addEventListener('click', () => pomodoro.reset());
document.getElementById('btn-pomo-skip').addEventListener('click', () => pomodoro.switchPhase());

document.querySelectorAll('[data-pomo-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.pomoMode;
    if (mode === 'custom') {
      const f = Number(document.getElementById('input-custom-focus').value);
      const b = Number(document.getElementById('input-custom-break').value);
      pomodoro.setMode('custom', f, b);
    } else {
      pomodoro.setMode(mode);
    }
  });
});

document.getElementById('btn-apply-custom').addEventListener('click', () => {
  const f = Number(document.getElementById('input-custom-focus').value);
  const b = Number(document.getElementById('input-custom-break').value);
  pomodoro.setMode('custom', f, b);
  showToast(`已设置自定义番茄：${pomodoro.focusMin} / ${pomodoro.breakMin} 分钟`);
});

statusPomoEl.addEventListener('click', () => {
  state.panelCollapsed = false;
  syncPanelCollapsed();
  switchTab('pomodoro');
});

// Initial sync (single source of truth)
applyTime('midnight', true);
applyWeather('rain', true);
applyLamp(true, 'warm', true);
applyLedStrip('amber', true);
setClockMode('clock', true);
syncVinylUI();
syncAudioPresetHighlight('midnight-code');
syncPanelCollapsed();
renderPomodoro(pomodoro.getState());
