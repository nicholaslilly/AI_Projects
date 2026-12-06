// src/providers.js
// Dual-provider browser runtime for Google Gemini API (v1beta) and OpenRouter API (v1).
// Features live key validation, dynamic free-tier model discovery, automatic model cascade,
// thinking-part filtering, vision-to-geometry fallback, rate-limit reset parsing, and caching.

import { extractJsonObject, toStrictJsonSchema } from './schema.js';

export class CompilerApiError extends Error {
  constructor({ kind, message, status = 0, retryAfterSec = 0, provider = '', model = '', raw = null }) {
    super(message);
    this.name = 'CompilerApiError';
    this.kind = kind; // 'no_key' | 'invalid_key' | 'rate_limited' | 'quota_exhausted' | 'model_unavailable' | 'safety_block' | 'malformed_output' | 'network_error'
    this.status = status;
    this.retryAfterSec = retryAfterSec;
    this.provider = provider;
    this.model = model;
    this.raw = raw;
  }
}

// Curated priority rankings verified against Dec 2026 provider catalogs, merged dynamically with live API discovery
const GEMINI_PRIORITY = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemma-4-31b-it',
  'gemma-4-26b-a4b-it',
  'gemini-2.5-flash-lite'
];

const OPENROUTER_FREE_PRIORITY = [
  'nvidia/nemotron-3.5-super-vl:free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'particle-ai/particle-1:free',
  'baidu/ernie-5.5-flash-preview:free',
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'liquid/lfm-3-1.7b:free',
  'recursive/flint-v1.1:free',
  'openrouter/free'
];

const SESSION_STORAGE_KEY = 'codex_vivus_session_auth_v1';

export class ModelRuntime {
  constructor() {
    this.provider = null; // 'gemini' | 'openrouter'
    this.apiKey = '';
    this.rememberInSession = false;
    this.models = []; // [{ id, label, supportsVision, supportsStructured, supportsReasoningEffort }]
    this.preferredModelId = ''; // '' = automatic cascade
    this.quotaInfo = null; // { used, limit, remaining } when available
    this.telemetry = {
      callsTotal: 0,
      cacheHits: 0,
      lastLatencyMs: null,
      lastModelUsed: null,
      failovers: 0
    };
    this.cache = new Map();
    this._restoreSessionIfPresent();
  }

