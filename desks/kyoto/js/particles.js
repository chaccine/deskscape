// Particle & Micro-Physics Systems: Rain, Glass Raindrops, Bokeh, Steam, Dust Motes, Petals, Hearts, Key Ripples

export function createParticleSystems() {
  // 1. Bokeh orbs (normalized 0..1 inside window)
  const bokeh = [];
  for (let i = 0; i < 30; i++) {
    bokeh.push({
      x: Math.random(),
      y: 0.25 + Math.random() * 0.72,
      r: 10 + Math.random() * 34,
      colorIdx: i % 5,
      alpha: 0.14 + Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 0.9,
      ring: Math.random() < 0.42
    });
  }

  // 2. Rain streaks in 3 depth layers (normalized 0..1 inside window)
  const rainStreaks = [];
  for (let i = 0; i < 110; i++) {
    const layer = i < 45 ? 0 : i < 85 ? 1 : 2;
    rainStreaks.push({
      x: Math.random() * 1.2 - 0.1,
      y: Math.random(),
      len: layer === 0 ? 14 + Math.random() * 12 : layer === 1 ? 24 + Math.random() * 18 : 38 + Math.random() * 24,
      speed: layer === 0 ? 0.55 + Math.random() * 0.25 : layer === 1 ? 0.95 + Math.random() * 0.35 : 1.45 + Math.random() * 0.45,
      alpha: layer === 0 ? 0.12 : layer === 1 ? 0.20 : 0.30,
      width: layer === 0 ? 0.7 : layer === 1 ? 1.0 : 1.35,
      layer
    });
  }

  // 3. Glass raindrops with sticky-slip physics (normalized 0..1 inside window)
  const glassDrops = [];
  for (let i = 0; i < 48; i++) {
    glassDrops.push({
      x: 0.03 + Math.random() * 0.94,
      y: Math.random() * 0.96,
      r: 1.6 + Math.random() * 3.8,
      vy: 0,
      slipTimer: Math.random() * 6,
      sliding: Math.random() < 0.28,
      wobblePhase: Math.random() * Math.PI * 2,
      trailLen: 0
    });
  }

  // 4. Illuminated dust motes floating in the lamp beam
  const dustMotes = [];
  for (let i = 0; i < 36; i++) {
    dustMotes.push({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.8,
      vx: (Math.random() - 0.5) * 0.012,
      vy: -0.004 - Math.random() * 0.01,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.55
    });
  }

  // 5. Sakura petals (visible in sakura-dusk)
  const petals = [];
  for (let i = 0; i < 24; i++) {
    petals.push({
      x: Math.random(),
      y: Math.random(),
      size: 3.5 + Math.random() * 4.5,
      vx: -0.035 - Math.random() * 0.035,
      vy: 0.045 + Math.random() * 0.04,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.2,
      swayPhase: Math.random() * Math.PI * 2
    });
  }

  // 6. Coffee steam wisps
  const steam = [];
  for (let i = 0; i < 14; i++) {
    steam.push({
      age: Math.random(),
      speed: 0.16 + Math.random() * 0.1,
      offsetX: (Math.random() - 0.5) * 18,
      swayAmp: 7 + Math.random() * 11,
      swayFreq: 2.2 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
      radius: 6 + Math.random() * 10
    });
  }

  return {
    bokeh,
    rainStreaks,
    glassDrops,
    dustMotes,
    petals,
    steam,
    hearts: [],
    keyRipples: [],
    musicNotes: []
  };
}

export function spawnCatHearts(systems, x, y, count = 4) {
  for (let i = 0; i < count; i++) {
    systems.hearts.push({
      x: x + (Math.random() - 0.5) * 44,
      y: y - 10 - Math.random() * 16,
      vx: (Math.random() - 0.5) * 18,
      vy: -28 - Math.random() * 22,
      size: 6 + Math.random() * 5,
      life: 0,
      maxLife: 1.5 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2
    });
  }
}

export function spawnKeyRipple(systems, x, y) {
  systems.keyRipples.push({
    x,
    y,
    life: 0,
    maxLife: 0.65,
    maxR: 62 + Math.random() * 28
  });
}

