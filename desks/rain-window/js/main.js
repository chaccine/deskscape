import { SCENES, createSceneTransition, switchScene, stepSceneTransition, getSceneByIndex } from "./scenes.js";
import { FogCanvasController } from "./fog.js";
import { createChimeState, impulseChime, stepChime } from "./chime.js";
import { createBreathState, toggleBreath, stepBreath } from "./breath.js";
import { createTimerState, setTimerMode, stepTimer, formatTimeMMSS } from "./timer.js";
import { AUDIO_TRACKS, SoundscapeEngine } from "./audio.js";
import { RainWindowRenderer } from "./rain-shader.js";
import { ForegroundRenderer } from "./foreground.js";
import { exportPostcard } from "./postcard.js";

// DOM elements
const rainCanvas = document.getElementById("rainCanvas");
const fgCanvas = document.getElementById("fgCanvas");
const clockTimeEl = document.getElementById("clockTime");
const clockDateEl = document.getElementById("clockDate");
const scenePoemEl = document.getElementById("scenePoem");
const gestureHintEl = document.getElementById("gestureHint");
const desktopScenePills = document.getElementById("desktopScenePills");
const mobileSceneGrid = document.getElementById("mobileSceneGrid");
const mobileSceneBtn = document.getElementById("mobileSceneBtn");
const mobileSceneLabel = document.getElementById("mobileSceneLabel");
const audioToggleBtn = document.getElementById("audioToggleBtn");
const breathBtn = document.getElementById("breathBtn");
const fogBtn = document.getElementById("fogBtn");
const timerBtn = document.getElementById("timerBtn");
const timerDockLabel = document.getElementById("timerDockLabel");
const postcardBtn = document.getElementById("postcardBtn");
const hideHudBtn = document.getElementById("hideHudBtn");
const restoreHudBtn = document.getElementById("restoreHudBtn");

const mixerPopover = document.getElementById("mixerPopover");
const mixerMuteBtn = document.getElementById("mixerMuteBtn");
const mixerList = document.getElementById("mixerList");

const timerPopover = document.getElementById("timerPopover");
const timerDisplay = document.getElementById("timerDisplay");
const timerStartBtn = document.getElementById("timerStartBtn");
const timerResetBtn = document.getElementById("timerResetBtn");
const timerCountBadge = document.getElementById("timerCountBadge");

const scenePopover = document.getElementById("scenePopover");
const toastEl = document.getElementById("toast");

// Core subsystems
const fog = new FogCanvasController();
const rainRenderer = new RainWindowRenderer(rainCanvas, fog);
const fgRenderer = new ForegroundRenderer(fgCanvas);
const audio = new SoundscapeEngine();

const sceneTrans = createSceneTransition(0);
const chimeState = createChimeState();
const breathState = createBreathState();
const timerState = createTimerState("focus");

let lampGlow = SCENES[0].lampDefault;
let targetLampGlow = SCENES[0].lampDefault;
let isPureMode = false;
let toastTimer = null;
let isPointerDown = false;
let lastPointerX = 0;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2200);
}

function closeAllPopovers(exceptEl = null) {
  for (const el of [mixerPopover, timerPopover, scenePopover]) {
    if (el !== exceptEl) el.hidden = true;
  }
}

function togglePopover(el) {
  const willOpen = el.hidden;
  closeAllPopovers(el);
  el.hidden = !willOpen;
}

// Build Scene UI (Desktop pills + Mobile grid)
function buildSceneControls() {
  desktopScenePills.innerHTML = "";
  mobileSceneGrid.innerHTML = "";

  SCENES.forEach((sc, idx) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "scene-pill" + (idx === 0 ? " is-active" : "");
    pill.textContent = sc.name;
    pill.dataset.sceneIdx = String(idx);
    pill.addEventListener("click", () => selectScene(idx));
    desktopScenePills.appendChild(pill);

    const card = document.createElement("button");
    card.type = "button";
    card.className = "scene-card-btn" + (idx === 0 ? " is-active" : "");
    card.dataset.sceneIdx = String(idx);
    card.innerHTML = `<div class="scene-card-title">${sc.name}</div><div class="scene-card-sub">${sc.subtitle}</div>`;
    card.addEventListener("click", () => {
      selectScene(idx);
      scenePopover.hidden = true;
    });
    mobileSceneGrid.appendChild(card);
  });
}

