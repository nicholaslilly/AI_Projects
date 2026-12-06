// src/physics.js
// 480Hz XPBD Articulated Biomechanics + Central Pattern Generator (CPG) Muscle Solver,
// 1D Shallow-Water Tidal Lagoon Waves, Ecological Ethology, and Proprioceptive Telemetry.

import { clamp, computeStrokeMetrics, ensureArticulatedStrokes } from './geometry.js';

export const WORLD_W = 1400;
export const WORLD_H = 540;

const TISSUE_DENSITY = {
  bone: 1.28,
  chitin: 1.15,
  keratin_horn: 1.22,
  muscle: 1.0,
  cartilage: 0.86,
  feather_membrane: 0.44,
  buoyant_sac: 0.34
};

class BodyPart {
  constructor(stroke, spec) {
    this.id = stroke.id;
    this.role = spec.role || 'torso';
    this.label = spec.anatomical_label || this.role;
    this.tissue = spec.tissue || 'muscle';
    this.pigment = spec.pigment_hex || '#3B3228';
    this.ink = stroke.ink || 'iron_gall';
    this.groundContact = Boolean(
      spec.ground_contact ?? ['foot', 'lower_limb', 'wheel', 'tentacle'].includes(this.role)
    );

    const m = computeStrokeMetrics(stroke);
    this.closed = m.closed;
    this.x = m.cx;
    this.y = m.cy;
    this.px = this.x;
    this.py = this.y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.pAngle = 0;
    this.omega = 0;

    this.localPts = stroke.points.map(([px, py]) => [px - m.cx, py - m.cy]);
    this.width = m.width;
    this.height = m.height;
    this.span = Math.hypot(m.width, m.height);
    this.thickness = clamp(stroke.thickness || 8, 4, 22);
    this.radius = clamp(this.closed ? Math.min(m.width, m.height) * 0.36 : this.thickness * 0.72, 4.5, 26);

    const rho = TISSUE_DENSITY[this.tissue] || 1.0;
    const rawMass = rho * (m.width * m.height) * 0.0038;
    this.mass = clamp(rawMass, 0.42, 7.8);
    this.invMass = 1 / this.mass;
    this.inertia = this.mass * (m.width * m.width + m.height * m.height) / 9.5;
    this.invInertia = 1 / Math.max(42, this.inertia);

    const n = this.localPts.length;
    const dx = this.localPts[n - 1][0] - this.localPts[0][0];
    const dy = this.localPts[n - 1][1] - this.localPts[0][1];
    this.axisAngle = Math.hypot(dx, dy) > 6 ? Math.atan2(dy, dx) : m.principalAngleRad;

    this.colliders = [];
    if (this.role === 'wheel') {
      this.colliders.push({ lx: 0, ly: 0, r: Math.max(m.width, m.height) * 0.47 });
    } else {
      const count = Math.min(5, Math.max(2, n));
      for (let i = 0; i < count; i++) {
        const idx = Math.floor((i / Math.max(1, count - 1)) * (n - 1));
        const [lx, ly] = this.localPts[idx];
        this.colliders.push({ lx, ly, r: this.radius });
      }
    }
    this.muscleStrain = 0;
  }

  localToWorld(lx, ly) {
    const c = Math.cos(this.angle), s = Math.sin(this.angle);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  worldToLocal(wx, wy) {
    const dx = wx - this.x, dy = wy - this.y;
    const c = Math.cos(-this.angle), s = Math.sin(-this.angle);
    return { lx: dx * c - dy * s, ly: dx * s + dy * c };
  }
}

function closestPartWorldAnchor(partA, partB) {
  let best = { dist: Infinity, wx: (partA.x + partB.x) * 0.5, wy: (partA.y + partB.y) * 0.5 };
  for (const [ax, ay] of partA.localPts) {
    const wa = partA.localToWorld(ax, ay);
    for (const [bx, by] of partB.localPts) {
      const wb = partB.localToWorld(bx, by);
      const d = Math.hypot(wa.x - wb.x, wa.y - wb.y);
      if (d < best.dist) {
        best = { dist: d, wx: (wa.x + wb.x) * 0.5, wy: (wa.y + wb.y) * 0.5 };
      }
    }
  }
  return best;
}

let NEXT_INSTANCE_ID = 1;

export class LivingSpecimen {
  constructor({ speciesId, strokes, genome, world, spawnX = null, spawnY = null, generation = 1, lineage = null }) {
    this.instanceId = `org_${NEXT_INSTANCE_ID++}`;
    this.speciesId = speciesId;
    this.strokes = ensureArticulatedStrokes(strokes);
    this.genome = structuredClone(genome);
    this.generation = generation;
    this.lineage = lineage; // { parentA, parentB, note } or null
    this.drawnFacing = this.genome.facing === 'left' ? -1 : 1;
    this.facing = this.drawnFacing;

    // Normalize sketch scale to vivarium proportion (~85-135px body span)
    this._buildNormalizedParts(world, spawnX, spawnY);

    this.age = 0;
    this.energy = 0.82;
    this.mood = 'foraging'; // 'foraging' | 'hunting' | 'fleeing' | 'courting' | 'swimming'
    this.callPulse = 0;     // visual vocal ring 0..1
    this.callCooldown = 1.2 + Math.random() * 2.5;
    this.blinkTimer = 2.0 + Math.random() * 3.0;
    this.blinkDuration = 0;
    this.turnCooldown = 0;
    this.wasSubmerged = false;

    // Rolling 5s proprioceptive telemetry
    this.telemetryWindow = {
      windowStartAge: 0,
      prevRootX: this.rootPart.x,
      forwardDist: 0,
      samples: 0,
      groundSamples: 0,
      waterSamples: 0,
      invertedSamples: 0,
      jointStallSamples: 0
    };
    this.latestMetrics = {
      forward_speed_px_s: 0,
      upright_stability_pct: 100,
      inversion_pct: 0,
      ground_duty_pct: 50,
      submerged_pct: 0
    };
    this.speedHistory = []; // sparkline array
    this.gaitLog = [];      // evolution diagnosis history
  }

