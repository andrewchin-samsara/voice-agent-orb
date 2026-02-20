import { useRef, useEffect, useCallback } from 'react';

/* ============================================
   SHAPE DEFINITIONS
   ============================================ */

/**
 * Each shape is a function (ctx, cx, cy, rx, ry, t, amplitude, config) => void
 * that traces a closed path on the context. The caller fills it.
 */
const SHAPES = {
  Circle: (ctx, cx, cy, rx, _ry, _t, _amp, _cfg) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
  },

  Oval: (ctx, cx, cy, rx, ry, _t, _amp, _cfg) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  },

  Squircle: (ctx, cx, cy, rx, ry, _t, _amp, _cfg) => {
    const n = 4;
    const steps = 120;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const x = cx + rx * Math.sign(cosA) * Math.pow(Math.abs(cosA), 2 / n);
      const y = cy + ry * Math.sign(sinA) * Math.pow(Math.abs(sinA), 2 / n);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  },

  Blob: (ctx, cx, cy, rx, ry, t, amp, cfg) => {
    // Configurable organic wavy shape
    const points = Math.round(cfg.blobPoints ?? 8);
    const wobbleAmp = cfg.blobWobble ?? 0.08;
    const speed = cfg.blobSpeed ?? 1.5;
    const coords = [];

    for (let i = 0; i < points; i++) {
      const angle = (i / points) * Math.PI * 2;
      const wobble =
        1 +
        wobbleAmp * Math.sin(t * speed + i * 2.3) +
        (wobbleAmp * 0.625) * Math.cos(t * (speed * 1.4) + i * 1.7) +
        amp * (wobbleAmp * 1.5) * Math.sin(t * (speed * 2) + i * 1.1);
      coords.push({
        x: cx + rx * wobble * Math.cos(angle),
        y: cy + ry * wobble * Math.sin(angle),
      });
    }

    // Draw smooth closed curve through points (Catmull-Rom -> Bezier)
    ctx.beginPath();
    for (let i = 0; i < points; i++) {
      const curr = coords[i];
      const next = coords[(i + 1) % points];
      const prev = coords[(i - 1 + points) % points];
      const nextNext = coords[(i + 2) % points];

      if (i === 0) ctx.moveTo(curr.x, curr.y);

      const cp1x = curr.x + (next.x - prev.x) / 6;
      const cp1y = curr.y + (next.y - prev.y) / 6;
      const cp2x = next.x - (nextNext.x - curr.x) / 6;
      const cp2y = next.y - (nextNext.y - curr.y) / 6;

      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, next.x, next.y);
    }
    ctx.closePath();
  },

  Diamond: (ctx, cx, cy, rx, ry, _t, _amp, _cfg) => {
    const k = 0.35;
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);
    ctx.bezierCurveTo(cx + rx * k, cy - ry * k, cx + rx * k, cy - ry * k, cx + rx, cy);
    ctx.bezierCurveTo(cx + rx * k, cy + ry * k, cx + rx * k, cy + ry * k, cx, cy + ry);
    ctx.bezierCurveTo(cx - rx * k, cy + ry * k, cx - rx * k, cy + ry * k, cx - rx, cy);
    ctx.bezierCurveTo(cx - rx * k, cy - ry * k, cx - rx * k, cy - ry * k, cx, cy - ry);
    ctx.closePath();
  },

  Pill: (ctx, cx, cy, rx, ry, _t, _amp, _cfg) => {
    const w = rx * 0.75;
    const h = ry;
    const r = w;
    ctx.beginPath();
    ctx.moveTo(cx - w + r, cy - h);
    ctx.lineTo(cx + w - r, cy - h);
    ctx.arcTo(cx + w, cy - h, cx + w, cy - h + r, r);
    ctx.lineTo(cx + w, cy + h - r);
    ctx.arcTo(cx + w, cy + h, cx + w - r, cy + h, r);
    ctx.lineTo(cx - w + r, cy + h);
    ctx.arcTo(cx - w, cy + h, cx - w, cy + h - r, r);
    ctx.lineTo(cx - w, cy - h + r);
    ctx.arcTo(cx - w, cy - h, cx - w + r, cy - h, r);
    ctx.closePath();
  },

  Owl: (ctx, cx, cy, rx, ry, _t, _amp, _cfg) => {
    // Exact Samsara owl logo from SVG path data (viewBox 0 0 22.15 30)
    // Normalized to [-1,1] on each axis so it scales with rx/ry.
    ctx.beginPath();
    ctx.moveTo(cx, cy - ry);

    // Top-left rounded cap
    ctx.bezierCurveTo(
      cx - rx * 0.5526, cy - ry,
      cx - rx,           cy - ry * 0.6768,
      cx - rx,           cy - ry * 0.2777
    );

    // Left straight edge
    ctx.lineTo(cx - rx, cy + ry * 0.2777);

    // Bottom-left rounded cap
    ctx.bezierCurveTo(
      cx - rx,           cy + ry * 0.6768,
      cx - rx * 0.5526, cy + ry,
      cx,                cy + ry
    );

    // Bottom-right rounded cap
    ctx.bezierCurveTo(
      cx + rx * 0.5526, cy + ry,
      cx + rx,           cy + ry * 0.6768,
      cx + rx,           cy + ry * 0.2777
    );

    // Right straight edge
    ctx.lineTo(cx + rx, cy - ry * 0.2777);

    // Top-right rounded cap
    ctx.bezierCurveTo(
      cx + rx,           cy - ry * 0.6768,
      cx + rx * 0.5526, cy - ry,
      cx,                cy - ry
    );

    ctx.closePath();
  },
};

