/**
 * SHEARLINE — Main Application Controller
 * Connects the typographic galley, live SVG epistemic arc margin, Quinean
 * telemetry console, curated dossiers, and live Gemini / OpenRouter solver.
 */

import {
  ShearlineApiError,
  segmentDocument,
  buildGraphExtractionPrompt,
  buildShearlinePrompt,
  parseAndValidateGraphResponse,
  parseAndValidateShearResponse,
  callLiveProvider,
} from './epistemic-core.js';
import { SPECIMENS } from './specimens.js';
import { renderEpistemicArcs } from './arc-renderer.js';

const MODEL_OPTIONS = {
  gemini: [
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Fast · Recommended)' },
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Deep Epistemic Reasoning)' },
    { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  ],
  openrouter: [
    { value: 'google/gemini-2.5-flash', label: 'Google: Gemini 2.5 Flash' },
    { value: 'anthropic/claude-3.5-sonnet', label: 'Anthropic: Claude 3.5 Sonnet' },
    { value: 'openai/gpt-4o-mini', label: 'OpenAI: GPT-4o Mini' },
    { value: 'deepseek/deepseek-chat', label: 'DeepSeek: V3 Chat' },
  ],
};

const SAMPLE_CUSTOM_MEMO = {
  title: 'Series A Architecture Memo — Edge Sync Engine',
  body: [
    'Our four-person engineering team will ship the v2 offline-first mobile app by September 15 on a $90,000 cloud budget.',
    'Because client devices store encrypted SQLite replicas locally, field nurses in rural clinics can chart vitals with zero cellular coverage.',
    'Sync packets compress to twelve kilobytes per visit and upload opportunistically whenever a clinic router reconnects.',
    'With zero protected health transcripts leaving regional jurisdiction unencrypted, legal signed a lightweight BAA waiver without EU sovereign-cloud servers.',
    'Peak server load stays under forty requests per second, allowing a single pair of Postgres instances to handle our entire hospital pilot.',
    'Support overhead remains negligible because nurses never wait on synchronous cloud round-trips at the bedside.',
    'Consequently, Finance approved freezing backend headcount through Q4 while allocating 80% of capital to clinical onboarding.',
  ].join(' '),
};

const SESSION_STORAGE_KEY = 'shearline_solver_config_v1';

// Application State
const state = {
  dossiers: structuredClone(SPECIMENS),
  activeDossierId: SPECIMENS[0].id,
  activeProbeId: null,

  // Active Counterfactual & Pinning State
  editedId: null,
  editedText: '',
  anchoredIds: new Set(),
  inlineEditingId: null,
  inlineDraftText: '',

  // Solver Output State
  shearResult: null, // Output of parseAndValidateShearResponse()
  executionSource: null, // { type: 'baseline' | 'specimen' | 'live', label: string }
  hasUnsolvedChanges: false,
  viewMode: 'diff', // 'diff' | 'clean' | 'original'
  hoveredSentenceId: null,

  // Async & Error State
  isLoading: false,
  abortController: null,
  lastActionRetryFn: null,
  apiError: null,

  // Runtime Credentials (never persisted to disk/localStorage; sessionStorage optional)
  solverConfig: {
    provider: 'gemini',
    model: 'gemini-2.5-flash',
    apiKey: '',
    rememberSession: true,
  },
};

// DOM References
const dom = {
  globalStatePill: document.getElementById('globalStatePill'),
  globalStateText: document.getElementById('globalStateText'),
  openCustomDocBtn: document.getElementById('openCustomDocBtn'),
  openSolverModalBtn: document.getElementById('openSolverModalBtn'),
  keyStatusIndicator: document.getElementById('keyStatusIndicator'),
  keyStatusLabel: document.getElementById('keyStatusLabel'),

  specimenNav: document.getElementById('specimenNav'),
  dossierCode: document.getElementById('dossierCode'),
  executionSourceBadge: document.getElementById('executionSourceBadge'),
  dossierTitle: document.getElementById('dossierTitle'),
  dossierSummary: document.getElementById('dossierSummary'),

  probeButtonsContainer: document.getElementById('probeButtonsContainer'),
  reSolveLiveBtn: document.getElementById('reSolveLiveBtn'),
  resetBaselineBtn: document.getElementById('resetBaselineBtn'),

  pendingActionBanner: document.getElementById('pendingActionBanner'),
  pendingSummaryText: document.getElementById('pendingSummaryText'),
  runLiveShearBtn: document.getElementById('runLiveShearBtn'),
  discardPendingBtn: document.getElementById('discardPendingBtn'),

  solverLoadingBanner: document.getElementById('solverLoadingBanner'),
  loadingHeadline: document.getElementById('loadingHeadline'),
  loadingSubtext: document.getElementById('loadingSubtext'),
  abortSolverBtn: document.getElementById('abortSolverBtn'),

  apiErrorBanner: document.getElementById('apiErrorBanner'),
  apiErrorCodeBadge: document.getElementById('apiErrorCodeBadge'),
  apiErrorTitle: document.getElementById('apiErrorTitle'),
  apiErrorMessage: document.getElementById('apiErrorMessage'),
  retryErrorBtn: document.getElementById('retryErrorBtn'),
  errorConfigureKeyBtn: document.getElementById('errorConfigureKeyBtn'),
  dismissErrorBtn: document.getElementById('dismissErrorBtn'),

  galleyToolbar: document.getElementById('galleyToolbar'),
  commitSutureBtn: document.getElementById('commitSutureBtn'),
  galleyList: document.getElementById('galleyList'),
  epistemicArcSvg: document.getElementById('epistemicArcSvg'),

  metricMutilation: document.getElementById('metricMutilation'),
  metricMutilationSub: document.getElementById('metricMutilationSub'),
  metricFractures: document.getElementById('metricFractures'),
  metricFracturesSub: document.getElementById('metricFracturesSub'),
  metricAnchors: document.getElementById('metricAnchors'),
  metricAnchorsSub: document.getElementById('metricAnchorsSub'),

  paradoxPlate: document.getElementById('paradoxPlate'),
  paradoxCoreList: document.getElementById('paradoxCoreList'),
  paradoxProofText: document.getElementById('paradoxProofText'),
  unpinMinimalBtn: document.getElementById('unpinMinimalBtn'),

  verdictEyebrow: document.getElementById('verdictEyebrow'),
  verdictSummaryText: document.getElementById('verdictSummaryText'),
  guardWarningBox: document.getElementById('guardWarningBox'),

  ledgerTitle: document.getElementById('ledgerTitle'),
  ledgerCountBadge: document.getElementById('ledgerCountBadge'),
  ledgerList: document.getElementById('ledgerList'),

  // Solver Modal
  solverModalBackdrop: document.getElementById('solverModalBackdrop'),
  closeSolverModalBtn: document.getElementById('closeSolverModalBtn'),
  cancelSolverModalBtn: document.getElementById('cancelSolverModalBtn'),
  solverConfigForm: document.getElementById('solverConfigForm'),
  providerSelect: document.getElementById('providerSelect'),
  modelSelect: document.getElementById('modelSelect'),
  apiKeyInput: document.getElementById('apiKeyInput'),
  rememberSessionCheckbox: document.getElementById('rememberSessionCheckbox'),
  clearKeyBtn: document.getElementById('clearKeyBtn'),

  // Custom Doc Modal
  customDocModalBackdrop: document.getElementById('customDocModalBackdrop'),
  closeCustomDocModalBtn: document.getElementById('closeCustomDocModalBtn'),
  cancelCustomDocBtn: document.getElementById('cancelCustomDocBtn'),
  customDocForm: document.getElementById('customDocForm'),
  customDocTitleInput: document.getElementById('customDocTitleInput'),
  customDocBodyInput: document.getElementById('customDocBodyInput'),
  loadSampleCustomBtn: document.getElementById('loadSampleCustomBtn'),
  customDocSegmentPreview: document.getElementById('customDocSegmentPreview'),
  customDocErrorBox: document.getElementById('customDocErrorBox'),
};

