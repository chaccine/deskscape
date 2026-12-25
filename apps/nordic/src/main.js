import './style.css';
import * as THREE from 'three';
import { buildDeskScene } from './scene/buildDeskScene.js';
import { getAtmosphere, lerpNumber, lerpHexColor } from './core/atmospheres.js';
import { SOUNDSCAPE_TRACKS, DEFAULT_MASTER_VOLUME } from './core/soundscapeConfig.js';
import {
  createNewtonCradleState,
  strikeNewtonCradle,
  stepNewtonCradle,
  createSpinningTopState,
  flickSpinningTop,
  stepSpinningTop
} from './core/fidgetPhysics.js';
import {
  createPomodoroState,
  setPomodoroMinutes,
  togglePomodoro,
  resetPomodoro,
  tickPomodoro,
  formatPomodoroTime
} from './core/pomodoro.js';
import { SoundscapeEngine } from './audio/soundscape.js';

const canvas = document.getElementById('scene-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 35);
const { scene, refs } = buildDeskScene(renderer);
const soundscape = new SoundscapeEngine();

// --- Interactive States ---
const cradleState = createNewtonCradleState(5);
const topState = createSpinningTopState();
const pomoState = createPomodoroState(25);

const HUMIDIFIER_MODES = [
  { name: '暖琥珀柔雾', color: '#ffbe78', mist: 1.0, light: 0.72 },
  { name: '森系薄荷雾', color: '#8ad4b2', mist: 1.15, light: 0.68 },
  { name: '薰衣草舒眠', color: '#b79de8', mist: 0.85, light: 0.62 },
  { name: '静谧关闭', color: '#7a7268', mist: 0.0, light: 0.0 }
];
let humidifierModeIdx = 0;

const LAMP_MODES = [
  { name: '自动随氛围', multiplier: null },
  { name: '暖光常亮', multiplier: 1.65 },
  { name: '微光护眼', multiplier: 0.65 },
  { name: '关闭台灯', multiplier: 0.0 }
];
let lampModeIdx = 0;
let steamBoostTimer = 0;
let radioChannel = 0;
const RADIO_CHANNELS = ['92.4 MHz · 森林 Lo-Fi', '96.8 MHz · 午后黑胶', '101.2 MHz · 暖茶电钢', '105.6 MHz · 深夜雨声'];

// --- Smooth Atmosphere Lerp State ---
let targetAtmoId = 'sunset';
let fromAtmo = getAtmosphere('sunset');
let toAtmo = getAtmosphere('sunset');
let atmoProgress = 1.0;

// --- Camera Clamped Comfortable Orbit ---
const camState = {
  targetYaw: 0,
  targetPitch: 0,
  yaw: 0,
  pitch: 0,
  dragging: false,
  dragMoved: false,
  lastX: 0,
  lastY: 0
};

function updateCameraProjection() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / Math.max(1, h);
  camera.aspect = aspect;
  camera.fov = aspect < 0.85 ? 46 : aspect < 1.15 ? 40 : 35;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
updateCameraProjection();
window.addEventListener('resize', updateCameraProjection);

function applyCameraTransform() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const baseDist = aspect < 0.85 ? 3.85 : aspect < 1.15 ? 3.05 : 2.72;
  const baseY = aspect < 0.85 ? 1.26 : 1.08;
  const lookY = aspect < 0.85 ? 0.56 : 0.42;

  const cx = Math.sin(camState.yaw) * baseDist;
  const cz = Math.cos(camState.yaw) * baseDist;
  const cy = baseY + camState.pitch * 1.15;

  camera.position.set(cx, cy, cz);
  camera.lookAt(0, lookY, -0.24);
}

// --- Toast Helper ---
const toastEl = document.getElementById('interaction-toast');
let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('visible'), 2400);
}

// --- Raycasting for 3D Object Interactions ---
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function getHitInteractive(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(scene.children, true);
  for (const hit of hits) {
    if (hit.object.userData && hit.object.userData.interactiveId) {
      return hit.object.userData;
    }
  }
  return null;
}

