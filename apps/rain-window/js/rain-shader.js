// Fullscreen WebGL GLSL Fragment Shader: Raindrop Refraction Glass + 4 Cinema Bokeh Scenes + Fog Wiping
// Jewel-like convex raindrop refraction, layered depth bokeh, warm skyline lights & natural mist wiping.

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision mediump float;

varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform float uSceneA;
uniform float uSceneB;
uniform float uSceneBlend;
uniform float uRainIntensity;
uniform float uLampGlow;
uniform sampler2D uFogTex;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

// Cinema optical bokeh disc with soft Gaussian core + delicate optical rim
float bokehDisc(vec2 uv, vec2 pos, float radius, float blur) {
  vec2 diff = uv - pos;
  float r = radius + blur * 0.048;
  float edge = 0.012 + blur * 0.042;
  float maxR = r + edge;
  float d2 = dot(diff, diff);
  if (d2 > maxR * maxR) return 0.0;
  float d = sqrt(d2);
  float disc = smoothstep(maxR, r - edge * 0.55, d);
  float rim = smoothstep(r * 0.55, r * 0.90, d) * disc * (1.0 - blur * 0.58) * 0.42;
  return disc * (0.76 + rim);
}

// Scene 0: Rainy Neon Street (Rich deep midnight indigo, warm skyline windows, layered cinema bokeh, wet street reflections)
vec3 renderNeonRain(vec2 uv, float aspect, float blur, float t) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

  vec3 skyTop = vec3(0.022, 0.044, 0.108);
  vec3 skyMid = vec3(0.056, 0.092, 0.185);
  vec3 horizon = vec3(0.155, 0.112, 0.195);
  vec3 col = mix(horizon, skyMid, smoothstep(0.24, 0.62, uv.y));
  col = mix(col, skyTop, smoothstep(0.56, 1.0, uv.y));

  // Distant city skyline silhouette + warm lit apartment window clusters
  float bx = (p.x + 2.0) * 6.8;
  float bId = floor(bx);
  float bh = 0.28 + hash12(vec2(bId, 1.7)) * 0.34;
  float bMask = smoothstep(bh + 0.02 + blur * 0.035, bh - 0.01, uv.y);
  col = mix(col, vec3(0.028, 0.040, 0.082), bMask * 0.78);

  // Subtle distant warm building windows (sharper when wiped clear!)
  if (uv.y < bh - 0.02 && uv.y > 0.18) {
    vec2 wGrid = vec2(bx * 3.0, uv.y * 38.0);
    vec2 wId = floor(wGrid);
    vec2 wF = fract(wGrid) - 0.5;
    float wOn = step(0.76, hash12(wId + vec2(3.1, 7.3)));
    float wDot = smoothstep(0.36 + blur * 0.22, 0.08, length(wF));
    vec3 wCol = mix(vec3(1.0, 0.76, 0.42), vec3(0.62, 0.88, 1.0), hash12(wId * 1.7));
    col += wCol * wOn * wDot * (0.34 * (1.0 - blur * 0.55));
  }

  // Warm ambient city mist near street level
  float dyH = (uv.y - 0.22) * 3.4;
  col += vec3(0.20, 0.11, 0.15) * exp(-dyH * dyH) * 0.62;

  // Wet street reflection streaks below y=0.33
  if (uv.y < 0.34) {
    float reflFade = smoothstep(0.34, 0.02, uv.y);
    float s1 = exp(-pow((p.x + 0.42) * 6.2, 2.0));
    float s2 = exp(-pow((p.x - 0.12) * 5.4, 2.0));
    float s3 = exp(-pow((p.x - 0.54) * 5.8, 2.0));
    float s4 = exp(-pow((p.x + 0.08) * 7.5, 2.0));
    float ripple = 0.86 + 0.14 * sin(uv.y * 54.0 + t * 1.3);
    col += (vec3(1.0, 0.68, 0.32) * s1 +
            vec3(0.20, 0.86, 0.96) * s2 +
            vec3(1.0, 0.38, 0.58) * s3 +
            vec3(1.0, 0.84, 0.56) * s4) * reflFade * ripple * 0.42;
  }

  // 18 curated cinema bokeh lights (varied depth sizes: crisp small + dreamy large)
  for (int i = 0; i < 18; i++) {
    float fi = float(i);
    vec2 rnd = hash22(vec2(fi * 1.37, 4.13));
    vec2 pos = vec2((rnd.x - 0.5) * aspect * 1.12, 0.14 + rnd.y * 0.72);
    pos.x += sin(t * 0.16 + fi * 1.9) * 0.010;
    pos.y += cos(t * 0.13 + fi * 2.3) * 0.006;
    // Mix smaller crisp mid-ground lights with larger dreamy background orbs
    float sizeRnd = hash12(vec2(fi, 9.2));
    float radius = 0.016 + sizeRnd * sizeRnd * 0.056;
    float b = bokehDisc(p, pos, radius, blur);
    if (b > 0.001) {
      vec3 lc;
      float pick = fract(fi * 0.273);
      if (pick < 0.36) {
        lc = vec3(1.00, 0.70, 0.34); // Warm golden amber streetlamp
      } else if (pick < 0.62) {
        lc = vec3(0.22, 0.86, 0.96); // Cool cyan neon
      } else if (pick < 0.84) {
        lc = vec3(1.00, 0.38, 0.58); // Soft rose-coral neon
      } else {
        lc = vec3(1.00, 0.92, 0.72); // Cream glow
      }
      float pulse = 0.86 + 0.14 * sin(t * (0.55 + rnd.x) + fi * 3.1);
      col += lc * b * pulse * (0.48 + 0.22 * (1.0 - blur));
    }
  }

  return col;
}

