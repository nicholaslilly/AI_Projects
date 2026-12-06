// src/schema.js
// Versioned prompt engineering, provider-adapted JSON Schemas, tolerant JSON extraction,
// and cycle-breaking biomechanical genome validation/repair.

import { clamp } from './geometry.js';

export const PROMPT_VERSION = 'codex-vivus-v1.3';

const VALID_ROLES = [
  'torso', 'head', 'neck', 'upper_limb', 'lower_limb', 'foot',
  'tail', 'wing', 'fin', 'jaw', 'horn', 'shell', 'wheel', 'tentacle', 'eye'
];

const VALID_TISSUES = [
  'bone', 'muscle', 'chitin', 'cartilage', 'feather_membrane', 'buoyant_sac', 'keratin_horn'
];

const VALID_LOCOMOTION = [
  'bipedal_walk', 'bipedal_hop', 'quadruped_trot', 'hexapod_tripod',
  'undulatory_crawl', 'inchworm', 'aquatic_swim', 'amphibious_scull',
  'flap_glide', 'rolling_wheel', 'sessile_sway'
];

const VALID_WAVEFORMS = ['sine', 'stride_asym', 'pulse', 'triangle'];
const VALID_DIETS = ['herbivore', 'predator', 'scavenger', 'amphibious_grazer', 'aerial_forager', 'photosynthetic'];
const VALID_ZONES = ['highland', 'meadow', 'littoral', 'lagoon', 'canopy_air'];
const VALID_SYNTHS = ['formant_chirp', 'croak_fm', 'stridulation', 'whale_harmonic', 'flute_trill'];

const DEFAULT_PIGMENTS = {
  bone: '#3B3228',
  muscle: '#8C3B2B',
  chitin: '#2B5B52',
  cartilage: '#2E5266',
  feather_membrane: '#7A5930',
  buoyant_sac: '#B07C28',
  keratin_horn: '#4A3B31'
};

// Base JSON Schema for MorphologyGenome
export const MORPHOLOGY_SCHEMA_BASE = {
  type: 'object',
  properties: {
    taxonomy: {
      type: 'object',
      properties: {
        binomial: { type: 'string', description: 'Evocative Latin binomial name, e.g. Saltatrix velox' },
        common_epithet: { type: 'string', description: 'Short naturalist name, 2-4 words' },
        family: { type: 'string', description: 'Taxonomic family or clade' },
        field_note: { type: 'string', description: 'Concise 1-sentence anatomical & behavioral observation (max 140 chars)' }
      },
      required: ['binomial', 'common_epithet', 'family', 'field_note']
    },
    facing: { type: 'string', enum: ['right', 'left'] },
    locomotion_mode: { type: 'string', enum: VALID_LOCOMOTION },
    base_freq_hz: { type: 'number', description: 'Primary CPG stride/oscillation frequency in Hz (0.6 to 3.8)' },
    vestibular_reflex: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        upright_strength: { type: 'number', description: 'Balance righting gain 0.1 to 1.0' },
        target_pitch_deg: { type: 'number', description: 'Natural posture pitch in degrees (-25 to 25)' },
        hop_impulse: { type: 'number', description: '0 for walkers/swimmers; 0.4-0.8 for saltatorial hoppers or launch-gliders' }
      },
      required: ['enabled', 'upright_strength', 'target_pitch_deg', 'hop_impulse']
    },
    parts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Exact stroke id from input, e.g. s0, s1...' },
          role: { type: 'string', enum: VALID_ROLES },
          anatomical_label: { type: 'string', description: 'Short anatomical term, e.g. dorsal carapace, hind tibia' },
          parent_id: { type: 'string', description: 'Parent stroke id, or "ROOT" for root body' },
          tissue: { type: 'string', enum: VALID_TISSUES },
          ground_contact: { type: 'boolean' },
          pigment_hex: { type: 'string', description: 'Naturalist ink wash hex color (#RRGGBB)' },
          motor: {
            type: 'object',
            properties: {
              active: { type: 'boolean' },
              waveform: { type: 'string', enum: VALID_WAVEFORMS },
              freq_mult: { type: 'number' },
              amplitude_deg: { type: 'number' },
              phase_deg: { type: 'number' },
              bias_deg: { type: 'number' },
              strength: { type: 'number' }
            },
            required: ['active', 'waveform', 'freq_mult', 'amplitude_deg', 'phase_deg', 'bias_deg', 'strength']
          }
        },
        required: ['id', 'role', 'anatomical_label', 'parent_id', 'tissue', 'ground_contact', 'pigment_hex', 'motor']
      }
    },
    ecology: {
      type: 'object',
      properties: {
        diet: { type: 'string', enum: VALID_DIETS },
        preferred_zone: { type: 'string', enum: VALID_ZONES },
        boldness: { type: 'number' },
        sociality: { type: 'number' },
        speed_drive: { type: 'number' }
      },
      required: ['diet', 'preferred_zone', 'boldness', 'sociality', 'speed_drive']
    },
    vocal_tract: {
      type: 'object',
      properties: {
        synth_mode: { type: 'string', enum: VALID_SYNTHS },
        base_pitch_hz: { type: 'number' },
        pitch_glide: { type: 'number' },
        formant_f1_hz: { type: 'number' },
        formant_f2_hz: { type: 'number' },
        syllable_count: { type: 'integer' },
        syllable_gap_ms: { type: 'number' },
        breathiness: { type: 'number' }
      },
      required: ['synth_mode', 'base_pitch_hz', 'pitch_glide', 'formant_f1_hz', 'formant_f2_hz', 'syllable_count', 'syllable_gap_ms', 'breathiness']
    }
  },
  required: ['taxonomy', 'facing', 'locomotion_mode', 'base_freq_hz', 'vestibular_reflex', 'parts', 'ecology', 'vocal_tract']
};