function handlePropClick(id) {
  if (id === 'humidifier') {
    humidifierModeIdx = (humidifierModeIdx + 1) % HUMIDIFIER_MODES.length;
    const m = HUMIDIFIER_MODES[humidifierModeIdx];
    soundscape.playMistWhoosh();
    showToast('🌿 香薰加湿器 · ' + m.name);
  } else if (id === 'mug') {
    steamBoostTimer = 3.5;
    soundscape.playCeramicTap();
    showToast('☕ 陶瓷温茶杯 · 热气袅袅，轻叩微鸣');
  } else if (id === 'cradle') {
    strikeNewtonCradle(cradleState, 0.56);
    soundscape.playWoodClack(0.8);
    showToast('🪵 木质牛顿摆 · 轻拨减压摆动');
  } else if (id === 'top') {
    flickSpinningTop(topState, 19);
    soundscape.playTopWhirr();
    showToast('✨ 黄铜胡桃木陀螺 · 悠然旋转');
  } else if (id === 'lamp') {
    lampModeIdx = (lampModeIdx + 1) % LAMP_MODES.length;
    soundscape.playLampClick();
    showToast('💡 鹅颈暖光台灯 · ' + LAMP_MODES[lampModeIdx].name);
  } else if (id === 'radio') {
    radioChannel = (radioChannel + 1) % RADIO_CHANNELS.length;
    if (!soundscape.enabled) {
      soundscape.setEnabled(true);
      syncAudioPowerUI();
    }
    soundscape.playRadioTune();
    showToast('📻 复古木质收音机 · ' + RADIO_CHANNELS[radioChannel]);
  } else if (id === 'clock') {
    openDrawer('pomo');
    showToast('🕰️ 专注时钟 · 可在此调节番茄专注');
  }
}

// Pointer Drag + Click Handling
canvas.addEventListener('pointerdown', (e) => {
  camState.dragging = true;
  camState.dragMoved = false;
  camState.lastX = e.clientX;
  camState.lastY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (camState.dragging) {
    const dx = e.clientX - camState.lastX;
    const dy = e.clientY - camState.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) camState.dragMoved = true;
    camState.targetYaw = Math.max(-0.28, Math.min(0.28, camState.targetYaw - dx * 0.0018));
    camState.targetPitch = Math.max(-0.14, Math.min(0.18, camState.targetPitch + dy * 0.0014));
    camState.lastX = e.clientX;
    camState.lastY = e.clientY;
  } else {
    const hit = getHitInteractive(e.clientX, e.clientY);
    canvas.classList.toggle('hovering-prop', Boolean(hit));
  }
});

window.addEventListener('pointerup', (e) => {
  if (!camState.dragging) return;
  camState.dragging = false;
  if (!camState.dragMoved && e.target === canvas) {
    const hit = getHitInteractive(e.clientX, e.clientY);
    if (hit) handlePropClick(hit.interactiveId);
  }
});

// --- UI Wiring: Atmospheres ---
const atmoLabelEl = document.getElementById('atmo-label');
const brandDotEl = document.getElementById('brand-dot');
const atmoBtns = document.querySelectorAll('.atmo-btn');

function selectAtmosphere(id) {
  if (id === targetAtmoId && atmoProgress >= 1) return;
  fromAtmo = getAtmosphere(targetAtmoId);
  toAtmo = getAtmosphere(id);
  targetAtmoId = id;
  atmoProgress = 0;

  atmoLabelEl.textContent = toAtmo.subtitle;
  brandDotEl.style.background = toAtmo.accentHex;
  brandDotEl.style.boxShadow = '0 0 10px ' + toAtmo.accentHex;

  atmoBtns.forEach((b) => {
    const active = b.dataset.atmo === id;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
}

atmoBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectAtmosphere(btn.dataset.atmo);
    showToast('🌄 切换氛围 · ' + getAtmosphere(btn.dataset.atmo).name);
  });
});

