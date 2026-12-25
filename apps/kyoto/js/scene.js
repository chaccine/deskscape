// Movie-Still 2.5D Hand-Painted Layered Canvas Renderer (Polished Pass)
// Makoto Shinkai x Ghibli x Lo-Fi Girl Kyoto Rainy Night Study Desk
// Zero per-frame shadowBlur; offscreen cached textures for smooth 60fps.

import { rgbStr } from "./themes.js";
import { formatClockDigits } from "./pomodoro.js";

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function createWoodPattern(ctx) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  for (let i = 0; i < 72; i++) {
    const y = (i / 72) * 128;
    const alpha = 0.025 + (i % 5 === 0 ? 0.04 : 0.012);
    g.strokeStyle = i % 2 === 0 ? `rgba(255,215,170,${alpha})` : `rgba(14,7,3,${alpha * 1.5})`;
    g.lineWidth = 0.7 + (i % 3) * 0.45;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) {
      g.lineTo(x, y + Math.sin(x * 0.025 + i * 0.7) * 2.0);
    }
    g.stroke();
  }
  return ctx.createPattern(c, "repeat");
}

function createPlasterPattern(ctx) {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const g = c.getContext("2d");
  for (let i = 0; i < 300; i++) {
    const x = Math.random() * 96;
    const y = Math.random() * 96;
    const light = Math.random() > 0.5;
    g.fillStyle = light ? "rgba(255,240,220,0.024)" : "rgba(0,0,0,0.032)";
    g.fillRect(x, y, 1.5, 1.5);
  }
  return ctx.createPattern(c, "repeat");
}