export const GAIT_PATCH_SCHEMA_BASE = {
  type: 'object',
  properties: {
    diagnosis: { type: 'string', description: '1-sentence biomechanical diagnosis of measured telemetry bottleneck (max 150 chars)' },
    locomotion_mode: { type: 'string', enum: VALID_LOCOMOTION },
    base_freq_hz: { type: 'number' },
    vestibular_reflex: MORPHOLOGY_SCHEMA_BASE.properties.vestibular_reflex,
    part_motors: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          ground_contact: { type: 'boolean' },
          motor: MORPHOLOGY_SCHEMA_BASE.properties.parts.items.properties.motor
        },
        required: ['id', 'ground_contact', 'motor']
      }
    }
  },
  required: ['diagnosis', 'locomotion_mode', 'base_freq_hz', 'vestibular_reflex', 'part_motors']
};

export const HYBRID_SCHEMA_BASE = {
  type: 'object',
  properties: {
    inheritance_note: { type: 'string', description: '1-sentence note explaining which organs came from Parent A vs Parent B' },
    organ_selections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          source_stroke: { type: 'string', description: 'Source stroke key such as "A:s0" or "B:s2"' },
          scale: { type: 'number', description: '0.65 to 1.35' },
          offset_x_px: { type: 'number', description: '-50 to 50' },
          offset_y_px: { type: 'number', description: '-50 to 50' },
          mirror_x: { type: 'boolean' }
        },
        required: ['source_stroke', 'scale', 'offset_x_px', 'offset_y_px', 'mirror_x']
      }
    },
    genome: MORPHOLOGY_SCHEMA_BASE
  },
  required: ['inheritance_note', 'organ_selections', 'genome']
};

// Recursively add additionalProperties: false for strict OpenRouter/OpenAI json_schema mode
export function toStrictJsonSchema(node) {
  if (!node || typeof node !== 'object') return node;
  const copy = Array.isArray(node) ? [...node] : { ...node };
  if (copy.type === 'object' && copy.properties) {
    copy.additionalProperties = false;
    const props = {};
    for (const [k, v] of Object.entries(copy.properties)) {
      props[k] = toStrictJsonSchema(v);
    }
    copy.properties = props;
    copy.required = Object.keys(props);
  } else if (copy.type === 'array' && copy.items) {
    copy.items = toStrictJsonSchema(copy.items);
  }
  return copy;
}