// --- UI Wiring: Drawers ---
const soundDrawer = document.getElementById('sound-drawer');
const pomoDrawer = document.getElementById('pomo-drawer');
const btnSoundDrawer = document.getElementById('btn-sound-drawer');

function closeDrawers() {
  soundDrawer.classList.remove('open');
  soundDrawer.setAttribute('aria-hidden', 'true');
  pomoDrawer.classList.remove('open');
  pomoDrawer.setAttribute('aria-hidden', 'true');
  btnSoundDrawer.classList.remove('active');
}

function openDrawer(which) {
  const isSoundOpen = soundDrawer.classList.contains('open');
  const isPomoOpen = pomoDrawer.classList.contains('open');
  closeDrawers();
  if (which === 'sound' && !isSoundOpen) {
    soundDrawer.classList.add('open');
    soundDrawer.setAttribute('aria-hidden', 'false');
    btnSoundDrawer.classList.add('active');
  } else if (which === 'pomo' && !isPomoOpen) {
    pomoDrawer.classList.add('open');
    pomoDrawer.setAttribute('aria-hidden', 'false');
  }
}

btnSoundDrawer.addEventListener('click', () => openDrawer('sound'));
document.getElementById('btn-sound-close').addEventListener('click', closeDrawers);
document.getElementById('btn-pomo-pill').addEventListener('click', () => openDrawer('pomo'));
document.getElementById('btn-pomo-close').addEventListener('click', closeDrawers);

// --- UI Wiring: Soundscape Sliders ---
const soundSlidersEl = document.getElementById('sound-sliders');
const btnAudioPower = document.getElementById('btn-audio-power');
const audioPowerText = document.getElementById('audio-power-text');
const mobileSoundLabel = document.getElementById('mobile-sound-label');
const sliderMaster = document.getElementById('slider-master');
const valMaster = document.getElementById('val-master');

function syncAudioPowerUI() {
  btnAudioPower.classList.toggle('active', soundscape.enabled);
  audioPowerText.textContent = soundscape.enabled ? '环境声景播放中' : '开启环境声景';
  mobileSoundLabel.textContent = soundscape.enabled ? '声景开' : '声景';
}

btnAudioPower.addEventListener('click', () => {
  soundscape.setEnabled(!soundscape.enabled);
  syncAudioPowerUI();
});

sliderMaster.value = String(Math.round(DEFAULT_MASTER_VOLUME * 100));
valMaster.textContent = Math.round(DEFAULT_MASTER_VOLUME * 100) + '%';
sliderMaster.addEventListener('input', () => {
  const pct = Number(sliderMaster.value);
  valMaster.textContent = pct + '%';
  soundscape.setMasterVolume(pct / 100);
});

SOUNDSCAPE_TRACKS.forEach((track) => {
  const pct = Math.round(track.defaultVolume * 100);
  const wrap = document.createElement('div');
  wrap.className = 'sound-item';
  wrap.innerHTML =
    '<div class="sound-item-head">' +
    '<span>' + track.label + '</span>' +
    '<span class="val-num" id="val-' + track.id + '">' + pct + '%</span>' +
    '</div>' +
    '<input type="range" id="range-' + track.id + '" min="0" max="100" value="' + pct + '" />' +
    '<span class="sound-item-hint">' + track.hint + '</span>';
  soundSlidersEl.appendChild(wrap);

  const rangeEl = wrap.querySelector('input');
  const numEl = wrap.querySelector('.val-num');
  rangeEl.addEventListener('input', () => {
    const v = Number(rangeEl.value);
    numEl.textContent = v + '%';
    soundscape.setTrackVolume(track.id, v / 100);
    if (!soundscape.enabled && v > 0) {
      soundscape.setEnabled(true);
      syncAudioPowerUI();
    }
  });
});

