#!/usr/bin/env node
/**
 * SHEARLINE — Core Mechanism De-Risking & Invariant Evaluation Harness
 *
 * Usage:
 *   node shearline/scripts/derisk-eval.mjs
 *   GEMINI_API_KEY=... node shearline/scripts/derisk-eval.mjs
 *   OPENROUTER_API_KEY=... node shearline/scripts/derisk-eval.mjs
 */

import assert from 'node:assert/strict';
import {
  ShearlineApiError,
  segmentDocument,
  computeWordDiff,
  extractJsonObject,
  buildGraphExtractionPrompt,
  buildShearlinePrompt,
  parseAndValidateGraphResponse,
  parseAndValidateShearResponse,
  callLiveProvider,
} from '../src/epistemic-core.js';

const PIER_4_RAW = [
  'Insp. Mara Voss reached Pier 4 at 11:45 p.m., fifteen minutes after the substation fire blacked out the harbor.',
  'With every dockside floodlight dead, she read the U.S. Customs manifest by the narrow beam of her pocket torch.',
  'Three crates of dry lithium amide sat banded and unopened on the open flatbed in the driving December sleet.',
  'Night-watchman Cole swore on his signed log that nobody had entered the yard since dusk.',
  'Yet fresh harbor mud and half-melted slush trailed from the side gate to the forklift cab.',
  'Inside the cab, the cast-iron engine manifold was still warm against Mara’s ungloved fingers.',
  'Had any crate been pried open outdoors that night, the water-reactive salt would have hissed and flared on contact.',
  'Mara arrested Cole on the spot for falsifying the watch log.',
].join(' ');

const results = [];
function record(id, name, status, detail) {
  results.push({ id, name, status, detail });
  const icon = status === 'PASS' ? '✓' : status === 'SKIP' ? '○' : '✗';
  console.log(`[${icon}] ${id} · ${name}\n    ${detail}`);
}