function getActiveDossier() {
  return state.dossiers.find((d) => d.id === state.activeDossierId) || state.dossiers[0];
}

function hasLiveKey() {
  return Boolean(state.solverConfig.apiKey && state.solverConfig.apiKey.trim().length > 0);
}

/* ---------------- Session Config Management ---------------- */

function loadSessionSolverConfig() {
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      state.solverConfig.provider = parsed.provider === 'openrouter' ? 'openrouter' : 'gemini';
      state.solverConfig.model = parsed.model || MODEL_OPTIONS[state.solverConfig.provider][0].value;
      state.solverConfig.apiKey = String(parsed.apiKey || '');
      state.solverConfig.rememberSession = true;
    }
  } catch {
    // Ignore restricted sessionStorage environments
  }
}

function syncModelDropdown(provider, preferredModel) {
  const list = MODEL_OPTIONS[provider] || MODEL_OPTIONS.gemini;
  dom.modelSelect.innerHTML = '';
  for (const item of list) {
    const opt = document.createElement('option');
    opt.value = item.value;
    opt.textContent = item.label;
    dom.modelSelect.appendChild(opt);
  }
  const exists = list.some((m) => m.value === preferredModel);
  dom.modelSelect.value = exists ? preferredModel : list[0].value;
}

function updateKeyHeaderIndicator() {
  if (hasLiveKey()) {
    dom.keyStatusIndicator.className = 'key-dot key-dot-live';
    const shortModel = state.solverConfig.model.split('/').pop();
    dom.keyStatusLabel.textContent = `Live: ${shortModel}`;
  } else {
    dom.keyStatusIndicator.className = 'key-dot key-dot-idle';
    dom.keyStatusLabel.textContent = 'Connect Solver Key';
  }
}

/* ---------------- Dossier & Probe Actions ---------------- */

function selectDossier(dossierId) {
  abortActiveRequest();
  state.activeDossierId = dossierId;
  resetToBaseline();
}

function resetToBaseline() {
  abortActiveRequest();
  state.activeProbeId = null;
  state.editedId = null;
  state.editedText = '';
  state.anchoredIds = new Set();
  state.inlineEditingId = null;
  state.inlineDraftText = '';
  state.shearResult = null;
  state.hasUnsolvedChanges = false;
  state.apiError = null;
  state.viewMode = 'diff';
  const dossier = getActiveDossier();
  state.executionSource = {
    type: 'baseline',
    label: `BASELINE WEB · ${dossier.edges.length} LINKS`,
  };
  renderAll();
}

function activateSpecimenProbe(probe) {
  abortActiveRequest();
  const dossier = getActiveDossier();
  state.activeProbeId = probe.id;
  state.editedId = probe.editedId;
  state.editedText = probe.editedText;
  state.anchoredIds = new Set(probe.anchoredIds || []);
  state.inlineEditingId = null;
  state.hasUnsolvedChanges = false;
  state.apiError = null;
  state.viewMode = 'diff';

  if (probe.rawPayload) {
    state.shearResult = parseAndValidateShearResponse(probe.rawPayload, {
      sentences: dossier.sentences,
      editedId: probe.editedId,
      editedText: probe.editedText,
      anchoredIds: Array.from(state.anchoredIds),
    });
    state.executionSource = {
      type: 'specimen',
      label: 'SPECIMEN TRACE · INSTANT',
    };
    renderAll();
  } else {
    // Dynamically generated probe on a custom imported document -> solve live!
    runLiveShearSolver();
  }
}

/**
 * Check if current (editedId, editedText, anchoredIds) matches one of the active
 * dossier's pre-verified specimen probes so zero-key exploration works seamlessly
 * even when manually clicking the ⚓ Pin button!
 */
function findMatchingPreverifiedProbe(dossier, editedId, editedText, anchorSet) {
  if (!dossier.probes) return null;
  const normEdit = String(editedText || '').trim();
  const sortedPins = Array.from(anchorSet).sort().join(',');

  for (const p of dossier.probes) {
    if (!p.rawPayload) continue;
    const pPins = [...(p.anchoredIds || [])].sort().join(',');
    if (p.editedId === editedId && p.editedText.trim() === normEdit && pPins === sortedPins) {
      return p;
    }
  }
  return null;
}

