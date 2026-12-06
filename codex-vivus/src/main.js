// src/main.js
// Orchestrator for CODEX VIVUS — Cabinet of Living Ink.

import {
  analyzeSketchTopology,
  renderAnnotatedBlueprintDataURL,
  resamplePolyline,
  buildHybridStrokeAssembly,
  clamp
} from './geometry.js';
import {
  MORPHOLOGY_SCHEMA_BASE,
  GAIT_PATCH_SCHEMA_BASE,
  HYBRID_SCHEMA_BASE,
  buildMorphologyPrompt,
  buildGaitEvolutionPrompt,
  buildHybridizationPrompt,
  validateAndRepairMorphology,
  applyValidatedGaitPatch
} from './schema.js';
import { ModelRuntime, CompilerApiError } from './providers.js';
import { BioAcousticEngine } from './audio.js';
import { VivariumWorld } from './physics.js';
import { VivariumRenderer, DraftingPlateRenderer } from './renderer.js';
import { TYPE_SPECIMENS, FOSSIL_STARTER_SKETCHES } from './presets.js';

class CodexVivusApp {
  constructor() {
    this.audio = new BioAcousticEngine();
    this.runtime = new ModelRuntime();
    this.world = new VivariumWorld(this.audio);

    this.draftingCanvas = document.getElementById('draftingCanvas');
    this.vivariumCanvas = document.getElementById('vivariumCanvas');
    this.sparklineCanvas = document.getElementById('sparklineCanvas');

    this.draftRenderer = new DraftingPlateRenderer(this.draftingCanvas);
    this.vivariumRenderer = new VivariumRenderer(this.vivariumCanvas);

    // Drafting state
    this.strokes = [];
    this.activeStroke = null;
    this.mirrorStroke = null;
    this.currentInk = 'iron_gall';
    this.currentThickness = 8;
    this.mirrorVertical = false;
    this.scanState = { active: false, message: '' };
    this.vivariumCursorMode = 'forceps'; // 'forceps' | 'spore'

    // Species Ledger (stores every compiled species with its strokes + genome + blueprint)
    this.speciesLedger = new Map();

    // Cooldown timer handle for 429 rate limits
    this._cooldownInterval = null;
    this._caliperTimer = null;
    this._selectedProviderTab = this.runtime.provider || 'gemini';
    this._busy = false;

    this._initStarterEcosystem();
    this._bindUI();
    this._syncHeaderTelemetry();
    this._renderLedger();
    this._updateDossier();

    // If session already restored an armed key, hide ignition modal
    if (this.runtime.isArmed()) {
      document.getElementById('ignitionModal').hidden = true;
    }

    this._lastFrameTs = performance.now();
    requestAnimationFrame(ts => this._loop(ts));
  }

  _initStarterEcosystem() {
    // Populate Vivarium with 4 living pre-compiled Type Specimens
    for (const preset of TYPE_SPECIMENS) {
      const top = analyzeSketchTopology(preset.strokes);
      const bp = renderAnnotatedBlueprintDataURL(top);
      this.speciesLedger.set(preset.speciesId, {
        speciesId: preset.speciesId,
        strokes: structuredClone(preset.strokes),
        genome: structuredClone(preset.genome),
        blueprintDataUrl: bp
      });
      this.world.addSpecimen({
        speciesId: preset.speciesId,
        strokes: preset.strokes,
        genome: preset.genome,
        spawnX: preset.spawnX
      });
    }
    // Select Osteon cursor initially
    if (this.world.creatures.length > 0) {
      this.world.selectedCreatureId = this.world.creatures[0].instanceId;
    }

    // Load initial editable sketch onto the Drafting Plate for zero-friction first compile
    this.loadFossilStarter(FOSSIL_STARTER_SKETCHES[0]);
  }

  loadFossilStarter(starter) {
    if (!starter) return;
    this.strokes = structuredClone(starter.strokes);
    this._updateStrokeCounter();
  }