export function spawnMusicNotes(systems, x, y) {
  const glyphs = ["♪", "♫"];
  for (let i = 0; i < 2; i++) {
    systems.musicNotes.push({
      x: x + (Math.random() - 0.5) * 28,
      y: y - 8,
      vx: (Math.random() - 0.5) * 16,
      vy: -24 - Math.random() * 16,
      glyph: glyphs[i % glyphs.length],
      life: 0,
      maxLife: 1.8 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2
    });
  }
}

export function updateParticles(systems, dt, theme, state) {
  const rainMult = Math.max(0.08, theme.rainIntensity);

  // Rain streaks
  for (const r of systems.rainStreaks) {
    r.y += r.speed * dt * (0.65 + rainMult * 0.55);
    r.x -= r.speed * 0.22 * dt * (0.65 + rainMult * 0.55);
    if (r.y > 1.08) {
      r.y = -0.08;
      r.x = Math.random() * 1.25 - 0.05;
    }
    if (r.x < -0.15) r.x = 1.1;
  }

  // Glass raindrops with sticky-slip physics
  for (const d of systems.glassDrops) {
    d.slipTimer -= dt;
    if (d.slipTimer <= 0) {
      d.sliding = !d.sliding;
      d.slipTimer = d.sliding ? 1.2 + Math.random() * 2.8 : 2.5 + Math.random() * 5.0;
    }
    if (d.sliding && rainMult > 0.12) {
      const targetVy = (0.022 + d.r * 0.008) * (0.4 + rainMult * 0.8);
      d.vy += (targetVy - d.vy) * Math.min(1, dt * 3);
      d.y += d.vy * dt;
      d.x += Math.sin(d.y * 28 + d.wobblePhase) * 0.0018 * dt * 60;
      d.trailLen = Math.min(34, d.trailLen + d.vy * 140 * dt);
    } else {
      d.vy *= Math.max(0, 1 - dt * 5);
      d.trailLen = Math.max(0, d.trailLen - dt * 6);
    }
    if (d.y > 1.02) {
      d.y = -0.02;
      d.x = 0.03 + Math.random() * 0.94;
      d.trailLen = 0;
      d.vy = 0;
    }
  }

  // Dust motes
  for (const m of systems.dustMotes) {
    m.x += (m.vx + Math.sin(m.phase) * 0.004) * dt;
    m.y += m.vy * dt;
    m.phase += dt * 0.8;
    if (m.y < -0.05) {
      m.y = 1.05;
      m.x = Math.random();
    }
    if (m.x < -0.05) m.x = 1.05;
    if (m.x > 1.05) m.x = -0.05;
  }

  // Sakura petals
  if (theme.petalMode) {
    for (const p of systems.petals) {
      p.swayPhase += dt * 1.6;
      p.x += (p.vx + Math.sin(p.swayPhase) * 0.015) * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;
      if (p.y > 1.06 || p.x < -0.06) {
        p.y = -0.05;
        p.x = 0.1 + Math.random() * 1.05;
      }
    }
  }

  // Coffee steam
  const steamBoost = state.coffeeSteamBoost > 0 ? 1.55 : 1.0;
  for (const s of systems.steam) {
    s.age += s.speed * dt * steamBoost;
    if (s.age >= 1) {
      s.age = 0;
      s.offsetX = (Math.random() - 0.5) * 16;
      s.phase = Math.random() * Math.PI * 2;
    }
  }

  // Floating hearts
  for (let i = systems.hearts.length - 1; i >= 0; i--) {
    const h = systems.hearts[i];
    h.life += dt;
    h.x += (h.vx + Math.sin(h.life * 4 + h.phase) * 12) * dt;
    h.y += h.vy * dt;
    if (h.life >= h.maxLife) systems.hearts.splice(i, 1);
  }

  // Key ripples
  for (let i = systems.keyRipples.length - 1; i >= 0; i--) {
    const k = systems.keyRipples[i];
    k.life += dt;
    if (k.life >= k.maxLife) systems.keyRipples.splice(i, 1);
  }

  // Music notes
  for (let i = systems.musicNotes.length - 1; i >= 0; i--) {
    const n = systems.musicNotes[i];
    n.life += dt;
    n.x += (n.vx + Math.sin(n.life * 3 + n.phase) * 10) * dt;
    n.y += n.vy * dt;
    if (n.life >= n.maxLife) systems.musicNotes.splice(i, 1);
  }
}