  _buildNormalizedParts(world, explicitX, explicitY) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const s of this.strokes) {
      for (const [x, y] of s.points) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
    const rawSpan = Math.max(45, Math.max(maxX - minX, maxY - minY));
    const targetSpan = clamp(rawSpan * 0.48, 72, 128);
    const scale = targetSpan / rawSpan;
    const cx0 = (minX + maxX) * 0.5;
    const cy0 = (minY + maxY) * 0.5;

    const scaledStrokes = this.strokes.map(s => ({
      ...s,
      thickness: clamp((s.thickness || 8) * scale, 4, 16),
      points: s.points.map(([x, y]) => [(x - cx0) * scale, (y - cy0) * scale])
    }));

    this.parts = new Map();
    for (const s of scaledStrokes) {
      const spec = this.genome.parts.find(p => p.id === s.id) || { id: s.id, role: 'torso', tissue: 'muscle' };
      this.parts.set(s.id, new BodyPart(s, spec));
    }

    const rootSpec = this.genome.parts.find(p => !p.parent_id) || this.genome.parts[0];
    this.rootId = rootSpec ? rootSpec.id : scaledStrokes[0].id;
    this.rootPart = this.parts.get(this.rootId) || [...this.parts.values()][0];

    // Pick habitat-matched default spawn coordinate if not explicitly supplied
    const zone = this.genome.ecology?.preferred_zone || 'meadow';
    let sx = explicitX;
    let sy = explicitY;
    if (sx === null || sx === undefined) {
      if (zone === 'lagoon') sx = 830 + (Math.random() - 0.5) * 180;
      else if (zone === 'littoral') sx = 665 + (Math.random() - 0.5) * 80;
      else if (zone === 'canopy_air' || zone === 'highland') sx = 155 + (Math.random() - 0.5) * 80;
      else sx = 410 + (Math.random() - 0.5) * 190;
    }
    sx = clamp(sx, 85, WORLD_W - 85);

    let maxBottom = -Infinity;
    for (const p of this.parts.values()) {
      for (const col of p.colliders) {
        maxBottom = Math.max(maxBottom, p.y + col.ly + col.r);
      }
    }

    const gy = world.terrainY(sx);
    if (sy === null || sy === undefined) {
      if (zone === 'lagoon' && world.isXInLagoon(sx)) {
        sy = (world.waterSurfaceY + gy) * 0.52;
      } else if (zone === 'canopy_air') {
        sy = gy - maxBottom - 78;
      } else {
        sy = gy - maxBottom - 8;
      }
    } else {
      sy = sy - maxBottom * 0.35;
    }

    for (const p of this.parts.values()) {
      p.x += sx;
      p.y += sy;
      p.px = p.x;
      p.py = p.y;
    }

    this._rebuildJoints();
    this.totalMass = [...this.parts.values()].reduce((acc, p) => acc + p.mass, 0);
  }

  _rebuildJoints() {
    this.joints = [];
    for (const spec of this.genome.parts) {
      if (spec.id === this.rootId) continue;
      const child = this.parts.get(spec.id);
      const parent = this.parts.get(spec.parent_id) || this.rootPart;
      if (!child || !parent || child === parent) continue;
      const anchor = closestPartWorldAnchor(parent, child);
      const lp = parent.worldToLocal(anchor.wx, anchor.wy);
      const lc = child.worldToLocal(anchor.wx, anchor.wy);
      this.joints.push({
        id: `${parent.id}->${child.id}`,
        childId: child.id,
        parent,
        child,
        lp,
        lc,
        restRelAngle: child.angle - parent.angle,
        role: spec.role,
        motor: spec.motor,
        currentPhase: 0
      });
    }
  }

