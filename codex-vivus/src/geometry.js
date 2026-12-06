// src/geometry.js
// Computational geometry for freehand anatomical ink strokes, topological contact graphs,
// multimodal annotated blueprint rendering, ASCII rasterization for text-only fallback models,
// and morphological hybridization welding.

const BLUEPRINT_PALETTE = [
  '#B8332A', '#1F5A8A', '#2B7A4B', '#9A5B13',
  '#6B3FA0', '#16797D', '#A82E6B', '#4B6B1F',
  '#C4511D', '#2E4057', '#7D4E2D', '#3D5A80'
];

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function resamplePolyline(rawPoints, step = 6.5) {
  if (!rawPoints || rawPoints.length === 0) return [];
  if (rawPoints.length === 1) {
    const [x, y] = rawPoints[0];
    return [[x - 4, y], [x + 4, y]];
  }
  const out = [[rawPoints[0][0], rawPoints[0][1]]];
  let acc = 0;
  for (let i = 1; i < rawPoints.length; i++) {
    let [x0, y0] = rawPoints[i - 1];
    const [x1, y1] = rawPoints[i];
    let segLen = Math.hypot(x1 - x0, y1 - y0);
    if (segLen < 1e-4) continue;
    while (acc + segLen >= step) {
      const t = (step - acc) / segLen;
      x0 = x0 + t * (x1 - x0);
      y0 = y0 + t * (y1 - y0);
      out.push([x0, y0]);
      segLen = Math.hypot(x1 - x0, y1 - y0);
      acc = 0;
    }
    acc += segLen;
  }
  const last = rawPoints[rawPoints.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) > 1.5 || out.length === 1) {
    out.push([last[0], last[1]]);
  }
  // Gentle 1-pass smoothing preserving endpoints
  if (out.length >= 4) {
    const smoothed = [out[0]];
    for (let i = 1; i < out.length - 1; i++) {
      smoothed.push([
        out[i - 1][0] * 0.2 + out[i][0] * 0.6 + out[i + 1][0] * 0.2,
        out[i - 1][1] * 0.2 + out[i][1] * 0.6 + out[i + 1][1] * 0.2
      ]);
    }
    smoothed.push(out[out.length - 1]);
    return smoothed;
  }
  return out;
}

export function computeStrokeMetrics(stroke) {
  const pts = stroke.points;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let sx = 0, sy = 0, arcLen = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    sx += x; sy += y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (i > 0) arcLen += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]);
  }
  const n = Math.max(1, pts.length);
  const cx = sx / n;
  const cy = sy / n;
  const width = Math.max(8, maxX - minX);
  const height = Math.max(8, maxY - minY);
  const endDist = pts.length > 2 ? Math.hypot(pts[n - 1][0] - pts[0][0], pts[n - 1][1] - pts[0][1]) : width;
  const closed = Boolean(stroke.closed) || (arcLen > 48 && endDist < Math.max(22, arcLen * 0.16));

  // Covariance principal axis angle
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) {
    const dx = x - cx, dy = y - cy;
    sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
  }
  const principalAngleRad = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const principalAngleDeg = Math.round((principalAngleRad * 180) / Math.PI);
  const approxArea = closed
    ? Math.max(120, polygonAreaAbs(pts))
    : Math.max(80, arcLen * (stroke.thickness || 8));

  return {
    cx, cy, minX, maxX, minY, maxY, width, height,
    arcLen, closed, approxArea, principalAngleRad, principalAngleDeg,
    aspectRatio: Number(( Math.max(width, height) / Math.max(6, Math.min(width, height)) ).toFixed(2))
  };
}

export function polygonAreaAbs(pts) {
  if (pts.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) * 0.5;
}

