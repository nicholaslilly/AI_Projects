# CODEX VIVUS — Cabinet of Living Ink

> **Draw a creature in wordless ink. An LLM compiles its skeleton, neural Central Pattern Generator (CPG) muscles, ecological instincts, and vocal tract—and drops it into a live 480Hz biomechanical ecosystem.**

**[Launch Live Instrumentarium on GitHub Pages →](https://nicholaslilly.github.io/AI_Projects/)**

![Codex Vivus — Main Naturalist Instrumentarium](./assets/hero-instrumentarium.png)

---

## What It Is

**Codex Vivus** is a zero-chat, zero-text-prompt naturalist instrumentarium that runs 100% statically in the browser. There is no message box, no assistant persona, and no prose generation.

Instead, you sketch freehand strokes on a cotton-vellum drafting plate using four pigments (*Iron Gall*, *Sanguine*, *Verdigris*, *Prussian*) and press **Vivify Sketch**. A multimodal LLM inspects both a color-coded blueprint of your strokes and their exact topological contact graph, compiling a strict `MorphologyGenome` JSON artifact (`codex-vivus-v1.3`) that drives:

1. **480Hz XPBD Rigid-Body Anatomy**: Every drawn stroke becomes an articulated bone, muscle, chitin plate, wheel, fin, or wing connected by socket joints derived from where your pen strokes touch.
2. **Coupled Central Pattern Generator (CPG) Actuators**: Each joint receives a parameterized neural oscillator (`sine`, `stride_asym`, `pulse`, `triangle`, or `rotary_wheel`) with contralateral phase offsets (`0° / 180°` diagonal trot, `0° → 90° → 180°` undulatory body waves, saltatorial bursts, or wheeled hub torque).
3. **Closed-Loop Proprioceptive Gait Evolution (`Telemetry → LLM`)**: As your creature walks, hops, swims, or tumbles across hills and a shallow-water tidal lagoon, the physics engine records rolling 5-second biomechanical telemetry (`forward_speed_px_s`, `upright_stability_pct`, `ground_duty_pct`, `submerged_pct`). Clicking **Evolve Gait** feeds those real physical measurements back to the LLM to hot-patch the creature's CPG weights *in-place* from Generation 1 → Generation 2+.
4. **Two-Parent Morphological Hybridization (`A × B`)**: Pick any two species in your Specimen Ledger. The LLM selectively inherits complementary stroke organs across both parents (e.g., grafting *Pteronotus*'s dorsal wings onto *Osteon*'s cursorial torso), welds the recombinant skeleton, and compiles a hybrid gait and voice.
5. **Bio-Acoustic WebAudio Vocal Tracts**: No audio samples or TTS—the LLM parameterizes a real-time WebAudio source-filter synthesizer (`formant_chirp`, `croak_fm`, `stridulation`, `whale_harmonic`, `flute_trill`) with stereo panning and underwater low-pass filtering when submerged.

![Codex Vivus — Bioluminescent Nocturne Mode & Tidal Lagoon](./assets/nocturne-ecosystem.png)

---

## Why This Isn't a Chatbot or Thin Wrapper

| Typical LLM Web Demo | **Codex Vivus** |
| :--- | :--- |
| Text box in, prose/markdown out | **Zero text prompts**—primary input is freehand 2D ink geometry + physics manipulation |
| Model talks *about* a world | Model **compiles executable parameters** consumed by a 480Hz XPBD solver & WebAudio DSP |
| One-shot open-loop generation | **Closed physical feedback loop**: 480Hz simulation telemetry feeds back into CPG optimization |
| Blank screen without an API key | **Alive in 0 seconds**: 4 pre-compiled Type Specimens stride, leap, glide, and swim on load |

Without an LLM in the loop, an arbitrary freehand scribble has no semantic mapping: a classical heuristic cannot look at six nameless polylines and distinguish a wheeled chariot from a raptorial biped, an undulating eel, or a winged cliff glider—nor assign anatomically coherent joint trees, contralateral phase relationships, trophic roles, and species-appropriate formant acoustics.

---

## Under the Hood: LLM Compiler Architecture

![Compiled MorphologyGenome & Annotated VLM Blueprint](./assets/genome-inspector.png)

```text
┌───────────────────────────┐
│ Freehand Vellum Strokes   │  (1..12 polylines; auto-segments 1-stroke squiggles)
└─────────────┬─────────────┘
              │  src/geometry.js
              ▼
┌───────────────────────────────────────────────────────────┐
│ Dual Multimodal Representation                            │
│  1. 640×480 Color-Coded Annotated Blueprint PNG (s0..sN)  │
│  2. Normalized Contact Adjacency Graph + 32×18 ASCII Grid │
└─────────────┬─────────────────────────────────────────────┘
              │  src/schema.js (codex-vivus-v1.3) + src/providers.js
              ▼
┌───────────────────────────────────────────────────────────┐
│ Browser Direct-to-Provider Structured Compiler            │
│  • Gemini v1beta (responseJsonSchema, thought-part strip) │
│  • OpenRouter v1 (:free VLM discovery, <think> strip)     │
│  • Cycle-breaking DAG validator & motor parameter clamps  │
└─────────────┬─────────────────────────────────────────────┘
              │  MorphologyGenome JSON
              ▼
┌───────────────────────────────────────────────────────────┐
│ 480Hz XPBD Biomechanical Vivarium + WebAudio Formant DSP  │
│  • 8 substeps/frame, anisotropic paw traction, 1D waves   │
│  • Rolling 5s telemetry ──► [✦ Evolve Gait] closed loop   │
└───────────────────────────────────────────────────────────┘
```

### Engineering Highlights
- **Versioned Schemas & Self-Healing Repair (`src/schema.js`)**: Prompts and JSON Schemas (`codex-vivus-v1.3`) adapt automatically between Gemini's `responseJsonSchema` and OpenRouter's strict `json_schema` mode. A deterministic post-validator (`validateAndRepairMorphology`) strips reasoning `<think>` blocks or Gemini `thought: true` parts, breaks cyclic `parent_id` graphs via BFS rooted at the largest central torso, and clamps oscillator frequencies/amplitudes to physically stable ranges.
- **Free-Tier Call Budgeting (`src/providers.js`)**:
  - **0 calls on page load**: Four pre-compiled Type Specimens (*Osteon cursor*, *Saltatrix rubricornis*, *Undula vitrea*, *Pteronotus aurelius*) run immediately at 60fps.
  - **1 call per Vivify / Evolve / Hybridize**: Spawning clones, grabbing creatures with Forceps, dropping nutrient spores, and sweeping Tide/Wind/Gravity/Luminance cost **0 API calls**.
  - **Deterministic Specimen Cache**: Re-compiling an unchanged stroke layout returns instantaneously from an in-memory topological hash cache (`0` network calls).
  - **Automatic Free-Model Failover**: Dynamically queries `GET /v1beta/models` (Gemini) or `GET /api/v1/models` (OpenRouter `:free` endpoints, filtering out non-text/embedding/audio-only models) and cascades seamlessly across secondary free models on `429`/`503` upstream congestion.

---

## API Key Privacy & Handling

Codex Vivus is **100% static HTML, CSS, and ES Modules** hosted on GitHub Pages with **zero backend servers, zero analytics, and zero telemetry**.

- When you paste an API key into the **Voltaic Ignition** gate:
  - It is held **in JavaScript memory** (and optionally in tab-scoped `sessionStorage`, wiped the moment you close the browser tab).
  - It is transmitted **exclusively over HTTPS** directly from your browser to `https://generativelanguage.googleapis.com` (Google Gemini) or `https://openrouter.ai` (OpenRouter).
  - Free keys work out of the box:
    - **Google Gemini Free Tier**: [Get a free key at Google AI Studio](https://aistudio.google.com/api-keys) (`gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemma-4-31b-it`).
    - **OpenRouter Free Tier**: [Get a free key at OpenRouter](https://openrouter.ai/keys) (`nvidia/nemotron-3.5-super-vl:free`, `google/gemma-4-31b-it:free`, `particle-ai/particle-1:free`, `openrouter/free`).

---

## Running Locally

No build step, bundler, or `npm install` is required—every module is vanilla ES2022.

```bash
git clone https://github.com/nicholaslilly/AI_Projects.git
cd AI_Projects/codex-vivus
python3 -m http.server 8080
```

Then open `http://localhost:8080` in any modern desktop or mobile browser.

---

## Repository Structure

```text
├── index.html          # Zero-chat naturalist instrumentarium & modal plates
├── styles/
│   └── main.css        # Brass, obsidian & cotton-vellum responsive layout
├── src/
│   ├── main.js         # UI orchestration, pointer ink studio & compiler flows
│   ├── geometry.js     # Polyline resampling, contact graph & VLM blueprint PNG
│   ├── schema.js       # Versioned prompts (codex-vivus-v1.3) & DAG repair
│   ├── providers.js    # Gemini & OpenRouter runtime, failover & specimen cache
│   ├── physics.js      # 480Hz XPBD rigid-body/CPG solver & shallow-water waves
│   ├── renderer.js     # HiDPI cross-section vivarium, X-ray dials & vellum plate
│   ├── audio.js        # Zero-sample WebAudio vocal-tract formant synthesizer
│   └── presets.js      # 4 living Type Specimens & 4 editable Fossil Traces
└── assets/             # Product screenshots
```
