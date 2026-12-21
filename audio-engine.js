/**
 * Ouvidos Surdos do Ruba v2 - Motor de Áudio (Web Audio API / DSP)
 * Zero dependências externas, 100% nativo.
 */

class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.mode = 'original'; // 'original' | 'colorido'
    this.sourceType = 'piano'; // 'piano' | 'guitarra' | 'violao' | 'file'

    // Nós do barramento
    this.inputBus = null;
    this.dryGain = null;
    this.wetGain = null;
    this.filterNode = null;
    this.compGain = null;
    this.masterGain = null;

    // Estado do filtro atual
    this.currentFilter = {
      type: 'peaking',
      frequency: 1000,
      gain: 0,
      Q: 1.4,
      compDb: 0,
      label: 'Flat'
    };

    // Estado de playback
    this.loopTimer = null;
    this.stepIndex = 0;
    this.uploadedBuffer = null;
    this.fileSourceNode = null;
    this.uploadedFileName = '';
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.inputBus = this.ctx.createGain();
      this.inputBus.gain.value = 0.85;

      // Caminho A (Original / Bypass limpo)
      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1;

      // Caminho B (Colorido: BiquadFilterNode + GainNode de compensação)
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = this.currentFilter.type;
      this.filterNode.frequency.value = this.currentFilter.frequency;
      this.filterNode.gain.value = this.currentFilter.gain;
      this.filterNode.Q.value = this.currentFilter.Q;

      this.compGain = this.ctx.createGain();
      this.compGain.gain.value = this.dbToGain(this.currentFilter.compDb);

      this.wetGain = this.ctx.createGain();
      this.wetGain.gain.value = 0;

      // Master
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;

      // Roteamento
      this.inputBus.connect(this.dryGain);
      this.dryGain.connect(this.masterGain);

      this.inputBus.connect(this.filterNode);
      this.filterNode.connect(this.compGain);
      this.compGain.connect(this.wetGain);
      this.wetGain.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  dbToGain(db) {
    return Math.pow(10, db / 20);
  }

  setFilter(filterSpec) {
    this.currentFilter = { ...filterSpec };
    if (this.ctx && this.filterNode && this.compGain) {
      const now = this.ctx.currentTime;
      this.filterNode.type = filterSpec.type;
      this.filterNode.frequency.setTargetAtTime(filterSpec.frequency, now, 0.01);
      this.filterNode.gain.setTargetAtTime(filterSpec.gain, now, 0.01);
      this.filterNode.Q.setTargetAtTime(filterSpec.Q, now, 0.01);
      this.compGain.gain.setTargetAtTime(this.dbToGain(filterSpec.compDb || 0), now, 0.01);
    }
  }

  setMode(mode) {
    this.mode = mode === 'colorido' ? 'colorido' : 'original';
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const tc = 0.01; // 10 ms suave para evitar clicks
    if (this.mode === 'colorido') {
      this.dryGain.gain.setTargetAtTime(0, now, tc);
      this.wetGain.gain.setTargetAtTime(1, now, tc);
    } else {
      this.dryGain.gain.setTargetAtTime(1, now, tc);
      this.wetGain.gain.setTargetAtTime(0, now, tc);
    }
  }

  async loadAudioFile(file) {
    this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    this.uploadedBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.uploadedFileName = file.name;
    this.sourceType = 'file';
    if (this.isPlaying) {
      this.stop();
      this.play();
    }
    return {
      name: file.name,
      duration: this.uploadedBuffer.duration
    };
  }

  setSourceType(type) {
    this.sourceType = type;
    if (this.isPlaying) {
      this.stop();
      this.play();
    }
  }

  play() {
    this.ensureContext();
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.setMode(this.mode);

    if (this.sourceType === 'file' && this.uploadedBuffer) {
      this.startFileLoop();
    } else {
      this.stepIndex = 0;
      this.startSynthLoop();
    }
  }

  stop() {
    this.isPlaying = false;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.fileSourceNode) {
      try {
        this.fileSourceNode.stop();
        this.fileSourceNode.disconnect();
      } catch (_) {}
      this.fileSourceNode = null;
    }
  }

  startFileLoop() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.uploadedBuffer;
    src.loop = true;
    src.connect(this.inputBus);
    src.start(0);
    this.fileSourceNode = src;
  }

  startSynthLoop() {
    const chords = [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 196.0, 246.94, 329.63]  // Em7
    ];

    const triggerStep = () => {
      if (!this.isPlaying || !this.ctx) return;
      const chord = chords[this.stepIndex % chords.length];
      const now = this.ctx.currentTime;

      if (this.sourceType === 'piano') {
        this.playPianoChord(this.ctx, this.inputBus, chord, now, 1.4);
      } else if (this.sourceType === 'guitarra') {
        this.playGuitarChord(this.ctx, this.inputBus, chord, now, 1.2);
      } else {
        this.playAcousticChord(this.ctx, this.inputBus, chord, now, 1.35);
      }
      this.stepIndex++;
    };

    triggerStep();
    this.loopTimer = setInterval(triggerStep, 1250);
  }

  // Sintetizador simples de Piano (harmônicos suaves + envelope percussivo)
  playPianoChord(ctx, dest, freqs, startTime, duration) {
    freqs.forEach((f, idx) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const env = ctx.createGain();
      const lp = ctx.createBiquadFilter();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(f, startTime);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(f * 2, startTime);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, startTime);
      lp.frequency.exponentialRampToValueAtTime(750, startTime + duration);

      const peak = 0.14;
      const t = startTime + idx * 0.025;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(env);
      env.connect(dest);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + duration + 0.05);
      osc2.stop(t + duration + 0.05);
    });
  }

  // Sintetizador simples de Guitarra (dente de serra filtrado)
  playGuitarChord(ctx, dest, freqs, startTime, duration) {
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const lp = ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, startTime);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, startTime);
      lp.frequency.exponentialRampToValueAtTime(520, startTime + duration * 0.8);
      lp.Q.value = 1.8;

      const t = startTime + idx * 0.035;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.09, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(lp);
      lp.connect(env);
      env.connect(dest);

      osc.start(t);
      osc.stop(t + duration + 0.05);
    });
  }

  // Sintetizador simples de Violão (dedilhado rápido com corpo médio)
  playAcousticChord(ctx, dest, freqs, startTime, duration) {
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      const bp = ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, startTime);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f * 2.2, startTime);
      bp.Q.value = 0.7;

      const t = startTime + idx * 0.06;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.18, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(bp);
      bp.connect(env);
      env.connect(dest);

      osc.start(t);
      osc.stop(t + duration + 0.05);
    });
  }

  // Resposta em frequência real (20 Hz a 20 kHz)
  getFrequencyResponseCurve(numPoints = 256) {
    this.ensureContext();
    const freqs = new Float32Array(numPoints);
    const mag = new Float32Array(numPoints);
    const phase = new Float32Array(numPoints);

    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);
    for (let i = 0; i < numPoints; i++) {
      const frac = i / (numPoints - 1);
      freqs[i] = Math.pow(10, minLog + frac * (maxLog - minLog));
    }

    const tempFilter = this.ctx.createBiquadFilter();
    tempFilter.type = this.currentFilter.type;
    tempFilter.frequency.value = this.currentFilter.frequency;
    tempFilter.gain.value = this.currentFilter.gain;
    tempFilter.Q.value = this.currentFilter.Q;
    tempFilter.getFrequencyResponse(freqs, mag, phase);

    const dbValues = new Float32Array(numPoints);
    for (let i = 0; i < numPoints; i++) {
      dbValues[i] = 20 * Math.log10(Math.max(mag[i], 0.00001));
    }
    return { freqs, dbValues };
  }

  // Exportação Offline A/B em WAV puro
  async exportWavPair() {
    this.ensureContext();
    const sampleRate = 44100;
    const duration = this.sourceType === 'file' && this.uploadedBuffer
      ? Math.min(this.uploadedBuffer.duration, 10)
      : 5.0;

    const origBuffer = await this.renderOffline(sampleRate, duration, false);
    const colBuffer = await this.renderOffline(sampleRate, duration, true);

    this.downloadBlob(this.audioBufferToWavBlob(origBuffer), 'original.wav');
    this.downloadBlob(this.audioBufferToWavBlob(colBuffer), 'colorido.wav');
  }

  async renderOffline(sampleRate, duration, withFilter) {
    const length = Math.ceil(sampleRate * duration);
    const offline = new OfflineAudioContext(2, length, sampleRate);
    const bus = offline.createGain();
    bus.gain.value = 0.85;

    if (withFilter) {
      const f = offline.createBiquadFilter();
      f.type = this.currentFilter.type;
      f.frequency.value = this.currentFilter.frequency;
      f.gain.value = this.currentFilter.gain;
      f.Q.value = this.currentFilter.Q;

      const cg = offline.createGain();
      cg.gain.value = this.dbToGain(this.currentFilter.compDb || 0);

      bus.connect(f);
      f.connect(cg);
      cg.connect(offline.destination);
    } else {
      bus.connect(offline.destination);
    }

    if (this.sourceType === 'file' && this.uploadedBuffer) {
      const src = offline.createBufferSource();
      src.buffer = this.uploadedBuffer;
      src.loop = true;
      src.connect(bus);
      src.start(0);
    } else {
      const chords = [
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0],
        [164.81, 196.0, 246.94, 329.63]
      ];
      let step = 0;
      for (let t = 0; t < duration; t += 1.25) {
        const chord = chords[step % chords.length];
        if (this.sourceType === 'piano') {
          this.playPianoChord(offline, bus, chord, t, 1.35);
        } else if (this.sourceType === 'guitarra') {
          this.playGuitarChord(offline, bus, chord, t, 1.2);
        } else {
          this.playAcousticChord(offline, bus, chord, t, 1.3);
        }
        step++;
      }
    }

    return await offline.startRendering();
  }

  audioBufferToWavBlob(buffer) {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const numFrames = buffer.length;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataSize = numFrames * blockAlign;
    const arrayBuffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(arrayBuffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const channels = [];
    for (let c = 0; c < numChannels; c++) {
      channels.push(buffer.getChannelData(c));
    }

    let offset = 44;
    for (let i = 0; i < numFrames; i++) {
      for (let c = 0; c < numChannels; c++) {
        const sample = Math.max(-1, Math.min(1, channels[c][i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }

    return new Blob([arrayBuffer], { type: 'audio/wav' });
  }

  downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

window.rubaAudio = new RubaAudioEngine();