// Scene 1: Sakura Dusk Sea (Shinkai twilight violet -> rose apricot -> glowing sunset sea)
vec3 renderSakuraDusk(vec2 uv, float aspect, float blur, float t) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

  vec3 zenith = vec3(0.14, 0.11, 0.30);
  vec3 midSky = vec3(0.54, 0.26, 0.44);
  vec3 peach = vec3(0.98, 0.56, 0.44);
  vec3 gold = vec3(1.00, 0.86, 0.60);

  vec3 sky = mix(peach, midSky, smoothstep(0.36, 0.68, uv.y));
  sky = mix(sky, zenith, smoothstep(0.66, 1.0, uv.y));

  vec2 sunPos = vec2(-0.08 * aspect, 0.42);
  float sunDist = length(p - sunPos);
  sky += gold * exp(-sunDist * (3.8 - blur * 1.0)) * 1.05;
  sky += vec3(1.0, 0.58, 0.66) * exp(-sunDist * 1.55) * 0.48;

  // Shimmering sunset ocean below y=0.36
  float seaMask = smoothstep(0.37 + blur * 0.02, 0.34 - blur * 0.02, uv.y);
  vec3 seaCol = mix(vec3(0.14, 0.10, 0.25), vec3(0.62, 0.30, 0.42), smoothstep(0.0, 0.36, uv.y));
  float sx = (p.x - sunPos.x) * (3.0 + (0.36 - uv.y) * 5.2);
  float sunPath = exp(-sx * sx);
  float waveSparkle = 0.72 + 0.28 * sin(uv.y * 74.0 - t * 1.5 + sin(p.x * 9.0));
  seaCol += gold * sunPath * waveSparkle * 0.88;
  vec3 col = mix(sky, seaCol, seaMask);

  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    vec2 rnd = hash22(vec2(fi * 2.13, 7.4));
    vec2 pos = vec2((rnd.x - 0.5) * aspect * 1.12, fract(rnd.y - t * 0.014 * (0.5 + rnd.x)));
    pos.x += sin(t * 0.35 + fi * 1.7) * 0.035;
    float radius = 0.018 + rnd.y * 0.042;
    float b = bokehDisc(p, pos, radius, blur);
    if (b > 0.001) {
      vec3 lc = mix(vec3(1.0, 0.72, 0.84), vec3(1.0, 0.88, 0.66), fract(fi * 0.41));
      col += lc * b * 0.36;
    }
  }

  return col;
}

