// DeskScape v3.0 A · Bootstrap, Interactive Events, Postcard Export & Main Loop
import { THEMES, interpolateTheme } from "./themes.js";
import {
  LOFI_TRACKS,
  createInitialState,
  setThemeState,
  toggleLampState,
  petCatState,
  refillCoffeeState,
  cycleVinylState,
  triggerKeyThockState,
  applyAudioPreset,
  setTrackVolume,
  showToast
} from "./state.js";
import { togglePomodoro, tickPomodoro, formatClockDigits } from "./pomodoro.js";
import { SoundscapeEngine } from "./audio.js";
import {
  createParticleSystems,
  updateParticles,
  spawnCatHearts,
  spawnKeyRipple,
  spawnMusicNotes
} from "./particles.js";
import { DeskSceneRenderer } from "./scene.js";

const appEl = document.getElementById("app");
const canvas = document.getElementById("scene-canvas");
const moodDot = document.getElementById("mood-dot");
const moodTitle = document.getElementById("mood-title");
const moodSub = document.getElementById("mood-sub");
const hintPill = document.getElementById("hint-pill");
const hoverTip = document.getElementById("hover-tip");
const toastPill = document.getElementById("toast-pill");
const mixerDrawer = document.getElementById("mixer-drawer");
const btnMixer = document.getElementById("btn-mixer");
const btnPomodoro = document.getElementById("btn-pomodoro");
const pomoLabel = document.getElementById("pomo-label");
const btnCinema = document.getElementById("btn-cinema");
const btnCinemaExit = document.getElementById("btn-cinema-exit");
const btnPostcard = document.getElementById("btn-postcard");
const btnMuteDrawer = document.getElementById("btn-mute-drawer");

const state = createInitialState();
const audio = new SoundscapeEngine();
const particles = createParticleSystems();
const renderer = new DeskSceneRenderer(canvas);

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

function ensureAudioUnlocked() {
  if (!state.audioUnlocked) {
    if (audio.unlock()) {
      state.audioUnlocked = true;
      audio.syncVolumes(state.volumes, state.muted, state.audioPreset, state.vinylPlaying, state.vinylTrackIndex);
    }
  }
}

function updateMoodUI() {
  const theme = THEMES[state.themeId];
  moodTitle.textContent = theme.name;
  moodSub.textContent = theme.subtitle;
  moodDot.style.background = theme.accentHex;
  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.theme === state.themeId);
  });
}

function updateMixerUI() {
  document.querySelectorAll("input[data-track]").forEach((input) => {
    const tr = input.dataset.track;
    const pct = Math.round((state.volumes[tr] || 0) * 100);
    input.value = String(pct);
    const valEl = document.querySelector(`[data-val="${tr}"]`);
    if (valEl) valEl.textContent = `${pct}%`;
  });
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === state.audioPreset);
  });
  btnMuteDrawer.classList.toggle("muted", state.muted);
  btnMuteDrawer.querySelectorAll(".vol-waves").forEach((el) => {
    el.style.display = state.muted ? "none" : "";
  });
  btnMuteDrawer.querySelectorAll(".vol-slash").forEach((el) => {
    el.style.display = state.muted ? "" : "none";
  });
}

function updatePomodoroUI() {
  const p = state.pomodoro;
  btnPomodoro.classList.toggle("active", p.active && p.running);
  if (p.active) {
    const d = formatClockDigits(p);
    pomoLabel.textContent = `${d.left}:${d.right}`;
  } else {
    pomoLabel.textContent = "专注";
  }
}

function triggerToast(text) {
  showToast(state, text, 2.2);
  toastPill.textContent = text;
  toastPill.classList.add("visible");
}

function hideHint() {
  if (hintPill && !hintPill.classList.contains("hidden")) {
    hintPill.classList.add("hidden");
  }
}

function setCinemaMode(on) {
  state.cinemaMode = !!on;
  appEl.classList.toggle("cinema", state.cinemaMode);
  btnCinema.classList.toggle("active", state.cinemaMode);
  if (state.cinemaMode) {
    state.mixerOpen = false;
    mixerDrawer.classList.remove("open");
    btnMixer.classList.remove("active");
  }
}