  _restoreSessionIfPresent() {
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.apiKey && parsed.provider) {
        this.provider = parsed.provider;
        this.apiKey = parsed.apiKey;
        this.rememberInSession = true;
        this.models = Array.isArray(parsed.models) && parsed.models.length
          ? parsed.models
          : this._defaultModelCatalog(parsed.provider);
        this.preferredModelId = parsed.preferredModelId || '';
      }
    } catch (_) {
      // Ignore storage access errors in restricted iframes
    }
  }

  _persistOrClearSession() {
    try {
      if (this.rememberInSession && this.apiKey && this.provider) {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
          provider: this.provider,
          apiKey: this.apiKey,
          models: this.models,
          preferredModelId: this.preferredModelId
        }));
      } else {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch (_) {}
  }

  isArmed() {
    return Boolean(this.provider && this.apiKey);
  }

  disconnect() {
    this.provider = null;
    this.apiKey = '';
    this.models = [];
    this.preferredModelId = '';
    this.quotaInfo = null;
    try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch (_) {}
  }

  static detectProviderFromKey(rawKey = '') {
    const k = rawKey.trim();
    if (k.startsWith('AIza')) return 'gemini';
    if (k.startsWith('sk-or-')) return 'openrouter';
    return null;
  }

  _defaultModelCatalog(provider) {
    if (provider === 'gemini') {
      return GEMINI_PRIORITY.map(id => ({
        id,
        label: id,
        supportsVision: true,
        supportsStructured: !id.startsWith('gemma-'),
        supportsThinkingLevel: id.startsWith('gemini-3') || id.startsWith('gemini-4')
      }));
    }
    return OPENROUTER_FREE_PRIORITY.map(id => ({
      id,
      label: id,
      supportsVision: id.includes('vl') || id.includes('gemma-4') || id.includes('particle-1'),
      supportsStructured: id.includes('nemotron-3.5-super-vl') || id.includes('ernie-5.5') || id.includes('particle-1') || id.includes('lfm-3'),
      supportsReasoningEffort: id.includes('ernie-5.5') || id.includes('particle-1') || id.includes('nemotron-3-ultra')
    }));
  }

  // Validate key against the real provider endpoint and dynamically discover accessible free models
  async connectAndVerify({ provider, apiKey, rememberInSession = false }) {
    const cleanKey = (apiKey || '').trim();
    if (!cleanKey) {
      throw new CompilerApiError({
        kind: 'no_key',
        message: 'Paste a Gemini or OpenRouter API key to arm the biomechanical compiler.'
      });
    }
    const chosenProvider = provider || ModelRuntime.detectProviderFromKey(cleanKey) || 'gemini';

    if (chosenProvider === 'gemini') {
      const discovered = await this._verifyGeminiKey(cleanKey);
      this.provider = 'gemini';
      this.apiKey = cleanKey;
      this.rememberInSession = rememberInSession;
      this.models = discovered;
      this.preferredModelId = '';
      this.quotaInfo = null;
      this._persistOrClearSession();
      return { provider: 'gemini', models: discovered, quotaInfo: null };
    } else {
      const { models, quotaInfo } = await this._verifyOpenRouterKey(cleanKey);
      this.provider = 'openrouter';
      this.apiKey = cleanKey;
      this.rememberInSession = rememberInSession;
      this.models = models;
      this.preferredModelId = '';
      this.quotaInfo = quotaInfo;
      this._persistOrClearSession();
      return { provider: 'openrouter', models, quotaInfo };
    }
  }

  async _verifyGeminiKey(key) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(key)}`;
    let res;
    try {
      res = await fetchWithTimeout(url, { method: 'GET' }, 15000);
    } catch (err) {
      throw new CompilerApiError({
        kind: 'network_error',
        provider: 'gemini',
        message: `Could not reach Google Gemini API (${err.message || 'network failure'}). Check your connection or browser blocker.`
      });
    }

    const body = await safeJson(res);
    if (!res.ok) {
      throw mapGeminiHttpError(res.status, body, res.headers, '');
    }

    const rawModels = Array.isArray(body?.models) ? body.models : [];
    const usable = [];
    for (const m of rawModels) {
      const id = String(m.name || '').replace(/^models\//, '');
      const methods = m.supportedGenerationMethods || [];
      if (!methods.includes('generateContent')) continue;
      // Exclude paid-only Pro/Carbon/Neon/Image/TTS/Omni models from default free cascade
      if (
        id.includes('image') || id.includes('tts') || id.includes('omni') ||
        id.includes('genie') || id.includes('carbon') || id.includes('neon') ||
        id.includes('argon') || id.includes('-pro') || id.includes('embedding') ||
        id.includes('live') || id.includes('transcribe')
      ) {
        continue;
      }
      if (id.startsWith('gemini-') || id.startsWith('gemma-4')) {
        usable.push({
          id,
          label: m.displayName ? `${m.displayName} (${id})` : id,
          supportsVision: true,
          supportsStructured: !id.startsWith('gemma-'),
          supportsThinkingLevel: id.startsWith('gemini-3') || id.startsWith('gemini-4')
        });
      }
    }

    usable.sort((a, b) => {
      const ia = GEMINI_PRIORITY.indexOf(a.id);
      const ib = GEMINI_PRIORITY.indexOf(b.id);
      const ra = ia === -1 ? 999 : ia;
      const rb = ib === -1 ? 999 : ib;
      return ra - rb || a.id.localeCompare(b.id);
    });

    return usable.length > 0 ? usable : this._defaultModelCatalog('gemini');
  }

  async _verifyOpenRouterKey(key) {
    let keyRes;
    try {
      keyRes = await fetchWithTimeout('https://openrouter.ai/api/v1/key', {
        method: 'GET',
        headers: { Authorization: `Bearer ${key}` }
      }, 15000);
    } catch (err) {
      throw new CompilerApiError({
        kind: 'network_error',
        provider: 'openrouter',
        message: `Could not reach OpenRouter API (${err.message || 'network failure'}).`
      });
    }

    const keyBody = await safeJson(keyRes);
    if (!keyRes.ok) {
      throw mapOpenRouterHttpError(keyRes.status, keyBody, keyRes.headers, '');
    }

    const freeDaily = keyBody?.data?.free_model_daily_requests || null;
    const quotaInfo = freeDaily && typeof freeDaily.limit === 'number'
      ? { used: freeDaily.used ?? 0, limit: freeDaily.limit, remaining: freeDaily.remaining ?? (freeDaily.limit - (freeDaily.used ?? 0)) }
      : null;

    // Fetch live free-model catalog so model rotation never leaves hardcoded dead IDs
    let discovered = [];
    try {
      const modRes = await fetchWithTimeout('https://openrouter.ai/api/v1/models?max_price=0', { method: 'GET' }, 12000);
      if (modRes.ok) {
        const modBody = await safeJson(modRes);
        const list = Array.isArray(modBody?.data) ? modBody.data : [];
        discovered = list
          .filter(m => isViableOpenRouterFreeChatModel(m))
          .map(m => {
            const inputs = m.architecture?.input_modalities || [];
            const params = m.supported_parameters || [];
            const supportedEfforts = m.reasoning?.supported_efforts || [];
            return {
              id: m.id,
              label: m.name || m.id,
              supportsVision: inputs.includes('image'),
              supportsStructured: params.includes('structured_outputs'),
              supportsResponseFormat: params.includes('response_format'),
              supportsReasoningEffort: params.includes('reasoning_effort'),
              lowEffortValue: supportedEfforts.includes('low')
                ? 'low'
                : (supportedEfforts.includes('minimal') ? 'minimal' : (supportedEfforts.includes('medium') ? 'medium' : null))
            };
          });
      }
    } catch (_) {
      // Fallback to curated Dec 2026 priority list if catalog fetch fails
    }

    // Ensure openrouter/free router is always available at the tail of the cascade
    if (!discovered.some(m => m.id === 'openrouter/free')) {
      discovered.push({
        id: 'openrouter/free',
        label: 'OpenRouter Free Router (openrouter/free)',
        supportsVision: false,
        supportsStructured: false,
        supportsResponseFormat: false,
        supportsReasoningEffort: false
      });
    }

    discovered.sort((a, b) => {
      const ia = OPENROUTER_FREE_PRIORITY.indexOf(a.id);
      const ib = OPENROUTER_FREE_PRIORITY.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      // Prefer vision-capable free models first
      if (a.supportsVision !== b.supportsVision) return a.supportsVision ? -1 : 1;
      return a.id.localeCompare(b.id);
    });

    return {
      models: discovered.length > 0 ? discovered : this._defaultModelCatalog('openrouter'),
      quotaInfo
    };
  }

  _orderedCandidates() {
    const base = this.models.length ? this.models : this._defaultModelCatalog(this.provider || 'gemini');
    if (!this.preferredModelId) return base.slice(0, 5);
    const chosen = base.find(m => m.id === this.preferredModelId);
    const rest = base.filter(m => m.id !== this.preferredModelId);
    return chosen ? [chosen, ...rest.slice(0, 3)] : base.slice(0, 5);
  }

  // Execute a structured JSON task with automatic failover across models and schema modes
  async runStructuredTask({ taskName, prompt, schema, blueprintDataUrl = null, cacheKey = null, onStatus = null }) {
    if (!this.isArmed()) {
      throw new CompilerApiError({
        kind: 'no_key',
        message: 'Compiler requires a Gemini or OpenRouter API key.'
      });
    }

    if (cacheKey && this.cache.has(cacheKey)) {
      this.telemetry.cacheHits++;
      return { data: structuredClone(this.cache.get(cacheKey)), modelUsed: 'specimen-cache', latencyMs: 0, cached: true };
    }

    const candidates = this._orderedCandidates();
    const t0 = performance.now();
    let lastErr = null;

    for (let idx = 0; idx < candidates.length; idx++) {
      const candidate = candidates[idx];
      if (idx > 0) this.telemetry.failovers++;
      if (onStatus) {
        onStatus({
          phase: idx === 0 ? 'compiling' : 'failover',
          model: candidate.id,
          attempt: idx + 1,
          total: candidates.length
        });
      }

      try {
        const rawText = this.provider === 'gemini'
          ? await this._callGeminiModel({ candidate, prompt, schema, blueprintDataUrl })
          : await this._callOpenRouterModel({ candidate, prompt, schema, blueprintDataUrl, taskName });

        const parsed = extractJsonObject(rawText);
        const latencyMs = Math.round(performance.now() - t0);
        this.telemetry.callsTotal++;
        this.telemetry.lastLatencyMs = latencyMs;
        this.telemetry.lastModelUsed = candidate.id;
        if (this.quotaInfo && typeof this.quotaInfo.remaining === 'number') {
          this.quotaInfo.used++;
          this.quotaInfo.remaining = Math.max(0, this.quotaInfo.remaining - 1);
        }
        if (cacheKey) this.cache.set(cacheKey, structuredClone(parsed));
        return { data: parsed, modelUsed: candidate.id, latencyMs, cached: false };
      } catch (err) {
        const apiErr = err instanceof CompilerApiError ? err : new CompilerApiError({
          kind: 'malformed_output',
          provider: this.provider,
          model: candidate.id,
          message: err.message || 'Unparseable structured output from model.'
        });
        lastErr = apiErr;

        // Fatal key or account-wide quota/credit errors should surface immediately without burning extra calls!
        if (apiErr.kind === 'invalid_key' || apiErr.kind === 'quota_exhausted' || apiErr.kind === 'safety_block') {
          throw apiErr;
        }
        if (apiErr.kind === 'rate_limited' && apiErr.raw?.metadata?.limit_source === 'openrouter_free_tier_per_minute') {
          // Account-wide OpenRouter per-minute limiter applies to all :free models equally — don't burn daily cap retrying!
          throw apiErr;
        }
        // Otherwise (upstream provider 429, model 404/503, or malformed JSON on one model), cascade to next candidate!
      }
    }

    throw lastErr || new CompilerApiError({
      kind: 'model_unavailable',
      provider: this.provider,
      message: 'All candidate free-tier models failed to respond.'
    });
  }

  async _callGeminiModel({ candidate, prompt, schema, blueprintDataUrl }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate.id)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const parts = [];
    if (blueprintDataUrl && candidate.supportsVision) {
      const commaIdx = blueprintDataUrl.indexOf(',');
      const b64 = commaIdx !== -1 ? blueprintDataUrl.slice(commaIdx + 1) : blueprintDataUrl;
      parts.push({ inlineData: { mimeType: 'image/png', data: b64 } });
    }
    parts.push({ text: prompt });

    const makeBody = (useStrictConfig) => {
      const generationConfig = { temperature: 0.35 };
      if (useStrictConfig && candidate.supportsStructured) {
        generationConfig.responseMimeType = 'application/json';
        generationConfig.responseJsonSchema = schema;
      } else if (!candidate.id.startsWith('gemma-')) {
        generationConfig.responseMimeType = 'application/json';
      }
      if (useStrictConfig && candidate.supportsThinkingLevel) {
        generationConfig.thinkingConfig = { thinkingLevel: 'LOW' };
      }
      return { contents: [{ role: 'user', parts }], generationConfig };
    };

    let res;
    try {
      res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(makeBody(true))
      }, 34000);
    } catch (err) {
      throw new CompilerApiError({
        kind: 'network_error',
        provider: 'gemini',
        model: candidate.id,
        message: `Network error calling ${candidate.id}: ${err.message || 'request failed'}`
      });
    }

    let body = await safeJson(res);
    // If HTTP 400 due to unsupported thinkingConfig or responseJsonSchema on a specific model variant, retry plain JSON once
    if (res.status === 400 && !isInvalidKeyPayload(body)) {
      res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(makeBody(false))
      }, 34000);
      body = await safeJson(res);
    }

    if (!res.ok) {
      throw mapGeminiHttpError(res.status, body, res.headers, candidate.id);
    }

    const blockReason = body?.promptFeedback?.blockReason;
    if (blockReason) {
      throw new CompilerApiError({
        kind: 'safety_block',
        provider: 'gemini',
        model: candidate.id,
        message: `Specimen blocked by Gemini safety filter (${blockReason}). Modify the silhouette and try again.`,
        raw: body
      });
    }

    const cand = body?.candidates?.[0];
    const finishReason = cand?.finishReason;
    if (finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT' || finishReason === 'BLOCKLIST') {
      throw new CompilerApiError({
        kind: 'safety_block',
        provider: 'gemini',
        model: candidate.id,
        message: `Specimen blocked by safety policy (${finishReason}). Adjust your sketch strokes and retry.`,
        raw: body
      });
    }

    // Filter out thought parts (part.thought === true) on Gemini 3 & Gemini 4 thinking models!
    const respParts = cand?.content?.parts || [];
    const textOut = respParts
      .filter(p => !p?.thought && typeof p?.text === 'string')
      .map(p => p.text)
      .join('\n')
      .trim();

    if (!textOut) {
      throw new CompilerApiError({
        kind: 'malformed_output',
        provider: 'gemini',
        model: candidate.id,
        message: `${candidate.id} returned an empty candidate (${finishReason || 'NO_TEXT'}).`,
        raw: body
      });
    }
    return textOut;
  }

  async _callOpenRouterModel({ candidate, prompt, schema, blueprintDataUrl, taskName }) {
    const url = 'https://openrouter.ai/api/v1/chat/completions';

    const userContent = (blueprintDataUrl && candidate.supportsVision)
      ? [
          { type: 'image_url', image_url: { url: blueprintDataUrl } },
          { type: 'text', text: prompt }
        ]
      : prompt;

    const makePayload = (useSchema) => {
      const payload = {
        model: candidate.id,
        messages: [{ role: 'user', content: userContent }],
        temperature: 0.35
      };
      if (useSchema && candidate.supportsStructured) {
        payload.response_format = {
          type: 'json_schema',
          json_schema: {
            name: taskName || 'codex_vivus_genome',
            strict: true,
            schema: toStrictJsonSchema(schema)
          }
        };
      }
      if (candidate.supportsReasoningEffort && candidate.lowEffortValue) {
        payload.reasoning = { effort: candidate.lowEffortValue };
      }
      return payload;
    };

    const headers = {
      'Authorization': `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://github.com/nicholaslilly/AI_Projects',
      'X-Title': 'Codex Vivus'
    };

    let res;
    try {
      res = await fetchWithTimeout(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(makePayload(true))
      }, 36000);
    } catch (err) {
      throw new CompilerApiError({
        kind: 'network_error',
        provider: 'openrouter',
        model: candidate.id,
        message: `Network error calling OpenRouter (${candidate.id}): ${err.message || 'failed'}`
      });
    }

    let body = await safeJson(res);

    // If upstream endpoint rejected strict json_schema with 400/404, retry once with prompt-enforced JSON
    if ((res.status === 400 || res.status === 404) && candidate.supportsStructured && !isInvalidKeyPayload(body)) {
      res = await fetchWithTimeout(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(makePayload(false))
      }, 36000);
      body = await safeJson(res);
    }

    if (!res.ok || body?.error) {
      throw mapOpenRouterHttpError(res.status || body?.error?.code || 500, body, res.headers, candidate.id);
    }

    const choice = body?.choices?.[0];
    const finish = choice?.finish_reason || choice?.native_finish_reason;
    if (finish === 'content_filter' || finish === 'SAFETY') {
      throw new CompilerApiError({
        kind: 'safety_block',
        provider: 'openrouter',
        model: candidate.id,
        message: `Model safety filter triggered (${finish}). Adjust your sketch and retry.`,
        raw: body
      });
    }

    const content = choice?.message?.content;
    const textOut = Array.isArray(content)
      ? content.map(part => part?.text || '').join('\n').trim()
      : String(content || '').trim();

    if (!textOut) {
      throw new CompilerApiError({
        kind: 'malformed_output',
        provider: 'openrouter',
        model: candidate.id,
        message: `${candidate.id} returned empty message content.`,
        raw: body
      });
    }
    return textOut;
  }
}