// Scene 2: Misty Pine Forest Dawn
vec3 renderForestMist(vec2 uv, float aspect, float blur, float t) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

  vec3 top = vec3(0.06, 0.17, 0.20);
  vec3 mid = vec3(0.16, 0.35, 0.33);
  vec3 mist = vec3(0.54, 0.70, 0.62);
  vec3 col = mix(mist, mid, smoothstep(0.22, 0.62, uv.y));
  col = mix(col, top, smoothstep(0.60, 1.0, uv.y));

  float b1 = max(0.0, 1.0 - abs((p.x + 0.35) * 0.85 - (uv.y - 0.5) * 0.65));
  float b2 = max(0.0, 1.0 - abs((p.x - 0.15) * 0.90 - (uv.y - 0.45) * 0.65));
  col += vec3(0.96, 0.92, 0.68) * (b1 * b1 * b1 * 0.28 + b2 * b2 * b2 * 0.18);

  float r1 = 0.46 + 0.08 * sin(p.x * 2.1 + 0.5) + 0.03 * sin(p.x * 6.5);
  float r2 = 0.31 + 0.06 * sin(p.x * 2.8 + 2.2) + 0.025 * cos(p.x * 8.0);
  col = mix(col, vec3(0.09, 0.23, 0.22), smoothstep(r1 + 0.04 + blur * 0.04, r1 - 0.02, uv.y) * 0.68);
  col = mix(col, vec3(0.05, 0.14, 0.14), smoothstep(r2 + 0.03 + blur * 0.03, r2 - 0.02, uv.y) * 0.80);

  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    vec2 rnd = hash22(vec2(fi * 3.11, 2.8));
    vec2 pos = vec2((rnd.x - 0.5) * aspect * 1.08, 0.15 + rnd.y * 0.72);
    float radius = 0.018 + rnd.x * 0.044;
    float b = bokehDisc(p, pos, radius, blur);
    if (b > 0.001) {
      vec3 lc = mix(vec3(0.62, 0.96, 0.80), vec3(1.0, 0.93, 0.66), fract(fi * 0.53));
      col += lc * b * 0.34;
    }
  }

  return col;
}

// Scene 3: Aurora Quiet Snow Night
vec3 renderAuroraSnow(vec2 uv, float aspect, float blur, float t) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);

  vec3 col = mix(vec3(0.04, 0.08, 0.17), vec3(0.015, 0.028, 0.078), smoothstep(0.2, 0.95, uv.y));

  float wave1 = sin(p.x * 2.4 + t * 0.28) * 0.11 + sin(p.x * 5.2 - t * 0.18) * 0.04;
  float dy1 = (uv.y - (0.64 + wave1)) * (5.0 - blur * 1.5);
  float curtain1 = 0.65 + 0.35 * sin(p.x * 11.0 + t * 0.45 + uv.y * 4.0);
  col += vec3(0.18, 0.94, 0.76) * exp(-dy1 * dy1) * curtain1 * 0.70;

  float wave2 = cos(p.x * 1.9 - t * 0.22) * 0.10 + sin(p.x * 4.1 + t * 0.15) * 0.04;
  float dy2 = (uv.y - (0.76 + wave2)) * (5.6 - blur * 1.5);
  col += vec3(0.58, 0.42, 0.98) * exp(-dy2 * dy2) * 0.54;

  float m = 0.28 + 0.09 * sin(p.x * 1.8 + 1.0) + 0.04 * abs(sin(p.x * 4.3));
  float mMask = smoothstep(m + 0.025 + blur * 0.03, m - 0.015, uv.y);
  col = mix(col, vec3(0.06, 0.10, 0.18), mMask * 0.86);

  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    vec2 rnd = hash22(vec2(fi * 1.91, 5.7));
    vec2 pos = vec2((rnd.x - 0.5) * aspect * 1.12, fract(rnd.y - t * 0.016 * (0.4 + rnd.x)));
    float radius = 0.016 + rnd.y * 0.036;
    float b = bokehDisc(p, pos, radius, blur);
    if (b > 0.001) {
      vec3 lc = (i < 4) ? vec3(1.0, 0.78, 0.45) : mix(vec3(0.68, 0.95, 1.0), vec3(0.78, 0.74, 1.0), rnd.x);
      col += lc * b * ((i < 4) ? 0.50 : 0.26);
    }
  }

  return col;
}

