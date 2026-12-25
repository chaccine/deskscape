import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Deterministic pseudo-random for rich repeatable procedural grain
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  return (
    smoothNoise(x, y) * 0.55 +
    smoothNoise(x * 2.1, y * 2.1) * 0.28 +
    smoothNoise(x * 4.3, y * 4.3) * 0.17
  );
}

/**
 * Generates high-detail Nordic White Oak or Rich Walnut PBR textures (map, bumpMap, roughnessMap).
 */
export function createWoodTextures(variant = 'oak') {
  const size = 256;
  const albedoCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);

  const actx = albedoCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  const rctx = roughCanvas.getContext('2d');

  const aImg = actx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);

  const base = variant === 'walnut'
    ? { r: 102, g: 68, b: 46, dr: 28, dg: 20, db: 14 }
    : { r: 204, g: 168, b: 128, dr: 22, dg: 18, db: 14 };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;

      // Long, silky horizontal wood fibers with subtle natural grain variation (no zebra waves)
      const gentleCurve = fbm(u * 1.4, v * 3.2) * 0.65;
      const ring = Math.sin((v * 14 + gentleCurve * 1.8) * Math.PI) * 0.25;
      const longFiber = fbm(u * 2.2, v * 34.0) - 0.5;
      const microPore = smoothNoise(u * 18.0, v * 96.0) - 0.5;

      const shade = Math.max(-1, Math.min(1, ring + longFiber * 1.15 + microPore * 0.35));

      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.max(0, Math.min(255, Math.round(base.r + shade * base.dr)));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(base.g + shade * base.dg)));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(base.b + shade * base.db)));
      aImg.data[idx + 3] = 255;

      const bumpVal = Math.max(0, Math.min(255, Math.round(128 + longFiber * 46 + microPore * 28)));
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;

      const roughVal = Math.max(85, Math.min(185, Math.round(132 - shade * 20 + microPore * 18)));
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  actx.putImageData(aImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  map.colorSpace = THREE.SRGBColorSpace;

  for (const t of [map, bumpMap, roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(variant === 'oak' ? 1.8 : 1.3, variant === 'oak' ? 1.6 : 1.2);
    t.anisotropy = 4;
  }
  return { map, bumpMap, roughnessMap };
}

/**
 * Generates woven Nordic oatmeal-linen fabric textures for desk mat & speaker grille.
 */
export function createLinenTextures(tint = '#d8cec0') {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const actx = albedo.getContext('2d');
  const bctx = bump.getContext('2d');

  actx.fillStyle = tint;
  actx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const step = 4;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const over = ((x / step) + (y / step)) % 2 === 0;
      const jitter = (hash2(x, y) - 0.5) * 14;
      const alpha = 0.08 + Math.abs(jitter) * 0.005;
      actx.fillStyle = over ? `rgba(255,250,242,${alpha})` : `rgba(65,52,40,${alpha * 1.1})`;
      actx.fillRect(x, y, step - 1, step - 1);

      const bv = Math.round(over ? 156 + jitter : 102 + jitter);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, step - 1, step - 1);
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bumpMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 4);
  }
  return { map, bumpMap };
}

/**
 * Generates artisanal speckled stoneware ceramic PBR textures.
 */
export function createCeramicTextures(baseHex = '#efe7dc', speckleHex = '#8c7763') {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  const actx = albedo.getContext('2d');
  const rctx = rough.getContext('2d');

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#5a5a5a';
  rctx.fillRect(0, 0, size, size);

  // Subtle horizontal wheel-thrown ceramic rings
  for (let y = 0; y < size; y += 3) {
    const a = 0.018 + hash2(y, 13) * 0.02;
    actx.fillStyle = `rgba(120, 100, 82, ${a})`;
    actx.fillRect(0, y, size, 1.5);
  }

  // Artisanal stoneware speckles
  actx.fillStyle = speckleHex;
  for (let i = 0; i < 420; i++) {
    const x = hash2(i, 1.7) * size;
    const y = hash2(i, 9.3) * size;
    const r = 0.5 + hash2(i, 4.1) * 1.1;
    actx.globalAlpha = 0.16 + hash2(i, 2.2) * 0.25;
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();
  }
  actx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(albedo);
  const roughnessMap = new THREE.CanvasTexture(rough);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, roughnessMap };
}

/**
 * Generates warm Nordic limewash plaster wall texture.
 */
export function createPlasterTextures() {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const actx = albedo.getContext('2d');
  const bctx = bump.getContext('2d');
  const aImg = actx.createImageData(size, size);
  const bImg = bctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm((x / size) * 5.5, (y / size) * 5.5);
      const fine = smoothNoise((x / size) * 32, (y / size) * 32);
      const v = (n - 0.5) * 18 + (fine - 0.5) * 7;
      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, Math.round(238 + v)));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(231 + v)));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(218 + v)));
      aImg.data[idx + 3] = 255;

      const bv = Math.min(255, Math.max(0, Math.round(128 + v * 2.4)));
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  actx.putImageData(aImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  bumpMap.repeat.set(3, 2);
  return { map, bumpMap };
}

/**
 * Soft Gaussian radial particle sprite (for mist, tea steam, Tyndall dust, fireflies).
 */
export function createSoftParticleTexture() {
  const size = 128;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.62)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Warm vintage radio tuning dial texture.
 */
