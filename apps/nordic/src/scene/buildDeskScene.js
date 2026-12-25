import * as THREE from 'three';
import {
  createRoundedBox,
  createRoundedSlab,
  createLatheFromProfile,
  createLeafGeometry
} from './geometry.js';
import {
  createWoodTextures,
  createLinenTextures,
  createCeramicTextures,
  createPlasterTextures,
  createSoftParticleTexture,
  createRadioDialTexture,
  createClockDisplay,
  createSkyBackdrop
} from './textures.js';
import { getAtmosphere } from '../core/atmospheres.js';

function buildProceduralEnvMap() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, '#c8dce6');
  g.addColorStop(0.45, '#ffe8cb');
  g.addColorStop(0.55, '#d6b48c');
  g.addColorStop(1.0, '#5c412c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  // Bright warm window highlight
  const wg = ctx.createRadialGradient(128, 52, 4, 128, 52, 58);
  wg.addColorStop(0, 'rgba(255, 246, 230, 0.95)');
  wg.addColorStop(1, 'rgba(255, 224, 180, 0)');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 0, 256, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createForestRidgeMesh(width, baseHeight, amplitude, seed, colorHex, pineDensity = 0) {
  const shape = new THREE.Shape();
  const steps = 96;
  shape.moveTo(-width / 2, -2.5);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = -width / 2 + t * width;
    let y =
      baseHeight +
      Math.sin(t * Math.PI * 2.2 + seed) * amplitude * 0.6 +
      Math.sin(t * Math.PI * 5.3 + seed * 2.1) * amplitude * 0.25 +
      Math.cos(t * Math.PI * 9.7 + seed * 0.7) * amplitude * 0.1;

    if (pineDensity > 0) {
      const pine = Math.abs(Math.sin(t * Math.PI * pineDensity + seed * 3.1));
      y += Math.pow(pine, 3) * 0.26;
    }
    shape.lineTo(x, y);
  }
  shape.lineTo(width / 2, -2.5);
  shape.closePath();

  const geom = new THREE.ShapeGeometry(shape);
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.96,
    fog: false
  });
  return new THREE.Mesh(geom, mat);
}