function toggleAnchorPin(sentenceId) {
  const dossier = getActiveDossier();
  if (state.editedId === sentenceId) return; // Edited premise is already locked by definition

  if (state.anchoredIds.has(sentenceId)) {
    state.anchoredIds.delete(sentenceId);
  } else {
    state.anchoredIds.add(sentenceId);
  }

  state.apiError = null;

  // If no counterfactual edit has been made yet, simply lock the anchor ready for an edit
  if (!state.editedId) {
    renderAll();
    return;
  }

  // Check if the new anchor combination matches a pre-verified trace when no live key is set
  const matchedProbe = findMatchingPreverifiedProbe(
    dossier,
    state.editedId,
    state.editedText,
    state.anchoredIds
  );

  if (!hasLiveKey() && matchedProbe) {
    activateSpecimenProbe(matchedProbe);
    return;
  }

  state.activeProbeId = matchedProbe ? matchedProbe.id : null;
  state.hasUnsolvedChanges = true;
  renderAll();

  if (hasLiveKey()) {
    runLiveShearSolver();
  }
}

function openInlineSentenceEditor(sentenceId) {
  const dossier = getActiveDossier();
  const baseSentence = dossier.sentences.find((s) => s.id === sentenceId);
  if (!baseSentence) return;

  state.inlineEditingId = sentenceId;
  state.inlineDraftText =
    state.editedId === sentenceId && state.editedText ? state.editedText : baseSentence.text;
  renderGalley();
  requestArcSync();

  const textarea = dom.galleyList.querySelector('.inline-editor-textarea');
  if (textarea) {
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }
}

function commitInlineSentenceEdit(sentenceId, draftValue) {
  const dossier = getActiveDossier();
  const baseSentence = dossier.sentences.find((s) => s.id === sentenceId);
  if (!baseSentence) return;

  const trimmed = String(draftValue || '').replace(/\s+/g, ' ').trim();
  state.inlineEditingId = null;

  if (!trimmed || trimmed === baseSentence.text) {
    if (state.editedId === sentenceId) {
      resetToBaseline();
    } else {
      renderAll();
    }
    return;
  }

  // Edited sentence cannot also be in anchoredIds (it is locked as USER_COUNTERFACTUAL_EDIT)
  state.anchoredIds.delete(sentenceId);
  state.editedId = sentenceId;
  state.editedText = trimmed;
  state.apiError = null;

  const matchedProbe = findMatchingPreverifiedProbe(
    dossier,
    state.editedId,
    state.editedText,
    state.anchoredIds
  );

  if (!hasLiveKey() && matchedProbe) {
    activateSpecimenProbe(matchedProbe);
    return;
  }

  state.activeProbeId = null;
  state.hasUnsolvedChanges = true;
  renderAll();

  if (hasLiveKey()) {
    runLiveShearSolver();
  }
}

function commitSutureAsNewBaseline() {
  if (!state.shearResult || state.shearResult.resolutionMode !== 'RECONCILED') return;
  const dossier = getActiveDossier();

  dossier.sentences = state.shearResult.reconciledSentences.map((rec, idx) => ({
    id: `S${idx + 1}`,
    index: idx,
    text: rec.finalText,
  }));

  // Clear one-shot hardcoded probes since baseline text has evolved into a new world
  dossier.probes = [];
  dossier.summary = `Committed counterfactual world (${dossier.sentences.length} sentences). Mutate any sentence or pin anchors to stack another shearline.`;

  resetToBaseline();
}

/* ---------------- Live Provider Execution ---------------- */

function abortActiveRequest() {
  if (state.abortController) {
    state.abortController.abort();
    state.abortController = null;
  }
  state.isLoading = false;
}

function classifyErrorTitle(code) {
  switch (code) {
    case 'MISSING_KEY':
      return 'Live Solver API Key Required';
    case 'INVALID_KEY':
      return 'API Key Rejected by Provider';
    case 'RATE_LIMITED':
      return 'Provider Rate Limit Reached';
    case 'MALFORMED_OUTPUT':
      return 'Malformed Structured Output';
    case 'TIMEOUT':
      return 'Solver Request Timed Out';
    case 'MODEL_NOT_FOUND':
      return 'Selected Model Unavailable';
    default:
      return 'Solver Communication Error';
  }
}

async function runLiveShearSolver() {
  const dossier = getActiveDossier();
  if (!state.editedId || !state.editedText) return;

  state.lastActionRetryFn = () => runLiveShearSolver();

  if (!hasLiveKey()) {
    state.apiError = {
      code: 'MISSING_KEY',
      title: classifyErrorTitle('MISSING_KEY'),
      message:
        'Connect a Google Gemini or OpenRouter API key to solve custom sentence edits and novel ⚓ anchor combinations—or click one of the pre-verified Counterfactual Interventions above.',
    };
    renderAll();
    openSolverModal();
    return;
  }

  abortActiveRequest();
  const controller = new AbortController();
  state.abortController = controller;
  state.isLoading = true;
  state.apiError = null;
  dom.loadingHeadline.textContent = `Solving Quinean revision around [${state.editedId}]…`;
  dom.loadingSubtext.textContent =
    state.anchoredIds.size > 0
      ? `Enforcing immutable lock on ${Array.from(state.anchoredIds).join(', ')} via ${state.solverConfig.model}`
      : `Tracing forward causal & evidentiary warrants via ${state.solverConfig.model}`;
  renderAll();

  try {
    const baseEdited = dossier.sentences.find((s) => s.id === state.editedId);
    const { systemPrompt, userPrompt } = buildShearlinePrompt({
      title: dossier.title,
      sentences: dossier.sentences,
      editedId: state.editedId,
      editedText: state.editedText,
      originalEditedText: baseEdited ? baseEdited.text : '',
      anchoredIds: Array.from(state.anchoredIds),
      edges: dossier.edges,
    });

    const response = await callLiveProvider({
      provider: state.solverConfig.provider,
      apiKey: state.solverConfig.apiKey,
      model: state.solverConfig.model,
      systemPrompt,
      userPrompt,
      schemaType: 'shear',
      signal: controller.signal,
    });

    const validated = parseAndValidateShearResponse(response.rawText, {
      sentences: dossier.sentences,
      editedId: state.editedId,
      editedText: state.editedText,
      anchoredIds: Array.from(state.anchoredIds),
    });

    state.shearResult = validated;
    state.hasUnsolvedChanges = false;
    state.viewMode = 'diff';
    const shortModel = response.model.split('/').pop();
    state.executionSource = {
      type: 'live',
      label: `LIVE SOLVER · ${shortModel} · ${(response.latencyMs / 1000).toFixed(2)}s`,
    };
  } catch (err) {
    const code = err instanceof ShearlineApiError ? err.code : 'NETWORK_ERROR';
    state.apiError = {
      code,
      title: classifyErrorTitle(code),
      message: err?.message || 'Unexpected solver error.',
    };
  } finally {
    if (state.abortController === controller) {
      state.abortController = null;
      state.isLoading = false;
    }
    renderAll();
  }
}

