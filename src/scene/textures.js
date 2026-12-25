import * as THREE from 'three';

export function createWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#5a3a25';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const y = Math.random() * 512;
    const h = 1.5 + Math.random() * 7;
    const tone = Math.random() > 0.5 ? 'rgba(34, 19, 10, 0.24)' : 'rgba(136, 88, 52, 0.17)';
    ctx.fillStyle = tone;
    ctx.fillRect(0, y, 512, h);
  }
  for (let i = 0; i < 32; i++) {
    ctx.strokeStyle = 'rgba(26, 13, 6, 0.28)';
    ctx.lineWidth = 1.2 + Math.random() * 1.4;
    ctx.beginPath();
    const y0 = Math.random() * 512;
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(170, y0 + (Math.random() - 0.5) * 28, 340, y0 + (Math.random() - 0.5) * 28, 512, y0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMatTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#222630';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 32 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 9})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVinylTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#111216';
  ctx.fillRect(0, 0, 512, 512);

  for (let r = 88; r < 248; r += 3) {
    ctx.strokeStyle = r % 9 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.032)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle specular sheen band
  const sheen = ctx.createLinearGradient(0, 0, 512, 512);
  sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.65, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 512, 512);

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 82);
  grad.addColorStop(0, '#f6b868');
  grad.addColorStop(0.65, '#d6683c');
  grad.addColorStop(1, '#8c3422');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#14151a';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.38)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createVolumetricConeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.32, 'rgba(255, 255, 255, 0.32)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPegboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  // Dark charcoal powder-coated steel
  const bg = ctx.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, '#2c3240');
  bg.addColorStop(1, '#1e232e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 384);

  // Subtle brushed texture
  for (let y = 0; y < 384; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.02)';
    ctx.fillRect(0, y, 512, 1);
  }

  // IKEA Skadis-style vertical pill-slot perforations
  for (let row = 0; row < 11; row++) {
    const y = 26 + row * 32;
    const offsetX = row % 2 === 0 ? 0 : 16;
    for (let col = 0; col < 15; col++) {
      const x = 24 + col * 32 + offsetX;
      if (x > 492) continue;
      ctx.fillStyle = '#0d1017';
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 7, 6, 14, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPcbArtTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  // Rich emerald green soldermask
  const bg = ctx.createLinearGradient(0, 0, 512, 384);
  bg.addColorStop(0, '#0d5638');
  bg.addColorStop(0.5, '#0b472e');
  bg.addColorStop(1, '#083622');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 384);

  // Subtle fiberglass weave grid
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 512; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 384);
    ctx.stroke();
  }
  for (let y = 0; y < 384; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Golden ENIG traces radiating from center QFP chip
  const cx = 256;
  const cy = 192;
  ctx.strokeStyle = '#e6bd5c';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Left & right differential bus traces
  for (let i = -5; i <= 5; i++) {
    const y0 = cy + i * 11;
    ctx.lineWidth = i === 0 ? 3.2 : 2.1;
    // Left trace
    ctx.beginPath();
    ctx.moveTo(cx - 56, y0);
    ctx.lineTo(cx - 115 - Math.abs(i) * 8, y0);
    ctx.lineTo(cx - 148 - Math.abs(i) * 8, y0 + i * 14);
    ctx.lineTo(36, y0 + i * 14);
    ctx.stroke();
    // Right trace
    ctx.beginPath();
    ctx.moveTo(cx + 56, y0);
    ctx.lineTo(cx + 115 + Math.abs(i) * 8, y0);
    ctx.lineTo(cx + 148 + Math.abs(i) * 8, y0 + i * 14);
    ctx.lineTo(476, y0 + i * 14);
    ctx.stroke();
  }

  // Top & bottom traces
  for (let i = -4; i <= 4; i++) {
    const x0 = cx + i * 13;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x0, cy - 56);
    ctx.lineTo(x0, cy - 102);
    ctx.lineTo(x0 + i * 14, 34);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x0, cy + 56);
    ctx.lineTo(x0, cy + 102);
    ctx.lineTo(x0 + i * 14, 350);
    ctx.stroke();
  }

  // Gold vias & mounting holes
  const vias = [
    [36, 36], [476, 36], [36, 348], [476, 348],
    [118, 92], [394, 92], [118, 292], [394, 292],
    [78, 192], [434, 192], [256, 62], [256, 322]
  ];
  for (const [vx, vy] of vias) {
    ctx.fillStyle = '#f2cc6c';
    ctx.beginPath();
    ctx.arc(vx, vy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#092d1e';
    ctx.beginPath();
    ctx.arc(vx, vy, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center QFP IC package + gold gull-wing pads
  ctx.fillStyle = '#f2cc6c';
  for (let i = -5; i <= 5; i++) {
    ctx.fillRect(cx - 64, cy + i * 9 - 2, 12, 4);
    ctx.fillRect(cx + 52, cy + i * 9 - 2, 12, 4);
    ctx.fillRect(cx + i * 9 - 2, cy - 64, 4, 12);
    ctx.fillRect(cx + i * 9 - 2, cy + 52, 4, 12);
  }
  ctx.fillStyle = '#181c24';
  ctx.fillRect(cx - 50, cy - 50, 100, 100);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 46, cy - 46, 92, 92);

  // Silkscreen border & labels
  ctx.strokeStyle = 'rgba(244, 240, 224, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 484, 356);

  ctx.fillStyle = 'rgba(244, 240, 224, 0.85)';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('DESKSCAPE LAB // REV 2.0', 26, 356);
  ctx.fillText('STM32F4 · ENIG', 362, 356);
  ctx.fillStyle = 'rgba(242, 204, 108, 0.9)';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('MCU-01', cx - 28, cy + 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLatteArtTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const cx = 128;
  const cy = 128;

  const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 128);
  grad.addColorStop(0, '#7c4b2a');
  grad.addColorStop(0.7, '#58331a');
  grad.addColorStop(1, '#361d0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Creamy rosetta heart latte art
  ctx.fillStyle = '#efe1cc';
  ctx.beginPath();
  ctx.arc(cx - 22, cy - 12, 28, 0, Math.PI * 2);
  ctx.arc(cx + 22, cy - 12, 28, 0, Math.PI * 2);
  ctx.moveTo(cx - 46, cy - 2);
  ctx.quadraticCurveTo(cx, cy + 68, cx + 46, cy - 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
