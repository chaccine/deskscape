// Refined cinematic foreground overlay:
// - Subtle window frame & out-of-focus sill silhouette
// - Interactive hanging Japanese glass wind chime (top-left)
// - Steaming handmade ceramic teacup (bottom-left)
// - Warm glowing dome table lamp (bottom-right)
// - 4-7-8 luminous breathing guide halo (center, toggleable)

export class ForegroundRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
    this.steamBoost = 0;
  }

  resize(width, height, dpr = 1) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = Math.min(2, Math.max(1, dpr));
    const w = Math.floor(this.width * this.dpr);
    const h = Math.floor(this.height * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  triggerSteamBoost() {
    this.steamBoost = 1.0;
  }

  getChimeAnchor() {
    const isMobile = this.width < 640;
    return {
      x: isMobile ? Math.max(46, this.width * 0.14) : Math.max(84, this.width * 0.105),
      y: 0,
      cordLen: isMobile ? 54 : 74,
      bellR: isMobile ? 21 : 27
    };
  }

  getChimeHitbox() {
    const a = this.getChimeAnchor();
    return {
      cx: a.x,
      cy: a.y + a.cordLen + a.bellR * 1.4,
      rx: a.bellR * 2.1,
      ry: a.bellR * 3.8
    };
  }

  getCupHitbox() {
    const isMobile = this.width < 640;
    const sillY = this.height - (isMobile ? 76 : 64);
    const x = isMobile ? this.width * 0.17 : Math.max(150, this.width * 0.16);
    return { cx: x, cy: sillY - 18, rx: 38, ry: 36 };
  }

  getLampHitbox() {
    const isMobile = this.width < 640;
    const sillY = this.height - (isMobile ? 76 : 64);
    const x = isMobile ? this.width * 0.85 : Math.min(this.width - 130, this.width * 0.86);
    return { cx: x, cy: sillY - 58, rx: 64, ry: 74 };
  }

  render({ timeSec, dtSec, chimeState, lampGlow, breathActive, breathSnapshot, sceneAccent, hideHud }) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    this.steamBoost = Math.max(0, this.steamBoost - dtSec * 0.55);

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const isMobile = w < 640;

    // 1. Subtle architectural window frame edge vignette (very thin, preserves 92%+ window view)
    this._drawWindowFrame(ctx, w, h, isMobile);

    // 2. Softly out-of-focus foreground wooden window sill silhouette
    const sillTop = h - (isMobile ? 76 : 64);
    this._drawWindowSill(ctx, w, h, sillTop, lampGlow);

    // 3. Steaming ceramic teacup on left sill
    this._drawTeacup(ctx, w, sillTop, timeSec, lampGlow, isMobile);

    // 4. Warm minimalist dome table lamp on right sill
    this._drawTableLamp(ctx, w, sillTop, lampGlow, isMobile);

    // 5. Hanging Japanese glass wind chime (top-left)
    this._drawWindChime(ctx, timeSec, chimeState, sceneAccent);

    // 6. Centered 4-7-8 Breathing Guide Halo
    if (breathActive && breathSnapshot) {
      this._drawBreathingHalo(ctx, w, h, breathSnapshot, sceneAccent, isMobile);
    }

    ctx.restore();
  }

  _drawWindowFrame(ctx, w, h, isMobile) {
    const border = isMobile ? 10 : 16;
    // Top eaves/frame shadow
    const topGrad = ctx.createLinearGradient(0, 0, 0, border * 2.2);
    topGrad.addColorStop(0, "rgba(7, 10, 18, 0.78)");
    topGrad.addColorStop(1, "rgba(7, 10, 18, 0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, border * 2.2);

    // Delicate side frame shadows
    const leftGrad = ctx.createLinearGradient(0, 0, border * 1.8, 0);
    leftGrad.addColorStop(0, "rgba(7, 10, 18, 0.62)");
    leftGrad.addColorStop(1, "rgba(7, 10, 18, 0)");
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, border * 1.8, h);

    const rightGrad = ctx.createLinearGradient(w, 0, w - border * 1.8, 0);
    rightGrad.addColorStop(0, "rgba(7, 10, 18, 0.62)");
    rightGrad.addColorStop(1, "rgba(7, 10, 18, 0)");
    ctx.fillStyle = rightGrad;
    ctx.fillRect(w - border * 1.8, 0, border * 1.8, h);
  }

  _drawWindowSill(ctx, w, h, sillTop, lampGlow) {
    // Soft shadow above sill
    const shadow = ctx.createLinearGradient(0, sillTop - 26, 0, sillTop + 6);
    shadow.addColorStop(0, "rgba(6, 9, 16, 0)");
    shadow.addColorStop(1, "rgba(6, 9, 16, 0.68)");
    ctx.fillStyle = shadow;
    ctx.fillRect(0, sillTop - 26, w, 32);

    // Dark walnut sill silhouette
    const sillGrad = ctx.createLinearGradient(0, sillTop, 0, h);
    sillGrad.addColorStop(0, "#151722");
    sillGrad.addColorStop(0.18, "#0e1018");
    sillGrad.addColorStop(1, "#08090e");
    ctx.fillStyle = sillGrad;
    ctx.fillRect(0, sillTop, w, h - sillTop);

    // Specular edge bevel catching cool sky & warm lamp light
    const edgeGrad = ctx.createLinearGradient(0, sillTop, w, sillTop);
    edgeGrad.addColorStop(0, "rgba(155, 190, 230, 0.14)");
    edgeGrad.addColorStop(0.55, "rgba(155, 190, 230, 0.10)");
    edgeGrad.addColorStop(0.84, `rgba(255, 200, 130, ${(0.12 + lampGlow * 0.42).toFixed(3)})`);
    edgeGrad.addColorStop(1, "rgba(255, 185, 110, 0.16)");
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, sillTop, w, 1.5);
  }

  _drawTeacup(ctx, w, sillTop, t, lampGlow, isMobile) {
    const cx = isMobile ? w * 0.17 : Math.max(150, w * 0.16);
    const cy = sillTop + 4;
    const scale = isMobile ? 0.82 : 1.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Delicate curling steam wisps rising softly
    const steamAmp = 1.0 + this.steamBoost * 0.85;
    for (let i = 0; i < 3; i++) {
      const phase = t * 0.85 + i * 2.1;
      const startX = -10 + i * 10;
      ctx.beginPath();
      ctx.moveTo(startX, -36);
      const cp1x = startX + Math.sin(phase) * 11;
      const cp1y = -62 - i * 6;
      const cp2x = startX - Math.cos(phase * 0.8) * 14;
      const cp2y = -92 - i * 10;
      const endX = startX + Math.sin(phase * 0.65) * 16;
      const endY = -126 - i * 12;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
      const sg = ctx.createLinearGradient(0, -36, 0, endY);
      sg.addColorStop(0, `rgba(235, 242, 255, ${(0.18 * steamAmp).toFixed(3)})`);
      sg.addColorStop(0.55, `rgba(225, 238, 255, ${(0.09 * steamAmp).toFixed(3)})`);
      sg.addColorStop(1, "rgba(225, 238, 255, 0)");
      ctx.strokeStyle = sg;
      ctx.lineWidth = 3.2 - i * 0.4;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // Contact shadow on sill
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 24, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Saucer
    ctx.fillStyle = "#171a26";
    ctx.beginPath();
    ctx.ellipse(0, -1, 27, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cup handle
    ctx.strokeStyle = "#1f2434";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(17, -18, 9, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // Handmade ceramic cup body
    const cupGrad = ctx.createLinearGradient(-20, -30, 22, -4);
    cupGrad.addColorStop(0, "#1c2233");
    cupGrad.addColorStop(0.65, "#151926");
    cupGrad.addColorStop(1, `rgba(62, 48, 40, ${(0.6 + lampGlow * 0.4).toFixed(2)})`);
    ctx.fillStyle = cupGrad;
    ctx.beginPath();
    ctx.moveTo(-18, -32);
    ctx.lineTo(18, -32);
    ctx.quadraticCurveTo(17, -4, 10, -2);
    ctx.lineTo(-10, -2);
    ctx.quadraticCurveTo(-17, -4, -18, -32);
    ctx.closePath();
    ctx.fill();

    // Subtle warm ceramic rim highlight
    ctx.strokeStyle = `rgba(255, 225, 190, ${(0.20 + lampGlow * 0.25).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -32, 18, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _drawTableLamp(ctx, w, sillTop, lampGlow, isMobile) {
    const x = isMobile ? w * 0.86 : Math.min(w - 130, w * 0.86);
    const y = sillTop + 5;
    const scale = isMobile ? 0.78 : 1.0;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Warm atmospheric light cone & ambient halo
    if (lampGlow > 0.02) {
      const halo = ctx.createRadialGradient(0, -56, 8, 0, -45, 210);
      halo.addColorStop(0, `rgba(255, 206, 134, ${(0.32 * lampGlow).toFixed(3)})`);
      halo.addColorStop(0.45, `rgba(255, 174, 92, ${(0.11 * lampGlow).toFixed(3)})`);
      halo.addColorStop(1, "rgba(255, 160, 80, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -45, 210, 0, Math.PI * 2);
      ctx.fill();

      // Downward warm light pool onto sill
      const cone = ctx.createLinearGradient(0, -58, 0, 10);
      cone.addColorStop(0, `rgba(255, 224, 166, ${(0.42 * lampGlow).toFixed(3)})`);
      cone.addColorStop(1, "rgba(255, 190, 110, 0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(-36, -56);
      ctx.lineTo(36, -56);
      ctx.lineTo(76, 10);
      ctx.lineTo(-76, 10);
      ctx.closePath();
      ctx.fill();
    }

    // Lamp base
    ctx.fillStyle = "#161822";
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Brass slender stem
    const stemGrad = ctx.createLinearGradient(-3, 0, 3, 0);
    stemGrad.addColorStop(0, "#24222c");
    stemGrad.addColorStop(0.5, lampGlow > 0.1 ? "#9b7a52" : "#3a3846");
    stemGrad.addColorStop(1, "#181720");
    ctx.fillStyle = stemGrad;
    ctx.fillRect(-3, -64, 6, 64);

    // Mid-century mushroom dome shade
    const shadeGrad = ctx.createLinearGradient(-44, -98, 44, -56);
    shadeGrad.addColorStop(0, "#2a2736");
    shadeGrad.addColorStop(0.5, "#1d1b28");
    shadeGrad.addColorStop(1, "#12111a");
    ctx.fillStyle = shadeGrad;
    ctx.beginPath();
    ctx.moveTo(-44, -56);
    ctx.bezierCurveTo(-44, -104, 44, -104, 44, -56);
    ctx.closePath();
    ctx.fill();

    // Glowing inner underside of shade
    ctx.fillStyle = lampGlow > 0.05
      ? `rgba(255, 226, 168, ${(0.35 + lampGlow * 0.58).toFixed(3)})`
      : "rgba(60, 65, 85, 0.35)";
    ctx.beginPath();
    ctx.ellipse(0, -56, 42, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top dome rim glint
    ctx.strokeStyle = "rgba(255, 220, 175, 0.18)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -56, 41, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    ctx.restore();
  }

  _drawWindChime(ctx, t, chimeState, sceneAccent) {
    const a = this.getChimeAnchor();
    ctx.save();
    ctx.translate(a.x, a.y);

    // Pivot around top cord attachment
    ctx.rotate(chimeState.angle);

    // Delicate hanging cord
    ctx.strokeStyle = "rgba(220, 232, 248, 0.38)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, a.cordLen);
    ctx.stroke();

    // Glass Furin Bell Dome
    const r = a.bellR;
    const bellY = a.cordLen + r * 0.72;

    // Subtle luminous shimmer when rung
    if (chimeState.shimmer > 0.01) {
      const glow = ctx.createRadialGradient(0, bellY, r * 0.2, 0, bellY, r * 2.5);
      glow.addColorStop(0, `rgba(190, 235, 255, ${(chimeState.shimmer * 0.38).toFixed(3)})`);
      glow.addColorStop(1, "rgba(190, 235, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, bellY, r * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Translucent glass sphere/dome
    const glassGrad = ctx.createRadialGradient(-r * 0.32, bellY - r * 0.28, r * 0.12, 0, bellY, r * 1.15);
    glassGrad.addColorStop(0, "rgba(255, 255, 255, 0.42)");
    glassGrad.addColorStop(0.45, "rgba(190, 224, 255, 0.16)");
    glassGrad.addColorStop(0.85, "rgba(130, 185, 240, 0.12)");
    glassGrad.addColorStop(1, "rgba(235, 248, 255, 0.34)");

    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.arc(0, bellY, r, Math.PI * 0.85, Math.PI * 2.15, false);
    ctx.quadraticCurveTo(0, bellY + r * 0.72, -r * 0.89, bellY + r * 0.45);
    ctx.closePath();
    ctx.fill();

    // Fine glass outline
    ctx.strokeStyle = `rgba(230, 244, 255, ${(0.36 + chimeState.shimmer * 0.35).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Curved specular highlight on glass
    ctx.strokeStyle = "rgba(255, 255, 255, 0.58)";
    ctx.lineWidth = 2.0;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, bellY, r * 0.74, Math.PI * 1.12, Math.PI * 1.44);
    ctx.stroke();

    // Inner glass clapper bead
    ctx.fillStyle = "rgba(255, 232, 200, 0.72)";
    ctx.beginPath();
    ctx.arc(0, bellY + r * 0.32, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Hanging Tanzaku paper strip (coupled secondary swing)
    ctx.translate(0, bellY + r * 0.52);
    ctx.rotate(chimeState.tanzakuAngle - chimeState.angle);

    ctx.strokeStyle = "rgba(235, 240, 250, 0.42)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 16);
    ctx.stroke();

    // Paper strip rectangle
    const pw = r * 0.62;
    const ph = r * 2.35;
    const paperGrad = ctx.createLinearGradient(0, 16, 0, 16 + ph);
    paperGrad.addColorStop(0, "rgba(252, 244, 234, 0.82)");
    paperGrad.addColorStop(0.75, "rgba(235, 218, 204, 0.76)");
    paperGrad.addColorStop(1, "rgba(218, 185, 178, 0.78)");
    ctx.fillStyle = paperGrad;
    ctx.beginPath();
    ctx.roundRect(-pw / 2, 16, pw, ph, 2.5);
    ctx.fill();

    // Subtle poetic accent brush stroke on paper strip
    ctx.fillStyle = sceneAccent || "#7dd3fc";
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-pw * 0.25, 16 + ph * 0.74, pw * 0.5, 2.2);
    ctx.fillStyle = "rgba(42, 48, 66, 0.48)";
    ctx.fillRect(-1.1, 24, 2.2, ph * 0.44);
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  _drawBreathingHalo(ctx, w, h, snapshot, sceneAccent, isMobile) {
    const cx = w * 0.5;
    const cy = h * 0.46;
    const maxR = Math.min(w, h) * (isMobile ? 0.28 : 0.21);
    const curR = maxR * snapshot.scale;

    ctx.save();
    // Soft outer ambient bloom
    const glow = ctx.createRadialGradient(cx, cy, curR * 0.3, cx, cy, curR * 1.48);
    glow.addColorStop(0, "rgba(200, 235, 255, 0.16)");
    glow.addColorStop(0.6, "rgba(140, 205, 255, 0.06)");
    glow.addColorStop(1, "rgba(140, 205, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, curR * 1.48, 0, Math.PI * 2);
    ctx.fill();

    // Outer reference boundary ring
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.stroke();

    // Breathing luminous core ring
    ctx.strokeStyle = sceneAccent || "rgba(165, 224, 255, 0.85)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, curR, 0, Math.PI * 2);
    ctx.stroke();

    // Phase progress arc
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, curR + 6, -Math.PI / 2, -Math.PI / 2 + snapshot.progress * Math.PI * 2);
    ctx.stroke();

    // Minimalist phase text inside ring
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.font = `300 ${isMobile ? 18 : 22}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    ctx.fillText(snapshot.phase.label, cx, cy - 8);

    ctx.fillStyle = "rgba(225, 238, 255, 0.68)";
    ctx.font = `400 ${isMobile ? 13 : 14}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillText(`${Math.ceil(snapshot.remainingSec)}s · 4-7-8`, cx, cy + 16);

    ctx.restore();
  }
}