// --- UI Wiring: Pomodoro ---
const pomoPillTime = document.getElementById('pomo-pill-time');
const pomoBigTime = document.getElementById('pomo-big-time');
const pomoPhaseLabel = document.getElementById('pomo-phase-label');
const btnPomoToggle = document.getElementById('btn-pomo-toggle');
const btnPomoReset = document.getElementById('btn-pomo-reset');
const pomoChips = document.querySelectorAll('[data-pomo-min]');

function syncPomoUI() {
  const t = formatPomodoroTime(pomoState.remainingSeconds);
  pomoPillTime.textContent = t;
  pomoBigTime.textContent = t;
  btnPomoToggle.textContent = pomoState.running ? '暂停专注' : '开始专注';
  pomoPhaseLabel.textContent =
    (pomoState.phase === 'break' ? '舒缓小憩' : '专注时段') +
    (pomoState.running ? ' · 进行中' : ' · 桌面时钟同步');
}
syncPomoUI();

pomoChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    const mins = Number(chip.dataset.pomoMin);
    setPomodoroMinutes(pomoState, mins);
    pomoChips.forEach((c) => c.classList.toggle('active', c === chip));
    syncPomoUI();
  });
});

btnPomoToggle.addEventListener('click', () => {
  togglePomodoro(pomoState);
  syncPomoUI();
});

btnPomoReset.addEventListener('click', () => {
  resetPomodoro(pomoState);
  syncPomoUI();
});

// --- UI Wiring: Mobile Collapse, Zen Mode, Camera Reset, Postcard PNG ---
const hudBottom = document.getElementById('hud-bottom');
document.getElementById('btn-mobile-expand').addEventListener('click', () => {
  hudBottom.classList.add('mobile-expanded');
});
document.getElementById('btn-mobile-collapse').addEventListener('click', () => {
  hudBottom.classList.remove('mobile-expanded');
  closeDrawers();
});
document.getElementById('btn-mobile-sound').addEventListener('click', () => openDrawer('sound'));

document.getElementById('btn-hint-reset').addEventListener('click', () => {
  camState.targetYaw = 0;
  camState.targetPitch = 0;
  showToast('🎯 已回归最佳观景视角');
});

function toggleZenMode() {
  document.body.classList.toggle('zen-mode');
  if (document.body.classList.contains('zen-mode')) closeDrawers();
}

document.getElementById('btn-zen').addEventListener('click', toggleZenMode);
document.getElementById('btn-zen-exit').addEventListener('click', toggleZenMode);

window.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') {
    toggleZenMode();
  } else if (e.key === 'Escape') {
    if (document.body.classList.contains('zen-mode')) toggleZenMode();
    else closeDrawers();
  }
});

document.getElementById('btn-postcard').addEventListener('click', () => {
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = 'DeskScape-' + targetAtmoId + '.png';
  a.click();
  showToast('📸 已导出高清森系书桌明信片 PNG');
});

// --- Main Animation Loop ---
let lastTime = performance.now();
let elapsed = 0;