async function importCustomDocument(title, rawBody) {
  const sentences = segmentDocument(rawBody, { maxSentences: 16 });
  if (sentences.length < 3) {
    dom.customDocErrorBox.textContent =
      'Please enter at least 3 distinct sentences so Shearline can map cross-sentence dependencies.';
    dom.customDocErrorBox.classList.remove('hidden');
    return;
  }

  dom.customDocErrorBox.classList.add('hidden');
  closeCustomDocModal();

  const customId = `custom-${Date.now()}`;
  const newDossier = {
    id: customId,
    code: `CUSTOM DOSSIER · ${sentences.length} NODES`,
    title: title.trim(),
    subtitle: 'User-mounted prose specimen',
    domainLabel: 'CUSTOM',
    summary: `Segmented into ${sentences.length} atomic sentences (S1..S${sentences.length}). Click ✎ Edit on any sentence and ⚓ Pin any conclusion.`,
    sentences,
    edges: [],
    probes: [],
  };

  // Replace previous custom dossier or append
  const existingCustomIdx = state.dossiers.findIndex((d) => d.id.startsWith('custom-'));
  if (existingCustomIdx >= 0) {
    state.dossiers.splice(existingCustomIdx, 1, newDossier);
  } else {
    state.dossiers.push(newDossier);
  }

  state.activeDossierId = customId;
  resetToBaseline();

  // If live key is connected, extract latent Web-of-Belief edges + 3 custom probes automatically!
  state.lastActionRetryFn = () => extractCustomDossierGraph(newDossier);
  if (hasLiveKey()) {
    await extractCustomDossierGraph(newDossier);
  } else {
    state.apiError = {
      code: 'MISSING_KEY',
      title: 'Custom Text Segmented — Connect Key to Extract Live Graph',
      message:
        'Your text is mounted as S1..Sn. Connect a Gemini or OpenRouter API key to extract hidden semantic links and run live counterfactual propagation.',
    };
    renderAll();
  }
}

async function extractCustomDossierGraph(dossier) {
  abortActiveRequest();
  const controller = new AbortController();
  state.abortController = controller;
  state.isLoading = true;
  state.apiError = null;
  dom.loadingHeadline.textContent = `Extracting Web of Belief across ${dossier.sentences.length} sentences…`;
  dom.loadingSubtext.textContent = `Identifying silent physical, temporal, and evidentiary warrants via ${state.solverConfig.model}`;
  renderAll();

  try {
    const { systemPrompt, userPrompt } = buildGraphExtractionPrompt(
      dossier.sentences,
      dossier.title
    );
    const response = await callLiveProvider({
      provider: state.solverConfig.provider,
      apiKey: state.solverConfig.apiKey,
      model: state.solverConfig.model,
      systemPrompt,
      userPrompt,
      schemaType: 'graph',
      signal: controller.signal,
    });

    const graph = parseAndValidateGraphResponse(response.rawText, dossier.sentences);
    dossier.code = `CUSTOM · ${graph.domainLabel}`;
    dossier.summary = graph.summary;
    dossier.edges = graph.edges;
    dossier.probes = graph.suggestedProbes.map((p, idx) => ({
      id: `${dossier.id}-probe-${idx + 1}`,
      badge: `0${idx + 1} · LIVE PROBE${p.recommendedAnchorId ? ' ⚓' : ''}`,
      label: p.label,
      shortHint: p.recommendedAnchorId
        ? `Mutates ${p.targetId} while anchoring ${p.recommendedAnchorId} immutable.`
        : `Mutates ${p.targetId} and propagates forward shearline.`,
      editedId: p.targetId,
      editedText: p.replacementText,
      anchoredIds: p.recommendedAnchorId ? [p.recommendedAnchorId] : [],
      rawPayload: null,
    }));

    const shortModel = response.model.split('/').pop();
    state.executionSource = {
      type: 'live',
      label: `LIVE GRAPH · ${shortModel} · ${dossier.edges.length} LINKS`,
    };
  } catch (err) {
    const code = err instanceof ShearlineApiError ? err.code : 'NETWORK_ERROR';
    state.apiError = {
      code,
      title: classifyErrorTitle(code),
      message: err?.message || 'Could not extract dependency graph.',
    };
  } finally {
    if (state.abortController === controller) {
      state.abortController = null;
      state.isLoading = false;
    }
    renderAll();
  }
}

/* ---------------- Rendering Pipeline ---------------- */

function renderAll() {
  updateKeyHeaderIndicator();
  renderMastheadState();
  renderSpecimenNav();
  renderDossierHeaderAndProbes();
  renderBannersAndToolbar();
  renderGalley();
  renderRightConsole();
  requestArcSync();
}

function renderMastheadState() {
  if (state.shearResult) {
    if (state.shearResult.resolutionMode === 'UNSATISFIABLE_PARADOX') {
      dom.globalStatePill.className = 'state-pill state-unsat';
      dom.globalStateText.textContent = `UNSAT PARADOX · MUS [${state.shearResult.unsatCoreIds.join(' × ')}]`;
      return;
    }
    const mut = state.shearResult.telemetry.mutilationPercent;
    dom.globalStatePill.className = 'state-pill state-reconciled';
    dom.globalStateText.textContent = `RECONCILED · ${mut}% MUTILATION`;
    return;
  }

  dom.globalStatePill.className = 'state-pill state-stable';
  dom.globalStateText.textContent = state.hasUnsolvedChanges
    ? 'INTERVENTION STAGED'
    : 'STABLE WEB';
}