// If a visitor sketches only a single continuous stroke (e.g. a worm, eel, or single-line beast),
// segment it cleanly into 3 articulated strokes so it still gets multi-joint CPG locomotion!
export function ensureArticulatedStrokes(strokes) {
  const cleaned = strokes
    .filter(s => s && Array.isArray(s.points) && s.points.length >= 2)
    .map((s, idx) => ({
      id: `s${idx}`,
      points: resamplePolyline(s.points, 6.5),
      thickness: clamp(s.thickness || 8, 3, 24),
      ink: s.ink || 'iron_gall',
      closed: s.closed
    }));

  if (cleaned.length !== 1) return cleaned;

  const only = cleaned[0];
  const m = computeStrokeMetrics(only);
  if (only.points.length >= 9 && !m.closed) {
    const n = only.points.length;
    const i1 = Math.floor(n / 3);
    const i2 = Math.floor((2 * n) / 3);
    return [
      { ...only, id: 's0', points: only.points.slice(0, i1 + 1), closed: false },
      { ...only, id: 's1', points: only.points.slice(i1, i2 + 1), closed: false },
      { ...only, id: 's2', points: only.points.slice(i2), closed: false }
    ];
  }
  // Closed single blob: slice into core + two ventral pseudopods along X
  const cx = m.cx, cy = m.cy, rx = m.width * 0.35, ry = m.height * 0.35;
  return [
    { ...only, id: 's0', closed: true },
    {
      id: 's1',
      points: [[cx - rx * 0.6, cy + ry * 0.6], [cx - rx * 0.95, cy + ry * 1.45]],
      thickness: Math.max(5, only.thickness * 0.8),
      ink: only.ink,
      closed: false
    },
    {
      id: 's2',
      points: [[cx + rx * 0.6, cy + ry * 0.6], [cx + rx * 0.95, cy + ry * 1.45]],
      thickness: Math.max(5, only.thickness * 0.8),
      ink: only.ink,
      closed: false
    }
  ];
}

export function pairwiseClosestPoints(ptsA, ptsB) {
  let bestDist = Infinity;
  let bestA = ptsA[0];
  let bestB = ptsB[0];
  for (const a of ptsA) {
    for (const b of ptsB) {
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d < bestDist) {
        bestDist = d;
        bestA = a;
        bestB = b;
      }
    }
  }
  return {
    dist: bestDist,
    ax: bestA[0], ay: bestA[1],
    bx: bestB[0], by: bestB[1],
    mx: (bestA[0] + bestB[0]) * 0.5,
    my: (bestA[1] + bestB[1]) * 0.5
  };
}

function zoneLabel(px, py, m) {
  const rx = (px - m.cx) / Math.max(10, m.width * 0.5);
  const ry = (py - m.cy) / Math.max(10, m.height * 0.5);
  const v = ry < -0.35 ? 'top' : (ry > 0.35 ? 'bottom' : 'mid');
  const h = rx < -0.35 ? 'left' : (rx > 0.35 ? 'right' : 'center');
  return v === 'mid' && h === 'center' ? 'center' : `${v}-${h}`;
}

