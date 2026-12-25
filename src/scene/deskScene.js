import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CAMERA_PRESETS,
  SCOPE_WAVEFORMS,
  getCameraPreset,
  getLampTemp,
  getTimePreset,
  getWeatherPreset
} from '../core/config.js';

function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#5c3c28';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 180; i++) {
    const y = (i / 180) * 512;
    const h = 1.5 + Math.random() * 4.5;
    const alpha = 0.04 + Math.random() * 0.09;
    ctx.fillStyle = i % 3 === 0
      ? `rgba(38, 22, 12, ${alpha})`
      : `rgba(125, 84, 52, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      const wave = Math.sin(x * 0.015 + i * 0.35) * 3.5;
      ctx.lineTo(x, y + wave);
    }
    ctx.lineTo(512, y + h);
    ctx.lineTo(0, y + h);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMatTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#242934';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 30 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, 0.35)`;
    ctx.fillRect(x, y, 2, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVinylTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const cx = 128;
  const cy = 128;

  ctx.fillStyle = '#111317';
  ctx.fillRect(0, 0, 256, 256);

  // Grooves
  for (let r = 46; r < 122; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Center label
  ctx.fillStyle = '#e07a3d';
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8e6d1';
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fill();

  // Rotation marker stripe so spinning is clearly visible
  ctx.fillStyle = '#201816';
  ctx.fillRect(cx + 16, cy - 3, 20, 6);

  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.32)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export class DeskScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.timeId = 'midnight';
    this.weatherId = 'rain';
    this.cameraId = 'overview';
    this.lampOn = true;
    this.lampTempId = 'warm';
    this.waveformIndex = 0;
    this.vinylSpinning = true;

    this.interactables = [];
    this.keycaps = [];
    this.steamParticles = [];
    this.plantLeaves = [];
    this.hoveredTag = null;

    this.cameraTween = null;
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.lastScopeDraw = -1;
    this.rafId = null;

    this._initRendererAndScene();
    this._buildLights();
    this._buildRoomAndWindow();
    this._buildDesk();
    this._buildLamp();
    this._buildKeyboard();
    this._buildOscilloscope();
    this._buildCoffeeMug();
    this._buildVinylPlayer();
    this._buildPlantAndProps();
    this._buildWeatherParticles();

    this._initEvents();
    this.setTime(this.timeId);
    this.setWeather(this.weatherId);
    this.setLamp(this.lampOn, this.lampTempId);
    this.setCamera('overview', true);

    this._animate();
  }

  _initRendererAndScene() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c101b');
    this.scene.fog = new THREE.FogExp2('#0c101b', 0.045);

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 60);
    const initCam = CAMERA_PRESETS.overview;
    this.camera.position.set(...initCam.position);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.1;
    this.controls.maxDistance = 9.5;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.target.set(...initCam.target);
    this.controls.addEventListener('start', () => {
      this.cameraTween = null;
    });

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };
  }

  _buildLights() {
    this.ambientLight = new THREE.AmbientLight('#5c78a8', 0.34);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight('#7ea5e0', 0.55);
    this.sunLight.position.set(-5, 9, -8);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 25;
    this.sunLight.shadow.camera.left = -4.5;
    this.sunLight.shadow.camera.right = 4.5;
    this.sunLight.shadow.camera.top = 4.5;
    this.sunLight.shadow.camera.bottom = -4.5;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.HemisphereLight('#9ab8e8', '#1f1814', 0.35);
    this.scene.add(this.fillLight);

    // Subtle warm under-shelf / desk edge rim light
    this.deskGlowLight = new THREE.PointLight('#ffae6b', 1.15, 6.5);
    this.deskGlowLight.position.set(0.2, 0.35, -1.05);
    this.scene.add(this.deskGlowLight);
  }

  _buildRoomAndWindow() {
    // Floor subtle diorama base
    const floorGeo = new THREE.BoxGeometry(8.2, 0.16, 6.2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#1b1d26',
      roughness: 0.88,
      metalness: 0.05
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(0, -1.56, 0.1);
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.wallMat = new THREE.MeshStandardMaterial({
      color: '#232531',
      roughness: 0.9,
      metalness: 0.04
    });

    // Back wall composed around window opening (window: x in [-1.75, 1.75], y in [0.45, 2.85])
    const wallZ = -1.38;
    const makeWallPiece = (w, h, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), this.wallMat);
      m.position.set(x, y, wallZ);
      m.receiveShadow = true;
      this.scene.add(m);
    };
    // Lower wall
    makeWallPiece(8.2, 1.95, 0, -0.525);
    // Upper header
    makeWallPiece(8.2, 0.9, 0, 3.3);
    // Left wall column
    makeWallPiece(2.35, 2.4, -2.925, 1.65);
    // Right wall column
    makeWallPiece(2.35, 2.4, 2.925, 1.65);

    // Left cutaway side wall for cozy room framing
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.25, 6.2), this.wallMat);
    leftWall.position.set(-4.02, 1.12, 0.1);
    leftWall.receiveShadow = true;
    this.scene.add(leftWall);

    // Wooden window frame & mullions
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#3e291c',
      roughness: 0.65,
      metalness: 0.08
    });
    const framePieces = [
      [3.7, 0.12, 0.22, 0, 0.45, wallZ],
      [3.7, 0.12, 0.22, 0, 2.85, wallZ],
      [0.12, 2.52, 0.22, -1.79, 1.65, wallZ],
      [0.12, 2.52, 0.22, 1.79, 1.65, wallZ],
      [0.06, 2.4, 0.1, 0, 1.65, wallZ],
      [3.52, 0.06, 0.1, 0, 1.75, wallZ]
    ];
    for (const [w, h, d, x, y, z] of framePieces) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // Window sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.08, 0.34), frameMat);
    sill.position.set(0, 0.39, wallZ + 0.06);
    sill.receiveShadow = true;
    this.scene.add(sill);

    // Semi-transparent window glass
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: '#a8c7ea',
      transparent: true,
      opacity: 0.18,
      roughness: 0.12,
      metalness: 0.1
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.52, 2.36), this.glassMat);
    glass.position.set(0, 1.65, wallZ + 0.01);
    this.scene.add(glass);

    // Dynamic outdoor sky + cityscape backdrop canvas behind window
    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 512;
    this.skyCanvas.height = 384;
    this.skyCtx = this.skyCanvas.getContext('2d');
    this.skyTexture = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTexture.colorSpace = THREE.SRGBColorSpace;

    // Pre-generate deterministic stars and skyline buildings
    this.stars = Array.from({ length: 65 }, (_, i) => ({
      x: ((i * 73) % 500) + 6,
      y: ((i * 37) % 190) + 10,
      r: 0.8 + (i % 3) * 0.65
    }));
    this.buildings = [
      { x: 0, w: 58, h: 120 },
      { x: 52, w: 46, h: 162 },
      { x: 95, w: 68, h: 98 },
      { x: 158, w: 54, h: 185 },
      { x: 208, w: 72, h: 130 },
      { x: 274, w: 52, h: 170 },
      { x: 322, w: 64, h: 112 },
      { x: 380, w: 58, h: 154 },
      { x: 434, w: 80, h: 122 }
    ];

    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 6.2),
      new THREE.MeshBasicMaterial({ map: this.skyTexture })
    );
    backdrop.position.set(0, 1.8, -4.6);
    this.scene.add(backdrop);

    // Floating wall shelf on left wall with books
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 1.9), frameMat);
    shelf.position.set(-3.72, 1.75, -0.1);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    this.scene.add(shelf);

    const bookColors = ['#b85042', '#3d5a80', '#e09f3e', '#4f772d', '#6d597a', '#2b4570'];
    bookColors.forEach((col, idx) => {
      const bh = 0.34 + (idx % 3) * 0.05;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, bh, 0.075),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 })
      );
      book.position.set(-3.72, 1.78 + bh / 2, -0.68 + idx * 0.088);
      book.castShadow = true;
      this.scene.add(book);
    });
  }

  _redrawSkyBackdrop() {
    const preset = getTimePreset(this.timeId);
    const ctx = this.skyCtx;
    const w = this.skyCanvas.width;
    const h = this.skyCanvas.height;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, preset.skyTop);
    grad.addColorStop(0.55, preset.skyMid);
    grad.addColorStop(1, preset.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars
    if (preset.starsOpacity > 0.01) {
      ctx.fillStyle = `rgba(240, 246, 255, ${preset.starsOpacity})`;
      for (const s of this.stars) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sun or crescent moon
    const cx = preset.celestial === 'moon' ? 372 : (this.timeId === 'noon' ? 305 : 155);
    const cy = this.timeId === 'dusk' ? 178 : (this.timeId === 'noon' ? 78 : 108);
    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 78);
    glow.addColorStop(0, preset.celestialColor);
    glow.addColorStop(0.35, `${preset.celestialColor}66`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = preset.celestialColor;
    ctx.beginPath();
    ctx.arc(cx, cy, preset.celestial === 'moon' ? 20 : 24, 0, Math.PI * 2);
    ctx.fill();
    if (preset.celestial === 'moon') {
      ctx.fillStyle = preset.skyTop;
      ctx.beginPath();
      ctx.arc(cx + 8, cy - 5, 17, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant horizon hills
    ctx.fillStyle = this.timeId === 'midnight' ? '#0b1224' : (this.timeId === 'dusk' ? '#2c1b35' : '#4a607a');
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - 115);
    ctx.quadraticCurveTo(130, h - 165, 260, h - 120);
    ctx.quadraticCurveTo(395, h - 85, w, h - 140);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // City skyline silhouettes + warm lit windows at dusk/midnight
    const bldgColor = this.timeId === 'midnight'
      ? '#090e1c'
      : (this.timeId === 'dusk' ? '#1e162a' : '#2e3c52');
    for (const b of this.buildings) {
      ctx.fillStyle = bldgColor;
      ctx.fillRect(b.x, h - b.h, b.w, b.h);
      if (preset.cityLights > 0.05) {
        for (let wy = h - b.h + 14; wy < h - 18; wy += 16) {
          for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 13) {
            const hash = (wx * 13 + wy * 7) % 11;
            if (hash < 5) {
              const alpha = preset.cityLights * (hash % 2 === 0 ? 0.92 : 0.55);
              ctx.fillStyle = hash === 0
                ? `rgba(165, 218, 255, ${alpha})`
                : `rgba(255, 206, 128, ${alpha})`;
              ctx.fillRect(wx, wy, 6, 8);
            }
          }
        }
      }
    }

    this.skyTexture.needsUpdate = true;
  }

  _buildDesk() {
    const woodTex = createWoodTexture();
    const deskMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.56,
      metalness: 0.05
    });

    // Tabletop (top surface at y = 0)
    const top = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.14, 2.38), deskMat);
    top.position.set(0, -0.07, 0.02);
    top.receiveShadow = true;
    top.castShadow = true;
    this.scene.add(top);

    // Subtle warm LED strip along back edge of tabletop
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.025, 0.025),
      new THREE.MeshBasicMaterial({ color: '#ffae63' })
    );
    strip.position.set(0, -0.05, -1.18);
    this.scene.add(strip);

    // Matte black steel legs
    const legMat = new THREE.MeshStandardMaterial({
      color: '#1b1e26',
      roughness: 0.45,
      metalness: 0.65
    });
    const legPositions = [
      [-2.3, -0.82, -0.95],
      [2.3, -0.82, -0.95],
      [-2.3, -0.82, 0.98],
      [2.3, -0.82, 0.98]
    ];
    for (const [x, y, z] of legPositions) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.38, 0.11), legMat);
      leg.position.set(x, y, z);
      leg.castShadow = true;
      leg.receiveShadow = true;
      this.scene.add(leg);
    }

    // Felt desk mat
    const matTex = createMatTexture();
    const deskMatMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 0.014, 1.18),
      new THREE.MeshStandardMaterial({
        map: matTex,
        roughness: 0.92,
        metalness: 0.02
      })
    );
    deskMatMesh.position.set(-0.06, 0.007, 0.36);
    deskMatMesh.receiveShadow = true;
    this.scene.add(deskMatMesh);
  }

  _buildLamp() {
    this.lampGroup = new THREE.Group();
    this.lampGroup.position.set(-1.82, 0, -0.62);
    this.lampGroup.rotation.y = 0.55;

    const brassMat = new THREE.MeshStandardMaterial({
      color: '#c99a4b',
      roughness: 0.32,
      metalness: 0.82
    });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: '#204a3c',
      roughness: 0.38,
      metalness: 0.45,
      side: THREE.DoubleSide
    });

    // Base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.06, 28), brassMat);
    base.position.y = 0.03;
    base.castShadow = true;
    base.receiveShadow = true;
    this.lampGroup.add(base);

    // Toggle switch nub on base
    const switchNub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 12), brassMat);
    switchNub.position.set(0.13, 0.075, 0.06);
    this.lampGroup.add(switchNub);

    // Lower arm
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.88, 16), brassMat);
    arm1.position.set(-0.08, 0.45, 0);
    arm1.rotation.z = 0.22;
    arm1.castShadow = true;
    this.lampGroup.add(arm1);

    // Joint
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 16), brassMat);
    joint.position.set(-0.17, 0.86, 0);
    this.lampGroup.add(joint);

    // Upper arm
    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.68, 16), brassMat);
    arm2.position.set(0.08, 1.07, 0);
    arm2.rotation.z = -0.82;
    arm2.castShadow = true;
    this.lampGroup.add(arm2);

    // Lamp shade
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.3, 28, 1, true), shadeMat);
    shade.position.set(0.36, 1.16, 0);
    shade.rotation.z = -0.25;
    shade.castShadow = true;
    this.lampGroup.add(shade);

    const shadeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.09, 16), brassMat);
    shadeCap.position.set(0.33, 1.32, 0);
    shadeCap.rotation.z = -0.25;
    this.lampGroup.add(shadeCap);

    // Glowing bulb inside shade
    this.bulbMat = new THREE.MeshStandardMaterial({
      color: '#fff4df',
      emissive: '#ff9d42',
      emissiveIntensity: 2.2,
      roughness: 0.2
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 16), this.bulbMat);
    bulb.position.set(0.38, 1.08, 0);
    this.lampGroup.add(bulb);

    // SpotLight & warm fill PointLight
    this.lampSpot = new THREE.SpotLight('#ffb56b', 7.5, 9, Math.PI / 3.1, 0.55, 1.35);
    this.lampSpot.position.set(0.38, 1.08, 0);
    this.lampSpot.castShadow = true;
    this.lampSpot.shadow.mapSize.set(1024, 1024);
    this.lampSpot.shadow.bias = -0.0005;
    this.lampGroup.add(this.lampSpot);

    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(1.25, 0.0, 0.35);
    this.lampGroup.add(spotTarget);
    this.lampSpot.target = spotTarget;

    this.lampGlow = new THREE.PointLight('#ffb56b', 1.6, 3.8);
    this.lampGlow.position.set(0.42, 0.96, 0.06);
    this.lampGroup.add(this.lampGlow);

    this._tagInteractable(this.lampGroup, 'lamp', '复古台灯（点击开关）');
    this.scene.add(this.lampGroup);
  }

  _buildKeyboard() {
    this.keyboardGroup = new THREE.Group();
    this.keyboardGroup.position.set(-0.14, 0.02, 0.44);
    this.keyboardGroup.rotation.x = 0.085;

    // Anodized dark aluminum case
    const caseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.075, 0.54),
      new THREE.MeshStandardMaterial({
        color: '#232732',
        roughness: 0.42,
        metalness: 0.62
      })
    );
    caseMesh.position.y = 0.038;
    caseMesh.castShadow = true;
    caseMesh.receiveShadow = true;
    this.keyboardGroup.add(caseMesh);

    // Subtle underglow strip
    const underglow = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.012, 0.5),
      new THREE.MeshBasicMaterial({ color: '#ff9a52' })
    );
    underglow.position.y = 0.006;
    this.keyboardGroup.add(underglow);

    // 4 rows of PBT keycaps
    const rows = [
      { z: -0.175, keys: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5], accentFirst: true },
      { z: -0.06, keys: [1.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.2, 1] },
      { z: 0.055, keys: [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.9, 1], accentEnter: true },
      { z: 0.17, keys: [1.2, 1.2, 1.2, 5.6, 1.2, 1.1, 1.1, 1.1, 1.1] }
    ];

    const unit = 0.094;
    const gap = 0.012;

    rows.forEach((row, rIdx) => {
      const totalUnits = row.keys.reduce((a, b) => a + b, 0);
      let cursor = -(totalUnits * unit) / 2;

      row.keys.forEach((wUnits, kIdx) => {
        const kw = wUnits * unit - gap;
        const kd = unit - gap;
        const cx = cursor + (wUnits * unit) / 2;
        cursor += wUnits * unit;

        let baseColor = '#dfd8cd';
        if (row.accentFirst && kIdx === 0) baseColor = '#e26a3b';
        else if (row.accentEnter && kIdx === row.keys.length - 2) baseColor = '#e26a3b';
        else if (kIdx === 0 || kIdx >= row.keys.length - 2 || (rIdx === 3 && wUnits < 3)) baseColor = '#4a5262';

        const mat = new THREE.MeshStandardMaterial({
          color: baseColor,
          emissive: '#000000',
          emissiveIntensity: 0,
          roughness: 0.62,
          metalness: 0.08
        });

        const cap = new THREE.Mesh(new THREE.BoxGeometry(kw, 0.044, kd), mat);
        const restY = 0.096;
        cap.position.set(cx, restY, row.z);
        cap.castShadow = true;
        cap.receiveShadow = true;
        cap.userData.keyIndex = this.keycaps.length;

        this.keycaps.push({
          mesh: cap,
          mat,
          restY,
          press: 0,
          glow: 0
        });
        this.keyboardGroup.add(cap);
      });
    });

    this._tagInteractable(this.keyboardGroup, 'keyboard', '机械键盘（点击或打字试敲）');
    this.scene.add(this.keyboardGroup);
  }

  _buildOscilloscope() {
    this.scopeGroup = new THREE.Group();
    this.scopeGroup.position.set(1.32, 0, -0.44);
    this.scopeGroup.rotation.y = -0.34;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#cfd4d8',
      roughness: 0.52,
      metalness: 0.25
    });
    const bezelMat = new THREE.MeshStandardMaterial({
      color: '#252a33',
      roughness: 0.55,
      metalness: 0.35
    });
    const knobMat = new THREE.MeshStandardMaterial({
      color: '#39404d',
      roughness: 0.38,
      metalness: 0.55
    });

    // Main chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.72, 0.68), bodyMat);
    chassis.position.y = 0.36;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.scopeGroup.add(chassis);

    // Front dark bezel
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.64, 0.04), bezelMat);
    bezel.position.set(0, 0.36, 0.33);
    this.scopeGroup.add(bezel);

    // Top carry handle
    const handleMat = new THREE.MeshStandardMaterial({ color: '#454c59', roughness: 0.4, metalness: 0.6 });
    const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.036, 0.05), handleMat);
    handleTop.position.set(0, 0.81, 0);
    this.scopeGroup.add(handleTop);
    for (const sx of [-0.31, 0.31]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.05), handleMat);
      post.position.set(sx, 0.76, 0);
      this.scopeGroup.add(post);
    }

    // Dynamic CRT screen CanvasTexture
    this.scopeCanvas = document.createElement('canvas');
    this.scopeCanvas.width = 512;
    this.scopeCanvas.height = 320;
    this.scopeCtx = this.scopeCanvas.getContext('2d');
    this.scopeTexture = new THREE.CanvasTexture(this.scopeCanvas);
    this.scopeTexture.colorSpace = THREE.SRGBColorSpace;

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.46),
      new THREE.MeshBasicMaterial({ map: this.scopeTexture })
    );
    screen.position.set(-0.18, 0.38, 0.354);
    this.scopeGroup.add(screen);

    // Subtle green screen glow on desk
    this.scopeGlow = new THREE.PointLight('#38f29e', 0.45, 2.2);
    this.scopeGlow.position.set(-0.15, 0.38, 0.62);
    this.scopeGroup.add(this.scopeGlow);

    // Right control knobs
    const knobPos = [
      [0.34, 0.54],
      [0.34, 0.38],
      [0.34, 0.22],
      [0.47, 0.46]
    ];
    for (const [kx, ky] of knobPos) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.05, 18), knobMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(kx, ky, 0.365);
      this.scopeGroup.add(knob);
    }

    // BNC connectors
    const bncMat = new THREE.MeshStandardMaterial({ color: '#c8d0d8', roughness: 0.25, metalness: 0.85 });
    for (const bx of [0.28, 0.44]) {
      const bnc = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 14), bncMat);
      bnc.rotation.x = Math.PI / 2;
      bnc.position.set(bx, 0.11, 0.36);
      this.scopeGroup.add(bnc);
    }

    // Power LED
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#42f59b' })
    );
    led.position.set(-0.46, 0.11, 0.355);
    this.scopeGroup.add(led);

    this._tagInteractable(this.scopeGroup, 'scope', '迷你示波器（点击切换波形）');
    this.scene.add(this.scopeGroup);
  }

  _drawOscilloscope(t) {
    const ctx = this.scopeCtx;
    const w = this.scopeCanvas.width;
    const h = this.scopeCanvas.height;
    const wf = SCOPE_WAVEFORMS[this.waveformIndex % SCOPE_WAVEFORMS.length];

    // Phosphor dark green background
    ctx.fillStyle = '#061a14';
    ctx.fillRect(0, 0, w, h);

    // Subtle CRT grid
    ctx.strokeStyle = 'rgba(60, 220, 150, 0.16)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= 10; gx++) {
      const x = (gx / 10) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let gy = 0; gy <= 8; gy++) {
      const y = (gy / 8) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Center axes
    ctx.strokeStyle = 'rgba(80, 245, 175, 0.32)';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();

    // Waveform trace
    ctx.save();
    ctx.strokeStyle = '#48ffab';
    ctx.lineWidth = 3.2;
    ctx.shadowColor = '#28f095';
    ctx.shadowBlur = 12;
    ctx.beginPath();

    if (wf.id === 'lissajous') {
      const cx = w / 2;
      const cy = h / 2;
      for (let i = 0; i <= 260; i++) {
        const a = (i / 260) * Math.PI * 2;
        const x = cx + Math.sin(3 * a + t * 1.4) * (w * 0.34);
        const y = cy + Math.sin(2 * a) * (h * 0.35);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    } else {
      for (let x = 0; x <= w; x += 3) {
        const u = (x / w) * Math.PI * 4;
        let yVal = 0;
        if (wf.id === 'sine') {
          yVal = Math.sin(u + t * 3.4) * 0.72 + Math.sin(u * 2.5 - t * 1.8) * 0.14;
        } else if (wf.id === 'square') {
          yVal = Math.sin(u + t * 3.0) >= 0 ? 0.68 : -0.68;
        } else {
          // AM pulse
          const env = 0.5 + 0.5 * Math.sin(u * 0.5 + t * 1.8);
          yVal = Math.sin(u * 3.5 + t * 6.0) * env * 0.85;
        }
        const py = h / 2 - yVal * (h * 0.38);
        if (x === 0) ctx.moveTo(x, py);
        else ctx.lineTo(x, py);
      }
    }
    ctx.stroke();
    ctx.restore();

    // HUD readout
    ctx.fillStyle = '#8dffd0';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`CH1 2.0V/div  ${wf.id.toUpperCase()}`, 16, 28);
    ctx.fillStyle = 'rgba(141, 255, 208, 0.72)';
    ctx.font = '15px monospace';
    ctx.fillText('500us/div  TRIG AUTO', 16, h - 14);

    this.scopeTexture.needsUpdate = true;
  }

  _buildCoffeeMug() {
    this.mugGroup = new THREE.Group();
    this.mugGroup.position.set(1.56, 0, 0.52);

    // Cork coaster
    const coaster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.018, 24),
      new THREE.MeshStandardMaterial({ color: '#8f6542', roughness: 0.92 })
    );
    coaster.position.y = 0.009;
    coaster.receiveShadow = true;
    this.mugGroup.add(coaster);

    // Ceramic mug body
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: '#efe7da',
      roughness: 0.28,
      metalness: 0.05
    });
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.138, 0.31, 24), ceramicMat);
    mug.position.y = 0.172;
    mug.castShadow = true;
    mug.receiveShadow = true;
    this.mugGroup.add(mug);

    // Handle
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 12, 20, Math.PI), ceramicMat);
    handle.position.set(0.145, 0.18, 0);
    handle.rotation.z = -Math.PI / 2;
    this.mugGroup.add(handle);

    // Coffee liquid
    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.138, 24),
      new THREE.MeshStandardMaterial({ color: '#3b2214', roughness: 0.18, metalness: 0.1 })
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.315;
    this.mugGroup.add(coffee);

    // Steam particles
    const steamTex = createSoftParticleTexture();
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        color: '#f5efe6',
        transparent: true,
        opacity: 0.3,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      const phase = i / 14;
      sprite.position.set(
        (Math.random() - 0.5) * 0.08,
        0.36 + phase * 0.65,
        (Math.random() - 0.5) * 0.08
      );
      sprite.scale.setScalar(0.12 + phase * 0.18);
      this.mugGroup.add(sprite);
      this.steamParticles.push({
        sprite,
        phase,
        speed: 0.24 + Math.random() * 0.1,
        driftX: (Math.random() - 0.5) * 0.06,
        driftZ: (Math.random() - 0.5) * 0.06
      });
    }

    this._tagInteractable(this.mugGroup, 'coffee', '热拿铁（暖意陪伴）');
    this.scene.add(this.mugGroup);
  }

  _buildVinylPlayer() {
    this.vinylGroup = new THREE.Group();
    this.vinylGroup.position.set(-1.68, 0, 0.38);
    this.vinylGroup.rotation.y = 0.16;

    // Walnut plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.1, 0.8),
      new THREE.MeshStandardMaterial({ color: '#4a2f1f', roughness: 0.52, metalness: 0.08 })
    );
    plinth.position.y = 0.05;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.vinylGroup.add(plinth);

    // Metallic platter
    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.34, 0.03, 32),
      new THREE.MeshStandardMaterial({ color: '#b5bcc4', roughness: 0.3, metalness: 0.75 })
    );
    platter.position.set(-0.08, 0.115, 0);
    this.vinylGroup.add(platter);

    // Spinning vinyl record
    const vinylTex = createVinylTexture();
    this.vinylDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.315, 0.315, 0.012, 36),
      new THREE.MeshStandardMaterial({ map: vinylTex, roughness: 0.25, metalness: 0.22 })
    );
    this.vinylDisc.position.set(-0.08, 0.136, 0);
    this.vinylDisc.castShadow = true;
    this.vinylGroup.add(this.vinylDisc);

    // Tonearm pivot + arm
    this.tonearmPivot = new THREE.Group();
    this.tonearmPivot.position.set(0.34, 0.145, -0.24);
    const armMat = new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.22, metalness: 0.88 });
    const basePivot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.06, 16), armMat);
    this.tonearmPivot.add(basePivot);

    const armTube = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.48, 10), armMat);
    armTube.rotation.x = Math.PI / 2;
    armTube.position.set(0, 0.03, 0.22);
    this.tonearmPivot.add(armTube);

    const headshell = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.025, 0.075),
      new THREE.MeshStandardMaterial({ color: '#1f232c', roughness: 0.5 })
    );
    headshell.position.set(0, 0.024, 0.45);
    this.tonearmPivot.add(headshell);

    this.tonearmPivot.rotation.y = -0.34;
    this.vinylGroup.add(this.tonearmPivot);

    this._tagInteractable(this.vinylGroup, 'vinyl', '黑胶唱机（点击启停唱片）');
    this.scene.add(this.vinylGroup);
  }

  _buildPlantAndProps() {
    // Potted desk plant (back-left near window)
    const plantGroup = new THREE.Group();
    plantGroup.position.set(-0.62, 0, -0.68);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.14, 0.28, 20),
      new THREE.MeshStandardMaterial({ color: '#b56345', roughness: 0.82 })
    );
    pot.position.y = 0.14;
    pot.castShadow = true;
    pot.receiveShadow = true;
    plantGroup.add(pot);

    const soil = new THREE.Mesh(
      new THREE.CircleGeometry(0.17, 16),
      new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.95 })
    );
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.275;
    plantGroup.add(soil);

    const leafMat = new THREE.MeshStandardMaterial({
      color: '#3c7a52',
      roughness: 0.62,
      side: THREE.DoubleSide
    });
    for (let i = 0; i < 9; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.27, 0);
      const angle = (i / 9) * Math.PI * 2 + (i % 2) * 0.2;
      const height = 0.26 + (i % 3) * 0.11;

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.01, height, 6),
        leafMat
      );
      stem.position.y = height / 2;
      pivot.add(stem);

      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), leafMat);
      leaf.scale.set(0.85, 0.18, 1.35);
      leaf.position.set(0, height, 0.08);
      leaf.rotation.x = 0.42;
      leaf.castShadow = true;
      pivot.add(leaf);

      pivot.rotation.y = angle;
      pivot.rotation.x = 0.25 + (i % 3) * 0.14;
      plantGroup.add(pivot);
      this.plantLeaves.push({ pivot, baseX: pivot.rotation.x, offset: i * 0.7 });
    }
    this.scene.add(plantGroup);

    // Notebook & brass pen beside keyboard
    const notebook = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.032, 0.62),
      new THREE.MeshStandardMaterial({ color: '#d8ceb8', roughness: 0.85 })
    );
    notebook.position.set(0.95, 0.022, 0.48);
    notebook.rotation.y = -0.18;
    notebook.castShadow = true;
    notebook.receiveShadow = true;
    this.scene.add(notebook);

    const pen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: '#d2a452', roughness: 0.28, metalness: 0.82 })
    );
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.35;
    pen.position.set(0.98, 0.048, 0.48);
    this.scene.add(pen);
  }

  _buildWeatherParticles() {
    this.weatherGroup = new THREE.Group();
    this.weatherGroup.position.set(0, 1.65, -2.15);
    this.scene.add(this.weatherGroup);

    // Rain streaks
    const rainCount = 380;
    const rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 6.2;
      const y = (Math.random() - 0.5) * 4.2;
      const z = (Math.random() - 0.5) * 1.6;
      const idx = i * 6;
      rainPositions[idx] = x;
      rainPositions[idx + 1] = y;
      rainPositions[idx + 2] = z;
      rainPositions[idx + 3] = x - 0.05;
      rainPositions[idx + 4] = y - 0.28;
      rainPositions[idx + 5] = z;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({
        color: '#b8d7ff',
        transparent: true,
        opacity: 0.58
      })
    );
    this.weatherGroup.add(this.rainLines);

    // Snow flakes
    const snowCount = 280;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 6.2;
      snowPositions[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    this.snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        color: '#f2f7ff',
        size: 0.075,
        map: createSoftParticleTexture(),
        transparent: true,
        opacity: 0.88,
        depthWrite: false
      })
    );
    this.weatherGroup.add(this.snowPoints);
  }

  _tagInteractable(group, tag, label) {
    group.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactTag = tag;
        child.userData.interactLabel = label;
        this.interactables.push(child);
      }
    });
  }

  _initEvents() {
    const dom = this.renderer.domElement;

    this._onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);

    this._onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    this._onPointerUp = (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 8) return; // dragged camera, not a click

      const hit = this._raycast(e);
      if (!hit) return;
      const tag = hit.object.userData.interactTag;
      if (tag === 'keyboard') {
        const keyIdx = hit.object.userData.keyIndex;
        this.triggerKeyPress(keyIdx);
        this.callbacks.onInteract?.('keyboard');
      } else if (tag === 'lamp') {
        this.callbacks.onInteract?.('lamp');
      } else if (tag === 'scope') {
        this.callbacks.onInteract?.('scope');
      } else if (tag === 'vinyl') {
        this.callbacks.onInteract?.('vinyl');
      } else if (tag === 'coffee') {
        this.callbacks.onInteract?.('coffee');
      }
    };
    this._onPointerMove = (e) => {
      const hit = this._raycast(e);
      const tag = hit ? hit.object.userData.interactTag : null;
      const label = hit ? hit.object.userData.interactLabel : null;
      dom.style.cursor = tag ? 'pointer' : 'grab';
      if (tag !== this.hoveredTag) {
        this.hoveredTag = tag;
        this.callbacks.onHover?.(tag, label);
      }
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('pointermove', this._onPointerMove);
  }

  _raycast(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    return hits.length > 0 ? hits[0] : null;
  }

  triggerKeyPress(index = null) {
    if (!this.keycaps.length) return;
    const idx = typeof index === 'number' && index >= 0 && index < this.keycaps.length
      ? index
      : Math.floor(Math.random() * this.keycaps.length);
    const cap = this.keycaps[idx];
    cap.press = 1.0;
    cap.glow = 1.0;
  }

  setTime(timeId) {
    const preset = getTimePreset(timeId);
    this.timeId = preset.id;

    this.scene.background.set(preset.fogColor);
    this.scene.fog.color.set(preset.fogColor);

    this.ambientLight.color.set(preset.ambientColor);
    this.ambientLight.intensity = preset.ambientIntensity;

    this.sunLight.color.set(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.sunLight.position.set(...preset.sunPos);

    this.fillLight.color.set(preset.fillColor);
    this.fillLight.intensity = preset.fillIntensity;

    this.wallMat.color.set(preset.roomTint);
    this.deskGlowLight.intensity = preset.id === 'midnight' ? 0.72 : (preset.id === 'dusk' ? 0.55 : 0.18);

    this._redrawSkyBackdrop();
  }

  setWeather(weatherId) {
    const preset = getWeatherPreset(weatherId);
    this.weatherId = preset.id;
    this.rainLines.visible = preset.id === 'rain';
    this.snowPoints.visible = preset.id === 'snow';
    this.glassMat.opacity = preset.glassOpacity;
  }

  setLamp(isOn, tempId = this.lampTempId) {
    this.lampOn = Boolean(isOn);
    const temp = getLampTemp(tempId);
    this.lampTempId = temp.id;

    this.lampSpot.color.set(temp.color);
    this.lampGlow.color.set(temp.color);
    this.lampSpot.intensity = this.lampOn ? 7.8 : 0;
    this.lampGlow.intensity = this.lampOn ? 1.55 : 0;

    this.bulbMat.emissive.set(temp.emissive);
    this.bulbMat.emissiveIntensity = this.lampOn ? 2.4 : 0.05;
  }

  cycleWaveform() {
    this.waveformIndex = (this.waveformIndex + 1) % SCOPE_WAVEFORMS.length;
    return SCOPE_WAVEFORMS[this.waveformIndex];
  }

  setWaveform(waveformId) {
    const idx = SCOPE_WAVEFORMS.findIndex((w) => w.id === waveformId);
    if (idx >= 0) this.waveformIndex = idx;
    return SCOPE_WAVEFORMS[this.waveformIndex];
  }

  setVinylSpinning(spinning) {
    this.vinylSpinning = Boolean(spinning);
  }

  setCamera(cameraId, instant = false) {
    const preset = getCameraPreset(cameraId);
    this.cameraId = preset.id;
    const targetPos = new THREE.Vector3(...preset.position);
    const targetLook = new THREE.Vector3(...preset.target);

    if (instant) {
      this.cameraTween = null;
      this.camera.position.copy(targetPos);
      this.controls.target.copy(targetLook);
      this.controls.update();
      return;
    }

    this.cameraTween = {
      startPos: this.camera.position.clone(),
      endPos: targetPos,
      startTarget: this.controls.target.clone(),
      endTarget: targetLook,
      progress: 0,
      duration: 0.85
    };
  }

  exportPostcardDataURL() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  _animate() {
    this.rafId = window.requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Smooth camera bookmark tween
    if (this.cameraTween) {
      this.cameraTween.progress = Math.min(1, this.cameraTween.progress + dt / this.cameraTween.duration);
      const t = 1 - Math.pow(1 - this.cameraTween.progress, 3);
      this.camera.position.lerpVectors(this.cameraTween.startPos, this.cameraTween.endPos, t);
      this.controls.target.lerpVectors(this.cameraTween.startTarget, this.cameraTween.endTarget, t);
      if (this.cameraTween.progress >= 1) this.cameraTween = null;
    }
    this.controls.update();

    // Update oscilloscope waveform texture (~20fps for crisp motion & low GPU upload overhead)
    if (this.elapsed - this.lastScopeDraw >= 0.05) {
      this.lastScopeDraw = this.elapsed;
      this._drawOscilloscope(this.elapsed);
    }

    // Update mechanical keycaps spring & glow
    for (const cap of this.keycaps) {
      if (cap.press > 0.001 || cap.glow > 0.001) {
        cap.press = Math.max(0, cap.press - dt * 7.5);
        cap.glow = Math.max(0, cap.glow - dt * 3.8);
        cap.mesh.position.y = cap.restY - cap.press * 0.022;
        cap.mat.emissive.set('#ff9944');
        cap.mat.emissiveIntensity = cap.glow * 1.45;
      }
    }

    // Update vinyl disc & tonearm
    if (this.vinylSpinning) {
      this.vinylDisc.rotation.y -= dt * 1.35;
    }
    const desiredArmRot = this.vinylSpinning ? -0.34 : -0.68;
    this.tonearmPivot.rotation.y += (desiredArmRot - this.tonearmPivot.rotation.y) * Math.min(1, dt * 6);

    // Update coffee steam
    for (const p of this.steamParticles) {
      p.phase = (p.phase + dt * p.speed) % 1;
      const y = 0.35 + p.phase * 0.68;
      const sway = Math.sin(this.elapsed * 1.8 + p.phase * 6) * 0.035;
      p.sprite.position.set(p.driftX + sway, y, p.driftZ);
      const fade = Math.sin(p.phase * Math.PI);
      p.sprite.material.opacity = fade * 0.44;
      p.sprite.scale.setScalar(0.11 + p.phase * 0.22);
    }

    // Gentle plant leaf sway
    for (const l of this.plantLeaves) {
      l.pivot.rotation.x = l.baseX + Math.sin(this.elapsed * 1.1 + l.offset) * 0.025;
    }

    // Update outdoor rain / snow
    if (this.weatherId === 'rain') {
      const pos = this.rainLines.geometry.attributes.position;
      const arr = pos.array;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i] -= dt * 1.4;
        arr[i + 1] -= dt * 9.5;
        arr[i + 3] = arr[i] - 0.05;
        arr[i + 4] = arr[i + 1] - 0.28;
        if (arr[i + 1] < -2.1) {
          arr[i] = (Math.random() - 0.5) * 6.2;
          arr[i + 1] = 2.1;
          arr[i + 3] = arr[i] - 0.05;
          arr[i + 4] = arr[i + 1] - 0.28;
        }
      }
      pos.needsUpdate = true;
    } else if (this.weatherId === 'snow') {
      const pos = this.snowPoints.geometry.attributes.position;
      const arr = pos.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += Math.sin(this.elapsed * 1.2 + i) * dt * 0.25 + dt * 0.22;
        arr[i + 1] -= dt * 1.15;
        if (arr[i + 1] < -2.1) {
          arr[i] = (Math.random() - 0.5) * 6.2;
          arr[i + 1] = 2.1;
        }
      }
      pos.needsUpdate = true;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.rafId) window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointerup', this._onPointerUp);
    dom.removeEventListener('pointermove', this._onPointerMove);
    this.controls.dispose();
    this.renderer.dispose();
  }
}