  // Hot-patch CPG gait controller live without resetting position!
  applyGaitGenomeUpdate(newGenome, diagnosis = '') {
    this.genome = structuredClone(newGenome);
    this.generation += 1;
    for (const spec of this.genome.parts) {
      const part = this.parts.get(spec.id);
      if (part) part.groundContact = Boolean(spec.ground_contact);
    }
    for (const j of this.joints) {
      const spec = this.genome.parts.find(p => p.id === j.childId);
      if (spec && spec.motor) {
        j.motor = spec.motor;
      }
    }
    if (diagnosis) {
      this.gaitLog.unshift({ gen: this.generation, diagnosis, atSpeed: this.latestMetrics.forward_speed_px_s });
    }
    // Reset telemetry window for clean post-patch comparison
    this.telemetryWindow.windowStartAge = this.age;
    this.telemetryWindow.prevRootX = this.rootPart.x;
    this.telemetryWindow.forwardDist = 0;
    this.telemetryWindow.samples = 0;
    this.telemetryWindow.groundSamples = 0;
    this.telemetryWindow.waterSamples = 0;
    this.telemetryWindow.invertedSamples = 0;
  }

  // Flip horizontal heading cleanly when turning around at shore/cliff/prey (mirrors 2D side-view silhouette)
  reverseHeading(force = false) {
    if (!force && this.turnCooldown > 0) return;
    this.facing *= -1;
    this.turnCooldown = 1.4;
    const rx = this.rootPart ? this.rootPart.x : 0;
    for (const p of this.parts.values()) {
      p.localPts = p.localPts.map(([lx, ly]) => [-lx, ly]);
      p.colliders = p.colliders.map(c => ({ lx: -c.lx, ly: c.ly, r: c.r }));
      p.axisAngle = Math.PI - p.axisAngle;
      p.x = 2 * rx - p.x;
      p.px = p.x;
      p.angle = -p.angle;
      p.pAngle = p.angle;
      p.vx = -p.vx * 0.25;
      p.omega = -p.omega * 0.25;
    }
    for (const j of this.joints) {
      j.lp = { lx: -j.lp.lx, ly: j.lp.ly };
      j.lc = { lx: -j.lc.lx, ly: j.lc.ly };
      j.restRelAngle = -j.restRelAngle;
    }
  }

  cpgWave(waveform, phase) {
    const s = Math.sin(phase);
    if (waveform === 'stride_asym') {
      return s >= 0 ? Math.pow(s, 0.75) : -Math.pow(-s, 1.35);
    }
    if (waveform === 'pulse') {
      const u = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return u < 1.12 ? Math.sin((u / 1.12) * Math.PI) : -0.24;
    }
    if (waveform === 'triangle') {
      return (2 / Math.PI) * Math.asin(s);
    }
    return s;
  }
}

export class VivariumWorld {
  constructor(audio = null) {
    this.audio = audio;
    this.creatures = [];
    this.selectedCreatureId = null;

    // Physical environment controls (manipulated directly via brass levers!)
    this.gravityScale = 1.0;    // 0.35g .. 1.85g
    this.tideLevel = 0.45;      // 0.0 (low tide) .. 1.0 (flooded archipelago)
    this.windStrength = 0.28;   // -1.0 .. +1.0
    this.timeOfDay = 0.22;      // 0 = golden morning, 0.5 = dusk, 0.85 = bioluminescent night

    // 1D shallow-water ripple wave columns
    this.waterColsCount = 96;
    this.waterH = new Float32Array(this.waterColsCount);
    this.waterV = new Float32Array(this.waterColsCount);

    // Droplets & spore particles + nutrient flora
    this.droplets = [];
    this.nutrients = [];
    this._seedInitialNutrients();

    // Forceps drag constraint
    this.dragState = null; // { creature, part, worldX, worldY }
    this.clock = 0;
  }

  get waterSurfaceY() {
    // Higher tideLevel => smaller Y (higher water surface)
    return 408 - this.tideLevel * 108;
  }

  isXInLagoon(x) {
    const ySurf = this.waterSurfaceY;
    return this.terrainY(x) > ySurf + 4;
  }

  inWater(x, y) {
    const surf = this.waterSurfaceY;
    return y > surf && this.terrainY(x) > surf + 2;
  }

  terrainY(x) {
    const cx = clamp(x, 0, WORLD_W);
    // Western crag (0..260) -> Meadow hills (260..640) -> Tidal Lagoon basin (640..1150) -> Eastern dune (1150..1400)
    if (cx < 260) {
      const u = cx / 260;
      return 248 + 76 * Math.pow(u, 1.45) - 18 * Math.sin(u * Math.PI * 2);
    }
    if (cx < 640) {
      const u = (cx - 260) / 380;
      return 324 + 20 * Math.sin(u * Math.PI * 2.5) - 8 * Math.cos(u * Math.PI);
    }
    if (cx < 1160) {
      const u = (cx - 640) / 520;
      return 332 + 148 * Math.sin(u * Math.PI); // Deep lagoon bed down to Y=480
    }
    const u = (cx - 1160) / 240;
    return 332 - 58 * Math.pow(u, 1.15);
  }

  terrainNormal(x) {
    const dx = 2.5;
    const dy = this.terrainY(x + dx) - this.terrainY(x - dx);
    const len = Math.hypot(2 * dx, dy);
    return { nx: dy / len, ny: -(2 * dx) / len, tx: (2 * dx) / len, ty: dy / len };
  }

