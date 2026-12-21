/**
 * Ouvidos Surdos do Ruba v2 - Motor de Áudio v2.1 (Web Audio API / DSP)
 * Síntese física (Karplus-Strong) para violão/guitarra + piano aditivo + reverb de sala.
 */

class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.mode = 'original'; // 'original' | 'colorido'
    this.sourceType = 'piano'; // 'piano' | 'guitarra' | 'violao' | 'file'

    // Nós do barramento
    this.inputBus = null;
    this.reverbNode = null;
    this.reverbGain = null;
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

      // Reverb de sala sutil (aplicado apenas nos synths antes do A/B)
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createImpulseResponse(this.ctx, 1.4, 2.8);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.16;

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

      // Roteamento: inputBus -> (dryGain + filterNode/compGain/wetGain) -> master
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

  createImpulseResponse(ctx, duration, decay) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let c = 0; c < 2; c++) {
      const ch = impulse.getChannelData(c);
      for (let i = 0; i < length; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return impulse;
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
    const tc = 0.01;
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
    // Progressão mais musical (Am9 -> Fmaj7 -> G6 -> Em7)
    const chords = [
      [110.0, 220.0, 261.63, 329.63, 392.0, 493.88],
      [87.31, 174.61, 220.0, 261.63, 329.63, 440.0],
      [98.0, 196.0, 246.94, 293.66, 329.63, 392.0],
      [82.41, 164.81, 196.0, 246.94, 329.63, 392.0]
    ];

    const triggerStep = () => {
      if (!this.isPlaying || !this.ctx) return;
      const chord = chords[this.stepIndex % chords.length];
      const now = this.ctx.currentTime;

      const synthBus = this.ctx.createGain();
      synthBus.gain.value = 1.0;
      synthBus.connect(this.inputBus);
      synthBus.connect(this.reverbNode);
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.inputBus);

      if (this.sourceType === 'piano') {
        this.playPianoChord(this.ctx, synthBus, chord, now, 1.8);
      } else if (this.sourceType === 'guitarra') {
        this.playGuitarChord(this.ctx, synthBus, chord, now, 1.7);
      } else {
        this.playAcousticChord(this.ctx, synthBus, chord, now, 1.8);
      }
      this.stepIndex++;
    };

    triggerStep();
    this.loopTimer = setInterval(triggerStep, 1600);
  }

  // Gera buffer Karplus-Strong (corda real dedilhada/palhetada)
  createKarplusStrongBuffer(ctx, freq, duration, damping, brightness) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    const period = Math.max(2, Math.round(sampleRate / freq));
    const ring = new Float32Array(period);

    // Excitação inicial (ruído filtrado para simular palheta/unha)
    let last = 0;
    for (let i = 0; i < period; i++) {
      const white = Math.random() * 2 - 1;
      ring[i] = brightness * white + (1 - brightness) * last;
      last = ring[i];
    }

    let idx = 0;
    for (let i = 0; i < length; i++) {
      const cur = ring[idx];
      const next = ring[(idx + 1) % period];
      data[i] = cur;
      ring[idx] = damping * 0.5 * (cur + next);
      idx = (idx + 1) % period;
    }

    return buffer;
  }

  // Piano aditivo mais quente (múltiplos harmônicos + martelo sutil)
  playPianoChord(ctx, dest, freqs, startTime, duration) {
    freqs.forEach((f, idx) => {
      const t = startTime + idx * 0.018;
      const env = ctx.createGain();
      const lp = ctx.createBiquadFilter();

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.min(4500, f * 8), t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2), t + duration);

      const peak = idx === 0 ? 0.16 : 0.09;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak, t + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      const partials = [
        { mult: 1.0, amp: 1.0, type: 'triangle' },
        { mult: 2.001, amp: 0.45, type: 'sine' },
        { mult: 3.003, amp: 0.2, type: 'sine' },
        { mult: 4.006, amp: 0.08, type: 'sine' }
      ];

      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const pg = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(f * p.mult, t);
        pg.gain.value = p.amp;
        osc.connect(pg);
        pg.connect(lp);
        osc.start(t);
        osc.stop(t + duration + 0.05);
      });

      lp.connect(env);
      env.connect(dest);
    });
  }

  // Guitarra elétrica limpa/crunch leve via Karplus-Strong + cabinet filter
  playGuitarChord(ctx, dest, freqs, startTime, duration) {
    const cab = ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.value = 3400;
    cab.Q.value = 0.8;
    cab.connect(dest);

    freqs.forEach((f, idx) => {
      const t = startTime + idx * 0.025;
      const buf = this.createKarplusStrongBuffer(ctx, f, duration, 0.996, 0.65);
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const g = ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.22 : 0.14, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      src.connect(g);
      g.connect(cab);
      src.start(t);
    });
  }

  // Violão de aço/nylon via Karplus-Strong com corpo ressonante
  playAcousticChord(ctx, dest, freqs, startTime, duration) {
    const body = ctx.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 210;
    body.gain.value = 3.5;
    body.Q.value = 1.2;
    body.connect(dest);

    freqs.forEach((f, idx) => {
      const t = startTime + idx * 0.055;
      const buf = this.createKarplusStrongBuffer(ctx, f, duration, 0.994, 0.42);
      const src = ctx.createBufferSource();
      src.buffer = buf;

      const g = ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.26 : 0.17, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      src.connect(g);
      g.connect(body);
      src.start(t);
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
      : 6.4;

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
        [110.0, 220.0, 261.63, 329.63, 392.0, 493.88],
        [87.31, 174.61, 220.0, 261.63, 329.63, 440.0],
        [98.0, 196.0, 246.94, 293.66, 329.63, 392.0],
        [82.41, 164.81, 196.0, 246.94, 329.63, 392.0]
      ];
      let step = 0;
      for (let t = 0; t < duration; t += 1.6) {
        const chord = chords[step % chords.length];
        if (this.sourceType === 'piano') {
          this.playPianoChord(offline, bus, chord, t, 1.75);
        } else if (this.sourceType === 'guitarra') {
          this.playGuitarChord(offline, bus, chord, t, 1.65);
        } else {
          this.playAcousticChord(offline, bus, chord, t, 1.75);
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
    view.setUint16(20, 1, true);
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
