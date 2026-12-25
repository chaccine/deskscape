import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  CAMERA_PRESETS,
  SCOPE_WAVEFORMS,
  formatWallClock,
  getCameraPreset,
  getLampTemp,
  getLedStripPreset,
  getTimePreset,
  getWeatherPreset,
  mapKeyCodeToGrid
} from '../core/config.js';
import {
  createLatteArtTexture,
  createMatTexture,
  createPcbArtTexture,
  createPegboardTexture,
  createSoftParticleTexture,
  createVinylTexture,
  createVolumetricConeTexture,
  createWoodTexture
} from './textures.js';

export class DeskScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.timeId = 'midnight';
    this.weatherId = 'rain';
    this.cameraId = 'overview';
    this.lampOn = true;
    this.lampTempId = 'warm';
    this.ledStripId = 'amber';
    this.waveformIndex = 0;
    this.vinylSpinning = true;

    this.clockMode = 'clock'; // 'clock' | 'pomodoro'
    this.pomodoroDisplay = { formatted: '25:00', phase: 'focus', status: 'idle' };

    this.interactables = [];
    this.keycaps = [];
    this.keyRipples = [];
    this.steamParticles = [];
    this.plantLeaves = [];
    this.devLeds = [];
    this.hoveredTag = null;

    this.coffeeSipAnim = 0;
    this.devResetFlash = 0;
    this.tonearmLift = 0;

    this.cameraTween = null;
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.lastScopeDraw = -1;
    this.lastClockDraw = -1;
    this.lastSkyTwinkle = -1;
    this.lastRainGlassDraw = -1;
    this.rafId = null;

    this._initRendererAndScene();
    this._buildLights();
    this._buildRoomAndWindow();
    this._buildLeftPegboard();
    this._buildDesk();
    this._buildLamp();
    this._buildKeyboard();
    this._buildNixieClock();
    this._buildOscilloscope();
    this._buildDevBoard();
    this._buildCoffeeMug();
    this._buildVinylPlayer();
    this._buildPlantAndProps();
    this._buildWeatherParticles();

    this._initEvents();
    this.setTime(this.timeId);
    this.setWeather(this.weatherId);
    this.setLamp(this.lampOn, this.lampTempId);
    this.setLedStrip(this.ledStripId);
    this.setCamera('overview', true);

    this.rafId = window.requestAnimationFrame(() => this._animate());
  }

  _initRendererAndScene() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c101b');
    this.scene.fog = new THREE.FogExp2('#0c101b', 0.038);

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 60);
    const initCam = CAMERA_PRESETS.overview;
    this.camera.position.set(...initCam.position);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.container.appendChild(this.renderer.domElement);

    // Post-processing: EffectComposer + RenderPass + UnrealBloomPass + OutputPass
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    this.isSoftwareGL = /SwiftShader|llvmpipe|Software/i.test(gpuStr);
    const isSoftwareGL = this.isSoftwareGL;
    const rt = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: isSoftwareGL ? 0 : 4
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    const bloomDiv = isSoftwareGL ? 4 : 2;
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / bloomDiv)), Math.max(1, Math.floor(h / bloomDiv))),
      0.36, // strength: restrained cinematic glow
      0.52, // radius: smooth atmospheric halo
      0.82  // threshold: only true emissives (> 1.0) bloom
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 2.0;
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
    this.ambientLight = new THREE.AmbientLight('#6684ba', 0.62);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight('#8eb5f0', 0.82);
    this.sunLight.position.set(-5, 9, -8);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 25;
    this.sunLight.shadow.camera.left = -5;
    this.sunLight.shadow.camera.right = 5;
    this.sunLight.shadow.camera.top = 5;
    this.sunLight.shadow.camera.bottom = -5;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.HemisphereLight('#9ab8e8', '#241b16', 0.42);
    this.scene.add(this.fillLight);

    // 3 soft wall-wash PointLights driven by the back-edge LED ambient strip
    this.ledWallLights = [];
    for (const lx of [-1.65, 1.65]) {
      const pl = new THREE.PointLight('#ff9a42', 2.1, 6.5, 1.35);
      pl.position.set(lx, 0.3, -1.14);
      this.scene.add(pl);
      this.ledWallLights.push(pl);
    }
  }

  _buildRoomAndWindow() {
    // Floor subtle diorama base
    const floorGeo = new THREE.BoxGeometry(8.4, 0.16, 6.4);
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
      color: '#1b1f2e',
      roughness: 0.86,
      metalness: 0.05
    });

    // Back wall composed around window opening (window: x in [-1.75, 1.75], y in [0.45, 2.85])
    const wallZ = -1.38;
    const makeWallPiece = (w, h, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), this.wallMat);
      m.position.set(x, y, wallZ);
      m.receiveShadow = true;
      this.scene.add(m);
    };
    makeWallPiece(8.4, 1.95, 0, -0.525);
    makeWallPiece(8.4, 0.96, 0, 3.33);
    makeWallPiece(2.45, 2.4, -2.975, 1.65);
    makeWallPiece(2.45, 2.4, 2.975, 1.65);

    // Left cutaway side wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.36, 6.4), this.wallMat);
    leftWall.position.set(-4.12, 1.15, 0.1);
    leftWall.receiveShadow = true;
    this.scene.add(leftWall);

    // Subtle wooden baseboard along back and left walls
    const trimMat = new THREE.MeshStandardMaterial({ color: '#2b2019', roughness: 0.72 });
    const backTrim = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.12, 0.04), trimMat);
    backTrim.position.set(0, -1.42, wallZ + 0.09);
    this.scene.add(backTrim);

    // Wooden window frame & mullions
    this.frameMat = new THREE.MeshStandardMaterial({
      color: '#432d1e',
      roughness: 0.62,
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
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.frameMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    }

    // Window sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.08, 0.34), this.frameMat);
    sill.position.set(0, 0.39, wallZ + 0.06);
    sill.receiveShadow = true;
    this.scene.add(sill);

    // Semi-transparent window glass
    this.glassMat = new THREE.MeshStandardMaterial({
      color: '#a8c7ea',
      transparent: true,
      opacity: 0.2,
      roughness: 0.1,
      metalness: 0.12
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.52, 2.36), this.glassMat);
    glass.position.set(0, 1.65, wallZ + 0.01);
    this.scene.add(glass);

    // Dynamic window glass raindrop trails overlay
    this.rainGlassCanvas = document.createElement('canvas');
    this.rainGlassCanvas.width = 512;
    this.rainGlassCanvas.height = 384;
    this.rainGlassCtx = this.rainGlassCanvas.getContext('2d');
    this.rainGlassTexture = new THREE.CanvasTexture(this.rainGlassCanvas);
    this.rainGlassTexture.colorSpace = THREE.SRGBColorSpace;

    this.glassDrops = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 97 + 23) % 496) + 8,
      y: Math.random() * 384,
      speed: 26 + Math.random() * 44,
      radius: 1.8 + Math.random() * 2.4,
      trailLen: 22 + Math.random() * 48,
      wobble: Math.random() * Math.PI * 2
    }));

    this.rainGlassMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 2.34),
      new THREE.MeshBasicMaterial({
        map: this.rainGlassTexture,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    this.rainGlassMesh.position.set(0, 1.65, wallZ + 0.025);
    this.scene.add(this.rainGlassMesh);

    // Dynamic outdoor sky + multi-layered cityscape backdrop canvas behind window
    this.skyCanvas = document.createElement('canvas');
    this.skyCanvas.width = 640;
    this.skyCanvas.height = 440;
    this.skyCtx = this.skyCanvas.getContext('2d');
    this.skyTexture = new THREE.CanvasTexture(this.skyCanvas);
    this.skyTexture.colorSpace = THREE.SRGBColorSpace;

    this.stars = Array.from({ length: 85 }, (_, i) => ({
      x: ((i * 89) % 624) + 8,
      y: ((i * 43) % 210) + 10,
      r: 0.7 + (i % 3) * 0.6,
      phase: i * 0.9
    }));

    this.farBuildings = [
      { x: 10, w: 62, h: 175 },
      { x: 66, w: 54, h: 220 },
      { x: 118, w: 72, h: 158 },
      { x: 185, w: 58, h: 245, beacon: true },
      { x: 240, w: 76, h: 185 },
      { x: 312, w: 64, h: 232, beacon: true },
      { x: 374, w: 70, h: 168 },
      { x: 440, w: 58, h: 215 },
      { x: 495, w: 76, h: 190, beacon: true },
      { x: 566, w: 74, h: 162 }
    ];

    this.nearBuildings = [
      { x: 0, w: 70, h: 130 },
      { x: 64, w: 56, h: 175 },
      { x: 116, w: 80, h: 112 },
      { x: 192, w: 68, h: 195 },
      { x: 256, w: 86, h: 142 },
      { x: 338, w: 64, h: 182 },
      { x: 398, w: 78, h: 126 },
      { x: 472, w: 72, h: 165 },
      { x: 540, w: 100, h: 134 }
    ];

    const backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 6.4),
      new THREE.MeshBasicMaterial({ map: this.skyTexture })
    );
    backdrop.position.set(0, 1.82, -4.6);
    this.scene.add(backdrop);
  }

  _buildLeftPegboard() {
    // Engineering pegboard mounted on left cutaway wall (x = -4.02, inner face -4.04)
    const wallX = -4.0;
    const pegGroup = new THREE.Group();
    pegGroup.position.set(wallX, 1.38, -0.15);

    const pegTex = createPegboardTexture();
    const pegMat = new THREE.MeshStandardMaterial({
      map: pegTex,
      roughness: 0.62,
      metalness: 0.35
    });

    // Main perforated pegboard panel (spanning z: [-1.1, 1.1], y: [-0.72, 0.72])
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.44, 2.2), pegMat);
    board.position.set(0.04, 0, 0);
    board.castShadow = true;
    board.receiveShadow = true;
    pegGroup.add(board);

    // Subtle dark aluminum border frame around pegboard
    const borderMat = new THREE.MeshStandardMaterial({ color: '#171b24', roughness: 0.45, metalness: 0.6 });
    const hBar = new THREE.BoxGeometry(0.055, 0.035, 2.24);
    const vBar = new THREE.BoxGeometry(0.055, 1.48, 0.035);
    const topB = new THREE.Mesh(hBar, borderMat);
    topB.position.set(0.045, 0.72, 0);
    const botB = new THREE.Mesh(hBar, borderMat);
    botB.position.set(0.045, -0.72, 0);
    const leftB = new THREE.Mesh(vBar, borderMat);
    leftB.position.set(0.045, 0, -1.1);
    const rightB = new THREE.Mesh(vBar, borderMat);
    rightB.position.set(0.045, 0, 1.1);
    pegGroup.add(topB, botB, leftB, rightB);

    // Warm gallery overhead light bar above pegboard
    const barHood = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 1.65), borderMat);
    barHood.position.set(0.15, 0.86, 0);
    pegGroup.add(barHood);

    // Mounting arms for light bar
    for (const az of [-0.62, 0.62]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.03), borderMat);
      arm.position.set(0.08, 0.86, az);
      pegGroup.add(arm);
    }

    // Glowing LED diffuser inside gallery bar (triggers soft bloom!)
    this.pegBarMat = new THREE.MeshStandardMaterial({
      color: '#fff0d8',
      emissive: '#ffb062',
      emissiveIntensity: 1.9,
      roughness: 0.2
    });
    const barGlow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 1.56), this.pegBarMat);
    barGlow.position.set(0.16, 0.832, 0);
    pegGroup.add(barGlow);

    // Dedicated warm studio light illuminating the entire left pegboard & wall
    this.pegboardLight = new THREE.PointLight('#ffba78', 3.4, 5.8, 1.35);
    this.pegboardLight.position.set(0.75, 0.72, 0.05);
    pegGroup.add(this.pegboardLight);

    // 1) Framed Emerald Green Soldermask PCB Art (center of pegboard)
    const pcbFrameGroup = new THREE.Group();
    pcbFrameGroup.position.set(0.085, 0.04, -0.05);

    const frameOuter = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.74, 0.96),
      new THREE.MeshStandardMaterial({ color: '#1b1d22', roughness: 0.45, metalness: 0.3 })
    );
    frameOuter.castShadow = true;
    pcbFrameGroup.add(frameOuter);

    const pcbArt = new THREE.Mesh(
      new THREE.PlaneGeometry(0.88, 0.66),
      new THREE.MeshStandardMaterial({
        map: createPcbArtTexture(),
        roughness: 0.28,
        metalness: 0.42
      })
    );
    pcbArt.rotation.y = Math.PI / 2;
    pcbArt.position.set(0.024, 0, 0);
    pcbFrameGroup.add(pcbArt);
    pegGroup.add(pcbFrameGroup);

    // 2) 3D Studio Over-Ear Headphones hung on brass peg (front-right of pegboard)
    const hpGroup = new THREE.Group();
    hpGroup.position.set(0.16, 0.1, 0.74);

    const brassMat = new THREE.MeshStandardMaterial({ color: '#d4a352', roughness: 0.28, metalness: 0.85 });
    const pegHook = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 12), brassMat);
    pegHook.rotation.z = Math.PI / 2;
    pegHook.position.set(-0.07, 0.2, 0);
    hpGroup.add(pegHook);

    const hpMat = new THREE.MeshStandardMaterial({ color: '#222630', roughness: 0.4, metalness: 0.45 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.85 });

    // Headband arc
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 12, 28, Math.PI), hpMat);
    band.rotation.y = Math.PI / 2;
    band.position.set(0, 0.02, 0);
    band.castShadow = true;
    hpGroup.add(band);

    // Twin earcups with champagne-gold accent rings
    for (const sz of [-0.175, 0.175]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.075, 22), hpMat);
      cup.rotation.x = Math.PI / 2;
      cup.position.set(0.01, -0.1, sz);
      cup.castShadow = true;
      hpGroup.add(cup);

      const pad = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.026, 10, 22), cushionMat);
      pad.position.set(0.01, -0.1, sz + (sz > 0 ? -0.03 : 0.03));
      hpGroup.add(pad);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.008, 8, 22), brassMat);
      ring.position.set(0.01, -0.1, sz + (sz > 0 ? 0.038 : -0.038));
      hpGroup.add(ring);
    }
    pegGroup.add(hpGroup);

    // 3) Coiled Colorful Jumper / Aviator Cables hung on peg (back-left of pegboard)
    const cableGroup = new THREE.Group();
    cableGroup.position.set(0.11, 0.12, -0.78);

    const cablePeg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10), brassMat);
    cablePeg.rotation.z = Math.PI / 2;
    cablePeg.position.set(-0.04, 0.18, 0);
    cableGroup.add(cablePeg);

    const cableColors = ['#f0823e', '#38d8c8', '#f2d9a0'];
    cableColors.forEach((col, i) => {
      const loopMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.48, metalness: 0.15 });
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.13 + i * 0.015, 0.013, 10, 28), loopMat);
      loop.rotation.y = Math.PI / 2;
      loop.scale.set(0.75, 1.45, 1);
      loop.position.set(0.01 + i * 0.018, -0.04 - i * 0.02, (i - 1) * 0.045);
      loop.castShadow = true;
      cableGroup.add(loop);
    });

    // Metallic aviator barrel connector hanging near cable loop
    const aviator = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.12, 14),
      new THREE.MeshStandardMaterial({ color: '#cfd6de', roughness: 0.25, metalness: 0.88 })
    );
    aviator.position.set(0.05, -0.26, 0.03);
    cableGroup.add(aviator);
    pegGroup.add(cableGroup);

    // Floating wood shelf neatly ABOVE the pegboard & light bar
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 2.05), this.frameMat);
    shelf.position.set(0.22, 1.24, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    pegGroup.add(shelf);

    const bookColors = ['#b85042', '#3d5a80', '#e09f3e', '#4f772d', '#6d597a', '#2b4570'];
    bookColors.forEach((col, idx) => {
      const bh = 0.34 + (idx % 3) * 0.055;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, bh, 0.078),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 })
      );
      book.position.set(0.22, 1.27 + bh / 2, -0.72 + idx * 0.09);
      book.castShadow = true;
      pegGroup.add(book);
    });

    // Decorative miniature amber filament accent bulb on the right side of the upper shelf
    const miniBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.05, 16), brassMat);
    miniBase.position.set(0.22, 1.29, 0.52);
    pegGroup.add(miniBase);
    const miniTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.14, 16),
      new THREE.MeshStandardMaterial({
        color: '#ffe5c4',
        emissive: '#ff9638',
        emissiveIntensity: 1.55,
        roughness: 0.2
      })
    );
    miniTube.position.set(0.22, 1.38, 0.52);
    pegGroup.add(miniTube);

    this.scene.add(pegGroup);
  }

  _buildDesk() {
    const woodTex = createWoodTexture();
    const deskMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.52,
      metalness: 0.06
    });

    // Tabletop (top surface at y = 0)
    const top = new THREE.Mesh(new THREE.BoxGeometry(5.15, 0.14, 2.4), deskMat);
    top.position.set(0, -0.07, 0.02);
    top.receiveShadow = true;
    top.castShadow = true;
    this.scene.add(top);

    // Back-edge aluminum diffuser rail + switchable emissive LED ambient strip
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(4.82, 0.04, 0.04),
      new THREE.MeshStandardMaterial({ color: '#1b1e28', roughness: 0.4, metalness: 0.7 })
    );
    rail.position.set(0, -0.035, -1.19);
    this.scene.add(rail);

    this.ledStripMat = new THREE.MeshStandardMaterial({
      color: '#ff9a42',
      emissive: '#ff7b24',
      emissiveIntensity: 2.3,
      roughness: 0.2
    });
    this.ledStripMesh = new THREE.Mesh(new THREE.BoxGeometry(4.74, 0.026, 0.022), this.ledStripMat);
    this.ledStripMesh.position.set(0, -0.035, -1.215);
    this.scene.add(this.ledStripMesh);

    // Matte black steel legs
    const legMat = new THREE.MeshStandardMaterial({
      color: '#1b1e26',
      roughness: 0.45,
      metalness: 0.65
    });
    const legPositions = [
      [-2.32, -0.82, -0.95],
      [2.32, -0.82, -0.95],
      [-2.32, -0.82, 0.98],
      [2.32, -0.82, 0.98]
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
      new THREE.BoxGeometry(2.58, 0.014, 1.18),
      new THREE.MeshStandardMaterial({
        map: matTex,
        roughness: 0.92,
        metalness: 0.02
      })
    );
    deskMatMesh.position.set(-0.1, 0.007, 0.38);
    deskMatMesh.receiveShadow = true;
    this.scene.add(deskMatMesh);
  }

  _buildLamp() {
    this.lampGroup = new THREE.Group();
    this.lampGroup.position.set(-1.92, 0, -0.66);
    this.lampGroup.rotation.y = 0.52;

    const brassMat = new THREE.MeshStandardMaterial({
      color: '#cfa04e',
      roughness: 0.3,
      metalness: 0.84
    });
    const shadeMat = new THREE.MeshStandardMaterial({
      color: '#1d4d3e',
      roughness: 0.36,
      metalness: 0.48,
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

    // Glowing frosted bulb + visible tungsten filament loop
    this.bulbMat = new THREE.MeshStandardMaterial({
      color: '#fff4df',
      emissive: '#ff9d42',
      emissiveIntensity: 2.6,
      roughness: 0.15,
      transparent: true,
      opacity: 0.92
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 18), this.bulbMat);
    bulb.position.set(0.38, 1.08, 0);
    this.lampGroup.add(bulb);

    this.filamentMat = new THREE.MeshBasicMaterial({ color: '#fff8e7' });
    const filament = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 8, 16), this.filamentMat);
    filament.position.set(0.38, 1.07, 0);
    this.lampGroup.add(filament);

    // Volumetric Light Cone (soft cinematic light beam emerging seamlessly from inside shade)
    this.volumetricConeMat = new THREE.MeshBasicMaterial({
      map: createVolumetricConeTexture(),
      color: '#ffb56b',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    this.volumetricCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.86, 1.18, 32, 1, true),
      this.volumetricConeMat
    );
    this.volumetricCone.position.set(0.52, 0.56, 0);
    this.volumetricCone.rotation.z = 0.24;
    this.lampGroup.add(this.volumetricCone);

    // SpotLight & warm fill PointLight
    this.lampSpot = new THREE.SpotLight('#ffb56b', 8.2, 9.5, Math.PI / 3.0, 0.58, 1.32);
    this.lampSpot.position.set(0.38, 1.08, 0);
    this.lampSpot.castShadow = true;
    this.lampSpot.shadow.mapSize.set(1024, 1024);
    this.lampSpot.shadow.bias = -0.0005;
    this.lampGroup.add(this.lampSpot);

    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(1.25, 0.0, 0.35);
    this.lampGroup.add(spotTarget);
    this.lampSpot.target = spotTarget;

    this.lampGlow = null;

    this._tagInteractable(this.lampGroup, 'lamp', '复古台灯（点击开关）');
    this.scene.add(this.lampGroup);
  }

  _buildKeyboard() {
    this.keyboardGroup = new THREE.Group();
    this.keyboardGroup.position.set(-0.18, 0.02, 0.44);
    this.keyboardGroup.rotation.x = 0.085;

    // Anodized dark aluminum case
    const caseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.075, 0.54),
      new THREE.MeshStandardMaterial({
        color: '#232732',
        roughness: 0.38,
        metalness: 0.65
      })
    );
    caseMesh.position.y = 0.038;
    caseMesh.castShadow = true;
    caseMesh.receiveShadow = true;
    this.keyboardGroup.add(caseMesh);

    // Glowing underglow strip
    this.kbUnderglowMat = new THREE.MeshStandardMaterial({
      color: '#ff9a52',
      emissive: '#ff8a3d',
      emissiveIntensity: 1.5,
      roughness: 0.25
    });
    const underglow = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.012, 0.5), this.kbUnderglowMat);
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
          roughness: 0.58,
          metalness: 0.08
        });

        const cap = new THREE.Mesh(new THREE.BoxGeometry(kw, 0.044, kd), mat);
        const restY = 0.096;
        cap.position.set(cx, restY, row.z);
        cap.castShadow = true;
        cap.receiveShadow = true;
        cap.userData.keyIndex = this.keycaps.length;

        const colRatio = row.keys.length > 1 ? kIdx / (row.keys.length - 1) : 0.5;
        this.keycaps.push({
          mesh: cap,
          mat,
          row: rIdx,
          colRatio,
          x: cx,
          z: row.z,
          restY,
          press: 0,
          glow: 0,
          rippleHue: 0
        });
        this.keyboardGroup.add(cap);
      });
    });

    this._tagInteractable(this.keyboardGroup, 'keyboard', '机械键盘（点击或真键盘打字）');
    this.scene.add(this.keyboardGroup);
  }

  _buildNixieClock() {
    this.clockGroup = new THREE.Group();
    this.clockGroup.position.set(-0.02, 0, -0.76);
    this.clockGroup.rotation.y = 0.06;

    const walnutMat = new THREE.MeshStandardMaterial({
      color: '#462a19',
      roughness: 0.48,
      metalness: 0.1
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d4a352',
      roughness: 0.28,
      metalness: 0.85
    });

    // Vintage walnut base
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.11, 0.26), walnutMat);
    base.position.y = 0.055;
    base.castShadow = true;
    base.receiveShadow = true;
    this.clockGroup.add(base);

    // Brushed brass front trim strip
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.022, 0.015), brassMat);
    frontTrim.position.set(0, 0.055, 0.13);
    this.clockGroup.add(frontTrim);

    // 6 glass Nixie tube enclosures with brass sockets
    const glassTubeMat = new THREE.MeshStandardMaterial({
      color: '#ffe8d0',
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false
    });
    for (let i = 0; i < 6; i++) {
      const tx = -0.35 + i * 0.14;
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.028, 16), brassMat);
      socket.position.set(tx, 0.122, 0);
      this.clockGroup.add(socket);

      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.22, 18), glassTubeMat);
      tube.position.set(tx, 0.24, 0);
      this.clockGroup.add(tube);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glassTubeMat);
      tip.position.set(tx, 0.35, 0);
      this.clockGroup.add(tip);
    }

    // Crisp glowing amber Nixie digit CanvasTexture plane inside the tubes
    this.clockCanvas = document.createElement('canvas');
    this.clockCanvas.width = 512;
    this.clockCanvas.height = 160;
    this.clockCtx = this.clockCanvas.getContext('2d');
    this.clockTexture = new THREE.CanvasTexture(this.clockCanvas);
    this.clockTexture.colorSpace = THREE.SRGBColorSpace;

    const displayPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.24),
      new THREE.MeshBasicMaterial({
        map: this.clockTexture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    displayPlane.position.set(0, 0.24, 0.025);
    this.clockGroup.add(displayPlane);

    // Warm Nixie amber glow light on desk
    this.clockGlow = new THREE.PointLight('#ff8b2b', 0.72, 1.9);
    this.clockGlow.position.set(0, 0.26, 0.24);
    this.clockGroup.add(this.clockGlow);

    this._drawNixieClock();
    this._tagInteractable(this.clockGroup, 'clock', '辉光管时钟（点击切换实时/番茄）');
    this.scene.add(this.clockGroup);
  }

  _drawNixieClock() {
    const ctx = this.clockCtx;
    const w = this.clockCanvas.width;
    const h = this.clockCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark cathode honeycomb backing
    ctx.fillStyle = 'rgba(28, 12, 4, 0.42)';
    ctx.fillRect(0, 8, w, h - 16);

    const isPomo = this.clockMode === 'pomodoro';
    const text = isPomo ? this.pomodoroDisplay.formatted : formatWallClock(new Date());
    const mainColor = isPomo && this.pomodoroDisplay.phase === 'break' ? '#58ffba' : '#ff9838';
    const coreColor = isPomo && this.pomodoroDisplay.phase === 'break' ? '#d8fff0' : '#fff0cf';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 84px "JetBrains Mono", "SFMono-Regular", Consolas, monospace';

    // Outer amber bloom halo
    ctx.shadowColor = mainColor;
    ctx.shadowBlur = 24;
    ctx.fillStyle = mainColor;
    ctx.fillText(text, w / 2, h / 2 - 4);

    // Bright hot cathode filament core
    ctx.shadowBlur = 8;
    ctx.fillStyle = coreColor;
    ctx.fillText(text, w / 2, h / 2 - 4);

    // Mode tag at bottom
    ctx.shadowBlur = 6;
    ctx.font = '600 18px monospace';
    ctx.fillStyle = mainColor;
    const badge = isPomo
      ? (this.pomodoroDisplay.phase === 'focus' ? 'POMODORO · FOCUS' : 'POMODORO · BREAK')
      : 'NIXIE · REALTIME';
    ctx.fillText(badge, w / 2, h - 18);

    this.clockTexture.needsUpdate = true;
  }

  _buildOscilloscope() {
    this.scopeGroup = new THREE.Group();
    this.scopeGroup.position.set(1.38, 0, -0.44);
    this.scopeGroup.rotation.y = -0.36;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#aeb8c2',
      roughness: 0.46,
      metalness: 0.34
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#1e232c',
      roughness: 0.5,
      metalness: 0.42
    });
    const knobMat = new THREE.MeshStandardMaterial({
      color: '#2d3340',
      roughness: 0.36,
      metalness: 0.58
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#dce3eb',
      roughness: 0.2,
      metalness: 0.9
    });

    // Main vintage steel chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.74, 0.7), bodyMat);
    chassis.position.y = 0.37;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.scopeGroup.add(chassis);

    // Rubber feet
    for (const fx of [-0.48, 0.48]) {
      for (const fz of [-0.24, 0.24]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.03, 12), darkMetalMat);
        foot.position.set(fx, 0.015, fz);
        this.scopeGroup.add(foot);
      }
    }

    // Side cooling vent louvers on left & right flanks
    for (const sx of [-0.604, 0.604]) {
      for (let v = 0; v < 7; v++) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.38), darkMetalMat);
        vent.position.set(sx, 0.2 + v * 0.056, -0.02);
        this.scopeGroup.add(vent);
      }
    }

    // Front recessed faceplate
    const faceplate = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.66, 0.03), darkMetalMat);
    faceplate.position.set(0, 0.37, 0.345);
    this.scopeGroup.add(faceplate);

    // 3D Recessed CRT Bezel Hood around screen (-0.18, 0.39)
    const hoodMat = new THREE.MeshStandardMaterial({ color: '#141820', roughness: 0.6, metalness: 0.25 });
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.045, 0.065), hoodMat);
    hoodTop.position.set(-0.18, 0.64, 0.375);
    const hoodBot = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.045, 0.065), hoodMat);
    hoodBot.position.set(-0.18, 0.14, 0.375);
    const hoodLeft = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.54, 0.065), hoodMat);
    hoodLeft.position.set(-0.53, 0.39, 0.375);
    const hoodRight = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.54, 0.065), hoodMat);
    hoodRight.position.set(0.17, 0.39, 0.375);
    this.scopeGroup.add(hoodTop, hoodBot, hoodLeft, hoodRight);

    // Brushed metallic top carry handle with dark grip & mounting brackets
    const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.036, 0.052), chromeMat);
    handleTop.position.set(0, 0.84, 0);
    handleTop.castShadow = true;
    this.scopeGroup.add(handleTop);

    const handleGrip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.048, 0.064), darkMetalMat);
    handleGrip.position.set(0, 0.84, 0);
    this.scopeGroup.add(handleGrip);

    for (const sx of [-0.32, 0.32]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.052), chromeMat);
      post.position.set(sx, 0.785, 0);
      this.scopeGroup.add(post);
    }

    // Dynamic CRT screen CanvasTexture with phosphor persistence
    this.scopeCanvas = document.createElement('canvas');
    this.scopeCanvas.width = 512;
    this.scopeCanvas.height = 320;
    this.scopeCtx = this.scopeCanvas.getContext('2d');
    this.scopeCtx.fillStyle = '#04140e';
    this.scopeCtx.fillRect(0, 0, 512, 320);
    this.scopeTexture = new THREE.CanvasTexture(this.scopeCanvas);
    this.scopeTexture.colorSpace = THREE.SRGBColorSpace;

    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.46),
      new THREE.MeshBasicMaterial({ map: this.scopeTexture })
    );
    screen.position.set(-0.18, 0.39, 0.365);
    this.scopeGroup.add(screen);

    // Subtle glass sheen plane over CRT
    const crtGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.46),
      new THREE.MeshStandardMaterial({
        color: '#a8ffe0',
        transparent: true,
        opacity: 0.08,
        roughness: 0.06,
        metalness: 0.1
      })
    );
    crtGlass.position.set(-0.18, 0.39, 0.382);
    this.scopeGroup.add(crtGlass);

    this.scopeGlow = null;

    // Right stepped 3D rotary knobs with indicator pointers
    const knobPos = [
      [0.32, 0.55, 0.048],
      [0.32, 0.39, 0.048],
      [0.32, 0.24, 0.04],
      [0.47, 0.47, 0.036]
    ];
    for (const [kx, ky, kr] of knobPos) {
      const kGroup = new THREE.Group();
      kGroup.position.set(kx, ky, 0.365);
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(kr * 1.15, kr * 1.2, 0.018, 18), chromeMat);
      skirt.rotation.x = Math.PI / 2;
      kGroup.add(skirt);

      const dial = new THREE.Mesh(new THREE.CylinderGeometry(kr * 0.85, kr, 0.045, 18), knobMat);
      dial.rotation.x = Math.PI / 2;
      dial.position.z = 0.025;
      kGroup.add(dial);

      const pointer = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, kr * 0.72, 0.008),
        new THREE.MeshBasicMaterial({ color: '#eef4ff' })
      );
      pointer.position.set(0, kr * 0.28, 0.048);
      kGroup.add(pointer);
      kGroup.rotation.z = (kx + ky) * 2.2;
      this.scopeGroup.add(kGroup);
    }

    // Two detailed chrome BNC connectors with dielectric collar + center pin
    for (const bx of [0.29, 0.45]) {
      const bncOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.055, 16), chromeMat);
      bncOuter.rotation.x = Math.PI / 2;
      bncOuter.position.set(bx, 0.115, 0.375);
      this.scopeGroup.add(bncOuter);

      const bncInner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.058, 12),
        new THREE.MeshStandardMaterial({ color: '#f2f4f8', roughness: 0.4 })
      );
      bncInner.rotation.x = Math.PI / 2;
      bncInner.position.set(bx, 0.115, 0.376);
      this.scopeGroup.add(bncInner);

      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.062, 8),
        new THREE.MeshStandardMaterial({ color: '#eab852', metalness: 0.9, roughness: 0.2 })
      );
      pin.rotation.x = Math.PI / 2;
      pin.position.set(bx, 0.115, 0.378);
      this.scopeGroup.add(pin);
    }

    // Glowing Power LED + Trigger LED (triggers subtle bloom)
    const pwrLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#6effbe', emissive: '#38ff9c', emissiveIntensity: 2.2 })
    );
    pwrLed.position.set(-0.46, 0.09, 0.365);
    this.scopeGroup.add(pwrLed);

    const trigLed = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#ffd080', emissive: '#ff9a38', emissiveIntensity: 1.9 })
    );
    trigLed.position.set(0.47, 0.31, 0.365);
    this.scopeGroup.add(trigLed);

    this._tagInteractable(this.scopeGroup, 'scope', 'CRT 示波器（点击切换波形）');
    this.scene.add(this.scopeGroup);
  }

  _drawOscilloscope(t) {
    const ctx = this.scopeCtx;
    const w = this.scopeCanvas.width;
    const h = this.scopeCanvas.height;

    // Phosphor persistence decay fill instead of hard clear!
    ctx.fillStyle = 'rgba(4, 20, 14, 0.34)';
    ctx.fillRect(0, 0, w, h);

    // Subtle CRT graticule
    ctx.strokeStyle = 'rgba(60, 230, 150, 0.14)';
    ctx.lineWidth = 1;
    const cols = 8;
    const rows = 6;
    for (let i = 1; i < cols; i++) {
      const x = (i / cols) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let j = 1; j < rows; j++) {
      const y = (j / rows) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Center axis ticks
    ctx.strokeStyle = 'rgba(80, 255, 175, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();

    const wave = SCOPE_WAVEFORMS[this.waveformIndex];
    ctx.save();
    ctx.strokeStyle = '#52ffb0';
    ctx.lineWidth = 3.6;
    ctx.shadowColor = '#34ff9f';
    ctx.shadowBlur = 18;
    ctx.beginPath();

    if (wave.id === 'lissajous') {
      const steps = 220;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x = w / 2 + Math.sin(3 * a + t * 1.4) * (w * 0.34);
        const y = h / 2 + Math.sin(2 * a) * (h * 0.36);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    } else {
      const steps = 190;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        let v = 0;
        if (wave.id === 'sine') {
          v = Math.sin(u * Math.PI * 6 - t * 3.8) * 0.65 + Math.sin(u * Math.PI * 12 - t * 2.2) * 0.12;
        } else if (wave.id === 'square') {
          const s = Math.sin(u * Math.PI * 5 - t * 3.4);
          v = (s >= 0 ? 0.64 : -0.64) + Math.sin(u * Math.PI * 30) * 0.04;
        } else {
          const carrier = Math.sin(u * Math.PI * 24 - t * 7.5);
          const env = 0.5 + 0.5 * Math.sin(u * Math.PI * 3 - t * 2.0);
          v = carrier * env * 0.78;
        }
        const y = h / 2 - v * (h * 0.38);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Bright white-green phosphor core
    ctx.strokeStyle = '#d4ffea';
    ctx.lineWidth = 1.4;
    ctx.shadowBlur = 4;
    ctx.stroke();
    ctx.restore();

    // Faint CRT scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1.5);
    }

    // HUD labels
    ctx.fillStyle = 'rgba(130, 255, 198, 0.9)';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`CH1 ${wave.id.toUpperCase()}`, 16, 28);
    ctx.fillStyle = 'rgba(130, 255, 198, 0.68)';
    ctx.font = '15px monospace';
    ctx.fillText('2.0V/div  500us', w - 152, 28);

    this.scopeTexture.needsUpdate = true;
  }

  _buildDevBoard() {
    // Mini STM32 / ESP32 style embedded development board resting on desk
    this.devBoardGroup = new THREE.Group();
    this.devBoardGroup.position.set(0.88, 0.015, 0.02);
    this.devBoardGroup.rotation.y = 0.14;

    const pcbMat = new THREE.MeshStandardMaterial({
      color: '#0e4c6b',
      roughness: 0.38,
      metalness: 0.25
    });
    const chipMat = new THREE.MeshStandardMaterial({ color: '#171a21', roughness: 0.45, metalness: 0.2 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#e6b852', roughness: 0.25, metalness: 0.88 });
    const usbMat = new THREE.MeshStandardMaterial({ color: '#cbd3dc', roughness: 0.22, metalness: 0.9 });

    // PCB substrate
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.016, 0.25), pcbMat);
    pcb.castShadow = true;
    pcb.receiveShadow = true;
    this.devBoardGroup.add(pcb);

    // 4 brass corner standoffs
    for (const sx of [-0.18, 0.18]) {
      for (const sz of [-0.1, 0.1]) {
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 8), goldMat);
        stand.position.set(sx, -0.008, sz);
        this.devBoardGroup.add(stand);
      }
    }

    // Center QFP MCU chip
    const mcu = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.11), chipMat);
    mcu.position.set(0, 0.016, 0);
    mcu.rotation.y = Math.PI / 4;
    this.devBoardGroup.add(mcu);

    // USB-C port on left edge
    const usb = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.024, 0.072), usbMat);
    usb.position.set(-0.195, 0.018, 0);
    this.devBoardGroup.add(usb);

    // Dual-row gold pin headers along front & back edges
    for (const pz of [-0.1, 0.1]) {
      const headerBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.02), chipMat);
      headerBase.position.set(0.03, 0.016, pz);
      this.devBoardGroup.add(headerBase);
      for (let i = 0; i < 10; i++) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.036, 6), goldMat);
        pin.position.set(-0.095 + i * 0.028, 0.028, pz);
        this.devBoardGroup.add(pin);
      }
    }

    // White tactile reset button
    const btnBase = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.036), usbMat);
    btnBase.position.set(-0.11, 0.014, 0.065);
    this.devBoardGroup.add(btnBase);
    const btnCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10),
      new THREE.MeshStandardMaterial({ color: '#f2f4f8', roughness: 0.4 })
    );
    btnCap.position.set(-0.11, 0.024, 0.065);
    this.devBoardGroup.add(btnCap);

    // 3 blinking SMD status LEDs (green PWR, amber TX heartbeat, cyan breathing)
    const ledSpecs = [
      { x: 0.15, z: -0.04, color: '#42ff9e', mode: 'steady' },
      { x: 0.15, z: 0.0, color: '#ff9d3b', mode: 'heartbeat' },
      { x: 0.15, z: 0.04, color: '#3ae8ff', mode: 'breathe' }
    ];
    for (const spec of ledSpecs) {
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 2.0,
        roughness: 0.2
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.014), mat);
      led.position.set(spec.x, 0.014, spec.z);
      this.devBoardGroup.add(led);
      this.devLeds.push({ mat, mode: spec.mode });
    }

    this._tagInteractable(this.devBoardGroup, 'devboard', 'STM32 开发板（点击复位闪烁）');
    this.scene.add(this.devBoardGroup);
  }

  _buildCoffeeMug() {
    this.mugGroup = new THREE.Group();
    this.mugBasePos = new THREE.Vector3(1.62, 0, 0.54);
    this.mugGroup.position.copy(this.mugBasePos);

    // Cork coaster (stays on desk while mug lifts slightly during sip)
    const coaster = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.018, 24),
      new THREE.MeshStandardMaterial({ color: '#8f6542', roughness: 0.92 })
    );
    coaster.position.set(this.mugBasePos.x, 0.009, this.mugBasePos.z);
    coaster.receiveShadow = true;
    this.scene.add(coaster);

    // Ceramic mug body
    const ceramicMat = new THREE.MeshStandardMaterial({
      color: '#efe7da',
      roughness: 0.26,
      metalness: 0.06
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

    // Latte art foam surface
    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.138, 24),
      new THREE.MeshStandardMaterial({ map: createLatteArtTexture(), roughness: 0.32, metalness: 0.05 })
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.322;
    this.mugGroup.add(coffee);

    // Layered soft rising steam wisps (22 particles)
    const steamTex = createSoftParticleTexture();
    for (let i = 0; i < 15; i++) {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        color: i % 2 === 0 ? '#f8f2e8' : '#ffe8cf',
        transparent: true,
        opacity: 0.28,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      const phase = i / 15;
      sprite.position.set(
        (Math.random() - 0.5) * 0.08,
        0.36 + phase * 0.78,
        (Math.random() - 0.5) * 0.08
      );
      sprite.scale.setScalar(0.1 + phase * 0.22);
      this.mugGroup.add(sprite);
      this.steamParticles.push({
        sprite,
        phase,
        speed: 0.22 + Math.random() * 0.12,
        driftX: (Math.random() - 0.5) * 0.07,
        driftZ: (Math.random() - 0.5) * 0.07,
        swirlFreq: 1.5 + Math.random() * 1.1
      });
    }

    this._tagInteractable(this.mugGroup, 'coffee', '热拿铁（点击轻啜一口）');
    this.scene.add(this.mugGroup);
  }

  _buildVinylPlayer() {
    this.vinylGroup = new THREE.Group();
    this.vinylGroup.position.set(-1.72, 0, 0.36);
    this.vinylGroup.rotation.y = 0.16;

    // Walnut plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.1, 0.8),
      new THREE.MeshStandardMaterial({ color: '#4a2f1f', roughness: 0.48, metalness: 0.08 })
    );
    plinth.position.y = 0.05;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    this.vinylGroup.add(plinth);

    // Metallic platter
    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.34, 0.03, 32),
      new THREE.MeshStandardMaterial({ color: '#b5bcc4', roughness: 0.28, metalness: 0.78 })
    );
    platter.position.set(-0.08, 0.115, 0);
    this.vinylGroup.add(platter);

    // Spinning vinyl record
    const vinylTex = createVinylTexture();
    this.vinylDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.315, 0.315, 0.012, 36),
      new THREE.MeshStandardMaterial({ map: vinylTex, roughness: 0.22, metalness: 0.25 })
    );
    this.vinylDisc.position.set(-0.08, 0.136, 0);
    this.vinylDisc.castShadow = true;
    this.vinylGroup.add(this.vinylDisc);

    // Strobe warm indicator LED on plinth
    this.vinylStrobeMat = new THREE.MeshStandardMaterial({
      color: '#ffab52',
      emissive: '#ff8828',
      emissiveIntensity: 1.8
    });
    const strobeLed = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 10), this.vinylStrobeMat);
    strobeLed.position.set(-0.4, 0.105, 0.3);
    this.vinylGroup.add(strobeLed);

    // Tonearm pivot (yaw) + inner lift pivot (pitch) for realistic swing & drop
    this.tonearmPivot = new THREE.Group();
    this.tonearmPivot.position.set(0.34, 0.145, -0.24);
    const armMat = new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.2, metalness: 0.88 });
    const basePivot = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.06, 16), armMat);
    this.tonearmPivot.add(basePivot);

    this.tonearmArm = new THREE.Group();
    this.tonearmArm.position.set(0, 0.03, 0);

    const counterweight = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.055, 14), armMat);
    counterweight.rotation.x = Math.PI / 2;
    counterweight.position.set(0, 0, -0.07);
    this.tonearmArm.add(counterweight);

    const armTube = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.52, 10), armMat);
    armTube.rotation.x = Math.PI / 2;
    armTube.position.set(0, 0, 0.2);
    this.tonearmArm.add(armTube);

    const headshell = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.026, 0.08),
      new THREE.MeshStandardMaterial({ color: '#1f232c', roughness: 0.45 })
    );
    headshell.position.set(0, -0.008, 0.45);
    this.tonearmArm.add(headshell);

    this.tonearmPivot.add(this.tonearmArm);
    this.tonearmPivot.rotation.y = -0.34;
    this.vinylGroup.add(this.tonearmPivot);

    this._tagInteractable(this.vinylGroup, 'vinyl', '黑胶唱机（点击启停唱片）');
    this.scene.add(this.vinylGroup);
  }

  _buildPlantAndProps() {
    // Potted desk plant (shifted left so Nixie clock sits cleanly in center-back)
    const plantGroup = new THREE.Group();
    plantGroup.position.set(-0.96, 0, -0.74);

    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.135, 0.26, 20),
      new THREE.MeshStandardMaterial({ color: '#b56345', roughness: 0.82 })
    );
    pot.position.y = 0.13;
    pot.castShadow = true;
    pot.receiveShadow = true;
    plantGroup.add(pot);

    const soil = new THREE.Mesh(
      new THREE.CircleGeometry(0.16, 16),
      new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.95 })
    );
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.255;
    plantGroup.add(soil);

    const leafMat = new THREE.MeshStandardMaterial({
      color: '#3c7a52',
      roughness: 0.62,
      side: THREE.DoubleSide
    });
    for (let i = 0; i < 9; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.25, 0);
      const angle = (i / 9) * Math.PI * 2 + (i % 2) * 0.2;
      const height = 0.24 + (i % 3) * 0.1;

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.01, height, 6), leafMat);
      stem.position.y = height / 2;
      pivot.add(stem);

      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), leafMat);
      leaf.scale.set(0.85, 0.18, 1.35);
      leaf.position.set(0, height, 0.075);
      leaf.rotation.x = 0.42;
      leaf.castShadow = true;
      pivot.add(leaf);

      pivot.rotation.y = angle;
      pivot.rotation.x = 0.25 + (i % 3) * 0.14;
      plantGroup.add(pivot);
      this.plantLeaves.push({ pivot, baseX: pivot.rotation.x, offset: i * 0.7 });
    }
    this.scene.add(plantGroup);

    // Notebook & brass pen beside keyboard (with generous clearance from STM32 board)
    const notebook = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.032, 0.58),
      new THREE.MeshStandardMaterial({ color: '#d8ceb8', roughness: 0.85 })
    );
    notebook.position.set(0.95, 0.022, 0.56);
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
    pen.position.set(0.98, 0.048, 0.56);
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
        opacity: 0.56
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

  _redrawSkyBackdrop(twinkleT = 0) {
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

    // Stars with gentle twinkle
    if (preset.starsOpacity > 0.01) {
      for (const s of this.stars) {
        const tw = 0.65 + 0.35 * Math.sin(twinkleT * 1.7 + s.phase);
        ctx.fillStyle = `rgba(240, 246, 255, ${preset.starsOpacity * tw})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sun or crescent moon
    const cx = preset.celestial === 'moon' ? 465 : (this.timeId === 'noon' ? 375 : 195);
    const cy = this.timeId === 'dusk' ? 202 : (this.timeId === 'noon' ? 86 : 118);
    const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 96);
    glow.addColorStop(0, preset.celestialColor);
    glow.addColorStop(0.35, `${preset.celestialColor}66`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 96, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = preset.celestialColor;
    ctx.beginPath();
    ctx.arc(cx, cy, preset.celestial === 'moon' ? 23 : 28, 0, Math.PI * 2);
    ctx.fill();
    if (preset.celestial === 'moon') {
      ctx.fillStyle = preset.skyTop;
      ctx.beginPath();
      ctx.arc(cx + 9, cy - 6, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm atmospheric city horizon glow at dusk/midnight
    if (preset.cityLights > 0.2) {
      const hGlow = ctx.createLinearGradient(0, h - 200, 0, h);
      hGlow.addColorStop(0, 'rgba(255, 168, 92, 0)');
      hGlow.addColorStop(0.65, `rgba(255, 146, 76, ${preset.cityLights * 0.14})`);
      hGlow.addColorStop(1, `rgba(255, 178, 108, ${preset.cityLights * 0.28})`);
      ctx.fillStyle = hGlow;
      ctx.fillRect(0, h - 200, w, 200);
    }

    // Far hazy skyscraper layer
    const farColor = this.timeId === 'midnight'
      ? '#101a32'
      : (this.timeId === 'dusk' ? '#362344' : '#58718f');
    for (const b of this.farBuildings) {
      ctx.fillStyle = farColor;
      ctx.fillRect(b.x, h - b.h, b.w, b.h);
      if (b.beacon && preset.cityLights > 0.3) {
        const blink = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(twinkleT * 2.2 + b.x)), 2);
        ctx.fillStyle = `rgba(255, 72, 72, ${blink * 0.9})`;
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2, h - b.h - 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (preset.cityLights > 0.15) {
        for (let wy = h - b.h + 18; wy < h - 30; wy += 20) {
          for (let wx = b.x + 10; wx < b.x + b.w - 10; wx += 14) {
            const hash = (wx * 11 + wy * 5) % 13;
            if (hash < 3) {
              ctx.fillStyle = `rgba(255, 200, 130, ${preset.cityLights * 0.35})`;
              ctx.fillRect(wx, wy, 5, 6);
            }
          }
        }
      }
    }

    // Near crisp city skyline + twinkling warm windows
    const bldgColor = this.timeId === 'midnight'
      ? '#090e1c'
      : (this.timeId === 'dusk' ? '#1e152b' : '#2e3c52');
    for (const b of this.nearBuildings) {
      ctx.fillStyle = bldgColor;
      ctx.fillRect(b.x, h - b.h, b.w, b.h);
      if (preset.cityLights > 0.05) {
        for (let wy = h - b.h + 14; wy < h - 16; wy += 16) {
          for (let wx = b.x + 9; wx < b.x + b.w - 10; wx += 13) {
            const hash = (wx * 13 + wy * 7) % 11;
            if (hash < 5) {
              const shimmer = hash === 2 ? (0.55 + 0.45 * Math.sin(twinkleT * 1.4 + wx)) : 1;
              const alpha = preset.cityLights * (hash % 2 === 0 ? 0.92 : 0.56) * shimmer;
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

  _updateWindowRainGlass(dt) {
    if (this.weatherId !== 'rain') {
      this.rainGlassMesh.visible = false;
      return;
    }
    this.rainGlassMesh.visible = true;
    const ctx = this.rainGlassCtx;
    const w = this.rainGlassCanvas.width;
    const h = this.rainGlassCanvas.height;

    ctx.clearRect(0, 0, w, h);

    for (const d of this.glassDrops) {
      d.y += d.speed * dt;
      d.x += Math.sin(this.elapsed * 2.4 + d.wobble) * 5 * dt;
      if (d.y - d.trailLen > h) {
        d.y = -Math.random() * 40;
        d.x = 12 + Math.random() * (w - 24);
      }

      // Thin reflective water streak
      const grad = ctx.createLinearGradient(d.x, d.y - d.trailLen, d.x, d.y);
      grad.addColorStop(0, 'rgba(180, 218, 255, 0)');
      grad.addColorStop(0.7, 'rgba(195, 226, 255, 0.22)');
      grad.addColorStop(1, 'rgba(230, 245, 255, 0.58)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1.2, d.radius * 0.65);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - d.trailLen);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();

      // Glistening raindrop bead at tip
      ctx.fillStyle = 'rgba(235, 246, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    this.rainGlassTexture.needsUpdate = true;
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

    this._onPointerDown = (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    this._onPointerUp = (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 7) return;
      const hit = this._raycast(e);
      if (!hit) return;
      const tag = hit.object.userData.interactTag;
      if (tag === 'keyboard') {
        const keyIdx = hit.object.userData.keyIndex;
        this.triggerKeyPress(typeof keyIdx === 'number' ? keyIdx : null);
      } else if (tag === 'coffee') {
        this.triggerCoffeeSip();
      } else if (tag === 'devboard') {
        this.triggerDevBoardReset();
      }
      if (this.callbacks.onInteract) {
        this.callbacks.onInteract(tag);
      }
    };

    this._onPointerMove = (e) => {
      const hit = this._raycast(e);
      const tag = hit ? hit.object.userData.interactTag : null;
      const label = hit ? hit.object.userData.interactLabel : null;
      if (tag !== this.hoveredTag) {
        this.hoveredTag = tag;
        dom.style.cursor = tag ? 'pointer' : 'grab';
        if (this.callbacks.onHover) {
          this.callbacks.onHover(tag, label);
        }
      }
    };

    this._onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('resize', this._onResize);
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
    const idx = typeof index === 'number'
      ? Math.abs(index) % this.keycaps.length
      : Math.floor(Math.random() * this.keycaps.length);
    const cap = this.keycaps[idx];
    cap.press = 1.0;
    cap.glow = 1.0;
    // Launch a radial RGB/warm backlight ripple from this keycap
    this.keyRipples.push({
      x: cap.x,
      z: cap.z,
      age: 0,
      maxAge: 0.55,
      color: this.ledStripId === 'cyber' ? '#34e8d8' : (this.ledStripId === 'lavender' ? '#b57cff' : '#ffaa52')
    });
    if (this.keyRipples.length > 8) this.keyRipples.shift();
  }

  triggerKeyByCode(code) {
    if (!this.keycaps.length) return;
    const { row, colRatio } = mapKeyCodeToGrid(code);
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < this.keycaps.length; i++) {
      const k = this.keycaps[i];
      if (k.row !== row) continue;
      const d = Math.abs(k.colRatio - colRatio);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    this.triggerKeyPress(bestIdx);
  }

  triggerCoffeeSip() {
    this.coffeeSipAnim = 1.0;
  }

  triggerDevBoardReset() {
    this.devResetFlash = 1.0;
  }

  setClockMode(mode) {
    this.clockMode = mode === 'pomodoro' ? 'pomodoro' : 'clock';
    this._drawNixieClock();
    return this.clockMode;
  }

  toggleClockMode() {
    return this.setClockMode(this.clockMode === 'clock' ? 'pomodoro' : 'clock');
  }

  updatePomodoroDisplay(pomoState) {
    this.pomodoroDisplay = {
      formatted: pomoState.formatted,
      phase: pomoState.phase,
      status: pomoState.status
    };
    if (this.clockMode === 'pomodoro') {
      this._drawNixieClock();
    }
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

    // Adjust pegboard gallery warm light smoothly by time of day
    const pegInt = preset.id === 'midnight' ? 3.5 : (preset.id === 'dusk' ? 2.8 : 1.5);
    this.pegboardLight.intensity = pegInt;
    this.pegBarMat.emissiveIntensity = preset.id === 'noon' ? 0.9 : 1.9;

    this._redrawSkyBackdrop(this.elapsed);
  }

  setWeather(weatherId) {
    const preset = getWeatherPreset(weatherId);
    this.weatherId = preset.id;
    this.rainLines.visible = preset.id === 'rain';
    this.snowPoints.visible = preset.id === 'snow';
    this.rainGlassMesh.visible = preset.id === 'rain';
    this.glassMat.opacity = preset.glassOpacity;
  }

  setLamp(isOn, tempId = this.lampTempId) {
    this.lampOn = Boolean(isOn);
    const temp = getLampTemp(tempId);
    this.lampTempId = temp.id;

    this.lampSpot.color.set(temp.color);
    this.lampSpot.intensity = this.lampOn ? 9.2 : 0;

    this.bulbMat.emissive.set(temp.emissive);
    this.bulbMat.emissiveIntensity = this.lampOn ? 2.6 : 0.05;
    this.filamentMat.color.set(this.lampOn ? '#fff8e7' : '#3a3430');

    this.volumetricCone.visible = this.lampOn;
    this.volumetricConeMat.color.set(temp.color);
  }

  setLedStrip(presetId) {
    const p = getLedStripPreset(presetId);
    this.ledStripId = p.id;
    const isOff = p.id === 'off';

    this.ledStripMat.color.set(p.color);
    this.ledStripMat.emissive.set(p.emissive);
    this.ledStripMat.emissiveIntensity = isOff ? 0 : 2.3;

    this.kbUnderglowMat.color.set(isOff ? '#282d38' : p.color);
    this.kbUnderglowMat.emissive.set(isOff ? '#000000' : p.emissive);
    this.kbUnderglowMat.emissiveIntensity = isOff ? 0 : 1.45;

    for (const pl of this.ledWallLights) {
      pl.color.set(p.color);
      pl.intensity = p.wallIntensity;
    }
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
    if (Boolean(spinning) !== this.vinylSpinning) {
      this.tonearmLift = 1.0;
    }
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
    this.composer.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  _animate() {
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

    // Update oscilloscope waveform texture (~20fps)
    if (this.elapsed - this.lastScopeDraw >= 0.05) {
      this.lastScopeDraw = this.elapsed;
      this._drawOscilloscope(this.elapsed);
    }

    // Update Nixie real-time clock (~4fps)
    if (this.elapsed - this.lastClockDraw >= 0.25) {
      this.lastClockDraw = this.elapsed;
      if (this.clockMode === 'clock') {
        this._drawNixieClock();
      }
    }

    // Twinkle distant city lights & stars (~2.5fps)
    if (this.elapsed - this.lastSkyTwinkle >= 0.4) {
      this.lastSkyTwinkle = this.elapsed;
      this._redrawSkyBackdrop(this.elapsed);
    }

    // Update window glass raindrop trails (~25fps)
    if (this.elapsed - this.lastRainGlassDraw >= 0.04) {
      const rdt = this.elapsed - this.lastRainGlassDraw;
      this.lastRainGlassDraw = this.elapsed;
      this._updateWindowRainGlass(Math.min(rdt, 0.1));
    }

    // Advance keyboard backlight ripples
    for (let i = this.keyRipples.length - 1; i >= 0; i--) {
      this.keyRipples[i].age += dt;
      if (this.keyRipples[i].age >= this.keyRipples[i].maxAge) {
        this.keyRipples.splice(i, 1);
      }
    }

    // Update mechanical keycaps spring & radial ripple backlight
    const rippleSpeed = 2.6;
    for (const cap of this.keycaps) {
      if (cap.press > 0.001) {
        cap.press = Math.max(0, cap.press - dt * 7.8);
        cap.mesh.position.y = cap.restY - cap.press * 0.024;
      }
      if (cap.glow > 0.001) {
        cap.glow = Math.max(0, cap.glow - dt * 3.4);
      }

      let rippleBoost = 0;
      let rippleColor = '#ffaa52';
      for (const rip of this.keyRipples) {
        const dist = Math.hypot(cap.x - rip.x, cap.z - rip.z);
        const radius = rip.age * rippleSpeed;
        const ringDelta = Math.abs(dist - radius);
        if (ringDelta < 0.24) {
          const fade = 1 - rip.age / rip.maxAge;
          const strength = (1 - ringDelta / 0.24) * fade;
          if (strength > rippleBoost) {
            rippleBoost = strength;
            rippleColor = rip.color;
          }
        }
      }

      const totalGlow = Math.max(cap.glow, rippleBoost * 0.92);
      if (totalGlow > 0.01) {
        cap.mat.emissive.set(rippleColor);
        cap.mat.emissiveIntensity = totalGlow * 1.65;
      } else if (cap.mat.emissiveIntensity > 0) {
        cap.mat.emissiveIntensity = 0;
      }
    }

    // Update vinyl disc & 2-axis tonearm swing + vertical lift
    if (this.vinylSpinning) {
      this.vinylDisc.rotation.y -= dt * 1.35;
    }
    this.vinylStrobeMat.emissiveIntensity = this.vinylSpinning
      ? 1.5 + 0.45 * Math.sin(this.elapsed * 6)
      : 0.2;

    const desiredArmYaw = this.vinylSpinning ? -0.34 : -0.72;
    const yawDiff = desiredArmYaw - this.tonearmPivot.rotation.y;
    this.tonearmPivot.rotation.y += yawDiff * Math.min(1, dt * 5.2);
    // Lift arm slightly while swinging between rest & groove
    const isMoving = Math.abs(yawDiff) > 0.03;
    const targetPitch = isMoving ? -0.14 : (this.vinylSpinning ? 0.0 : -0.05);
    this.tonearmArm.rotation.x += (targetPitch - this.tonearmArm.rotation.x) * Math.min(1, dt * 8);

    // Update STM32 dev board blinking status LEDs
    if (this.devResetFlash > 0) {
      this.devResetFlash = Math.max(0, this.devResetFlash - dt * 1.6);
    }
    for (const led of this.devLeds) {
      if (this.devResetFlash > 0.05) {
        led.mat.emissiveIntensity = Math.sin(this.elapsed * 32) > 0 ? 3.2 : 0.2;
      } else if (led.mode === 'steady') {
        led.mat.emissiveIntensity = 1.85;
      } else if (led.mode === 'heartbeat') {
        const cyc = (this.elapsed * 1.4) % 1;
        const pulse = (cyc < 0.1 || (cyc > 0.2 && cyc < 0.3)) ? 2.8 : 0.2;
        led.mat.emissiveIntensity = pulse;
      } else {
        led.mat.emissiveIntensity = 0.6 + 1.4 * (0.5 + 0.5 * Math.sin(this.elapsed * 2.2));
      }
    }

    // Update coffee mug "sip" animation & layered rising steam
    let steamBoost = 1.0;
    if (this.coffeeSipAnim > 0) {
      this.coffeeSipAnim = Math.max(0, this.coffeeSipAnim - dt * 1.15);
      const arc = Math.sin(this.coffeeSipAnim * Math.PI);
      this.mugGroup.position.y = this.mugBasePos.y + arc * 0.24;
      this.mugGroup.rotation.z = arc * 0.26;
      steamBoost = 1.0 + arc * 0.9;
    } else {
      this.mugGroup.position.y = this.mugBasePos.y;
      this.mugGroup.rotation.z = 0;
    }

    for (const p of this.steamParticles) {
      p.phase = (p.phase + dt * p.speed * steamBoost) % 1;
      const y = 0.35 + p.phase * 0.78;
      const sway = Math.sin(this.elapsed * p.swirlFreq + p.phase * 6.5) * 0.042;
      p.sprite.position.set(p.driftX + sway, y, p.driftZ + Math.cos(this.elapsed * 1.2 + p.phase * 5) * 0.025);
      const fade = Math.sin(p.phase * Math.PI);
      p.sprite.material.opacity = fade * (0.135 * Math.min(1.8, steamBoost));
      p.sprite.scale.setScalar(0.08 + p.phase * 0.18);
    }

    // Gentle plant leaf sway
    for (const l of this.plantLeaves) {
      l.pivot.rotation.x = l.baseX + Math.sin(this.elapsed * 1.1 + l.offset) * 0.025;
    }

    // Update outdoor rain / snow particles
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

    this.composer.render();
    if (this.isSoftwareGL) {
      this.rafId = window.setTimeout(() => { this.rafId = window.requestAnimationFrame(() => this._animate()); }, 200);
    } else {
      this.rafId = window.requestAnimationFrame(() => this._animate());
    }
  }

  dispose() {
    if (this.rafId) window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointerup', this._onPointerUp);
    dom.removeEventListener('pointermove', this._onPointerMove);
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