function selectScene(index) {
  const sc = getSceneByIndex(index);
  switchScene(sceneTrans, index);
  targetLampGlow = sc.lampDefault;
  scenePoemEl.textContent = sc.poem;
  mobileSceneLabel.textContent = sc.name.slice(0, 2);
  audio.setSceneHarmony(sc.lofiRootMidi, sc.lofiScale);

  document.documentElement.style.setProperty("--accent", sc.accent);
  document.documentElement.style.setProperty("--accent-warm", sc.accentWarm);

  desktopScenePills.querySelectorAll(".scene-pill").forEach((el) => {
    el.classList.toggle("is-active", Number(el.dataset.sceneIdx) === index);
  });
  mobileSceneGrid.querySelectorAll(".scene-card-btn").forEach((el) => {
    el.classList.toggle("is-active", Number(el.dataset.sceneIdx) === index);
  });
}

// Build Soundscape Mixer UI
function buildMixerControls() {
  mixerList.innerHTML = "";
  AUDIO_TRACKS.forEach((track) => {
    const row = document.createElement("div");
    row.className = "mixer-row";
    const pct = Math.round(track.defaultVolume * 100);
    row.innerHTML = `
      <span class="mixer-label">${track.label}</span>
      <input class="mixer-slider" type="range" min="0" max="100" value="${pct}" data-track="${track.id}" aria-label="${track.label}" />
      <span class="mixer-val" id="val-${track.id}">${pct}%</span>
    `;
    const slider = row.querySelector("input");
    slider.addEventListener("input", () => {
      const val = Number(slider.value) / 100;
      audio.setTrackVolume(track.id, val);
      const valEl = document.getElementById(`val-${track.id}`);
      if (valEl) valEl.textContent = `${Math.round(val * 100)}%`;
      // Auto-start soundscape gently when user adjusts a slider
      if (!audio.running && val > 0) {
        audio.start().then(() => updateAudioUi());
      }
    });
    mixerList.appendChild(row);
  });
}

function updateAudioUi() {
  const active = audio.running && !audio.muted;
  audioToggleBtn.classList.toggle("is-active", active);
  mixerMuteBtn.textContent = active ? "静音" : "开启声音";
}

// Clock updater
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  clockTimeEl.textContent = `${hh}:${mm}`;
  clockDateEl.textContent = `${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAYS[now.getDay()]}`;
}

// Timer UI sync
function syncTimerUi() {
  timerDisplay.textContent = formatTimeMMSS(timerState.remainingSec);
  timerStartBtn.textContent = timerState.running ? "暂停" : "开始专注";
  timerCountBadge.textContent = `已完成 ${timerState.completedFocusCount} 轮`;
  timerDockLabel.textContent = timerState.running ? formatTimeMMSS(timerState.remainingSec) : "计时";
  timerBtn.classList.toggle("is-active", timerState.running);
}

// Hit testing helpers
function hitEllipse(x, y, box) {
  const dx = (x - box.cx) / box.rx;
  const dy = (y - box.cy) / box.ry;
  return dx * dx + dy * dy <= 1.0;
}

