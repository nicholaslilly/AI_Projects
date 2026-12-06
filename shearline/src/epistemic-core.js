/**
 * SHEARLINE — Epistemic Truth-Maintenance & Abductive Solver Core
 * Shared zero-dependency ES module used by both the browser application
 * and the Node.js de-risking & schema verification harness.
 */

export const VALID_EDGE_TYPES = new Set([
  'PHYSICAL_CAUSAL',
  'EVIDENTIARY_WARRANT',
  'TEMPORAL_ORDER',
  'PRAGMATIC_SCALE',
  'DEONTIC_OBLIGATION',
]);

export const VALID_ASSESSMENT_STATUSES = new Set([
  'INTACT',
  'CONTRADICTED',
  'WARRANT_BROKEN',
  'PRAGMATIC_CLASH',
  'ABDUCTIVE_BRIDGE',
]);

export class ShearlineApiError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'ShearlineApiError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Segment raw prose into clean atomic sentences S1..Sn using Intl.Segmenter
 * with abbreviation coalescing so titles/initials/times don't split mid-clause.
 */
export function segmentDocument(rawText, { maxSentences = 16 } = {}) {
  const cleaned = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();

  if (!cleaned) return [];

  let rawSegments = [];
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
    for (const part of segmenter.segment(cleaned)) {
      const s = part.segment.replace(/\s+/g, ' ').trim();
      if (s) rawSegments.push(s);
    }
  } else {
    rawSegments = cleaned
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘(\[])/g)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
  }

  // Coalesce common false splits on abbreviations like "Dr.", "St.", "U.S.", "No.", "vs."
  const ABBREV_RE = /\b(?:Dr|Mr|Mrs|Ms|Prof|Capt|Lt|Sgt|Insp|St|Mt|No|Fig|Eq|Inc|Ltd|vs|etc|approx|U\.S|p\.m|a\.m)\.$/i;
  const merged = [];
  for (const seg of rawSegments) {
    if (merged.length > 0 && ABBREV_RE.test(merged[merged.length - 1])) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${seg}`;
    } else {
      merged.push(seg);
    }
  }

  const capped = merged.slice(0, maxSentences);
  return capped.map((text, index) => ({
    id: `S${index + 1}`,
    index,
    text,
  }));
}

/**
 * Tokenize prose into words + punctuation tokens while preserving spaces for diff rendering.
 */
export function tokenizeWords(text) {
  return String(text || '')
    .trim()
    .split(/(\s+)/)
    .filter((tok) => tok.length > 0);
}

function countNonSpaceWords(text) {
  const matches = String(text || '').trim().match(/\S+/g);
  return matches ? matches.length : 0;
}

/**
 * Deterministic LCS word-level diff between original and reconciled sentence text.
 * Returns { ops: [{ type: 'equal'|'del'|'ins', value }], deletedWords, insertedWords, unchangedWords }
 */
export function computeWordDiff(oldText, newText) {
  const aWords = String(oldText || '').trim().split(/\s+/).filter(Boolean);
  const bWords = String(newText || '').trim().split(/\s+/).filter(Boolean);

  if (aWords.join(' ') === bWords.join(' ')) {
    return {
      ops: aWords.length ? [{ type: 'equal', value: aWords.join(' ') }] : [],
      deletedWords: 0,
      insertedWords: 0,
      unchangedWords: aWords.length,
    };
  }

  const m = aWords.length;
  const n = bWords.length;
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (aWords[i] === bWords[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const rawOps = [];
  let i = 0;
  let j = 0;
  let deletedWords = 0;
  let insertedWords = 0;
  let unchangedWords = 0;

  while (i < m && j < n) {
    if (aWords[i] === bWords[j]) {
      rawOps.push({ type: 'equal', value: aWords[i] });
      unchangedWords++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawOps.push({ type: 'del', value: aWords[i] });
      deletedWords++;
      i++;
    } else {
      rawOps.push({ type: 'ins', value: bWords[j] });
      insertedWords++;
      j++;
    }
  }
  while (i < m) {
    rawOps.push({ type: 'del', value: aWords[i++] });
    deletedWords++;
  }
  while (j < n) {
    rawOps.push({ type: 'ins', value: bWords[j++] });
    insertedWords++;
  }

  // Merge adjacent runs of identical operation types for clean editorial rendering
  const mergedOps = [];
  for (const op of rawOps) {
    const prev = mergedOps[mergedOps.length - 1];
    if (prev && prev.type === op.type) {
      prev.value = `${prev.value} ${op.value}`;
    } else {
      mergedOps.push({ ...op });
    }
  }

  return {
    ops: mergedOps,
    deletedWords,
    insertedWords,
    unchangedWords,
  };
}

/**
 * Extract first valid JSON object from model output, tolerating markdown code fences
 * or brief preamble/postscript text from OpenRouter models.
 */
export function extractJsonObject(rawText) {
  if (rawText && typeof rawText === 'object') return rawText;
  const str = String(rawText || '').trim();
  if (!str) {
    throw new ShearlineApiError('MALFORMED_OUTPUT', 'Model returned an empty response body.');
  }

  // Strip ```json ... ``` fences if present
  const fenceMatch = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : str;

  try {
    return JSON.parse(candidate);
  } catch {
    // Fallback: balanced curly-brace scan ignoring braces inside JSON string literals
    const start = candidate.indexOf('{');
    if (start === -1) {
      throw new ShearlineApiError(
        'MALFORMED_OUTPUT',
        'Model output did not contain a JSON object.',
        { preview: str.slice(0, 240) }
      );
    }
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let idx = start; idx < candidate.length; idx++) {
      const ch = candidate[idx];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          const slice = candidate.slice(start, idx + 1);
          try {
            return JSON.parse(slice);
          } catch (err) {
            throw new ShearlineApiError(
              'MALFORMED_OUTPUT',
              `Model returned malformed JSON: ${err.message}`,
              { preview: slice.slice(0, 240) }
            );
          }
        }
      }
    }
    throw new ShearlineApiError(
      'MALFORMED_OUTPUT',
      'Model JSON output was truncated before closing brace.',
      { preview: str.slice(0, 240) }
    );
  }
}

/**
 * Build prompt pair to extract the initial latent Web of Belief (entailment DAG)
 * when a user pastes their own custom document.
 */
export function buildGraphExtractionPrompt(sentences, title = 'Custom Document') {
  const numbered = sentences.map((s) => `[${s.id}] ${s.text}`).join('\n');

  const systemPrompt = [
    'You are SHEARLINE, a formal epistemic dependency analyzer grounded in W.V.O. Quine\'s Web of Belief and truth-maintenance logic.',
    'Given an indexed document [S1..Sn], identify the non-obvious semantic, causal, temporal, quantitative, deontic, and evidentiary dependencies linking sentences—especially implicit links where two sentences share ZERO keywords.',
    'Return ONLY a single JSON object matching this exact schema:',
    '{',
    '  "domain_label": "FORENSICS | ENGINEERING | DIPLOMACY | CLINICAL | STRATEGY | NARRATIVE",',
    '  "summary": "One crisp sentence summarizing the core epistemic structure of the text.",',
    '  "edges": [',
    '    {',
    '      "from": "S1",',
    '      "to": "S3",',
    '      "type": "PHYSICAL_CAUSAL | EVIDENTIARY_WARRANT | TEMPORAL_ORDER | PRAGMATIC_SCALE | DEONTIC_OBLIGATION",',
    '      "warrant": "Concise 8-16 word explanation of why [to] silently depends on [from]."',
    '    }',
    '  ],',
    '  "suggested_probes": [',
    '    {',
    '      "label": "Short 3-5 word counterfactual title",',
    '      "target_id": "S2",',
    '      "replacement_text": "Full edited version of target sentence with one sharp factual/causal inversion",',
    '      "recommended_anchor_id": "S6"',
    '    }',
    '  ]',
    '}',
    'Rules:',
    '1. Emit between 4 and 14 high-signal edges using valid IDs from the input.',
    '2. Emit exactly 3 suggested_probes that trigger non-obvious downstream fractures or warrant collapses.',
    '3. Output raw valid JSON only, with no markdown commentary.',
  ].join('\n');

  const userPrompt = [
    `DOCUMENT TITLE: ${title}`,
    'INDEXED SENTENCES:',
    numbered,
  ].join('\n\n');

  return { systemPrompt, userPrompt };
}

/**
 * Build prompt pair for bidirectional counterfactual fracture analysis + abductive reconciliation.
 */
export function buildShearlinePrompt({
  title = 'Document',
  sentences,
  editedId,
  editedText,
  originalEditedText,
  anchoredIds = [],
  edges = [],
}) {
  const anchorSet = new Set(anchoredIds.filter((id) => id !== editedId));
  const currentWorldLines = sentences
    .map((s) => {
      if (s.id === editedId) {
        return `[${s.id}] (USER_COUNTERFACTUAL_EDIT — LOCKED IMMUTABLE): ${editedText}\n      ↳ (Original before edit was: "${originalEditedText || s.text}")`;
      }
      if (anchorSet.has(s.id)) {
        return `[${s.id}] (USER_ANCHORED_TRUTH — LOCKED IMMUTABLE): ${s.text}`;
      }
      return `[${s.id}] (MUTABLE_IF_NECESSARY): ${s.text}`;
    })
    .join('\n');

  const edgeHintLines =
    edges && edges.length > 0
      ? edges
          .slice(0, 16)
          .map((e) => `  ${e.from} -> ${e.to} [${e.type}]: ${e.warrant}`)
          .join('\n')
      : '  (Infer latent physical, temporal, quantitative, deontic, and evidentiary dependencies directly from the text.)';

  const systemPrompt = [
    'You are SHEARLINE, a bidirectional Epistemic Truth-Maintenance & Abductive Solver inspired by W.V.O. Quine\'s Maxim of Minimum Mutilation and Frank Ramsey\'s counterfactual test.',
    '',
    'A user has surgically altered ONE sentence (USER_COUNTERFACTUAL_EDIT) inside a tightly woven document and optionally pinned zero or more other sentences as USER_ANCHORED_TRUTH.',
    '',
    'YOUR TWO MANDATORY TASKS:',
    '1. FRACTURE & WARRANT AUDIT: Evaluate EVERY sentence other than the edited sentence:',
    '   - "INTACT": Truth, plausibility, tone, and evidentiary role survive completely undisturbed.',
    '   - "CONTRADICTED": Physically, logically, or temporally impossible given the locked edit/anchors.',
    '   - "WARRANT_BROKEN": Still physically possible on its own, BUT an upstream premise no longer justifies this conclusion/action, OR this fact lost its evidentiary force (e.g., a warm engine no longer proves a suspect lied if authorized mechanics just used it!).',
    '   - "PRAGMATIC_CLASH": Strictly possible, yet quantitatively, tonally, or motivationally absurd (e.g., "scraping pennies together" after a budget changes from $12K to $120M).',
    '   - "ABDUCTIVE_BRIDGE": Uncontradicted by the edit alone, MUST BE REWRITTEN backward/laterally so that a USER_ANCHORED_TRUTH sentence remains logically warranted and true! (Example: if "nobody entered" becomes "mechanics serviced the cab 15m ago" AND "she arrested the watchman for falsifying the log" is ANCHORED, you MUST invert "the engine was warm" into "the engine block was stone-cold under frost" so the arrest is once again warranted!).',
    '',
    '2. SATISFIABILITY & MINIMUM-MUTILATION RECONCILIATION:',
    '   - HARD INVARIANT: You may NEVER alter USER_COUNTERFACTUAL_EDIT or any USER_ANCHORED_TRUTH sentence. They must hold verbatim.',
    '   - HARD INVARIANT: You may NEVER alter any "INTACT" sentence. Preserve original literary register, concision, and voice.',
    '   - If ALL locked sentences (the edit + all anchors) CAN coherently coexist by rewriting zero or more MUTABLE_IF_NECESSARY sentences, set "resolution_mode": "RECONCILED" and provide exact surgical "replacement_text" ONLY for non-INTACT, non-locked sentences.',
    '   - If the locked sentences (edit + anchors) form an inescapable logical, physical, or mathematical contradiction that NO rewrite of the remaining mutable sentences could truthfully bridge (or if a directly contradicted sentence is itself ANCHORED with no way to reinterpret or bridge it), set "resolution_mode": "UNSATISFIABLE_PARADOX", identify the minimal conflicting locked IDs in "unsat_core_ids", explain why no coherent world admits all locked claims in "paradox_proof", and name the single best pin to release in "minimal_unpin_id".',
    '',
    'Return ONLY a single valid JSON object with this exact structure:',
    '{',
    '  "resolution_mode": "RECONCILED" | "UNSATISFIABLE_PARADOX",',
    '  "seismic_summary": "Sharp 1-2 sentence explanation of how the edit sheared the document and how reconciliation (or paradox) unfolded.",',
    '  "unsat_core_ids": ["S1", "S4"],',
    '  "paradox_proof": "Empty string if RECONCILED; otherwise crisp proof of why the locked core admits no coherent world.",',
    '  "minimal_unpin_id": "Empty string if RECONCILED; otherwise the anchored sentence ID whose release most cleanly restores satisfiability.",',
    '  "active_fault_edges": [',
    '    { "from": "S4", "to": "S8", "type": "EVIDENTIARY_WARRANT", "reason": "Short explanation of the stressed causal/warrant link" }',
    '  ],',
    '  "assessments": [',
    '    {',
    '      "id": "S1",',
    '      "status": "INTACT" | "CONTRADICTED" | "WARRANT_BROKEN" | "PRAGMATIC_CLASH" | "ABDUCTIVE_BRIDGE",',
    '      "caused_by": ["S4"],',
    '      "diagnosis": "Empty string if INTACT; otherwise sharp 1-sentence forensic reason why this sentence fractured or required abductive inversion.",',
    '      "replacement_text": "Omit or empty string if INTACT or if id is locked or if UNSATISFIABLE_PARADOX; otherwise the exact surgical replacement sentence."',
    '    }',
    '  ]',
    '}',
  ].join('\n');

  const userPrompt = [
    `DOCUMENT: ${title}`,
    `EDITED SENTENCE ID: ${editedId}`,
    `ANCHORED IMMUTABLE SENTENCE IDS: ${anchorSet.size > 0 ? Array.from(anchorSet).join(', ') : '(none)'}`,
    '',
    'PRIOR EPISTEMIC LINKS:',
    edgeHintLines,
    '',
    'SENTENCE STATE TABLE:',
    currentWorldLines,
  ].join('\n');

  return { systemPrompt, userPrompt };
}

/**
 * Validate and normalize initial Web-of-Belief graph output.
 */
export function parseAndValidateGraphResponse(rawOutput, sentences) {
  const parsed = extractJsonObject(rawOutput);
  const validIds = new Set(sentences.map((s) => s.id));

  const rawEdges = Array.isArray(parsed.edges) ? parsed.edges : [];
  const seenPairs = new Set();
  const edges = [];

  for (const edge of rawEdges) {
    if (!edge || typeof edge !== 'object') continue;
    const from = String(edge.from || '').trim().toUpperCase();
    const to = String(edge.to || '').trim().toUpperCase();
    if (!validIds.has(from) || !validIds.has(to) || from === to) continue;
    const key = `${from}->${to}`;
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);

    const rawType = String(edge.type || 'PHYSICAL_CAUSAL').trim().toUpperCase();
    const type = VALID_EDGE_TYPES.has(rawType) ? rawType : 'PHYSICAL_CAUSAL';
    const warrant = String(edge.warrant || edge.reason || 'Implicit semantic dependency').trim();
    edges.push({ from, to, type, warrant });
  }

  const probes = [];
  if (Array.isArray(parsed.suggested_probes)) {
    for (const p of parsed.suggested_probes.slice(0, 3)) {
      if (!p || typeof p !== 'object') continue;
      const targetId = String(p.target_id || '').trim().toUpperCase();
      const replacementText = String(p.replacement_text || '').trim();
      if (!validIds.has(targetId) || !replacementText) continue;
      const anchorCandidate = String(p.recommended_anchor_id || '').trim().toUpperCase();
      probes.push({
        label: String(p.label || `Mutate ${targetId}`).trim(),
        targetId,
        replacementText,
        recommendedAnchorId:
          validIds.has(anchorCandidate) && anchorCandidate !== targetId ? anchorCandidate : null,
      });
    }
  }

  return {
    domainLabel: String(parsed.domain_label || 'CUSTOM DOSSIER').trim().toUpperCase(),
    summary: String(
      parsed.summary || `Extracted ${edges.length} semantic dependencies across ${sentences.length} sentences.`
    ).trim(),
    edges,
    suggestedProbes: probes,
  };
}

/**
 * Parse, validate, and deterministically guard a Shearline reconciliation response.
 * Enforces hard immutability on `editedId`, all `anchoredIds`, and all `INTACT` sentences.
 */
export function parseAndValidateShearResponse(
  rawOutput,
  { sentences, editedId, editedText, anchoredIds = [] }
) {
  const parsed = extractJsonObject(rawOutput);
  const validIds = new Set(sentences.map((s) => s.id));
  const sentenceMap = new Map(sentences.map((s) => [s.id, s]));
  const anchorSet = new Set(anchoredIds.filter((id) => validIds.has(id) && id !== editedId));
  const lockedSet = new Set([editedId, ...anchorSet]);

  const rawMode = String(parsed.resolution_mode || 'RECONCILED').trim().toUpperCase();
  let resolutionMode =
    rawMode === 'UNSATISFIABLE_PARADOX' ? 'UNSATISFIABLE_PARADOX' : 'RECONCILED';

  const rawAssessments = Array.isArray(parsed.assessments) ? parsed.assessments : [];
  const assessmentById = new Map();
  const guardWarnings = [];

  for (const item of rawAssessments) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id || '').trim().toUpperCase();
    if (!validIds.has(id) || id === editedId) continue;

    const rawStatus = String(item.status || 'INTACT').trim().toUpperCase();
    const status = VALID_ASSESSMENT_STATUSES.has(rawStatus) ? rawStatus : 'INTACT';
    const causedBy = Array.isArray(item.caused_by)
      ? item.caused_by
          .map((cid) => String(cid || '').trim().toUpperCase())
          .filter((cid) => validIds.has(cid))
      : [editedId];

    const diagnosis = String(item.diagnosis || '').trim();
    let replacementText = String(item.replacement_text || '').trim();

    // DETERMINISTIC IMMUTABILITY GUARD #1: Never permit mutation of an anchored sentence
    if (anchorSet.has(id) && replacementText && replacementText !== sentenceMap.get(id).text) {
      guardWarnings.push(
        `Blocked model attempt to modify anchored sentence ${id}; anchor preserved verbatim.`
      );
      replacementText = '';
    }

    // DETERMINISTIC IMMUTABILITY GUARD #2: Never permit mutation of an INTACT sentence
    if (status === 'INTACT' && replacementText) {
      replacementText = '';
    }

    // DETERMINISTIC PARADOX ESCALATION: If an ANCHORED sentence itself is marked CONTRADICTED
    // or WARRANT_BROKEN without an abductive bridge resolving it, ensure paradox status is surfaced
    if (
      anchorSet.has(id) &&
      status === 'CONTRADICTED' &&
      resolutionMode !== 'UNSATISFIABLE_PARADOX'
    ) {
      resolutionMode = 'UNSATISFIABLE_PARADOX';
      guardWarnings.push(
        `Anchored sentence ${id} was diagnosed as directly CONTRADICTED; escalated to UNSATISFIABLE_PARADOX.`
      );
    }

    assessmentById.set(id, {
      id,
      status,
      causedBy: causedBy.length > 0 ? causedBy : [editedId],
      diagnosis,
      replacementText: resolutionMode === 'UNSATISFIABLE_PARADOX' ? '' : replacementText,
    });
  }

  // Ensure every sentence S1..Sn has a complete, deterministic record
  const reconciledSentences = [];
  let mutableWordTotal = 0;
  let mutatedWordCount = 0;
  let sentencesChangedCount = 0;
  let fracturesCount = 0;
  let abductiveCount = 0;
  let intactVerbatimCount = 0;

  for (const s of sentences) {
    if (s.id === editedId) {
      const diff = computeWordDiff(s.text, editedText);
      reconciledSentences.push({
        id: s.id,
        index: s.index,
        role: 'EDITED_PREMISE',
        status: 'EDITED',
        isAnchored: false,
        originalText: s.text,
        finalText: editedText,
        diagnosis: 'Counterfactual premise introduced by operator.',
        causedBy: [],
        diff,
      });
      continue;
    }

    const isAnchored = anchorSet.has(s.id);
    const found = assessmentById.get(s.id) || {
      id: s.id,
      status: 'INTACT',
      causedBy: [],
      diagnosis: '',
      replacementText: '',
    };

    if (!isAnchored) {
      mutableWordTotal += countNonSpaceWords(s.text);
    }

    if (found.status !== 'INTACT') {
      fracturesCount++;
      if (found.status === 'ABDUCTIVE_BRIDGE') {
        abductiveCount++;
      }
    }

    const willPatch =
      !isAnchored &&
      resolutionMode === 'RECONCILED' &&
      found.status !== 'INTACT' &&
      Boolean(found.replacementText) &&
      found.replacementText !== s.text;

    const finalText = willPatch ? found.replacementText : s.text;
    const diff = computeWordDiff(s.text, finalText);

    if (willPatch) {
      sentencesChangedCount++;
      mutatedWordCount += Math.max(diff.deletedWords, diff.insertedWords);
    } else if (!isAnchored) {
      intactVerbatimCount++;
    }

    reconciledSentences.push({
      id: s.id,
      index: s.index,
      role: isAnchored ? 'ANCHORED_TRUTH' : willPatch ? 'RECONCILED_NODE' : 'UNTOUCHED_NODE',
      status: found.status,
      isAnchored,
      originalText: s.text,
      finalText,
      diagnosis: found.diagnosis,
      causedBy: found.causedBy,
      diff,
    });
  }

  // Normalize active fault edges
  const activeFaultEdges = [];
  if (Array.isArray(parsed.active_fault_edges)) {
    for (const e of parsed.active_fault_edges) {
      if (!e || typeof e !== 'object') continue;
      const from = String(e.from || '').trim().toUpperCase();
      const to = String(e.to || '').trim().toUpperCase();
      if (!validIds.has(from) || !validIds.has(to) || from === to) continue;
      const rawType = String(e.type || 'PHYSICAL_CAUSAL').trim().toUpperCase();
      activeFaultEdges.push({
        from,
        to,
        type: VALID_EDGE_TYPES.has(rawType) ? rawType : 'PHYSICAL_CAUSAL',
        reason: String(e.reason || '').trim(),
      });
    }
  }
  // Synthesize fault edges from causedBy if model omitted active_fault_edges
  if (activeFaultEdges.length === 0) {
    for (const rec of reconciledSentences) {
      if (rec.status !== 'INTACT' && rec.status !== 'EDITED') {
        for (const src of rec.causedBy) {
          if (src !== rec.id) {
            activeFaultEdges.push({
              from: src,
              to: rec.id,
              type: rec.status === 'WARRANT_BROKEN' ? 'EVIDENTIARY_WARRANT' : 'PHYSICAL_CAUSAL',
              reason: rec.diagnosis,
            });
          }
        }
      }
    }
  }

  // Normalize UNSAT core metadata
  let unsatCoreIds = Array.isArray(parsed.unsat_core_ids)
    ? parsed.unsat_core_ids
        .map((id) => String(id || '').trim().toUpperCase())
        .filter((id) => lockedSet.has(id))
    : [];

  if (resolutionMode === 'UNSATISFIABLE_PARADOX' && unsatCoreIds.length < 2) {
    unsatCoreIds = Array.from(lockedSet);
  }

  const rawUnpin = String(parsed.minimal_unpin_id || '').trim().toUpperCase();
  const minimalUnpinId = anchorSet.has(rawUnpin)
    ? rawUnpin
    : anchorSet.size > 0
    ? Array.from(anchorSet)[0]
    : null;

  // Verify byte-for-byte anchor conservation
  const anchorsVerified = Array.from(anchorSet).every((aid) => {
    const rec = reconciledSentences.find((r) => r.id === aid);
    return rec && rec.finalText === sentenceMap.get(aid).text;
  });

  const mutilationPercent =
    mutableWordTotal > 0 ? Number(((mutatedWordCount / mutableWordTotal) * 100).toFixed(1)) : 0;

  return {
    resolutionMode,
    seismicSummary: String(
      parsed.seismic_summary ||
        (resolutionMode === 'UNSATISFIABLE_PARADOX'
          ? 'Locked anchors and counterfactual edit form an irreconcilable epistemic paradox.'
          : `Propagated counterfactual across ${fracturesCount} dependent sentence(s) with ${mutilationPercent}% word mutilation.`)
    ).trim(),
    unsatCoreIds,
    paradoxProof:
      resolutionMode === 'UNSATISFIABLE_PARADOX'
        ? String(
            parsed.paradox_proof ||
              'No consistent revision of unpinned sentences can simultaneously satisfy the counterfactual edit and all anchored truths.'
          ).trim()
        : '',
    minimalUnpinId: resolutionMode === 'UNSATISFIABLE_PARADOX' ? minimalUnpinId : null,
    activeFaultEdges,
    reconciledSentences,
    guardWarnings,
    telemetry: {
      fracturesCount,
      abductiveCount,
      sentencesChangedCount,
      intactVerbatimCount,
      mutableWordTotal,
      mutatedWordCount,
      mutilationPercent,
      anchorsCount: anchorSet.size,
      anchorsVerified,
    },
  };
}

/**
 * Gemini structured output JSON schemas so Gemini 2.5 Flash / Pro adheres strictly.
 */
const GEMINI_SCHEMAS = {
  graph: {
    type: 'OBJECT',
    properties: {
      domain_label: { type: 'STRING' },
      summary: { type: 'STRING' },
      edges: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            from: { type: 'STRING' },
            to: { type: 'STRING' },
            type: { type: 'STRING' },
            warrant: { type: 'STRING' },
          },
          required: ['from', 'to', 'type', 'warrant'],
        },
      },
      suggested_probes: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            label: { type: 'STRING' },
            target_id: { type: 'STRING' },
            replacement_text: { type: 'STRING' },
            recommended_anchor_id: { type: 'STRING' },
          },
          required: ['label', 'target_id', 'replacement_text'],
        },
      },
    },
    required: ['domain_label', 'summary', 'edges', 'suggested_probes'],
  },
  shear: {
    type: 'OBJECT',
    properties: {
      resolution_mode: { type: 'STRING' },
      seismic_summary: { type: 'STRING' },
      unsat_core_ids: { type: 'ARRAY', items: { type: 'STRING' } },
      paradox_proof: { type: 'STRING' },
      minimal_unpin_id: { type: 'STRING' },
      active_fault_edges: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            from: { type: 'STRING' },
            to: { type: 'STRING' },
            type: { type: 'STRING' },
            reason: { type: 'STRING' },
          },
          required: ['from', 'to', 'type', 'reason'],
        },
      },
      assessments: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            id: { type: 'STRING' },
            status: { type: 'STRING' },
            caused_by: { type: 'ARRAY', items: { type: 'STRING' } },
            diagnosis: { type: 'STRING' },
            replacement_text: { type: 'STRING' },
          },
          required: ['id', 'status', 'caused_by', 'diagnosis'],
        },
      },
    },
    required: ['resolution_mode', 'seismic_summary', 'assessments'],
  },
};

/**
 * Direct client-side / CLI provider call supporting Google Gemini and OpenRouter
 * with classified error states, timeout handling, and zero key logging.
 */
export async function callLiveProvider({
  provider = 'gemini',
  apiKey,
  model,
  systemPrompt,
  userPrompt,
  schemaType = 'shear',
  timeoutMs = 38000,
  signal,
  fetchImpl = globalThis.fetch,
}) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new ShearlineApiError(
      'MISSING_KEY',
      'Connect a Gemini or OpenRouter API key to run live counterfactual & custom-text solving.'
    );
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    if (provider === 'gemini') {
      const selectedModel = model || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        selectedModel
      )}:generateContent`;

      const body = {
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: GEMINI_SCHEMAS[schemaType] || GEMINI_SCHEMAS.shear,
        },
      };

      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        await throwClassifiedHttpError(res, 'Google Gemini');
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim();

      if (!text) {
        const blockReason = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason;
        throw new ShearlineApiError(
          'MALFORMED_OUTPUT',
          `Gemini returned no structured JSON payload${blockReason ? ` (${blockReason})` : ''}.`
        );
      }

      return {
        rawText: text,
        latencyMs: Date.now() - startedAt,
        provider: 'gemini',
        model: selectedModel,
      };
    }

    if (provider === 'openrouter') {
      const selectedModel = model || 'google/gemini-2.5-flash';
      const url = 'https://openrouter.ai/api/v1/chat/completions';

      const body = {
        model: selectedModel,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      };

      const res = await fetchImpl(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanKey}`,
          'HTTP-Referer':
            typeof window !== 'undefined' && window.location
              ? window.location.origin
              : 'https://nicholaslilly.github.io/AI_Projects/shearline/',
          'X-Title': 'Shearline Epistemic Press',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        await throwClassifiedHttpError(res, 'OpenRouter');
      }

      const data = await res.json();
      const text = String(data?.choices?.[0]?.message?.content || '').trim();
      if (!text) {
        throw new ShearlineApiError(
          'MALFORMED_OUTPUT',
          'OpenRouter returned an empty completion message.'
        );
      }

      return {
        rawText: text,
        latencyMs: Date.now() - startedAt,
        provider: 'openrouter',
        model: selectedModel,
      };
    }

    throw new ShearlineApiError('UNKNOWN_PROVIDER', `Unsupported provider "${provider}".`);
  } catch (err) {
    if (err instanceof ShearlineApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new ShearlineApiError(
        'TIMEOUT',
        `Solver request timed out or was cancelled after ${Math.round(
          (Date.now() - startedAt) / 1000
        )}s.`
      );
    }
    throw new ShearlineApiError(
      'NETWORK_ERROR',
      `Could not reach ${provider === 'gemini' ? 'Google Gemini' : 'OpenRouter'} API (${
        err?.message || 'network failure'
      }).`
    );
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onExternalAbort);
  }
}

async function throwClassifiedHttpError(res, providerLabel) {
  let errBody = '';
  try {
    errBody = await res.text();
  } catch {
    errBody = '';
  }

  let apiMsg = '';
  try {
    const parsed = JSON.parse(errBody);
    apiMsg =
      parsed?.error?.message ||
      parsed?.message ||
      (typeof parsed?.error === 'string' ? parsed.error : '');
  } catch {
    apiMsg = errBody.slice(0, 160);
  }

  const retryAfterHeader = res.headers?.get?.('retry-after');
  const retryAfterSec = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : null;

  if (res.status === 400 && /api[_ -]?key|key not valid|invalid key/i.test(apiMsg)) {
    throw new ShearlineApiError(
      'INVALID_KEY',
      `${providerLabel} rejected the API key. Check that the key is complete and active.`,
      { status: res.status }
    );
  }
  if (res.status === 401 || res.status === 403) {
    throw new ShearlineApiError(
      'INVALID_KEY',
      `${providerLabel} authentication failed (HTTP ${res.status}). Verify your API key and permissions.`,
      { status: res.status }
    );
  }
  if (res.status === 429) {
    const waitHint =
      Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? ` Retry after ~${retryAfterSec}s.`
        : ' Wait a moment or switch models.';
    throw new ShearlineApiError(
      'RATE_LIMITED',
      `${providerLabel} rate limit or quota reached (HTTP 429).${waitHint}`,
      { status: 429, retryAfterSec }
    );
  }
  if (res.status === 404) {
    throw new ShearlineApiError(
      'MODEL_NOT_FOUND',
      `${providerLabel} could not find the requested model (HTTP 404). Pick another model in Solver Settings.`,
      { status: 404 }
    );
  }
  if (res.status >= 500) {
    throw new ShearlineApiError(
      'PROVIDER_OVERLOAD',
      `${providerLabel} upstream service error (HTTP ${res.status}). Try again shortly.`,
      { status: res.status }
    );
  }
  throw new ShearlineApiError(
    'HTTP_ERROR',
    `${providerLabel} request failed (HTTP ${res.status})${apiMsg ? `: ${apiMsg}` : '.'}`,
    { status: res.status }
  );
}