export function buildMorphologyPrompt(topology, biomeContext = {}) {
  const strokeIds = topology.strokeSummaries.map(s => s.id).join(', ');
  return `SYSTEM ROLE [${PROMPT_VERSION}]:
You are the Biomechanical Morphogenesis Compiler inside CODEX VIVUS.
A human sketched an unknown organism in ink on a drafting plate WITHOUT typing any words.
You receive:
1) An annotated blueprint image (if vision-enabled) with labeled strokes (${strokeIds}), where Y=0 is DORSAL/TOP and Y=1000 is VENTRAL/GROUND.
2) Exact computational geometry & contact topology for every stroke, plus a 32x18 silhouette grid.

YOUR JOB:
Interpret what anatomy the human drew and compile a physically viable 2D articulated rigid-body + Central Pattern Generator (CPG) muscle controller + WebAudio vocal tract + ecological profile.

BIOMECHANICAL ENGINEERING LAWS (CRITICAL FOR REAL 480Hz PHYSICS):
- Every input stroke (${strokeIds}) MUST appear exactly once in \`parts\`.
- Pick exactly ONE central/largest body stroke as root (\`parent_id: "ROOT"\`). All other strokes attach to a parent stroke they touch or are closest to, forming a single tree with NO cycles.
- Infer \`facing\` ("right" or "left") from head/snout/eye/jaw placement vs tail, or limb knee/foot orientation.
- For WALKERS/TROTTERS (\`bipedal_walk\`, \`quadruped_trot\`, \`hexapod_tripod\`):
  * Ventral limbs (\`lower_limb\`, \`foot\`, \`upper_limb\`) MUST set \`ground_contact: true\`, \`motor.active: true\`, \`waveform: "stride_asym"\`, \`amplitude_deg\` between 28 and 46, \`strength\` 0.85 to 1.15.
  * Alternating left/right or diagonal limb pairs MUST be out of phase (\`phase_deg: 0\` vs \`phase_deg: 180\`) so the creature strides instead of dragging!
- For HOPPERS (\`bipedal_hop\`):
  * Hind limbs use \`waveform: "pulse"\`, \`amplitude_deg: 35..50\`, near-synchronized phase (\`0\` and \`15\`), and set \`vestibular_reflex.hop_impulse\` between 0.50 and 0.75.
- For SWIMMERS (\`aquatic_swim\`, \`amphibious_scull\`):
  * Axial segments/fins/tails use \`waveform: "sine"\`, \`amplitude_deg: 24..44\`, and a progressive head-to-tail phase wave (\`0 -> 80 -> 160 -> 240\`), with \`ecology.preferred_zone: "lagoon"\`.
- For WINGED FLIERS (\`flap_glide\`):
  * Dorsal/lateral wings get \`role: "wing"\`, \`tissue: "feather_membrane"\`, \`amplitude_deg: 40..55\`, \`base_freq_hz: 2.2..3.4\`, \`ecology.preferred_zone: "canopy_air"\`.
- For WHEELED CONTRAPTIONS (\`rolling_wheel\`):
  * Circular ventral loops get \`role: "wheel"\`, \`ground_contact: true\`, \`motor.active: true\`, \`strength: 1.0..1.3\`.
- Match \`vocal_tract\` acoustics to body mass & clade: massive beasts have low \`base_pitch_hz\` (95-210 Hz) & lower formants; tiny agile flyers/arthropods have higher pitch (480-1250 Hz) or \`stridulation\`.
- Use rich naturalist ink washes in \`pigment_hex\` (muted iron-gall, sanguine, verdigris, ochre, Prussian slate—never neon).

CURRENT VIVARIUM BIOME:
${JSON.stringify(biomeContext)}

STROKE GEOMETRY TABLE (0..1000 normalized coords):
${JSON.stringify(topology.strokeSummaries)}

PAIRWISE CONTACT / HINGE CANDIDATES:
${JSON.stringify(topology.contacts.slice(0, 24))}

2D SILHOUETTE RASTER (0,1,2... correspond to s0,s1,s2...):
${topology.asciiSilhouette}

Return ONLY valid JSON matching the MorphologyGenome schema.`;
}