function isViableOpenRouterFreeChatModel(m) {
  if (!m || typeof m.id !== 'string') return false;
  if (!m.id.endsWith(':free')) return false;
  // Exclude specialized non-generative or toolcall-only models discovered in OpenRouter's Dec 2026 catalog
  if (
    m.id.includes('embed') ||
    m.id.includes('rerank') ||
    m.id.includes('decider') ||
    m.id.includes('toolcall') ||
    m.id.includes('lyria') ||
    m.id.includes('span-01')
  ) {
    return false;
  }
  const outMods = m.architecture?.output_modalities || ['text'];
  if (!outMods.includes('text') || outMods.includes('audio')) return false;
  const endpoints = m.endpoints || ['/api/v1/chat/completions'];
  return endpoints.includes('/api/v1/chat/completions');
}

function isInvalidKeyPayload(body) {
  const msg = JSON.stringify(body || '').toLowerCase();
  return (
    msg.includes('api_key_invalid') ||
    msg.includes('api key not valid') ||
    msg.includes('invalid api key') ||
    msg.includes('unauthorized')
  );
}

function mapGeminiHttpError(status, body, headers, modelId) {
  const errObj = body?.error || {};
  const msg = errObj.message || `Gemini HTTP ${status}`;
  const statusStr = String(errObj.status || '');

  if (status === 401 || status === 403 || statusStr === 'UNAUTHENTICATED' || isInvalidKeyPayload(body)) {
    return new CompilerApiError({
      kind: 'invalid_key',
      status,
      provider: 'gemini',
      model: modelId,
      message: 'Gemini rejected this API key. Verify you pasted a valid Google AI Studio key (starts with AIza...).',
      raw: body
    });
  }
  if (status === 429 || statusStr === 'RESOURCE_EXHAUSTED') {
    const retryHeader = Number(headers?.get?.('retry-after')) || 0;
    const lower = msg.toLowerCase();
    const isDaily = lower.includes('per day') || lower.includes('per_day') || lower.includes('daily');
    if (isDaily) {
      return new CompilerApiError({
        kind: 'quota_exhausted',
        status: 429,
        provider: 'gemini',
        model: modelId,
        message: `Gemini daily free quota reached${modelId ? ` on ${modelId}` : ''}. Switch models or connect an OpenRouter free key.`,
        raw: body
      });
    }
    return new CompilerApiError({
      kind: 'rate_limited',
      status: 429,
      retryAfterSec: retryHeader || 15,
      provider: 'gemini',
      model: modelId,
      message: `Gemini free-tier rate limit reached${modelId ? ` on ${modelId}` : ''}: ${msg}`,
      raw: body
    });
  }
  if (status === 404 || status === 503) {
    return new CompilerApiError({
      kind: 'model_unavailable',
      status,
      provider: 'gemini',
      model: modelId,
      message: `Model ${modelId || 'endpoint'} is unavailable (${status}): ${msg}`,
      raw: body
    });
  }
  return new CompilerApiError({
    kind: 'model_unavailable',
    status,
    provider: 'gemini',
    model: modelId,
    message: `Gemini API error (${status}): ${msg}`,
    raw: body
  });
}