export function buildDeskScene(renderer) {
  const scene = new THREE.Scene();
  const initAtmo = getAtmosphere('sunset');
  scene.background = new THREE.Color(initAtmo.skyHorizon);
  scene.fog = new THREE.FogExp2(initAtmo.fogColor, initAtmo.fogDensity);
  scene.environment = buildProceduralEnvMap();
  scene.environmentIntensity = 0.72;

  const oakTex = createWoodTextures('oak');
  const walnutTex = createWoodTextures('walnut');
  const linenTex = createLinenTextures('#d8cfc0');
  const grilleLinenTex = createLinenTextures('#c5b7a3');
  const creamCeramicTex = createCeramicTextures('#f2eae0', '#8f7a64');
  const sageCeramicTex = createCeramicTextures('#c7d1c5', '#6c7a6b');
  const terraCeramicTex = createCeramicTextures('#dec4b2', '#8a6855');
  const plasterTex = createPlasterTextures();
  const particleTex = createSoftParticleTexture();

  const oakMat = new THREE.MeshStandardMaterial({
    map: oakTex.map,
    bumpMap: oakTex.bumpMap,
    bumpScale: 0.008,
    roughnessMap: oakTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.02
  });

  const walnutMat = new THREE.MeshStandardMaterial({
    map: walnutTex.map,
    bumpMap: walnutTex.bumpMap,
    bumpScale: 0.009,
    roughnessMap: walnutTex.roughnessMap,
    roughness: 0.48,
    metalness: 0.03
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d4af6a',
    roughness: 0.28,
    metalness: 0.86
  });

  const linenMat = new THREE.MeshStandardMaterial({
    map: linenTex.map,
    bumpMap: linenTex.bumpMap,
    bumpScale: 0.012,
    roughness: 0.88,
    metalness: 0.0
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    map: grilleLinenTex.map,
    bumpMap: grilleLinenTex.bumpMap,
    bumpScale: 0.014,
    roughness: 0.9,
    metalness: 0.0
  });

  const creamCeramicMat = new THREE.MeshStandardMaterial({
    map: creamCeramicTex.map,
    roughnessMap: creamCeramicTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.02
  });

  const sageCeramicMat = new THREE.MeshStandardMaterial({
    map: sageCeramicTex.map,
    roughnessMap: sageCeramicTex.roughnessMap,
    roughness: 0.42,
    metalness: 0.02
  });

  const terraCeramicMat = new THREE.MeshStandardMaterial({
    map: terraCeramicTex.map,
    roughnessMap: terraCeramicTex.roughnessMap,
    roughness: 0.48,
    metalness: 0.02
  });

  const wallMat = new THREE.MeshStandardMaterial({
    map: plasterTex.map,
    bumpMap: plasterTex.bumpMap,
    bumpScale: 0.01,
    color: new THREE.Color(initAtmo.wallTint),
    roughness: 0.92,
    metalness: 0.0
  });

  const hemiLight = new THREE.HemisphereLight(
    initAtmo.hemiSkyColor,
    initAtmo.hemiGroundColor,
    initAtmo.hemiIntensity
  );
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(initAtmo.sunLightColor, initAtmo.sunLightIntensity);
  sunLight.position.set(...initAtmo.sunLightPos);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 18;
  sunLight.shadow.camera.left = -3.4;
  sunLight.shadow.camera.right = 3.4;
  sunLight.shadow.camera.top = 3.2;
  sunLight.shadow.camera.bottom = -2.2;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  sunLight.shadow.radius = 4;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(initAtmo.fillLightColor, initAtmo.fillLightIntensity);
  fillLight.position.set(2.8, 2.6, 3.8);
  scene.add(fillLight);

  const interactables = [];
  function registerInteractive(id, label, rootObj) {
    rootObj.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactiveId = id;
        child.userData.interactiveLabel = label;
      }
    });
    interactables.push({ id, label, object: rootObj });
  }

  // 0. WARM FLOOR BELOW DESK
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), oakMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, -1.18, 0.5);
  scene.add(floorMesh);

  // 1. NORDIC ROOM WALLS & RECESSED WOODEN WINDOW
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  const wallZ = -0.92;
  const winW = 2.72;
  const winH = 1.92;
  const winBottom = 0.16;
  const winTop = winBottom + winH;

  const wallLeft = new THREE.Mesh(createRoundedBox(2.8, 4.6, 0.22, 0.02, 0.01), wallMat);
  wallLeft.position.set(-winW / 2 - 1.4, 1.1, wallZ);
  wallLeft.receiveShadow = true;
  roomGroup.add(wallLeft);

  const wallRight = new THREE.Mesh(createRoundedBox(2.8, 4.6, 0.22, 0.02, 0.01), wallMat);
  wallRight.position.set(winW / 2 + 1.4, 1.1, wallZ);
  wallRight.receiveShadow = true;
  roomGroup.add(wallRight);

  const wallBottom = new THREE.Mesh(createRoundedBox(winW + 4.8, 3.6, 0.22, 0.02, 0.01), wallMat);
  wallBottom.position.set(0, winBottom - 1.8, wallZ);
  wallBottom.receiveShadow = true;
  roomGroup.add(wallBottom);

  const wallTop = new THREE.Mesh(createRoundedBox(winW + 0.1, 1.4, 0.22, 0.02, 0.01), wallMat);
  wallTop.position.set(0, winTop + 0.7, wallZ);
  wallTop.receiveShadow = true;
  roomGroup.add(wallTop);

  const sideWallL = new THREE.Mesh(createRoundedBox(0.18, 4.6, 4.6, 0.02, 0.01), wallMat);
  sideWallL.position.set(-3.1, 1.1, 1.2);
  sideWallL.receiveShadow = true;
  roomGroup.add(sideWallL);

  const sideWallR = new THREE.Mesh(createRoundedBox(0.18, 4.6, 4.6, 0.02, 0.01), wallMat);
  sideWallR.position.set(3.1, 1.1, 1.2);
  sideWallR.receiveShadow = true;
  roomGroup.add(sideWallR);

  const frameDepth = 0.26;
  const frameThick = 0.075;
  const sill = new THREE.Mesh(createRoundedSlab(winW + 0.28, 0.055, 0.34, 0.035, 0.012), oakMat);
  sill.position.set(0, winBottom, wallZ + 0.04);
  sill.castShadow = true;
  sill.receiveShadow = true;
  roomGroup.add(sill);

  const topFrame = new THREE.Mesh(createRoundedBox(winW + 0.18, frameThick, frameDepth, 0.022, 0.01), oakMat);
  topFrame.position.set(0, winTop, wallZ);
  topFrame.castShadow = true;
  roomGroup.add(topFrame);

  for (const sx of [-1, 1]) {
    const sideFrame = new THREE.Mesh(createRoundedBox(frameThick, winH + 0.08, frameDepth, 0.022, 0.01), oakMat);
    sideFrame.position.set(sx * (winW / 2 + 0.02), winBottom + winH / 2, wallZ);
    sideFrame.castShadow = true;
    roomGroup.add(sideFrame);
  }

  for (const mx of [-0.46, 0.46]) {
    const mullion = new THREE.Mesh(createRoundedBox(0.036, winH - 0.04, 0.06, 0.012, 0.006), oakMat);
    mullion.position.set(mx, winBottom + winH / 2, wallZ - 0.02);
    mullion.castShadow = true;
    roomGroup.add(mullion);
  }

  const slatGroup = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const slat = new THREE.Mesh(createRoundedSlab(winW - 0.06, 0.012, 0.065, 0.008, 0.004), oakMat);
    slat.position.set(0, winTop - 0.09 - i * 0.068, wallZ + 0.03);
    slat.rotation.x = 0.28;
    slat.castShadow = true;
    slatGroup.add(slat);
  }
  roomGroup.add(slatGroup);

  const glassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.08,
    metalness: 0.0,
    transparent: true,
    opacity: 0.08,
    metalness: 0.08
  });
  const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), glassMat);
  windowGlass.position.set(0, winBottom + winH / 2, wallZ - 0.04);
  roomGroup.add(windowGlass);

  // 2. OUTSIDE WINDOW: LAYERED FOREST & MOUNTAIN VISTA
  const vistaGroup = new THREE.Group();
  scene.add(vistaGroup);

  const skyBackdrop = createSkyBackdrop();
  skyBackdrop.update(initAtmo.skyTop, initAtmo.skyMid, initAtmo.skyHorizon);
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(16.5, 9.2),
    new THREE.MeshBasicMaterial({ map: skyBackdrop.texture, fog: false })
  );
  skyPlane.position.set(0, 1.55, -8.8);
  vistaGroup.add(skyPlane);

  const sunDiscMat = new THREE.SpriteMaterial({
    map: particleTex,
    color: new THREE.Color(initAtmo.sunColor),
    transparent: true,
    opacity: initAtmo.sunVisible,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const sunHalo = new THREE.Sprite(sunDiscMat);
  sunHalo.scale.set(3.2, 3.2, 1);
  sunHalo.position.set(...initAtmo.sunPosition);
  vistaGroup.add(sunHalo);

  const sunCoreMat = new THREE.SpriteMaterial({
    map: particleTex,
    color: '#fff9eb',
    transparent: true,
    opacity: initAtmo.sunVisible * 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const sunCore = new THREE.Sprite(sunCoreMat);
  sunCore.scale.set(1.15, 1.15, 1);
  sunCore.position.set(initAtmo.sunPosition[0], initAtmo.sunPosition[1], initAtmo.sunPosition[2] + 0.05);
  vistaGroup.add(sunCore);

  // Dummy refs kept for compatibility (vista mountains are now high-res misty painted on skyBackdrop)
  const mountainFar = { material: { color: new THREE.Color(initAtmo.mountainFar) } };
  const mountainMid = { material: { color: new THREE.Color(initAtmo.mountainMid) } };
  const mountainNear = { material: { color: new THREE.Color(initAtmo.mountainNear) } };

  const beamMat = new THREE.MeshBasicMaterial({
    map: particleTex,
    color: new THREE.Color(initAtmo.sunLightColor),
    transparent: true,
    opacity: initAtmo.windowBeamOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const windowBeam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), beamMat);
  windowBeam.position.set(0.15, 0.85, -0.22);
  windowBeam.rotation.set(-0.62, 0.25, -0.15);
  scene.add(windowBeam);

  // 3. SOLID ROUNDED WHITE-OAK DESK & WOVEN LINEN MAT
  const deskTop = new THREE.Mesh(createRoundedSlab(3.6, 0.095, 1.72, 0.09, 0.022), oakMat);
  deskTop.position.set(0, -0.048, 0.0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  scene.add(deskTop);

  const legGeom = createLatheFromProfile([[0.026, -1.1], [0.032, -0.5], [0.042, 0.0]], 24);
  for (const [lx, lz] of [[-1.52, -0.64], [1.52, -0.64], [-1.52, 0.64], [1.52, 0.64]]) {
    const leg = new THREE.Mesh(legGeom, oakMat);
    leg.position.set(lx, -0.09, lz);
    leg.castShadow = true;
    scene.add(leg);
  }

  const deskMat = new THREE.Mesh(createRoundedSlab(1.42, 0.012, 0.72, 0.055, 0.005), linenMat);
  deskMat.position.set(-0.02, 0.006, 0.16);
  deskMat.receiveShadow = true;
  scene.add(deskMat);

  // 4. GOOSENECK WARM DESK LAMP
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-1.14, 0, -0.34);
  scene.add(lampGroup);

  const lampBase = new THREE.Mesh(
    createLatheFromProfile([
      [0.001, 0], [0.145, 0], [0.15, 0.018], [0.132, 0.045],
      [0.075, 0.068], [0.024, 0.078], [0.024, 0.092]
    ], 36),
    sageCeramicMat
  );
  lampBase.castShadow = true;
  lampBase.receiveShadow = true;
  lampGroup.add(lampBase);

  const lampBrassCollar = new THREE.Mesh(
    createLatheFromProfile([[0.028, 0.075], [0.032, 0.095], [0.018, 0.11]], 28),
    brassMat
  );
  lampGroup.add(lampBrassCollar);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.095, 0),
    new THREE.Vector3(-0.06, 0.42, -0.04),
    new THREE.Vector3(0.05, 0.74, 0.04),
    new THREE.Vector3(0.24, 0.77, 0.14),
    new THREE.Vector3(0.32, 0.68, 0.19)
  ]);
  const lampNeck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 44, 0.013, 14, false), brassMat);
  lampNeck.castShadow = true;
  lampGroup.add(lampNeck);

  const shadeHolder = new THREE.Group();
  shadeHolder.position.set(0.32, 0.68, 0.19);
  shadeHolder.rotation.set(0.28, 0.2, -0.35);
  lampGroup.add(shadeHolder);

  const lampShadeMat = sageCeramicMat.clone();
  lampShadeMat.side = THREE.DoubleSide;
  const lampShade = new THREE.Mesh(
    createLatheFromProfile([
      [0.020, 0.038], [0.048, 0.026], [0.095, -0.008], [0.138, -0.062],
      [0.166, -0.115], [0.172, -0.138]
    ], 48),
    lampShadeMat
  );
  lampShade.castShadow = true;
  shadeHolder.add(lampShade);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff3db',
    emissive: new THREE.Color('#ffbe73'),
    emissiveIntensity: 2.2,
    roughness: 0.2
  });
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 24, 24), bulbMat);
  lampBulb.position.set(0, -0.065, 0);
  shadeHolder.add(lampBulb);

  const lampLight = new THREE.PointLight(initAtmo.lampColor, initAtmo.lampIntensity, 4.2, 1.6);
  lampLight.position.set(0, -0.16, 0);
  lampLight.castShadow = false;
  shadeHolder.add(lampLight);

  const lampConeMat = new THREE.MeshBasicMaterial({
    color: '#ffca85',
    transparent: true,
    opacity: 0.09,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const lampCone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.72, 32, 1, true), lampConeMat);
  lampCone.position.set(0, -0.45, 0);
  shadeHolder.add(lampCone);

  registerInteractive('lamp', '鹅颈暖光台灯', lampGroup);

  // 5. CERAMIC BOTANICAL VASE & SWAYING EUCALYPTUS
  const vaseGroup = new THREE.Group();
  vaseGroup.position.set(-1.28, 0, -0.02);
  scene.add(vaseGroup);

  const vaseMesh = new THREE.Mesh(
    createLatheFromProfile([
      [0.001, 0], [0.088, 0], [0.108, 0.06], [0.118, 0.15],
      [0.092, 0.25], [0.052, 0.33], [0.062, 0.38], [0.052, 0.382], [0.044, 0.32]
    ], 40),
    creamCeramicMat
  );
  vaseMesh.castShadow = true;
  vaseMesh.receiveShadow = true;
  vaseGroup.add(vaseMesh);

  const stemMat = new THREE.MeshStandardMaterial({ color: '#536954', roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#738f73',
    roughness: 0.62,
    metalness: 0.02,
    side: THREE.DoubleSide
  });
  const leafGeom = createLeafGeometry(0.115, 0.052);
  const foliagePivot = new THREE.Group();
  foliagePivot.position.set(0, 0.32, 0);
  vaseGroup.add(foliagePivot);

  const branchSpecs = [
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.08, 0.24, 0.03), new THREE.Vector3(-0.18, 0.48, 0.06)],
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.06, 0.28, -0.04), new THREE.Vector3(0.15, 0.56, -0.06)],
    [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.01, 0.22, 0.08), new THREE.Vector3(0.06, 0.44, 0.16)]
  ];

  branchSpecs.forEach((pts, bIdx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.006, 8, false), stemMat);
    stem.castShadow = true;
    foliagePivot.add(stem);

    for (let i = 1; i <= 7; i++) {
      const t = i / 7.5;
      const p = curve.getPoint(t);
      for (const side of [-1, 1]) {
        const leaf = new THREE.Mesh(leafGeom, leafMat);
        leaf.position.copy(p);
        leaf.rotation.set(0.4 + (i % 3) * 0.15, bIdx * 1.1 + side * 1.25, side * 0.55);
        const s = 0.72 + (1 - t * 0.35) * 0.35;
        leaf.scale.setScalar(s);
        leaf.castShadow = true;
        foliagePivot.add(leaf);
      }
    }
  });

  // 6. FROSTED GLASS AROMA HUMIDIFIER
  const humidifierGroup = new THREE.Group();
  humidifierGroup.position.set(-0.76, 0, -0.22);
  scene.add(humidifierGroup);

  const humBase = new THREE.Mesh(
    createLatheFromProfile([[0.001, 0], [0.105, 0], [0.112, 0.02], [0.114, 0.068], [0.106, 0.075]], 36),
    walnutMat
  );
  humBase.castShadow = true;
  humBase.receiveShadow = true;
  humidifierGroup.add(humBase);

  const humCoreMat = new THREE.MeshStandardMaterial({
    color: '#ffe8cc',
    emissive: new THREE.Color('#ffbe78'),
    emissiveIntensity: 1.5,
    roughness: 0.3
  });
  const humCore = new THREE.Mesh(new THREE.SphereGeometry(0.062, 24, 24), humCoreMat);
  humCore.position.set(0, 0.125, 0);
  humidifierGroup.add(humCore);

  const frostedGlassMat = new THREE.MeshStandardMaterial({
    color: '#f7f4ef',
    roughness: 0.34,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 1.15
  });
  const humDome = new THREE.Mesh(
    createLatheFromProfile([
      [0.108, 0.068], [0.112, 0.12], [0.098, 0.195],
      [0.062, 0.255], [0.024, 0.285], [0.018, 0.292]
    ], 40),
    frostedGlassMat
  );
  humDome.castShadow = true;
  humidifierGroup.add(humDome);

  const humLight = new THREE.PointLight('#ffbe78', 0.65, 1.5, 2);
  humLight.position.set(0, 0.16, 0);
  humidifierGroup.add(humLight);

  const mistSprites = [];
  for (let i = 0; i < 16; i++) {
    const spMat = new THREE.SpriteMaterial({
      map: particleTex,
      color: '#fff6eb',
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const sp = new THREE.Sprite(spMat);
    humidifierGroup.add(sp);
    mistSprites.push({
      sprite: sp,
      phase: i / 16,
      driftX: (Math.random() - 0.5) * 0.14,
      driftZ: (Math.random() - 0.5) * 0.12
    });
  }

  registerInteractive('humidifier', '磨砂香薰加湿器', humidifierGroup);

  // 7. SMALL SCENTED CERAMIC CANDLE
  const candleGroup = new THREE.Group();
  candleGroup.position.set(-0.44, 0, -0.34);
  scene.add(candleGroup);

  const candleJar = new THREE.Mesh(
    createLatheFromProfile([[0.001, 0], [0.052, 0], [0.058, 0.03], [0.056, 0.095], [0.048, 0.10], [0.046, 0.082]], 32),
    terraCeramicMat
  );
  candleJar.castShadow = true;
  candleGroup.add(candleJar);

  const candleWax = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, 0.014, 28),
    new THREE.MeshStandardMaterial({ color: '#f7efe1', roughness: 0.55 })
  );
  candleWax.position.set(0, 0.086, 0);
  candleGroup.add(candleWax);

  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffd080' });
  const candleFlame = new THREE.Mesh(
    createLatheFromProfile([[0.001, 0], [0.011, 0.012], [0.009, 0.026], [0.001, 0.042]], 16),
    flameMat
  );
  candleFlame.position.set(0, 0.095, 0);
  candleGroup.add(candleFlame);

  const candleLight = new THREE.PointLight('#ffaa52', initAtmo.candleIntensity, 1.8, 2);
  candleLight.position.set(0, 0.15, 0);
  candleGroup.add(candleLight);

  // 8. MINIMALIST ROUNDED WOODEN CLOCK
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-0.02, 0.095, -0.44);
  clockGroup.rotation.x = -0.11;
  scene.add(clockGroup);

  const clockBody = new THREE.Mesh(createRoundedBox(0.42, 0.19, 0.11, 0.036, 0.014), oakMat);
  clockBody.castShadow = true;
  clockBody.receiveShadow = true;
  clockGroup.add(clockBody);

  const clockDisplay = createClockDisplay();
  const clockFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.35, 0.145),
    new THREE.MeshStandardMaterial({
      map: clockDisplay.texture,
      emissiveMap: clockDisplay.texture,
      emissive: new THREE.Color('#ffcf96'),
      emissiveIntensity: 0.62,
      roughness: 0.25
    })
  );
  clockFace.position.set(0, 0, 0.057);
  clockGroup.add(clockFace);

  registerInteractive('clock', '柔和木质专注时钟', clockGroup);

  // 9. RETRO ROUNDED WALNUT RADIO
  const radioGroup = new THREE.Group();
  radioGroup.position.set(0.68, 0.145, -0.40);
  radioGroup.rotation.y = -0.22;
  scene.add(radioGroup);

  const radioBody = new THREE.Mesh(createRoundedBox(0.56, 0.28, 0.22, 0.048, 0.016), walnutMat);
  radioBody.castShadow = true;
  radioBody.receiveShadow = true;
  radioGroup.add(radioBody);

  for (const [fx, fz] of [[-0.21, -0.06], [0.21, -0.06], [-0.21, 0.06], [0.21, 0.06]]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.018, 16), brassMat);
    foot.position.set(fx, -0.144, fz);
    radioGroup.add(foot);
  }

  const radioGrille = new THREE.Mesh(createRoundedBox(0.24, 0.19, 0.016, 0.022, 0.005), grilleMat);
  radioGrille.position.set(-0.115, 0, 0.108);
  radioGroup.add(radioGrille);

  const radioDialTex = createRadioDialTexture();
  const radioDialMat = new THREE.MeshStandardMaterial({
    map: radioDialTex,
    emissiveMap: radioDialTex,
    emissive: new THREE.Color('#ffbe6e'),
    emissiveIntensity: 0.72,
    roughness: 0.2
  });
  const radioDial = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.065), radioDialMat);
  radioDial.position.set(0.135, 0.052, 0.112);
  radioGroup.add(radioDial);

  const radioNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.005, 0.054, 0.004),
    new THREE.MeshBasicMaterial({ color: '#ff6e4a' })
  );
  radioNeedle.position.set(0.11, 0.052, 0.115);
  radioGroup.add(radioNeedle);

  const knobGeom = createLatheFromProfile([[0.001, 0], [0.028, 0], [0.028, 0.016], [0.024, 0.024], [0.001, 0.024]], 28);
  knobGeom.rotateX(Math.PI / 2);

  const radioKnobs = [];
  for (const kx of [0.085, 0.185]) {
    const knob = new THREE.Mesh(knobGeom, brassMat);
    knob.position.set(kx, -0.052, 0.108);
    knob.castShadow = true;
    radioGroup.add(knob);
    radioKnobs.push(knob);
  }

  registerInteractive('radio', '复古圆角木质收音机', radioGroup);

  // 10. WOODEN NEWTON'S CRADLE
  const cradleGroup = new THREE.Group();
  cradleGroup.position.set(1.16, 0, 0.06);
  cradleGroup.rotation.y = -0.32;
  scene.add(cradleGroup);

  const cradleBase = new THREE.Mesh(createRoundedSlab(0.42, 0.036, 0.22, 0.035, 0.01), walnutMat);
  cradleBase.position.set(0, 0.018, 0);
  cradleBase.castShadow = true;
  cradleBase.receiveShadow = true;
  cradleGroup.add(cradleBase);

  for (const az of [-0.082, 0.082]) {
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.165, 0.032, az),
      new THREE.Vector3(-0.165, 0.27, az),
      new THREE.Vector3(-0.12, 0.315, az),
      new THREE.Vector3(0.12, 0.315, az),
      new THREE.Vector3(0.165, 0.27, az),
      new THREE.Vector3(0.165, 0.032, az)
    ]);
    const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 36, 0.0075, 12, false), brassMat);
    arch.castShadow = true;
    cradleGroup.add(arch);
  }

  const cradlePivots = [];
  const ballRadius = 0.0265;
  const stringLen = 0.205;
  const stringMat = new THREE.MeshStandardMaterial({ color: '#c4b6a0', roughness: 0.5, metalness: 0.3 });

  for (let i = 0; i < 5; i++) {
    const pivot = new THREE.Group();
    const xOffset = (i - 2) * (ballRadius * 2.02);
    pivot.position.set(xOffset, 0.312, 0);
    cradleGroup.add(pivot);

    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(ballRadius, 28, 28),
      i === 0 || i === 4 ? brassMat : walnutMat
    );
    ball.position.set(0, -stringLen, 0);
    ball.castShadow = true;
    pivot.add(ball);

    for (const sz of [-0.082, 0.082]) {
      const sCurve = new THREE.LineCurve3(
        new THREE.Vector3(0, 0, sz),
        new THREE.Vector3(0, -stringLen + ballRadius * 0.7, 0)
      );
      const str = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 2, 0.0018, 6, false), stringMat);
      pivot.add(str);
    }
    cradlePivots.push(pivot);
  }

  registerInteractive('cradle', '木质解压牛顿摆', cradleGroup);

  // 11. ARTISANAL CERAMIC TEA MUG & STEAM
  const mugGroup = new THREE.Group();
  mugGroup.position.set(0.62, 0, 0.34);
  mugGroup.rotation.y = -0.55;
  scene.add(mugGroup);

  const coaster = new THREE.Mesh(
    createLatheFromProfile([[0.001, 0], [0.115, 0], [0.118, 0.012], [0.110, 0.016], [0.001, 0.016]], 36),
    walnutMat
  );
  coaster.castShadow = true;
  coaster.receiveShadow = true;
  mugGroup.add(coaster);

  const mugBody = new THREE.Mesh(
    createLatheFromProfile([
      [0.001, 0.016], [0.068, 0.016], [0.082, 0.048], [0.086, 0.115],
      [0.082, 0.168], [0.075, 0.172], [0.071, 0.165], [0.071, 0.04], [0.001, 0.04]
    ], 40),
    creamCeramicMat
  );
  mugBody.castShadow = true;
  mugBody.receiveShadow = true;
  mugGroup.add(mugBody);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.080, 0.142, 0),
    new THREE.Vector3(0.128, 0.144, 0),
    new THREE.Vector3(0.132, 0.095, 0),
    new THREE.Vector3(0.120, 0.058, 0),
    new THREE.Vector3(0.078, 0.058, 0)
  ]);
  const mugHandle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 28, 0.0105, 12, false), creamCeramicMat);
  mugHandle.castShadow = true;
  mugGroup.add(mugHandle);

  const teaDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.071, 32),
    new THREE.MeshStandardMaterial({ color: '#6b3614', roughness: 0.08, metalness: 0.0, envMapIntensity: 1.4 })
  );
  teaDisc.rotation.x = -Math.PI / 2;
  teaDisc.position.set(0, 0.145, 0);
  mugGroup.add(teaDisc);

  const steamSprites = [];
  for (let i = 0; i < 10; i++) {
    const sm = new THREE.SpriteMaterial({
      map: particleTex,
      color: '#fff8ef',
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const sp = new THREE.Sprite(sm);
    mugGroup.add(sp);
    steamSprites.push({ sprite: sp, phase: i / 10, wobble: Math.random() * Math.PI * 2 });
  }

  registerInteractive('mug', '手作陶瓷温茶杯', mugGroup);

  // 12. PRECISION SPINNING TOP IN WALNUT DISH
  const topAreaGroup = new THREE.Group();
  topAreaGroup.position.set(-0.62, 0, 0.34);
  scene.add(topAreaGroup);

  const dish = new THREE.Mesh(
    createLatheFromProfile([[0.001, 0], [0.095, 0], [0.122, 0.022], [0.116, 0.028], [0.088, 0.014], [0.001, 0.011]], 36),
    walnutMat
  );
  dish.castShadow = true;
  dish.receiveShadow = true;
  topAreaGroup.add(dish);

  const topPrecessionPivot = new THREE.Group();
  topPrecessionPivot.position.set(0, 0.012, 0);
  topAreaGroup.add(topPrecessionPivot);

  const topTiltPivot = new THREE.Group();
  topPrecessionPivot.add(topTiltPivot);

  const topSpinGroup = new THREE.Group();
  topTiltPivot.add(topSpinGroup);

  const topBody = new THREE.Mesh(
    createLatheFromProfile([[0.001, 0], [0.008, 0.012], [0.048, 0.038], [0.056, 0.052], [0.046, 0.062], [0.012, 0.066]], 36),
    walnutMat
  );
  topBody.castShadow = true;
  topSpinGroup.add(topBody);

  const topSpindle = new THREE.Mesh(
    createLatheFromProfile([[0.012, 0.062], [0.009, 0.105], [0.013, 0.115], [0.001, 0.122]], 24),
    brassMat
  );
  topSpindle.castShadow = true;
  topSpinGroup.add(topSpindle);

  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.0045, 12, 32), brassMat);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.set(0, 0.052, 0);
  topSpinGroup.add(topRing);

  registerInteractive('top', '黄铜胡桃木解压陀螺', topAreaGroup);

  // 13. ROUNDED LEATHER NOTEBOOK & TURNED BRASS PEN
  const notebookGroup = new THREE.Group();
  notebookGroup.position.set(-0.04, 0.012, 0.18);
  notebookGroup.rotation.y = 0.08;
  scene.add(notebookGroup);

  const coverMat = new THREE.MeshStandardMaterial({ color: '#6e7f70', roughness: 0.72, metalness: 0.02 });
  const pageMat = new THREE.MeshStandardMaterial({ color: '#f7f1e5', roughness: 0.85 });

  const nbCover = new THREE.Mesh(createRoundedSlab(0.46, 0.028, 0.34, 0.028, 0.008), coverMat);
  nbCover.position.set(0, 0.014, 0);
  nbCover.castShadow = true;
  nbCover.receiveShadow = true;
  notebookGroup.add(nbCover);

  const nbPages = new THREE.Mesh(createRoundedSlab(0.43, 0.022, 0.315, 0.018, 0.005), pageMat);
  nbPages.position.set(0.006, 0.015, 0);
  notebookGroup.add(nbPages);

  const ribbon = new THREE.Mesh(
    createRoundedSlab(0.016, 0.003, 0.11, 0.004, 0.001),
    new THREE.MeshStandardMaterial({ color: '#c47558', roughness: 0.8 })
  );
  ribbon.position.set(0.06, 0.003, 0.19);
  ribbon.rotation.y = 0.16;
  notebookGroup.add(ribbon);

  const pen = new THREE.Mesh(
    createLatheFromProfile([[0.001, 0], [0.007, 0.025], [0.0085, 0.16], [0.008, 0.24], [0.001, 0.255]], 20),
    brassMat
  );
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = -0.35;
  pen.position.set(0.32, 0.009, 0.06);
  pen.castShadow = true;
  notebookGroup.add(pen);

  // 14. ATMOSPHERIC PARTICLES: TYNDALL DUST, RAIN, FIREFLIES
  const dustCount = 46;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = [];
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 2.8;
    dustPositions[i * 3 + 1] = 0.12 + Math.random() * 1.45;
    dustPositions[i * 3 + 2] = -0.75 + Math.random() * 1.35;
    dustSeeds.push({
      baseX: dustPositions[i * 3],
      baseY: dustPositions[i * 3 + 1],
      phase: Math.random() * Math.PI * 2,
      speed: 0.25 + Math.random() * 0.45
    });
  }
  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: particleTex,
    color: '#ffe4b8',
    size: 0.042,
    transparent: true,
    opacity: initAtmo.dustOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const dustPoints = new THREE.Points(dustGeom, dustMat);
  scene.add(dustPoints);

  const rainCount = 90;
  const rainLinesPos = new Float32Array(rainCount * 6);
  const rainData = [];
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 4.2;
    const ry = Math.random() * 3.2;
    const rz = -1.25 - Math.random() * 2.2;
    rainData.push({ x: rx, y: ry, z: rz, speed: 2.2 + Math.random() * 1.4, len: 0.18 + Math.random() * 0.14 });
  }
  const rainGeom = new THREE.BufferGeometry();
  rainGeom.setAttribute('position', new THREE.BufferAttribute(rainLinesPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: '#b8d0ee',
    transparent: true,
    opacity: initAtmo.rainOpacity * 0.55
  });
  const rainLines = new THREE.LineSegments(rainGeom, rainMat);
  scene.add(rainLines);

  const dropCount = 34;
  const dropPositions = new Float32Array(dropCount * 3);
  const dropData = [];
  for (let i = 0; i < dropCount; i++) {
    const dx = (Math.random() - 0.5) * (winW - 0.15);
    const dy = winBottom + Math.random() * (winH - 0.1);
    dropPositions[i * 3] = dx;
    dropPositions[i * 3 + 1] = dy;
    dropPositions[i * 3 + 2] = wallZ - 0.03;
    dropData.push({ x: dx, y: dy, speed: 0.06 + Math.random() * 0.14, wobble: Math.random() * 6 });
  }
  const dropGeom = new THREE.BufferGeometry();
  dropGeom.setAttribute('position', new THREE.BufferAttribute(dropPositions, 3));
  const dropMat = new THREE.PointsMaterial({
    map: particleTex,
    color: '#d8e8ff',
    size: 0.038,
    transparent: true,
    opacity: initAtmo.rainOpacity * 0.8,
    depthWrite: false
  });
  const windowDrops = new THREE.Points(dropGeom, dropMat);
  scene.add(windowDrops);

  const fireflyCount = 26;
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  const fireflySeeds = [];
  for (let i = 0; i < fireflyCount; i++) {
    const fx = (Math.random() - 0.5) * 3.8;
    const fy = 0.4 + Math.random() * 1.9;
    const fz = -1.6 - Math.random() * 2.2;
    fireflyPositions[i * 3] = fx;
    fireflyPositions[i * 3 + 1] = fy;
    fireflyPositions[i * 3 + 2] = fz;
    fireflySeeds.push({ x: fx, y: fy, phase: Math.random() * Math.PI * 2, speed: 0.6 + Math.random() * 0.8 });
  }
  const fireflyGeom = new THREE.BufferGeometry();
  fireflyGeom.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
  const fireflyMat = new THREE.PointsMaterial({
    map: particleTex,
    color: '#ffe38c',
    size: 0.095,
    transparent: true,
    opacity: initAtmo.fireflyOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const fireflyPoints = new THREE.Points(fireflyGeom, fireflyMat);
  scene.add(fireflyPoints);

  return {
    scene,
    interactables,
    refs: {
      hemiLight, sunLight, fillLight, wallMat, skyBackdrop,
      sunHalo, sunCore, sunDiscMat, sunCoreMat,
      mountainFar, mountainMid, mountainNear,
      windowBeam, beamMat, lampLight, bulbMat, lampConeMat,
      foliagePivot, humCoreMat, humLight, mistSprites,
      candleFlame, candleLight, clockDisplay,
      radioDialMat, radioNeedle, radioKnobs,
      cradlePivots, steamSprites,
      topPrecessionPivot, topTiltPivot, topSpinGroup,
      dustGeom, dustMat, dustSeeds,
      rainGeom, rainMat, rainData,
      dropGeom, dropMat, dropData,
      fireflyGeom, fireflyMat, fireflySeeds,
      winBottom, winTop
    }
  };
}