export function analyzeSketchTopology(strokes) {
  const prepared = ensureArticulatedStrokes(strokes);
  const metricsById = new Map();
  let gMinX = Infinity, gMaxX = -Infinity, gMinY = Infinity, gMaxY = -Infinity;

  for (const s of prepared) {
    const m = computeStrokeMetrics(s);
    metricsById.set(s.id, m);
    gMinX = Math.min(gMinX, m.minX);
    gMaxX = Math.max(gMaxX, m.maxX);
    gMinY = Math.min(gMinY, m.minY);
    gMaxY = Math.max(gMaxY, m.maxY);
  }

  const spanX = Math.max(24, gMaxX - gMinX);
  const spanY = Math.max(24, gMaxY - gMinY);
  const normX = x => Math.round(((x - gMinX) / spanX) * 1000);
  const normY = y => Math.round(((y - gMinY) / spanY) * 1000);

  const strokeSummaries = prepared.map((s, idx) => {
    const m = metricsById.get(s.id);
    const first = s.points[0];
    const last = s.points[s.points.length - 1];
    return {
      id: s.id,
      order: idx,
      shape_type: m.closed ? 'closed_loop' : 'open_limb_or_spine',
      ink_style: s.ink || 'iron_gall',
      thickness_px: Math.round(s.thickness || 8),
      centroid_norm_1000: [normX(m.cx), normY(m.cy)],
      bbox_norm_1000: [normX(m.minX), normY(m.minY), normX(m.maxX), normY(m.maxY)],
      endpoints_norm_1000: [[normX(first[0]), normY(first[1])], [normX(last[0]), normY(last[1])]],
      rel_size_pct: Math.round((m.approxArea / Math.max(1, spanX * spanY)) * 100),
      aspect_ratio: m.aspectRatio,
      axis_angle_deg: m.principalAngleDeg,
      region_in_creature: zoneLabel(m.cx, m.cy, {
        cx: (gMinX + gMaxX) * 0.5,
        cy: (gMinY + gMaxY) * 0.5,
        width: spanX,
        height: spanY
      })
    };
  });

  // Pairwise contacts & near-hinges
  const contacts = [];
  const diag = Math.hypot(spanX, spanY);
  for (let i = 0; i < prepared.length; i++) {
    for (let j = i + 1; j < prepared.length; j++) {
      const sa = prepared[i], sb = prepared[j];
      const cp = pairwiseClosestPoints(sa.points, sb.points);
      const threshold = Math.max(28, diag * 0.14 + (sa.thickness + sb.thickness) * 0.8);
      if (cp.dist <= threshold) {
        contacts.push({
          stroke_a: sa.id,
          stroke_b: sb.id,
          gap_px: Number(cp.dist.toFixed(1)),
          hinge_norm_1000: [normX(cp.mx), normY(cp.my)],
          on_a: zoneLabel(cp.ax, cp.ay, metricsById.get(sa.id)),
          on_b: zoneLabel(cp.bx, cp.by, metricsById.get(sb.id))
        });
      }
    }
  }
  contacts.sort((a, b) => a.gap_px - b.gap_px);

  // 32x18 ASCII stroke-index grid so even text-only free models perceive exact 2D silhouette
  const cols = 32, rows = 18;
  const grid = Array.from({ length: rows }, () => Array(cols).fill('.'));
  const symbols = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  prepared.forEach((s, idx) => {
    const sym = symbols[idx % symbols.length];
    for (const [px, py] of s.points) {
      const gx = clamp(Math.floor(((px - gMinX) / spanX) * (cols - 1)), 0, cols - 1);
      const gy = clamp(Math.floor(((py - gMinY) / spanY) * (rows - 1)), 0, rows - 1);
      grid[gy][gx] = sym;
    }
  });
  const asciiSilhouette = grid.map(r => r.join('')).join('\n');

  return {
    strokes: prepared,
    bounds: { minX: gMinX, maxX: gMaxX, minY: gMinY, maxY: gMaxY, width: spanX, height: spanY },
    strokeSummaries,
    contacts,
    asciiSilhouette
  };
}