function renderSpecimenNav() {
  dom.specimenNav.innerHTML = '';
  for (const d of state.dossiers) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `specimen-btn${d.id === state.activeDossierId ? ' active' : ''}`;

    const codeSpan = document.createElement('span');
    codeSpan.className = 'specimen-btn-code';
    codeSpan.textContent = d.code;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'specimen-btn-title';
    titleSpan.textContent = d.title;

    btn.append(codeSpan, titleSpan);
    btn.addEventListener('click', () => selectDossier(d.id));
    dom.specimenNav.appendChild(btn);
  }
}

function renderDossierHeaderAndProbes() {
  const dossier = getActiveDossier();
  dom.dossierCode.textContent = dossier.code;
  dom.dossierTitle.textContent = dossier.title;
  dom.dossierSummary.textContent = dossier.summary;

  const src = state.executionSource || {
    type: 'baseline',
    label: `BASELINE WEB · ${dossier.edges.length} LINKS`,
  };
  dom.executionSourceBadge.textContent = src.label;
  dom.executionSourceBadge.className = `source-badge source-${src.type}`;

  // Reset & Live Re-solve buttons
  const isModified = Boolean(state.editedId || state.anchoredIds.size > 0 || state.shearResult);
  dom.resetBaselineBtn.classList.toggle('hidden', !isModified);
  dom.reSolveLiveBtn.classList.toggle(
    'hidden',
    !(state.editedId && hasLiveKey() && src.type === 'specimen' && !state.isLoading)
  );

  // Render Probe Cards
  dom.probeButtonsContainer.innerHTML = '';
  if (!dossier.probes || dossier.probes.length === 0) {
    const note = document.createElement('div');
    note.style.gridColumn = '1 / -1';
    note.style.fontSize = '0.79rem';
    note.style.color = '#575c66';
    note.textContent =
      'Click "✎ Edit" on any sentence below to introduce a counterfactual fact, and toggle "⚓ Pin" on any downstream sentence you want held immutable.';
    dom.probeButtonsContainer.appendChild(note);
    return;
  }

  for (const probe of dossier.probes) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `probe-card-btn${state.activeProbeId === probe.id ? ' active' : ''}`;
    btn.setAttribute('data-probe-id', probe.id);

    const badge = document.createElement('span');
    badge.className = 'probe-card-badge';
    badge.textContent = probe.badge;

    const label = document.createElement('span');
    label.className = 'probe-card-label';
    label.textContent = probe.label;

    const hint = document.createElement('span');
    hint.className = 'probe-card-hint';
    hint.textContent = probe.shortHint;

    btn.append(badge, label, hint);
    btn.addEventListener('click', () => activateSpecimenProbe(probe));
    dom.probeButtonsContainer.appendChild(btn);
  }
}

