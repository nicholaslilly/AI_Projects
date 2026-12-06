/**
 * SHEARLINE — Curated Epistemic Dossiers & Pre-Verified Counterfactual Traces
 *
 * Every specimen trace below passes through `parseAndValidateShearResponse()` from
 * `./epistemic-core.js`, guaranteeing 100% identical schema, immutability guards,
 * word-level LCS diffs, and Mutilation Index math between instant specimen inspection
 * and live Gemini / OpenRouter solving.
 */

export const SPECIMENS = [
  {
    id: 'pier-4-alibi',
    code: 'EXHIBIT 01 · FORENSICS',
    title: 'The Pier 4 Watch Log',
    subtitle: 'Evidentiary warrants, thermal decay, and reactive cargo in a harbor blackout',
    domainLabel: 'FORENSICS',
    summary:
      'Eight investigative observations link a harbor blackout, weather conditions, and thermal engine evidence into an on-the-spot arrest.',
    sentences: [
      {
        id: 'S1',
        index: 0,
        text: 'Insp. Mara Voss reached Pier 4 at 11:45 p.m., fifteen minutes after the substation fire blacked out the harbor.',
      },
      {
        id: 'S2',
        index: 1,
        text: 'With every dockside floodlight dead, she read the U.S. Customs manifest by the narrow beam of her pocket torch.',
      },
      {
        id: 'S3',
        index: 2,
        text: 'Three crates of dry lithium amide sat banded and unopened on the open flatbed in the driving December sleet.',
      },
      {
        id: 'S4',
        index: 3,
        text: 'Night-watchman Cole swore on his signed log that nobody had entered the yard since dusk.',
      },
      {
        id: 'S5',
        index: 4,
        text: 'Yet fresh harbor mud and half-melted slush trailed from the side gate to the forklift cab.',
      },
      {
        id: 'S6',
        index: 5,
        text: 'Inside the cab, the cast-iron engine manifold was still warm against Mara’s ungloved fingers.',
      },
      {
        id: 'S7',
        index: 6,
        text: 'Had any crate been pried open outdoors that night, the water-reactive salt would have hissed and flared on contact.',
      },
      {
        id: 'S8',
        index: 7,
        text: 'Mara arrested Cole on the spot for falsifying the watch log.',
      },
    ],
    edges: [
      {
        from: 'S1',
        to: 'S2',
        type: 'PHYSICAL_CAUSAL',
        warrant: 'Substation blackout explains why dockside floodlights were dead at 11:45 p.m.',
      },
      {
        from: 'S3',
        to: 'S5',
        type: 'PHYSICAL_CAUSAL',
        warrant: 'Driving December sleet produces the half-melted slush tracked across the yard.',
      },
      {
        from: 'S3',
        to: 'S7',
        type: 'PHYSICAL_CAUSAL',
        warrant: 'Active sleet makes exposing water-reactive lithium amide immediately incendiary.',
      },
      {
        from: 'S4',
        to: 'S8',
        type: 'EVIDENTIARY_WARRANT',
        warrant: 'Cole’s claim of an empty yard since dusk is the statement proven false for his arrest.',
      },
      {
        from: 'S5',
        to: 'S8',
        type: 'EVIDENTIARY_WARRANT',
        warrant: 'Fresh slush tracks contradict an unentered yard.',
      },
      {
        from: 'S6',
        to: 'S8',
        type: 'EVIDENTIARY_WARRANT',
        warrant: 'A warm engine at 11:45 p.m. disproves zero yard activity since dusk.',
      },
    ],
    probes: [
      {
        id: 'pier4-warrant-collapse',
        badge: '01 · WARRANT COLLAPSE',
        label: 'Authorize 11:30 p.m. Mechanics',
        shortHint: 'Forward shear: warm engine stays physically fine, but the arrest warrant collapses.',
        editedId: 'S4',
        editedText:
          'Night-watchman Cole logged two harbor mechanics servicing the forklift cab at 11:30 p.m.',
        anchoredIds: [],
        rawPayload: {
          resolution_mode: 'RECONCILED',
          seismic_summary:
            'Authorizing an 11:30 p.m. mechanic visit leaves the slush tracks (S5) and warm manifold (S6) physically expected—which destroys their evidentiary warrant for arresting Cole in S8.',
          unsat_core_ids: [],
          paradox_proof: '',
          minimal_unpin_id: '',
          active_fault_edges: [
            {
              from: 'S4',
              to: 'S5',
              type: 'PRAGMATIC_SCALE',
              reason: 'Contrastive "Yet" presupposes tracks were unexpected; logged mechanics explain the tracks.',
            },
            {
              from: 'S4',
              to: 'S8',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'A warm manifold 15 minutes after logged servicing corroborates Cole’s log instead of refuting it.',
            },
            {
              from: 'S6',
              to: 'S8',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'Engine warmth flips from incriminating anomaly to expected residual heat.',
            },
          ],
          assessments: [
            { id: 'S1', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S2', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S5',
              status: 'PRAGMATIC_CLASH',
              caused_by: ['S4'],
              diagnosis:
                'Opening with contrastive "Yet" implies the footprints refute S4, whereas 11:30 p.m. mechanics naturally account for fresh tracks.',
              replacement_text:
                'Consistent with that entry, fresh harbor mud and half-melted slush trailed from the side gate to the forklift cab.',
            },
            { id: 'S6', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S8',
              status: 'WARRANT_BROKEN',
              caused_by: ['S4', 'S6'],
              diagnosis:
                'Notice zero shared words needed: a warm manifold at 11:45 p.m. no longer proves perjury once mechanics were legally logged at 11:30 p.m.',
              replacement_text:
                'Finding the physical scene consistent with the 11:30 p.m. maintenance entry, Mara cleared Cole’s watch log.',
            },
          ],
        },
      },
      {
        id: 'pier4-abductive-inversion',
        badge: '02 · ABDUCTIVE PIN ⚓',
        label: 'Authorize Mechanics + Pin Arrest ⚓',
        shortHint: 'Backward abduction: locking S8 forces S5 & S6 to invert from warm/muddy to stone-cold/trackless!',
        editedId: 'S4',
        editedText:
          'Night-watchman Cole logged two harbor mechanics servicing the forklift cab at 11:30 p.m.',
        anchoredIds: ['S8'],
        rawPayload: {
          resolution_mode: 'RECONCILED',
          seismic_summary:
            'Because S8 ("Mara arrested Cole on the spot for falsifying the watch log") is anchored immutable alongside Cole’s 11:30 p.m. mechanic claim (S4), Shearline abductively inverts the physical clues in S5 and S6: trackless slush and a stone-cold manifold prove the logged servicing never happened.',
          unsat_core_ids: [],
          paradox_proof: '',
          minimal_unpin_id: '',
          active_fault_edges: [
            {
              from: 'S4',
              to: 'S5',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'To falsify an 11:30 p.m. entry under locked S8, the yard must show zero foot traffic.',
            },
            {
              from: 'S4',
              to: 'S6',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'To warrant immediate arrest (anchored S8), engine temperature must refute recent operation.',
            },
            {
              from: 'S6',
              to: 'S8',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'Inverted stone-cold manifold restores the evidentiary warrant for locked S8.',
            },
          ],
          assessments: [
            { id: 'S1', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S2', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S5',
              status: 'ABDUCTIVE_BRIDGE',
              caused_by: ['S4', 'S8'],
              diagnosis:
                'Anchored S8 requires proof that Cole fabricated the 11:30 p.m. mechanic visit; unbroken sleet refutes any gate entry.',
              replacement_text:
                'Yet an unbroken crust of sleet lay smooth and trackless from the side gate to the forklift cab.',
            },
            {
              id: 'S6',
              status: 'ABDUCTIVE_BRIDGE',
              caused_by: ['S4', 'S8'],
              diagnosis:
                'Abductive polarity flip: a cast-iron manifold cannot be ice-cold 15 minutes after servicing, restoring full warrant for anchored S8.',
              replacement_text:
                'Inside the cab, the cast-iron engine manifold was stone-cold beneath a film of frost against Mara’s ungloved fingers.',
            },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S8', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
          ],
        },
      },
      {
        id: 'pier4-unsat-paradox',
        badge: '03 · UNSAT PARADOX ⚡',
        label: 'Full Floodlight Grid + Pin Dead Lamps',
        shortHint: 'Irreconcilable core: locking S2 ("every floodlight dead") against 100% floodlight power triggers UNSAT.',
        editedId: 'S1',
        editedText:
          'Insp. Mara Voss reached Pier 4 at 11:45 p.m. under blazing dockside floodlights with the harbor grid at full power.',
        anchoredIds: ['S2'],
        rawPayload: {
          resolution_mode: 'UNSATISFIABLE_PARADOX',
          seismic_summary:
            'Epistemic unsatisfiability detected: locked edit S1 asserts blazing dockside floodlights at 11:45 p.m., directly colliding with anchored S2 ("With every dockside floodlight dead...").',
          unsat_core_ids: ['S1', 'S2'],
          paradox_proof:
            'In the same moment and location (Pier 4, 11:45 p.m.), S1 stipulates active blazing dockside floodlights on full grid power while immutable anchor S2 stipulates that every dockside floodlight was dead. No mutation of S3–S8 can render both propositions simultaneously true.',
          minimal_unpin_id: 'S2',
          active_fault_edges: [
            {
              from: 'S1',
              to: 'S2',
              type: 'PHYSICAL_CAUSAL',
              reason: 'Direct binary contradiction over floodlight illumination state at Pier 4.',
            },
          ],
          assessments: [
            {
              id: 'S2',
              status: 'CONTRADICTED',
              caused_by: ['S1'],
              diagnosis:
                'Directly contradicted by S1 ("blazing dockside floodlights"), and S2 is locked as an immutable anchor.',
              replacement_text: '',
            },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S4', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S5', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S6', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S8', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
          ],
        },
      },
    ],
  },

  {
    id: 'helios-cryo-postmortem',
    code: 'EXHIBIT 02 · ENGINEERING',
    title: 'Incident 14-K: Cryogenic Valve Shear',
    subtitle: 'Quantitative scale cascades, thermal physics, and budget-constrained design tradeoffs',
    domainLabel: 'ENGINEERING',
    summary:
      'A post-mortem memo ties a shoestring $18,000 test rig budget to manual brass hardware, liquid-nitrogen embrittlement, and a containment seal rupture.',
    sentences: [
      {
        id: 'S1',
        index: 0,
        text: 'Propulsion Lab Team C built the Mk-I valve test rig under an emergency $18,000 ceiling in eleven days.',
      },
      {
        id: 'S2',
        index: 1,
        text: 'Unable to afford flight-grade Inconel actuators, the three engineers machined stock naval-brass stems in the basement shop.',
      },
      {
        id: 'S3',
        index: 2,
        text: 'During Test Run 04, liquid nitrogen chilled the manifold to 77 Kelvin at forty bars of line pressure.',
      },
      {
        id: 'S4',
        index: 3,
        text: 'Because the rig lacked automated telemetry transducers, Technician Rao read the dial gauge through an acrylic blast shield.',
      },
      {
        id: 'S5',
        index: 4,
        text: 'Differential thermal contraction bound the brass stem inside its stainless housing after ninety seconds of cryo flow.',
      },
      {
        id: 'S6',
        index: 5,
        text: 'When Rao applied a manual cheater bar to free the stuck stem, the brittle threads sheared clean off.',
      },
      {
        id: 'S7',
        index: 6,
        text: 'Venting nitrogen fogged the test bay instantly, though zero toxic propellants were ever loaded.',
      },
      {
        id: 'S8',
        index: 7,
        text: 'The Review Board attributed the failure to austerity hardware shortcuts and mandated rated cryo alloys before Run 05.',
      },
    ],
    edges: [
      {
        from: 'S1',
        to: 'S2',
        type: 'PRAGMATIC_SCALE',
        warrant: 'An $18,000 ceiling forces basement-machined brass instead of flight-grade Inconel.',
      },
      {
        from: 'S1',
        to: 'S4',
        type: 'PRAGMATIC_SCALE',
        warrant: 'Shoestring budget explains absence of automated pressure telemetry.',
      },
      {
        from: 'S2',
        to: 'S5',
        type: 'PHYSICAL_CAUSAL',
        warrant: 'Brass-in-stainless thermal expansion mismatch causes seizure at cryogenic temperatures.',
      },
      {
        from: 'S3',
        to: 'S5',
        type: 'PHYSICAL_CAUSAL',
        warrant: '77 Kelvin liquid nitrogen provides the extreme ΔT driving differential contraction.',
      },
      {
        from: 'S5',
        to: 'S6',
        type: 'PHYSICAL_CAUSAL',
        warrant: 'Seized stem prompts manual cheater-bar torque that shears the threads.',
      },
      {
        from: 'S2',
        to: 'S8',
        type: 'EVIDENTIARY_WARRANT',
        warrant: 'Unrated brass substitution warrants the Board’s austerity-shortcut ruling.',
      },
    ],
    probes: [
      {
        id: 'cryo-scale-cascade',
        badge: '01 · SCALE CASCADE',
        label: 'Raise Budget $18K → $24,000,000',
        shortHint: 'EditPropBench-style implicit cascade: changing one number invalidates poverty excuses across S2, S4, and S8.',
        editedId: 'S1',
        editedText:
          'Propulsion Lab Team C built the Mk-I valve test rig under a flagship $24,000,000 capitalization over eighteen months.',
        anchoredIds: [],
        rawPayload: {
          resolution_mode: 'RECONCILED',
          seismic_summary:
            'Scaling S1 from $18,000 / 11 days to $24M / 18 months shatters the austerity rationale in S2, S4, and S8 without sharing a single keyword: poverty can no longer explain unrated brass or missing sensors.',
          unsat_core_ids: [],
          paradox_proof: '',
          minimal_unpin_id: '',
          active_fault_edges: [
            {
              from: 'S1',
              to: 'S2',
              type: 'PRAGMATIC_SCALE',
              reason: 'A $24M flagship program can easily afford Inconel actuators ($4K–$15K).',
            },
            {
              from: 'S1',
              to: 'S4',
              type: 'PRAGMATIC_SCALE',
              reason: 'An 18-month $24M test stand would not omit basic pressure transducers.',
            },
            {
              from: 'S1',
              to: 'S8',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'Board cannot blame emergency austerity on a $24M flagship build.',
            },
          ],
          assessments: [
            {
              id: 'S2',
              status: 'PRAGMATIC_CLASH',
              caused_by: ['S1'],
              diagnosis:
                '"Unable to afford flight-grade Inconel" is economically absurd under a $24,000,000 flagship budget.',
              replacement_text:
                'After a vendor counterfeit batch slipped past receiving inspection, uncertified naval-brass stems were installed in place of specified Inconel actuators.',
            },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S4',
              status: 'PRAGMATIC_CLASH',
              caused_by: ['S1'],
              diagnosis:
                'Lacking basic telemetry transducers clashes with an 18-month $24M facility; sensor dropout preserves the manual gauge check.',
              replacement_text:
                'When primary telemetry channels drifted offline mid-chilldown, Technician Rao cross-checked the local dial gauge through an acrylic blast shield.',
            },
            { id: 'S5', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S6', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S8',
              status: 'WARRANT_BROKEN',
              caused_by: ['S1', 'S2'],
              diagnosis:
                'Blaming "austerity hardware shortcuts" loses warrant under a $24M budget; root cause shifts to alloy verification failure.',
              replacement_text:
                'The Review Board attributed the failure to counterfeit-alloy quality escapes and mandated X-ray metallurgy verification before Run 05.',
            },
          ],
        },
      },
      {
        id: 'cryo-abductive-pin',
        badge: '02 · ABDUCTIVE PIN ⚓',
        label: 'Ambient Water Run + Pin Thread Shear ⚓',
        shortHint: 'Replace 77K liquid nitrogen with 295K water while pinning S6 ("threads sheared")—forcing S5 & S7 to re-explain the seizure!',
        editedId: 'S3',
        editedText:
          'During Test Run 04, ambient 295 Kelvin deionized water pressurized the manifold to forty bars.',
        anchoredIds: ['S6'],
        rawPayload: {
          resolution_mode: 'RECONCILED',
          seismic_summary:
            'Replacing 77K liquid nitrogen with room-temperature water eliminates cryo contraction and nitrogen fog, yet S6 ("the brittle threads sheared clean off") is anchored immutable—forcing S5 to supply an alternative mechanical seizure + embrittlement cause.',
          unsat_core_ids: [],
          paradox_proof: '',
          minimal_unpin_id: '',
          active_fault_edges: [
            {
              from: 'S3',
              to: 'S5',
              type: 'PHYSICAL_CAUSAL',
              reason: '295K water produces zero cryogenic contraction; S5 must abductively explain stem binding and thread embrittlement for pinned S6.',
            },
            {
              from: 'S3',
              to: 'S7',
              type: 'PHYSICAL_CAUSAL',
              reason: 'Deionized water cannot vent as nitrogen fog.',
            },
            {
              from: 'S3',
              to: 'S8',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'Cryo alloys are irrelevant to an ambient water hydro-test.',
            },
          ],
          assessments: [
            { id: 'S1', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S2', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S4', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S5',
              status: 'ABDUCTIVE_BRIDGE',
              caused_by: ['S3', 'S6'],
              diagnosis:
                'Cryogenic contraction cannot occur at 295 K, yet anchored S6 requires a bound, brittle stem—machining galling and hydrogen-embrittled stock supply the physical bridge.',
              replacement_text:
                'Dry thread galling and pre-existing stress-corrosion cracks seized the unlubricated brass stem inside its stainless housing after ninety seconds at forty bars.',
            },
            { id: 'S6', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S7',
              status: 'CONTRADICTED',
              caused_by: ['S3'],
              diagnosis: 'Manifold pressurized solely with deionized water cannot vent nitrogen fog.',
              replacement_text:
                'High-pressure water sprayed across the test bay instantly, though zero toxic propellants were ever loaded.',
            },
            {
              id: 'S8',
              status: 'WARRANT_BROKEN',
              caused_by: ['S3', 'S5'],
              diagnosis: 'Mandating cryo alloys is unwarranted after an ambient-temperature galling failure.',
              replacement_text:
                'The Review Board attributed the failure to austerity hardware shortcuts and mandated certified anti-galling stems before Run 05.',
            },
          ],
        },
      },
      {
        id: 'cryo-unsat',
        badge: '03 · UNSAT PARADOX ⚡',
        label: 'Hypergolic Hydrazine + Pin Zero Toxins',
        shortHint: 'Loading lethal hydrazine in S3 while anchoring S7 ("zero toxic propellants were ever loaded") isolates an UNSAT core.',
        editedId: 'S3',
        editedText:
          'During Test Run 04, live toxic hydrazine propellant pressurized the manifold at forty bars.',
        anchoredIds: ['S7'],
        rawPayload: {
          resolution_mode: 'UNSATISFIABLE_PARADOX',
          seismic_summary:
            'Locked edit S3 loads live toxic hydrazine propellant into Run 04, directly contradicting anchored truth S7 ("zero toxic propellants were ever loaded").',
          unsat_core_ids: ['S3', 'S7'],
          paradox_proof:
            'Hydrazine is an acutely toxic hypergolic propellant explicitly stated as loaded during Run 04 in S3, whereas immutable anchor S7 asserts universal negation ("zero toxic propellants were ever loaded"). Both cannot hold in the same incident report.',
          minimal_unpin_id: 'S7',
          active_fault_edges: [
            {
              from: 'S3',
              to: 'S7',
              type: 'PHYSICAL_CAUSAL',
              reason: 'Loaded toxic hydrazine directly refutes "zero toxic propellants were ever loaded".',
            },
          ],
          assessments: [
            { id: 'S1', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S2', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S4', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S5', status: 'CONTRADICTED', caused_by: ['S3'], diagnosis: 'Liquid hydrazine is room-temperature liquid, not cryo flow.', replacement_text: '' },
            { id: 'S6', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S7',
              status: 'CONTRADICTED',
              caused_by: ['S3'],
              diagnosis: 'Directly negated by live toxic hydrazine in S3 while S7 is locked immutable.',
              replacement_text: '',
            },
            { id: 'S8', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
          ],
        },
      },
    ],
  },

  {
    id: 'oakhaven-strait-accord',
    code: 'EXHIBIT 03 · DIPLOMACY',
    title: 'The Strait of Oakhaven Accord',
    subtitle: 'Deontic treaty obligations, demilitarized zones, and mutual-defense triggers',
    domainLabel: 'DIPLOMACY',
    summary:
      'An eight-clause maritime communiqué balances demilitarization of Spindle Reef against automatic sanctions and neutral lighthouse staffing.',
    sentences: [
      {
        id: 'S1',
        index: 0,
        text: 'Article I designates Spindle Reef and a twelve-mile surrounding radius as a permanently demilitarized maritime corridor.',
      },
      {
        id: 'S2',
        index: 1,
        text: 'Neither signatory shall station naval combatants, coastal artillery, or subsurface sonar arrays inside the corridor.',
      },
      {
        id: 'S3',
        index: 2,
        text: 'Unarmed hydrographic cutters under 400 tons may transit the channel after filing forty-eight hours’ public notice.',
      },
      {
        id: 'S4',
        index: 3,
        text: 'Because the reef lighthouse carries no radar or signal-intelligence gear, a joint civilian crew of four keepers operates it year-round.',
      },
      {
        id: 'S5',
        index: 4,
        text: 'Commercial grain freighters pass through the twelve-mile zone exempt from boarding or customs tariffs.',
      },
      {
        id: 'S6',
        index: 5,
        text: 'Last Tuesday, the Valorian frigate Ironclad anchored two miles off Spindle Reef with live fire-control radar sweeping the strait.',
      },
      {
        id: 'S7',
        index: 6,
        text: 'Under Article IX, any armed incursion inside the demilitarized radius automatically suspends bilateral port access at midnight.',
      },
      {
        id: 'S8',
        index: 7,
        text: 'Harbor authorities in Oakhaven sealed Valorian berths at 00:01 Wednesday in strict execution of Article IX.',
      },
    ],
    edges: [
      {
        from: 'S1',
        to: 'S2',
        type: 'DEONTIC_OBLIGATION',
        warrant: 'Twelve-mile demilitarized status grounds the ban on combatants and sonar.',
      },
      {
        from: 'S2',
        to: 'S6',
        type: 'DEONTIC_OBLIGATION',
        warrant: 'Ban on naval combatants inside 12 miles classifies the frigate at 2 miles as a breach.',
      },
      {
        from: 'S6',
        to: 'S7',
        type: 'EVIDENTIARY_WARRANT',
        warrant: 'Armed frigate at two miles satisfies the "armed incursion inside the radius" trigger.',
      },
      {
        from: 'S7',
        to: 'S8',
        type: 'DEONTIC_OBLIGATION',
        warrant: 'Automatic midnight suspension mandates sealing Valorian berths at 00:01.',
      },
    ],
    probes: [
      {
        id: 'treaty-outside-radius',
        badge: '01 · JURISDICTION SHIFT',
        label: 'Move Frigate to 19 Miles Offshore',
        shortHint: 'Placing the frigate outside the 12-mile radius removes the Article IX breach and invalidates sealing the port.',
        editedId: 'S6',
        editedText:
          'Last Tuesday, the Valorian frigate Ironclad anchored nineteen miles off Spindle Reef in open international waters.',
        anchoredIds: [],
        rawPayload: {
          resolution_mode: 'RECONCILED',
          seismic_summary:
            'Anchoring at nineteen miles places the frigate seven miles outside Article I’s twelve-mile demilitarized corridor, leaving Article IX untriggered and stripping S8’s legal basis for sealing Valorian berths.',
          unsat_core_ids: [],
          paradox_proof: '',
          minimal_unpin_id: '',
          active_fault_edges: [
            {
              from: 'S1',
              to: 'S8',
              type: 'DEONTIC_OBLIGATION',
              reason: '19 miles > 12-mile treaty radius; automatic suspension never fires.',
            },
            {
              from: 'S6',
              to: 'S8',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'Lawful high-seas anchorage cannot warrant Article IX sanctions.',
            },
          ],
          assessments: [
            { id: 'S1', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S2', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S4', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S5', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S8',
              status: 'WARRANT_BROKEN',
              caused_by: ['S1', 'S6', 'S7'],
              diagnosis:
                'Article IX applies only inside the 12-mile radius; sealing berths over a 19-mile anchorage cannot be "strict execution of Article IX."',
              replacement_text:
                'Because the frigate remained seven miles outside the treaty radius, Oakhaven kept Valorian berths open while lodging a diplomatic note.',
            },
          ],
        },
      },
      {
        id: 'treaty-abductive-radius',
        badge: '02 · ABDUCTIVE PIN ⚓',
        label: 'Frigate at 19 Miles + Pin Port Closure ⚓',
        shortHint: 'Locking S8 ("sealed berths in strict execution of Article IX") forces Article I’s treaty radius to expand past 19 miles!',
        editedId: 'S6',
        editedText:
          'Last Tuesday, the Valorian frigate Ironclad anchored nineteen miles off Spindle Reef with live fire-control radar sweeping the strait.',
        anchoredIds: ['S8'],
        rawPayload: {
          resolution_mode: 'RECONCILED',
          seismic_summary:
            'Holding S8 ("in strict execution of Article IX") immutable while the frigate sits nineteen miles out forces an upstream abductive revision to Article I (S1) and S5: the treaty’s demilitarized radius must span twenty-four nautical miles.',
          unsat_core_ids: [],
          paradox_proof: '',
          minimal_unpin_id: '',
          active_fault_edges: [
            {
              from: 'S6',
              to: 'S1',
              type: 'DEONTIC_OBLIGATION',
              reason: 'For 19 miles to breach Article IX (anchored S8), Article I’s exclusion zone must exceed 19 miles.',
            },
            {
              from: 'S1',
              to: 'S5',
              type: 'DEONTIC_OBLIGATION',
              reason: 'Commercial transit clause references the same corridor width.',
            },
          ],
          assessments: [
            {
              id: 'S1',
              status: 'ABDUCTIVE_BRIDGE',
              caused_by: ['S6', 'S8'],
              diagnosis:
                'To make a 19-mile anchorage legally trigger anchored Article IX enforcement (S8), the demilitarized radius in Article I must encompass 19 miles.',
              replacement_text:
                'Article I designates Spindle Reef and a twenty-four-mile surrounding radius as a permanently demilitarized maritime corridor.',
            },
            { id: 'S2', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S4', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S5',
              status: 'ABDUCTIVE_BRIDGE',
              caused_by: ['S1'],
              diagnosis: 'Aligns corridor radius reference with the 24-mile zone established in S1.',
              replacement_text:
                'Commercial grain freighters pass through the twenty-four-mile zone exempt from boarding or customs tariffs.',
            },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S8', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
          ],
        },
      },
      {
        id: 'treaty-unsat',
        badge: '03 · UNSAT PARADOX ⚡',
        label: 'Mount Military Radar + Pin Civilian Lighthouse',
        shortHint: 'Installing military SIGINT arrays in the lighthouse (S2) while pinning S4 ("carries no radar or SIGINT gear") triggers UNSAT.',
        editedId: 'S2',
        editedText:
          'Both signatories jointly operate a high-power military radar and signal-intelligence array atop the Spindle Reef lighthouse.',
        anchoredIds: ['S4'],
        rawPayload: {
          resolution_mode: 'UNSATISFIABLE_PARADOX',
          seismic_summary:
            'Locked edit S2 installs military radar and SIGINT arrays atop the Spindle Reef lighthouse, directly contradicting anchored S4 ("Because the reef lighthouse carries no radar or signal-intelligence gear...").',
          unsat_core_ids: ['S2', 'S4'],
          paradox_proof:
            'S2 asserts the presence of active military radar and signal-intelligence arrays on the Spindle Reef lighthouse, whereas immutable anchor S4 explicitly presupposes their complete absence on the same structure.',
          minimal_unpin_id: 'S4',
          active_fault_edges: [
            {
              from: 'S2',
              to: 'S4',
              type: 'PHYSICAL_CAUSAL',
              reason: 'Direct contradiction over radar/SIGINT hardware installed on the lighthouse.',
            },
          ],
          assessments: [
            { id: 'S1', status: 'WARRANT_BROKEN', caused_by: ['S2'], diagnosis: 'Military radar conflicts with full demilitarization.', replacement_text: '' },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S4',
              status: 'CONTRADICTED',
              caused_by: ['S2'],
              diagnosis: 'Directly negated by S2 while locked as an immutable user anchor.',
              replacement_text: '',
            },
            { id: 'S5', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S6', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S8', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
          ],
        },
      },
    ],
  },

  {
    id: 'clinical-trial-n402',
    code: 'EXHIBIT 04 · CLINICAL',
    title: 'Trial N-402: Vagal Tone Pilot Abstract',
    subtitle: 'Statistical power, blinding methodology, and clinical guideline warrants',
    domainLabel: 'CLINICAL',
    summary:
      'A clinical research abstract connects a small 28-patient open-label pilot and self-reported diaries to a cautious call for blinded Phase II validation.',
    sentences: [
      {
        id: 'S1',
        index: 0,
        text: 'We enrolled twenty-eight adults with post-viral orthostatic fatigue in a six-week single-arm pilot at one outpatient clinic.',
      },
      {
        id: 'S2',
        index: 1,
        text: 'Because every participant wore an active auricular stimulator with no sham control group, both clinicians and patients knew treatment assignment.',
      },
      {
        id: 'S3',
        index: 2,
        text: 'Primary outcome relied on daily self-reported fatigue diaries rather than continuous tilt-table hemodynamics.',
      },
      {
        id: 'S4',
        index: 3,
        text: 'Nineteen completers reported a modest 1.4-point drop on the ten-point exhaustion scale by Week 6.',
      },
      {
        id: 'S5',
        index: 4,
        text: 'Nine participants withdrew before Week 4 citing ear-clip skin irritation or scheduling burden.',
      },
      {
        id: 'S6',
        index: 5,
        text: 'Given the 32% attrition rate and unblinded diary endpoint, placebo expectancy cannot be excluded.',
      },
      {
        id: 'S7',
        index: 6,
        text: 'No serious cardiovascular adverse events occurred during the 168 cumulative patient-weeks of observation.',
      },
      {
        id: 'S8',
        index: 7,
        text: 'These preliminary findings cannot support routine clinical adoption until a sham-controlled Phase II trial is completed.',
      },
    ],
    edges: [
      {
        from: 'S1',
        to: 'S5',
        type: 'PHYSICAL_CAUSAL',
        warrant: '28 enrolled minus 19 completers arithmetically requires 9 withdrawals (32%).',
      },
      {
        from: 'S1',
        to: 'S7',
        type: 'PRAGMATIC_SCALE',
        warrant: '28 patients × 6 weeks = 168 cumulative patient-weeks.',
      },
      {
        from: 'S2',
        to: 'S6',
        type: 'EVIDENTIARY_WARRANT',
        warrant: 'Open-label single-arm design leaves placebo expectancy unexcluded.',
      },
      {
        from: 'S6',
        to: 'S8',
        type: 'EVIDENTIARY_WARRANT',
        warrant: 'Unexcluded placebo bias and 32% dropout require deferring clinical adoption.',
      },
    ],
    probes: [
      {
        id: 'clinical-rct-upgrade',
        badge: '01 · ARITHMETIC + DESIGN',
        label: 'Scale to 2,800-Patient Double-Blind RCT',
        shortHint: 'Upgrading S1 cascades through patient-week math (S7), sham blinding (S2, S6), attrition counts (S4, S5), and S8.',
        editedId: 'S1',
        editedText:
          'We randomized 2,800 adults with post-viral orthostatic fatigue across forty centers in a six-week double-blind sham-controlled Phase III trial.',
        anchoredIds: [],
        rawPayload: {
          resolution_mode: 'RECONCILED',
          seismic_summary:
            'Transforming S1 from a 28-patient single-arm pilot into a 2,800-patient double-blind Phase III RCT ripples through blinding claims (S2, S6), cohort arithmetic (S4, S5, S7: 2,800 × 6 = 16,800 patient-weeks), and the Phase II caveat (S8).',
          unsat_core_ids: [],
          paradox_proof: '',
          minimal_unpin_id: '',
          active_fault_edges: [
            {
              from: 'S1',
              to: 'S2',
              type: 'CONTRADICTED',
              reason: 'Double-blind sham-controlled design contradicts "no sham control group".',
            },
            {
              from: 'S1',
              to: 'S7',
              type: 'PRAGMATIC_SCALE',
              reason: '2,800 participants × 6 weeks equals 16,800 patient-weeks, not 168.',
            },
            {
              from: 'S1',
              to: 'S8',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'A completed 40-center Phase III RCT supersedes calling for a Phase II pilot.',
            },
          ],
          assessments: [
            {
              id: 'S2',
              status: 'CONTRADICTED',
              caused_by: ['S1'],
              diagnosis: 'Single-arm unblinded description contradicts the double-blind sham-controlled design in S1.',
              replacement_text:
                'Participants wore identical active or zero-current sham auricular stimulators, keeping both clinicians and patients masked to assignment.',
            },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S4',
              status: 'PRAGMATIC_CLASH',
              caused_by: ['S1'],
              diagnosis: '19 completers out of 2,800 would imply 99.3% dropout; cohort counts scale proportionally.',
              replacement_text:
                'Active-arm completers (n = 1,290) reported a modest 1.4-point drop over sham on the ten-point exhaustion scale by Week 6.',
            },
            {
              id: 'S5',
              status: 'PRAGMATIC_CLASH',
              caused_by: ['S1', 'S4'],
              diagnosis: 'Aligns withdrawal count with the 2,800-patient multicenter cohort.',
              replacement_text:
                'Across both arms, 214 participants (7.6%) withdrew before Week 4 citing ear-clip skin irritation or scheduling burden.',
            },
            {
              id: 'S6',
              status: 'WARRANT_BROKEN',
              caused_by: ['S1', 'S2', 'S5'],
              diagnosis: 'With double-blind sham masking and 7.6% attrition, unblinded expectancy no longer applies, though subjective diary bias remains.',
              replacement_text:
                'Although sham masking controlled expectancy, reliance on subjective diaries still warrants objective hemodynamic confirmation.',
            },
            {
              id: 'S7',
              status: 'CONTRADICTED',
              caused_by: ['S1'],
              diagnosis: 'Arithmetic mismatch: 2,800 patients × 6 weeks = 16,800 cumulative patient-weeks, not 168.',
              replacement_text:
                'No serious cardiovascular adverse events occurred during the 16,800 cumulative patient-weeks of observation.',
            },
            {
              id: 'S8',
              status: 'WARRANT_BROKEN',
              caused_by: ['S1', 'S6'],
              diagnosis: 'Calling for a Phase II sham trial is obsolete after completing a 2,800-patient sham-controlled Phase III RCT.',
              replacement_text:
                'These Phase III results support conditional clinical consideration, pending objective tilt-table subgroup analysis.',
            },
          ],
        },
      },
      {
        id: 'clinical-abductive-holdback',
        badge: '02 · ABDUCTIVE PIN ⚓',
        label: 'Double-Blind Sham + Pin Clinical Holdback ⚓',
        shortHint: 'Give the pilot a rigorous sham control (S2) while pinning S8 ("cannot support routine adoption")—forcing S4/S6 to surface null significance!',
        editedId: 'S2',
        editedText:
          'Participants were randomized 1:1 to identical active or sham auricular stimulators under strict double-blind masking.',
        anchoredIds: ['S8'],
        rawPayload: {
          resolution_mode: 'RECONCILED',
          seismic_summary:
            'Adding strict 1:1 sham blinding in S2 removes open-label bias, yet S8 ("cannot support routine clinical adoption...") is anchored—so S4 and S6 abductively surface an underpowered, statistically non-significant separation from sham (p = 0.24).',
          unsat_core_ids: [],
          paradox_proof: '',
          minimal_unpin_id: '',
          active_fault_edges: [
            {
              from: 'S2',
              to: 'S6',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'Unblinded placebo critique is invalidated by 1:1 sham masking; S6 must pivot to statistical underpowering to sustain anchored S8.',
            },
            {
              from: 'S6',
              to: 'S8',
              type: 'EVIDENTIARY_WARRANT',
              reason: 'High attrition + underpowered sham comparison preserves the holdback in anchored S8.',
            },
          ],
          assessments: [
            {
              id: 'S1',
              status: 'CONTRADICTED',
              caused_by: ['S2'],
              diagnosis: '"Single-arm" in S1 conflicts with 1:1 active-vs-sham randomization in S2.',
              replacement_text:
                'We enrolled twenty-eight adults with post-viral orthostatic fatigue in a six-week two-arm pilot at one outpatient clinic.',
            },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S4',
              status: 'ABDUCTIVE_BRIDGE',
              caused_by: ['S2', 'S8'],
              diagnosis: 'Clarifies between-arm comparison showing noisy separation that justifies anchored S8’s caution.',
              replacement_text:
                'Among nineteen completers, active stimulation edged sham by a non-significant 0.5 points on the ten-point exhaustion scale by Week 6 (p = 0.24).',
            },
            { id: 'S5', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S6',
              status: 'ABDUCTIVE_BRIDGE',
              caused_by: ['S2', 'S4', 'S8'],
              diagnosis:
                'Replaces the obsolete "unblinded" critique with small-sample Type II/attrition risk so anchored S8 remains warranted.',
              replacement_text:
                'Given the 32% attrition rate and tiny fourteen-per-arm sample, random baseline imbalance cannot be excluded.',
            },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S8', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
          ],
        },
      },
      {
        id: 'clinical-unsat',
        badge: '03 · UNSAT PARADOX ⚡',
        label: 'Zero Dropouts + Pin 9 Withdrawals',
        shortHint: 'Editing S4 so all 28 enrolled adults completed Week 6 while anchoring S5 ("Nine participants withdrew") triggers an arithmetic UNSAT core.',
        editedId: 'S4',
        editedText:
          'All twenty-eight enrolled participants completed every visit through Week 6 with zero dropouts and a 1.4-point exhaustion drop.',
        anchoredIds: ['S1', 'S5'],
        rawPayload: {
          resolution_mode: 'UNSATISFIABLE_PARADOX',
          seismic_summary:
            'Arithmetic unsatisfiability: anchored S1 fixes enrollment at 28, locked edit S4 asserts all 28 completed Week 6 with zero dropouts, and anchored S5 asserts 9 participants withdrew before Week 4 (28 − 9 ≠ 28).',
          unsat_core_ids: ['S1', 'S4', 'S5'],
          paradox_proof:
            'Cohort conservation requires Enrolled = Completers + Withdrawals. Locked S1 sets Enrolled = 28, locked S4 sets Completers = 28 (Withdrawals = 0), and locked S5 sets Withdrawals = 9. No rewrite of S2, S3, S6, S7, or S8 can reconcile 0 = 9.',
          minimal_unpin_id: 'S5',
          active_fault_edges: [
            {
              from: 'S4',
              to: 'S5',
              type: 'PHYSICAL_CAUSAL',
              reason: '100% completion (0 dropouts) arithmetically contradicts 9 early withdrawals.',
            },
          ],
          assessments: [
            { id: 'S1', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S2', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S3', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            {
              id: 'S5',
              status: 'CONTRADICTED',
              caused_by: ['S1', 'S4'],
              diagnosis: 'Directly contradicted by 28/28 completion in S4 while S5 is pinned immutable.',
              replacement_text: '',
            },
            { id: 'S6', status: 'CONTRADICTED', caused_by: ['S4'], diagnosis: '32% attrition rate contradicts zero dropouts.', replacement_text: '' },
            { id: 'S7', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
            { id: 'S8', status: 'INTACT', caused_by: [], diagnosis: '', replacement_text: '' },
          ],
        },
      },
    ],
  },
];