export function buildGaitEvolutionPrompt(specimen, telemetry, biomeContext = {}) {
  return `SYSTEM ROLE [${PROMPT_VERSION} - PROPRIOCEPTIVE GAIT OPTIMIZER]:
You are tuning the live Central Pattern Generator (CPG) neural controller of "${specimen.genome.taxonomy.binomial}" (${specimen.genome.taxonomy.common_epithet}) after observing its real 480Hz physics trial in the Vivarium.

CURRENT GENOME SUMMARY:
${JSON.stringify({
  facing: specimen.genome.facing,
  locomotion_mode: specimen.genome.locomotion_mode,
  base_freq_hz: specimen.genome.base_freq_hz,
  vestibular_reflex: specimen.genome.vestibular_reflex,
  parts: specimen.genome.parts.map(p => ({
    id: p.id, role: p.role, parent_id: p.parent_id, ground_contact: p.ground_contact, motor: p.motor
  }))
})}

MEASURED 480Hz BIOMECHANICAL TELEMETRY:
${JSON.stringify(telemetry)}

CURRENT BIOME ENVIRONMENT:
${JSON.stringify(biomeContext)}

DIAGNOSIS & CONTROL REFINEMENT RULES:
1) Write a crisp 1-sentence biomechanical \`diagnosis\` referencing actual stroke IDs and telemetry numbers (e.g. why velocity was low, why it pitched/inverted, or how to adapt to water/high-gravity).
2) Improve forward speed along \`facing\`, eliminate inversions, and adapt to current biome (e.g. if submerged_pct > 50%, shift toward \`amphibious_scull\` or \`aquatic_swim\` phase waves; if forward_speed_px_s < 18 on land, increase limb \`amplitude_deg\` to 34-48°, enforce 180° phase alternation between limbs, use \`stride_asym\`, or add \`hop_impulse\` if 1-2 short limbs).
3) Include every part ID in \`part_motors\`.

Return ONLY valid JSON matching the GaitPatch schema.`;
}

export function buildHybridizationPrompt(parentA, parentB, biomeContext = {}) {
  const sumParent = (sp, prefix) => ({
    binomial: sp.genome.taxonomy.binomial,
    locomotion_mode: sp.genome.locomotion_mode,
    diet: sp.genome.ecology.diet,
    vocal_tract: sp.genome.vocal_tract,
    strokes: analyzeCompactParentStrokes(sp, prefix)
  });

  return `SYSTEM ROLE [${PROMPT_VERSION} - MORPHOLOGICAL HYBRIDIZATION COMPILER]:
Two living hand-drawn specimens in CODEX VIVUS are cross-breeding into a viable F1 hybrid species:
- PARENT A: ${JSON.stringify(sumParent(parentA, 'A'))}
- PARENT B: ${JSON.stringify(sumParent(parentB, 'B'))}
- BIOME: ${JSON.stringify(biomeContext)}

YOUR TASK:
1) Select 4 to 7 complementary strokes across BOTH parents in \`organ_selections\` (using exact \`source_stroke\` keys like "A:s0", "B:s2", etc.) so the hybrid visibly inherits core anatomy from one parent and specialized limbs/wings/tails/jaws/fins from the other!
   - IMPORTANT: The K selected items in \`organ_selections\` become strokes \`s0, s1, ..., s(K-1)\` in exact array order!
   - Use small \`offset_x_px\` / \`offset_y_px\` (-45..45) and \`scale\` (0.75..1.25) so appendages connect cleanly to the core torso.
2) Compile the complete \`genome\` for \`s0 .. s(K-1)\` with a blended locomotion strategy, hybrid vocal tract acoustics, and new binomial species name.

Return ONLY valid JSON matching the Hybrid schema.`;
}

function analyzeCompactParentStrokes(specimen, prefix) {
  return (specimen.strokes || []).map((s, idx) => {
    const part = specimen.genome?.parts?.find(p => p.id === s.id) || {};
    return {
      source_stroke: `${prefix}:${s.id}`,
      index: idx,
      role: part.role || 'torso',
      anatomical_label: part.anatomical_label || s.id,
      tissue: part.tissue || 'muscle'
    };
  });
}