function renderBannersAndToolbar() {
  // Pending banner
  const showPending = state.hasUnsolvedChanges && !state.isLoading;
  dom.pendingActionBanner.classList.toggle('hidden', !showPending);
  if (showPending) {
    const pinCount = state.anchoredIds.size;
    dom.pendingSummaryText.textContent =
      pinCount > 0
        ? `Edited [${state.editedId}] with ${pinCount} immutable anchor(${Array.from(
            state.anchoredIds
          ).join(', ')}). Ready to solve.`
        : `Edited [${state.editedId}]. Ready to propagate shearline.`;
  }

  // Loading banner
  dom.solverLoadingBanner.classList.toggle('hidden', !state.isLoading);

  // Error banner
  dom.apiErrorBanner.classList.toggle('hidden', !state.apiError);
  if (state.apiError) {
    dom.apiErrorCodeBadge.textContent = state.apiError.code;
    dom.apiErrorTitle.textContent = state.apiError.title;
    dom.apiErrorMessage.textContent = state.apiError.message;
    dom.retryErrorBtn.classList.toggle('hidden', !state.lastActionRetryFn);
  }

  // View tabs & Commit Suture button
  const tabs = dom.galleyToolbar.querySelectorAll('.view-tab');
  tabs.forEach((tab) => {
    const mode = tab.getAttribute('data-view-mode');
    const active = mode === state.viewMode;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  const canCommit =
    Boolean(state.shearResult) &&
    state.shearResult.resolutionMode === 'RECONCILED' &&
    !state.hasUnsolvedChanges;
  dom.commitSutureBtn.classList.toggle('hidden', !canCommit);
}

function formatStatusLabel(status, isAnchored) {
  if (status === 'EDITED') return 'Δ EDITED PREMISE';
  if (isAnchored && status === 'CONTRADICTED') return '⚓ ANCHOR CLASH';
  if (isAnchored) return '⚓ ANCHORED TRUTH';
  switch (status) {
    case 'ABDUCTIVE_BRIDGE':
      return 'ABDUCTIVE BRIDGE';
    case 'WARRANT_BROKEN':
      return 'WARRANT BROKEN';
    case 'PRAGMATIC_CLASH':
      return 'PRAGMATIC CLASH';
    case 'CONTRADICTED':
      return 'CONTRADICTED';
    default:
      return 'INTACT';
  }
}

function renderDiffFragment(diffOps) {
  const frag = document.createDocumentFragment();
  diffOps.forEach((op, idx) => {
    if (idx > 0) frag.appendChild(document.createTextNode(' '));
    if (op.type === 'equal') {
      frag.appendChild(document.createTextNode(op.value));
    } else if (op.type === 'del') {
      const del = document.createElement('del');
      del.className = 'diff-del';
      del.textContent = op.value;
      frag.appendChild(del);
    } else if (op.type === 'ins') {
      const ins = document.createElement('ins');
      ins.className = 'diff-ins';
      ins.textContent = op.value;
      frag.appendChild(ins);
    }
  });
  return frag;
}

function renderGalley() {
  const dossier = getActiveDossier();
  dom.galleyList.innerHTML = '';

  const recMap = new Map(
    state.shearResult
      ? state.shearResult.reconciledSentences.map((r) => [r.id, r])
      : []
  );

  for (const s of dossier.sentences) {
    const rec = recMap.get(s.id);
    const isEdited = state.editedId === s.id;
    const isAnchored = state.anchoredIds.has(s.id);
    const status = isEdited ? 'EDITED' : rec ? rec.status : 'INTACT';

    const card = document.createElement('article');
    card.className = [
      'sentence-card',
      `status-${status}`,
      isAnchored ? 'is-anchored' : '',
      state.hoveredSentenceId === s.id ? 'is-highlighted' : '',
    ]
      .filter(Boolean)
      .join(' ');
    card.setAttribute('data-sentence-id', s.id);
    card.setAttribute('role', 'listitem');

    card.addEventListener('mouseenter', () => {
      if (state.hoveredSentenceId !== s.id) {
        state.hoveredSentenceId = s.id;
        requestArcSync();
      }
    });
    card.addEventListener('mouseleave', () => {
      if (state.hoveredSentenceId === s.id) {
        state.hoveredSentenceId = null;
        requestArcSync();
      }
    });

    // Top bar: [S#] + ⚓ Anchor Pin + Status Chip + ✎ Edit
    const topBar = document.createElement('div');
    topBar.className = 'sentence-top-bar';

    const leftControls = document.createElement('div');
    leftControls.className = 'sentence-left-controls';

    const idBadge = document.createElement('span');
    idBadge.className = 'sentence-id-badge';
    idBadge.textContent = s.id;
    leftControls.appendChild(idBadge);

    if (!isEdited) {
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'anchor-pin-btn';
      pinBtn.setAttribute('aria-pressed', String(isAnchored));
      pinBtn.setAttribute('data-anchor-btn', s.id);
      pinBtn.title = isAnchored
        ? 'Anchored as immutable truth — click to unpin'
        : 'Pin sentence as immutable truth (forces upstream abduction)';
      pinBtn.textContent = isAnchored ? '⚓ Pinned Truth' : '⚓ Pin';
      pinBtn.addEventListener('click', () => toggleAnchorPin(s.id));
      leftControls.appendChild(pinBtn);
    }

    const rightControls = document.createElement('div');
    rightControls.className = 'sentence-right-controls';

    const chip = document.createElement('span');
    const chipKey = isEdited
      ? 'EDITED'
      : isAnchored && status === 'INTACT'
      ? 'ANCHORED'
      : status;
    chip.className = `epistemic-chip chip-${chipKey}`;
    chip.textContent = formatStatusLabel(status, isAnchored);
    rightControls.appendChild(chip);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'edit-sentence-btn';
    editBtn.setAttribute('data-edit-btn', s.id);
    editBtn.textContent = '✎ Edit';
    editBtn.addEventListener('click', () => openInlineSentenceEditor(s.id));
    rightControls.appendChild(editBtn);

    topBar.append(leftControls, rightControls);
    card.appendChild(topBar);

    // Inline Editor vs Prose View
    if (state.inlineEditingId === s.id) {
      const editorBox = document.createElement('div');
      editorBox.className = 'inline-editor-box';

      const textarea = document.createElement('textarea');
      textarea.className = 'inline-editor-textarea';
      textarea.rows = 3;
      textarea.value = state.inlineDraftText;
      textarea.setAttribute('aria-label', `Edit sentence ${s.id}`);

      const actions = document.createElement('div');
      actions.className = 'inline-editor-actions';

      const hint = document.createElement('span');
      hint.className = 'inline-editor-hint';
      hint.textContent = 'Alter any premise, timestamp, quantity, or claim.';

      const btns = document.createElement('div');
      btns.className = 'inline-editor-btns';

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn btn-subtle btn-sm';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => {
        state.inlineEditingId = null;
        renderGalley();
        requestArcSync();
      });

      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'btn btn-primary btn-sm';
      applyBtn.textContent = hasLiveKey() ? 'Apply & Solve' : 'Stage Edit';
      applyBtn.addEventListener('click', () => commitInlineSentenceEdit(s.id, textarea.value));

      textarea.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cancelBtn.click();
        } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          applyBtn.click();
        }
      });

      btns.append(cancelBtn, applyBtn);
      actions.append(hint, btns);
      editorBox.append(textarea, actions);
      card.appendChild(editorBox);
    } else {
      const p = document.createElement('p');
      p.className = 'sentence-prose';

      if (state.viewMode === 'original') {
        p.textContent = s.text;
      } else if (state.viewMode === 'clean') {
        p.textContent = isEdited ? state.editedText : rec ? rec.finalText : s.text;
      } else {
        // Surgical Diff Mode
        if (rec && rec.diff && (rec.diff.deletedWords > 0 || rec.diff.insertedWords > 0)) {
          p.appendChild(renderDiffFragment(rec.diff.ops));
        } else if (isEdited && state.editedText !== s.text) {
          p.textContent = state.editedText;
        } else {
          p.textContent = s.text;
        }
      }
      p.addEventListener('dblclick', () => openInlineSentenceEditor(s.id));
      card.appendChild(p);

      // Show crisp inline forensic diagnosis on fractured / abductive nodes
      if (rec && rec.diagnosis && rec.status !== 'INTACT' && !isEdited) {
        const diag = document.createElement('div');
        diag.className = 'sentence-inline-diagnosis';
        const via =
          rec.causedBy && rec.causedBy.length > 0 ? ` [${rec.causedBy.join(' + ')} → ${s.id}]` : '';
        const strong = document.createElement('strong');
        strong.textContent = `${rec.status.replace(/_/g, ' ')}${via}: `;
        diag.appendChild(strong);
        diag.appendChild(document.createTextNode(rec.diagnosis));
        card.appendChild(diag);
      }
    }

    dom.galleyList.appendChild(card);
  }
}