vec3 sampleScene(float idx, vec2 uv, float aspect, float blur, float t) {
  if (idx < 0.5) return renderNeonRain(uv, aspect, blur, t);
  if (idx < 1.5) return renderSakuraDusk(uv, aspect, blur, t);
  if (idx < 2.5) return renderForestMist(uv, aspect, blur, t);
  return renderAuroraSnow(uv, aspect, blur, t);
}

vec3 sampleBackdrop(vec2 uv, float aspect, float blur, float t) {
  if (uSceneBlend >= 0.995 || abs(uSceneA - uSceneB) < 0.1) {
    return sampleScene(uSceneB, uv, aspect, blur, t);
  }
  vec3 a = sampleScene(uSceneA, uv, aspect, blur, t);
  vec3 b = sampleScene(uSceneB, uv, aspect, blur, t);
  return mix(a, b, uSceneBlend);
}

// Dynamic sliding raindrop layer returning vec3(normalX, normalY, mask)
vec3 rainDropLayer(vec2 uv, float t, vec2 gridScale) {
  vec2 st = uv * gridScale;
  float colShift = hash12(vec2(floor(st.x), 3.17));
  st.y += t * 0.20;

  vec2 id = floor(st);
  float n = hash12(id + vec2(colShift * 17.0, 0.0));
  t += n * 6.28318;

  float w = uv.y * 8.5;
  float x = (n - 0.5) * 0.68;
  float sw = sin(w);
  float sw2 = sw * sw;
  x += (0.38 - abs(x)) * sin(3.0 * w) * (sw2 * sw2 * sw2) * 0.42;
  float y = -sin(t + sin(t + sin(t) * 0.5)) * 0.42;
  float dx = st.x - id.x - 0.5 - x;
  y -= dx * dx * 0.26;

  vec2 gv = fract(st) - 0.5;
  vec2 aspectFix = vec2(gridScale.y / gridScale.x, 1.0);
  vec2 dropPos = (gv - vec2(x, y)) / aspectFix;
  dropPos.y *= 0.82;
  float d = length(dropPos);
  float dropMask = smoothstep(0.075, 0.018, d);

  // Subtle lingering trail micro-droplets behind sliding drop
  vec2 trailPos = (gv - vec2(x, t * 0.20)) / aspectFix;
  trailPos.y = (fract(trailPos.y * 6.5) - 0.5) / 6.5;
  float td = length(trailPos);
  float trailMask = smoothstep(0.030, 0.008, td);
  float trailClip = smoothstep(-0.02, 0.05, gv.y - y) * smoothstep(0.5, y, gv.y);
  trailMask *= trailClip * 0.72;

  // Smooth bounded convex normal (-1..1)
  vec2 dropNormal = clamp(dropPos * 12.0, -1.0, 1.0) * dropMask + clamp(trailPos * 16.0, -1.0, 1.0) * trailMask * 0.65;
  float mask = clamp(dropMask + trailMask * 0.6, 0.0, 1.0);
  return vec3(dropNormal, mask);
}

// Fine luminous static condensation micro-beads on glass
vec3 staticBeadLayer(vec2 uv, float t, float scale) {
  vec2 st = uv * scale;
  vec2 id = floor(st);
  vec2 gv = fract(st) - 0.5;
  vec2 rnd = hash22(id);
  vec2 offset = (rnd - 0.5) * 0.60;
  vec2 diff = gv - offset;
  float d = length(diff);
  float pulse = 0.5 + 0.5 * sin(t * 0.42 + rnd.x * 20.0);
  float r = 0.068 + rnd.y * 0.088;
  float m = smoothstep(r, r * 0.22, d) * (0.45 + 0.55 * pulse);
  return vec3(clamp(diff * 8.0, -1.0, 1.0) * m, m);
}