// Tolerant JSON extractor that strips reasoning blocks, markdown fences, and trailing commas
export function extractJsonObject(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Model returned empty output.');
  }
  // Remove <think>...</think> blocks emitted by reasoning models
  let cleaned = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  // Strip markdown ```json ... ``` fences if present
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) cleaned = fenceMatch[1].trim();

  // Try direct parse first
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    // Locate outermost balanced { ... }
    const start = cleaned.indexOf('{');
    if (start === -1) throw new Error('No JSON object found in model response.');
    let depth = 0;
    let inStr = false;
    let esc = false;
    let end = -1;
    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === '"') { inStr = !inStr; continue; }
      if (!inStr) {
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) { end = i; break; }
        }
      }
    }
    let candidate = end !== -1 ? cleaned.slice(start, end + 1) : cleaned.slice(start);
    // Remove trailing commas before } or ]
    candidate = candidate.replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(candidate);
  }
}

// Validate & repair MorphologyGenome so physics NEVER crashes or deadlocks
export function validateAndRepairMorphology(rawObj, topology) {
  const obj = rawObj && typeof rawObj === 'object' ? rawObj : {};
  const strokes = topology.strokes;
  const strokeIds = strokes.map(s => s.id);
  const strokeSet = new Set(strokeIds);

  const facing = obj.facing === 'left' ? 'left' : 'right';
  const locomotion_mode = VALID_LOCOMOTION.includes(obj.locomotion_mode)
    ? obj.locomotion_mode
    : 'quadruped_trot';
  const base_freq_hz = clamp(Number(obj.base_freq_hz) || 1.9, 0.5, 4.0);

  const tax = obj.taxonomy || {};
  const taxonomy = {
    binomial: String(tax.binomial || 'Forma incognita').slice(0, 60),
    common_epithet: String(tax.common_epithet || 'Ink Specimen').slice(0, 48),
    family: String(tax.family || 'Morphologicae').slice(0, 40),
    field_note: String(tax.field_note || 'Articulated ink organism compiled from freehand anatomical strokes.').slice(0, 180)
  };

  const vr = obj.vestibular_reflex || {};
  const vestibular_reflex = {
    enabled: vr.enabled !== false,
    upright_strength: clamp(Number(vr.upright_strength ?? 0.72), 0.1, 1.1),
    target_pitch_deg: clamp(Number(vr.target_pitch_deg ?? 0), -30, 30),
    hop_impulse: clamp(
      Number(vr.hop_impulse ?? (locomotion_mode === 'bipedal_hop' ? 0.62 : 0)),
      0,
      0.9
    )
  };

  // Map raw parts by ID
  const rawPartsById = new Map();
  if (Array.isArray(obj.parts)) {
    for (const p of obj.parts) {
      if (p && typeof p.id === 'string' && strokeSet.has(p.id)) {
        rawPartsById.set(p.id, p);
      }
    }
  }

  // Choose root stroke: prefer LLM's ROOT/null torso, else largest stroke
  let rootId = null;
  for (const [id, p] of rawPartsById.entries()) {
    if (!p.parent_id || p.parent_id === 'ROOT' || p.parent_id === 'null' || p.parent_id === id) {
      rootId = id;
      break;
    }
  }
  if (!rootId) {
    const largest = [...topology.strokeSummaries].sort((a, b) => b.rel_size_pct - a.rel_size_pct)[0];
    rootId = largest ? largest.id : strokeIds[0];
  }

  // Repair each stroke's PartSpec
  let limbCounter = 0;
  const parts = strokes.map((s, idx) => {
    const rp = rawPartsById.get(s.id) || {};
    const summary = topology.strokeSummaries[idx];
    const isRoot = s.id === rootId;

    let role = VALID_ROLES.includes(rp.role) ? rp.role : (
      isRoot ? 'torso' : (summary.centroid_norm_1000[1] > 620 ? 'lower_limb' : 'tail')
    );
    if (isRoot && ['foot', 'lower_limb', 'eye'].includes(role) && strokes.length > 1) {
      role = 'torso';
    }

    const tissue = VALID_TISSUES.includes(rp.tissue) ? rp.tissue : (
      role === 'wing' || role === 'fin' ? 'feather_membrane' : (role === 'lower_limb' || role === 'head' ? 'bone' : 'muscle')
    );

    const parentCandidate = (!isRoot && rp.parent_id && strokeSet.has(rp.parent_id) && rp.parent_id !== s.id)
      ? rp.parent_id
      : (isRoot ? null : findClosestParentId(s.id, rootId, topology));

    const isLocomotorAppendage = ['lower_limb', 'upper_limb', 'foot', 'wing', 'fin', 'tail', 'wheel', 'tentacle'].includes(role);
    const rm = rp.motor || {};
    const defaultPhase = (limbCounter++ % 2 === 0) ? 0 : 180;

    const motor = {
      active: isRoot ? false : (rm.active ?? isLocomotorAppendage),
      waveform: VALID_WAVEFORMS.includes(rm.waveform)
        ? rm.waveform
        : (locomotion_mode === 'bipedal_hop' ? 'pulse' : (['lower_limb', 'foot'].includes(role) ? 'stride_asym' : 'sine')),
      freq_mult: clamp(Number(rm.freq_mult) || 1.0, 0.25, 2.5),
      amplitude_deg: clamp(
        Number(rm.amplitude_deg ?? (isLocomotorAppendage ? 34 : 8)),
        0,
        70
      ),
      phase_deg: ((Number(rm.phase_deg ?? defaultPhase) % 360) + 360) % 360,
      bias_deg: clamp(Number(rm.bias_deg ?? 0), -45, 45),
      strength: clamp(Number(rm.strength ?? 0.88), 0.15, 1.35)
    };

    const hexOk = typeof rp.pigment_hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(rp.pigment_hex);
    return {
      id: s.id,
      role,
      anatomical_label: String(rp.anatomical_label || role.replace('_', ' ')).slice(0, 36),
      parent_id: isRoot ? null : parentCandidate,
      tissue,
      ground_contact: Boolean(rp.ground_contact ?? ['foot', 'lower_limb', 'wheel', 'tentacle'].includes(role)),
      pigment_hex: hexOk ? rp.pigment_hex : DEFAULT_PIGMENTS[tissue],
      motor
    };
  });

  // Guarantee acyclic tree rooted at rootId via reachability check
  const partMap = new Map(parts.map(p => [p.id, p]));
  for (const p of parts) {
    if (p.id === rootId) { p.parent_id = null; continue; }
    const visited = new Set([p.id]);
    let cur = p.parent_id;
    let steps = 0;
    while (cur && cur !== rootId && steps < parts.length + 2) {
      if (visited.has(cur) || !partMap.has(cur)) {
        p.parent_id = rootId;
        break;
      }
      visited.add(cur);
      cur = partMap.get(cur).parent_id;
      steps++;
    }
    if (cur !== rootId && p.parent_id !== rootId) {
      p.parent_id = rootId;
    }
  }

  // Ensure at least one child has an active motor so non-sessile creatures actually move
  if (locomotion_mode !== 'sessile_sway' && parts.length > 1) {
    const anyActive = parts.some(p => p.id !== rootId && p.motor.active && (p.motor.amplitude_deg > 6 || p.role === 'wheel'));
    if (!anyActive) {
      parts.filter(p => p.id !== rootId).forEach((p, i) => {
        p.motor.active = true;
        p.motor.amplitude_deg = 34;
        p.motor.phase_deg = (i % 2) * 180;
      });
    }
  }

  const eco = obj.ecology || {};
  const ecology = {
    diet: VALID_DIETS.includes(eco.diet) ? eco.diet : 'herbivore',
    preferred_zone: VALID_ZONES.includes(eco.preferred_zone) ? eco.preferred_zone : 'meadow',
    boldness: clamp(Number(eco.boldness ?? 0.5), 0, 1),
    sociality: clamp(Number(eco.sociality ?? 0.5), 0, 1),
    speed_drive: clamp(Number(eco.speed_drive ?? 0.9), 0.3, 1.5)
  };

  const vt = obj.vocal_tract || {};
  const vocal_tract = {
    synth_mode: VALID_SYNTHS.includes(vt.synth_mode) ? vt.synth_mode : 'formant_chirp',
    base_pitch_hz: clamp(Number(vt.base_pitch_hz) || 320, 75, 1600),
    pitch_glide: clamp(Number(vt.pitch_glide ?? 0.18), -0.7, 0.9),
    formant_f1_hz: clamp(Number(vt.formant_f1_hz) || 680, 220, 2600),
    formant_f2_hz: clamp(Number(vt.formant_f2_hz) || 1650, 600, 4400),
    syllable_count: Math.round(clamp(Number(vt.syllable_count) || 3, 1, 6)),
    syllable_gap_ms: clamp(Number(vt.syllable_gap_ms) || 95, 30, 260),
    breathiness: clamp(Number(vt.breathiness ?? 0.18), 0, 0.75)
  };

  return {
    schema_version: PROMPT_VERSION,
    taxonomy,
    facing,
    locomotion_mode,
    base_freq_hz,
    vestibular_reflex,
    parts,
    ecology,
    vocal_tract
  };
}