/* ============================================
   COLOR PALETTE DEFINITIONS
   ============================================ */

const PALETTES = {
  Ocean: {
    topHue: 218, midHue: 235, bottomHue: 255,
    satBase: 75, lumBase: 1.0,
  },
  Sunset: {
    topHue: 35, midHue: 15, bottomHue: 340,
    satBase: 82, lumBase: 1.0,
  },
  Aurora: {
    topHue: 155, midHue: 180, bottomHue: 270,
    satBase: 70, lumBase: 1.05,
  },
  Amethyst: {
    topHue: 275, midHue: 290, bottomHue: 310,
    satBase: 68, lumBase: 0.95,
  },
  Ember: {
    topHue: 20, midHue: 5, bottomHue: 350,
    satBase: 88, lumBase: 1.0,
  },
  Mint: {
    topHue: 145, midHue: 165, bottomHue: 190,
    satBase: 60, lumBase: 1.1,
  },
  'Rose Gold': {
    topHue: 340, midHue: 20, bottomHue: 45,
    satBase: 55, lumBase: 1.08,
  },
  Thinking: {
    topHue: 265, midHue: 280, bottomHue: 311,
    satBase: 85, lumBase: 0.95,
  },
};

/* ============================================
   OWL PATH SAMPLING
   ============================================ */

function cubicBezierPt(p0, p1, p2, p3, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
    y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y,
  };
}

function lerp2d(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Sample numPoints evenly-distributed {x,y} points along the owl contour.
 * Segments match SHAPES.Owl exactly.
 */
function sampleOwlPath(cx, cy, rx, ry, numPoints) {
  const segs = [
    { type: 'bezier',
      p0: { x: cx, y: cy - ry },
      p1: { x: cx - rx * 0.5526, y: cy - ry },
      p2: { x: cx - rx, y: cy - ry * 0.6768 },
      p3: { x: cx - rx, y: cy - ry * 0.2777 } },
    { type: 'line',
      p0: { x: cx - rx, y: cy - ry * 0.2777 },
      p1: { x: cx - rx, y: cy + ry * 0.2777 } },
    { type: 'bezier',
      p0: { x: cx - rx, y: cy + ry * 0.2777 },
      p1: { x: cx - rx, y: cy + ry * 0.6768 },
      p2: { x: cx - rx * 0.5526, y: cy + ry },
      p3: { x: cx, y: cy + ry } },
    { type: 'bezier',
      p0: { x: cx, y: cy + ry },
      p1: { x: cx + rx * 0.5526, y: cy + ry },
      p2: { x: cx + rx, y: cy + ry * 0.6768 },
      p3: { x: cx + rx, y: cy + ry * 0.2777 } },
    { type: 'line',
      p0: { x: cx + rx, y: cy + ry * 0.2777 },
      p1: { x: cx + rx, y: cy - ry * 0.2777 } },
    { type: 'bezier',
      p0: { x: cx + rx, y: cy - ry * 0.2777 },
      p1: { x: cx + rx, y: cy - ry * 0.6768 },
      p2: { x: cx + rx * 0.5526, y: cy - ry },
      p3: { x: cx, y: cy - ry } },
  ];

  // Estimate length of each segment for proportional sampling
  const lengths = segs.map((s) => {
    let len = 0;
    let prev = s.p0;
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const pt = s.type === 'line'
        ? lerp2d(s.p0, s.p1, t)
        : cubicBezierPt(s.p0, s.p1, s.p2, s.p3, t);
      const dx = pt.x - prev.x, dy = pt.y - prev.y;
      len += Math.sqrt(dx * dx + dy * dy);
      prev = pt;
    }
    return len;
  });

  const totalLen = lengths.reduce((a, b) => a + b, 0);
  const points = [];

  for (let si = 0; si < segs.length; si++) {
    const s = segs[si];
    const segPts = Math.max(1, Math.round((lengths[si] / totalLen) * numPoints));
    for (let i = 0; i < segPts; i++) {
      const t = i / segPts;
      const pt = s.type === 'line'
        ? lerp2d(s.p0, s.p1, t)
        : cubicBezierPt(s.p0, s.p1, s.p2, s.p3, t);
      points.push(pt);
    }
  }

  return points;
}