void main() {
  float aspect = uResolution.x / max(1.0, uResolution.y);
  vec2 uv = vUv;
  float t = uTime;

  // Interactive condensation fog texture (0 = wiped crystal clear, 1 = fogged)
  float fog = texture2D(uFogTex, uv).r;

  // Very subtle wet sheen along wiped fog boundary (natural, never chalky)
  vec2 texel = vec2(1.0 / 256.0, 1.0 / 160.0);
  float fogR = texture2D(uFogTex, uv + vec2(texel.x, 0.0)).r;
  float fogU = texture2D(uFogTex, uv + vec2(0.0, texel.y)).r;
  float fogEdge = clamp(length(vec2(fogR - fog, fogU - fog)) * 3.0, 0.0, 1.0);

  // Multi-layer raindrops on glass
  vec2 uvA = vec2(uv.x * aspect, uv.y);
  vec3 layer1 = rainDropLayer(uvA, t * 0.52, vec2(6.0, 2.0));
  vec3 layer2 = rainDropLayer(uvA + vec2(0.37, 0.19), t * 0.38, vec2(10.0, 3.2));
  vec3 beads  = staticBeadLayer(uvA, t, 22.0);

  vec2 dropN = (layer1.xy * 0.85 + layer2.xy * 0.55 + beads.xy * 0.32) * uRainIntensity;
  float dropMask = clamp((layer1.z + layer2.z * 0.78 + beads.z * 0.42) * uRainIntensity, 0.0, 1.0);

  // Sharp luminous optics inside raindrop lenses & wiped paths; dreamy soft focus through fogged glass
  float glassBlur = mix(0.08, 0.88, fog);
  float effectiveBlur = mix(glassBlur, 0.04, smoothstep(0.04, 0.55, dropMask));

  // Convex-lens refraction (gentle bounded UV shift so drops glow with local bokeh instead of dark sky!)
  vec2 refractedUv = clamp(uv - dropN * 0.036, 0.002, 0.998);
  vec3 bg = sampleBackdrop(refractedUv, aspect, effectiveBlur, t);

  // Subtle internal caustic brightening inside each raindrop (bottom crescent catches light)
  float caustic = clamp(-dropN.y * 0.55 + 0.35, 0.0, 1.0) * dropMask;
  bg *= (1.0 + caustic * 0.34);

  // Luminous frosted condensation veil (soft atmospheric frost, contrasts naturally with crystal-clear wiped strokes)
  float microGrain = (hash12(gl_FragCoord.xy * 0.5) - 0.5) * 0.018 * fog;
  vec3 mistTint = mix(vec3(0.14, 0.20, 0.32), vec3(0.34, 0.24, 0.32), smoothstep(0.5, 1.5, uSceneB));
  vec3 col = mix(bg, bg * 0.74 + mistTint * 0.30, fog * 0.58) + microGrain;

  // Crystal clarity & rich depth boost inside wiped strokes
  col *= mix(1.18, 0.96, fog);

  // Crisp jewel-like specular glint on upper-left of each raindrop
  vec3 n3 = normalize(vec3(dropN, 0.55));
  float spec = clamp(dot(n3, normalize(vec3(-0.42, 0.78, 0.46))), 0.0, 1.0);
  float spec2 = spec * spec;
  float spec6 = spec2 * spec2 * spec2;
  col += vec3(0.92, 0.96, 1.0) * spec6 * dropMask * 0.58;

  // Delicate wet rim sheen along wiped edge
  col += vec3(0.75, 0.88, 0.98) * fogEdge * 0.035;

  // Soft warm interior lamp reflection spill on bottom-right glass
  vec2 lampDiff = (uv - vec2(0.86, 0.14)) * vec2(aspect, 1.0);
  col += vec3(1.0, 0.74, 0.42) * exp(-length(lampDiff) * 3.0) * uLampGlow * (0.24 + fog * 0.15);

  // Subtle cinema vignette
  vec2 v = uv - 0.5;
  col *= clamp(1.0 - dot(v, v) * 0.54, 0.58, 1.03);

  // Filmic tone-mapping
  col = col / (col + vec3(0.78)) * 1.48;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error("GLSL compile error: " + log);
  }
  return s;
}