function mapOpenRouterHttpError(status, body, headers, modelId) {
  const errObj = body?.error || {};
  const msg = errObj.message || `OpenRouter HTTP ${status}`;
  const limitSource = errObj?.metadata?.limit_source || '';

  if (status === 401 || status === 403) {
    return new CompilerApiError({
      kind: 'invalid_key',
      status,
      provider: 'openrouter',
      model: modelId,
      message: 'OpenRouter rejected this API key. Check that your key starts with sk-or-v1-... and has not been revoked.',
      raw: body
    });
  }
  if (status === 402) {
    return new CompilerApiError({
      kind: 'quota_exhausted',
      status: 402,
      provider: 'openrouter',
      model: modelId,
      message: 'OpenRouter returned 402 (negative credit balance or spending limit reached). Top up above $0 or switch to a free Gemini key.',
      raw: body
    });
  }
  if (status === 429) {
    const resetMs = Number(
      errObj?.metadata?.headers?.['X-RateLimit-Reset'] ||
      headers?.get?.('x-ratelimit-reset') ||
      0
    );
    let waitSec = 15;
    if (resetMs > Date.now()) {
      waitSec = Math.max(2, Math.ceil((resetMs - Date.now()) / 1000));
    }
    const isDaily = msg.toLowerCase().includes('per-day') || msg.toLowerCase().includes('daily');
    if (isDaily) {
      return new CompilerApiError({
        kind: 'quota_exhausted',
        status: 429,
        provider: 'openrouter',
        model: modelId,
        message: 'OpenRouter free-tier daily cap (50 requests/day on $0 accounts) is exhausted until 00:00 UTC. Switch to a free Gemini key to continue immediately.',
        raw: errObj
      });
    }
    return new CompilerApiError({
      kind: 'rate_limited',
      status: 429,
      retryAfterSec: waitSec,
      provider: 'openrouter',
      model: modelId,
      message: limitSource === 'upstream_provider_shared_pool'
        ? `Upstream free provider for ${modelId} is congested (429). Failing over...`
        : `OpenRouter free-tier rate limit (20 req/min) reached. Cooling coil for ~${waitSec}s.`,
      raw: errObj
    });
  }
  if (status === 404 || status === 502 || status === 503) {
    return new CompilerApiError({
      kind: 'model_unavailable',
      status,
      provider: 'openrouter',
      model: modelId,
      message: `Free model ${modelId || 'endpoint'} is currently unavailable (${status}).`,
      raw: errObj
    });
  }
  return new CompilerApiError({
    kind: 'model_unavailable',
    status,
    provider: 'openrouter',
    model: modelId,
    message: `OpenRouter error (${status}): ${msg}`,
    raw: errObj
  });
}

async function fetchWithTimeout(url, options, timeoutMs = 30000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function safeJson(res) {
  try {
    return await res.json();
  } catch (_) {
    return null;
  }
}