/* ============================================
   OWL OUTLINE PULSE — shared helper for Voice Owl 01 & 01b
   ============================================ */

function drawOwlOutlinePulse(ctx, w, h, timestamp, amplitude, config) {
  const cx = w / 2;
  const t = timestamp * 0.001;

  const bob = config.floatRange * Math.sin(t * config.floatSpeed);
  const cy = h * 0.44 + bob;

  const breathe = 1 + config.breatheAmount * Math.sin(t * config.breatheSpeed);
  const baseScale = breathe;
  const rx = config.orbBaseR * baseScale;
  const shapeRatio = config.shapeRatio || 1.35;
  const ry = rx * shapeRatio;

  const palette = config._paletteValues || PALETTES[config.palette] || PALETTES.Ocean;
  const hueShift = config.blendRange * Math.sin(t * config.blendSpeed);
  const activity = Math.min(amplitude * 2.5, 1);
  const sat = Math.max(0, Math.min(100, palette.satBase + config.saturation + activity * 15));
  const lumBoost = Math.max(0.3, palette.lumBase + config.luminance + activity * 0.15);

  const points = sampleOwlPath(cx, cy, rx, ry, 200);
  const numPts = points.length;

  const normals = [];
  for (let i = 0; i < numPts; i++) {
    const prev = points[(i - 1 + numPts) % numPts];
    const next = points[(i + 1) % numPts];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    let nx = -ty, ny = tx;
    const len = Math.sqrt(nx * nx + ny * ny) || 1;
    nx /= len; ny /= len;
    const dx = points[i].x - cx, dy = points[i].y - cy;
    if (nx * dx + ny * dy < 0) { nx = -nx; ny = -ny; }
    normals.push({ x: nx, y: ny });
  }

  const voiceScale = amplitude * (config.voiceBounce * 5.0);
  const sizeScale = config.orbBaseR / 52;
  const baseAmp = 1.0 * sizeScale;
  const voiceAmp = rx * 0.5;
  const lineW = 2.0 * sizeScale;
  const spread = 3 * sizeScale;

  const lines = [
    { hue: palette.topHue + hueShift, off: 0, phase: 0, alpha: 0.95, width: lineW * 1.2 },
    { hue: palette.midHue + hueShift, off: -spread, phase: 1.8, alpha: 0.55, width: lineW },
    { hue: palette.bottomHue + hueShift, off: spread, phase: 3.6, alpha: 0.55, width: lineW },
  ];

  function buildDisplacedPath(phase, baseOffset) {
    ctx.beginPath();
    for (let i = 0; i < numPts; i++) {
      const nx = i / numPts;

      const idle =
        baseAmp * Math.sin(nx * 12.0 + phase) * Math.cos(t * 0.4 + phase * 0.7) +
        baseAmp * 0.5 * Math.sin(nx * 20.0 + phase * 1.3) * Math.cos(t * 0.6 + phase);

      const voice =
        voiceAmp * voiceScale * (
          0.55 * Math.sin(nx * 14.0 + phase) * Math.sin(t * 2.2 + phase) +
          0.3 * Math.sin(nx * 24.0 + phase * 0.7) * Math.sin(t * 3.4 + phase * 1.3) +
          0.18 * Math.sin(nx * 38.0 + phase * 1.5) * Math.sin(t * 4.8 + phase * 0.5)
        );

      const disp = Math.max(0, idle + voice) + baseOffset;
      const px = points[i].x + normals[i].x * disp;
      const py = points[i].y + normals[i].y * disp;

      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  ctx.save();
  ctx.filter = `blur(${6 + activity * 8}px)`;
  for (const line of lines) {
    buildDisplacedPath(line.phase, line.off);
    ctx.strokeStyle = `hsla(${line.hue}, ${sat}%, ${Math.min(55 * lumBoost, 75)}%, ${0.3 * (config.glowIntensity ?? 1)})`;
    ctx.lineWidth = line.width * 4;
    ctx.stroke();
  }
  ctx.restore();

  for (const line of lines) {
    buildDisplacedPath(line.phase, line.off);
    ctx.strokeStyle = `hsla(${line.hue}, ${sat}%, ${Math.min(62 * lumBoost, 82)}%, ${line.alpha})`;
    ctx.lineWidth = line.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/* ============================================
   DRAW VOICE OWL 01 — outline with outward pulsing
   ============================================ */

function drawVoiceOwl01(ctx, w, h, timestamp, amplitude, config) {
  ctx.clearRect(0, 0, w, h);
  drawOwlOutlinePulse(ctx, w, h, timestamp, amplitude, config);
}

/* ============================================
   DRAW VOICE OWL 01b — filled owl with outline pulsing
   ============================================ */

function drawVoiceOwl01b(ctx, w, h, timestamp, amplitude, config) {
  const owlConfig = { ...config, shape: 'Owl' };
  drawOrb(ctx, w, h, timestamp, 0, owlConfig);
  drawOwlOutlinePulse(ctx, w, h, timestamp, amplitude, config);
}

/* ============================================
   DRAW VOICE OWL 02 — filled owl with internal voice lines
   ============================================ */

function drawVoiceOwl02(ctx, w, h, timestamp, amplitude, config) {
  // Draw the filled owl first (reuse drawOrb with Owl shape)
  const owlConfig = { ...config, shape: 'Owl' };
  drawOrb(ctx, w, h, timestamp, 0, owlConfig);

  // Now draw voice waveforms clipped inside the owl
  const cx = w / 2;
  const t = timestamp * 0.001;

  const bob = config.floatRange * Math.sin(t * config.floatSpeed);
  const cy = h * 0.44 + bob;

  const breathe = 1 + config.breatheAmount * Math.sin(t * config.breatheSpeed);
  const rx = config.orbBaseR * breathe;
  const shapeRatio = config.shapeRatio || 1.35;
  const ry = rx * shapeRatio;

  const palette = config._paletteValues || PALETTES[config.palette] || PALETTES.Ocean;
  const hueShift = config.blendRange * Math.sin(t * config.blendSpeed);
  const activity = Math.min(amplitude * 2.5, 1);
  const sat = Math.max(0, Math.min(100, palette.satBase + config.saturation + activity * 15));
  const lumBoost = Math.max(0.3, palette.lumBase + config.luminance + activity * 0.15);

  // Clip to owl shape
  ctx.save();
  SHAPES.Owl(ctx, cx, cy, rx, ry, t, amplitude, config);
  ctx.clip();

  // Draw voice waveforms within the owl bounds
  const voiceScale = amplitude * (config.voiceBounce * 5.0);
  const sizeScale = config.orbBaseR / 52;
  const baseAmp = 1.5 * sizeScale;
  const voiceAmp = ry * 0.6;
  const lineW = 2.0 * sizeScale;
  const spread = 4 * sizeScale;

  const lines = [
    { hue: palette.topHue + hueShift, yOff: 0, phase: 0, alpha: 0.85, width: lineW * 1.2 },
    { hue: palette.midHue + hueShift, yOff: -spread, phase: 1.8, alpha: 0.45, width: lineW },
    { hue: palette.bottomHue + hueShift, yOff: spread, phase: 3.6, alpha: 0.45, width: lineW },
  ];

  const waveLeft = cx - rx * 1.1;
  const waveRight = cx + rx * 1.1;
  const waveWidth = waveRight - waveLeft;

  function drawOwlWavePath(baseY, phase) {
    const segments = 120;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const frac = i / segments;
      const x = waveLeft + frac * waveWidth;
      const nx = frac * 2 - 1;

      const envelope = Math.pow(Math.max(0, 1 - nx * nx), 0.45);

      const idle =
        baseAmp * Math.sin(nx * 5.0 + phase) * Math.cos(t * 0.4 + phase * 0.7) +
        baseAmp * 0.5 * Math.sin(nx * 9.0 + phase * 1.3) * Math.cos(t * 0.6 + phase);

      const voice =
        voiceAmp * voiceScale * (
          0.55 * Math.sin(nx * 6.0 + phase) * Math.sin(t * 2.2 + phase) +
          0.3 * Math.sin(nx * 11.0 + phase * 0.7) * Math.sin(t * 3.4 + phase * 1.3) +
          0.18 * Math.sin(nx * 18.0 + phase * 1.5) * Math.sin(t * 4.8 + phase * 0.5)
        );

      const y = baseY + envelope * (idle + voice);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }

  // Glow pass
  ctx.save();
  ctx.filter = `blur(${5 + activity * 6}px)`;
  for (const line of lines) {
    drawOwlWavePath(cy + line.yOff, line.phase);
    ctx.strokeStyle = `hsla(${line.hue}, ${sat}%, ${Math.min(55 * lumBoost, 75)}%, ${0.25 * (config.glowIntensity ?? 1)})`;
    ctx.lineWidth = line.width * 3;
    ctx.stroke();
  }
  ctx.restore();

  // Crisp pass
  for (const line of lines) {
    drawOwlWavePath(cy + line.yOff, line.phase);
    ctx.strokeStyle = `hsla(${line.hue}, ${sat}%, ${Math.min(70 * lumBoost, 88)}%, ${line.alpha})`;
    ctx.lineWidth = line.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  ctx.restore();
}

/* ============================================
   DEFAULT ORB CONFIG
   ============================================ */

const DEFAULTS = {
  orbBaseR: 52,
};

/* ============================================
   DRAW VOICE LINE
   ============================================ */

function drawVoiceLine(ctx, w, h, timestamp, amplitude, config) {
  const cy = h / 2;
  const t = timestamp * 0.001;

  const palette = config._paletteValues || PALETTES[config.palette] || PALETTES.Ocean;
  const hueShift = config.blendRange * Math.sin(t * config.blendSpeed);
  const activity = Math.min(amplitude * 2.5, 1);
  const sat = Math.max(0, Math.min(100, palette.satBase + config.saturation + activity * 15));
  const lumBoost = Math.max(0.3, palette.lumBase + config.luminance + activity * 0.15);

  ctx.clearRect(0, 0, w, h);

  const voiceScale = amplitude * (config.voiceBounce * 5.0);
  const sizeScale = config.orbBaseR / 52;
  const baseAmp = 1.5 * sizeScale;
  const voiceAmp = h * 0.45;
  const lineW = 2.5 * sizeScale;
  const spread = 5 * sizeScale;

  const lines = [
    { hue: palette.topHue + hueShift, yOff: 0, phase: 0, alpha: 0.95, width: lineW * 1.2 },
    { hue: palette.midHue + hueShift, yOff: -spread, phase: 1.8, alpha: 0.55, width: lineW },
    { hue: palette.bottomHue + hueShift, yOff: spread, phase: 3.6, alpha: 0.55, width: lineW },
  ];

  // Glow pass
  ctx.save();
  ctx.filter = `blur(${6 + activity * 8}px)`;
  for (const line of lines) {
    ctx.beginPath();
    ctx.strokeStyle = `hsla(${line.hue}, ${sat}%, ${Math.min(55 * lumBoost, 75)}%, ${0.3 * (config.glowIntensity ?? 1)})`;
    ctx.lineWidth = line.width * 4;
    drawWavePath(ctx, w, cy + line.yOff, t, line.phase, baseAmp, voiceAmp, voiceScale);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp pass
  for (const line of lines) {
    ctx.beginPath();
    ctx.strokeStyle = `hsla(${line.hue}, ${sat}%, ${Math.min(62 * lumBoost, 82)}%, ${line.alpha})`;
    ctx.lineWidth = line.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawWavePath(ctx, w, cy + line.yOff, t, line.phase, baseAmp, voiceAmp, voiceScale);
    ctx.stroke();
  }
}

function drawWavePath(ctx, w, baseY, t, phase, baseAmp, voiceAmp, voiceScale) {
  const segments = 200;
  for (let i = 0; i <= segments; i++) {
    const x = (i / segments) * w;
    const nx = (i / segments) * 2 - 1;

    // Envelope: concentrated at center, wider fade toward edges
    const envelope = Math.pow(Math.max(0, 1 - nx * nx), 0.45);

    // Standing wave idle: spatial pattern fixed, amplitude gently oscillates with time
    const idle =
      baseAmp * Math.sin(nx * 5.0 + phase) * Math.cos(t * 0.4 + phase * 0.7) +
      baseAmp * 0.5 * Math.sin(nx * 9.0 + phase * 1.3) * Math.cos(t * 0.6 + phase);

    // Standing wave voice: spatial shape stays in place, voice amplitude scales it
    const voice =
      voiceAmp * voiceScale * (
        0.55 * Math.sin(nx * 6.0 + phase) * Math.sin(t * 2.2 + phase) +
        0.3 * Math.sin(nx * 11.0 + phase * 0.7) * Math.sin(t * 3.4 + phase * 1.3) +
        0.18 * Math.sin(nx * 18.0 + phase * 1.5) * Math.sin(t * 4.8 + phase * 0.5)
      );

    const y = baseY + envelope * (idle + voice);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

/* ============================================
   DRAW ORB
   ============================================ */

function drawOrb(ctx, w, h, timestamp, amplitude, config) {
  const cx = w / 2;
  const t = timestamp * 0.001;

  // --- Motion ---
  const bob = config.floatRange * Math.sin(t * config.floatSpeed);
  const cy = h * 0.44 + bob;

  const breathe = 1 + config.breatheAmount * Math.sin(t * config.breatheSpeed);
  const scale = breathe + amplitude * config.voiceBounce;

  const rx = config.orbBaseR * scale;
  const shapeRatio = config.shapeRatio || 1.0;
  const ry = rx * shapeRatio;

  // --- Color ---
  const palette = config._paletteValues || PALETTES[config.palette] || PALETTES.Ocean;
  const hueShift = config.blendRange * Math.sin(t * config.blendSpeed);
  const topHue = palette.topHue + hueShift;
  const midHue = palette.midHue + hueShift;
  const bottomHue = palette.bottomHue + hueShift;

  const activity = Math.min(amplitude * 2.5, 1);
  const sat = Math.max(0, Math.min(100, palette.satBase + config.saturation + activity * 15));
  const lumBoost = Math.max(0.3, palette.lumBase + config.luminance + activity * 0.15);

  ctx.clearRect(0, 0, w, h);

  // --- Rotation ---
  const rotAngle = t * config.rotation;
  if (rotAngle !== 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotAngle);
    ctx.translate(-cx, -cy);
  }

  // Shape function
  const shapeFn = SHAPES[config.shape] || SHAPES.Oval;

  // --- Glow intensity & size ---
  const glowIntensity = config.glowIntensity;
  const glowSizeMul = config.glowSize;

  // -------- CONTAINED GLOW --------
  if (glowIntensity > 0.01) {
    ctx.save();
    ctx.filter = `blur(${14 + amplitude * 10}px)`;

    const glowGrad = ctx.createRadialGradient(
      cx, cy, rx * 0.4,
      cx, cy, Math.max(rx, ry) * glowSizeMul
    );
    glowGrad.addColorStop(0, `hsla(${midHue}, ${sat - 5}%, ${50 * lumBoost}%, ${(0.28 + activity * 0.12) * glowIntensity})`);
    glowGrad.addColorStop(0.5, `hsla(${midHue + 8}, ${sat - 12}%, ${40 * lumBoost}%, ${(0.10 + activity * 0.05) * glowIntensity})`);
    glowGrad.addColorStop(1, 'hsla(240, 50%, 25%, 0)');

    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * glowSizeMul, ry * glowSizeMul, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // -------- SOLID CORE --------
  const coreGrad = ctx.createLinearGradient(cx - rx * 0.2, cy - ry, cx + rx * 0.1, cy + ry);
  coreGrad.addColorStop(0, `hsla(${topHue}, ${Math.min(sat + 8, 100)}%, ${Math.min(64 * lumBoost, 82)}%, 0.97)`);
  coreGrad.addColorStop(0.3, `hsla(${(topHue + midHue) / 2}, ${sat + 3}%, ${Math.min(56 * lumBoost, 74)}%, 0.96)`);
  coreGrad.addColorStop(0.6, `hsla(${midHue}, ${sat}%, ${Math.min(48 * lumBoost, 66)}%, 0.94)`);
  coreGrad.addColorStop(1, `hsla(${bottomHue}, ${sat - 3}%, ${Math.min(40 * lumBoost, 58)}%, 0.90)`);

  ctx.fillStyle = coreGrad;
  shapeFn(ctx, cx, cy, rx, ry, t, amplitude, config);
  ctx.fill();

  // -------- INNER RADIANCE --------
  const innerLightMul = config.innerLight;
  if (innerLightMul > 0.01) {
    const innerGrad = ctx.createRadialGradient(cx - rx * 0.06, cy - ry * 0.12, 0, cx, cy, rx * 0.55);
    innerGrad.addColorStop(0, `hsla(${topHue + 8}, 88%, ${Math.min(76 * lumBoost, 90)}%, ${(0.18 + activity * 0.08) * innerLightMul})`);
    innerGrad.addColorStop(0.45, `hsla(${midHue}, 78%, ${Math.min(60 * lumBoost, 76)}%, ${0.05 * innerLightMul})`);
    innerGrad.addColorStop(1, `hsla(${midHue + 20}, 70%, 50%, 0)`);

    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.03, cy - ry * 0.06, rx * 0.5, ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // -------- EDGE BLEND --------
  const edgeGrad = ctx.createRadialGradient(cx, cy, Math.max(rx, ry) * 0.75, cx, cy, Math.max(rx, ry) * 1.08);
  edgeGrad.addColorStop(0, `hsla(${midHue}, 60%, 40%, 0)`);
  edgeGrad.addColorStop(0.6, `hsla(${bottomHue}, ${sat - 8}%, ${Math.min(35 * lumBoost, 48)}%, 0.12)`);
  edgeGrad.addColorStop(1, `hsla(${bottomHue + 5}, ${sat - 15}%, 28%, 0)`);

  ctx.fillStyle = edgeGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.05, ry * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Restore rotation transform
  if (rotAngle !== 0) {
    ctx.restore();
  }
}

/* ============================================
   useOrb HOOK
   ============================================ */

export default function useOrb({ active, getAmplitude, isTtsSpeaking, params = {} }) {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const logicalRef = useRef({ w: 280, h: 220, rw: 0, rh: 0 });
  const animIdRef = useRef(null);
  const openTimeRef = useRef(0);
  const smoothedRef = useRef(0);
  const thinkingBlendRef = useRef(0);
  const breatheBlendRef = useRef(0);
  const userSpokeInDoneRef = useRef(false);
  const ttsStoppedAtRef = useRef(0);

  // Store params in a ref so the animation loop always reads the latest
  // values WITHOUT restarting. This prevents any flicker while sliding.
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 280;
    const h = rect.height || 220;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    logicalRef.current = { w, h, rw: Math.round(rect.width), rh: Math.round(rect.height) };
    ctxRef.current = ctx;
  }, []);

  useEffect(() => {
    if (!active) {
      if (animIdRef.current) {
        cancelAnimationFrame(animIdRef.current);
        animIdRef.current = null;
      }
      smoothedRef.current = 0;
      return;
    }

    requestAnimationFrame(() => {
      setupCanvas();
      openTimeRef.current = performance.now();

      const loop = (timestamp) => {
        if (!canvasRef.current) return;

        // Re-setup canvas if element size changed (e.g. shape switch)
        const rect = canvasRef.current.getBoundingClientRect();
        if (Math.round(rect.width) !== logicalRef.current.rw ||
            Math.round(rect.height) !== logicalRef.current.rh) {
          setupCanvas();
        }

        const elapsed = timestamp - openTimeRef.current;
        const raw = getAmplitude(elapsed);

        // Read latest params from ref
        const p = paramsRef.current;

        // Voice smoothing (configurable)
        const smoothing = p.voiceSmoothing ?? 0.82;
        smoothedRef.current =
          smoothedRef.current * smoothing + raw * (1 - smoothing);

        const ctx = ctxRef.current;
        if (!ctx) return;

        // Determine shape ratio
        const shape = p.shape ?? 'Oval';
        let shapeRatio = 1.25; // default oval
        if (shape === 'Circle') shapeRatio = 1.0;
        else if (shape === 'Pill') shapeRatio = 1.6;
        else if (shape === 'Diamond') shapeRatio = 1.15;
        else if (shape === 'Squircle') shapeRatio = 1.05;
        else if (shape === 'Blob') shapeRatio = 1.1;
        else if (shape === 'Owl') shapeRatio = 1.35;
        else if (shape === 'Voice Owl 01') shapeRatio = 1.35;
        else if (shape === 'Voice Owl 01b') shapeRatio = 1.35;
        else if (shape === 'Voice Owl 02') shapeRatio = 1.35;

        // Latch: detect user speaking during 'done' phase
        // Only triggers after TTS has been silent long enough for smoothed amplitude to decay
        if (p.phase !== 'done') {
          userSpokeInDoneRef.current = false;
        }
        const ttsSpeaking = isTtsSpeaking ? isTtsSpeaking() : false;
        if (ttsSpeaking) {
          ttsStoppedAtRef.current = 0;
        } else if (ttsStoppedAtRef.current === 0) {
          ttsStoppedAtRef.current = timestamp;
        }
        const TTS_COOLDOWN_MS = 800;
        const ttsCooledDown = ttsStoppedAtRef.current > 0 &&
          timestamp - ttsStoppedAtRef.current > TTS_COOLDOWN_MS;
        if (p.phase === 'done' && smoothedRef.current > 0.03 && !ttsSpeaking && ttsCooledDown) {
          userSpokeInDoneRef.current = true;
        }

        // Blend target: 1 = purple (thinking OR agent responding)
        const wantPurple =
          p.thinking ||
          (p.phase === 'responding' && p.respondColor !== 'Blue') ||
          (p.phase === 'done' && p.respondColor === 'Keep Color' && !userSpokeInDoneRef.current);
        const thinkTarget = wantPurple ? 1 : 0;
        const blendSpeed = 0.04;
        if (p.respondColor === 'Blue' && thinkTarget === 0) {
          const fastBlend = 0.25;
          thinkingBlendRef.current += (0 - thinkingBlendRef.current) * fastBlend;
          if (thinkingBlendRef.current < 0.01) thinkingBlendRef.current = 0;
        } else {
          thinkingBlendRef.current += (thinkTarget - thinkingBlendRef.current) * blendSpeed;
          if (Math.abs(thinkingBlendRef.current - thinkTarget) < 0.001) {
            thinkingBlendRef.current = thinkTarget;
          }
        }
        const tb = thinkingBlendRef.current;

        // Separate breathe blend: only tracks thinking state (not responding)
        const breatheTarget = p.thinking ? 1 : 0;
        breatheBlendRef.current += (breatheTarget - breatheBlendRef.current) * blendSpeed;
        if (Math.abs(breatheBlendRef.current - breatheTarget) < 0.001) {
          breatheBlendRef.current = breatheTarget;
        }
        const bb = breatheBlendRef.current;


        const normalPalette = PALETTES[p.palette] || PALETTES.Ocean;
        const thinkingPalette = PALETTES.Thinking;
        const blendedPalette = tb > 0 ? {
          topHue: normalPalette.topHue + (thinkingPalette.topHue - normalPalette.topHue) * tb,
          midHue: normalPalette.midHue + (thinkingPalette.midHue - normalPalette.midHue) * tb,
          bottomHue: normalPalette.bottomHue + (thinkingPalette.bottomHue - normalPalette.bottomHue) * tb,
          satBase: normalPalette.satBase + (thinkingPalette.satBase - normalPalette.satBase) * tb,
          lumBase: normalPalette.lumBase + (thinkingPalette.lumBase - normalPalette.lumBase) * tb,
        } : null;

        const config = {
          // Base
          orbBaseR: DEFAULTS.orbBaseR * (p.size ?? 1.0),
          shapeRatio,
          shape,

          // Motion
          floatSpeed: p.floatSpeed ?? 0.8,
          floatRange: p.floatRange ?? 2.5,
          breatheSpeed: 2.0,
          breatheAmount: 0.06 * bb,
          rotation: p.rotation ?? 0.0,

          // Color — pass blended palette override when transitioning
          palette: p.palette ?? 'Ocean',
          _paletteValues: blendedPalette,
          blendSpeed: p.blendSpeed ?? 0.6,
          blendRange: p.blendRange ?? 10,
          saturation: p.saturation ?? 0,
          luminance: p.luminance ?? 0,

          // Voice
          voiceBounce: p.voiceBounce ?? 0.38,

          // Blob
          blobPoints: p.blobPoints ?? 8,
          blobWobble: p.blobWobble ?? 0.08,
          blobSpeed: p.blobSpeed ?? 1.5,

          // Glow
          glowIntensity: p.glowIntensity ?? 1.0,
          glowSize: p.glowSize ?? 1.35,
          innerLight: p.innerLight ?? 1.0,
        };

        let drawFn = drawOrb;
        if (shape === 'Voice Line') drawFn = drawVoiceLine;
        else if (shape === 'Voice Owl 01') drawFn = drawVoiceOwl01;
        else if (shape === 'Voice Owl 01b') drawFn = drawVoiceOwl01b;
        else if (shape === 'Voice Owl 02') drawFn = drawVoiceOwl02;
        drawFn(
          ctx,
          logicalRef.current.w,
          logicalRef.current.h,
          timestamp,
          smoothedRef.current,
          config
        );

        animIdRef.current = requestAnimationFrame(loop);
      };

      animIdRef.current = requestAnimationFrame(loop);
    });

    return () => {
      if (animIdRef.current) {
        cancelAnimationFrame(animIdRef.current);
        animIdRef.current = null;
      }
    };
  }, [active, getAmplitude, setupCanvas]);

  // Resize handler
  useEffect(() => {
    if (!active) return;
    const handler = () => setupCanvas();
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, [active, setupCanvas]);

  return { canvasRef };
}

export { SHAPES, PALETTES };
