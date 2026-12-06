// src/presets.js
// Pre-compiled Type Specimens (living in the Vivarium on initial load for instant 3-second legibility)
// plus optional Fossil Trace Starters for the vellum drafting plate.

export const TYPE_SPECIMENS = [
  {
    speciesId: 'sp_osteon_cursor',
    spawnX: 390,
    strokes: [
      // s0: arched dorsal torso loop
      {
        id: 's0',
        closed: true,
        ink: 'iron_gall',
        thickness: 10,
        points: [
          [185, 195], [225, 176], [285, 178], [322, 194],
          [312, 218], [250, 222], [192, 215], [185, 195]
        ]
      },
      // s1: elongated avian-reptilian neck + skull facing right
      {
        id: 's1',
        closed: true,
        ink: 'sanguine',
        thickness: 8,
        points: [
          [314, 190], [344, 152], [378, 148], [392, 160],
          [364, 170], [332, 204], [314, 190]
        ]
      },
      // s2: hind leg A
      {
        id: 's2',
        closed: false,
        ink: 'iron_gall',
        thickness: 8,
        points: [[202, 212], [186, 250], [202, 292], [216, 294]]
      },
      // s3: hind leg B
      {
        id: 's3',
        closed: false,
        ink: 'prussian',
        thickness: 8,
        points: [[222, 214], [212, 252], [226, 292], [240, 294]]
      },
      // s4: fore leg A
      {
        id: 's4',
        closed: false,
        ink: 'iron_gall',
        thickness: 7,
        points: [[292, 212], [302, 252], [294, 292], [308, 294]]
      },
      // s5: fore leg B
      {
        id: 's5',
        closed: false,
        ink: 'prussian',
        thickness: 7,
        points: [[308, 210], [320, 250], [314, 292], [328, 294]]
      },
      // s6: counterbalancing whip tail
      {
        id: 's6',
        closed: false,
        ink: 'sanguine',
        thickness: 6,
        points: [[188, 196], [142, 184], [104, 168]]
      }
    ],
    genome: {
      schema_version: 'codex-vivus-v1.3',
      taxonomy: {
        binomial: 'Osteon cursor',
        common_epithet: 'Crested Meadow Strider',
        family: ' Cursoriidae',
        field_note: 'Long-necked quadrupedal grazer utilizing diagonal trot alternation and caudal pitch damping.'
      },
      facing: 'right',
      locomotion_mode: 'quadruped_trot',
      base_freq_hz: 2.05,
      vestibular_reflex: { enabled: true, upright_strength: 0.78, target_pitch_deg: 0, hop_impulse: 0 },
      parts: [
        {
          id: 's0', role: 'torso', anatomical_label: 'thoracic barrel', parent_id: null,
          tissue: 'muscle', ground_contact: false, pigment_hex: '#5C4433',
          motor: { active: false, waveform: 'sine', freq_mult: 1, amplitude_deg: 0, phase_deg: 0, bias_deg: 0, strength: 0.8 }
        },
        {
          id: 's1', role: 'head', anatomical_label: 'rostral cranium', parent_id: 's0',
          tissue: 'bone', ground_contact: false, pigment_hex: '#8C3B2B',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 7, phase_deg: 45, bias_deg: 0, strength: 0.75 }
        },
        {
          id: 's2', role: 'lower_limb', anatomical_label: 'left pelvic limb', parent_id: 's0',
          tissue: 'bone', ground_contact: true, pigment_hex: '#3B3228',
          motor: { active: true, waveform: 'stride_asym', freq_mult: 1, amplitude_deg: 36, phase_deg: 0, bias_deg: 0, strength: 0.96 }
        },
        {
          id: 's3', role: 'lower_limb', anatomical_label: 'right pelvic limb', parent_id: 's0',
          tissue: 'bone', ground_contact: true, pigment_hex: '#2E5266',
          motor: { active: true, waveform: 'stride_asym', freq_mult: 1, amplitude_deg: 36, phase_deg: 180, bias_deg: 0, strength: 0.96 }
        },
        {
          id: 's4', role: 'lower_limb', anatomical_label: 'left pectoral limb', parent_id: 's0',
          tissue: 'bone', ground_contact: true, pigment_hex: '#3B3228',
          motor: { active: true, waveform: 'stride_asym', freq_mult: 1, amplitude_deg: 34, phase_deg: 180, bias_deg: 0, strength: 0.94 }
        },
        {
          id: 's5', role: 'lower_limb', anatomical_label: 'right pectoral limb', parent_id: 's0',
          tissue: 'bone', ground_contact: true, pigment_hex: '#2E5266',
          motor: { active: true, waveform: 'stride_asym', freq_mult: 1, amplitude_deg: 34, phase_deg: 0, bias_deg: 0, strength: 0.94 }
        },
        {
          id: 's6', role: 'tail', anatomical_label: 'caudal balance rod', parent_id: 's0',
          tissue: 'cartilage', ground_contact: false, pigment_hex: '#8C3B2B',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 14, phase_deg: 90, bias_deg: 4, strength: 0.62 }
        }
      ],
      ecology: { diet: 'herbivore', preferred_zone: 'meadow', boldness: 0.42, sociality: 0.72, speed_drive: 0.96 },
      vocal_tract: {
        synth_mode: 'formant_chirp', base_pitch_hz: 245, pitch_glide: 0.22,
        formant_f1_hz: 560, formant_f2_hz: 1480, syllable_count: 3, syllable_gap_ms: 110, breathiness: 0.2
      }
    }
  },
  {
    speciesId: 'sp_saltatrix_velox',
    spawnX: 520,
    strokes: [
      {
        id: 's0', closed: true, ink: 'sanguine', thickness: 10,
        points: [[235, 195], [278, 174], [308, 192], [294, 218], [244, 218], [235, 195]]
      },
      {
        id: 's1', closed: false, ink: 'iron_gall', thickness: 8,
        points: [[254, 215], [224, 248], [262, 288], [282, 288]]
      },
      {
        id: 's2', closed: false, ink: 'prussian', thickness: 8,
        points: [[272, 215], [244, 248], [280, 288], [298, 288]]
      },
      {
        id: 's3', closed: false, ink: 'iron_gall', thickness: 6,
        points: [[236, 202], [182, 194], [140, 176]]
      },
      {
        id: 's4', closed: false, ink: 'verdigris', thickness: 5,
        points: [[292, 178], [312, 146], [326, 138]]
      }
    ],
    genome: {
      schema_version: 'codex-vivus-v1.3',
      taxonomy: {
        binomial: 'Saltatrix rubricornis',
        common_epithet: 'Spring-Heeled Jerboa',
        family: 'Saltatoridae',
        field_note: 'Bipedal saltatorial hopper storing elastic recoil in paired Z-folded hindlimbs.'
      },
      facing: 'right',
      locomotion_mode: 'bipedal_hop',
      base_freq_hz: 1.68,
      vestibular_reflex: { enabled: true, upright_strength: 0.86, target_pitch_deg: -6, hop_impulse: 0.62 },
      parts: [
        {
          id: 's0', role: 'torso', anatomical_label: 'ovoid soma', parent_id: null,
          tissue: 'muscle', ground_contact: false, pigment_hex: '#8C3B2B',
          motor: { active: false, waveform: 'sine', freq_mult: 1, amplitude_deg: 0, phase_deg: 0, bias_deg: 0, strength: 0.8 }
        },
        {
          id: 's1', role: 'lower_limb', anatomical_label: 'left saltatorial tarsus', parent_id: 's0',
          tissue: 'bone', ground_contact: true, pigment_hex: '#3B3228',
          motor: { active: true, waveform: 'pulse', freq_mult: 1, amplitude_deg: 40, phase_deg: 0, bias_deg: 0, strength: 1.0 }
        },
        {
          id: 's2', role: 'lower_limb', anatomical_label: 'right saltatorial tarsus', parent_id: 's0',
          tissue: 'bone', ground_contact: true, pigment_hex: '#2E5266',
          motor: { active: true, waveform: 'pulse', freq_mult: 1, amplitude_deg: 40, phase_deg: 14, bias_deg: 0, strength: 1.0 }
        },
        {
          id: 's3', role: 'tail', anatomical_label: 'counterpoise flagellum', parent_id: 's0',
          tissue: 'cartilage', ground_contact: false, pigment_hex: '#4A3B31',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 18, phase_deg: 180, bias_deg: 0, strength: 0.7 }
        },
        {
          id: 's4', role: 'horn', anatomical_label: 'sensory crest', parent_id: 's0',
          tissue: 'keratin_horn', ground_contact: false, pigment_hex: '#2B5B52',
          motor: { active: true, waveform: 'sine', freq_mult: 2, amplitude_deg: 9, phase_deg: 90, bias_deg: 0, strength: 0.5 }
        }
      ],
      ecology: { diet: 'herbivore', preferred_zone: 'littoral', boldness: 0.35, sociality: 0.65, speed_drive: 1.05 },
      vocal_tract: {
        synth_mode: 'flute_trill', base_pitch_hz: 620, pitch_glide: 0.35,
        formant_f1_hz: 1150, formant_f2_hz: 2650, syllable_count: 4, syllable_gap_ms: 68, breathiness: 0.12
      }
    }
  },
  {
    speciesId: 'sp_undula_vitrea',
    spawnX: 880,
    strokes: [
      {
        id: 's0', closed: true, ink: 'verdigris', thickness: 10,
        points: [[320, 200], [282, 180], [254, 198], [282, 218], [320, 200]]
      },
      {
        id: 's1', closed: true, ink: 'prussian', thickness: 9,
        points: [[256, 198], [216, 186], [202, 200], [216, 214], [256, 198]]
      },
      {
        id: 's2', closed: false, ink: 'verdigris', thickness: 8,
        points: [[204, 200], [162, 198]]
      },
      {
        id: 's3', closed: true, ink: 'sanguine', thickness: 6,
        points: [[164, 198], [124, 174], [134, 200], [124, 224], [164, 198]]
      },
      {
        id: 's4', closed: false, ink: 'prussian', thickness: 6,
        points: [[276, 184], [248, 152]]
      }
    ],
    genome: {
      schema_version: 'codex-vivus-v1.3',
      taxonomy: {
        binomial: 'Undula vitrea',
        common_epithet: 'Glass-Finned Lagoon Eel',
        family: 'Pelagidae',
        field_note: 'Pelagic swimmer generating forward thrust via anterior-to-posterior sinusoidal wave propagation.'
      },
      facing: 'right',
      locomotion_mode: 'aquatic_swim',
      base_freq_hz: 2.45,
      vestibular_reflex: { enabled: true, upright_strength: 0.58, target_pitch_deg: 0, hop_impulse: 0 },
      parts: [
        {
          id: 's0', role: 'head', anatomical_label: 'hydrodynamic rostrum', parent_id: null,
          tissue: 'cartilage', ground_contact: false, pigment_hex: '#2B5B52',
          motor: { active: false, waveform: 'sine', freq_mult: 1, amplitude_deg: 0, phase_deg: 0, bias_deg: 0, strength: 0.8 }
        },
        {
          id: 's1', role: 'torso', anatomical_label: 'mid-body myomere', parent_id: 's0',
          tissue: 'muscle', ground_contact: false, pigment_hex: '#2E5266',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 24, phase_deg: 0, bias_deg: 0, strength: 0.9 }
        },
        {
          id: 's2', role: 'tail', anatomical_label: 'caudal peduncle', parent_id: 's1',
          tissue: 'cartilage', ground_contact: false, pigment_hex: '#2B5B52',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 34, phase_deg: 85, bias_deg: 0, strength: 0.88 }
        },
        {
          id: 's3', role: 'fin', anatomical_label: 'lunate caudal fluke', parent_id: 's2',
          tissue: 'feather_membrane', ground_contact: false, pigment_hex: '#8C3B2B',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 44, phase_deg: 170, bias_deg: 0, strength: 0.85 }
        },
        {
          id: 's4', role: 'fin', anatomical_label: 'dorsal stabilizer crest', parent_id: 's0',
          tissue: 'feather_membrane', ground_contact: false, pigment_hex: '#2E5266',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 12, phase_deg: 45, bias_deg: 0, strength: 0.6 }
        }
      ],
      ecology: { diet: 'amphibious_grazer', preferred_zone: 'lagoon', boldness: 0.5, sociality: 0.8, speed_drive: 1.05 },
      vocal_tract: {
        synth_mode: 'whale_harmonic', base_pitch_hz: 185, pitch_glide: -0.28,
        formant_f1_hz: 420, formant_f2_hz: 1120, syllable_count: 2, syllable_gap_ms: 195, breathiness: 0.25
      }
    }
  },
  {
    speciesId: 'sp_pteronotus_aurelius',
    spawnX: 165,
    strokes: [
      {
        id: 's0', closed: true, ink: 'iron_gall', thickness: 9,
        points: [[235, 200], [282, 192], [304, 202], [276, 214], [235, 200]]
      },
      {
        id: 's1', closed: true, ink: 'sanguine', thickness: 6,
        points: [[266, 194], [228, 138], [286, 152], [266, 194]]
      },
      {
        id: 's2', closed: true, ink: 'prussian', thickness: 6,
        points: [[274, 194], [312, 140], [254, 156], [274, 194]]
      },
      {
        id: 's3', closed: false, ink: 'iron_gall', thickness: 5,
        points: [[236, 202], [186, 208], [156, 200]]
      }
    ],
    genome: {
      schema_version: 'codex-vivus-v1.3',
      taxonomy: {
        binomial: 'Pteronotus aurelius',
        common_epithet: 'Amber Crag Skimmer',
        family: 'Volitantia',
        field_note: 'Membrane-winged cliff glider Riding western canyon thermals with synchronous wingbeats.'
      },
      facing: 'right',
      locomotion_mode: 'flap_glide',
      base_freq_hz: 2.7,
      vestibular_reflex: { enabled: true, upright_strength: 0.72, target_pitch_deg: -5, hop_impulse: 0.42 },
      parts: [
        {
          id: 's0', role: 'torso', anatomical_label: 'pneumatic keel', parent_id: null,
          tissue: 'feather_membrane', ground_contact: true, pigment_hex: '#5C4433',
          motor: { active: false, waveform: 'sine', freq_mult: 1, amplitude_deg: 0, phase_deg: 0, bias_deg: 0, strength: 0.8 }
        },
        {
          id: 's1', role: 'wing', anatomical_label: 'fore patagium', parent_id: 's0',
          tissue: 'feather_membrane', ground_contact: false, pigment_hex: '#9A5B25',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 46, phase_deg: 0, bias_deg: 0, strength: 0.95 }
        },
        {
          id: 's2', role: 'wing', anatomical_label: 'secondary patagium', parent_id: 's0',
          tissue: 'feather_membrane', ground_contact: false, pigment_hex: '#2E5266',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 46, phase_deg: 10, bias_deg: 0, strength: 0.95 }
        },
        {
          id: 's3', role: 'tail', anatomical_label: 'rudder vane', parent_id: 's0',
          tissue: 'feather_membrane', ground_contact: false, pigment_hex: '#3B3228',
          motor: { active: true, waveform: 'sine', freq_mult: 1, amplitude_deg: 14, phase_deg: 90, bias_deg: 0, strength: 0.65 }
        }
      ],
      ecology: { diet: 'aerial_forager', preferred_zone: 'canopy_air', boldness: 0.6, sociality: 0.55, speed_drive: 1.1 },
      vocal_tract: {
        synth_mode: 'formant_chirp', base_pitch_hz: 780, pitch_glide: -0.35,
        formant_f1_hz: 1420, formant_f2_hz: 3100, syllable_count: 3, syllable_gap_ms: 75, breathiness: 0.15
      }
    }
  }
];

