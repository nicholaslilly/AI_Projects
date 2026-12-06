// src/audio.js
// Procedural WebAudio bio-acoustic vocal tract synthesizer & naturalist instrument foley.
// Zero external audio files required; synthesizes species-specific calls directly from
// LLM-compiled vocal_tract parameters (formants, FM larynx, stridulation, syrinx trills).

import { clamp } from './geometry.js';

export class BioAcousticEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
    this.noiseBuffer = null;
    this._lastScratchAt = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
      this._buildNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.03);
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  // Synthesize an organism's vocalization from its LLM-compiled vocal_tract genome
  playCreatureCall(vocalTract, { pan = 0, mood = 'neutral', underwater = false } = {}) {
    const ctx = this.ensureContext();
    if (!ctx || !vocalTract) return;

    const now = ctx.currentTime;
    const mode = vocalTract.synth_mode || 'formant_chirp';
    const baseHz = clamp(vocalTract.base_pitch_hz || 320, 75, 1600) * (mood === 'startled' ? 1.24 : 1.0);
    const glide = clamp(vocalTract.pitch_glide ?? 0.18, -0.7, 0.9);
    const f1 = clamp(vocalTract.formant_f1_hz || 680, 220, 2600);
    const f2 = clamp(vocalTract.formant_f2_hz || 1650, 600, 4400);
    const count = Math.round(clamp(vocalTract.syllable_count || 3, 1, 6));
    const gapSec = clamp((vocalTract.syllable_gap_ms || 95) / 1000, 0.035, 0.26);
    const breath = clamp(vocalTract.breathiness ?? 0.18, 0, 0.75);

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const lowpass = underwater ? ctx.createBiquadFilter() : null;
    let dest = this.masterGain;

    if (lowpass) {
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 950;
      lowpass.connect(dest);
      dest = lowpass;
    }
    if (panner) {
      panner.pan.value = clamp(pan, -0.85, 0.85);
      panner.connect(dest);
      dest = panner;
    }

    for (let i = 0; i < count; i++) {
      const tStart = now + i * gapSec;
      const dur = mode === 'whale_harmonic' ? 0.28 : (mode === 'stridulation' ? 0.045 : 0.11);
      const tEnd = tStart + dur;
      const pitchMult = 1 + (i - (count - 1) * 0.5) * 0.06;
      const fStart = baseHz * pitchMult;
      const fEnd = clamp(fStart * (1 + glide * 0.55), 55, 2800);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, tStart);
      env.gain.exponentialRampToValueAtTime(0.32 / Math.sqrt(count), tStart + dur * 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd);
      env.connect(dest);

      if (mode === 'stridulation') {
        // Chitinous high-Q noise burst
        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(clamp(f2 * 1.3, 1400, 5200), tStart);
          bp.Q.value = 9;
          src.connect(bp);
          bp.connect(env);
          src.start(tStart);
          src.stop(tEnd + 0.01);
        }
        continue;
      }

      // Glottal / syrinx oscillator
      const osc = ctx.createOscillator();
      osc.type = mode === 'flute_trill' || mode === 'whale_harmonic' ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(fStart, tStart);
      osc.frequency.exponentialRampToValueAtTime(fEnd, tEnd);

      if (mode === 'croak_fm') {
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        mod.frequency.value = clamp(fStart * 0.42, 22, 160);
        modGain.gain.value = fStart * 0.55;
        mod.connect(modGain);
        modGain.connect(osc.frequency);
        mod.start(tStart);
        mod.stop(tEnd + 0.01);
      } else if (mode === 'flute_trill') {
        const vib = ctx.createOscillator();
        const vibGain = ctx.createGain();
        vib.frequency.value = 19;
        vibGain.gain.value = fStart * 0.06;
        vib.connect(vibGain);
        vibGain.connect(osc.frequency);
        vib.start(tStart);
        vib.stop(tEnd + 0.01);
      }

      // Dual parallel vocal-tract formant resonators
      const form1 = ctx.createBiquadFilter();
      form1.type = 'bandpass';
      form1.frequency.setValueAtTime(f1, tStart);
      form1.Q.value = 5.5;

      const form2 = ctx.createBiquadFilter();
      form2.type = 'bandpass';
      form2.frequency.setValueAtTime(f2, tStart);
      form2.Q.value = 7.0;

      osc.connect(form1);
      osc.connect(form2);
      form1.connect(env);
      form2.connect(env);

      if (breath > 0.05 && this.noiseBuffer) {
        const nSrc = ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        const nGain = ctx.createGain();
        nGain.gain.value = breath * 0.35;
        nSrc.connect(nGain);
        nGain.connect(form2);
        nSrc.start(tStart);
        nSrc.stop(tEnd);
      }

      osc.start(tStart);
      osc.stop(tEnd + 0.015);
    }
  }

  // Quill-on-vellum subtle grain when drawing
  playInkScratch(speed = 1) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = performance.now();
    if (now - this._lastScratchAt < 48) return;
    this._lastScratchAt = now;

    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = clamp(1800 + speed * 320, 1600, 3800);
    bp.Q.value = 2.8;
    const g = ctx.createGain();
    const amp = clamp(0.018 + speed * 0.008, 0.015, 0.055);
    g.gain.setValueAtTime(amp, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.042);
  }

  // Mechanical brass caliper tick during LLM anatomical scan
  playCaliperTick(stepIndex = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920 + (stepIndex % 4) * 140, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.028);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.034);
  }

  // Water splash when specimen enters tidal lagoon
  playWaterSplash(intensity = 0.5, pan = 0.2) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, t);
    bp.frequency.exponentialRampToValueAtTime(1500, t + 0.16);
    bp.Q.value = 2.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(clamp(intensity * 0.16, 0.03, 0.2), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    src.connect(bp);
    bp.connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -0.85, 0.85);
      g.connect(p);
      p.connect(this.masterGain);
    } else {
      g.connect(this.masterGain);
    }
    src.start(t);
    src.stop(t + 0.19);
  }

  // Warm harmonic chord when a sketch incarnates into living anatomy
  playIncarnationChord() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [293.66, 440.0, 554.37, 659.25]; // D major add9 naturalist chime
    notes.forEach((hz, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, t + idx * 0.045);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.085, t + idx * 0.045 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.045 + 0.65);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.68);
    });
  }
}