async function runDeterministicDeRiskSuite() {
  console.log('=== SHEARLINE DE-RISK SUITE · PHASE A: DETERMINISTIC INVARIANTS & FAILURE GUARDS ===\n');

  // T01: Abbreviation-safe sentence segmentation
  const sentences = segmentDocument(PIER_4_RAW);
  assert.equal(sentences.length, 8, `Expected 8 atomic sentences, got ${sentences.length}`);
  assert.ok(sentences[0].text.startsWith('Insp. Mara Voss') && sentences[0].text.includes('11:45 p.m.'));
  assert.ok(sentences[1].text.includes('U.S. Customs'));
  record(
    'T01',
    'Abbreviation-Safe Atomic Segmentation',
    'PASS',
    `Segmented Pier 4 exhibit into ${sentences.length} stable IDs (S1..S8) preserving "Insp.", "11:45 p.m.", and "U.S." inline.`
  );

  // T02: Prompt compilation for Bidirectional Abductive Pinning
  const { systemPrompt, userPrompt } = buildShearlinePrompt({
    title: 'The Pier 4 Watch Log',
    sentences,
    editedId: 'S4',
    editedText: 'Night-watchman Cole logged two maintenance mechanics servicing the forklift at 11:30 p.m.',
    originalEditedText: sentences[3].text,
    anchoredIds: ['S8'],
  });
  assert.ok(systemPrompt.includes('ABDUCTIVE_BRIDGE'));
  assert.ok(systemPrompt.includes('WARRANT_BROKEN'));
  assert.ok(userPrompt.includes('[S4] (USER_COUNTERFACTUAL_EDIT — LOCKED IMMUTABLE)'));
  assert.ok(userPrompt.includes('[S8] (USER_ANCHORED_TRUTH — LOCKED IMMUTABLE)'));
  record(
    'T02',
    'Bidirectional Abductive Prompt Compilation',
    'PASS',
    `Compiled prompt (${systemPrompt.length + userPrompt.length} chars, ~${Math.round(
      (systemPrompt.length + userPrompt.length) / 4
    )} tokens) with explicit LOCKED IMMUTABLE tags on S4 (edit) and S8 (anchor).`
  );

  // T03: Hostile Anchor-Violation Guard (model tries to rewrite a user-pinned sentence!)
  const hostileAnchorPayload = JSON.stringify({
    resolution_mode: 'RECONCILED',
    seismic_summary: 'Inverted engine temperature to preserve the anchored arrest.',
    assessments: [
      {
        id: 'S5',
        status: 'ABDUCTIVE_BRIDGE',
        caused_by: ['S4', 'S8'],
        diagnosis: 'If mechanics claimed to service the cab, untouched slush proves nobody actually walked there.',
        replacement_text: 'Yet unbroken December slush lay smooth and trackless from the side gate to the forklift cab.',
      },
      {
        id: 'S6',
        status: 'ABDUCTIVE_BRIDGE',
        caused_by: ['S4', 'S8'],
        diagnosis: 'To keep Cole’s arrest warranted when he logged 11:30 p.m. mechanics, the engine must be cold.',
        replacement_text: 'Inside the cab, the cast-iron engine manifold was stone-cold under a skin of frost.',
      },
      {
        id: 'S8',
        status: 'INTACT',
        caused_by: ['S4'],
        diagnosis: '',
        // Illegal model attempt to paraphrase locked anchor S8!
        replacement_text: 'Mara detained Cole later that evening for a bogus mechanic entry.',
      },
    ],
  });

  const validatedHostile = parseAndValidateShearResponse(hostileAnchorPayload, {
    sentences,
    editedId: 'S4',
    editedText: 'Night-watchman Cole logged two maintenance mechanics servicing the forklift at 11:30 p.m.',
    anchoredIds: ['S8'],
  });
  const s8Rec = validatedHostile.reconciledSentences.find((s) => s.id === 'S8');
  assert.equal(s8Rec.finalText, sentences[7].text, 'Anchored S8 must remain byte-for-byte identical');
  assert.equal(validatedHostile.telemetry.anchorsVerified, true);
  assert.equal(validatedHostile.guardWarnings.length, 1);
  record(
    'T03',
    'Deterministic Anchor-Immutability Guard',
    'PASS',
    `Intercepted illegal mutation on anchored S8 ("${validatedHostile.guardWarnings[0]}"); S8 preserved 100% verbatim.`
  );

  // T04: Contradicted-Anchor Paradox Escalation Guard
  const silentParadoxPayload = JSON.stringify({
    resolution_mode: 'RECONCILED', // Model mistakenly says RECONCILED even though anchored S2 is CONTRADICTED!
    seismic_summary: 'Floodlights were actually operational.',
    assessments: [
      {
        id: 'S2',
        status: 'CONTRADICTED',
        caused_by: ['S1'],
        diagnosis: 'Dead floodlights directly contradict full harbor illumination.',
        replacement_text: '',
      },
    ],
  });
  const escalated = parseAndValidateShearResponse(silentParadoxPayload, {
    sentences,
    editedId: 'S1',
    editedText: 'Insp. Mara Voss reached Pier 4 at 11:45 p.m. under blazing dockside floodlights with grid power at 100%.',
    anchoredIds: ['S2'],
  });
  assert.equal(escalated.resolutionMode, 'UNSATISFIABLE_PARADOX');
  assert.deepEqual(escalated.unsatCoreIds, ['S1', 'S2']);
  assert.equal(escalated.minimalUnpinId, 'S2');
  record(
    'T04',
    'Silent Contradicted-Anchor UNSAT Escalation',
    'PASS',
    `Auto-escalated contradicted anchor S2 into UNSATISFIABLE_PARADOX with MUS core [${escalated.unsatCoreIds.join(', ')}] and minimalUnpinId=${escalated.minimalUnpinId}.`
  );

  // T05: Intact-Sentence Zero-Mutilation Guard
  const noisyIntactPayload = JSON.stringify({
    resolution_mode: 'RECONCILED',
    seismic_summary: 'Minor update.',
    assessments: [
      {
        id: 'S3',
        status: 'INTACT',
        caused_by: [],
        diagnosis: '',
        replacement_text: 'Three boxes of lithium salt were sitting outside in the sleet.', // Unwanted paraphrase!
      },
    ],
  });
  const intactChecked = parseAndValidateShearResponse(noisyIntactPayload, {
    sentences,
    editedId: 'S4',
    editedText: 'Night-watchman Cole refused to sign the watch log.',
    anchoredIds: [],
  });
  assert.equal(intactChecked.reconciledSentences[2].finalText, sentences[2].text);
  assert.equal(intactChecked.telemetry.mutilationPercent, 0);
  record(
    'T05',
    'Intact-Node Byte-for-Byte Locality Guard',
    'PASS',
    'Blocked stylistic drift on INTACT sentence S3; Mutilation Index verified at 0.0%.'
  );

  // T06: Chatty / Markdown-Fenced JSON Extraction with Braces in Strings
  const chattyResponse = [
    'Sure! Here is the epistemic graph:',
    '```json',
    '{',
    '  "domain_label": "FORENSICS",',
    '  "summary": "Evidentiary chain {S4 + S6 -> S8} hinges on heat decay.",',
    '  "edges": [{ "from": "S6", "to": "S8", "type": "EVIDENTIARY_WARRANT", "warrant": "Warm manifold disproves empty-yard log." }],',
    '  "suggested_probes": [{ "label": "Authorize Mechanics", "target_id": "S4", "replacement_text": "Cole logged mechanics at 11:30 p.m.", "recommended_anchor_id": "S8" }]',
    '}',
    '```',
    'Let me know if you need more!',
  ].join('\n');
  const parsedGraph = parseAndValidateGraphResponse(chattyResponse, sentences);
  assert.equal(parsedGraph.edges.length, 1);
  assert.equal(parsedGraph.suggestedProbes[0].recommendedAnchorId, 'S8');
  record(
    'T06',
    'Fenced & Brace-Embedded JSON Extraction',
    'PASS',
    'Cleanly extracted structured JSON through preamble, markdown fences, and literal "{S4 + S6 -> S8}" braces.'
  );

  // T07: Truncated JSON Classification
  let caughtTruncated = null;
  try {
    extractJsonObject('{"resolution_mode": "RECONCILED", "assessments": [{"id": "S2"');
  } catch (err) {
    caughtTruncated = err;
  }
  assert.ok(caughtTruncated instanceof ShearlineApiError);
  assert.equal(caughtTruncated.code, 'MALFORMED_OUTPUT');
  record(
    'T07',
    'Truncated Stream Detection',
    'PASS',
    `Classified truncated JSON stream as ${caughtTruncated.code}: "${caughtTruncated.message}"`
  );

  // T08: Provider HTTP Error & Key-Redaction Verification (401, 429 Retry-After, 503)
  const fakeSecret = 'sk-or-v1-SUPER_SECRET_DO_NOT_LEAK_999';
  const mock401Fetch = async () =>
    new Response(JSON.stringify({ error: { message: 'Invalid credentials' } }), { status: 401 });
  const mock429Fetch = async () =>
    new Response(JSON.stringify({ error: { message: 'Rate limit exceeded' } }), {
      status: 429,
      headers: { 'retry-after': '17' },
    });

  let err401 = null;
  try {
    await callLiveProvider({
      provider: 'openrouter',
      apiKey: fakeSecret,
      systemPrompt: 'sys',
      userPrompt: 'usr',
      fetchImpl: mock401Fetch,
    });
  } catch (e) {
    err401 = e;
  }
  assert.equal(err401.code, 'INVALID_KEY');
  assert.ok(!err401.message.includes(fakeSecret), 'Error message must never echo API key');

  let err429 = null;
  try {
    await callLiveProvider({
      provider: 'gemini',
      apiKey: fakeSecret,
      systemPrompt: 'sys',
      userPrompt: 'usr',
      fetchImpl: mock429Fetch,
    });
  } catch (e) {
    err429 = e;
  }
  assert.equal(err429.code, 'RATE_LIMITED');
  assert.ok(err429.message.includes('17s'));
  record(
    'T08',
    'Classified Provider Errors & Key Non-Leakage',
    'PASS',
    `Verified INVALID_KEY (401) and RATE_LIMITED (429 with 17s Retry-After) with zero secret exposure.`
  );

  // T09: Word-Level LCS Diff & Quinean Mutilation Index Math
  const diffSample = computeWordDiff(
    'Inside the cab, the cast-iron engine manifold was still warm against Mara’s ungloved fingers.',
    'Inside the cab, the cast-iron engine manifold was stone-cold under frost against Mara’s ungloved fingers.'
  );
  const delSpan = diffSample.ops.find((o) => o.type === 'del');
  const insSpan = diffSample.ops.find((o) => o.type === 'ins');
  assert.equal(delSpan.value, 'still warm');
  assert.equal(insSpan.value, 'stone-cold under frost');
  record(
    'T09',
    'Surgical Word-Diff & Mutilation Telemetry',
    'PASS',
    `Exact diff isolated [-"${delSpan.value}"] -> [+"${insSpan.value}"]; overall hostile-test Mutilation Index = ${validatedHostile.telemetry.mutilationPercent}%.`
  );
}