export function createRadioDialTexture() {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, '#3a291a');
  g.addColorStop(0.5, '#593e24');
  g.addColorStop(1, '#312114');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 160);

  // Subtle warm inner glow
  const rg = ctx.createRadialGradient(256, 80, 10, 256, 80, 240);
  rg.addColorStop(0, 'rgba(255, 206, 130, 0.34)');
  rg.addColorStop(1, 'rgba(255, 170, 80, 0.02)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, 512, 160);

  // Frequency ticks
  ctx.strokeStyle = 'rgba(255, 232, 194, 0.85)';
  ctx.fillStyle = 'rgba(255, 232, 194, 0.9)';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.textAlign = 'center';

  const marks = ['88', '92', '96', '100', '104', '108'];
  for (let i = 0; i <= 40; i++) {
    const x = 36 + (i / 40) * 440;
    const major = i % 8 === 0;
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, major ? 66 : 78);
    ctx.lineTo(x, 104);
    ctx.stroke();
    if (major) {
      const label = marks[i / 8] || '';
      ctx.fillText(label, x, 50);
    }
  }

  ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 212, 152, 0.72)';
  ctx.fillText('FM · FOREST LO-FI · MHz', 256, 138);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dynamic canvas texture for the minimalist wooden desk clock.
 */
export function createClockDisplay() {
  const canvas = makeCanvas(512, 220);
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let lastText = '';

  function update(timeText, subText = 'LOCAL TIME') {
    const key = timeText + '|' + subText;
    if (key === lastText) return;
    lastText = key;

    ctx.fillStyle = '#1e1915';
    ctx.fillRect(0, 0, 512, 220);

    // Subtle matte glass sheen
    const sheen = ctx.createLinearGradient(0, 0, 512, 220);
    sheen.addColorStop(0, 'rgba(255,235,205,0.06)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 512, 220);

    // Soft glowing warm amber-cream digits
    ctx.save();
    ctx.shadowColor = 'rgba(255, 198, 128, 0.55)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffdfba';
    ctx.font = '600 118px ui-monospace, "SF Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(timeText, 256, 102);
    ctx.restore();

    ctx.fillStyle = 'rgba(245, 212, 174, 0.65)';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(subText, 256, 182);

    texture.needsUpdate = true;
  }

  update('16:40', 'FOREST DESK');
  return { texture, update };
}

/**
 * Dynamic sky gradient texture for the window vista backdrop.
 */
export function createSkyBackdrop() {
  const w = 1024;
  const h = 640;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let lastKey = '';

  function drawMountainLayer(yBase, amp, seed, fillHex, mistHex, mistAlpha, withPines) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    const pts = [];
    for (let x = 0; x <= w; x += 6) {
      const t = x / w;
      const y =
        yBase -
        Math.sin(t * Math.PI * 1.9 + seed) * amp * 0.62 -
        Math.sin(t * Math.PI * 4.1 + seed * 1.7) * amp * 0.24 -
        Math.cos(t * Math.PI * 7.3 + seed * 0.9) * amp * 0.08;
      pts.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fillHex;
    ctx.fill();

    // Organic tapered Nordic pine silhouettes along ridge
    if (withPines) {
      ctx.fillStyle = fillHex;
      for (let i = 0; i < pts.length; i += 2) {
        const [px, py] = pts[i];
        const treeH = 14 + hash2(i, seed * 11) * 26;
        const treeW = 4.5 + hash2(i, seed * 5) * 4.5;
        ctx.beginPath();
        ctx.moveTo(px, py - treeH);
        ctx.lineTo(px - treeW, py + 4);
        ctx.lineTo(px + treeW, py + 4);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Soft atmospheric valley mist over lower half of each mountain layer
    const mg = ctx.createLinearGradient(0, yBase - amp * 0.4, 0, yBase + 115);
    mg.addColorStop(0, 'rgba(255,255,255,0)');
    mg.addColorStop(1, mistHex);
    ctx.save();
    ctx.globalAlpha = mistAlpha;
    ctx.fillStyle = mg;
    ctx.fillRect(0, yBase - amp * 0.4, w, 160);
    ctx.restore();
  }

  function update(topHex, midHex, horizonHex, mFar = '#6d5e78', mMid = '#4c4c63', mNear = '#2f3d47', sunHex = '#ffd494', sunVis = 1) {
    const key = [topHex, midHex, horizonHex, mFar, mMid, mNear, sunHex, Math.round(sunVis * 20)].join('|');
    if (key === lastKey) return;
    lastKey = key;

    // 1. Rich atmospheric sky gradient
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.0, topHex);
    g.addColorStop(0.42, midHex);
    g.addColorStop(0.76, horizonHex);
    g.addColorStop(1.0, horizonHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 2. Soft sunlit cloud wisps
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const cx = 140 + i * 165 + (i % 2) * 35;
      const cy = 115 + (i % 3) * 44;
      const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 130);
      cg.addColorStop(0, 'rgba(255, 240, 222, 0.22)');
      cg.addColorStop(1, 'rgba(255, 240, 222, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 145, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 3. Soft glowing sun / moon behind mountain mist
    if (sunVis > 0.05) {
      const sx = w * 0.34;
      const sy = h * 0.34;
      const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 175);
      sg.addColorStop(0, 'rgba(255, 250, 238, ' + (0.92 * sunVis) + ')');
      sg.addColorStop(0.22, 'rgba(255, 220, 165, ' + (0.55 * sunVis) + ')');
      sg.addColorStop(0.6, 'rgba(255, 190, 125, ' + (0.18 * sunVis) + ')');
      sg.addColorStop(1, 'rgba(255, 190, 125, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);
    }

    // 4. Three serene, misty Nordic mountain & pine forest layers
    drawMountainLayer(h * 0.56, 56, 0.9, mFar, horizonHex, 0.34, false);
    drawMountainLayer(h * 0.67, 46, 2.8, mMid, horizonHex, 0.24, true);
    drawMountainLayer(h * 0.78, 34, 5.1, mNear, midHex, 0.14, true);

    texture.needsUpdate = true;
  }

  return { texture, update };
}
