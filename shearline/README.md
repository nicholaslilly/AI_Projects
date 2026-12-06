# SHEARLINE

**An epistemic press for counterfactual & abductive prose.**  
Edit a single fact in a document and watch a **semantic shearline** crack through every downstream sentence whose truth, plausibility, or evidentiary force silently depended on it—even when they share zero words in common. Then **anchor (`⚓`) a downstream conclusion as immutable truth** and watch upstream reality rewrite itself backward to keep that conclusion true.

- **Live URL (GitHub Pages):** `https://nicholaslilly.github.io/AI_Projects/shearline/`

![Shearline — Abductive Evidence Inversion](./assets/shearline-abductive-pin.png)

---

## What Happens in Ten Seconds

Open **Exhibit 01 (*The Pier 4 Watch Log*)**:
1. Night-watchman Cole swears **nobody entered the dockyard since dusk** (`S4`). Inspector Mara finds **fresh slush tracks** (`S5`) and a **warm forklift engine** (`S6`), so she **arrests Cole on the spot for falsifying the log** (`S8`).
2. **Pull a forward counterfactual (`01 · Warrant Collapse`)**: Change `S4` so Cole logged **two mechanics servicing the forklift 15 minutes earlier**. Notice `S6` (*"the engine was warm"*) is **not** physically contradicted—mechanics *would* leave a warm engine! Instead, `S8` fractures (`WARRANT BROKEN`), because a warm engine no longer proves Cole lied.
3. **Pin reality & force backward abduction (`02 · Abductive Pin ⚓`)**: Keep that mechanic edit in `S4`, **and lock `S8` (`⚓ "Mara arrested Cole on the spot for falsifying the watch log"`) as non-negotiable truth**. Because neither `S4` nor `S8` is allowed to budge, Shearline inverts the upstream physical evidence in `S5` and `S6`—turning *"still warm"* into **`"stone-cold beneath a film of frost"`**—so the arrest becomes logically warranted again for the exact opposite forensic reason.
4. **Hit an impossible boundary (`03 · UNSAT Paradox ⚡`)**: Lock two claims that no physical bridge can ever reconcile (e.g., *blazing dockside floodlights* in `S1` + anchored *every dockside floodlight dead* in `S2`). Instead of hallucinating nonsense, Shearline isolates the **Minimal Unsatisfiable Core (`MUS: S1 × S2`)** and offers a one-click anchor release.

![Shearline — Minimal Unsatisfiable Core Detection](./assets/shearline-unsat-paradox.png)

---

## Why This Couldn't Exist Before LLMs—and Why Naive Rewrites Fail

Word processors treat prose as an inert string of characters. Symbolic Truth Maintenance Systems (Jon Doyle, 1979) could track dependencies only over hand-authored formal logic predicates—never raw human prose, pragmatic scale, or unwritten evidentiary warrants. Even in 2026, static benchmarks (`EditPropBench`, `arXiv:2605.02083`) show keyword/alias matchers score **0.0%** on implicit downstream dependencies.

At the same time, asking a chatbot to *"rewrite this text with X changed"* mutilates unrelated sentences and silently paraphrases facts you wanted held fixed. **Shearline** wraps frontier semantic judgment inside deterministic client-side invariants (`src/epistemic-core.js`):

- **Atomic Slot Indexing (`S1..Sn`)**: Abbreviation-aware `Intl.Segmenter` splitting keeps every sentence addressable.
- **Hard Byte-for-Byte Immutability Guard**: The model never emits a freeform full-document rewrite. Patches apply strictly by sentence ID; any model attempt to alter `editedId`, a user-pinned `⚓` anchor, or an `INTACT` node is deterministically blocked and logged.
- **Quinean Mutilation Index**: Exact LCS word-level diffing measures the percentage of mutable words altered across the passage, enforcing W.V.O. Quine's *Maxim of Minimum Mutilation* (*The Web of Belief*, 1970).
- **Iterative Chaining**: Click **✓ Commit Suture as Baseline** to promote any reconciled world into your new baseline text and stack further counterfactual edits on top.

---

## Running Locally & Connecting a Live Solver Key

Zero build step, zero framework bloat, zero external CDN requests:

```bash
git clone https://github.com/nicholaslilly/AI_Projects.git
cd AI_Projects/shearline
python3 -m http.server 8080
# Open http://localhost:8080
```

- **Instant Zero-Key Exploration**: All four built-in dossiers (*Forensics*, *Cryogenic Engineering*, *Maritime Diplomacy*, *Clinical Trial*) include pre-verified counterfactual, abductive-pin, and UNSAT-paradox traces that work immediately on load.
- **Live Freeform Editing & Custom Documents**: Click **Connect Solver Key** in the top bar and paste a **Google Gemini** (`AIza...`) or **OpenRouter** (`sk-or-v1-...`) key. Calls go directly from your browser to the provider over HTTPS; keys stay in `sessionStorage` (or tab memory only) and are never committed or sent elsewhere.
- **CLI De-Risk & Invariant Suite**:
  ```bash
  node scripts/derisk-eval.mjs
  # Optional live provider benchmark:
  GEMINI_API_KEY=your_key node scripts/derisk-eval.mjs
  ```

---

## Design & Process Artifacts

- [`docs/research.md`](./docs/research.md) — Wide-net research across epistemology (Quine, Ramsey, AGM, Doyle's TMS, `EditPropBench`), *Nomic*, Borges, Aesopian language, stemmatics, and malleable text HCI.
- [`docs/ideation.md`](./docs/ideation.md) — 34 distinct concepts generated and culled in public against the *2015 Test*, *Wow Location Test*, *Closest Existing Thing Test*, and *Ten-Second Test*.
- [`docs/derisk-prototype.md`](./docs/derisk-prototype.md) — Failure-mode architecture and invariant verification transcript.