export class DeskSceneRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.woodPattern = createWoodPattern(this.ctx);
    this.plasterPattern = createPlasterPattern(this.ctx);
    this.hitboxes = [];
    this.layout = null;
  }

  computeLayout(w, h) {
    const isPortrait = w < 720 || h > w * 1.05;

    const winX = isPortrait ? w * 0.07 : w * 0.165;
    const winY = isPortrait ? h * 0.055 : h * 0.052;
    const winW = isPortrait ? w * 0.86 : w * 0.67;
    const winH = isPortrait ? h * 0.495 : h * 0.568;

    const deskTopY = isPortrait ? h * 0.598 : h * 0.656;
    const deskH = h - deskTopY;

    const s = isPortrait ? Math.min(w / 420, h / 820) * 0.92 : Math.min(w / 1440, h / 900);

    const lamp = isPortrait
      ? { x: w * 0.15, y: deskTopY + deskH * 0.145, scale: s * 0.95 }
      : { x: w * 0.20, y: deskTopY + deskH * 0.13, scale: s * 1.08 };

    const clock = isPortrait
      ? { x: w * 0.44, y: deskTopY + deskH * 0.08, scale: s * 0.92 }
      : { x: w * 0.315, y: deskTopY + deskH * 0.07, scale: s * 1.02 };

    const vinyl = isPortrait
      ? { x: w * 0.24, y: deskTopY + deskH * 0.36, scale: s * 0.88 }
      : { x: w * 0.378, y: deskTopY + deskH * 0.42, scale: s * 1.05 };

    const keyboard = isPortrait
      ? { x: w * 0.52, y: deskTopY + deskH * 0.63, scale: s * 0.92 }
      : { x: w * 0.56, y: deskTopY + deskH * 0.54, scale: s * 1.06 };

    const coffee = isPortrait
      ? { x: w * 0.77, y: deskTopY + deskH * 0.18, scale: s * 0.92 }
      : { x: w * 0.688, y: deskTopY + deskH * 0.215, scale: s * 1.05 };

    const cat = isPortrait
      ? { x: w * 0.79, y: deskTopY + deskH * 0.43, scale: s * 0.9 }
      : { x: w * 0.825, y: deskTopY + deskH * 0.42, scale: s * 1.08 };

    return {
      w,
      h,
      isPortrait,
      s,
      win: { x: winX, y: winY, w: winW, h: winH },
      deskTopY,
      deskH,
      lamp,
      clock,
      vinyl,
      keyboard,
      coffee,
      cat
    };
  }

  hitTest(px, py) {
    for (let i = this.hitboxes.length - 1; i >= 0; i--) {
      const b = this.hitboxes[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
        return b;
      }
    }
    return null;
  }

  getAnchor(id) {
    if (!this.layout) return { x: 0, y: 0 };
    return this.layout[id] || { x: this.layout.w * 0.5, y: this.layout.h * 0.5 };
  }

  render(t, state, theme, particles) {
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);

    const L = this.computeLayout(w, h);
    this.layout = L;
    this.hitboxes = [];

    const px = state.pointer.x;
    const py = state.pointer.y;
    const lampGlowStrength = state.lampBrightness;

    // 1. Interior Room Wall & Timber Trim
    this._drawRoomWall(ctx, L, theme, lampGlowStrength, px, py);

    // 2. Clipped Window World
    this._drawWindowWorld(ctx, L, t, state, theme, particles, px, py, lampGlowStrength);

    // 3. Wooden Window Frame, Sheer Curtains, Fairy Lights & Swaying Plant
    this._drawWindowFrameAndDecor(ctx, L, t, theme, lampGlowStrength, px, py);

    // 4. Warm Walnut Desk Surface
    this._drawDeskSurface(ctx, L, theme, lampGlowStrength, px, py);

    // 5. Desk Props
    this._drawFlipClock(ctx, L, t, state, theme, lampGlowStrength);
    this._drawCoffeeMug(ctx, L, t, state, theme, particles, lampGlowStrength);
    this._drawTurntable(ctx, L, t, state, theme, lampGlowStrength);
    this._drawSleepingCat(ctx, L, t, state, theme, lampGlowStrength);
    this._drawKeyboard(ctx, L, t, state, theme, particles, lampGlowStrength);
    this._drawDeskLamp(ctx, L, t, state, theme, lampGlowStrength);

    // 6. Soft Feathered Volumetric Lamp Light & Illuminated Dust Motes
    if (lampGlowStrength > 0.02) {
      this._drawLampBeamAndDust(ctx, L, t, theme, particles, lampGlowStrength);
    }

    // 7. Interactive Particles
    this._drawInteractiveParticles(ctx, particles);

    // 8. Cinematic Vignette & Film Grade
    this._drawFilmFinish(ctx, L, theme, lampGlowStrength);

    ctx.restore();
  }

  _drawRoomWall(ctx, L, theme, lampGlow, px, py) {
    const { w, h, deskTopY, lamp } = L;
    const wallGrad = ctx.createLinearGradient(0, 0, 0, deskTopY + 30);
    wallGrad.addColorStop(0, rgbStr(theme.wallTint, 1));
    wallGrad.addColorStop(0.55, rgbStr(theme.wallHighlight, 0.92));
    wallGrad.addColorStop(1, rgbStr(theme.wallTint, 1));
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, deskTopY + 40);

    if (this.plasterPattern) {
      ctx.fillStyle = this.plasterPattern;
      ctx.fillRect(0, 0, w, deskTopY + 40);
    }

    // Subtle Japanese timber vertical paneling trim on outer walls
    if (!L.isPortrait) {
      ctx.fillStyle = "rgba(14, 9, 7, 0.32)";
      ctx.fillRect(w * 0.015, 0, 8 * L.s, deskTopY);
      ctx.fillRect(w * 0.985 - 8 * L.s, 0, 8 * L.s, deskTopY);
      // Lower wooden wainscot band
      ctx.fillStyle = "rgba(18, 12, 9, 0.42)";
      ctx.fillRect(0, deskTopY - 68 * L.s, w, 68 * L.s);
      ctx.fillStyle = "rgba(255, 224, 185, 0.06)";
      ctx.fillRect(0, deskTopY - 68 * L.s, w, 2);
    }

    // Window ambient spill onto interior walls
    const winCx = L.win.x + L.win.w * 0.5;
    const winCy = L.win.y + L.win.h * 0.52;
    const spill = ctx.createRadialGradient(winCx, winCy, L.win.w * 0.14, winCx, winCy, Math.max(w, h) * 0.68);
    spill.addColorStop(0, rgbStr(theme.ambientCool, theme.ambientAlpha * 0.72));
    spill.addColorStop(0.55, rgbStr(theme.ambientCool, theme.ambientAlpha * 0.2));
    spill.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = spill;
    ctx.fillRect(0, 0, w, deskTopY + 30);

    // Warm golden bounce light on left wall from lamp
    if (lampGlow > 0.02) {
      const bounce = ctx.createRadialGradient(
        lamp.x + 18 * L.s,
        lamp.y - 115 * L.s,
        12,
        lamp.x + 28 * L.s,
        lamp.y - 80 * L.s,
        w * 0.42
      );
      bounce.addColorStop(0, rgbStr(theme.lampGlow, 0.36 * lampGlow));
      bounce.addColorStop(0.45, rgbStr(theme.lampGlow, 0.13 * lampGlow));
      bounce.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bounce;
      ctx.fillRect(0, 0, w, deskTopY + 30);
    }

    // Cozy left shelf & right framed print (desktop wide mode)
    if (!L.isPortrait) {
      const wx = px * -5;
      const wy = py * -3;

      // Left floating walnut shelf + books + tiny ceramic vase
      const sx = w * 0.024 + wx;
      const sy = h * 0.295 + wy;
      const sw = w * 0.112;
      ctx.fillStyle = "rgba(10, 7, 6, 0.55)";
      roundRectPath(ctx, sx + 2, sy + 5, sw, 10 * L.s, 3);
      ctx.fill();
      ctx.fillStyle = "#332219";
      roundRectPath(ctx, sx, sy, sw, 9 * L.s, 3);
      ctx.fill();
      ctx.fillStyle = rgbStr(theme.lampGlow, 0.2 * lampGlow + 0.06);
      ctx.fillRect(sx + 2, sy, sw - 4, 1.8);

      const books = [
        { x: 0.06, w: 0.12, h: 48, c: "#6b433a" },
        { x: 0.19, w: 0.10, h: 40, c: "#3f5360" },
        { x: 0.30, w: 0.13, h: 52, c: "#785d46" },
        { x: 0.44, w: 0.10, h: 36, c: "#4e5e4e" },
        { x: 0.55, w: 0.11, h: 44, c: "#845047" }
      ];
      for (const b of books) {
        ctx.fillStyle = b.c;
        roundRectPath(ctx, sx + sw * b.x, sy - b.h * L.s, sw * b.w, b.h * L.s, 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,235,205,0.14)";
        ctx.fillRect(sx + sw * b.x + 2, sy - b.h * L.s + 7, sw * b.w - 4, 2);
        ctx.fillRect(sx + sw * b.x + 2, sy - 10 * L.s, sw * b.w - 4, 1.5);
      }

      // Tiny cream ceramic vase on right side of shelf
      const vx = sx + sw * 0.82;
      ctx.fillStyle = "#cbbba6";
      ctx.beginPath();
      ctx.ellipse(vx, sy - 13 * L.s, 8 * L.s, 13 * L.s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(vx - 3.5 * L.s, sy - 30 * L.s, 7 * L.s, 8 * L.s);
      // Dried sprig
      ctx.strokeStyle = "#8a755e";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(vx, sy - 29 * L.s);
      ctx.quadraticCurveTo(vx + 6 * L.s, sy - 44 * L.s, vx + 11 * L.s, sy - 50 * L.s);
      ctx.stroke();

      // Right wall framed ukiyo-e style moon & pine print
      const fx = w * 0.872 + wx;
      const fy = h * 0.18 + wy;
      const fw = w * 0.098;
      const fh = fw * 1.32;
      ctx.fillStyle = "rgba(8, 6, 5, 0.55)";
      roundRectPath(ctx, fx + 5, fy + 8, fw, fh, 4);
      ctx.fill();
      ctx.fillStyle = "#3a291f";
      roundRectPath(ctx, fx, fy, fw, fh, 4);
      ctx.fill();
      ctx.fillStyle = "#dcd3c4";
      ctx.fillRect(fx + 7, fy + 7, fw - 14, fh - 14);
      const artGrad = ctx.createLinearGradient(fx, fy + 13, fx, fy + fh - 13);
      artGrad.addColorStop(0, rgbStr(theme.skyTop, 0.92));
      artGrad.addColorStop(0.6, rgbStr(theme.skyMid, 0.88));
      artGrad.addColorStop(1, rgbStr(theme.skyHorizon, 0.82));
      ctx.fillStyle = artGrad;
      ctx.fillRect(fx + 13, fy + 13, fw - 26, fh - 26);
      ctx.fillStyle = "rgba(255, 232, 192, 0.82)";
      ctx.beginPath();
      ctx.arc(fx + fw * 0.62, fy + fh * 0.34, fw * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(20, 18, 26, 0.78)";
      ctx.beginPath();
      ctx.moveTo(fx + 13, fy + fh - 13);
      ctx.quadraticCurveTo(fx + fw * 0.42, fy + fh * 0.55, fx + fw - 13, fy + fh - 13);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawWindowWorld(ctx, L, t, state, theme, particles, px, py, lampGlow) {
    const { win } = L;
    ctx.save();
    roundRectPath(ctx, win.x, win.y, win.w, win.h, 6);
    ctx.clip();

    // 1. Atmospheric Sky Gradient
    const sky = ctx.createLinearGradient(win.x, win.y, win.x, win.y + win.h);
    sky.addColorStop(0, rgbStr(theme.skyTop, 1));
    sky.addColorStop(0.5, rgbStr(theme.skyMid, 1));
    sky.addColorStop(1, rgbStr(theme.skyHorizon, 1));
    ctx.fillStyle = sky;
    ctx.fillRect(win.x, win.y, win.w, win.h);

    // Distant warm city horizon glow
    const glowX = win.x + win.w * 0.52 + px * -10;
    const glowY = win.y + win.h * 0.88 + py * -4;
    const cityGlow = ctx.createRadialGradient(glowX, glowY, win.w * 0.04, glowX, glowY, win.w * 0.66);
    cityGlow.addColorStop(0, rgbStr(theme.cityGlow, 0.62));
    cityGlow.addColorStop(0.45, rgbStr(theme.cityGlow, 0.22));
    cityGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cityGlow;
    ctx.fillRect(win.x, win.y, win.w, win.h);

    // Diffused Moon / Sun Halation
    const celX = win.x + win.w * 0.76 + px * -8;
    const celY = win.y + win.h * 0.23 + py * -5;
    const celHalo = ctx.createRadialGradient(celX, celY, 3, celX, celY, win.w * 0.24);
    celHalo.addColorStop(0, rgbStr(theme.windowLightWarm, 0.52));
    celHalo.addColorStop(0.18, rgbStr(theme.windowLightWarm, 0.22));
    celHalo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = celHalo;
    ctx.beginPath();
    ctx.arc(celX, celY, win.w * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // Soft layered painterly rain clouds
    for (let i = 0; i < 5; i++) {
      const cx = win.x + ((i * 0.26 + t * 0.0035 * (i % 2 === 0 ? 1 : 0.7)) % 1.35 - 0.17) * win.w + px * -9;
      const cy = win.y + win.h * (0.14 + i * 0.095) + py * -4;
      const cw = win.w * (0.26 + (i % 2) * 0.14);
      const ch = win.h * 0.055;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cw);
      cg.addColorStop(0, rgbStr(theme.skyHorizon, 0.2));
      cg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Distant Higashiyama Mountains
    const mFarOx = px * -14;
    const mFarOy = py * -5;
    ctx.fillStyle = rgbStr(theme.mountainFar, 0.88);
    ctx.beginPath();
    ctx.moveTo(win.x - 30, win.y + win.h);
    ctx.lineTo(win.x - 30, win.y + win.h * 0.63 + mFarOy);
    ctx.bezierCurveTo(
      win.x + win.w * 0.20 + mFarOx, win.y + win.h * 0.45 + mFarOy,
      win.x + win.w * 0.40 + mFarOx, win.y + win.h * 0.60 + mFarOy,
      win.x + win.w * 0.58 + mFarOx, win.y + win.h * 0.48 + mFarOy
    );
    ctx.bezierCurveTo(
      win.x + win.w * 0.76 + mFarOx, win.y + win.h * 0.37 + mFarOy,
      win.x + win.w * 0.90 + mFarOx, win.y + win.h * 0.55 + mFarOy,
      win.x + win.w + 30, win.y + win.h * 0.51 + mFarOy
    );
    ctx.lineTo(win.x + win.w + 30, win.y + win.h);
    ctx.closePath();
    ctx.fill();

    // Misty mountain valley haze
    const mistGrad = ctx.createLinearGradient(0, win.y + win.h * 0.48, 0, win.y + win.h * 0.84);
    mistGrad.addColorStop(0, "rgba(0,0,0,0)");
    mistGrad.addColorStop(0.5, rgbStr(theme.skyHorizon, theme.mistAlpha * 1.15));
    mistGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = mistGrad;
    ctx.fillRect(win.x, win.y + win.h * 0.46, win.w, win.h * 0.38);

    // Near hillside + Yasaka Pagoda (framed clearly inside right/center pane, clear of mullions!)
    const mNearOx = px * -20;
    const mNearOy = py * -7;
    ctx.fillStyle = rgbStr(theme.mountainNear, 0.96);
    ctx.beginPath();
    ctx.moveTo(win.x - 30, win.y + win.h);
    ctx.lineTo(win.x - 30, win.y + win.h * 0.71 + mNearOy);
    ctx.bezierCurveTo(
      win.x + win.w * 0.25 + mNearOx, win.y + win.h * 0.60 + mNearOy,
      win.x + win.w * 0.62 + mNearOx, win.y + win.h * 0.70 + mNearOy,
      win.x + win.w + 30, win.y + win.h * 0.63 + mNearOy
    );
    ctx.lineTo(win.x + win.w + 30, win.y + win.h);
    ctx.closePath();
    ctx.fill();

    // Distant twinkling Kyoto town lights along hillside base
    for (let i = 0; i < 18; i++) {
      const lx = win.x + ((i * 0.058 + 0.03) % 0.94) * win.w + mNearOx * 0.9;
      const ly = win.y + win.h * (0.69 + Math.sin(i * 2.3) * 0.035) + mNearOy;
      const tw = 0.45 + 0.55 * Math.sin(t * 1.5 + i * 1.7);
      ctx.fillStyle = rgbStr(theme.windowLightWarm, 0.48 * tw);
      ctx.beginPath();
      ctx.arc(lx, ly, 1.5 + (i % 2) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Yasaka 5-story Pagoda positioned cleanly in the open pane
    const pagodaFrac = L.isPortrait ? 0.72 : 0.53;
    this._drawPagoda(
      ctx,
      win.x + win.w * pagodaFrac + mNearOx,
      win.y + win.h * 0.69 + mNearOy,
      Math.min(win.w, win.h) * 0.165,
      theme
    );

    // 3. Authentic Sweeping Concave Kyoto Machiya Rooftops & Warm Lantern Windows
    this._drawKyotoMachiya(ctx, win, theme, px * -28, py * -10, t);

    // Classic Shinkai wet utility lines
    ctx.save();
    ctx.strokeStyle = rgbStr(theme.eavesColor, 0.5);
    ctx.lineWidth = 1.0;
    const wireOy = py * -11;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      const y1 = win.y + win.h * (0.33 + i * 0.04) + wireOy;
      const y2 = win.y + win.h * (0.41 + i * 0.045) + wireOy;
      ctx.moveTo(win.x - 10, y1);
      ctx.quadraticCurveTo(win.x + win.w * 0.48 + px * -18, y1 + win.h * 0.095, win.x + win.w + 10, y2);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Out-of-Focus Warm & Cool City Bokeh Orbs
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const bxOff = px * -24;
    const byOff = py * -10;
    for (const b of particles.bokeh) {
      const x = win.x + b.x * win.w + bxOff;
      // Bias slightly lower towards city street lights
      const y = win.y + (0.32 + b.y * 0.68) * win.h + byOff;
      const pulse = 0.78 + 0.22 * Math.sin(t * b.speed + b.phase);
      const col = theme.bokehPalette[b.colorIdx % theme.bokehPalette.length];
      const rad = b.r * (L.isPortrait ? 0.66 : 0.92);
      const grad = ctx.createRadialGradient(x, y, rad * 0.05, x, y, rad);
      grad.addColorStop(0, rgbStr(col, b.alpha * pulse * 0.95));
      grad.addColorStop(0.62, rgbStr(col, b.alpha * pulse * 0.42));
      grad.addColorStop(0.86, rgbStr(col, b.alpha * pulse * (b.ring ? 0.48 : 0.1)));
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Silky Tapered Falling Rain Streaks
    const rainA = Math.min(1, theme.rainIntensity);
    if (rainA > 0.06) {
      ctx.save();
      ctx.lineCap = "round";
      for (const r of particles.rainStreaks) {
        const rx = win.x + r.x * win.w;
        const ry = win.y + r.y * win.h;
        const ex = rx - r.len * 0.22;
        const ey = ry + r.len;
        const rg = ctx.createLinearGradient(rx, ry, ex, ey);
        rg.addColorStop(0, "rgba(255,255,255,0)");
        rg.addColorStop(0.65, rgbStr(theme.rainColor, r.alpha * rainA * 0.85));
        rg.addColorStop(1, rgbStr(theme.rainColor, r.alpha * rainA * 0.25));
        ctx.strokeStyle = rg;
        ctx.lineWidth = r.width * 0.85;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sakura petals in sakura-dusk
    if (theme.petalMode) {
      ctx.save();
      for (const p of particles.petals) {
        const x = win.x + p.x * win.w;
        const y = win.y + p.y * win.h;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.rot);
        ctx.fillStyle = "rgba(255, 212, 226, 0.82)";
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 6. Window Condensation & Sliding Glass Raindrops
    const edgeMist = ctx.createRadialGradient(
      win.x + win.w * 0.5, win.y + win.h * 0.48, win.w * 0.22,
      win.x + win.w * 0.5, win.y + win.h * 0.5, win.w * 0.66
    );
    edgeMist.addColorStop(0, "rgba(255,255,255,0)");
    edgeMist.addColorStop(1, rgbStr(theme.rainColor, 0.07 + theme.mistAlpha * 0.22));
    ctx.fillStyle = edgeMist;
    ctx.fillRect(win.x, win.y, win.w, win.h);

    // Subtle glass reflection sheen
    const sheen = ctx.createLinearGradient(win.x, win.y, win.x + win.w * 0.85, win.y + win.h * 0.9);
    sheen.addColorStop(0, "rgba(255,255,255,0.025)");
    sheen.addColorStop(0.42, "rgba(255,255,255,0.055)");
    sheen.addColorStop(0.47, "rgba(255,255,255,0.008)");
    sheen.addColorStop(1, rgbStr(theme.lampGlow, 0.05 * lampGlow));
    ctx.fillStyle = sheen;
    ctx.fillRect(win.x, win.y, win.w, win.h);

    // Sliding glass drops
    for (const d of particles.glassDrops) {
      const dx = win.x + d.x * win.w + px * -6;
      const dy = win.y + d.y * win.h + py * -3;
      const r = d.r * (L.isPortrait ? 0.82 : 0.96);

      if (d.trailLen > 2) {
        const tg = ctx.createLinearGradient(dx, dy - d.trailLen, dx, dy);
        tg.addColorStop(0, "rgba(255,255,255,0)");
        tg.addColorStop(1, rgbStr(theme.rainColor, 0.22));
        ctx.strokeStyle = tg;
        ctx.lineWidth = Math.max(0.75, r * 0.38);
        ctx.beginPath();
        ctx.moveTo(dx, dy - d.trailLen);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(8, 12, 20, 0.32)";
      ctx.beginPath();
      ctx.ellipse(dx + 0.5, dy + 0.9, r * 0.92, r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();

      const dg = ctx.createRadialGradient(dx - r * 0.25, dy + r * 0.25, r * 0.1, dx, dy, r * 1.1);
      dg.addColorStop(0, rgbStr(theme.windowLightWarm, 0.46));
      dg.addColorStop(0.55, rgbStr(theme.rainColor, 0.22));
      dg.addColorStop(1, "rgba(255,255,255,0.05)");
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(dx, dy, r * 0.9, r * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
      ctx.beginPath();
      ctx.arc(dx - r * 0.26, dy - r * 0.3, Math.max(0.65, r * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawPagoda(ctx, cx, baseY, height, theme) {
    ctx.save();
    // Subtle warm backlit mist behind pagoda
    const pg = ctx.createRadialGradient(cx, baseY - height * 0.45, 4, cx, baseY - height * 0.45, height * 0.85);
    pg.addColorStop(0, rgbStr(theme.cityGlow, 0.28));
    pg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(cx, baseY - height * 0.45, height * 0.85, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = rgbStr(theme.mountainNear, 0.98);
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const frac = i / tiers;
      const y = baseY - frac * height;
      const w = height * (0.44 - frac * 0.16);
      const th = height * 0.165;
      ctx.fillRect(cx - w * 0.35, y - th, w * 0.7, th);
      // Authentic upward-swept pagoda eaves
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.66, y - th + 1);
      ctx.quadraticCurveTo(cx - w * 0.22, y - th + 5, cx, y - th - 4);
      ctx.quadraticCurveTo(cx + w * 0.22, y - th + 5, cx + w * 0.66, y - th + 1);
      ctx.lineTo(cx + w * 0.48, y - th + 7);
      ctx.lineTo(cx - w * 0.48, y - th + 7);
      ctx.closePath();
      ctx.fill();

      if (i < 3) {
        ctx.fillStyle = rgbStr(theme.windowLightWarm, 0.58);
        ctx.fillRect(cx - 1.8, y - th + 6, 3.6, 2.5);
        ctx.fillStyle = rgbStr(theme.mountainNear, 0.98);
      }
    }
    ctx.fillRect(cx - 1, baseY - height - height * 0.24, 2, height * 0.26);
    ctx.restore();
  }

  _drawKyotoMachiya(ctx, win, theme, ox, oy, t) {
    ctx.save();
    const baseY = win.y + win.h;
    const houses = [
      { x: -0.04, w: 0.26, h: 0.24, roofH: 0.08, lit: true, lantern: true },
      { x: 0.18, w: 0.23, h: 0.19, roofH: 0.065, lit: true, lantern: false },
      { x: 0.38, w: 0.21, h: 0.15, roofH: 0.055, lit: false, lantern: false },
      { x: 0.55, w: 0.24, h: 0.21, roofH: 0.075, lit: true, lantern: true },
      { x: 0.75, w: 0.29, h: 0.26, roofH: 0.085, lit: true, lantern: true }
    ];

    for (let i = 0; i < houses.length; i++) {
      const h = houses[i];
      const hx = win.x + h.x * win.w + ox;
      const hw = h.w * win.w;
      const hh = h.h * win.h;
      const hy = baseY - hh + oy * 0.5;
      const rh = h.roofH * win.h;

      // Machiya timber wall silhouette
      ctx.fillStyle = rgbStr(theme.eavesColor, 0.97);
      ctx.fillRect(hx, hy, hw, hh + 30);

      // Authentic Japanese concave swept kawara roof (ridge at top, concave sweep to upturned eaves)
      const ridgeLeft = hx + hw * 0.22;
      const ridgeRight = hx + hw * 0.78;
      const ridgeY = hy - rh;
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.10, hy + 4);
      ctx.quadraticCurveTo(hx + hw * 0.12, hy - rh * 0.18, ridgeLeft, ridgeY);
      ctx.lineTo(ridgeRight, ridgeY);
      ctx.quadraticCurveTo(hx + hw * 0.88, hy - rh * 0.18, hx + hw * 1.10, hy + 4);
      ctx.lineTo(hx + hw * 1.02, hy + 8);
      ctx.lineTo(hx - hw * 0.02, hy + 8);
      ctx.closePath();
      ctx.fill();

      // Subtle rain-wet rim highlight along roof ridge and upturned eaves
      ctx.strokeStyle = rgbStr(theme.eavesRim, 0.38);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.09, hy + 3);
      ctx.quadraticCurveTo(hx + hw * 0.12, hy - rh * 0.19, ridgeLeft, ridgeY);
      ctx.lineTo(ridgeRight, ridgeY);
      ctx.quadraticCurveTo(hx + hw * 0.88, hy - rh * 0.19, hx + hw * 1.09, hy + 3);
      ctx.stroke();

      // Warm shoji lattice windows & hanging chochin lanterns
      if (h.lit) {
        const wy = hy + hh * 0.30;
        const ww = hw * 0.28;
        const wh = hh * 0.23;
        const wx = hx + hw * 0.36;
        const flicker = 0.9 + 0.1 * Math.sin(t * 1.3 + i * 2.1);

        const hg = ctx.createRadialGradient(wx + ww * 0.5, wy + wh * 0.5, 2, wx + ww * 0.5, wy + wh * 0.5, ww * 1.8);
        hg.addColorStop(0, rgbStr(theme.windowLightWarm, 0.45 * flicker));
        hg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(wx + ww * 0.5, wy + wh * 0.5, ww * 1.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = rgbStr(theme.windowLightWarm, 0.86 * flicker);
        roundRectPath(ctx, wx, wy, ww, wh, 2);
        ctx.fill();

        // Fine kumiko/shoji lattice
        ctx.strokeStyle = rgbStr(theme.eavesColor, 0.78);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(wx + ww * 0.33, wy); ctx.lineTo(wx + ww * 0.33, wy + wh);
        ctx.moveTo(wx + ww * 0.66, wy); ctx.lineTo(wx + ww * 0.66, wy + wh);
        ctx.moveTo(wx, wy + wh * 0.5); ctx.lineTo(wx + ww, wy + wh * 0.5);
        ctx.stroke();
      }

      if (h.lantern) {
        const lx = hx + hw * 0.14;
        const ly = hy + 16;
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 20);
        lg.addColorStop(0, "rgba(255, 168, 96, 0.9)");
        lg.addColorStop(0.5, "rgba(255, 132, 68, 0.28)");
        lg.addColorStop(1, "rgba(255, 120, 60, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffc785";
        ctx.beginPath();
        ctx.ellipse(lx, ly, 3.4, 5.0, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawWindowFrameAndDecor(ctx, L, t, theme, lampGlow, px, py) {
    const { win, s } = L;
    const frameW = L.isPortrait ? 13 : 18 * s;

    // Inner wooden mullions
    const mulColor = "#241914";
    const mulHighlight = rgbStr(theme.lampGlow, 0.22 * lampGlow + 0.06);

    const vCols = L.isPortrait ? [0.5] : [0.333, 0.666];
    for (const frac of vCols) {
      const mx = win.x + win.w * frac;
      ctx.fillStyle = mulColor;
      ctx.fillRect(mx - frameW * 0.28, win.y, frameW * 0.56, win.h);
      ctx.fillStyle = mulHighlight;
      ctx.fillRect(mx - frameW * 0.28, win.y, 1.8, win.h);
    }

    const hY = win.y + win.h * 0.62;
    ctx.fillStyle = mulColor;
    ctx.fillRect(win.x, hY - frameW * 0.24, win.w, frameW * 0.48);
    ctx.fillStyle = mulHighlight;
    ctx.fillRect(win.x, hY - frameW * 0.24, win.w, 1.8);

    // Soft sheer linen curtains framing outer left & right window edges
    const curtainW = L.isPortrait ? 22 : 44 * s;
    const breeze = Math.sin(t * 0.75) * 3.5 * s;
    const drawCurtain = (side) => {
      ctx.save();
      const x0 = side < 0 ? win.x - 2 : win.x + win.w + 2;
      const dir = side < 0 ? 1 : -1;
      const cg = ctx.createLinearGradient(x0, win.y, x0 + dir * curtainW, win.y);
      cg.addColorStop(0, "rgba(38, 30, 27, 0.88)");
      cg.addColorStop(0.55, "rgba(62, 50, 44, 0.52)");
      cg.addColorStop(1, "rgba(92, 78, 68, 0.04)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(x0, win.y);
      ctx.lineTo(x0 + dir * curtainW * 0.88, win.y);
      ctx.bezierCurveTo(
        x0 + dir * (curtainW * 0.62 + breeze), win.y + win.h * 0.35,
        x0 + dir * (curtainW * 1.05 - breeze * 0.7), win.y + win.h * 0.72,
        x0 + dir * (curtainW * 0.72 + breeze * 0.5), win.y + win.h
      );
      ctx.lineTo(x0, win.y + win.h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawCurtain(-1);
    drawCurtain(1);

    // Outer wooden window frame
    ctx.strokeStyle = "#221712";
    ctx.lineWidth = frameW;
    roundRectPath(ctx, win.x - frameW * 0.35, win.y - frameW * 0.35, win.w + frameW * 0.7, win.h + frameW * 0.7, 8);
    ctx.stroke();

    ctx.strokeStyle = rgbStr(theme.lampGlow, 0.26 * lampGlow + 0.08);
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, win.x + 1, win.y + 1, win.w - 2, win.h - 2, 5);
    ctx.stroke();

    // Wooden Window Sill
    const sillY = win.y + win.h + frameW * 0.12;
    const sillGrad = ctx.createLinearGradient(0, sillY, 0, sillY + 18 * s);
    sillGrad.addColorStop(0, "#463125");
    sillGrad.addColorStop(0.35, "#332219");
    sillGrad.addColorStop(1, "#1c120d");
    ctx.fillStyle = sillGrad;
    roundRectPath(ctx, win.x - frameW * 1.1, sillY, win.w + frameW * 2.2, 16 * s, 4);
    ctx.fill();
    ctx.fillStyle = rgbStr(theme.ambientCool, 0.24);
    ctx.fillRect(win.x - frameW, sillY + 1, win.w + frameW * 2, 2);

    // Warm fairy lights draped gently along upper cornice
    ctx.save();
    const bulbCount = L.isPortrait ? 5 : 7;
    ctx.strokeStyle = "rgba(40, 30, 26, 0.72)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(win.x + 6, win.y + 6);
    for (let i = 1; i <= bulbCount; i++) {
      const frac = i / (bulbCount + 1);
      const bx = win.x + win.w * frac;
      const sag = Math.sin(frac * Math.PI) * (L.isPortrait ? 18 : 26 * s);
      ctx.lineTo(bx, win.y + 8 + sag);
    }
    ctx.lineTo(win.x + win.w - 6, win.y + 6);
    ctx.stroke();

    for (let i = 1; i <= bulbCount; i++) {
      const frac = i / (bulbCount + 1);
      const bx = win.x + win.w * frac;
      const sag = Math.sin(frac * Math.PI) * (L.isPortrait ? 18 : 26 * s);
      const by = win.y + 10 + sag;
      const tw = 0.75 + 0.25 * Math.sin(t * 1.8 + i * 1.3);
      const bg = ctx.createRadialGradient(bx, by, 1, bx, by, 17 * s);
      bg.addColorStop(0, `rgba(255, 224, 162, ${0.78 * tw})`);
      bg.addColorStop(0.45, `rgba(255, 184, 108, ${0.24 * tw})`);
      bg.addColorStop(1, "rgba(255, 184, 108, 0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, 17 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff1d0";
      ctx.beginPath();
      ctx.arc(bx, by, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Swaying Potted Fiddle-Leaf Plant on Left Window Corner
    this._drawSwayingPlant(
      ctx,
      win.x + (L.isPortrait ? 24 : 36 * s) + px * 4,
      sillY + 4,
      L.isPortrait ? 0.72 : 1.0 * s,
      t,
      theme,
      lampGlow
    );
  }

  _drawSwayingPlant(ctx, baseX, baseY, scale, t, theme, lampGlow) {
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(8, 6, 5, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    const leaves = [
      { ang: -0.95, len: 92, w: 28, c: "#1d382c", phase: 0.0 },
      { ang: -0.52, len: 118, w: 32, c: "#244736", phase: 0.9 },
      { ang: -0.15, len: 105, w: 27, c: "#2d5641", phase: 1.7 },
      { ang: 0.25, len: 88, w: 26, c: "#214031", phase: 2.5 },
      { ang: 0.62, len: 74, w: 22, c: "#193026", phase: 3.1 }
    ];

    for (const lf of leaves) {
      const sway = Math.sin(t * 0.85 + lf.phase) * 0.045;
      ctx.save();
      ctx.translate(0, -34);
      ctx.rotate(lf.ang + sway);

      ctx.strokeStyle = "#2b4a36";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(4, -lf.len * 0.45, 0, -lf.len * 0.85);
      ctx.stroke();

      ctx.fillStyle = lf.c;
      ctx.beginPath();
      ctx.moveTo(0, -lf.len * 0.28);
      ctx.bezierCurveTo(-lf.w, -lf.len * 0.48, -lf.w * 0.82, -lf.len * 0.92, 0, -lf.len);
      ctx.bezierCurveTo(lf.w * 0.82, -lf.len * 0.92, lf.w, -lf.len * 0.48, 0, -lf.len * 0.28);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = rgbStr(theme.lampGlow, 0.26 * lampGlow + 0.08);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -lf.len * 0.28);
      ctx.bezierCurveTo(lf.w * 0.85, -lf.len * 0.48, lf.w * 0.72, -lf.len * 0.9, 0, -lf.len);
      ctx.stroke();

      ctx.strokeStyle = "rgba(180, 215, 185, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -lf.len * 0.3);
      ctx.lineTo(0, -lf.len * 0.92);
      ctx.stroke();

      ctx.restore();
    }

    const potGrad = ctx.createLinearGradient(-24, -40, 24, -40);
    potGrad.addColorStop(0, "#7c4532");
    potGrad.addColorStop(0.5, "#a65e44");
    potGrad.addColorStop(1, "#5c3022");
    ctx.fillStyle = potGrad;
    ctx.beginPath();
    ctx.moveTo(-22, -38);
    ctx.lineTo(22, -38);
    ctx.lineTo(17, 0);
    ctx.lineTo(-17, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#b56a4e";
    roundRectPath(ctx, -25, -44, 50, 9, 4);
    ctx.fill();

    ctx.restore();
  }

  _drawDeskSurface(ctx, L, theme, lampGlow, px, py) {
    const { w, h, deskTopY, deskH, lamp } = L;

    ctx.fillStyle = "rgba(8, 5, 4, 0.55)";
    ctx.fillRect(0, deskTopY - 8, w, 12);

    const deskGrad = ctx.createLinearGradient(0, deskTopY, 0, h);
    deskGrad.addColorStop(0, rgbStr(theme.deskTint, 1));
    deskGrad.addColorStop(0.45, "#2b1c14");
    deskGrad.addColorStop(1, "#180f0b");
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, deskTopY, w, deskH);

    if (this.woodPattern) {
      ctx.save();
      ctx.translate(px * 8, deskTopY + py * 3);
      ctx.fillStyle = this.woodPattern;
      ctx.fillRect(-20, 0, w + 40, deskH);
      ctx.restore();
    }

    ctx.fillStyle = rgbStr(theme.ambientCool, 0.24);
    ctx.fillRect(0, deskTopY, w, 2.5);

    // Glossy rainy-window reflection on walnut wood
    const winRef = ctx.createLinearGradient(0, deskTopY, 0, deskTopY + deskH * 0.55);
    winRef.addColorStop(0, rgbStr(theme.ambientCool, 0.16));
    winRef.addColorStop(0.6, rgbStr(theme.cityGlow, 0.06));
    winRef.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = winRef;
    ctx.fillRect(L.win.x, deskTopY, L.win.w, deskH * 0.55);

    // Woven Linen Desk Mat (sits cleanly above bottom capsule dock)
    if (!L.isPortrait) {
      const matX = w * 0.275;
      const matY = deskTopY + deskH * 0.23;
      const matW = w * 0.445;
      const matH = deskH * 0.52;
      ctx.fillStyle = "rgba(24, 20, 18, 0.58)";
      roundRectPath(ctx, matX, matY, matW, matH, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 226, 192, 0.09)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Warm golden honey light pool on desk surface
    if (lampGlow > 0.02) {
      const poolX = lamp.x + (L.isPortrait ? 58 : 138) * L.s;
      const poolY = deskTopY + deskH * 0.32;
      const poolRx = (L.isPortrait ? 220 : 450) * L.s;
      const pool = ctx.createRadialGradient(poolX, poolY, 15, poolX, poolY, poolRx);
      pool.addColorStop(0, rgbStr(theme.lampGlow, 0.38 * lampGlow));
      pool.addColorStop(0.45, rgbStr(theme.lampGlow, 0.15 * lampGlow));
      pool.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = pool;
      ctx.fillRect(0, deskTopY, w, deskH);
      ctx.restore();
    }
  }

  _drawFlipClock(ctx, L, t, state, theme, lampGlow) {
    const { x, y, scale } = L.clock;
    const isHovered = state.hoveredItem === "clock";
    const digits = formatClockDigits(state.pomodoro, new Date());

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(6, 4, 3, 0.55)";
    roundRectPath(ctx, -58, -4, 116, 24, 10);
    ctx.fill();

    if (isHovered) {
      ctx.strokeStyle = "rgba(255, 214, 150, 0.65)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, -60, -56, 120, 66, 12);
      ctx.stroke();
    }

    const bodyGrad = ctx.createLinearGradient(0, -54, 0, 8);
    bodyGrad.addColorStop(0, "#5c3f2e");
    bodyGrad.addColorStop(0.5, "#3e291d");
    bodyGrad.addColorStop(1, "#261810");
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, -56, -52, 112, 60, 10);
    ctx.fill();

    ctx.fillStyle = rgbStr(theme.lampGlow, 0.25 * lampGlow + 0.1);
    roundRectPath(ctx, -52, -51, 104, 2.5, 2);
    ctx.fill();

    const cardW = 44;
    const cardH = 44;
    const cards = [
      { cx: -48, val: digits.left },
      { cx: 4, val: digits.right }
    ];
    for (const c of cards) {
      ctx.fillStyle = "#19181a";
      roundRectPath(ctx, c.cx, -44, cardW, cardH, 6);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.045)";
      roundRectPath(ctx, c.cx + 1, -43, cardW - 2, cardH * 0.48, 5);
      ctx.fill();

      ctx.fillStyle = digits.isPomodoro ? "#f7cfa0" : "#efe8dc";
      ctx.font = "600 25px 'SF Mono', 'JetBrains Mono', ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.val, c.cx + cardW * 0.5, -21.5);

      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(c.cx, -22.5, cardW, 1.8);
    }

    const blink = Math.sin(t * 3.1) > -0.2 ? 0.9 : 0.35;
    ctx.fillStyle = digits.isPomodoro ? `rgba(245, 168, 96, ${blink})` : `rgba(235, 220, 200, ${blink * 0.6})`;
    ctx.beginPath();
    ctx.arc(0, -28, 1.8, 0, Math.PI * 2);
    ctx.arc(0, -16, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#b58d52";
    roundRectPath(ctx, -44, 7, 14, 4, 2);
    ctx.fill();
    roundRectPath(ctx, 30, 7, 14, 4, 2);
    ctx.fill();

    ctx.restore();

    this.hitboxes.push({
      id: "clock",
      label: state.pomodoro.active
        ? (state.pomodoro.running ? "番茄专注中 · 点击暂停" : "番茄已暂停 · 点击继续")
        : "翻页时钟 · 点击开启 25 分钟番茄钟",
      x: x - 62 * scale,
      y: y - 58 * scale,
      w: 124 * scale,
      h: 72 * scale
    });
  }

  _drawTurntable(ctx, L, t, state, theme, lampGlow) {
    const { x, y, scale } = L.vinyl;
    const isHovered = state.hoveredItem === "vinyl";

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(6, 4, 3, 0.58)";
    roundRectPath(ctx, -98, -36, 198, 114, 14);
    ctx.fill();

    if (isHovered) {
      ctx.strokeStyle = "rgba(255, 214, 150, 0.62)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, -100, -52, 200, 118, 14);
      ctx.stroke();
    }

    ctx.fillStyle = "#2b1b12";
    roundRectPath(ctx, -96, -34, 192, 98, 12);
    ctx.fill();

    const plinthGrad = ctx.createLinearGradient(-96, -48, 96, 52);
    plinthGrad.addColorStop(0, "#664530");
    plinthGrad.addColorStop(0.55, "#4c3222");
    plinthGrad.addColorStop(1, "#372216");
    ctx.fillStyle = plinthGrad;
    roundRectPath(ctx, -96, -48, 192, 98, 12);
    ctx.fill();

    ctx.fillStyle = "rgba(22, 18, 16, 0.35)";
    roundRectPath(ctx, -88, -42, 176, 86, 8);
    ctx.fill();

    const cx = -14;
    const cy = 1;
    const rx = 56;
    const ry = 36;

    ctx.fillStyle = "#9c968e";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, rx + 3, ry + 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#141316";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
    ctx.lineWidth = 0.8;
    for (let r = 0.42; r <= 0.92; r += 0.11) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * r, ry * r, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.rotate(state.vinylAngle * 0.35);
    const sheen = ctx.createLinearGradient(-rx, -rx, rx, rx);
    sheen.addColorStop(0, "rgba(255,255,255,0)");
    sheen.addColorStop(0.45, "rgba(255,232,198,0.12)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.2)");
    sheen.addColorStop(0.55, "rgba(255,232,198,0.12)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(0, 0, rx - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#c96e4b";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.31, ry * 0.31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2dec0";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.15, ry * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d9cfc2";
    ctx.beginPath();
    ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
    ctx.fill();

    const pivX = 64;
    const pivY = -22;
    ctx.fillStyle = "#3a3532";
    ctx.beginPath();
    ctx.ellipse(pivX, pivY, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#cbb799";
    ctx.beginPath();
    ctx.ellipse(pivX, pivY - 2, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const armSwing = state.tonearmProgress;
    const armAngle = -0.15 + armSwing * 0.42 + (state.vinylPlaying ? Math.sin(t * 2.2) * 0.008 : 0);
    ctx.save();
    ctx.translate(pivX, pivY - 2);
    ctx.rotate(armAngle);
    ctx.strokeStyle = "#d8cec0";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8, 28, -24, 48);
    ctx.stroke();
    ctx.fillStyle = "#2b2522";
    roundRectPath(ctx, -30, 44, 11, 7, 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = state.vinylPlaying ? "#f5b870" : "#5e4c42";
    ctx.beginPath();
    ctx.arc(68, 28, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b89662";
    ctx.beginPath();
    ctx.arc(54, 28, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    this.hitboxes.push({
      id: "vinyl",
      label: "黑胶唱机 · 点击切换 Lo-Fi 暖和弦",
      x: x - 98 * scale,
      y: y - 50 * scale,
      w: 196 * scale,
      h: 112 * scale
    });
  }

  _drawKeyboard(ctx, L, t, state, theme, particles, lampGlow) {
    const { x, y, scale } = L.keyboard;
    const isHovered = state.hoveredItem === "keyboard";

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    if (state.keyGlowPulse > 0.01) {
      const kg = ctx.createRadialGradient(0, 6, 10, 0, 6, 150);
      kg.addColorStop(0, rgbStr(theme.lampGlow, 0.35 * state.keyGlowPulse));
      kg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.ellipse(0, 6, 150, 56, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(6, 4, 3, 0.56)";
    roundRectPath(ctx, -124, -22, 248, 72, 12);
    ctx.fill();

    if (isHovered) {
      ctx.strokeStyle = "rgba(255, 214, 150, 0.6)";
      ctx.lineWidth = 2;
      roundRectPath(ctx, -126, -34, 252, 76, 12);
      ctx.stroke();
    }

    ctx.fillStyle = "#2d1d14";
    roundRectPath(ctx, -122, -24, 244, 66, 10);
    ctx.fill();
    const caseGrad = ctx.createLinearGradient(-122, -32, 122, 34);
    caseGrad.addColorStop(0, "#684833");
    caseGrad.addColorStop(0.5, "#4f3525");
    caseGrad.addColorStop(1, "#382418");
    ctx.fillStyle = caseGrad;
    roundRectPath(ctx, -122, -32, 244, 64, 10);
    ctx.fill();

    ctx.fillStyle = "#1d1714";
    roundRectPath(ctx, -114, -26, 228, 52, 6);
    ctx.fill();

    const rows = [
      { y: -23, keys: 12 },
      { y: -11, keys: 12 },
      { y: 1, keys: 11 },
      { y: 13, keys: 8, isBottom: true }
    ];

    let keyCounter = 0;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const padX = -110;
      const totalW = 220;
      const gap = 3;

      if (row.isBottom) {
        const specs = [
          { w: 22, c: "#6b7369" },
          { w: 20, c: "#6b7369" },
          { w: 20, c: "#6b7369" },
          { w: 82, c: "#e8dfd0" },
          { w: 18, c: "#6b7369" },
          { w: 18, c: "#6b7369" },
          { w: 19, c: "#6b7369" }
        ];
        let cx = padX;
        for (const sp of specs) {
          const pressed = state.keyRippleTimer > 0.35 && state.lastPressedKeyIndex === keyCounter;
          this._drawKeycap(ctx, cx, row.y + (pressed ? 1.8 : 0), sp.w, 10, sp.c, pressed);
          cx += sp.w + gap;
          keyCounter++;
        }
      } else {
        const kw = (totalW - gap * (row.keys - 1)) / row.keys;
        for (let k = 0; k < row.keys; k++) {
          const kx = padX + k * (kw + gap);
          let col = "#e6ddce";
          if (r === 0 && k === 0) col = "#c7684b";
          else if (r === 2 && k === row.keys - 1) col = "#c7684b";
          else if (k === 0 || k === row.keys - 1) col = "#6b7369";
          const pressed = state.keyRippleTimer > 0.35 && state.lastPressedKeyIndex === keyCounter;
          this._drawKeycap(ctx, kx, row.y + (pressed ? 1.8 : 0), kw, 9.5, col, pressed);
          keyCounter++;
        }
      }
    }

    for (const rp of particles.keyRipples) {
      const prog = rp.life / rp.maxLife;
      const rad = rp.maxR * prog;
      const alpha = (1 - prog) * 0.55;
      ctx.strokeStyle = rgbStr(theme.lampGlow, alpha);
      ctx.lineWidth = 2 * (1 - prog * 0.6);
      ctx.beginPath();
      ctx.ellipse(0, 0, rad * 1.4, rad * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    this.hitboxes.push({
      id: "keyboard",
      label: "柔和机械键盘 · 点击或按键听木质麻将音",
      x: x - 124 * scale,
      y: y - 34 * scale,
      w: 248 * scale,
      h: 76 * scale
    });
  }

  _drawKeycap(ctx, x, y, w, h, color, pressed) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    roundRectPath(ctx, x, y + 1.5, w, h, 2.5);
    ctx.fill();
    ctx.fillStyle = pressed ? "#ffdba8" : color;
    roundRectPath(ctx, x, y, w, h - 1, 2.5);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(x + 2, y + 1, w - 4, 1.4);
  }

  _drawCoffeeMug(ctx, L, t, state, theme, particles, lampGlow) {
    const { x, y, scale } = L.coffee;
    const isHovered = state.hoveredItem === "coffee";

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(6, 4, 3, 0.48)";
    ctx.beginPath();
    ctx.ellipse(2, 16, 36, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#8a6242";
    ctx.beginPath();
    ctx.ellipse(0, 13, 33, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 224, 180, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Tiny brushed brass stir spoon resting beside coaster
    ctx.strokeStyle = "#c8a363";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(28, 17);
    ctx.lineTo(48, 22);
    ctx.stroke();
    ctx.fillStyle = "#d8b474";
    ctx.beginPath();
    ctx.ellipse(50, 22.5, 5, 2.6, 0.25, 0, Math.PI * 2);
    ctx.fill();

    if (isHovered) {
      ctx.strokeStyle = "rgba(255, 214, 150, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 13, 37, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = "#dfd4c3";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(23, -10, 11, -Math.PI * 0.45, Math.PI * 0.48);
    ctx.stroke();

    const mugGrad = ctx.createLinearGradient(-24, -30, 26, -30);
    mugGrad.addColorStop(0, "#f2e8d8");
    mugGrad.addColorStop(0.55, "#dfd2bf");
    mugGrad.addColorStop(1, "#a99885");
    ctx.fillStyle = mugGrad;
    ctx.beginPath();
    ctx.moveTo(-24, -28);
    ctx.lineTo(24, -28);
    ctx.quadraticCurveTo(23, 8, 17, 11);
    ctx.quadraticCurveTo(0, 15, -17, 11);
    ctx.quadraticCurveTo(-23, 8, -24, -28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(105, 80, 62, 0.35)";
    const speckles = [[-12, -14], [-4, -4], [8, -16], [11, 2], [-9, 4], [2, -11]];
    for (const [sx, sy] of speckles) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(166, 98, 70, 0.62)";
    ctx.beginPath();
    ctx.moveTo(-21, 1);
    ctx.quadraticCurveTo(0, 6, 21, 1);
    ctx.lineTo(17, 11);
    ctx.quadraticCurveTo(0, 15, -17, 11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#efe6d8";
    ctx.beginPath();
    ctx.ellipse(0, -28, 24, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#2b170e";
    ctx.beginPath();
    ctx.ellipse(0, -27, 20.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rgbStr(theme.lampGlow, 0.45 * lampGlow + 0.15);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-5, -26, 9, Math.PI * 1.15, Math.PI * 1.78);
    ctx.stroke();

    // Graceful translucent curling steam ribbons + soft puffs
    const boost = state.coffeeSteamBoost > 0 ? 1.5 : 1.0;
    for (let r = 0; r < 2; r++) {
      const phase = t * 1.2 + r * 2.4;
      const sx0 = (r === 0 ? -5 : 6);
      const rg = ctx.createLinearGradient(0, -32, 0, -108 * boost);
      rg.addColorStop(0, `rgba(255, 246, 234, ${0.18 + 0.08 * lampGlow})`);
      rg.addColorStop(0.6, `rgba(255, 246, 234, ${0.08 + 0.04 * lampGlow})`);
      rg.addColorStop(1, "rgba(255, 246, 234, 0)");
      ctx.strokeStyle = rg;
      ctx.lineWidth = 3.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sx0, -32);
      ctx.bezierCurveTo(
        sx0 + Math.sin(phase) * 10, -56 * boost,
        sx0 - Math.cos(phase * 0.9) * 12, -80 * boost,
        sx0 + Math.sin(phase * 0.7) * 9, -105 * boost
      );
      ctx.stroke();
    }

    for (const s of particles.steam) {
      const a = s.age;
      const sx = s.offsetX + Math.sin(a * s.swayFreq * Math.PI + s.phase) * s.swayAmp * a;
      const sy = -34 - a * (78 * boost);
      const rad = s.radius * (0.65 + a * 1.35);
      const alpha = Math.sin(a * Math.PI) * (0.12 + 0.07 * lampGlow) * Math.min(1.4, boost);

      const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, rad);
      sg.addColorStop(0, `rgba(255, 246, 234, ${alpha.toFixed(3)})`);
      sg.addColorStop(1, "rgba(255, 246, 234, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    this.hitboxes.push({
      id: "coffee",
      label: "手冲陶瓷咖啡 · 点击续杯",
      x: x - 36 * scale,
      y: y - 48 * scale,
      w: 76 * scale,
      h: 72 * scale
    });
  }

  _drawSleepingCat(ctx, L, t, state, theme, lampGlow) {
    const { x, y, scale } = L.cat;
    const isHovered = state.hoveredItem === "cat";
    const happy = state.catHappyTimer > 0;
    const breath = Math.sin(t * 1.42) * 0.5 + 0.5;
    const breathScaleY = 1 + breath * 0.045;
    const breathScaleX = 1 - breath * 0.015;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(8, 5, 4, 0.52)";
    ctx.beginPath();
    ctx.ellipse(2, 22, 82, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    const padGrad = ctx.createLinearGradient(-78, -6, 78, 34);
    padGrad.addColorStop(0, "#684e44");
    padGrad.addColorStop(0.5, "#503b33");
    padGrad.addColorStop(1, "#362722");
    ctx.fillStyle = padGrad;
    ctx.beginPath();
    ctx.ellipse(0, 17, 78, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isHovered) {
      ctx.strokeStyle = "rgba(255, 206, 148, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 17, 81, 28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fluffy Curled Tail
    const wagFreq = happy ? 5.5 : 1.1;
    const wagAmp = happy ? 0.22 : 0.06;
    const tailWag = Math.sin(t * wagFreq) * wagAmp;
    ctx.save();
    ctx.translate(46, 8);
    ctx.rotate(tailWag);
    ctx.strokeStyle = "#d9823b";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(22, -4, 24, 18, -4, 20);
    ctx.stroke();
    ctx.strokeStyle = "#a6551e";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(14, 1);
    ctx.lineTo(18, 7);
    ctx.moveTo(12, 13);
    ctx.lineTo(16, 19);
    ctx.stroke();
    ctx.restore();

    // Breathing Curled Orange Tabby Body
    ctx.save();
    ctx.translate(0, 14);
    ctx.scale(breathScaleX, breathScaleY);
    ctx.translate(0, -14);

    const bodyGrad = ctx.createRadialGradient(-8, -20, 8, 4, 2, 64);
    bodyGrad.addColorStop(0, "#f5aa5c");
    bodyGrad.addColorStop(0.55, "#de843b");
    bodyGrad.addColorStop(1, "#a8561f");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(6, -1, 56, 33, -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Smooth organic tapered tabby tiger stripes curving over the back
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(6, -1, 55, 32, -0.05, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "rgba(154, 68, 22, 0.52)";
    ctx.lineCap = "round";
    const stripeXs = [-6, 10, 26, 40];
    stripeXs.forEach((sx, idx) => {
      ctx.lineWidth = idx === 1 || idx === 2 ? 5.2 : 4.2;
      ctx.beginPath();
      ctx.moveTo(sx - 4, -34);
      ctx.quadraticCurveTo(sx + 6, -16, sx + 1, -2);
      ctx.stroke();
    });
    ctx.restore();

    // Warm rim light along cat's back
    if (lampGlow > 0.05) {
      ctx.strokeStyle = rgbStr(theme.lampGlow, 0.36 * lampGlow);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(4, -2, 54, 31, -0.05, Math.PI * 1.12, Math.PI * 1.72);
      ctx.stroke();
    }

    // Tucked Cream Paws
    ctx.fillStyle = "#fae7cf";
    ctx.beginPath();
    ctx.ellipse(-28, 16, 12, 7.5, 0.15, 0, Math.PI * 2);
    ctx.ellipse(-10, 19, 11, 7, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Cute Head resting near paws
    ctx.save();
    ctx.translate(-32, -3);
    ctx.rotate(happy ? -0.08 : -0.02);

    const drawEar = (ex, ey, rot) => {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(rot);
      ctx.fillStyle = "#df853b";
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.quadraticCurveTo(0, -16, 9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f2b2a0";
      ctx.beginPath();
      ctx.moveTo(-4.5, 4);
      ctx.quadraticCurveTo(0, -8, 4.5, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawEar(-12, -16, -0.35);
    drawEar(11, -17, 0.3);

    const headGrad = ctx.createRadialGradient(-4, -8, 4, 0, 0, 28);
    headGrad.addColorStop(0, "#f8b870");
    headGrad.addColorStop(0.65, "#e0883e");
    headGrad.addColorStop(1, "#b45e23");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#faebd7";
    ctx.beginPath();
    ctx.ellipse(0, 8, 12, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(148, 66, 20, 0.62)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -14); ctx.lineTo(-4, -7);
    ctx.moveTo(0, -15); ctx.lineTo(0, -6);
    ctx.moveTo(5, -14); ctx.lineTo(4, -7);
    ctx.stroke();

    ctx.strokeStyle = "#4d2a16";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    if (happy) {
      ctx.beginPath();
      ctx.arc(-8, 1, 4.2, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, 1, 4.2, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = "rgba(242, 128, 122, 0.45)";
      ctx.beginPath();
      ctx.ellipse(-13, 5, 4.5, 2.6, 0, 0, Math.PI * 2);
      ctx.ellipse(13, 5, 4.5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-8, -1, 4.2, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, -1, 4.2, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }

    ctx.fillStyle = "#e88b88";
    ctx.beginPath();
    ctx.arc(0, 5.5, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 240, 224, 0.65)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, 5); ctx.lineTo(-27, 3);
    ctx.moveTo(-14, 8); ctx.lineTo(-26, 9);
    ctx.moveTo(14, 5); ctx.lineTo(27, 3);
    ctx.moveTo(14, 8); ctx.lineTo(26, 9);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    ctx.restore();

    this.hitboxes.push({
      id: "cat",
      label: "打盹橘猫 · 点击轻抚摸它",
      x: x - 78 * scale,
      y: y - 42 * scale,
      w: 156 * scale,
      h: 84 * scale
    });
  }

  _drawDeskLamp(ctx, L, t, state, theme, lampGlow) {
    const { x, y, scale } = L.lamp;
    const isHovered = state.hoveredItem === "lamp";

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = "rgba(6, 4, 3, 0.6)";
    ctx.beginPath();
    ctx.ellipse(2, 16, 42, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    const baseGrad = ctx.createLinearGradient(-36, 0, 36, 0);
    baseGrad.addColorStop(0, "#75582f");
    baseGrad.addColorStop(0.35, "#d4b072");
    baseGrad.addColorStop(0.65, "#b38c4c");
    baseGrad.addColorStop(1, "#5c4220");
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.ellipse(0, 11, 36, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 5, 28, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#b89352";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(-18, -72, -10, -154, 48, -154);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 240, 200, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.bezierCurveTo(-19, -72, -11, -155, 46, -155);
    ctx.stroke();

    const chainSway = Math.sin(t * 1.3) * 1.2;
    ctx.strokeStyle = "#c8a363";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(46, -108);
    ctx.lineTo(46 + chainSway, -76);
    ctx.stroke();
    ctx.fillStyle = "#e0bc78";
    ctx.beginPath();
    ctx.arc(46 + chainSway, -74, 3.2, 0, Math.PI * 2);
    ctx.fill();

    const shadeX = 52;
    const shadeY = -148;
    const breathe = 0.94 + 0.06 * Math.sin(t * 1.6);

    if (isHovered) {
      ctx.strokeStyle = "rgba(255, 220, 155, 0.72)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(shadeX - 32, shadeY - 4);
      ctx.lineTo(shadeX + 32, shadeY - 4);
      ctx.lineTo(shadeX + 56, shadeY + 46);
      ctx.lineTo(shadeX - 56, shadeY + 46);
      ctx.closePath();
      ctx.stroke();
    }

    if (lampGlow > 0.02) {
      const inner = ctx.createRadialGradient(shadeX, shadeY + 40, 4, shadeX, shadeY + 42, 76);
      inner.addColorStop(0, `rgba(255, 238, 190, ${0.94 * lampGlow * breathe})`);
      inner.addColorStop(0.48, rgbStr(theme.lampGlow, 0.36 * lampGlow * breathe));
      inner.addColorStop(1, "rgba(255, 198, 122, 0)");
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(shadeX, shadeY + 42, 76, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = lampGlow > 0.1 ? "#ffdf9e" : "#4a3e35";
    ctx.beginPath();
    ctx.ellipse(shadeX, shadeY + 42, 52, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    const shadeGrad = ctx.createLinearGradient(shadeX - 50, shadeY, shadeX + 50, shadeY + 42);
    if (lampGlow > 0.1) {
      shadeGrad.addColorStop(0, "#f5d7a4");
      shadeGrad.addColorStop(0.5, "#ffe8be");
      shadeGrad.addColorStop(1, "#cfa36b");
    } else {
      shadeGrad.addColorStop(0, "#8f8072");
      shadeGrad.addColorStop(0.5, "#aba092");
      shadeGrad.addColorStop(1, "#63564c");
    }
    ctx.fillStyle = shadeGrad;
    ctx.beginPath();
    ctx.moveTo(shadeX - 28, shadeY);
    ctx.lineTo(shadeX + 28, shadeY);
    ctx.lineTo(shadeX + 52, shadeY + 42);
    ctx.quadraticCurveTo(shadeX, shadeY + 50, shadeX - 52, shadeY + 42);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = lampGlow > 0.1 ? "rgba(165, 108, 52, 0.34)" : "rgba(42, 34, 28, 0.34)";
    ctx.lineWidth = 1.4;
    for (let i = -4; i <= 4; i++) {
      const f = i / 4.5;
      ctx.beginPath();
      ctx.moveTo(shadeX + f * 25, shadeY + 1);
      ctx.lineTo(shadeX + f * 48, shadeY + 43);
      ctx.stroke();
    }

    ctx.fillStyle = "#c9a360";
    ctx.beginPath();
    ctx.ellipse(shadeX, shadeY, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(shadeX, shadeY - 5, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    this.hitboxes.push({
      id: "lamp",
      label: state.lampOn ? "复古百褶台灯 · 点击关灯" : "复古百褶台灯 · 点击开灯",
      x: x - 34 * scale,
      y: y - 165 * scale,
      w: 145 * scale,
      h: 185 * scale
    });
  }

  _drawLampBeamAndDust(ctx, L, t, theme, particles, lampGlow) {
    const { x, y, scale } = L.lamp;
    const bx = x + 52 * scale;
    const by = y - 106 * scale;
    const breathe = 0.94 + 0.06 * Math.sin(t * 1.6);

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    // Soft feathered volumetric atmosphere (layered radial blooms -> zero harsh straight polygon edges!)
    const coneH = (L.isPortrait ? 310 : 410) * scale;
    const coneSpread = (L.isPortrait ? 210 : 350) * scale;

    const layers = [
      { cx: bx + 8 * scale, cy: by + 24 * scale, r: 125 * scale, a: 0.24 },
      { cx: bx + 28 * scale, cy: by + 115 * scale, r: 215 * scale, a: 0.14 },
      { cx: bx + 55 * scale, cy: by + 215 * scale, r: 300 * scale, a: 0.09 }
    ];
    for (const ly of layers) {
      const g = ctx.createRadialGradient(ly.cx, ly.cy, 8, ly.cx, ly.cy, ly.r);
      g.addColorStop(0, rgbStr(theme.lampGlow, ly.a * lampGlow * breathe));
      g.addColorStop(0.55, rgbStr(theme.lampGlow, ly.a * 0.42 * lampGlow * breathe));
      g.addColorStop(1, "rgba(255, 198, 122, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ly.cx, ly.cy, ly.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating illuminated dust motes gently drifting in the warm air
    for (const m of particles.dustMotes) {
      const mx = bx - coneSpread * 0.35 + m.x * coneSpread * 1.15;
      const my = by + 14 + m.y * (coneH * 0.72);
      const twinkle = 0.45 + 0.55 * Math.sin(t * 1.6 + m.phase);
      ctx.fillStyle = rgbStr(theme.lampGlow, m.alpha * twinkle * lampGlow * 0.65);
      ctx.beginPath();
      ctx.arc(mx, my, m.r * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawInteractiveParticles(ctx, particles) {
    for (const h of particles.hearts) {
      const prog = h.life / h.maxLife;
      const alpha = Math.sin(prog * Math.PI) * 0.92;
      const sz = h.size * (0.7 + prog * 0.4);
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.fillStyle = `rgba(255, 148, 142, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, sz * 0.35);
      ctx.bezierCurveTo(-sz, -sz * 0.35, -sz * 0.55, -sz, 0, -sz * 0.35);
      ctx.bezierCurveTo(sz * 0.55, -sz, sz, -sz * 0.35, 0, sz * 0.35);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.font = "600 17px serif";
    ctx.textAlign = "center";
    for (const n of particles.musicNotes) {
      const prog = n.life / n.maxLife;
      const alpha = Math.sin(prog * Math.PI) * 0.85;
      ctx.fillStyle = `rgba(255, 224, 168, ${alpha.toFixed(3)})`;
      ctx.fillText(n.glyph, n.x, n.y);
    }
    ctx.restore();
  }

  _drawFilmFinish(ctx, L, theme, lampGlow) {
    const { w, h } = L;
    if (lampGlow < 0.98) {
      ctx.fillStyle = rgbStr(theme.ambientCool, (1 - lampGlow) * 0.14);
      ctx.fillRect(0, 0, w, h);
    }

    const vig = ctx.createRadialGradient(
      w * 0.5, h * 0.48, Math.min(w, h) * 0.34,
      w * 0.5, h * 0.5, Math.max(w, h) * 0.78
    );
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(0.75, "rgba(8, 6, 10, 0.22)");
    vig.addColorStop(1, "rgba(6, 5, 9, 0.54)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }
}