function handleDeskItemClick(id) {
  ensureAudioUnlocked();
  hideHint();

  if (id === "lamp") {
    const on = toggleLampState(state);
    audio.playLampSwitch();
    triggerToast(on ? "暖光百褶台灯 · 已开启" : "暖光百褶台灯 · 已熄灭，静享雨夜微光");
  } else if (id === "cat") {
    petCatState(state);
    audio.playCatPurr();
    const pos = renderer.getAnchor("cat");
    spawnCatHearts(particles, pos.x, pos.y - 20, 4);
    triggerToast("轻抚了打盹橘猫 · 咕噜咕噜");
  } else if (id === "coffee") {
    refillCoffeeState(state);
    audio.playCoffeePour();
    triggerToast("手冲咖啡已续杯 · 热气袅袅");
  } else if (id === "vinyl") {
    const track = cycleVinylState(state);
    audio.syncVolumes(state.volumes, state.muted, state.audioPreset, state.vinylPlaying, state.vinylTrackIndex);
    audio.triggerLofiPreview();
    const pos = renderer.getAnchor("vinyl");
    spawnMusicNotes(particles, pos.x, pos.y - 20);
    triggerToast(`黑胶唱机 · ${track.name}`);
  } else if (id === "keyboard") {
    triggerKeyThockState(state);
    audio.playKeyThock();
    const pos = renderer.getAnchor("keyboard");
    spawnKeyRipple(particles, pos.x, pos.y);
  } else if (id === "clock") {
    state.pomodoro = togglePomodoro(state.pomodoro);
    updatePomodoroUI();
    audio.playLampSwitch();
    triggerToast(state.pomodoro.running ? "25 分钟柔和番茄专注已开启" : "番茄专注已暂停");
  }
}

// Pointer / Parallax / Hit testing
canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  state.pointer.targetX = (x / rect.width) * 2 - 1;
  state.pointer.targetY = (y / rect.height) * 2 - 1;

  const hit = renderer.hitTest(x, y);
  state.hoveredItem = hit ? hit.id : null;
  canvas.classList.toggle("interactive-hover", !!hit);

  if (hit && !state.cinemaMode) {
    hoverTip.textContent = hit.label;
    hoverTip.style.left = `${e.clientX}px`;
    hoverTip.style.top = `${e.clientY - 10}px`;
    hoverTip.classList.add("visible");
  } else {
    hoverTip.classList.remove("visible");
  }
});

canvas.addEventListener("pointerleave", () => {
  state.hoveredItem = null;
  canvas.classList.remove("interactive-hover");
  hoverTip.classList.remove("visible");
});

canvas.addEventListener("pointerdown", (e) => {
  if (state.mixerOpen) {
    state.mixerOpen = false;
    mixerDrawer.classList.remove("open");
    btnMixer.classList.remove("active");
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const hit = renderer.hitTest(x, y);
  if (hit) {
    handleDeskItemClick(hit.id);
  } else {
    ensureAudioUnlocked();
  }
});

// Physical keyboard: H for cinema mode, Esc closes drawer, any other typing key plays soft thock!
window.addEventListener("keydown", (e) => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (e.key === "h" || e.key === "H") {
    setCinemaMode(!state.cinemaMode);
    return;
  }
  if (e.key === "Escape") {
    if (state.cinemaMode) setCinemaMode(false);
    if (state.mixerOpen) {
      state.mixerOpen = false;
      mixerDrawer.classList.remove("open");
      btnMixer.classList.remove("active");
    }
    return;
  }
  if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key.length === 1) {
    ensureAudioUnlocked();
    hideHint();
    triggerKeyThockState(state);
    audio.playKeyThock();
    const pos = renderer.getAnchor("keyboard");
    spawnKeyRipple(particles, pos.x, pos.y);
  }
});

// Theme buttons
document.querySelectorAll(".theme-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    ensureAudioUnlocked();
    hideHint();
    const id = btn.dataset.theme;
    if (setThemeState(state, id)) {
      updateMoodUI();
      triggerToast(`切换至 ${THEMES[id].name} · ${THEMES[id].subtitle}`);
    }
  });
});

// Mixer toggle & controls
btnMixer.addEventListener("click", (e) => {
  e.stopPropagation();
  ensureAudioUnlocked();
  state.mixerOpen = !state.mixerOpen;
  mixerDrawer.classList.toggle("open", state.mixerOpen);
  mixerDrawer.setAttribute("aria-hidden", String(!state.mixerOpen));
  btnMixer.classList.toggle("active", state.mixerOpen);
});

document.querySelectorAll("input[data-track]").forEach((input) => {
  input.addEventListener("input", () => {
    ensureAudioUnlocked();
    const tr = input.dataset.track;
    setTrackVolume(state, tr, Number(input.value) / 100);
    updateMixerUI();
    audio.syncVolumes(state.volumes, state.muted, state.audioPreset, state.vinylPlaying, state.vinylTrackIndex);
  });
});