function updateAtmosphereLerp(dt) {
  if (atmoProgress < 1) {
    atmoProgress = Math.min(1, atmoProgress + dt * 0.85);
  }
  const t = atmoProgress * atmoProgress * (3 - 2 * atmoProgress);

  const skyTop = lerpHexColor(fromAtmo.skyTop, toAtmo.skyTop, t);
  const skyMid = lerpHexColor(fromAtmo.skyMid, toAtmo.skyMid, t);
  const skyHorizon = lerpHexColor(fromAtmo.skyHorizon, toAtmo.skyHorizon, t);
  const mFar = lerpHexColor(fromAtmo.mountainFar, toAtmo.mountainFar, t);
  const mMid = lerpHexColor(fromAtmo.mountainMid, toAtmo.mountainMid, t);
  const mNear = lerpHexColor(fromAtmo.mountainNear, toAtmo.mountainNear, t);
  const sunHex = lerpHexColor(fromAtmo.sunColor, toAtmo.sunColor, t);
  const sunVis = lerpNumber(fromAtmo.sunVisible, toAtmo.sunVisible, t);
  refs.skyBackdrop.update(skyTop, skyMid, skyHorizon, mFar, mMid, mNear, sunHex, sunVis);

  scene.background.set(skyHorizon);
  scene.fog.color.set(lerpHexColor(fromAtmo.fogColor, toAtmo.fogColor, t));
  scene.fog.density = lerpNumber(fromAtmo.fogDensity, toAtmo.fogDensity, t);

  refs.sunDiscMat.color.set(sunHex);
  refs.sunDiscMat.opacity = sunVis * 0.45;
  refs.sunCoreMat.opacity = sunVis * 0.35;
  const sx = lerpNumber(fromAtmo.sunPosition[0], toAtmo.sunPosition[0], t);
  const sy = lerpNumber(fromAtmo.sunPosition[1], toAtmo.sunPosition[1], t);
  const sz = lerpNumber(fromAtmo.sunPosition[2], toAtmo.sunPosition[2], t);
  refs.sunHalo.position.set(sx, sy, sz);
  refs.sunCore.position.set(sx, sy, sz + 0.05);

  refs.mountainFar.material.color.set(lerpHexColor(fromAtmo.mountainFar, toAtmo.mountainFar, t));
  refs.mountainMid.material.color.set(lerpHexColor(fromAtmo.mountainMid, toAtmo.mountainMid, t));
  refs.mountainNear.material.color.set(lerpHexColor(fromAtmo.mountainNear, toAtmo.mountainNear, t));

  refs.sunLight.color.set(lerpHexColor(fromAtmo.sunLightColor, toAtmo.sunLightColor, t));
  refs.sunLight.intensity = lerpNumber(fromAtmo.sunLightIntensity, toAtmo.sunLightIntensity, t);
  refs.sunLight.position.set(
    lerpNumber(fromAtmo.sunLightPos[0], toAtmo.sunLightPos[0], t),
    lerpNumber(fromAtmo.sunLightPos[1], toAtmo.sunLightPos[1], t),
    lerpNumber(fromAtmo.sunLightPos[2], toAtmo.sunLightPos[2], t)
  );

  refs.hemiLight.color.set(lerpHexColor(fromAtmo.hemiSkyColor, toAtmo.hemiSkyColor, t));
  refs.hemiLight.groundColor.set(lerpHexColor(fromAtmo.hemiGroundColor, toAtmo.hemiGroundColor, t));
  refs.hemiLight.intensity = lerpNumber(fromAtmo.hemiIntensity, toAtmo.hemiIntensity, t);

  refs.fillLight.color.set(lerpHexColor(fromAtmo.fillLightColor, toAtmo.fillLightColor, t));
  refs.fillLight.intensity = lerpNumber(fromAtmo.fillLightIntensity, toAtmo.fillLightIntensity, t);

  refs.wallMat.color.set(lerpHexColor(fromAtmo.wallTint, toAtmo.wallTint, t));
  refs.beamMat.color.set(lerpHexColor(fromAtmo.sunLightColor, toAtmo.sunLightColor, t));
  refs.beamMat.opacity = lerpNumber(fromAtmo.windowBeamOpacity, toAtmo.windowBeamOpacity, t);

  const baseLamp = lerpNumber(fromAtmo.lampIntensity, toAtmo.lampIntensity, t);
  const override = LAMP_MODES[lampModeIdx].multiplier;
  const finalLamp = override === null ? baseLamp : override * 1.45;
  refs.lampLight.color.set(lerpHexColor(fromAtmo.lampColor, toAtmo.lampColor, t));
  refs.lampLight.intensity = finalLamp;
  refs.bulbMat.emissiveIntensity = finalLamp > 0.05 ? 0.6 + finalLamp * 0.9 : 0.0;
  refs.lampConeMat.opacity = Math.min(0.16, finalLamp * 0.042);

  const baseCandle = lerpNumber(fromAtmo.candleIntensity, toAtmo.candleIntensity, t);
  const flicker = 1 + Math.sin(elapsed * 9.5) * 0.07 + Math.sin(elapsed * 16.3) * 0.04;
  refs.candleLight.intensity = baseCandle * flicker;
  refs.candleFlame.scale.set(1, 0.92 + Math.sin(elapsed * 11) * 0.1, 1);

  refs.dustMat.opacity = lerpNumber(fromAtmo.dustOpacity, toAtmo.dustOpacity, t);
  const rainOp = lerpNumber(fromAtmo.rainOpacity, toAtmo.rainOpacity, t);
  refs.rainMat.opacity = rainOp * 0.52;
  refs.dropMat.opacity = rainOp * 0.78;
  refs.fireflyMat.opacity = lerpNumber(fromAtmo.fireflyOpacity, toAtmo.fireflyOpacity, t);
  renderer.toneMappingExposure = lerpNumber(fromAtmo.roomExposure, toAtmo.roomExposure, t);
}

