# Wide-Net Research Notes: Beyond Engines, Wrappers, and Chat

> Conducted prior to ideation for the second standalone project in `AI_Projects` (`shearline/`), explicitly excluding physics/simulation parameter compilers, text-to-asset pipelines, and persona/GM chatbots.

---

## 1. Epistemology, Belief Revision, and Truth Maintenance
- **W.V.O. Quine — *Two Dogmas of Empiricism* (1951) & *The Web of Belief* (with J.S. Ullian, 1970)**:
  - Human statements do not face the tribunal of experience individually, but as an interconnected **corporate body** (*Duhem–Quine holism*).
  - **Maxim of Minimum Mutilation**: When a recalcitrant observation or counterfactual edit enters the web, we must redistribute truth values across dependent propositions while disturbing the total fabric as little as possible. Holding any single downstream statement "come what may" is always possible—*if* we are willing to make drastic compensatory adjustments elsewhere in the web.
- **Frank Ramsey (1929) & Craig Boutilier (AAAI 1992 — *A Logic for Revision and Subjunctive Queries*)**:
  - **The Ramsey Test**: Evaluating *"If $p$ were the case, would $q$ still hold?"* requires hypothetically adding $p$ to an existing stock of beliefs, minimally revising whatever contradicts $p$, and inspecting whether $q$ survives—or what auxiliary warrants must shift if $q$ is held fixed.
- **AGM Belief Revision (Alchourrón, Gärdenfors & Makinson, 1985) & Jon Doyle's *Truth Maintenance Systems* (1979)**:
  - Doyle's TMS and de Kleer's Assumption-based TMS (ATMS, 1986) tracked explicit **justification DAGs** (`IN-list` / `OUT-list` support sets) and performed **dependency-directed backtracking** when premises retracted.
  - **Why 1979–2015 symbolic TMS hit a brick wall**: Every proposition and justification link had to be hand-encoded into Horn clauses or formal predicates. No symbolic TMS could ingest raw English prose and notice that changing *"the power failed at 11:30 PM"* silently invalidates *"he saw her blue coat from across the pier"* or strips *"the engine block was warm"* of its evidentiary force.
- **`EditPropBench` (arXiv:2605.02083, May 2026 — *Semantic Cascade Propagation*)**:
  - Recent benchmark measuring what happens when a single local fact changes inside a coherent document.
  - Crucial empirical finding: deterministic string/synonym/heuristic baselines score **0.0%** on implicit and free-form dependent claims (+70.5 percentage point gap to frontier LLMs), yet raw unconstrained full-document LLM rewrites miss ~30% of downstream dependencies or needlessly mutilate unrelated sentences unless guided by explicit dependency structure.
  - Note: `EditPropBench` is purely an offline Python evaluation benchmark on static synthetic passages—not an interactive human medium, and strictly unidirectional (forward edits only, with zero backward abductive anchoring).

---

## 2. Malleable Software, Subjunctive Interfaces, and Non-Chat Text HCI
- **Ink & Switch — *Ambsheets* (Warth, Litt & Bryant, LIVE 2025) & *Patchwork* / *Malleable Software* (2025)**:
  - *Ambsheets* introduces McCarthy's nondeterministic `amb` operator into spreadsheets (`Rent = {$500, $1200}`), automatically fanning out scenarios and allowing **backward constraint filtering** from output cells to input assumptions.
  - **Limitation**: Operates strictly over numerical cells and arithmetic formulas (`=SUM(B3:B5)`), not natural-language meaning, causality, or pragmatic implicature.