function renderRightConsole() {
  const dossier = getActiveDossier();
  const totalNodes = dossier.sentences.length;

  if (!state.shearResult) {
    dom.metricMutilation.textContent = '0.0%';
    dom.metricMutilationSub.textContent = '0 words altered';
    dom.metricFractures.textContent = `0 / ${totalNodes}`;
    dom.metricFracturesSub.textContent = 'All warrants intact';
    dom.metricAnchors.textContent = String(state.anchoredIds.size);
    dom.metricAnchorsSub.textContent =
      state.anchoredIds.size > 0
        ? `Locked: ${Array.from(state.anchoredIds).join(', ')}`
        : 'Click ⚓ to pin truth';

    dom.paradoxPlate.classList.add('hidden');
    dom.guardWarningBox.classList.add('hidden');
    dom.verdictEyebrow.textContent = 'EPISTEMIC WEB READY';
    dom.verdictSummaryText.textContent =
      'Hover any sentence to inspect hidden dependencies, click one of the 3 Counterfactual Interventions at the top of the galley, or edit any sentence directly.';

    dom.ledgerTitle.textContent = 'LATENT DEPENDENCY GRAPH';
    dom.ledgerCountBadge.textContent = String(dossier.edges.length);
    dom.ledgerList.innerHTML = '';

    for (const edge of dossier.edges) {
      const item = document.createElement('div');
      item.className = 'ledger-item';
      item.innerHTML = `
        <div class="ledger-item-top">
          <span class="ledger-route">${edge.from} → ${edge.to}</span>
          <span class="ledger-type-tag">${edge.type.replace(/_/g, ' ')}</span>
        </div>
        <p class="ledger-desc"></p>
      `;
      item.querySelector('.ledger-desc').textContent = edge.warrant;
      item.addEventListener('mouseenter', () => {
        state.hoveredSentenceId = edge.from;
        renderGalley();
        requestArcSync();
      });
      item.addEventListener('mouseleave', () => {
        state.hoveredSentenceId = null;
        renderGalley();
        requestArcSync();
      });
      item.addEventListener('click', () => scrollToSentence(edge.to));
      dom.ledgerList.appendChild(item);
    }
    return;
  }

  // Active Shear Result Telemetry
  const tel = state.shearResult.telemetry;
  dom.metricMutilation.textContent = `${tel.mutilationPercent}%`;
  dom.metricMutilationSub.textContent = `${tel.mutatedWordCount} of ${tel.mutableWordTotal} words altered`;

  dom.metricFractures.textContent = `${tel.fracturesCount} / ${totalNodes - 1}`;
  dom.metricFracturesSub.textContent =
    tel.abductiveCount > 0
      ? `${tel.abductiveCount} abductive inversion(s)`
      : `${tel.intactVerbatimCount} untouched verbatim`;

  dom.metricAnchors.textContent = String(tel.anchorsCount);
  dom.metricAnchorsSub.textContent =
    tel.anchorsCount > 0
      ? tel.anchorsVerified
        ? '100% verified verbatim'
        : 'Anchor conflict'
      : 'None pinned';

  // UNSAT Paradox Plate
  const isUnsat = state.shearResult.resolutionMode === 'UNSATISFIABLE_PARADOX';
  dom.paradoxPlate.classList.toggle('hidden', !isUnsat);
  if (isUnsat) {
    dom.paradoxCoreList.textContent = state.shearResult.unsatCoreIds.join(' × ');
    dom.paradoxProofText.textContent = state.shearResult.paradoxProof;
    const unpinTarget = state.shearResult.minimalUnpinId;
    if (unpinTarget) {
      dom.unpinMinimalBtn.textContent = `Release Anchor [${unpinTarget}] & Reconcile`;
      dom.unpinMinimalBtn.classList.remove('hidden');
      dom.unpinMinimalBtn.onclick = () => {
        toggleAnchorPin(unpinTarget);
      };
    } else {
      dom.unpinMinimalBtn.classList.add('hidden');
    }
  }

  // Seismic Verdict
  dom.verdictEyebrow.textContent = isUnsat
    ? 'PARADOX DIAGNOSIS'
    : tel.abductiveCount > 0
    ? 'QUINEAN ABDUCTIVE RECONCILIATION'
    : 'FORWARD SHEARLINE RECONCILIATION';
  dom.verdictSummaryText.textContent = state.shearResult.seismicSummary;

  if (state.shearResult.guardWarnings.length > 0) {
    dom.guardWarningBox.textContent = state.shearResult.guardWarnings.join(' ');
    dom.guardWarningBox.classList.remove('hidden');
  } else {
    dom.guardWarningBox.classList.add('hidden');
  }

  // Forensic Node Ledger
  const nonIntact = state.shearResult.reconciledSentences.filter(
    (r) => r.status !== 'INTACT' && r.status !== 'EDITED'
  );
  dom.ledgerTitle.textContent = 'SHEARED & ABDUCTIVE NODES';
  dom.ledgerCountBadge.textContent = String(nonIntact.length);
  dom.ledgerList.innerHTML = '';

  if (nonIntact.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'ledger-item';
    empty.innerHTML =
      '<p class="ledger-desc">All downstream sentences remained epistemically intact under this edit.</p>';
    dom.ledgerList.appendChild(empty);
    return;
  }

  for (const node of nonIntact) {
    const item = document.createElement('div');
    item.className = 'ledger-item';
    const srcText = node.causedBy.length ? `${node.causedBy.join(' + ')} → ${node.id}` : node.id;
    item.innerHTML = `
      <div class="ledger-item-top">
        <span class="ledger-route">${srcText}</span>
        <span class="ledger-type-tag">${node.status.replace(/_/g, ' ')}</span>
      </div>
      <p class="ledger-desc"></p>
    `;
    item.querySelector('.ledger-desc').textContent = node.diagnosis;
    item.addEventListener('click', () => scrollToSentence(node.id));
    item.addEventListener('mouseenter', () => {
      state.hoveredSentenceId = node.id;
      renderGalley();
      requestArcSync();
    });
    item.addEventListener('mouseleave', () => {
      state.hoveredSentenceId = null;
      renderGalley();
      requestArcSync();
    });
    dom.ledgerList.appendChild(item);
  }
}

function scrollToSentence(sentenceId) {
  const card = dom.galleyList.querySelector(`[data-sentence-id="${sentenceId}"]`);
  if (!card) return;
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  state.hoveredSentenceId = sentenceId;
  renderGalley();
  requestArcSync();
}