  _bindUI() {
    // Unlock WebAudio on first user gesture
    const unlockAudio = () => this.audio.ensureContext();
    window.addEventListener('pointerdown', unlockAudio, { once: true });

    // Mobile pane tabs
    const grid = document.getElementById('conservatoryGrid');
    grid.dataset.mobileActive = 'both-draft';
    document.querySelectorAll('.mobile-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mobile-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        grid.dataset.mobileActive = btn.dataset.mobilePane;
      });
    });

    // Top bezel buttons
    const xrayBtn = document.getElementById('xrayToggleBtn');
    xrayBtn.addEventListener('click', () => {
      this.vivariumRenderer.xrayMode = !this.vivariumRenderer.xrayMode;
      xrayBtn.setAttribute('aria-pressed', String(this.vivariumRenderer.xrayMode));
    });

    const audioBtn = document.getElementById('audioToggleBtn');
    const audioLabel = document.getElementById('audioToggleLabel');
    audioBtn.addEventListener('click', () => {
      const nextMuted = !this.audio.muted;
      this.audio.setMuted(nextMuted);
      audioBtn.setAttribute('aria-pressed', String(!nextMuted));
      audioLabel.textContent = nextMuted ? 'AUDIO: MUTED' : 'AUDIO: ON';
    });

    document.getElementById('openIgnitionBtn').addEventListener('click', () => {
      this.openIgnitionModal();
    });

    document.getElementById('modelSelect').addEventListener('change', e => {
      this.runtime.preferredModelId = e.target.value;
    });

    // Drafting Plate Pointer Drawing
    this._bindDraftingPointerEvents();

    // Ink pots & nib sizes
    document.querySelectorAll('.ink-pot').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.ink-pot').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentInk = btn.dataset.ink;
      });
    });

    document.querySelectorAll('[data-thickness]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-thickness]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentThickness = Number(btn.dataset.thickness);
      });
    });

    const mirrorBtn = document.getElementById('mirrorToggleBtn');
    mirrorBtn.addEventListener('click', () => {
      this.mirrorVertical = !this.mirrorVertical;
      mirrorBtn.setAttribute('aria-pressed', String(this.mirrorVertical));
    });

    document.getElementById('undoStrokeBtn').addEventListener('click', () => {
      this.strokes.pop();
      this._updateStrokeCounter();
    });

    document.getElementById('clearPlateBtn').addEventListener('click', () => {
      this.strokes = [];
      this._updateStrokeCounter();
    });

    window.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (document.activeElement?.tagName !== 'INPUT') {
          e.preventDefault();
          this.strokes.pop();
          this._updateStrokeCounter();
        }
      } else if (e.key === 'Escape') {
        document.getElementById('ignitionModal').hidden = true;
        document.getElementById('hybridModal').hidden = true;
        document.getElementById('genomeModal').hidden = true;
      }
    });

    // Fossil starter buttons
    const starterBar = document.getElementById('fossilStarterBar');
    for (const st of FOSSIL_STARTER_SKETCHES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'starter-chip';
      b.textContent = st.label;
      b.addEventListener('click', () => this.loadFossilStarter(st));
      starterBar.appendChild(b);
    }

    // Primary VIVIFY button
    document.getElementById('vivifyBtn').addEventListener('click', () => {
      this.vivifyCurrentSketch();
    });

    // Banner dismiss & action
    document.getElementById('bannerDismissBtn').addEventListener('click', () => {
      this._hideBanner();
    });
    document.getElementById('bannerActionBtn').addEventListener('click', () => {
      this.openIgnitionModal();
    });

    // Vivarium cursor modes & pointer interaction
    document.querySelectorAll('[data-cursor-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-cursor-mode]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.vivariumCursorMode = btn.dataset.cursorMode;
      });
    });
    this._bindVivariumPointerEvents();

    // Environment levers
    document.getElementById('tideSlider').addEventListener('input', e => {
      const val = Number(e.target.value);
      this.world.tideLevel = val / 100;
      document.getElementById('tideVal').textContent = `${val}%`;
    });
    document.getElementById('windSlider').addEventListener('input', e => {
      const val = Number(e.target.value) / 100;
      this.world.windStrength = val;
      document.getElementById('windVal').textContent = (val >= 0 ? '+' : '') + val.toFixed(2);
    });
    document.getElementById('gravitySlider').addEventListener('input', e => {
      const val = Number(e.target.value) / 100;
      this.world.gravityScale = val;
      document.getElementById('gravityVal').textContent = `${val.toFixed(2)}g`;
    });
    document.getElementById('lumSlider').addEventListener('input', e => {
      const val = Number(e.target.value) / 100;
      this.world.timeOfDay = val;
      document.getElementById('lumVal').textContent = val > 0.55 ? 'Nocturne' : 'Day';
    });

    // Dossier buttons
    document.getElementById('callAuditionBtn').addEventListener('click', () => {
      const sel = this.world.getSelectedCreature();
      if (!sel) return;
      this.audio.ensureContext();
      this.world._triggerCall(sel, 'neutral');
    });

    document.getElementById('cloneSpecimenBtn').addEventListener('click', () => {
      const sel = this.world.getSelectedCreature();
      if (!sel) return;
      const entry = this.speciesLedger.get(sel.speciesId);
      const strokes = entry ? entry.strokes : sel.strokes;
      this.world.addSpecimen({
        speciesId: sel.speciesId,
        strokes,
        genome: sel.genome,
        generation: sel.generation
      });
      this._showBanner('info', 'Specimen Cloned (0 API Calls)', `Spawned another ${sel.genome.taxonomy.binomial} from local genome ledger.`);
    });

    document.getElementById('evolveGaitBtn').addEventListener('click', () => {
      this.evolveSelectedSpecimenGait();
    });

    document.getElementById('inspectGenomeBtn').addEventListener('click', () => {
      this.openGenomeInspector();
    });

    // Hybridization Crucible Modal
    document.getElementById('openHybridModalBtn').addEventListener('click', () => {
      this.openHybridModal();
    });
    document.getElementById('closeHybridModalBtn').addEventListener('click', () => {
      document.getElementById('hybridModal').hidden = true;
    });
    document.getElementById('runHybridBtn').addEventListener('click', () => {
      this.runHybridization();
    });

    // Genome Inspector Modal close
    document.getElementById('closeGenomeModalBtn').addEventListener('click', () => {
      document.getElementById('genomeModal').hidden = true;
    });

    // Ignition Gate Modal
    this._bindIgnitionModal();
  }

  _bindDraftingPointerEvents() {
    const c = this.draftingCanvas;
    let pointerId = null;

    c.addEventListener('pointerdown', e => {
      if (this._busy) return;
      pointerId = e.pointerId;
      c.setPointerCapture(pointerId);
      const pt = this.draftRenderer.cssToPlate(e.offsetX, e.offsetY);
      this.activeStroke = {
        id: `s${this.strokes.length}`,
        ink: this.currentInk,
        thickness: this.currentThickness,
        points: [pt]
      };
      if (this.mirrorVertical) {
        this.mirrorStroke = {
          id: `s${this.strokes.length + 1}`,
          ink: this.currentInk,
          thickness: this.currentThickness,
          points: [[this.draftRenderer.logicalW - pt[0], pt[1]]]
        };
      } else {
        this.mirrorStroke = null;
      }
    });

    c.addEventListener('pointermove', e => {
      if (pointerId !== e.pointerId || !this.activeStroke) return;
      const pt = this.draftRenderer.cssToPlate(e.offsetX, e.offsetY);
      const pts = this.activeStroke.points;
      const prev = pts[pts.length - 1];
      const dist = Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
      if (dist >= 3.0) {
        pts.push(pt);
        if (this.mirrorStroke) {
          this.mirrorStroke.points.push([this.draftRenderer.logicalW - pt[0], pt[1]]);
        }
        this.audio.playInkScratch(clamp(dist / 8, 0.3, 3.0));
      }
    });

    const finishStroke = e => {
      if (pointerId !== e.pointerId || !this.activeStroke) return;
      pointerId = null;
      if (this.activeStroke.points.length >= 2) {
        this.activeStroke.points = resamplePolyline(this.activeStroke.points, 6.0);
        this.strokes.push(this.activeStroke);
        if (this.mirrorStroke && this.mirrorStroke.points.length >= 2) {
          this.mirrorStroke.points = resamplePolyline(this.mirrorStroke.points, 6.0);
          // Only add mirror stroke if it isn't right on top of the center line
          const centerDist = Math.abs(this.activeStroke.points[0][0] - this.draftRenderer.logicalW * 0.5);
          if (centerDist > 12) {
            this.strokes.push(this.mirrorStroke);
          }
        }
        this._updateStrokeCounter();
      }
      this.activeStroke = null;
      this.mirrorStroke = null;
    };

    c.addEventListener('pointerup', finishStroke);
    c.addEventListener('pointercancel', finishStroke);
  }

  _bindVivariumPointerEvents() {
    const vc = this.vivariumCanvas;
    let activePointer = null;

    vc.addEventListener('pointerdown', e => {
      const { wx, wy } = this.vivariumRenderer.canvasCssToWorld(e.offsetX, e.offsetY);
      if (this.vivariumCursorMode === 'spore') {
        this.world.spawnRandomNutrient(wx, wy);
        if (this.world.inWater(wx, wy)) this.world.disturbWater(wx, 2.6);
        return;
      }

      const hit = this.world.pickCreatureAt(wx, wy, 48);
      if (hit) {
        activePointer = e.pointerId;
        vc.setPointerCapture(activePointer);
        this.world.selectedCreatureId = hit.creature.instanceId;
        this.world.dragState = {
          creature: hit.creature,
          part: hit.part,
          worldX: wx,
          worldY: wy
        };
        this._updateDossier();
        this._renderLedger();
      }
    });

    vc.addEventListener('pointermove', e => {
      if (activePointer !== e.pointerId || !this.world.dragState) return;
      const { wx, wy } = this.vivariumRenderer.canvasCssToWorld(e.offsetX, e.offsetY);
      this.world.dragState.worldX = wx;
      this.world.dragState.worldY = wy;
    });

    const endDrag = e => {
      if (activePointer !== e.pointerId) return;
      activePointer = null;
      this.world.dragState = null;
    };

    vc.addEventListener('pointerup', endDrag);
    vc.addEventListener('pointercancel', endDrag);
  }

  _bindIgnitionModal() {
    const modal = document.getElementById('ignitionModal');
    const input = document.getElementById('apiKeyInput');
    const form = document.getElementById('ignitionForm');
    const errBox = document.getElementById('ignitionError');
    const engageBtn = document.getElementById('engageKeyBtn');
    const disconnectBtn = document.getElementById('disconnectKeyBtn');

    const selectTab = provider => {
      this._selectedProviderTab = provider;
      document.querySelectorAll('.provider-tab').forEach(t => {
        const isMatch = t.dataset.provider === provider;
        t.classList.toggle('active', isMatch);
        t.setAttribute('aria-selected', String(isMatch));
      });
      const promptEl = document.getElementById('keyFieldPrompt');
      const linkEl = document.getElementById('getKeyLink');
      if (provider === 'gemini') {
        promptEl.textContent = 'Paste Google AI Studio API Key (starts with AIza...)';
        linkEl.textContent = 'Get a free Gemini key ↗';
        linkEl.href = 'https://aistudio.google.com/api-keys';
      } else {
        promptEl.textContent = 'Paste OpenRouter API Key (starts with sk-or-v1-...)';
        linkEl.textContent = 'Get a free OpenRouter key ↗';
        linkEl.href = 'https://openrouter.ai/keys';
      }
    };

    document.querySelectorAll('.provider-tab').forEach(tab => {
      tab.addEventListener('click', () => selectTab(tab.dataset.provider));
    });

    // Auto-switch provider tab if user pastes an unmistakable prefix
    input.addEventListener('input', () => {
      const detected = ModelRuntime.detectProviderFromKey(input.value);
      if (detected && detected !== this._selectedProviderTab) {
        selectTab(detected);
      }
      errBox.hidden = true;
    });

    document.getElementById('toggleKeyVisBtn').addEventListener('click', e => {
      const isPwd = input.type === 'password';
      input.type = isPwd ? 'text' : 'password';
      e.currentTarget.textContent = isPwd ? 'Hide' : 'Show';
    });

    document.getElementById('exploreFirstBtn').addEventListener('click', () => {
      modal.hidden = true;
    });

    disconnectBtn.addEventListener('click', () => {
      this.runtime.disconnect();
      input.value = '';
      disconnectBtn.hidden = true;
      this._syncHeaderTelemetry();
      this._showBanner('info', 'Credential Cleared', 'API key wiped from browser memory and sessionStorage.');
    });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      errBox.hidden = true;
      engageBtn.disabled = true;
      engageBtn.textContent = 'Verifying Key & Discovering Models...';

      try {
        const remember = document.getElementById('rememberSessionCheck').checked;
        const result = await this.runtime.connectAndVerify({
          provider: this._selectedProviderTab,
          apiKey: input.value,
          rememberInSession: remember
        });
        modal.hidden = true;
        input.value = '';
        this._syncHeaderTelemetry();
        const topModel = result.models[0]?.id || result.provider;
        this._showBanner(
          'info',
          'Compiler Armed',
          `Connected to ${result.provider === 'gemini' ? 'Google Gemini' : 'OpenRouter'} (${result.models.length} free-compatible models ready; primary: ${topModel}).`
        );
      } catch (err) {
        errBox.textContent = err.message || 'Failed to verify API key.';
        errBox.hidden = false;
      } finally {
        engageBtn.disabled = false;
        engageBtn.textContent = '⚡ Verify & Arm Compiler';
      }
    });
  }

  openIgnitionModal(reasonMessage = '') {
    const modal = document.getElementById('ignitionModal');
    const errBox = document.getElementById('ignitionError');
    const disconnectBtn = document.getElementById('disconnectKeyBtn');
    disconnectBtn.hidden = !this.runtime.isArmed();
    if (reasonMessage) {
      errBox.textContent = reasonMessage;
      errBox.hidden = false;
    } else {
      errBox.hidden = true;
    }
    modal.hidden = false;
    setTimeout(() => document.getElementById('apiKeyInput')?.focus(), 40);
  }

  _syncHeaderTelemetry() {
    const lamp = document.getElementById('compilerLamp');
    const statusText = document.getElementById('compilerStatusText');
    const modelWrap = document.getElementById('modelSelectWrap');
    const modelSelect = document.getElementById('modelSelect');
    const quotaEl = document.getElementById('quotaReadout');
    const latencyEl = document.getElementById('latencyReadout');
    const ignLabel = document.getElementById('ignitionBtnLabel');

    lamp.classList.toggle('armed', this.runtime.isArmed() && !this._busy);
    lamp.classList.toggle('busy', this._busy);

    if (this._busy) {
      statusText.textContent = 'COMPILING...';
    } else if (this.runtime.isArmed()) {
      statusText.textContent = `${this.runtime.provider.toUpperCase()} ARMED`;
      ignLabel.textContent = '◈ KEY ARMED';
    } else {
      statusText.textContent = 'COMPILER STANDBY';
      ignLabel.textContent = '⚡ IGNITION KEY';
    }

    if (this.runtime.isArmed() && this.runtime.models.length > 0) {
      modelWrap.hidden = false;
      const currentVal = this.runtime.preferredModelId;
      modelSelect.innerHTML = '';
      const autoOpt = document.createElement('option');
      autoOpt.value = '';
      autoOpt.textContent = `Auto Cascade (${this.runtime.models[0].id})`;
      modelSelect.appendChild(autoOpt);
      for (const m of this.runtime.models) {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = `${m.id}${m.supportsVision ? ' [VL]' : ''}`;
        modelSelect.appendChild(opt);
      }
      modelSelect.value = currentVal;
    } else {
      modelWrap.hidden = true;
    }

    const calls = this.runtime.telemetry.callsTotal;
    if (this.runtime.quotaInfo && typeof this.runtime.quotaInfo.remaining === 'number') {
      quotaEl.textContent = `CALLS: ${calls} · FREE LEFT: ${this.runtime.quotaInfo.remaining}/${this.runtime.quotaInfo.limit}`;
    } else {
      quotaEl.textContent = `CALLS: ${calls}`;
    }

    if (this.runtime.telemetry.lastLatencyMs !== null) {
      latencyEl.hidden = false;
      latencyEl.textContent = `${this.runtime.telemetry.lastLatencyMs} ms`;
    } else {
      latencyEl.hidden = true;
    }
  }

  _updateStrokeCounter() {
    const n = this.strokes.length;
    document.getElementById('strokeCounter').textContent = `${n} STROKE${n === 1 ? '' : 'S'}`;
  }

  _setBusy(busy, message = '') {
    this._busy = busy;
    this.scanState = { active: busy, message };
    document.getElementById('vivifyBtn').disabled = busy;
    document.getElementById('evolveGaitBtn').disabled = busy;
    document.getElementById('runHybridBtn').disabled = busy;
    this._syncHeaderTelemetry();

    if (busy) {
      let step = 0;
      clearInterval(this._caliperTimer);
      this._caliperTimer = setInterval(() => {
        this.audio.playCaliperTick(step++);
      }, 420);
    } else {
      clearInterval(this._caliperTimer);
      this._caliperTimer = null;
    }
  }

  // ==================== PIPELINE 1: VIVIFY SKETCH ====================
  async vivifyCurrentSketch() {
    if (this._busy) return;
    if (this.strokes.length === 0) {
      this._showBanner('error', 'Blank Vellum Plate', 'Draw at least one ink stroke on the vellum plate before vivifying.');
      return;
    }
    if (!this.runtime.isArmed()) {
      this.openIgnitionModal('Paste a free Gemini or OpenRouter API key to compile your sketch into a living physics organism.');
      return;
    }

    this._hideBanner();
    const topology = analyzeSketchTopology(this.strokes);
    const blueprintDataUrl = renderAnnotatedBlueprintDataURL(topology);
    const biomeContext = this.world.getBiomeContextSummary();
    const prompt = buildMorphologyPrompt(topology, biomeContext);
    const cacheKey = `vivify:${JSON.stringify(topology.strokeSummaries)}`;

    this._setBusy(true, 'SCANNING ANATOMY & COMPILING CPG...');

    try {
      const { data, modelUsed, latencyMs, cached } = await this.runtime.runStructuredTask({
        taskName: 'codex_vivus_morphology',
        prompt,
        schema: MORPHOLOGY_SCHEMA_BASE,
        blueprintDataUrl,
        cacheKey,
        onStatus: st => {
          this.scanState.message = st.phase === 'failover'
            ? `FAILOVER → ${st.model.split('/').pop()}...`
            : `COMPILING VIA ${st.model.split('/').pop().toUpperCase()}...`;
        }
      });

      const genome = validateAndRepairMorphology(data, topology);
      const speciesId = `sp_${Date.now().toString(36)}`;
      this.speciesLedger.set(speciesId, {
        speciesId,
        strokes: structuredClone(topology.strokes),
        genome,
        blueprintDataUrl
      });

      this.world.addSpecimen({
        speciesId,
        strokes: topology.strokes,
        genome
      });

      this._renderLedger();
      this._updateDossier();
      this._switchToVivariumOnMobile();
      this._showBanner(
        'info',
        `Incarnated ${genome.taxonomy.binomial}`,
        `${genome.taxonomy.common_epithet} (${genome.locomotion_mode}) compiled via ${modelUsed}${cached ? ' [cached]' : ` in ${latencyMs} ms`}.`
      );
    } catch (err) {
      this._handleCompilerError(err);
    } finally {
      this._setBusy(false);
    }
  }

  // ==================== PIPELINE 2: CLOSED-LOOP GAIT EVOLUTION ====================
  async evolveSelectedSpecimenGait() {
    if (this._busy) return;
    const creature = this.world.getSelectedCreature();
    if (!creature) return;

    if (!this.runtime.isArmed()) {
      this.openIgnitionModal('Arm the compiler with a Gemini or OpenRouter key to run closed-loop telemetry gait evolution.');
      return;
    }

    this._hideBanner();
    const biomeContext = this.world.getBiomeContextSummary();
    const prompt = buildGaitEvolutionPrompt(creature, creature.latestMetrics, biomeContext);

    this._setBusy(true, `OPTIMIZING ${creature.genome.taxonomy.binomial.toUpperCase()} GAIT...`);

    try {
      const { data, modelUsed, latencyMs } = await this.runtime.runStructuredTask({
        taskName: 'codex_vivus_gait_patch',
        prompt,
        schema: GAIT_PATCH_SCHEMA_BASE,
        blueprintDataUrl: null,
        cacheKey: null,
        onStatus: st => {
          this.scanState.message = `TUNING CPG WEIGHTS (${st.model.split('/').pop()})...`;
        }
      });

      const { genome: patchedGenome, diagnosis } = applyValidatedGaitPatch(creature.genome, data);
      creature.applyGaitGenomeUpdate(patchedGenome, diagnosis);

      const ledgerEntry = this.speciesLedger.get(creature.speciesId);
      if (ledgerEntry) ledgerEntry.genome = structuredClone(patchedGenome);

      this.audio.playIncarnationChord();
      this._updateDossier();
      this._renderLedger();
      this._showBanner(
        'info',
        `Generation ${creature.generation} CPG Patch Applied (${modelUsed}, ${latencyMs} ms)`,
        diagnosis
      );
    } catch (err) {
      this._handleCompilerError(err);
    } finally {
      this._setBusy(false);
    }
  }

  // ==================== PIPELINE 3: MORPHOLOGICAL HYBRIDIZATION ====================
  openHybridModal() {
    if (this.speciesLedger.size < 2) {
      this._showBanner('error', 'Need Two Species', 'Ensure at least two species exist in your Specimen Ledger to cross-breed.');
      return;
    }
    const selA = document.getElementById('hybridParentASelect');
    const selB = document.getElementById('hybridParentBSelect');
    selA.innerHTML = '';
    selB.innerHTML = '';

    const entries = [...this.speciesLedger.values()];
    entries.forEach((sp, i) => {
      const label = `${sp.genome.taxonomy.binomial} (${sp.genome.locomotion_mode})`;
      const o1 = new Option(label, sp.speciesId, i === 0, i === 0);
      const o2 = new Option(label, sp.speciesId, i === Math.min(1, entries.length - 1), i === Math.min(1, entries.length - 1));
      selA.add(o1);
      selB.add(o2);
    });

    document.getElementById('hybridModal').hidden = false;
  }

  async runHybridization() {
    if (this._busy) return;
    const idA = document.getElementById('hybridParentASelect').value;
    const idB = document.getElementById('hybridParentBSelect').value;
    const parentA = this.speciesLedger.get(idA);
    const parentB = this.speciesLedger.get(idB);
    if (!parentA || !parentB) return;

    document.getElementById('hybridModal').hidden = true;

    if (!this.runtime.isArmed()) {
      this.openIgnitionModal('Paste a Gemini or OpenRouter API key to synthesize a cross-bred F1 hybrid.');
      return;
    }

    this._hideBanner();
    const biomeContext = this.world.getBiomeContextSummary();
    const prompt = buildHybridizationPrompt(parentA, parentB, biomeContext);

    this._setBusy(true, 'RECOMBINING PARENTAL ANATOMY...');

    try {
      const { data, modelUsed, latencyMs } = await this.runtime.runStructuredTask({
        taskName: 'codex_vivus_hybrid',
        prompt,
        schema: HYBRID_SCHEMA_BASE,
        blueprintDataUrl: null,
        cacheKey: null
      });

      const hybridStrokes = buildHybridStrokeAssembly(parentA, parentB, data?.organ_selections);
      const topology = analyzeSketchTopology(hybridStrokes);
      const genome = validateAndRepairMorphology(data?.genome || {}, topology);
      const bp = renderAnnotatedBlueprintDataURL(topology);

      const speciesId = `sp_hyb_${Date.now().toString(36)}`;
      this.speciesLedger.set(speciesId, {
        speciesId,
        strokes: structuredClone(topology.strokes),
        genome,
        blueprintDataUrl: bp
      });

      // Also display the recombinant strokes on the drafting plate!
      this.strokes = structuredClone(topology.strokes);
      this._updateStrokeCounter();

      this.world.addSpecimen({
        speciesId,
        strokes: topology.strokes,
        genome,
        lineage: {
          parentA: parentA.genome.taxonomy.binomial,
          parentB: parentB.genome.taxonomy.binomial,
          note: data?.inheritance_note || ''
        }
      });

      this._renderLedger();
      this._updateDossier();
      this._switchToVivariumOnMobile();
      this._showBanner(
        'info',
        `F1 Hybrid Born: ${genome.taxonomy.binomial} (${modelUsed}, ${latencyMs} ms)`,
        data?.inheritance_note || `Cross-bred ${parentA.genome.taxonomy.binomial} × ${parentB.genome.taxonomy.binomial}.`
      );
    } catch (err) {
      this._handleCompilerError(err);
    } finally {
      this._setBusy(false);
    }
  }

  openGenomeInspector() {
    const sel = this.world.getSelectedCreature();
    if (!sel) return;
    const entry = this.speciesLedger.get(sel.speciesId);
    const imgEl = document.getElementById('inspectorBlueprintImg');
    if (entry?.blueprintDataUrl) {
      imgEl.src = entry.blueprintDataUrl;
    } else {
      const top = analyzeSketchTopology(sel.strokes);
      imgEl.src = renderAnnotatedBlueprintDataURL(top);
    }

    const logEl = document.getElementById('inspectorEvolutionLog');
    if (sel.gaitLog.length > 0) {
      logEl.innerHTML = '<strong>Proprioceptive Gait Evolution History:</strong><br/>' +
        sel.gaitLog.map(item => `• <em>G${item.gen}</em>: ${escapeHtml(item.diagnosis)}`).join('<br/>');
    } else if (sel.lineage) {
      logEl.innerHTML = `<strong>Hybrid Lineage:</strong> ${escapeHtml(sel.lineage.parentA)} × ${escapeHtml(sel.lineage.parentB)}<br/>${escapeHtml(sel.lineage.note)}`;
    } else {
      logEl.innerHTML = '<em>G1 baseline genome. Click "Evolve Gait" in the dossier to run closed-loop telemetry optimization.</em>';
    }

    document.getElementById('inspectorGenomePre').textContent = JSON.stringify({
      instance_telemetry: sel.latestMetrics,
      compiled_genome: sel.genome
    }, null, 2);

    document.getElementById('genomeModal').hidden = false;
  }

  _handleCompilerError(err) {
    clearInterval(this._cooldownInterval);
    const apiErr = err instanceof CompilerApiError ? err : new CompilerApiError({
      kind: 'malformed_output',
      message: err?.message || 'Unexpected compiler error.'
    });

    const showKeyBtn = apiErr.kind === 'no_key' || apiErr.kind === 'invalid_key' || apiErr.kind === 'quota_exhausted';

    if (apiErr.kind === 'rate_limited' && apiErr.retryAfterSec > 1) {
      let rem = apiErr.retryAfterSec;
      const updateMsg = () => {
        this._showBanner(
          'error',
          `Rate Limit Cooldown (${rem}s)`,
          `${apiErr.message} Your ink sketch is preserved — ready to retry in ${rem}s.`,
          false
        );
      };
      updateMsg();
      this._cooldownInterval = setInterval(() => {
        rem--;
        if (rem <= 0) {
          clearInterval(this._cooldownInterval);
          this._showBanner('info', 'Condenser Ready', 'Rate-limit window reset. You may vivify or evolve now.');
        } else {
          updateMsg();
        }
      }, 1000);
      return;
    }

    const titles = {
      no_key: 'API Key Required',
      invalid_key: 'Invalid API Key',
      quota_exhausted: 'Free Quota Exhausted',
      model_unavailable: 'Model Endpoint Unavailable',
      safety_block: 'Safety Policy Rejection',
      malformed_output: 'Schema Repair / Output Error',
      network_error: 'Network Connection Error'
    };

    this._showBanner(
      'error',
      titles[apiErr.kind] || 'Compiler Error',
      apiErr.message,
      showKeyBtn
    );
  }

  _showBanner(type, title, message, showConfigureBtn = false) {
    const banner = document.getElementById('compilerBanner');
    banner.classList.toggle('info', type === 'info');
    document.getElementById('bannerTitle').textContent = title;
    document.getElementById('bannerMessage').textContent = message;
    document.getElementById('bannerActionBtn').hidden = !showConfigureBtn;
    banner.hidden = false;
  }

  _hideBanner() {
    clearInterval(this._cooldownInterval);
    document.getElementById('compilerBanner').hidden = true;
  }

  _switchToVivariumOnMobile() {
    if (window.innerWidth <= 960) {
      const grid = document.getElementById('conservatoryGrid');
      grid.dataset.mobileActive = 'vivarium';
      document.querySelectorAll('.mobile-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.mobilePane === 'vivarium');
      });
    }
  }

  _renderLedger() {
    const listEl = document.getElementById('specimenLedgerList');
    listEl.innerHTML = '';
    const sel = this.world.getSelectedCreature();

    for (const c of [...this.world.creatures].reverse()) {
      const row = document.createElement('div');
      row.className = 'ledger-item' + (sel && sel.instanceId === c.instanceId ? ' selected' : '');
      row.setAttribute('role', 'listitem');

      const left = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'ledger-item-title';
      title.textContent = c.genome.taxonomy.binomial;
      const meta = document.createElement('div');
      meta.className = 'ledger-item-meta';
      meta.textContent = `${c.genome.locomotion_mode} · G${c.generation}`;
      left.appendChild(title);
      left.appendChild(meta);

      const loadSketchBtn = document.createElement('button');
      loadSketchBtn.type = 'button';
      loadSketchBtn.className = 'tool-chip';
      loadSketchBtn.textContent = 'To Plate';
      loadSketchBtn.title = 'Copy this organism’s strokes onto the Drafting Plate to edit';
      loadSketchBtn.addEventListener('click', ev => {
        ev.stopPropagation();
        const entry = this.speciesLedger.get(c.speciesId);
        this.strokes = structuredClone(entry ? entry.strokes : c.strokes);
        this._updateStrokeCounter();
      });

      row.appendChild(left);
      row.appendChild(loadSketchBtn);
      row.addEventListener('click', () => {
        this.world.selectedCreatureId = c.instanceId;
        this._updateDossier();
        this._renderLedger();
      });
      listEl.appendChild(row);
    }
  }

  _updateDossier() {
    const sel = this.world.getSelectedCreature();
    if (!sel) return;
    const tax = sel.genome.taxonomy;
    const eco = sel.genome.ecology;
    const m = sel.latestMetrics;

    document.getElementById('dossierBinomial').textContent = tax.binomial;
    document.getElementById('dossierGenBadge').textContent = `GEN ${sel.generation}`;
    document.getElementById('dossierModeBadge').textContent = sel.genome.locomotion_mode;
    document.getElementById('dossierEpithet').textContent = `${tax.common_epithet} · ${eco.diet} · ${eco.preferred_zone} · ${sel.mood}`;

    const latestDiag = sel.gaitLog[0]?.diagnosis;
    document.getElementById('dossierFieldNote').textContent = latestDiag
      ? `[G${sel.generation} Adaptation] ${latestDiag}`
      : tax.field_note;

    document.getElementById('metricSpeed').textContent = `${m.forward_speed_px_s} px/s`;
    document.getElementById('metricUpright').textContent = `${m.upright_stability_pct}%`;
    document.getElementById('metricContact').textContent = m.submerged_pct > 25
      ? `${m.submerged_pct}% water`
      : `${m.ground_duty_pct}% stance`;

    this._drawSparkline(sel.speedHistory);
  }

  _drawSparkline(values) {
    const canvas = this.sparklineCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!values || values.length < 2) {
      ctx.strokeStyle = 'rgba(198, 161, 91, 0.25)';
      ctx.beginPath();
      ctx.moveTo(2, h - 5);
      ctx.lineTo(w - 2, h - 5);
      ctx.stroke();
      return;
    }

    const maxV = Math.max(40, ...values);
    ctx.strokeStyle = '#5BA88F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    values.forEach((v, i) => {
      const x = (i / (values.length - 1)) * (w - 6) + 3;
      const y = h - 4 - (v / maxV) * (h - 8);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  _loop(ts) {
    const dt = (ts - this._lastFrameTs) / 1000;
    this._lastFrameTs = ts;

    this.world.step(dt);
    this.vivariumRenderer.render(this.world);

    // Combine activeStroke + mirrorStroke preview for drafting canvas
    const previewStrokes = this.mirrorStroke && this.mirrorStroke.points.length >= 2
      ? [...this.strokes, this.mirrorStroke]
      : this.strokes;

    this.draftRenderer.render({
      strokes: previewStrokes,
      activeStroke: this.activeStroke,
      mirrorVertical: this.mirrorVertical,
      scanState: this.scanState
    });

    // Refresh dossier telemetry ~3x/sec
    if (Math.floor(ts / 320) !== Math.floor((ts - dt * 1000) / 320)) {
      this._updateDossier();
    }

    requestAnimationFrame(nextTs => this._loop(nextTs));
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

window.addEventListener('DOMContentLoaded', () => {
  window.__codexVivus = new CodexVivusApp();
});