// Pointer & Touch Interactions on the Glass Window
rainCanvas.addEventListener("pointerdown", (e) => {
  closeAllPopovers();
  const x = e.clientX;
  const y = e.clientY;
  lastPointerX = x;

  // Check Wind Chime click
  if (hitEllipse(x, y, fgRenderer.getChimeHitbox())) {
    const dir = x < fgRenderer.getChimeAnchor().x ? 1.9 : -1.9;
    if (impulseChime(chimeState, dir, performance.now())) {
      audio.playGlassChime(0.85);
    }
    showToast("叮铃——风铃轻响");
    return;
  }

  // Check Table Lamp click (toggle warm light)
  if (hitEllipse(x, y, fgRenderer.getLampHitbox())) {
    targetLampGlow = targetLampGlow > 0.25 ? 0.0 : SCENES[sceneTrans.targetIndex].lampDefault;
    showToast(targetLampGlow > 0.25 ? "台灯已点亮" : "台灯已调暗");
    return;
  }

  // Check Teacup click (refresh steam + soft clink)
  if (hitEllipse(x, y, fgRenderer.getCupHitbox())) {
    fgRenderer.triggerSteamBoost();
    audio.playCupClink();
    showToast("热茶氤氲，慢下来");
    return;
  }

  // Otherwise start wiping condensation fog on the glass!
  isPointerDown = true;
  rainCanvas.setPointerCapture(e.pointerId);
  fog.wipeAt(x / window.innerWidth, y / window.innerHeight);
  gestureHintEl.classList.add("is-faded");
});

rainCanvas.addEventListener("pointermove", (e) => {
  const x = e.clientX;
  const y = e.clientY;
  const vx = x - lastPointerX;
  lastPointerX = x;

  // Hovering/brushing across the hanging wind chime sways & rings it gently!
  if (!isPointerDown && Math.abs(vx) > 2 && hitEllipse(x, y, fgRenderer.getChimeHitbox())) {
    const imp = Math.max(-2.4, Math.min(2.4, vx * 0.09));
    if (impulseChime(chimeState, imp, performance.now())) {
      audio.playGlassChime(Math.min(0.9, Math.abs(imp) * 0.45));
    }
    return;
  }

  if (isPointerDown) {
    fog.wipeAt(x / window.innerWidth, y / window.innerHeight);
  }
});

function handlePointerUp() {
  if (isPointerDown) {
    isPointerDown = false;
    fog.endStroke();
  }
}

rainCanvas.addEventListener("pointerup", handlePointerUp);
rainCanvas.addEventListener("pointercancel", handlePointerUp);

// Dock & Popover Controls
mobileSceneBtn.addEventListener("click", () => togglePopover(scenePopover));

audioToggleBtn.addEventListener("click", () => {
  togglePopover(mixerPopover);
  if (!audio.running) {
    audio.start().then(() => updateAudioUi());
  }
});

mixerMuteBtn.addEventListener("click", async () => {
  await audio.toggleMute();
  updateAudioUi();
});

breathBtn.addEventListener("click", () => {
  toggleBreath(breathState);
  breathBtn.classList.toggle("is-active", breathState.active);
  if (breathState.active) {
    closeAllPopovers();
    audio.playBowlTone("inhale");
    showToast("4-7-8 呼吸引导已开启");
  }
});

fogBtn.addEventListener("click", () => {
  if (!fog.state.enabled) {
    fog.setEnabled(true);
    fogBtn.classList.add("is-active");
    showToast("玻璃已重新凝结薄雾，可划屏擦拭");
  } else if (fog.state.totalWipeDistance > 0.05) {
    fog.resetMist();
    fog.state.totalWipeDistance = 0;
    showToast("已重新起雾");
  } else {
    fog.setEnabled(false);
    fogBtn.classList.remove("is-active");
    showToast("已切换清透玻璃");
  }
});

timerBtn.addEventListener("click", () => togglePopover(timerPopover));

timerPopover.querySelectorAll("[data-timer-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    setTimerMode(timerState, btn.dataset.timerMode);
    timerPopover.querySelectorAll("[data-timer-mode]").forEach((b) =>
      b.classList.toggle("is-active", b === btn)
    );
    syncTimerUi();
  });
});

timerStartBtn.addEventListener("click", () => {
  timerState.running = !timerState.running;
  syncTimerUi();
});

timerResetBtn.addEventListener("click", () => {
  setTimerMode(timerState, timerState.mode);
  syncTimerUi();
});

postcardBtn.addEventListener("click", () => {
  closeAllPopovers();
  const sc = getSceneByIndex(sceneTrans.targetIndex);
  exportPostcard({ rainCanvas, fgCanvas, scene: sc });
  showToast("已保存雨窗明信片 PNG");
});

