// Interactive condensation/fog layer state & offscreen canvas driver
export const FOG_CONFIG = {
  gridWidth: 256,
  gridHeight: 160,
  defaultFogLevel: 0.62,      // Gentle initial mist so bokeh still glows beautifully
  recondenseRatePerSec: 0.032, // Wiped trails stay clear ~12-18s before gently misting back
  brushRadiusNorm: 0.072,     // Soft finger/palm wipe radius relative to min(w,h)
  minFog: 0.0,
  maxFog: 0.86
};

export function createFogState(initialLevel = FOG_CONFIG.defaultFogLevel) {
  return {
    enabled: true,
    baseFogLevel: Math.max(FOG_CONFIG.minFog, Math.min(FOG_CONFIG.maxFog, initialLevel)),
    totalWipeDistance: 0,
    wipeStrokeCount: 0,
    lastPointer: null,
    dirty: true
  };
}

export function computeWipeStep(state, xNorm, yNorm) {
  const x = Math.max(0, Math.min(1, xNorm));
  const y = Math.max(0, Math.min(1, yNorm));
  let dist = 0;
  if (state.lastPointer) {
    const dx = x - state.lastPointer.x;
    const dy = y - state.lastPointer.y;
    dist = Math.hypot(dx, dy);
  } else {
    state.wipeStrokeCount += 1;
  }
  state.totalWipeDistance += dist;
  const from = state.lastPointer ? { ...state.lastPointer } : { x, y };
  state.lastPointer = { x, y };
  state.dirty = true;
  return { from, to: { x, y }, dist };
}

export function endWipeStroke(state) {
  state.lastPointer = null;
}

export function computeRecondenseAlpha(dtSec, enabled = true) {
  if (!enabled || dtSec <= 0) return 0;
  return Math.min(0.15, dtSec * FOG_CONFIG.recondenseRatePerSec);
}

// Browser canvas controller wrapping fog state
export class FogCanvasController {
  constructor(width = FOG_CONFIG.gridWidth, height = FOG_CONFIG.gridHeight) {
    this.width = width;
    this.height = height;
    this.state = createFogState();
    this._accumSec = 0;
    this.canvas = document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: false });
    this.resetMist(FOG_CONFIG.defaultFogLevel);
  }

  resetMist(level = FOG_CONFIG.defaultFogLevel) {
    this.state.baseFogLevel = level;
    const v = Math.round(Math.max(0, Math.min(1, level)) * 255);
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.fillStyle = `rgb(${v},${v},${v})`;
    this.ctx.fillRect(0, 0, this.width, this.height);
    // Subtle natural edge condensation vignette (slightly mistier at corners)
    const grad = this.ctx.createRadialGradient(
      this.width * 0.5, this.height * 0.48, this.height * 0.25,
      this.width * 0.5, this.height * 0.5, this.width * 0.72
    );
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(255,255,255,0.22)");
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0, 0, this.width, this.height);
    this.state.dirty = true;
  }

  clearAll() {
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.fillStyle = "rgb(0,0,0)";
    this.ctx.fillRect(0, 0, this.width, this.height);
    this.state.dirty = true;
  }

  setEnabled(enabled) {
    this.state.enabled = Boolean(enabled);
    if (!this.state.enabled) {
      this.clearAll();
    } else {
      this.resetMist(FOG_CONFIG.defaultFogLevel);
    }
  }

  wipeAt(xNorm, yNorm, radiusScale = 1.0) {
    const step = computeWipeStep(this.state, xNorm, yNorm);
    const minDim = Math.min(this.width, this.height);
    const radius = Math.max(6, minDim * FOG_CONFIG.brushRadiusNorm * radiusScale);

    const x0 = step.from.x * this.width;
    const y0 = step.from.y * this.height;
    const x1 = step.to.x * this.width;
    const y1 = step.to.y * this.height;

    const segDist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(segDist / (radius * 0.28)));

    this.ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      const g = this.ctx.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius);
      g.addColorStop(0, "rgba(0,0,0,0.92)");
      g.addColorStop(0.5, "rgba(0,0,0,0.42)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      this.ctx.fillStyle = g;
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.state.dirty = true;
  }

  endStroke() {
    endWipeStroke(this.state);
  }

  update(dtSec) {
    if (!this.state.enabled) return;
    this._accumSec += dtSec;
    if (this._accumSec < 0.25) return;
    const stepSec = this._accumSec;
    this._accumSec = 0;
    const alpha = computeRecondenseAlpha(stepSec, this.state.enabled);
    if (alpha <= 0.0001) return;
    const target = Math.round(this.state.baseFogLevel * 255);
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.fillStyle = `rgba(${target},${target},${target},${alpha.toFixed(4)})`;
    this.ctx.fillRect(0, 0, this.width, this.height);
    this.state.dirty = true;
  }
}
