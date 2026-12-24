class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.inputBus = null;
    this.masterGain = null;
    this.trimGain = null;
    this.limiter = null;

    // 1.1 Isolamento (cascata 24 dB/oct para corte mais fiel)
    this.labLowA = null;
    this.labLowB = null;
    this.labHighA = null;
    this.labHighB = null;
    this.labGain = null;

    // 1.2 Ganho regional (Shelf / Bell largo)
    this.shelfLow = null;
    this.midPeak = null;
    this.shelfHigh = null;
    this.regionTrim = null;

    // 1.3 / 2.x EQ Paramétrico (Peak / Dip)
    this.testFilter = null;
    this.abTrim = null;

    // Fontes e cache
    this.sourceNode = null;
    this.audioBuffer = null;
    this.pinkBuffer = null;
    this.urlCache = {};
    this.cacheOrder = [];
    this.maxCacheEntries = 6;
    this.loadToken = 0;
    this.activeFetchController = null;
    this.isPlaying = false;
    this.sourceType = 'pink';
    this.volume = 0.5;

    // Estados de processamento
    this.labBand = 'full';                          // 'full' | 'low' | 'mid' | 'high'
    this.regionEq = { region: 'none', gainDb: 0 };  // 'none' | 'low' | 'mid' | 'high'
    this.compareMode = 'A';                         // 'A' | 'B'
    this.eqFreq = 1000;
    this.eqGainDb = 6;
    this.eqQ = 1.4;
  }

  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  smoothParam(param, targetValue, timeConstant = 0.018) {
    if (!param || !this.ctx) return;
    const now = this.ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(targetValue, now, timeConstant);
  }

  makeFilter(type, freq = 1000, q = 0.707, gain = 0) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.gain.value = gain;
    return f;
  }

  async ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.inputBus = this.ctx.createGain();
      this.inputBus.gain.value = 1.0;

      // 1.1 Filtros de isolamento (2 estágios = ~24 dB/oitava)
      this.labLowA = this.makeFilter('allpass', 250, 0.707);
      this.labLowB = this.makeFilter('allpass', 250, 0.707);
      this.labHighA = this.makeFilter('allpass', 3000, 0.707);
      this.labHighB = this.makeFilter('allpass', 3000, 0.707);
      this.labGain = this.ctx.createGain();

      // 1.2 Ganho regional
      this.shelfLow = this.makeFilter('lowshelf', 250, 0.707, 0);
      this.midPeak = this.makeFilter('peaking', 1000, 0.65, 0);
      this.shelfHigh = this.makeFilter('highshelf', 3000, 0.707, 0);
      this.regionTrim = this.ctx.createGain();

      // 1.3 / 2.x EQ Paramétrico (A/B)
      this.testFilter = this.makeFilter('peaking', this.eqFreq, this.eqQ, 0);
      this.abTrim = this.ctx.createGain();

      // Trim de segurança + Limiter
      this.trimGain = this.ctx.createGain();
      this.trimGain.gain.value = 0.92;

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -1.2;
      this.limiter.knee.value = 4;
      this.limiter.ratio.value = 16;
      this.limiter.attack.value = 0.002;
      this.limiter.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.updateMasterGain();

      // Cadeia DSP serial
      this.inputBus.connect(this.labLowA);
      this.labLowA.connect(this.labLowB);
      this.labLowB.connect(this.labHighA);
      this.labHighA.connect(this.labHighB);
      this.labHighB.connect(this.labGain);

      this.labGain.connect(this.shelfLow);
      this.shelfLow.connect(this.midPeak);
      this.midPeak.connect(this.shelfHigh);
      this.shelfHigh.connect(this.regionTrim);

      this.regionTrim.connect(this.testFilter);
      this.testFilter.connect(this.abTrim);
      this.abTrim.connect(this.trimGain);

      this.trimGain.connect(this.limiter);
      this.limiter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyLabBand(this.labBand);
      this.applyRegionEQ(this.regionEq.region, this.regionEq.gainDb);
      this.applyCompareMode(this.compareMode);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  createPinkNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 6;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const output = buffer.getChannelData(0);

    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let sumSq = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
      output[i] = sample;
      sumSq += sample * sample;
    }

    // Normalização suave para RMS estável (~ -18 dBFS equivalente)
    const rms = Math.sqrt(sumSq / length) || 1;
    const targetRms = 0.12;
    const scale = this.clamp(targetRms / rms, 0.5, 2.0);
    for (let i = 0; i < length; i++) {
      output[i] = this.clamp(output[i] * scale, -0.95, 0.95);
    }

    return buffer;
  }

  updateMasterGain() {
    if (!this.masterGain || !this.ctx) return;
    // Curva perceptual suave para controle de volume em fones e caixas
    const effective = Math.pow(this.volume, 1.55) * 0.92;
    this.smoothParam(this.masterGain.gain, effective, 0.015);
  }

  setVolume(percent) {
    this.volume = this.clamp(Number(percent) / 100, 0, 1);
    this.updateMasterGain();
  }

  applyLabBand(band) {
    this.labBand = ['full', 'low', 'mid', 'high'].includes(band) ? band : 'full';
    if (!this.ctx) return;

    const tc = 0.018;
    if (this.labBand === 'low') {
      this.labLowA.type = 'lowpass';
      this.labLowB.type = 'lowpass';
      this.smoothParam(this.labLowA.frequency, 250, tc);
      this.smoothParam(this.labLowB.frequency, 250, tc);
      this.smoothParam(this.labLowA.Q, 0.707, tc);
      this.smoothParam(this.labLowB.Q, 0.707, tc);

      this.labHighA.type = 'allpass';
      this.labHighB.type = 'allpass';
      this.smoothParam(this.labGain.gain, 1.18, tc);
    } else if (this.labBand === 'mid') {
      this.labLowA.type = 'highpass';
      this.labLowB.type = 'highpass';
      this.smoothParam(this.labLowA.frequency, 250, tc);
      this.smoothParam(this.labLowB.frequency, 250, tc);
      this.smoothParam(this.labLowA.Q, 0.707, tc);
      this.smoothParam(this.labLowB.Q, 0.707, tc);

      this.labHighA.type = 'lowpass';
      this.labHighB.type = 'lowpass';
      this.smoothParam(this.labHighA.frequency, 3000, tc);
      this.smoothParam(this.labHighB.frequency, 3000, tc);
      this.smoothParam(this.labHighA.Q, 0.707, tc);
      this.smoothParam(this.labHighB.Q, 0.707, tc);

      this.smoothParam(this.labGain.gain, 1.06, tc);
    } else if (this.labBand === 'high') {
      this.labLowA.type = 'allpass';
      this.labLowB.type = 'allpass';

      this.labHighA.type = 'highpass';
      this.labHighB.type = 'highpass';
      this.smoothParam(this.labHighA.frequency, 3000, tc);
      this.smoothParam(this.labHighB.frequency, 3000, tc);
      this.smoothParam(this.labHighA.Q, 0.707, tc);
      this.smoothParam(this.labHighB.Q, 0.707, tc);

      this.smoothParam(this.labGain.gain, 1.15, tc);
    } else {
      this.labLowA.type = 'allpass';
      this.labLowB.type = 'allpass';
      this.labHighA.type = 'allpass';
      this.labHighB.type = 'allpass';
      this.smoothParam(this.labGain.gain, 1.0, tc);
    }
  }

  applyRegionEQ(region, gainDb) {
    const validRegion = ['none', 'low', 'mid', 'high'].includes(region) ? region : 'none';
    const safeGain = this.clamp(Number(gainDb) || 0, -12, 12);
    this.regionEq = { region: validRegion, gainDb: safeGain };
    if (!this.ctx) return;

    const tc = 0.018;
    const lowGain = validRegion === 'low' ? safeGain : 0;
    const midGain = validRegion === 'mid' ? safeGain : 0;
    const highGain = validRegion === 'high' ? safeGain : 0;

    this.smoothParam(this.shelfLow.gain, lowGain, tc);
    this.smoothParam(this.midPeak.gain, midGain, tc);
    this.smoothParam(this.shelfHigh.gain, highGain, tc);

    // Compensação leve para não inflar o A/B em boosts grandes
    const maxAbs = Math.max(Math.abs(lowGain), Math.abs(midGain), Math.abs(highGain));
    const trimDb = maxAbs > 0 ? -Math.min(2.5, maxAbs * 0.22) : 0;
    this.smoothParam(this.regionTrim.gain, Math.pow(10, trimDb / 20), tc);
  }

  resetAllFilters() {
    this.applyLabBand('full');
    this.applyRegionEQ('none', 0);
    this.applyCompareMode('A');
  }

  setTestEQ(freq, gainDb, q) {
    const parsedFreq = Number(freq);
    const parsedGain = Number(gainDb);
    this.eqFreq = Number.isFinite(parsedFreq)
      ? this.clamp(parsedFreq, 20, 20000)
      : 1000;
    this.eqGainDb = Number.isFinite(parsedGain)
      ? this.clamp(parsedGain, -15, 15)
      : 0;
    if (q !== undefined && q !== null && Number.isFinite(Number(q))) {
      this.eqQ = this.clamp(Number(q), 0.3, 18);
    }
    this.applyCompareMode(this.compareMode);
  }

  applyCompareMode(mode) {
    this.compareMode = mode === 'B' ? 'B' : 'A';
    if (!this.testFilter || !this.ctx) return;

    const tc = 0.015;
    const activeGain = this.compareMode === 'B' ? this.eqGainDb : 0;

    this.testFilter.type = 'peaking';
    this.smoothParam(this.testFilter.frequency, this.eqFreq, tc);
    this.smoothParam(this.testFilter.Q, this.eqQ, tc);
    this.smoothParam(this.testFilter.gain, activeGain, tc);

    // Pequena compensação em boosts estreitos para manter a comparação honesta
    const trimDb = activeGain > 0 ? -Math.min(1.8, activeGain * 0.16) : 0;
    this.smoothParam(this.abTrim.gain, Math.pow(10, trimDb / 20), tc);
  }

  getFrequencyResponse(freqs) {
    if (!this.ctx || !this.testFilter || !Array.isArray(freqs) || !freqs.length) {
      return null;
    }
    const fArr = new Float32Array(freqs);
    const mag = new Float32Array(freqs.length);
    const phase = new Float32Array(freqs.length);
    const totalDb = new Float32Array(freqs.length);

    const nodes = [
      this.labLowA,
      this.labLowB,
      this.labHighA,
      this.labHighB,
      this.shelfLow,
      this.midPeak,
      this.shelfHigh,
      this.testFilter
    ].filter(Boolean);

    for (const node of nodes) {
      node.getFrequencyResponse(fArr, mag, phase);
      for (let i = 0; i < mag.length; i++) {
        totalDb[i] += 20 * Math.log10(Math.max(mag[i], 1e-6));
      }
    }
    return totalDb;
  }

  cacheAudioBuffer(url, decoded) {
    if (!this.urlCache[url]) {
      this.cacheOrder.push(url);
    }
    this.urlCache[url] = decoded;
    while (this.cacheOrder.length > this.maxCacheEntries) {
      const oldest = this.cacheOrder.shift();
      delete this.urlCache[oldest];
    }
  }

  decodeAudioSafe(arrayBuffer) {
    const copy = arrayBuffer.slice(0);
    return new Promise((resolve, reject) => {
      const p = this.ctx.decodeAudioData(copy, resolve, reject);
      if (p && typeof p.then === 'function') {
        p.then(resolve, reject);
      }
    });
  }

  async loadUrl(url) {
    const token = ++this.loadToken;
    if (this.activeFetchController) {
      this.activeFetchController.abort();
    }
    const controller = new AbortController();
    this.activeFetchController = controller;

    try {
      await this.ensureContext();
      let decoded = this.urlCache[url];
      if (!decoded) {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('Falha ao carregar áudio: ' + url);
        const arr = await res.arrayBuffer();
        if (token !== this.loadToken) return;
        decoded = await this.decodeAudioSafe(arr);
        if (token !== this.loadToken) return;
        this.cacheAudioBuffer(url, decoded);
      }
      this.audioBuffer = decoded;
      this.sourceType = 'buffer';
      if (this.isPlaying) {
        await this.start();
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      throw err;
    } finally {
      if (this.activeFetchController === controller) {
        this.activeFetchController = null;
      }
    }
  }

  async loadFile(file) {
    const token = ++this.loadToken;
    if (this.activeFetchController) {
      this.activeFetchController.abort();
      this.activeFetchController = null;
    }

    await this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    if (token !== this.loadToken) return;
    const decoded = await this.decodeAudioSafe(arrayBuffer);
    if (token !== this.loadToken) return;

    this.audioBuffer = decoded;
    this.sourceType = 'buffer';
    if (this.isPlaying) {
      await this.start();
    }
  }

  stopSourceOnly() {
    if (this.sourceNode) {
      try { this.sourceNode.stop(); } catch (e) {}
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
  }

  async start() {
    try {
      await this.ensureContext();
      this.stopSourceOnly();

      const src = this.ctx.createBufferSource();
      if (this.sourceType === 'buffer' && this.audioBuffer) {
        src.buffer = this.audioBuffer;
      } else {
        if (!this.pinkBuffer) this.pinkBuffer = this.createPinkNoiseBuffer();
        src.buffer = this.pinkBuffer;
      }
      src.loop = true;
      src.connect(this.inputBus);
      src.start(0);

      this.sourceNode = src;
      this.isPlaying = true;
      this.applyLabBand(this.labBand);
      this.applyRegionEQ(this.regionEq.region, this.regionEq.gainDb);
      this.applyCompareMode(this.compareMode);
      return true;
    } catch (err) {
      this.stopSourceOnly();
      this.isPlaying = false;
      return false;
    }
  }

  stop() {
    this.loadToken++;
    if (this.activeFetchController) {
      this.activeFetchController.abort();
      this.activeFetchController = null;
    }
    this.stopSourceOnly();
    this.isPlaying = false;
  }
}

window.rubaAudio = new RubaAudioEngine();
