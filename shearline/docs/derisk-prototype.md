# Core Mechanism De-Risking & Invariant Transcript

Before building any UI for **Shearline**, we isolated the five hardest failure modes of bidirectional natural-language truth maintenance and built the shared solver engine (`shearline/src/epistemic-core.js`) plus a standalone CLI evaluation harness (`shearline/scripts/derisk-eval.mjs`).

---

## 1. The Five Failure Modes We Had to Solve First

1. **Failure Mode A — Conflating Physical Possibility with Evidentiary Warrant Collapse**
   - *Problem*: Naive consistency prompts ask *"Does Sentence B contradict Sentence A?"* Under that prompt, changing `[S4]` from *"Cole swore nobody had entered since dusk"* to *"Cole logged two mechanics servicing the forklift at 11:30 p.m."* marks `[S6]` (*"the engine manifold was warm"*) as consistent—and completely misses that `[S8]` (*"Mara arrested Cole for falsifying the log"*) just lost its **evidentiary warrant**!
   - *Solution*: `buildShearlinePrompt()` separates epistemic status into five explicit categories: `INTACT`, `CONTRADICTED`, `WARRANT_BROKEN`, `PRAGMATIC_CLASH`, and `ABDUCTIVE_BRIDGE`.

2. **Failure Mode B — Silent Paraphrasing of User-Pinned Anchors (`⚓ IMMUTABLE`)**
   - *Problem*: When asked to rewrite a full passage while keeping Sentence 8 unchanged, LLMs occasionally normalize punctuation or alter a word inside the locked sentence.
   - *Solution*: The LLM **never** emits a full rewritten passage. Prose is segmented into immutable slots `S1..Sn`, and `parseAndValidateShearResponse()` enforces a **deterministic post-solver immutability guard**: any patch targeting `editedId`, an `anchoredId`, or an `INTACT` node is intercepted, logged in `guardWarnings`, and rejected byte-for-byte.

3. **Failure Mode C — Hallucinating Fake Bridges Across Irreconcilable Anchors (`UNSAT`)**
   - *Problem*: If a user edits `[S1]` to *"blazing midday floodlights with 100% grid power"* AND anchors `[S2]` (*"With every dockside floodlight dead, she read by pocket torch"*), no unpinned bridge sentence can make both true simultaneously. Furthermore, a model might mark anchored `[S2]` as `"CONTRADICTED"` while accidentally leaving `resolution_mode: "RECONCILED"`.
   - *Solution*: Both the prompt schema (`UNSATISFIABLE_PARADOX` + `unsat_core_ids` + `minimal_unpin_id`) and a **deterministic escalation rule** in `parseAndValidateShearResponse()` guarantee that whenever an anchored truth remains `CONTRADICTED`, the engine surfaces an honest **Minimal Unsatisfiable Core (`MUS`)** instead of corrupting the text.

4. **Failure Mode D — Unnecessary Stylistic Drift (*Violating Quine's Minimum Mutilation*)**
   - *Problem*: Full-text LLM rewrites routinely alter 60–90% of words in unrelated paragraphs.
   - *Solution*: `INTACT` nodes are structurally barred from patching, and word-level LCS diffing (`computeWordDiff`) measures the exact **Quinean Mutilation Index** (`mutatedWordCount / mutableWordTotal`) on every run.

5. **Failure Mode E — Provider Wire Differences & Sandbox Egress Transparency**
   - *Gemini (`generativelanguage.googleapis.com`)* uses `x-goog-api-key` + strict `responseSchema` (`responseMimeType: "application/json"`).
   - *OpenRouter (`openrouter.ai/api/v1/chat/completions`)* uses `Authorization: Bearer` + `response_format: { type: "json_object" }`, where models occasionally wrap JSON in ```` ```json ```` fences or include braces inside string literals—handled by `extractJsonObject()`'s string-aware balanced-brace scanner.
   - *Environment note*: Inside the automated build container, outbound TLS is allowlisted strictly to package/git hosts (`curl -I https://openrouter.ai/api/v1/models` returns `OpenSSL SSL_connect: SSL_ERROR_SYSCALL`). Rather than fabricating synthetic network logs, `derisk-eval.mjs` verifies all 9 deterministic invariants locally and runs the live 3-case provider benchmark (`L01` Warrant Collapse, `L02` Abductive Inversion, `L03` UNSAT Core) whenever `GEMINI_API_KEY` or `OPENROUTER_API_KEY` is supplied on an unrestricted machine—while browser sessions execute live CORS requests directly from the user's browser.

---

## 2. Recorded Execution Transcript (`node shearline/scripts/derisk-eval.mjs`)

```text
=== SHEARLINE DE-RISK SUITE · PHASE A: DETERMINISTIC INVARIANTS & FAILURE GUARDS ===

[✓] T01 · Abbreviation-Safe Atomic Segmentation
    Segmented Pier 4 exhibit into 8 stable IDs (S1..S8) preserving "Insp.", "11:45 p.m.", and "U.S." inline.
[✓] T02 · Bidirectional Abductive Prompt Compilation
    Compiled prompt (5306 chars, ~1327 tokens) with explicit LOCKED IMMUTABLE tags on S4 (edit) and S8 (anchor).
[✓] T03 · Deterministic Anchor-Immutability Guard
    Intercepted illegal mutation on anchored S8 ("Blocked model attempt to modify anchored sentence S8; anchor preserved verbatim."); S8 preserved 100% verbatim.
[✓] T04 · Silent Contradicted-Anchor UNSAT Escalation
    Auto-escalated contradicted anchor S2 into UNSATISFIABLE_PARADOX with MUS core [S1, S2] and minimalUnpinId=S2.
[✓] T05 · Intact-Node Byte-for-Byte Locality Guard
    Blocked stylistic drift on INTACT sentence S3; Mutilation Index verified at 0.0%.
[✓] T06 · Fenced & Brace-Embedded JSON Extraction
    Cleanly extracted structured JSON through preamble, markdown fences, and literal "{S4 + S6 -> S8}" braces.
[✓] T07 · Truncated Stream Detection
    Classified truncated JSON stream as MALFORMED_OUTPUT: "Model JSON output was truncated before closing brace."
[✓] T08 · Classified Provider Errors & Key Non-Leakage
    Verified INVALID_KEY (401) and RATE_LIMITED (429 with 17s Retry-After) with zero secret exposure.
[✓] T09 · Surgical Word-Diff & Mutilation Telemetry
    Exact diff isolated [-"still warm"] -> [+"stone-cold under frost"]; overall hostile-test Mutilation Index = 11.3%.

=== SHEARLINE DE-RISK SUITE · PHASE B: LIVE PROVIDER BENCHMARK ===

[○] T10 · Live API Stress Suite (5 Counterfactual & Abductive Cases)
    No GEMINI_API_KEY or OPENROUTER_API_KEY in CLI environment (and container egress restricts outbound TLS to allowlisted package hosts). Browser client executes live calls directly from user browsers.

SUMMARY: 9 passed, 1 skipped, 0 failed.
```