let arcRaf = 0;
function requestArcSync() {
  cancelAnimationFrame(arcRaf);
  arcRaf = requestAnimationFrame(() => {
    const dossier = getActiveDossier();
    renderEpistemicArcs({
      svgEl: dom.epistemicArcSvg,
      listEl: dom.galleyList,
      baseEdges: dossier.edges,
      activeFaultEdges: state.shearResult ? state.shearResult.activeFaultEdges : [],
      hoveredSentenceId: state.hoveredSentenceId,
      resolutionMode: state.shearResult ? state.shearResult.resolutionMode : null,
    });
  });
}

/* ---------------- Modal Controls ---------------- */

function openSolverModal() {
  dom.providerSelect.value = state.solverConfig.provider;
  syncModelDropdown(state.solverConfig.provider, state.solverConfig.model);
  dom.apiKeyInput.value = state.solverConfig.apiKey;
  dom.rememberSessionCheckbox.checked = state.solverConfig.rememberSession;
  dom.solverModalBackdrop.classList.remove('hidden');
  setTimeout(() => dom.apiKeyInput.focus(), 20);
}

function closeSolverModal() {
  dom.solverModalBackdrop.classList.add('hidden');
}

function openCustomDocModal() {
  dom.customDocErrorBox.classList.add('hidden');
  updateCustomSegmentPreview();
  dom.customDocModalBackdrop.classList.remove('hidden');
  setTimeout(() => dom.customDocTitleInput.focus(), 20);
}

function closeCustomDocModal() {
  dom.customDocModalBackdrop.classList.add('hidden');
}

function updateCustomSegmentPreview() {
  const segs = segmentDocument(dom.customDocBodyInput.value, { maxSentences: 16 });
  dom.customDocSegmentPreview.textContent = `${segs.length} atomic sentence${
    segs.length === 1 ? '' : 's'
  } detected (max 16)`;
}

/* ---------------- Event Wiring & Initialization ---------------- */

function initEventListeners() {
  // Solver Modal
  dom.openSolverModalBtn.addEventListener('click', openSolverModal);
  dom.closeSolverModalBtn.addEventListener('click', closeSolverModal);
  dom.cancelSolverModalBtn.addEventListener('click', closeSolverModal);
  dom.solverModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.solverModalBackdrop) closeSolverModal();
  });

  dom.providerSelect.addEventListener('change', () => {
    syncModelDropdown(dom.providerSelect.value, '');
  });

  dom.clearKeyBtn.addEventListener('click', () => {
    state.solverConfig.apiKey = '';
    dom.apiKeyInput.value = '';
    try {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    updateKeyHeaderIndicator();
    renderDossierHeaderAndProbes();
  });

  dom.solverConfigForm.addEventListener('submit', (e) => {
    e.preventDefault();
    state.solverConfig.provider = dom.providerSelect.value === 'openrouter' ? 'openrouter' : 'gemini';
    state.solverConfig.model = dom.modelSelect.value;
    state.solverConfig.apiKey = dom.apiKeyInput.value.trim();
    state.solverConfig.rememberSession = dom.rememberSessionCheckbox.checked;

    try {
      if (state.solverConfig.rememberSession && state.solverConfig.apiKey) {
        window.sessionStorage.setItem(
          SESSION_STORAGE_KEY,
          JSON.stringify({
            provider: state.solverConfig.provider,
            model: state.solverConfig.model,
            apiKey: state.solverConfig.apiKey,
          })
        );
      } else {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }

    closeSolverModal();
    if (state.apiError?.code === 'MISSING_KEY') {
      state.apiError = null;
    }
    renderAll();

    // Automatically execute pending custom solve if user just supplied their key!
    if (hasLiveKey() && state.hasUnsolvedChanges && state.editedId) {
      runLiveShearSolver();
    }
  });

  // Custom Document Modal
  dom.openCustomDocBtn.addEventListener('click', openCustomDocModal);
  dom.closeCustomDocModalBtn.addEventListener('click', closeCustomDocModal);
  dom.cancelCustomDocBtn.addEventListener('click', closeCustomDocModal);
  dom.customDocModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.customDocModalBackdrop) closeCustomDocModal();
  });
  dom.customDocBodyInput.addEventListener('input', updateCustomSegmentPreview);
  dom.loadSampleCustomBtn.addEventListener('click', () => {
    dom.customDocTitleInput.value = SAMPLE_CUSTOM_MEMO.title;
    dom.customDocBodyInput.value = SAMPLE_CUSTOM_MEMO.body;
    updateCustomSegmentPreview();
  });
  dom.customDocForm.addEventListener('submit', (e) => {
    e.preventDefault();
    importCustomDocument(dom.customDocTitleInput.value, dom.customDocBodyInput.value);
  });

  // Galley Controls
  dom.resetBaselineBtn.addEventListener('click', resetToBaseline);
  dom.reSolveLiveBtn.addEventListener('click', () => runLiveShearSolver());
  dom.runLiveShearBtn.addEventListener('click', () => runLiveShearSolver());
  dom.discardPendingBtn.addEventListener('click', resetToBaseline);
  dom.abortSolverBtn.addEventListener('click', () => {
    abortActiveRequest();
    renderAll();
  });
  dom.commitSutureBtn.addEventListener('click', commitSutureAsNewBaseline);

  // Error Banner Controls
  dom.retryErrorBtn.addEventListener('click', () => {
    if (state.lastActionRetryFn) state.lastActionRetryFn();
  });
  dom.errorConfigureKeyBtn.addEventListener('click', openSolverModal);
  dom.dismissErrorBtn.addEventListener('click', () => {
    state.apiError = null;
    renderBannersAndToolbar();
  });

  // View Mode Switcher
  dom.galleyToolbar.querySelectorAll('.view-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.getAttribute('data-view-mode') || 'diff';
      renderBannersAndToolbar();
      renderGalley();
      requestArcSync();
    });
  });

  // Escape closes open modals
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!dom.solverModalBackdrop.classList.contains('hidden')) closeSolverModal();
      if (!dom.customDocModalBackdrop.classList.contains('hidden')) closeCustomDocModal();
    }
  });

  // Keep SVG arcs aligned on resize / layout reflow
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => requestArcSync());
    ro.observe(dom.galleyList);
  }
  window.addEventListener('resize', requestArcSync);
}

// Boot Application
loadSessionSolverConfig();
syncModelDropdown(state.solverConfig.provider, state.solverConfig.model);
initEventListeners();
resetToBaseline();