function animate(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  // Smooth camera damping
  camState.yaw += (camState.targetYaw - camState.yaw) * Math.min(1, dt * 6.5);
  camState.pitch += (camState.targetPitch - camState.pitch) * Math.min(1, dt * 6.5);
  applyCameraTransform();

  updateAtmosphereLerp(dt);

  // Botanical eucalyptus gentle breeze sway
  refs.foliagePivot.rotation.z = Math.sin(elapsed * 0.9) * 0.032;
  refs.foliagePivot.rotation.x = Math.cos(elapsed * 0.7) * 0.018;

  // Humidifier ambient glow & soft rising mist
  const hm = HUMIDIFIER_MODES[humidifierModeIdx];
  refs.humCoreMat.emissive.set(hm.color);
  refs.humCoreMat.emissiveIntensity = hm.light > 0 ? 1.15 + Math.sin(elapsed * 1.8) * 0.2 : 0.05;
  refs.humLight.color.set(hm.color);
  refs.humLight.intensity = hm.light;

  for (const m of refs.mistSprites) {
    m.phase = (m.phase + dt * 0.24) % 1;
    const p = m.phase;
    m.sprite.position.set(
      Math.sin(elapsed * 0.9 + m.phase * 6) * 0.025 + m.driftX * p,
      0.29 + p * 0.56,
      Math.cos(elapsed * 0.8 + m.phase * 5) * 0.02 + m.driftZ * p
    );
    const s = 0.06 + p * 0.24;
    m.sprite.scale.set(s, s, 1);
    m.sprite.material.color.set(hm.color === '#7a7268' ? '#ffffff' : hm.color);
    m.sprite.material.opacity = Math.sin(p * Math.PI) * 0.46 * hm.mist;
  }

  // Tea mug warm rising steam
  if (steamBoostTimer > 0) steamBoostTimer = Math.max(0, steamBoostTimer - dt);
  const steamScale = steamBoostTimer > 0 ? 1.6 : 1.0;
  for (const st of refs.steamSprites) {
    st.phase = (st.phase + dt * 0.28) % 1;
    const p = st.phase;
    st.sprite.position.set(
      Math.sin(elapsed * 1.4 + st.wobble + p * 4) * 0.022,
      0.165 + p * 0.30,
      Math.cos(elapsed * 1.1 + st.wobble) * 0.018
    );
    const sc = (0.045 + p * 0.14) * steamScale;
    st.sprite.scale.set(sc, sc, 1);
    st.sprite.material.opacity = Math.sin(p * Math.PI) * 0.38 * Math.min(1.5, steamScale);
  }

  // Newton's cradle physics
  const cradleRes = stepNewtonCradle(cradleState, dt);
  if (cradleRes.clackIntensity > 0.05) {
    soundscape.playWoodClack(cradleRes.clackIntensity);
  }
  for (let i = 0; i < refs.cradlePivots.length; i++) {
    refs.cradlePivots[i].rotation.z = cradleState.angles[i];
  }

  // Spinning top physics
  stepSpinningTop(topState, dt);
  refs.topPrecessionPivot.rotation.y = topState.precessionAngle;
  refs.topTiltPivot.rotation.z = topState.tilt;
  refs.topSpinGroup.rotation.y = topState.spinAngle;

  // Radio needle & gentle glow pulse
  const targetNeedleX = 0.065 + (radioChannel / Math.max(1, RADIO_CHANNELS.length - 1)) * 0.135;
  refs.radioNeedle.position.x += (targetNeedleX - refs.radioNeedle.position.x) * Math.min(1, dt * 6);
  refs.radioDialMat.emissiveIntensity = soundscape.enabled ? 0.82 + Math.sin(elapsed * 2.2) * 0.08 : 0.45;
  refs.radioKnobs[0].rotation.z = radioChannel * 0.85;

  // Pomodoro & Desktop Clock sync
  const pomoTick = tickPomodoro(pomoState, dt);
  if (pomoTick.completed) {
    soundscape.playBellChime();
    showToast('🔔 专注时段完成，起来喝口温茶吧');
    syncPomoUI();
  }
  if (pomoState.running) {
    syncPomoUI();
    refs.clockDisplay.update(formatPomodoroTime(pomoState.remainingSeconds), pomoState.phase === 'break' ? 'BREAK TIME' : 'FOCUS MODE');
  } else {
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    refs.clockDisplay.update(hh + ':' + mm, 'FOREST DESK');
  }

  // Floating golden Tyndall dust motes
  const dPos = refs.dustGeom.attributes.position.array;
  for (let i = 0; i < refs.dustSeeds.length; i++) {
    const s = refs.dustSeeds[i];
    dPos[i * 3] = s.baseX + Math.sin(elapsed * s.speed + s.phase) * 0.12;
    dPos[i * 3 + 1] = s.baseY + Math.cos(elapsed * s.speed * 0.8 + s.phase) * 0.08;
  }
  refs.dustGeom.attributes.position.needsUpdate = true;

  // Rain streaks & window droplets
  if (refs.rainMat.opacity > 0.01) {
    const rArr = refs.rainGeom.attributes.position.array;
    for (let i = 0; i < refs.rainData.length; i++) {
      const r = refs.rainData[i];
      r.y -= r.speed * dt;
      r.x -= r.speed * 0.12 * dt;
      if (r.y < -0.2) {
        r.y = 3.1;
        r.x = (Math.random() - 0.5) * 4.2;
      }
      rArr[i * 6] = r.x;
      rArr[i * 6 + 1] = r.y;
      rArr[i * 6 + 2] = r.z;
      rArr[i * 6 + 3] = r.x - r.len * 0.12;
      rArr[i * 6 + 4] = r.y - r.len;
      rArr[i * 6 + 5] = r.z;
    }
    refs.rainGeom.attributes.position.needsUpdate = true;

    const drArr = refs.dropGeom.attributes.position.array;
    for (let i = 0; i < refs.dropData.length; i++) {
      const dr = refs.dropData[i];
      dr.y -= dr.speed * dt;
      if (dr.y < refs.winBottom + 0.04) {
        dr.y = refs.winTop - 0.05;
      }
      drArr[i * 3] = dr.x + Math.sin(dr.y * 10 + dr.wobble) * 0.008;
      drArr[i * 3 + 1] = dr.y;
    }
    refs.dropGeom.attributes.position.needsUpdate = true;
  }

  // Night fireflies
  if (refs.fireflyMat.opacity > 0.01) {
    const fArr = refs.fireflyGeom.attributes.position.array;
    for (let i = 0; i < refs.fireflySeeds.length; i++) {
      const f = refs.fireflySeeds[i];
      fArr[i * 3] = f.x + Math.sin(elapsed * f.speed + f.phase) * 0.25;
      fArr[i * 3 + 1] = f.y + Math.cos(elapsed * f.speed * 0.7 + f.phase) * 0.16;
    }
    refs.fireflyGeom.attributes.position.needsUpdate = true;
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

// Start with a subtle gentle spin on the desk top so the scene feels alive on first paint
flickSpinningTop(topState, 12);
requestAnimationFrame(animate);