function setPureMode(enabled) {
  isPureMode = Boolean(enabled);
  document.body.classList.toggle("is-pure", isPureMode);
  restoreHudBtn.hidden = !isPureMode;
  if (isPureMode) closeAllPopovers();
}

hideHudBtn.addEventListener("click", () => setPureMode(true));
restoreHudBtn.addEventListener("click", () => setPureMode(false));

// Keyboard shortcuts
window.addEventListener("keydown", (e) => {
  if (e.target && ["INPUT", "TEXTAREA"].includes(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === "h") {
    setPureMode(!isPureMode);
  } else if (k === "b") {
    breathBtn.click();
  } else if (k === "1" || k === "2" || k === "3" || k === "4") {
    selectScene(Number(k) - 1);
  } else if (k === " ") {
    e.preventDefault();
    audio.toggleMute().then(() => updateAudioUi());
  }
});

// Resize handling
function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = window.devicePixelRatio || 1;
  rainRenderer.resize(w, h, dpr);
  fgRenderer.resize(w, h, dpr);
}
window.addEventListener("resize", handleResize);

// Init
buildSceneControls();
buildMixerControls();
updateClock();
setInterval(updateClock, 15000);
syncTimerUi();
handleResize();

// Main animation loop
let lastFrameMs = performance.now();
let lastRenderMs = 0;
let elapsedSec = 0;

function tick(nowMs) {
  if (rainRenderer.isSoftwareGL && nowMs - lastRenderMs < 180) {
    requestAnimationFrame(tick);
    return;
  }
  lastRenderMs = nowMs;
  const rawDtSec = Math.max(0.001, (nowMs - lastFrameMs) / 1000);
  const dtSec = Math.min(0.05, rawDtSec);
  lastFrameMs = nowMs;
  elapsedSec += dtSec;

  // Smooth scene blend & lamp glow
  const sceneBlend = stepSceneTransition(sceneTrans, Math.min(0.35, rawDtSec));
  lampGlow += (targetLampGlow - lampGlow) * Math.min(1, dtSec * 4.5);

  // Re-condense fog gently over time
  fog.update(dtSec);

  // Step chime physics
  stepChime(chimeState, dtSec, elapsedSec);

  // Step 4-7-8 breathing guide
  const breathRes = stepBreath(breathState, dtSec);
  if (breathRes.active && breathRes.phaseChanged) {
    audio.playBowlTone(breathRes.snapshot.phase.id);
  }

  // Step Pomodoro timer
  if (timerState.running) {
    const tRes = stepTimer(timerState, dtSec);
    syncTimerUi();
    if (tRes.finished) {
      audio.playBowlTone("hold");
      showToast("本轮专注时间已柔和结束");
    }
  }

  // Render WebGL GLSL raindrop glass
  rainRenderer.render({
    timeSec: elapsedSec,
    sceneA: sceneTrans.currentIndex,
    sceneB: sceneTrans.targetIndex,
    sceneBlend,
    rainIntensity: 1.0,
    lampGlow
  });

  // Render refined foreground sill, chime, teacup, lamp & breathing halo
  const curScene = getSceneByIndex(sceneTrans.targetIndex);
  fgRenderer.render({
    timeSec: elapsedSec,
    dtSec,
    chimeState,
    lampGlow,
    breathActive: breathState.active,
    breathSnapshot: breathRes.snapshot,
    sceneAccent: curScene.accent,
    hideHud: isPureMode
  });

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);

// Lightweight read-only & QA hook for automated verification
window.__DESKSCAPE_C__ = {
  isWebGL: () => rainRenderer.isWebGL,
  getSceneIndex: () => sceneTrans.targetIndex,
  selectScene,
  getFogState: () => ({ ...fog.state }),
  getAudioDefaults: () => ({ ...audio.volumes }),
  ringChime: () => impulseChime(chimeState, 2.2, performance.now()),
  toggleBreath: (v) => {
    toggleBreath(breathState, v);
    breathBtn.classList.toggle("is-active", breathState.active);
  }
};