// Optional 1-click starter fossil sketches users can load onto the vellum drafting plate and modify/add strokes to!
export const FOSSIL_STARTER_SKETCHES = [
  {
    id: 'raptor_stalker',
    label: 'Raptorial Stalker',
    strokes: [
      { id: 's0', closed: true, ink: 'iron_gall', thickness: 10, points: [[170, 175], [235, 158], [285, 172], [272, 204], [182, 202], [170, 175]] },
      { id: 's1', closed: true, ink: 'sanguine', thickness: 8, points: [[278, 172], [318, 138], [358, 142], [348, 162], [312, 166], [284, 190], [278, 172]] },
      { id: 's2', closed: false, ink: 'iron_gall', thickness: 8, points: [[205, 198], [184, 244], [214, 294], [236, 294]] },
      { id: 's3', closed: false, ink: 'prussian', thickness: 8, points: [[232, 198], [216, 244], [244, 294], [266, 294]] },
      { id: 's4', closed: false, ink: 'sanguine', thickness: 6, points: [[274, 194], [298, 222], [292, 242]] },
      { id: 's5', closed: false, ink: 'iron_gall', thickness: 7, points: [[174, 184], [116, 176], [68, 162]] }
    ]
  },
  {
    id: 'strandbeest_wheel',
    label: 'Wheeled Chariot',
    strokes: [
      { id: 's0', closed: true, ink: 'iron_gall', thickness: 10, points: [[155, 175], [315, 175], [330, 198], [145, 198], [155, 175]] },
      { id: 's1', closed: true, ink: 'sanguine', thickness: 8, points: [[180, 198], [206, 212], [206, 244], [180, 258], [154, 244], [154, 212], [180, 198]] },
      { id: 's2', closed: true, ink: 'sanguine', thickness: 8, points: [[290, 198], [316, 212], [316, 244], [290, 258], [264, 244], [264, 212], [290, 198]] },
      { id: 's3', closed: false, ink: 'verdigris', thickness: 7, points: [[235, 175], [255, 128], [295, 118]] }
    ]
  },
  {
    id: 'sea_serpent',
    label: 'Abyssal Leviathan',
    strokes: [
      { id: 's0', closed: true, ink: 'verdigris', thickness: 10, points: [[345, 185], [302, 165], [276, 188], [304, 210], [345, 185]] },
      { id: 's1', closed: false, ink: 'prussian', thickness: 11, points: [[280, 188], [222, 178], [176, 196]] },
      { id: 's2', closed: false, ink: 'prussian', thickness: 9, points: [[176, 196], [126, 206], [88, 188]] },
      { id: 's3', closed: true, ink: 'sanguine', thickness: 6, points: [[90, 188], [52, 160], [64, 190], [50, 218], [90, 188]] },
      { id: 's4', closed: true, ink: 'verdigris', thickness: 6, points: [[245, 180], [218, 134], [202, 182], [245, 180]] }
    ]
  },
  {
    id: 'hexapod_crab',
    label: 'Reef Carapace',
    strokes: [
      { id: 's0', closed: true, ink: 'verdigris', thickness: 11, points: [[175, 188], [235, 156], [298, 188], [278, 212], [195, 212], [175, 188]] },
      { id: 's1', closed: false, ink: 'iron_gall', thickness: 7, points: [[192, 208], [162, 242], [172, 282]] },
      { id: 's2', closed: false, ink: 'prussian', thickness: 7, points: [[224, 212], [212, 250], [218, 284]] },
      { id: 's3', closed: false, ink: 'iron_gall', thickness: 7, points: [[256, 212], [268, 250], [262, 284]] },
      { id: 's4', closed: false, ink: 'prussian', thickness: 7, points: [[284, 208], [314, 242], [304, 282]] },
      { id: 's5', closed: true, ink: 'sanguine', thickness: 7, points: [[294, 184], [336, 158], [352, 174], [326, 186], [294, 184]] }
    ]
  }
];