// Render an annotated 640x480 blueprint PNG data URL for multimodal vision LLMs
export function renderAnnotatedBlueprintDataURL(topology) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');

  // Vellum background + measurement grid
  ctx.fillStyle = '#F7F3E8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(60, 82, 102, 0.12)';
  ctx.lineWidth = 1;
  for (let x = 40; x < canvas.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, canvas.height - 24); ctx.stroke();
  }
  for (let y = 40; y < canvas.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(canvas.width - 24, y); ctx.stroke();
  }

  // Orientation markers
  ctx.fillStyle = '#4A5568';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DORSAL / TOP (Y=0)', canvas.width / 2, 16);
  ctx.fillText('VENTRAL / GROUND PLANE (Y=1000)', canvas.width / 2, canvas.height - 8);
  ctx.save();
  ctx.translate(13, canvas.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('LEFT (X=0)', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(canvas.width - 11, canvas.height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('RIGHT (X=1000)', 0, 0);
  ctx.restore();

  const { strokes, bounds } = topology;
  const pad = 64;
  const availW = canvas.width - pad * 2;
  const availH = canvas.height - pad * 2;
  const scale = Math.min(availW / Math.max(40, bounds.width), availH / Math.max(40, bounds.height));
  const offX = (canvas.width - bounds.width * scale) * 0.5 - bounds.minX * scale;
  const offY = (canvas.height - bounds.height * scale) * 0.5 - bounds.minY * scale;

  const mapPt = ([x, y]) => [x * scale + offX, y * scale + offY];

  // Draw strokes with distinct high-contrast colors
  strokes.forEach((s, idx) => {
    const color = BLUEPRINT_PALETTE[idx % BLUEPRINT_PALETTE.length];
    const pts = s.points.map(mapPt);
    const m = computeStrokeMetrics(s);

    ctx.save();
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    if (m.closed) {
      ctx.closePath();
      ctx.fillStyle = color + '24';
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = clamp((s.thickness || 8) * scale * 0.85, 3.5, 16);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  });

  // Draw numbered callout badges on top so labels are 100% crisp and unoccluded
  strokes.forEach((s, idx) => {
    const color = BLUEPRINT_PALETTE[idx % BLUEPRINT_PALETTE.length];
    const m = computeStrokeMetrics(s);
    const midPt = m.closed ? [m.cx, m.cy] : s.points[Math.floor(s.points.length * 0.5)];
    const [bx, by] = mapPt(midPt);
    const label = s.id;

    ctx.save();
    ctx.font = 'bold 13px monospace';
    const tw = ctx.measureText(label).width + 10;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - tw / 2, by - 10, tw, 20, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx, by + 0.5);
    ctx.restore();
  });

  return canvas.toDataURL('image/png');
}

// Recombine strokes from Parent A and Parent B according to LLM organ-selection plan
export function buildHybridStrokeAssembly(parentA, parentB, selections) {
  // Normalize both parents into centered coordinates
  const normCreature = (specimen, prefix) => {
    const top = analyzeSketchTopology(specimen.strokes);
    const cx = (top.bounds.minX + top.bounds.maxX) * 0.5;
    const cy = (top.bounds.minY + top.bounds.maxY) * 0.5;
    const scale = 140 / Math.max(60, Math.max(top.bounds.width, top.bounds.height));
    return top.strokes.map(s => {
      const partSpec = specimen.genome?.parts?.find(p => p.id === s.id);
      return {
        sourceKey: `${prefix}:${s.id}`,
        origId: s.id,
        role: partSpec?.role || 'torso',
        ink: s.ink,
        closed: s.closed,
        thickness: clamp((s.thickness || 8) * scale, 4, 18),
        points: s.points.map(([x, y]) => [
          260 + (x - cx) * scale,
          190 + (y - cy) * scale
        ])
      };
    });
  };

  const poolA = normCreature(parentA, 'A');
  const poolB = normCreature(parentB, 'B');
  const poolMap = new Map([...poolA, ...poolB].map(item => [item.sourceKey, item]));

  const chosen = [];
  if (Array.isArray(selections) && selections.length >= 2) {
    for (const sel of selections) {
      const base = poolMap.get(sel.source_stroke);
      if (!base) continue;
      const sc = clamp(sel.scale ?? 1.0, 0.55, 1.5);
      const dx = clamp(sel.offset_x_px ?? 0, -90, 90);
      const dy = clamp(sel.offset_y_px ?? 0, -90, 90);
      const mirrorX = Boolean(sel.mirror_x);
      const m = computeStrokeMetrics(base);
      const pts = base.points.map(([px, py]) => {
        const lx = (px - m.cx) * sc * (mirrorX ? -1 : 1);
        const ly = (py - m.cy) * sc;
        return [m.cx + lx + dx, m.cy + ly + dy];
      });
      chosen.push({
        id: `s${chosen.length}`,
        points: pts,
        thickness: clamp(base.thickness * sc, 4, 20),
        ink: base.ink,
        closed: base.closed,
        inheritedFrom: sel.source_stroke
      });
    }
  }

  // Fallback if selections missed: torso/head from A + appendages from B
  if (chosen.length < 2) {
    const coreA = poolA.filter(p => ['torso', 'head', 'shell'].includes(p.role));
    const limbsB = poolB.filter(p => !['torso'].includes(p.role));
    const fallbackPool = [...(coreA.length ? coreA : [poolA[0]]), ...(limbsB.length ? limbsB : poolB.slice(-2))].filter(Boolean);
    fallbackPool.slice(0, 8).forEach((item, idx) => {
      chosen.push({
        id: `s${idx}`,
        points: item.points,
        thickness: item.thickness,
        ink: item.ink,
        closed: item.closed,
        inheritedFrom: item.sourceKey
      });
    });
  }

  return chosen;
}
