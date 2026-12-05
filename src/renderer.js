// src/renderer.js
// HiDPI HTML5 Canvas renderers for the Glass Vivarium (living biomechanical ecosystem)
// and the Vellum Drafting Plate (freehand ink anatomy & brass caliper compiler scan).

import { clamp, computeStrokeMetrics } from './geometry.js';
import { WORLD_W, WORLD_H } from './physics.js';

export const INK_PALETTE = {
  iron_gall: { stroke: '#231D18', wash: 'rgba(59, 50, 40, 0.17)', label: 'Iron Gall' },
  sanguine:  { stroke: '#7D2E22', wash: 'rgba(140, 59, 43, 0.19)', label: 'Sanguine' },
  verdigris: { stroke: '#1F564D', wash: 'rgba(43, 91, 82, 0.19)',  label: 'Verdigris' },
  prussian:  { stroke: '#214259', wash: 'rgba(46, 82, 102, 0.19)', label: 'Prussian' }
};

export class VivariumRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.xrayMode = false;
    this.motes = Array.from({ length: 38 }, () => ({
      x: Math.random() * WORLD_W,
      y: 35 + Math.random() * 340,
      r: 0.9 + Math.random() * 1.7,
      phase: Math.random() * Math.PI * 2
    }));
    // Static flora anchors along terrain
    this.flora = [
      { x: 95, kind: 'fern', scale: 0.95 },
      { x: 215, kind: 'fern', scale: 0.8 },
      { x: 330, kind: 'reed', scale: 1.05 },
      { x: 475, kind: 'fern', scale: 1.1 },
      { x: 590, kind: 'reed', scale: 0.9 },
      { x: 760, kind: 'kelp', scale: 1.15 },
      { x: 890, kind: 'kelp', scale: 1.3 },
      { x: 1015, kind: 'kelp', scale: 1.0 },
      { x: 1235, kind: 'reed', scale: 0.95 },
      { x: 1330, kind: 'fern', scale: 0.85 }
    ];
  }

  syncSize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.round(rect.width * dpr));
    const h = Math.max(200, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    return { width: w, height: h, cssW: rect.width, cssH: rect.height, dpr };
  }

  // Convert client CSS pixel coords (relative to canvas) to logical WORLD coords (1400 x 540)
  canvasCssToWorld(cssX, cssY) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxX = cssX * dpr;
    const pxY = cssY * dpr;
    const scale = this._lastScale || 1;
    const offX = this._lastOffX || 0;
    const offY = this._lastOffY || 0;
    return {
      wx: clamp((pxX - offX) / scale, 0, WORLD_W),
      wy: clamp((pxY - offY) / scale, 0, WORLD_H)
    };
  }

  render(world) {
    const { width, height } = this.syncSize();
    const ctx = this.ctx;
    ctx.save();

    // Letterbox-free cover/contain hybrid: panorama on desktop, smooth follow-cam on portrait mobile
    const night = clamp(world.timeOfDay, 0, 1);
    this._drawBackdropSky(ctx, width, height, night);

    const aspect = width / Math.max(1, height);
    let scale, offX, offY;
    if (aspect < 1.35) {
      scale = height / (WORLD_H * 1.02);
      const sel = world.getSelectedCreature();
      const focusX = sel && sel.rootPart ? sel.rootPart.x : WORLD_W * 0.5;
      if (this._smoothFocusX === undefined) this._smoothFocusX = focusX;
      this._smoothFocusX += (focusX - this._smoothFocusX) * 0.1;
      const halfVisW = (width / scale) * 0.5;
      const clampedX = Math.max(halfVisW, Math.min(WORLD_W - halfVisW, this._smoothFocusX));
      offX = width * 0.5 - clampedX * scale;
      offY = (height - WORLD_H * scale) * 0.5;
    } else {
      scale = Math.min(width / WORLD_W, height / WORLD_H);
      offX = (width - WORLD_W * scale) * 0.5;
      offY = (height - WORLD_H * scale) * 0.42;
    }

    this._lastScale = scale;
    this._lastOffX = offX;
    this._lastOffY = offY;

    ctx.translate(offX, offY);
    ctx.scale(scale, scale);

    this._drawEtchedGlassGrid(ctx, night);
    this._drawWindAndMotes(ctx, world, night);
    this._drawFlora(ctx, world, night, false);
    this._drawLagoonWaterBack(ctx, world, night);
    this._drawFlora(ctx, world, night, true);
    this._drawNutrients(ctx, world, night);

    // Render all living organisms
    for (const c of world.creatures) {
      const isSelected = c.instanceId === world.selectedCreatureId;
      this._drawLivingSpecimen(ctx, c, world, isSelected, night);
    }

    this._drawLagoonSurfaceHighlight(ctx, world, night);
    this._drawGeologicalCrossSection(ctx, world, night);
    this._drawForcepsTether(ctx, world);

    ctx.restore();
  }

  _drawBackdropSky(ctx, w, h, night) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (night < 0.55) {
      grad.addColorStop(0, '#EAE3D2');
      grad.addColorStop(0.58, '#DFD7C2');
      grad.addColorStop(1, '#CFC5AE');
    } else {
      grad.addColorStop(0, '#141B22');
      grad.addColorStop(0.6, '#1B2630');
      grad.addColorStop(1, '#12181E');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  _drawEtchedGlassGrid(ctx, night) {
    const lineCol = night < 0.55 ? 'rgba(48, 42, 34, 0.065)' : 'rgba(198, 161, 91, 0.08)';
    const textCol = night < 0.55 ? 'rgba(65, 55, 42, 0.36)' : 'rgba(198, 161, 91, 0.42)';
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1;

    for (let x = 100; x < WORLD_W; x += 100) {
      ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, WORLD_H - 18); ctx.stroke();
    }
    for (let y = 80; y < WORLD_H; y += 80) {
      ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(WORLD_W - 20, y); ctx.stroke();
    }

    // Subtle zone labels along upper conservatory glass
    ctx.fillStyle = textCol;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('I · WESTERN CRAG & THERMALS', 145, 26);
    ctx.fillText('II · HERBACEOUS MEADOW', 455, 26);
    ctx.fillText('III · PELAGIC TIDAL BASIN', 900, 26);
    ctx.fillText('IV · LITTORAL TERRACE', 1275, 26);
  }

  _drawWindAndMotes(ctx, world, night) {
    const t = world.clock;
    const wind = world.windStrength;
    ctx.save();
    // Thermal updraft & wind ribbons
    ctx.strokeStyle = night < 0.55 ? 'rgba(92, 82, 66, 0.11)' : 'rgba(165, 200, 210, 0.11)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const baseY = 72 + i * 44;
      const baseX = ((t * (38 + wind * 85) + i * 290) % (WORLD_W + 200)) - 100;
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const px = baseX + s * 6.5;
        const py = baseY + Math.sin(t * 2.1 + s * 0.32 + i) * (5 + Math.abs(wind) * 7);
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Floating atmospheric motes / nocturnal bioluminescent spores
    for (const m of this.motes) {
      m.x = (m.x + (wind * 28 + 6) * 0.016 + WORLD_W) % WORLD_W;
      const py = m.y + Math.sin(t * 1.3 + m.phase) * 8;
      ctx.fillStyle = night < 0.55 ? 'rgba(96, 80, 56, 0.22)' : 'rgba(138, 226, 196, 0.35)';
      ctx.beginPath();
      ctx.arc(m.x, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFlora(ctx, world, night, underwaterOnly) {
    const t = world.clock;
    for (const f of this.flora) {
      const gy = world.terrainY(f.x);
      const isSub = gy > world.waterSurfaceY + 12;
      if (underwaterOnly !== isSub) continue;

      ctx.save();
      ctx.translate(f.x, gy + 2);
      ctx.scale(f.scale, f.scale);

      const sway = isSub
        ? Math.sin(t * 1.6 + f.x * 0.02) * 0.18
        : Math.sin(t * 2.1 + f.x * 0.03) * 0.08 + world.windStrength * 0.22;

      if (f.kind === 'kelp') {
        ctx.strokeStyle = night < 0.55 ? 'rgba(38, 86, 74, 0.52)' : 'rgba(68, 168, 142, 0.48)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        for (let strand = -1; strand <= 1; strand++) {
          ctx.beginPath();
          ctx.moveTo(strand * 6, 0);
          for (let seg = 1; seg <= 6; seg++) {
            const sy = -seg * 13;
            const sx = strand * 6 + Math.sin(t * 2.0 + seg * 0.7 + strand) * 7 + sway * seg * 6;
            ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }
      } else if (f.kind === 'fern') {
        ctx.strokeStyle = night < 0.55 ? 'rgba(66, 84, 52, 0.48)' : 'rgba(96, 134, 88, 0.42)';
        ctx.lineWidth = 2;
        for (let b = -2; b <= 2; b++) {
          const ang = -Math.PI / 2 + b * 0.28 + sway;
          const len = 26 - Math.abs(b) * 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(Math.cos(ang) * len * 0.5, Math.sin(ang) * len * 0.6, Math.cos(ang) * len, Math.sin(ang) * len);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = night < 0.55 ? 'rgba(92, 86, 54, 0.45)' : 'rgba(128, 132, 92, 0.38)';
        ctx.lineWidth = 1.8;
        for (let b = -1; b <= 1; b++) {
          ctx.beginPath();
          ctx.moveTo(b * 4, 0);
          ctx.quadraticCurveTo(b * 5 + sway * 16, -20, b * 7 + sway * 28, -38);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  _drawLagoonWaterBack(ctx, world, night) {
    const ySurf = world.waterSurfaceY;
    const cols = world.waterColsCount;

    ctx.save();
    ctx.beginPath();
    let started = false;
    let firstX = 0, lastX = WORLD_W;

    for (let i = 0; i < cols; i++) {
      const x = (i / (cols - 1)) * WORLD_W;
      const gy = world.terrainY(x);
      const wy = ySurf + world.waterH[i];
      if (gy > ySurf - 6) {
        if (!started) {
          firstX = x;
          ctx.moveTo(x, wy);
          started = true;
        } else {
          ctx.lineTo(x, wy);
        }
        lastX = x;
      }
    }

    if (started) {
      for (let x = lastX; x >= firstX; x -= 12) {
        ctx.lineTo(x, world.terrainY(x) + 6);
      }
      ctx.closePath();

      const wGrad = ctx.createLinearGradient(0, ySurf, 0, WORLD_H);
      if (night < 0.55) {
        wGrad.addColorStop(0, 'rgba(54, 114, 122, 0.34)');
        wGrad.addColorStop(0.6, 'rgba(34, 78, 92, 0.52)');
        wGrad.addColorStop(1, 'rgba(22, 52, 66, 0.68)');
      } else {
        wGrad.addColorStop(0, 'rgba(38, 128, 138, 0.38)');
        wGrad.addColorStop(1, 'rgba(14, 42, 58, 0.76)');
      }
      ctx.fillStyle = wGrad;
      ctx.fill();

      // Subtle underwater caustic shafts
      ctx.clip();
      ctx.fillStyle = night < 0.55 ? 'rgba(255, 248, 225, 0.08)' : 'rgba(120, 240, 220, 0.07)';
      for (let k = 0; k < 7; k++) {
        const cx = 670 + k * 72 + Math.sin(world.clock * 0.9 + k) * 18;
        ctx.beginPath();
        ctx.moveTo(cx - 12, ySurf);
        ctx.lineTo(cx + 16, ySurf);
        ctx.lineTo(cx + 48, WORLD_H);
        ctx.lineTo(cx + 8, WORLD_H);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawLagoonSurfaceHighlight(ctx, world, night) {
    const ySurf = world.waterSurfaceY;
    const cols = world.waterColsCount;

    ctx.save();
    ctx.strokeStyle = night < 0.55 ? 'rgba(244, 250, 248, 0.68)' : 'rgba(132, 238, 228, 0.62)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    let drawing = false;
    for (let i = 0; i < cols; i++) {
      const x = (i / (cols - 1)) * WORLD_W;
      const gy = world.terrainY(x);
      const wy = ySurf + world.waterH[i];
      if (gy > ySurf + 1) {
        if (!drawing) { ctx.moveTo(x, wy); drawing = true; }
        else ctx.lineTo(x, wy);
      } else {
        drawing = false;
      }
    }
    ctx.stroke();

    // Splash droplets
    ctx.fillStyle = night < 0.55 ? 'rgba(54, 114, 122, 0.72)' : 'rgba(132, 238, 228, 0.78)';
    for (const d of world.droplets) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawGeologicalCrossSection(ctx, world, night) {
    ctx.save();
    // Main terrain silhouette extended deep below WORLD_H so there is never a bottom gap
    ctx.beginPath();
    ctx.moveTo(-400, WORLD_H + 500);
    ctx.lineTo(-400, world.terrainY(0));
    for (let x = 0; x <= WORLD_W; x += 8) {
      ctx.lineTo(x, world.terrainY(x));
    }
    ctx.lineTo(WORLD_W + 400, world.terrainY(WORLD_W));
    ctx.lineTo(WORLD_W + 400, WORLD_H + 500);
    ctx.closePath();

    const earthGrad = ctx.createLinearGradient(0, 250, 0, WORLD_H + 260);
    if (night < 0.55) {
      earthGrad.addColorStop(0, '#B8AB8E');
      earthGrad.addColorStop(0.28, '#9A8B6E');
      earthGrad.addColorStop(0.7, '#6E614C');
      earthGrad.addColorStop(1, '#463D31');
    } else {
      earthGrad.addColorStop(0, '#2B302C');
      earthGrad.addColorStop(0.5, '#202220');
      earthGrad.addColorStop(1, '#141514');
    }
    ctx.fillStyle = earthGrad;
    ctx.fill();

    // Engraved ink top crust & geological strata contour lines
    ctx.strokeStyle = night < 0.55 ? '#2E261E' : '#8A795D';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_W; x += 8) {
      const y = world.terrainY(x);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Secondary sedimentary strata lines
    for (const depth of [18, 42, 74]) {
      ctx.strokeStyle = night < 0.55 ? 'rgba(46, 38, 30, 0.16)' : 'rgba(198, 161, 91, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 14) {
        const y = world.terrainY(x) + depth + Math.sin(x * 0.02 + depth) * 3;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawNutrients(ctx, world, night) {
    const t = world.clock;
    for (const n of world.nutrients) {
      const pulse = 1 + Math.sin(t * 3.2 + n.phase) * 0.15;
      const r = n.radius * pulse;
      ctx.save();
      if (n.kind === 'plankton') {
        ctx.fillStyle = night < 0.55 ? 'rgba(46, 138, 120, 0.78)' : 'rgba(110, 245, 212, 0.88)';
        ctx.beginPath();
        ctx.arc(n.x, n.y + Math.sin(t * 2 + n.phase) * 3, r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Botanical spore pod with stem
        const gy = world.terrainY(n.x);
        ctx.strokeStyle = night < 0.55 ? '#4C5E3B' : '#749C64';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(n.x, gy);
        ctx.lineTo(n.x, n.y);
        ctx.stroke();

        ctx.fillStyle = night < 0.55 ? '#B8642A' : '#E89B3C';
        ctx.strokeStyle = '#2B2118';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawLivingSpecimen(ctx, c, world, isSelected, night) {
    ctx.save();

    // Vocal acoustic wave rings when calling
    if (c.callPulse > 0.02) {
      const headPart = [...c.parts.values()].find(p => p.role === 'head' || p.role === 'jaw') || c.rootPart;
      const r = (1 - c.callPulse) * 68 + 12;
      ctx.strokeStyle = night < 0.55
        ? `rgba(158, 59, 40, ${c.callPulse * 0.55})`
        : `rgba(216, 178, 104, ${c.callPulse * 0.65})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(headPart.x, headPart.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(headPart.x, headPart.y, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw appendages first, torso/head on top for clean anatomical layering
    const orderedParts = [...c.parts.values()].sort((a, b) => {
      const rank = r => (r === 'head' || r === 'eye' || r === 'jaw' ? 3 : (r === 'torso' || r === 'shell' ? 2 : 1));
      return rank(a.role) - rank(b.role);
    });

    for (const part of orderedParts) {
      const pts = part.localPts.map(([lx, ly]) => part.localToWorld(lx, ly));
      if (pts.length < 2) continue;

      const inkSpec = INK_PALETTE[part.ink] || INK_PALETTE.iron_gall;
      const baseStrokeColor = night < 0.55 ? (part.pigment || inkSpec.stroke) : lightenHexForNight(part.pigment || inkSpec.stroke);

      ctx.beginPath();
      pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });

      if (part.closed || part.role === 'wheel') {
        ctx.closePath();
        ctx.fillStyle = hexWithAlpha(part.pigment || '#5C4433', night < 0.55 ? 0.24 : 0.34);
        ctx.fill();
      }

      // Subtle sanguine muscle-contraction halo when motor fires strongly
      if (part.muscleStrain > 0.35) {
        ctx.save();
        ctx.strokeStyle = `rgba(176, 68, 44, ${(part.muscleStrain - 0.35) * 0.35})`;
        ctx.lineWidth = part.thickness + 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = baseStrokeColor;
      ctx.lineWidth = part.thickness;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Spokes on wheel parts so rotation is unmistakably legible!
      if (part.role === 'wheel') {
        const r = part.colliders[0]?.r || 16;
        ctx.strokeStyle = baseStrokeColor;
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) {
          const a = part.angle + (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(part.x - Math.cos(a) * r * 0.82, part.y - Math.sin(a) * r * 0.82);
          ctx.lineTo(part.x + Math.cos(a) * r * 0.82, part.y + Math.sin(a) * r * 0.82);
          ctx.stroke();
        }
      }
    }

    // Naturalist blinking eye on head (or anterior torso if no separate head)
    const eyeHost = [...c.parts.values()].find(p => p.role === 'eye')
      || [...c.parts.values()].find(p => p.role === 'head')
      || c.rootPart;
    if (eyeHost) {
      const eyeOffset = eyeHost.localToWorld(c.drawnFacing * Math.min(14, eyeHost.width * 0.22), -Math.min(6, eyeHost.height * 0.15));
      ctx.save();
      ctx.translate(eyeOffset.x, eyeOffset.y);
      if (c.blinkDuration > 0) {
        ctx.strokeStyle = '#1E1914';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-3.5, 0);
        ctx.lineTo(3.5, 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FAF6EC';
        ctx.strokeStyle = '#1E1914';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#181410';
        ctx.beginPath();
        ctx.arc(c.facing * 1.2, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Brass articulation pins & optional X-Ray CPG Phase Rings
    const showKinematics = this.xrayMode || isSelected;
    for (const j of c.joints) {
      const wa = j.parent.localToWorld(j.lp.lx, j.lp.ly);
      if (showKinematics) {
        // Bone link line
        ctx.strokeStyle = isSelected ? 'rgba(198, 161, 91, 0.55)' : 'rgba(198, 161, 91, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(j.parent.x, j.parent.y);
        ctx.lineTo(wa.x, wa.y);
        ctx.lineTo(j.child.x, j.child.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Live CPG oscillator phase ring at motorized joints!
        if (j.motor?.active) {
          const rRing = 8.5;
          ctx.strokeStyle = 'rgba(184, 51, 42, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(wa.x, wa.y, rRing, 0, Math.PI * 2);
          ctx.stroke();

          const px = wa.x + Math.cos(j.currentPhase) * rRing;
          const py = wa.y + Math.sin(j.currentPhase) * rRing;
          ctx.fillStyle = '#B8332A';
          ctx.beginPath();
          ctx.arc(px, py, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Brass hinge pin
      ctx.fillStyle = '#C6A15B';
      ctx.strokeStyle = '#2A2118';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(wa.x, wa.y, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Engraved floating specimen label above selected creature
    if (isSelected) {
      const topY = Math.min(...[...c.parts.values()].map(p => p.y - p.height * 0.5)) - 22;
      const cx = c.rootPart.x;
      const tag = `${c.genome.taxonomy.binomial} · G${c.generation}`;
      ctx.font = 'italic 600 12px "Cormorant Garamond", Georgia, serif';
      const tw = ctx.measureText(tag).width + 16;

      ctx.fillStyle = 'rgba(24, 20, 17, 0.86)';
      ctx.strokeStyle = '#C6A15B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, topY - 11, tw, 20, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F3ECE0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, cx, topY - 0.5);
    }

    ctx.restore();
  }

  _drawForcepsTether(ctx, world) {
    if (!world.dragState) return;
    const { part, worldX, worldY } = world.dragState;
    ctx.save();
    ctx.strokeStyle = '#C6A15B';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(worldX, worldY);
    ctx.lineTo(part.x, part.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#C6A15B';
    ctx.beginPath();
    ctx.arc(worldX, worldY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class DraftingPlateRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.logicalW = 480;
    this.logicalH = 360;
  }

  syncSize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(240, Math.round(rect.width * dpr));
    const h = Math.max(180, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    return { width: w, height: h, rect };
  }

  cssToPlate(cssX, cssY) {
    const rect = this.canvas.getBoundingClientRect();
    return [
      clamp((cssX / Math.max(1, rect.width)) * this.logicalW, 8, this.logicalW - 8),
      clamp((cssY / Math.max(1, rect.height)) * this.logicalH, 8, this.logicalH - 8)
    ];
  }

  render({ strokes, activeStroke = null, mirrorVertical = false, scanState = null }) {
    const { width, height } = this.syncSize();
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(width / this.logicalW, height / this.logicalH);

    // Warm cotton vellum sheet
    const vGrad = ctx.createRadialGradient(
      this.logicalW * 0.5, this.logicalH * 0.5, 30,
      this.logicalW * 0.5, this.logicalH * 0.5, this.logicalW * 0.72
    );
    vGrad.addColorStop(0, '#F8F3E6');
    vGrad.addColorStop(1, '#EAE0C8');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, this.logicalW, this.logicalH);

    // Fine anatomical proportion grid
    ctx.strokeStyle = 'rgba(72, 86, 96, 0.10)';
    ctx.lineWidth = 0.8;
    for (let x = 24; x < this.logicalW; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, this.logicalH - 14); ctx.stroke();
    }
    for (let y = 24; y < this.logicalH; y += 24) {
      ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(this.logicalW - 14, y); ctx.stroke();
    }

    // Ground horizon guide line on plate
    const groundGuideY = 298;
    ctx.strokeStyle = 'rgba(138, 108, 66, 0.34)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(22, groundGuideY);
    ctx.lineTo(this.logicalW - 22, groundGuideY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (mirrorVertical) {
      ctx.strokeStyle = 'rgba(158, 59, 40, 0.32)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(this.logicalW * 0.5, 16);
      ctx.lineTo(this.logicalW * 0.5, this.logicalH - 16);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Subtle engraved plate legend
    ctx.fillStyle = 'rgba(78, 64, 46, 0.45)';
    ctx.font = '600 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('DORSAL', 18, 22);
    ctx.fillText('SUBSTRATE PLANE', 18, groundGuideY - 5);
    ctx.textAlign = 'right';
    ctx.fillText('ANTERIOR →', this.logicalW - 18, 22);

    // Empty-plate invitation watermark when no strokes exist
    if (strokes.length === 0 && !activeStroke) {
      ctx.fillStyle = 'rgba(78, 64, 46, 0.34)';
      ctx.font = 'italic 19px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Sketch any body, limbs, wings, fins, or wheels in ink', this.logicalW * 0.5, this.logicalH * 0.44);
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(78, 64, 46, 0.28)';
      ctx.fillText('NO WORDS · PURE ANATOMICAL FORM', this.logicalW * 0.5, this.logicalH * 0.52);
    }

    // Draw committed strokes
    strokes.forEach((s, idx) => {
      this._drawInkStroke(ctx, s, idx, Boolean(scanState?.active));
    });

    // Draw live stroke in progress
    if (activeStroke && activeStroke.points.length >= 2) {
      this._drawInkStroke(ctx, activeStroke, strokes.length, false);
    }

    // Animated Brass Caliper Scan during LLM compilation!
    if (scanState?.active) {
      const sweepX = ((performance.now() * 0.22) % (this.logicalW - 40)) + 20;
      const grad = ctx.createLinearGradient(sweepX - 36, 0, sweepX + 12, 0);
      grad.addColorStop(0, 'rgba(198, 161, 91, 0)');
      grad.addColorStop(0.8, 'rgba(198, 161, 91, 0.24)');
      grad.addColorStop(1, 'rgba(184, 51, 42, 0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(sweepX - 36, 12, 48, this.logicalH - 24);

      ctx.strokeStyle = '#B8332A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sweepX, 12);
      ctx.lineTo(sweepX, this.logicalH - 12);
      ctx.stroke();

      // Status ribbon at bottom of plate
      ctx.fillStyle = 'rgba(24, 20, 17, 0.88)';
      ctx.fillRect(16, this.logicalH - 38, this.logicalW - 32, 24);
      ctx.fillStyle = '#E8DFCE';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(scanState.message || 'DISSECTING STROKE TOPOLOGY & COMPILING CPG...', this.logicalW * 0.5, this.logicalH - 22);
    }

    ctx.restore();
  }

  _drawInkStroke(ctx, s, idx, showBadge) {
    const pal = INK_PALETTE[s.ink] || INK_PALETTE.iron_gall;
    const m = computeStrokeMetrics(s);

    ctx.save();
    ctx.beginPath();
    s.points.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    if (m.closed) {
      ctx.closePath();
      ctx.fillStyle = pal.wash;
      ctx.fill();
    }
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = s.thickness || 8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    if (showBadge) {
      ctx.fillStyle = '#181410';
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`s${idx}`, m.cx, m.cy - 6);
    }
    ctx.restore();
  }
}

function hexWithAlpha(hex, alpha) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return `rgba(92, 68, 51, ${alpha})`;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lightenHexForNight(hex) {
  if (!hex || !hex.startsWith('#') || hex.length !== 7) return '#D8CBB4';
  const r = Math.min(245, parseInt(hex.slice(1, 3), 16) + 95);
  const g = Math.min(245, parseInt(hex.slice(3, 5), 16) + 95);
  const b = Math.min(245, parseInt(hex.slice(5, 7), 16) + 95);
  return `rgb(${r}, ${g}, ${b})`;
}
