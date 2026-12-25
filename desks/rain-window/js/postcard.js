// Composite WebGL rain-window canvas + Foreground canvas + subtle poetic postcard stamp into PNG
export function exportPostcard({ rainCanvas, fgCanvas, scene }) {
  const w = rainCanvas.width;
  const h = rainCanvas.height;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");

  ctx.drawImage(rainCanvas, 0, 0, w, h);
  ctx.drawImage(fgCanvas, 0, 0, w, h);

  // Subtle poetic postcard footer watermark
  const pad = Math.round(Math.min(w, h) * 0.04);
  const now = new Date();
  const stamp = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")} · ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  ctx.save();
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.shadowColor = "rgba(0,0,0,0.6)";
  ctx.shadowBlur = 12;

  ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
  ctx.font = `300 ${Math.max(16, Math.round(w * 0.015))}px "PingFang SC", "Microsoft YaHei", sans-serif`;
  ctx.fillText(`雨窗诗篇 · ${scene.name} — ${scene.poem}`, w - pad, h - pad - 22);

  ctx.fillStyle = "rgba(220, 232, 248, 0.62)";
  ctx.font = `400 ${Math.max(12, Math.round(w * 0.010))}px ui-monospace, monospace`;
  ctx.fillText(`DeskScape · ${stamp}`, w - pad, h - pad);
  ctx.restore();

  const url = out.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = `deskscape-${scene.id}-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return url;
}