document.querySelectorAll(".preset-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    ensureAudioUnlocked();
    applyAudioPreset(state, btn.dataset.preset);
    updateMixerUI();
    audio.syncVolumes(state.volumes, state.muted, state.audioPreset, state.vinylPlaying, state.vinylTrackIndex);
    triggerToast(`声景预设 · ${btn.textContent}`);
  });
});

btnMuteDrawer.addEventListener("click", () => {
  ensureAudioUnlocked();
  state.muted = !state.muted;
  updateMixerUI();
  audio.syncVolumes(state.volumes, state.muted, state.audioPreset, state.vinylPlaying, state.vinylTrackIndex);
  triggerToast(state.muted ? "已静音" : "已恢复声景");
});

// Pomodoro dock button
btnPomodoro.addEventListener("click", () => {
  ensureAudioUnlocked();
  state.pomodoro = togglePomodoro(state.pomodoro);
  updatePomodoroUI();
  audio.playLampSwitch();
  triggerToast(state.pomodoro.running ? "25 分钟柔和番茄专注已开启" : "番茄专注已暂停");
});

// Cinema button
btnCinema.addEventListener("click", () => setCinemaMode(!state.cinemaMode));
btnCinemaExit.addEventListener("click", () => setCinemaMode(false));

// Postcard PNG Export
btnPostcard.addEventListener("click", () => {
  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = canvas.width;
  exportCanvas.height = canvas.height;
  const ectx = exportCanvas.getContext("2d");
  ectx.drawImage(canvas, 0, 0);

  // Subtle poetic postcard stamp in bottom-right
  const pad = Math.round(exportCanvas.width * 0.025);
  const theme = THEMES[state.themeId];
  ectx.fillStyle = "rgba(255, 244, 228, 0.72)";
  ectx.font = `500 ${Math.max(16, Math.round(exportCanvas.width * 0.015))}px "PingFang SC", "Noto Sans SC", sans-serif`;
  ectx.textAlign = "right";
  ectx.fillText(`DeskScape · ${theme.name}`, exportCanvas.width - pad, exportCanvas.height - pad);

  const link = document.createElement("a");
  link.download = `deskscape-${state.themeId}.png`;
  link.href = exportCanvas.toDataURL("image/png");
  link.click();
  triggerToast("已导出高清明信片 PNG");
});

// 1-second Pomodoro tick
setInterval(() => {
  if (state.pomodoro.active && state.pomodoro.running) {
    const res = tickPomodoro(state.pomodoro, 1);
    state.pomodoro = res.state;
    updatePomodoroUI();
    if (res.finished) {
      audio.playSingingBowl();
      triggerToast("一段专注时光结束 · 休息片刻吧");
    }
  }
}, 1000);

// Initialize UI
updateMoodUI();
updateMixerUI();
updatePomodoroUI();

// Main 60fps Animation Loop
let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  const t = ts / 1000;

  // Smooth parallax pointer damping
  state.pointer.x += (state.pointer.targetX - state.pointer.x) * Math.min(1, dt * 4.5);
  state.pointer.y += (state.pointer.targetY - state.pointer.y) * Math.min(1, dt * 4.5);

  // Smooth theme transition
  if (state.themeTransition < 1) {
    state.themeTransition = Math.min(1, state.themeTransition + dt * 1.15);
  }
  const activeTheme = interpolateTheme(
    THEMES[state.prevThemeId],
    THEMES[state.themeId],
    state.themeTransition
  );

  // Smooth lamp brightness transition
  const targetLamp = state.lampOn ? 1 : 0;
  state.lampBrightness += (targetLamp - state.lampBrightness) * Math.min(1, dt * 5.2);

  // Interactive timers
  if (state.catHappyTimer > 0) state.catHappyTimer = Math.max(0, state.catHappyTimer - dt);
  if (state.coffeeSteamBoost > 0) state.coffeeSteamBoost = Math.max(0, state.coffeeSteamBoost - dt);
  if (state.keyRippleTimer > 0) state.keyRippleTimer = Math.max(0, state.keyRippleTimer - dt);
  if (state.keyGlowPulse > 0) state.keyGlowPulse = Math.max(0, state.keyGlowPulse - dt * 2.2);

  // Vinyl rotation & tonearm glide
  if (state.vinylPlaying) {
    state.vinylAngle += dt * 1.85;
  }
  const targetArm = state.vinylPlaying ? 1 : 0;
  state.tonearmProgress += (targetArm - state.tonearmProgress) * Math.min(1, dt * 4);

  // Toast auto-hide
  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) {
      toastPill.classList.remove("visible");
    }
  }

  updateParticles(particles, dt, activeTheme, state);
  renderer.render(t, state, activeTheme, particles);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