  disturbWater(x, impulse = 4.0) {
    const idx = Math.floor((clamp(x, 0, WORLD_W) / WORLD_W) * (this.waterColsCount - 1));
    for (let k = -2; k <= 2; k++) {
      const j = idx + k;
      if (j >= 0 && j < this.waterColsCount) {
        this.waterV[j] += impulse * (1 - Math.abs(k) * 0.28);
      }
    }
  }

  spawnSplashDroplets(x, y, count = 7, speed = 110) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.2 + Math.random() * 0.6);
      const sp = speed * (0.45 + Math.random() * 0.75);
      this.droplets.push({
        x, y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        life: 0.55 + Math.random() * 0.35
      });
    }
  }

  _seedInitialNutrients() {
    this.nutrients = [];
    for (let i = 0; i < 14; i++) {
      this.spawnRandomNutrient();
    }
  }

  spawnRandomNutrient(wx = null, wy = null) {
    if (this.nutrients.length >= 28) return;
    const x = wx ?? (90 + Math.random() * (WORLD_W - 180));
    const gy = this.terrainY(x);
    const aquatic = gy > this.waterSurfaceY + 18;
    const y = wy ?? (aquatic
      ? this.waterSurfaceY + 18 + Math.random() * Math.max(12, gy - this.waterSurfaceY - 28)
      : gy - 10 - Math.random() * 14);
    this.nutrients.push({
      id: `nut_${Math.random().toString(36).slice(2, 8)}`,
      x,
      y,
      kind: aquatic ? 'plankton' : 'spore_pod',
      radius: aquatic ? 5.5 : 6.5,
      phase: Math.random() * Math.PI * 2
    });
  }

  addSpecimen(opts) {
    const creature = new LivingSpecimen({ ...opts, world: this });
    // Cap active vivarium population at 10 for crisp 60fps legibility
    if (this.creatures.length >= 10) {
      const victimIdx = this.creatures.findIndex(c => c.instanceId !== this.selectedCreatureId);
      if (victimIdx !== -1) this.creatures.splice(victimIdx, 1);
    }
    this.creatures.push(creature);
    this.selectedCreatureId = creature.instanceId;

    // Trigger birth call!
    const pan = ((creature.rootPart.x / WORLD_W) * 2 - 1) * 0.8;
    creature.callPulse = 1.0;
    if (this.audio) {
      this.audio.playIncarnationChord();
      setTimeout(() => {
        this.audio.playCreatureCall(creature.genome.vocal_tract, {
          pan,
          underwater: this.inWater(creature.rootPart.x, creature.rootPart.y)
        });
      }, 180);
    }
    return creature;
  }

  getSelectedCreature() {
    return this.creatures.find(c => c.instanceId === this.selectedCreatureId) || this.creatures[this.creatures.length - 1] || null;
  }

  pickCreatureAt(wx, wy, maxDist = 42) {
    let best = null;
    let bestD = maxDist;
    for (const c of this.creatures) {
      for (const p of c.parts.values()) {
        const d = Math.hypot(p.x - wx, p.y - wy);
        if (d < bestD + p.radius * 0.6) {
          bestD = d;
          best = { creature: c, part: p };
        }
      }
    }
    return best;
  }

  getBiomeContextSummary() {
    return {
      gravity_g: Number(this.gravityScale.toFixed(2)),
      tide_level: this.tideLevel > 0.68 ? 'high_flood_archipelago' : (this.tideLevel < 0.22 ? 'arid_low_tide' : 'temperate_tidal_lagoon'),
      wind_regime: Math.abs(this.windStrength) > 0.6 ? 'strong_canyon_gale' : 'gentle_thermal_updraft',
      active_species: this.creatures.slice(-5).map(c => ({
        binomial: c.genome.taxonomy.binomial,
        diet: c.genome.ecology.diet,
        zone: c.genome.ecology.preferred_zone
      }))
    };
  }

  step(rawDt) {
    const dt = clamp(rawDt, 1 / 120, 1 / 30);
    this.clock += dt;

    this._stepShallowWater(dt);
    this._stepDropletsAndNutrients(dt);
    this._stepEcologicalInteractions(dt);

    const substeps = 8;
    const h = dt / substeps;
    const gravity = 580 * this.gravityScale;

    for (const c of this.creatures) {
      c.turnCooldown = Math.max(0, c.turnCooldown - dt);
      c.callPulse = Math.max(0, c.callPulse - dt * 1.4);
      c.callCooldown -= dt;
      c.blinkTimer -= dt;
      if (c.blinkTimer <= 0) {
        c.blinkDuration = 0.14;
        c.blinkTimer = 2.4 + Math.random() * 3.8;
      }
      if (c.blinkDuration > 0) c.blinkDuration = Math.max(0, c.blinkDuration - dt);

      const speedBoost = c.mood === 'fleeing' ? 1.32 : (c.mood === 'hunting' ? 1.22 : 1.0);
      const drive = clamp(c.genome.ecology?.speed_drive || 0.95, 0.35, 1.5) * speedBoost;
      const baseFreq = clamp((c.genome.base_freq_hz || 1.9) * drive, 0.45, 4.4);
      const hasWings = [...c.parts.values()].some(pt => pt.role === 'wing' || pt.tissue === 'feather_membrane');
      const root = c.rootPart;

      for (let sub = 0; sub < substeps; sub++) {
        c.age += h;
        const omegaBase = Math.PI * 2 * baseFreq * c.age;
        let anyGroundThisSub = false;
        let submergedParts = 0;

        // 1. External Forces
        for (const p of c.parts.values()) {
          p.px = p.x;
          p.py = p.y;
          p.pAngle = p.angle;

          const subWater = this.inWater(p.x, p.y);
          if (subWater) submergedParts++;

          let fx = this.windStrength * 26 * p.mass;
          let fy = p.mass * gravity;

          if (subWater) {
            const isPelagic = c.genome.ecology?.preferred_zone === 'lagoon' || c.genome.locomotion_mode === 'aquatic_swim';
            const buoy = p.tissue === 'buoyant_sac' ? 1.36 : (isPelagic ? 0.99 : 0.94);
            fy -= p.mass * gravity * buoy;

            // Gentle swim-bladder depth regulation so pelagic swimmers stay comfortably mid-lagoon
            if (isPelagic && p === root) {
              const targetDepthY = (this.waterSurfaceY + this.terrainY(p.x)) * 0.56;
              fy += (targetDepthY - p.y) * 5.5 * p.mass - p.vy * 1.4 * p.mass;
            }

            const ax = Math.cos(p.angle + p.axisAngle), ay = Math.sin(p.angle + p.axisAngle);
            const nx = -ay, ny = ax;
            const vn = p.vx * nx + p.vy * ny;
            const vt = p.vx * ax + p.vy * ay;
            const finBoost = (p.role === 'fin' || p.role === 'tail' || isPelagic || c.genome.locomotion_mode.includes('scull')) ? 2.65 : 1.0;
            const rawDrag = -vn * Math.abs(vn) * 0.08 * p.span * finBoost - vn * 3.8 * finBoost;
            const maxDragF = (Math.abs(vn) * p.mass) / Math.max(1e-4, h) * 0.72;
            const normalDrag = clamp(rawDrag, -maxDragF, maxDragF);
            const tangDrag = clamp(-vt * 0.35, -300, 300);
            const scullThrust = finBoost > 1 ? clamp(Math.abs(p.omega) * p.span * 2.85 * c.facing, -480, 480) : 0;

            fx += nx * normalDrag + ax * tangDrag + scullThrust;
            fy += ny * normalDrag + ay * tangDrag;
            p.omega *= 0.965;
          } else if (p.role === 'wing' || c.genome.locomotion_mode === 'flap_glide') {
            if (p.role === 'wing' || p === root) {
              const ax = Math.cos(p.angle + p.axisAngle), ay = Math.sin(p.angle + p.axisAngle);
              const nx = -ay, ny = ax;
              const updraft = p.x < 520 ? 28 + Math.abs(this.windStrength) * 32 : 15;
              const relVx = p.vx - this.windStrength * 55;
              const relVy = p.vy + updraft;
              const vn = relVx * nx + relVy * ny;
              const wingFactor = p.role === 'wing' ? 1.0 : 0.25;
              fx += (-nx * vn * 1.05 + c.facing * Math.abs(p.omega) * p.span * 0.92) * wingFactor;
              fy += (-Math.abs(vn) * 1.42 - Math.abs(p.omega) * p.span * 1.32) * wingFactor;
            }
          }

          // Forceps spring pull if grabbed by visitor
          if (this.dragState && this.dragState.creature === c && this.dragState.part === p) {
            fx += (this.dragState.worldX - p.x) * 180 * p.mass - p.vx * 14 * p.mass;
            fy += (this.dragState.worldY - p.y) * 180 * p.mass - p.vy * 14 * p.mass;
          }

          p.vx += (fx * p.invMass) * h;
          p.vy += (fy * p.invMass) * h;
          p.vx *= subWater ? 0.993 : 0.9985;
          p.vy *= subWater ? 0.993 : 0.9985;
          p.omega *= 0.985;

          p.x += p.vx * h;
          p.y += p.vy * h;
          p.angle += p.omega * h;
        }

        // 1b. Spinal Vestibular Posture Constraint BEFORE child joint solve so multi-limb counter-torque never flips torso
        const headingFlip = c.facing * c.drawnFacing;
        const vest = c.genome.vestibular_reflex || { enabled: true, upright_strength: 0.7, target_pitch_deg: 0, hop_impulse: 0 };
        if (root && vest.enabled && (!this.dragState || this.dragState.creature !== c)) {
          const targetPitch = ((vest.target_pitch_deg || 0) * Math.PI / 180) * headingFlip;
          let tilt = root.angle - targetPitch;
          while (tilt > Math.PI) tilt -= Math.PI * 2;
          while (tilt < -Math.PI) tilt += Math.PI * 2;
          const kRighting = clamp(vest.upright_strength ?? 0.75, 0.15, 1.15);
          // Smoothly damp excess pitch and bound tilt within natural ±34° anatomical posture envelope
          tilt = clamp(tilt * (1 - kRighting * 8.5 * h), -0.58, 0.58);
          root.angle = targetPitch + tilt;
        }

        // 2. XPBD Articulated Joints + CPG Angular Muscle Actuators
        for (let iter = 0; iter < 3; iter++) {
          for (const j of c.joints) {
            const wa = j.parent.localToWorld(j.lp.lx, j.lp.ly);
            const wb = j.child.localToWorld(j.lc.lx, j.lc.ly);
            const dx = wb.x - wa.x, dy = wb.y - wa.y;
            const rax = wa.x - j.parent.x, ray = wa.y - j.parent.y;
            const rbx = wb.x - j.child.x, rby = wb.y - j.child.y;

            const wSumX = j.parent.invMass + j.child.invMass + (ray * ray) * j.parent.invInertia + (rby * rby) * j.child.invInertia;
            const wSumY = j.parent.invMass + j.child.invMass + (rax * rax) * j.parent.invInertia + (rbx * rbx) * j.child.invInertia;

            const ix = -dx / Math.max(1e-5, wSumX);
            const iy = -dy / Math.max(1e-5, wSumY);

            j.parent.x -= ix * j.parent.invMass;
            j.parent.y -= iy * j.parent.invMass;
            j.parent.angle -= (rax * iy - ray * ix) * j.parent.invInertia;

            j.child.x += ix * j.child.invMass;
            j.child.y += iy * j.child.invMass;
            j.child.angle += (rbx * iy - rby * ix) * j.child.invInertia;

            const m = j.motor || {};
            if (j.role === 'wheel' && m.active) {
              const targetSpin = c.facing * (m.strength || 1.0) * baseFreq * 5.2;
              j.child.angle += (targetSpin - j.child.omega) * h * 0.36;
              j.child.muscleStrain = 0.65;
            } else {
              const phase = omegaBase * (m.freq_mult || 1.0) + ((m.phase_deg || 0) * Math.PI / 180);
              j.currentPhase = phase;
              const wave = m.active ? c.cpgWave(m.waveform, phase) : 0;
              const osc = ((m.amplitude_deg || 0) * Math.PI / 180) * wave * c.facing;
              const bias = ((m.bias_deg || 0) * Math.PI / 180) * headingFlip;
              const targetRel = j.restRelAngle + bias + osc;
              let err = targetRel - (j.child.angle - j.parent.angle);
              while (err > Math.PI) err -= Math.PI * 2;
              while (err < -Math.PI) err += Math.PI * 2;

              const stiffness = clamp(m.strength ?? 0.8, 0.1, 1.4) * 0.45;
              const wAng = j.parent.invInertia + j.child.invInertia;
              const dLambda = (err * stiffness) / Math.max(1e-6, wAng);
              const pReact = (j.role === 'wing' || j.role === 'fin')
                ? 0.06
                : (j.parent === c.rootPart ? 0.14 : 0.48);

              j.parent.angle -= dLambda * j.parent.invInertia * pReact;
              j.child.angle += dLambda * j.child.invInertia;
              j.child.muscleStrain = clamp(Math.abs(wave), 0, 1);

              if (iter === 2 && sub === 0 && m.active && Math.abs(err) > 0.85) {
                c.telemetryWindow.jointStallSamples++;
              }
            }
          }
        }

        // 3. Terrain & World Wall Collisions + Anisotropic Paw Traction
        for (const p of c.parts.values()) {
          // Soft ceiling & side containment
          if (p.x < 34) p.x = 34;
          if (p.x > WORLD_W - 34) p.x = WORLD_W - 34;
          if (p.y < 28) p.y = 28;

          for (const col of p.colliders) {
            const wp = p.localToWorld(col.lx, col.ly);
            const gy = this.terrainY(wp.x);
            const pen = (wp.y + col.r) - gy;
            if (pen > 0) {
              anyGroundThisSub = true;
              const { nx, ny, tx, ty } = this.terrainNormal(wp.x);
              p.x += nx * pen * 0.86;
              p.y += ny * pen * 0.86;

              const rx = wp.x - p.x, ry = wp.y - p.y;
              const vcx = (p.x - p.px) / h - p.omega * ry;
              const vcy = (p.y - p.py) / h + p.omega * rx;
              const vt = vcx * tx + vcy * ty;

              const pushingForward = (vt * c.facing) < 0;
              let mu = p.groundContact ? (pushingForward ? 0.93 : 0.15) : 0.24;
              if (p.role === 'wheel') mu = 0.95;

              const slipCorr = -vt * h * mu;
              p.x += tx * slipCorr * 0.72;
              p.y += ty * slipCorr * 0.72;
              if (p.role === 'wheel') {
                p.angle += (-slipCorr / Math.max(8, col.r)) * 0.3;
              }
            }
          }
        }

        // 4. Derive XPBD Velocities + Vestibular Posture Reflex
        for (const p of c.parts.values()) {
          p.vx = clamp((p.x - p.px) / h, -900, 900);
          p.vy = clamp((p.y - p.py) / h, -900, 900);
          let da = p.angle - p.pAngle;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          p.omega = clamp(da / h, -26, 26);
        }

        if (root && vest.enabled && (anyGroundThisSub || submergedParts > 0 || hasWings) && !this.dragState) {
          if (anyGroundThisSub && (vest.hop_impulse || 0) > 0.05) {
            const hopPhase = omegaBase % (Math.PI * 2);
            if (hopPhase < h * Math.PI * 2 * baseFreq * 1.45) {
              const imp = clamp(vest.hop_impulse, 0, 0.95);
              for (const p of c.parts.values()) {
                p.vy -= 178 * imp;
                p.vx += c.facing * 112 * imp;
              }
            }
          }
        }

        // Record telemetry once per outer frame
        if (sub === 0) {
          const tw = c.telemetryWindow;
          tw.samples++;
          if (anyGroundThisSub) tw.groundSamples++;
          if (submergedParts > 0) tw.waterSamples++;
          if (Math.abs(root.angle) > 0.46) tw.invertedSamples++;
        }
      }

      // Water entry splash & surface wave disturbance
      const nowSubmerged = this.inWater(root.x, root.y + 8);
      if (nowSubmerged && !c.wasSubmerged) {
        this.disturbWater(root.x, clamp(Math.abs(root.vy) * 0.045, 2.5, 11));
        this.spawnSplashDroplets(root.x, this.waterSurfaceY, 8, clamp(Math.abs(root.vy) * 0.65, 65, 180));
        if (this.audio && Math.abs(root.vy) > 45) {
          const pan = ((root.x / WORLD_W) * 2 - 1) * 0.8;
          this.audio.playWaterSplash(Math.abs(root.vy) / 220, pan);
        }
      } else if (nowSubmerged && Math.hypot(root.vx, root.vy) > 18 && Math.random() < 0.25) {
        this.disturbWater(root.x, (Math.random() - 0.5) * 1.8);
      }
      c.wasSubmerged = nowSubmerged;

      // Keep pelagic lagoon swimmers below the waterline so they don't ski-jump onto dry land
      if ((c.genome.ecology?.preferred_zone === 'lagoon' || c.genome.locomotion_mode === 'aquatic_swim') && (!this.dragState || this.dragState.creature !== c)) {
        const minWaterY = this.waterSurfaceY + 14;
        if (root.y < minWaterY && this.terrainY(root.x) > minWaterY + 18) {
          const pushDown = minWaterY - root.y;
          for (const p of c.parts.values()) {
            p.y += pushDown * 0.35;
            if (p.vy < 0) p.vy *= 0.2;
          }
        }
      }

      // Accumulate signed forward travel in current facing direction
      c.telemetryWindow.forwardDist += (root.x - c.telemetryWindow.prevRootX) * c.facing;
      c.telemetryWindow.prevRootX = root.x;

      // Update rolling telemetry summary every ~0.6s
      const elapsedWin = c.age - c.telemetryWindow.windowStartAge;
      if (elapsedWin >= 0.75 && c.telemetryWindow.samples > 10) {
        const tw = c.telemetryWindow;
        const fwdSpeed = Number((tw.forwardDist / elapsedWin).toFixed(1));
        const invPct = Math.round((tw.invertedSamples / tw.samples) * 100);
        c.latestMetrics = {
          forward_speed_px_s: fwdSpeed,
          upright_stability_pct: Math.max(0, 100 - invPct),
          inversion_pct: invPct,
          ground_duty_pct: Math.round((tw.groundSamples / tw.samples) * 100),
          submerged_pct: Math.round((tw.waterSamples / tw.samples) * 100),
          joint_stall_pct: Math.min(100, Math.round((tw.jointStallSamples / Math.max(1, tw.samples * Math.max(1, c.joints.length))) * 100))
        };
        c.speedHistory.push(clamp(Math.abs(fwdSpeed), 0, 180));
        if (c.speedHistory.length > 28) c.speedHistory.shift();

        if (elapsedWin >= 4.5) {
          tw.windowStartAge = c.age;
          tw.prevRootX = root.x;
          tw.forwardDist = 0;
          tw.samples = 0;
          tw.groundSamples = 0;
          tw.waterSamples = 0;
          tw.invertedSamples = 0;
          tw.jointStallSamples = 0;
        }
      }
    }
  }

  _stepShallowWater(dt) {
    const n = this.waterColsCount;
    const nextV = new Float32Array(n);
    const nextH = new Float32Array(n);

    for (let i = 0; i < n; i++) {
      const hC = this.waterH[i];
      const hL = i > 0 ? this.waterH[i - 1] : hC;
      const hR = i < n - 1 ? this.waterH[i + 1] : hC;
      const laplacian = hL + hR - 2 * hC;
      const ambientSwell = Math.sin(this.clock * 2.2 + i * 0.22) * 1.4 * (0.35 + Math.abs(this.windStrength));
      const acc = 34 * laplacian - 8.5 * hC - 2.6 * this.waterV[i] + ambientSwell;
      nextV[i] = clamp(this.waterV[i] + acc * dt, -28, 28);
      nextH[i] = clamp(hC + nextV[i] * dt, -14, 14);
    }

    // Gentle 3-tap spatial smoothing prevents Nyquist checkerboard sawtooth
    for (let i = 0; i < n; i++) {
      const l = i > 0 ? nextH[i - 1] : nextH[i];
      const r = i < n - 1 ? nextH[i + 1] : nextH[i];
      this.waterH[i] = 0.08 * l + 0.84 * nextH[i] + 0.08 * r;
      this.waterV[i] = nextV[i];
    }
  }

  _stepDropletsAndNutrients(dt) {
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      d.vy += 460 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
      if (d.life <= 0 || d.y > this.terrainY(d.x)) {
        this.droplets.splice(i, 1);
      }
    }
    if (this.nutrients.length < 14 && Math.random() < dt * 0.55) {
      this.spawnRandomNutrient();
    }
  }

  _stepEcologicalInteractions(dt) {
    for (const c of this.creatures) {
      const root = c.rootPart;
      const zone = c.genome.ecology?.preferred_zone || 'meadow';
      const diet = c.genome.ecology?.diet || 'herbivore';

      // World boundary turn-around (always enforced)
      if ((root.x < 72 && c.facing < 0) || (root.x > WORLD_W - 72 && c.facing > 0)) {
        c.reverseHeading(true);
      }

      // Habitat boundary preferences:
      // Pure aquatic swimmers always turn back before beaching dry on shore
      const aheadX = clamp(root.x + c.facing * 72, 40, WORLD_W - 40);
      const aheadDepth = this.terrainY(aheadX) - this.waterSurfaceY;
      const isAquaticOnly = zone === 'lagoon' || c.genome.locomotion_mode === 'aquatic_swim';
      if (isAquaticOnly && aheadDepth < 52) {
        if ((root.x < 900 && c.facing < 0) || (root.x >= 900 && c.facing > 0)) {
          c.reverseHeading(true);
        }
      }
      // Strict highland/meadow creatures hesitate at deep water unless amphibious or fleeing
      if ((zone === 'highland' || zone === 'meadow') && c.mood !== 'fleeing' && aheadDepth > 58 && !this.inWater(root.x, root.y)) {
        c.reverseHeading(true);
      }

      // Nutrient foraging
      for (let i = this.nutrients.length - 1; i >= 0; i--) {
        const nut = this.nutrients[i];
        if (Math.hypot(nut.x - root.x, nut.y - root.y) < 44) {
          this.nutrients.splice(i, 1);
          c.energy = clamp(c.energy + 0.18, 0.2, 1.0);
          if (c.callCooldown <= 0) {
            this._triggerCall(c, 'neutral');
            c.callCooldown = 4.5 + Math.random() * 4.0;
          }
          break;
        }
      }

      // Inter-creature encounters (predator/prey + social vocal chorus)
      c.mood = this.inWater(root.x, root.y) ? 'swimming' : 'foraging';
      for (const other of this.creatures) {
        if (other === c) continue;
        const dx = other.rootPart.x - root.x;
        const dy = other.rootPart.y - root.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 220) continue;

        const sameMedium = this.inWater(root.x, root.y) === this.inWater(other.rootPart.x, other.rootPart.y + 35);
        if (sameMedium && diet === 'predator' && other.genome.ecology?.diet !== 'predator' && c.totalMass >= other.totalMass * 0.75) {
          c.mood = 'hunting';
          if (Math.sign(dx) !== 0 && Math.sign(dx) !== c.facing) c.reverseHeading();
        } else if (sameMedium && other.genome.ecology?.diet === 'predator' && diet !== 'predator' && dist < 165) {
          c.mood = 'fleeing';
          if (Math.sign(dx) === c.facing) c.reverseHeading();
          if (c.callCooldown <= 0) {
            this._triggerCall(c, 'startled');
            c.callCooldown = 3.8 + Math.random() * 3.0;
          }
        } else if (dist < 110 && c.callCooldown <= 0 && (c.genome.ecology?.sociality ?? 0.5) > 0.45) {
          c.mood = 'courting';
          this._triggerCall(c, 'neutral');
          c.callCooldown = 6.0 + Math.random() * 5.0;
        }
      }
    }
  }

  wasInLagoon(x) {
    return this.terrainY(x) > this.waterSurfaceY + 14;
  }

  _triggerCall(creature, mood = 'neutral') {
    creature.callPulse = 1.0;
    if (!this.audio) return;
    const pan = ((creature.rootPart.x / WORLD_W) * 2 - 1) * 0.82;
    this.audio.playCreatureCall(creature.genome.vocal_tract, {
      pan,
      mood,
      underwater: this.inWater(creature.rootPart.x, creature.rootPart.y)
    });
  }
}