function findClosestParentId(childId, rootId, topology) {
  for (const c of topology.contacts) {
    if (c.stroke_a === childId && c.stroke_b === rootId) return rootId;
    if (c.stroke_b === childId && c.stroke_a === rootId) return rootId;
  }
  for (const c of topology.contacts) {
    if (c.stroke_a === childId) return c.stroke_b;
    if (c.stroke_b === childId) return c.stroke_a;
  }
  return rootId;
}

export function applyValidatedGaitPatch(genome, rawPatch) {
  const patch = rawPatch && typeof rawPatch === 'object' ? rawPatch : {};
  const next = structuredClone(genome);

  if (VALID_LOCOMOTION.includes(patch.locomotion_mode)) {
    next.locomotion_mode = patch.locomotion_mode;
  }
  if (Number.isFinite(Number(patch.base_freq_hz))) {
    next.base_freq_hz = clamp(Number(patch.base_freq_hz), 0.5, 4.2);
  }
  if (patch.vestibular_reflex && typeof patch.vestibular_reflex === 'object') {
    const vr = patch.vestibular_reflex;
    next.vestibular_reflex = {
      enabled: vr.enabled !== false,
      upright_strength: clamp(Number(vr.upright_strength ?? next.vestibular_reflex.upright_strength), 0.1, 1.15),
      target_pitch_deg: clamp(Number(vr.target_pitch_deg ?? next.vestibular_reflex.target_pitch_deg), -30, 30),
      hop_impulse: clamp(Number(vr.hop_impulse ?? next.vestibular_reflex.hop_impulse), 0, 0.9)
    };
  }

  if (Array.isArray(patch.part_motors)) {
    const motorMap = new Map(patch.part_motors.map(pm => [pm?.id, pm]));
    for (const part of next.parts) {
      const pm = motorMap.get(part.id);
      if (!pm) continue;
      if (typeof pm.ground_contact === 'boolean') part.ground_contact = pm.ground_contact;
      if (pm.motor && typeof pm.motor === 'object') {
        const m = pm.motor;
        part.motor = {
          active: part.parent_id === null ? false : Boolean(m.active ?? part.motor.active),
          waveform: VALID_WAVEFORMS.includes(m.waveform) ? m.waveform : part.motor.waveform,
          freq_mult: clamp(Number(m.freq_mult ?? part.motor.freq_mult), 0.25, 2.5),
          amplitude_deg: clamp(Number(m.amplitude_deg ?? part.motor.amplitude_deg), 0, 72),
          phase_deg: ((Number(m.phase_deg ?? part.motor.phase_deg) % 360) + 360) % 360,
          bias_deg: clamp(Number(m.bias_deg ?? part.motor.bias_deg), -45, 45),
          strength: clamp(Number(m.strength ?? part.motor.strength), 0.15, 1.4)
        };
      }
    }
  }

  const diagnosis = String(patch.diagnosis || 'Adjusted CPG limb phase offsets and vestibular posture gain.').slice(0, 200);
  return { genome: next, diagnosis };
}
