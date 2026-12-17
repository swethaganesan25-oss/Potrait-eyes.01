/**
 * PORTRAIT EYES — Web Audio API Psychological Horror Sound Engine
 * Synthesizes atmospheric ambience, wind, wooden creaks, breathy whispers,
 * phase transitions, tactile UI sounds, and resonant chimes without external audio files.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'portrait_eyes_sound_enabled';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.reverbNode = null;
      this.ambienceNodes = [];
      this.ambienceTimer = null;
      this.isAmbienceActive = false;
      this.ambienceLevel = 0;
      this.noiseBuffers = {};
      this.isDucked = false;
      this.unlocked = false;

      this.enabled = this.readPreference();
    }

    readPreference() {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved === null ? true : saved === 'true';
      } catch (e) {
        return true;
      }
    }

    writePreference(value) {
      try {
        localStorage.setItem(STORAGE_KEY, String(value));
      } catch (e) {
        // Ignore storage errors in restricted contexts
      }
    }

    initContext() {
      if (this.ctx) return;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.65 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.reverbNode = this.createHallReverb(2.4, 2.8);
      if (this.reverbNode) {
        const wetGain = this.ctx.createGain();
        wetGain.gain.value = 0.36;
        this.reverbNode.connect(wetGain);
        wetGain.connect(this.masterGain);
      }
    }

    createHallReverb(duration, decay) {
      if (!this.ctx) return null;
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * duration);
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      const convolver = this.ctx.createConvolver();
      convolver.buffer = impulse;
      return convolver;
    }

    unlock() {
      this.initContext();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    }

    isEnabled() {
      return this.enabled;
    }

    toggle() {
      this.enabled = !this.enabled;
      this.writePreference(this.enabled);
      this.unlock();
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        const targetGain = this.enabled ? (this.isDucked ? 0.18 : 0.65) : 0;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(targetGain, now, 0.08);
      }
      if (!this.enabled) {
        this.stopAmbience();
      }
      return this.enabled;
    }

    setDucking(ducked) {
      this.isDucked = Boolean(ducked);
      if (!this.masterGain || !this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.isDucked ? 0.18 : 0.65, now, 0.1);
    }

    connectOutput(node, useReverb = true) {
      if (!this.masterGain) return;
      node.connect(this.masterGain);
      if (useReverb && this.reverbNode) {
        node.connect(this.reverbNode);
      }
    }

    createNoiseBuffer(seconds = 2) {
      const key = `${this.ctx.sampleRate}_${seconds}`;
      if (this.noiseBuffers[key]) return this.noiseBuffers[key];
      const rate = this.ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buffer = this.ctx.createBuffer(1, length, rate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
        data[i] *= 2.4;
      }
      this.noiseBuffers[key] = buffer;
      return buffer;
    }

    startAmbience(level = 1) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      if (this.isAmbienceActive) {
        if (this.ambienceLevel === level) return;
        this.stopAmbience();
      }

      this.isAmbienceActive = true;
      this.ambienceLevel = level;
      const presets = global.PORTRAIT_AUDIO_PRESETS || {
        droneFrequencies: [55, 82.41, 110.2],
        windFilterBaseHz: 320
      };

      const now = this.ctx.currentTime;
      const ambGain = this.ctx.createGain();
      ambGain.gain.setValueAtTime(0.001, now);
      ambGain.gain.exponentialRampToValueAtTime(0.22, now + 1.8);
      this.connectOutput(ambGain, true);
      this.ambienceNodes.push(ambGain);

      // Low ominous gallery drone
      presets.droneFrequencies.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq * (1 - (level - 1) * 0.03);
        g.gain.value = idx === 0 ? 0.24 : 0.07;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 190;

        osc.connect(filter);
        filter.connect(g);
        g.connect(ambGain);
        osc.start(now);
        this.ambienceNodes.push(osc);
      });

      // Distant howling wind loop
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.createNoiseBuffer(3.5);
      windSrc.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = presets.windFilterBaseHz;
      windFilter.Q.value = 3.2;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.11;
      lfoGain.gain.value = 135;
      lfo.connect(lfoGain);
      lfoGain.connect(windFilter.frequency);

      const windGain = this.ctx.createGain();
      windGain.gain.value = 0.16;

      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ambGain);
      windSrc.start(now);
      lfo.start(now);
      this.ambienceNodes.push(windSrc, lfo);

      // Periodic subtle wooden creaks & unintelligible whisper swells
      const scheduleCreak = () => {
        if (!this.isAmbienceActive || !this.enabled) return;
        const waitMs = 4500 + Math.random() * 6500;
        this.ambienceTimer = setTimeout(() => {
          if (!this.isAmbienceActive || !this.enabled) return;
          if (Math.random() < 0.6) this.playWoodenCreak();
          else this.playWhisperSwell(0.11);
          scheduleCreak();
        }, waitMs);
      };
      scheduleCreak();
    }

    stopAmbience() {
      this.isAmbienceActive = false;
      this.ambienceLevel = 0;
      if (this.ambienceTimer) {
        clearTimeout(this.ambienceTimer);
        this.ambienceTimer = null;
      }
      if (!this.ctx) {
        this.ambienceNodes = [];
        return;
      }
      for (const node of this.ambienceNodes) {
        try {
          if (typeof node.stop === 'function') node.stop();
          node.disconnect();
        } catch (e) {
          // Ignore already-stopped nodes
        }
      }
      this.ambienceNodes = [];
    }

    playWoodenCreak() {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      const base = 95 + Math.random() * 55;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.62, now + 0.45);

      filter.type = 'bandpass';
      filter.frequency.value = 460;
      filter.Q.value = 7;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      osc.connect(filter);
      filter.connect(gain);
      this.connectOutput(gain, true);
      osc.start(now);
      osc.stop(now + 0.5);
    }

    playWhisperSwell(intensity = 0.16) {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(1.8);

      const f1 = this.ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(950, now);
      f1.frequency.linearRampToValueAtTime(1650, now + 0.7);
      f1.frequency.linearRampToValueAtTime(780, now + 1.5);
      f1.Q.value = 6.5;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(intensity, now + 0.55);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.6);

      src.connect(f1);
      f1.connect(g);
      this.connectOutput(g, true);
      src.start(now);
      src.stop(now + 1.65);
    }

    playObservationStart() {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      const notes = (global.PORTRAIT_AUDIO_PRESETS && global.PORTRAIT_AUDIO_PRESETS.observationChord) || [146.83, 220, 261.63];
      const now = this.ctx.currentTime;
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = now + idx * 0.07;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
        osc.connect(g);
        this.connectOutput(g, true);
        osc.start(t);
        osc.stop(t + 1.55);
      });
    }

    playLookAwayTransition() {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // Sub-bass horror drop
      const sub = this.ctx.createOscillator();
      const subG = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(125, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 1.1);
      subG.gain.setValueAtTime(0.001, now);
      subG.gain.linearRampToValueAtTime(0.32, now + 0.08);
      subG.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
      sub.connect(subG);
      this.connectOutput(subG, true);
      sub.start(now);
      sub.stop(now + 1.35);

      // Eerie dissonant look-away chord from presets
      const chord = (global.PORTRAIT_AUDIO_PRESETS && global.PORTRAIT_AUDIO_PRESETS.lookAwayChord) || [73.42, 110, 138.59];
      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const t = now + idx * 0.05;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.055, t + 0.15);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
        osc.connect(g);
        this.connectOutput(g, true);
        osc.start(t);
        osc.stop(t + 1.5);
      });

      this.playWhisperSwell(0.22);
    }

    playReobservationStart() {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(196, now);
      osc.frequency.exponentialRampToValueAtTime(146.83, now + 0.8);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(g);
      this.connectOutput(g, true);
      osc.start(now);
      osc.stop(now + 0.95);
    }

    playSelect(selected) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(selected ? 420 : 290, now);
      osc.frequency.exponentialRampToValueAtTime(selected ? 540 : 210, now + 0.09);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      this.connectOutput(g, false);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playTimerWarning() {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      // Soft double heartbeat / clock tick
      [0, 0.16].forEach((offset, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 78 : 64, now + offset);
        osc.frequency.exponentialRampToValueAtTime(38, now + offset + 0.11);
        g.gain.setValueAtTime(0.16, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
        osc.connect(g);
        this.connectOutput(g, false);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      });
    }

    playCorrect() {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      const notes = (global.PORTRAIT_AUDIO_PRESETS && global.PORTRAIT_AUDIO_PRESETS.correctNotes) || [523.25, 659.25, 783.99];
      const now = this.ctx.currentTime;
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        const t = now + idx * 0.08;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        osc.connect(g);
        this.connectOutput(g, true);
        osc.start(t);
        osc.stop(t + 0.75);
      });
    }

    playIncorrect() {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      const notes = (global.PORTRAIT_AUDIO_PRESETS && global.PORTRAIT_AUDIO_PRESETS.incorrectNotes) || [130.81, 138.59];
      const now = this.ctx.currentTime;
      notes.forEach((f) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 340;
        g.gain.setValueAtTime(0.1, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(filter);
        filter.connect(g);
        this.connectOutput(g, true);
        osc.start(now);
        osc.stop(now + 0.6);
      });
    }

    playVictory(isFinal = false) {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      const notes = (global.PORTRAIT_AUDIO_PRESETS && global.PORTRAIT_AUDIO_PRESETS.victoryChord) || [196, 246.94, 293.66, 392, 587.33];
      const now = this.ctx.currentTime;
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = isFinal ? 'triangle' : 'sine';
        osc.frequency.value = f;
        const t = now + idx * 0.11;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.12, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
        osc.connect(g);
        this.connectOutput(g, true);
        osc.start(t);
        osc.stop(t + 2.3);
      });
    }

    playGameOver() {
      if (!this.enabled) return;
      this.unlock();
      if (!this.ctx) return;
      const notes = (global.PORTRAIT_AUDIO_PRESETS && global.PORTRAIT_AUDIO_PRESETS.gameOverChord) || [98, 103.83, 146.83];
      const now = this.ctx.currentTime;
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 380;
        const t = now + idx * 0.12;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.13, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, t + 2.0);
        osc.connect(filter);
        filter.connect(g);
        this.connectOutput(g, true);
        osc.start(t);
        osc.stop(t + 2.1);
      });
    }
  }

  global.SoundEngine = new SoundEngine();
})(window);