- **Direct-Manipulation LLM Text Research (2023–2026)**:
  - *DirectGPT* (Masson et al., CHI '24): Treating prompts as direct object manipulations rather than conversational turns.
  - *Textlets* (UIST '20) & *Script&Shift* (CHI '25/26): Reifying selections and separating structural content layers from stylistic layers.
  - *Texterial* (Shen et al., CHI '26, `arXiv:2603.00452`): Explored *Text as Clay* and *Text as Plants* metaphors. User study revealed a critical failure mode to avoid: whimsical physical metaphors felt unpredictable and imprecise when users cared about exact logical control.
  - **Max Kreminski's Experimental Text Interfaces (2024–2026)**: *Phraselette* (overconstrained multi-objective word selection), *Elsewise* (UIST '26 possibility-space exploration), *Redactionist* (computational blackout poetry).

---

## 3. Self-Modifying Law, Dialectics, and Forensic Cross-Examination
- **Peter Suber — *Nomic* (1982) & *The Paradox of Self-Amendment* (1990)**:
  - Constitutional game where amending the rules is a legal move, governed by mutable vs. immutable tiers and Rule 212 (interpretive judgment when rules are silent) / Rule 213 (win-by-paradox). Prior computerized versions (*Nomyx*) had to retreat to Haskell DSLs because pre-LLM computers could not adjudicate natural-language scope or spirit-vs-letter loopholes.
- **Formal Dialectics & Cross-Examination (Hamblin 1970; Walton & Krabbe 1995)**:
  - Cross-examination modeled not as freeform conversation, but as a **Commitment Store** and **Conflict Diagram**: trapping a witness requires sealing every plausible **semantic escape hatch** (lexical ambiguity, temporal gap, unstated exception) between two commitments and an exhibit.
- **Wesley Hohfeld's *Fundamental Legal Conceptions* (1913)**:
  - Decomposing messy contractual prose into strict jural opposites and correlatives (*Claim-Right / Duty*, *Privilege / No-Right*, *Power / Liability*, *Immunity / Disability*).

---

## 4. Oulipo, Stemmatics, Aesopian Language, and Literary Hermeneutics
- **Jorge Luis Borges — *Pierre Menard, Author of the Quixote* (1939)**:
  - Demonstrates that two byte-for-byte identical strings of words carry radically different—even opposite—meanings, ironies, and entailments when embedded in altered upstream historical or causal contexts.
- **Oulipo & ALAMO (Queneau, Perec, Roubaud) & Tom Phillips's *A Humument* (1966)**:
  - Meaning emerging under fierce formal constraint (*lipograms*, *clinamen*—the single intentional swerve that reorganizes an entire structure, and subtractive erasure).
- **Lev Loseff — *On the Beneficence of Censorship: Aesopian Language in Modern Russian Literature* (1984)**:
  - Dual-channel texts engineered with **screens** (innocuous readings for state censors) and **markers** (subversive commitments legible to initiates)—closely mirrored by diplomatic **constructive ambiguity** (e.g., UN Security Council Resolution 242's *"withdrawal from territories"* vs. *"des territoires"*).
- **Stemmatics / Lachmannian Textual Criticism (*Stemma Codicum*)**:
  - Inferring an unobserved lost original text (*archetype*) and the tree of scribal corruptions/ideological redactions from surviving conflicting witness manuscripts.

---

## 5. Semantic Games, Counter-Cartography, Esolangs, and Perceptual Art
- **Deductive & Rule-Manipulation Games**:
  - *Baba Is You* (Hempuli, 2019): Exposed rule manipulation, bounded by ~50 hardcoded grid tokens.
  - *Return of the Obra Dinn* (Pope, 2018), *The Case of the Golden Idol* (2022), *Her Story* (Barlow, 2015), *Chants of Sennaar* (2023): Prove that audiences love tight evidentiary deduction over language and witnesses—yet all rely on frozen, hand-authored state graphs where the computer cannot evaluate a single novel counterfactual.
- **Counter-Cartography (*Subjective Atlas*, *SubMap*), Conceptual Esolangs (Daniel Temkin, *Piet*, *Inform 7*), and Acoustic Satiation (Alvin Lucier's *I Am Sitting in a Room*, Diana Deutsch's *Speech-to-Song Illusion*)**:
  - Key lesson from Lucier and Camillo's *Memory Theatre* (1550): **spatializing hidden structure** so the observer stands inside an epistemic apparatus—seeing resonance, decay, or structural tension at a single glance—beats linear scrolling transcripts every time.
- **2025–2026 *Show HN* Saturation Check**:
  - Heavily saturated zones to avoid: chat-with-suspect games (*Uncracked City*), multi-LLM voting arenas (*Peer Arena*, *Agent Arena*), prompt-injection guards (*Gandalf* clones), infinite wiki/story generators, and schema/chart wrappers.
  - Wide-open frontier: **direct-manipulation epistemic substrates** where an LLM acts as a semantic constraint & abduction solver over human prose, with zero chat box in sight.