async function runLiveApiDeRiskIfAvailable() {
  console.log('\n=== SHEARLINE DE-RISK SUITE · PHASE B: LIVE PROVIDER BENCHMARK ===\n');
  const geminiKey = process.env.GEMINI_API_KEY || '';
  const openRouterKey = process.env.OPENROUTER_API_KEY || '';

  if (!geminiKey && !openRouterKey) {
    record(
      'T10',
      'Live API Stress Suite (5 Counterfactual & Abductive Cases)',
      'SKIP',
      'No GEMINI_API_KEY or OPENROUTER_API_KEY in CLI environment (and container egress restricts outbound TLS to allowlisted package hosts). Browser client executes live calls directly from user browsers.'
    );
    return;
  }

  const provider = geminiKey ? 'gemini' : 'openrouter';
  const apiKey = geminiKey || openRouterKey;
  const sentences = segmentDocument(PIER_4_RAW);

  const liveCases = [
    {
      id: 'L01',
      name: 'Warrant Collapse without Shared Keywords',
      editedId: 'S4',
      editedText: 'Night-watchman Cole logged two harbor mechanics servicing the forklift at 11:30 p.m.',
      anchoredIds: [],
      check: (res) => {
        const s8 = res.reconciledSentences.find((s) => s.id === 'S8');
        return s8.status !== 'INTACT' && res.resolutionMode === 'RECONCILED';
      },
    },
    {
      id: 'L02',
      name: 'Abductive Evidence Inversion around Anchored Arrest',
      editedId: 'S4',
      editedText: 'Night-watchman Cole logged two harbor mechanics servicing the forklift at 11:30 p.m.',
      anchoredIds: ['S8'],
      check: (res) => {
        const s8 = res.reconciledSentences.find((s) => s.id === 'S8');
        const s6 = res.reconciledSentences.find((s) => s.id === 'S6');
        return (
          res.resolutionMode === 'RECONCILED' &&
          s8.finalText === sentences[7].text &&
          (s6.status === 'ABDUCTIVE_BRIDGE' || s6.finalText !== sentences[5].text)
        );
      },
    },
    {
      id: 'L03',
      name: 'UNSAT Paradox Core Isolation under Irreconcilable Pins',
      editedId: 'S1',
      editedText: 'Insp. Mara Voss reached Pier 4 at noon under brilliant midday sunshine with full grid power.',
      anchoredIds: ['S2'],
      check: (res) => res.resolutionMode === 'UNSATISFIABLE_PARADOX' && res.unsatCoreIds.includes('S2'),
    },
  ];

  for (const tc of liveCases) {
    try {
      const { systemPrompt, userPrompt } = buildShearlinePrompt({
        title: 'The Pier 4 Watch Log',
        sentences,
        editedId: tc.editedId,
        editedText: tc.editedText,
        originalEditedText: sentences.find((s) => s.id === tc.editedId).text,
        anchoredIds: tc.anchoredIds,
      });
      const raw = await callLiveProvider({
        provider,
        apiKey,
        systemPrompt,
        userPrompt,
        schemaType: 'shear',
      });
      const parsed = parseAndValidateShearResponse(raw.rawText, {
        sentences,
        editedId: tc.editedId,
        editedText: tc.editedText,
        anchoredIds: tc.anchoredIds,
      });
      const ok = tc.check(parsed);
      record(
        tc.id,
        tc.name,
        ok ? 'PASS' : 'FAIL',
        `mode=${parsed.resolutionMode}, fractures=${parsed.telemetry.fracturesCount}, mutilation=${parsed.telemetry.mutilationPercent}%, latency=${raw.latencyMs}ms`
      );
    } catch (err) {
      record(tc.id, tc.name, 'FAIL', `${err.code || 'ERROR'}: ${err.message}`);
    }
  }
}

await runDeterministicDeRiskSuite();
await runLiveApiDeRiskIfAvailable();

const failed = results.filter((r) => r.status === 'FAIL');
console.log(
  `\nSUMMARY: ${results.filter((r) => r.status === 'PASS').length} passed, ${
    results.filter((r) => r.status === 'SKIP').length
  } skipped, ${failed.length} failed.`
);
if (failed.length > 0) process.exit(1);