export class RainWindowRenderer {
  constructor(canvas, fogController) {
    this.canvas = canvas;
    this.fogController = fogController;
    this.isWebGL = false;
    this.isSoftwareGL = false;
    this.gl = null;
    this.ctx2d = null;
    this._fallbackDrops = [];
    this._init();
  }

  _init() {
    try {
      const gl = this.canvas.getContext("webgl", {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance"
      });
      if (!gl) throw new Error("WebGL unavailable");

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error("GLSL link error: " + gl.getProgramInfoLog(prog));
      }

      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      const loc = gl.getAttribLocation(prog, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.gl = gl;
      this.program = prog;
      this.fogTex = tex;
      this.uniforms = {
        uResolution: gl.getUniformLocation(prog, "uResolution"),
        uTime: gl.getUniformLocation(prog, "uTime"),
        uSceneA: gl.getUniformLocation(prog, "uSceneA"),
        uSceneB: gl.getUniformLocation(prog, "uSceneB"),
        uSceneBlend: gl.getUniformLocation(prog, "uSceneBlend"),
        uRainIntensity: gl.getUniformLocation(prog, "uRainIntensity"),
        uLampGlow: gl.getUniformLocation(prog, "uLampGlow"),
        uFogTex: gl.getUniformLocation(prog, "uFogTex")
      };
      gl.uniform1i(this.uniforms.uFogTex, 0);

      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      const rendererStr = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "")
        : String(gl.getParameter(gl.RENDERER) || "");
      this.isSoftwareGL = /swiftshader|llvmpipe|software/i.test(rendererStr);
      this.isWebGL = true;
    } catch (err) {
      console.warn("WebGL init failed, using Canvas 2D fallback:", err);
      this.ctx2d = this.canvas.getContext("2d");
      this._initFallbackDrops();
    }
  }

  _initFallbackDrops() {
    this._fallbackDrops = Array.from({ length: 75 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 2 + Math.random() * 5,
      vy: 0.03 + Math.random() * 0.09
    }));
  }

  resize(width, height, dpr = 1) {
    const safeDpr = this.isSoftwareGL ? 0.5 : Math.min(1.25, Math.max(1, dpr));
    const w = Math.max(1, Math.floor(width * safeDpr));
    const h = Math.max(1, Math.floor(height * safeDpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.isWebGL && this.gl) {
      this.gl.viewport(0, 0, w, h);
    }
  }

  render({ timeSec, sceneA, sceneB, sceneBlend, rainIntensity = 1.0, lampGlow = 0.85 }) {
    if (this.isWebGL && this.gl) {
      const gl = this.gl;
      if (this.fogController.state.dirty) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          this.fogController.canvas
        );
        this.fogController.state.dirty = false;
      }

      gl.uniform2f(this.uniforms.uResolution, this.canvas.width, this.canvas.height);
      gl.uniform1f(this.uniforms.uTime, timeSec);
      gl.uniform1f(this.uniforms.uSceneA, sceneA);
      gl.uniform1f(this.uniforms.uSceneB, sceneB);
      gl.uniform1f(this.uniforms.uSceneBlend, sceneBlend);
      gl.uniform1f(this.uniforms.uRainIntensity, rainIntensity);
      gl.uniform1f(this.uniforms.uLampGlow, lampGlow);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return;
    }

    const ctx = this.ctx2d;
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#0b1428");
    grad.addColorStop(0.6, "#1b213b");
    grad.addColorStop(1, "#2c1e34");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const colors = ["rgba(255,184,107,0.22)", "rgba(80,220,235,0.20)", "rgba(255,110,155,0.18)"];
    for (let i = 0; i < 16; i++) {
      const bx = ((i * 197.3) % w);
      const by = ((i * 131.7) % (h * 0.8));
      const br = 24 + (i % 5) * 18;
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(220, 238, 255, 0.35)";
    for (const d of this._fallbackDrops) {
      d.y = (d.y + d.vy * 0.016) % 1;
      ctx.beginPath();
      ctx.ellipse(d.x * w, d.y * h, d.r * 0.7, d.r * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
