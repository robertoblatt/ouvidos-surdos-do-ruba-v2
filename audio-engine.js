class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.limiter = null;
    this.labGain = null;
    this.labFilterLow = null;
    this.labFilterHigh = null;
    this.shelfLow = null;
    this.midPeak = null;
    this.shelfHigh = null;
    this.testFilter = null;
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
    this.labBand = 'full';                         // 'full' | 'low' | 'mid' | 'high'
    this.regionEq = { region: 'none', gainDb: 0 }; // Boost / Cut por região
    this.compareMode = 'A';                        // 'A' | 'B'
    this.eqFreq = 1000;
    this.eqGainDb = 6;
    this.eqQ = 1.4;
  }

  async ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      // Filtros de isolamento (Passa-graves / Passa-médios / Passa-agudos)
      this.labFilterLow = this.ctx.createBiquadFilter();
      this.labFilterHigh = this.ctx.createBiquadFilter();

      // Filtros de região com música inteira (Boost / Cut)
      this.shelfLow = this.ctx.createBiquadFilter();
      this.shelfLow.type = 'lowshelf';
      this.shelfLow.frequency.value = 250;

      this.midPeak = this.ctx.createBiquadFilter();
      this.midPeak.type = 'peaking';
      this.midPeak.frequency.value = 1000;
      this.midPeak.Q.value = 0.7;

      this.shelfHigh = this.ctx.createBiquadFilter();
      this.shelfHigh.type = 'highshelf';
      this.shelfHigh.frequency.value = 3000;

      // Filtro de pico pontual (Peaking)
      this.testFilter = this.ctx.createBiquadFilter();
      this.testFilter.type = 'peaking';
      this.testFilter.Q.value = this.eqQ;

      this.labGain = this.ctx.createGain();

      // Limiter de segurança antes do volume final
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -1.5;
      this.limiter.knee.value = 6;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.12;

      this.masterGain = this.ctx.createGain();
      this.updateMasterGain();

      // Cadeia de áudio
      this.labFilterLow.connect(this.labFilterHigh);
      this.labFilterHigh.connect(this.shelfLow);
      this.shelfLow.connect(this.midPeak);
      this.midPeak.connect(this.shelfHigh);
      this.shelfHigh.connect(this.testFilter);
      this.testFilter.connect(this.labGain);
      this.labGain.connect(this.limiter);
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
    const length = sampleRate * 5;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const output = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  updateMasterGain() {
    if (!this.masterGain || !this.ctx) return;
    const effective = Math.pow(this.volume, 1.6) * 0.9;
    this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.015);
  }

  setVolume(percent) {
    this.volume = Math.max(0, Math.min(1, Number(percent) / 100));
    this.updateMasterGain();
  }

  applyLabBand(band) {
    this.labBand = band;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (band === 'low') {
      this.labFilterLow.type = 'lowpass';
      this.labFilterLow.frequency.setTargetAtTime(250, now, 0.015);
      this.labFilterHigh.type = 'allpass';
      this.labGain.gain.setTargetAtTime(1.4, now, 0.015);
    } else if (band === 'mid') {
      this.labFilterLow.type = 'highpass';
      this.labFilterLow.frequency.setTargetAtTime(250, now, 0.015);
      this.labFilterHigh.type = 'lowpass';
      this.labFilterHigh.frequency.setTargetAtTime(3000, now, 0.015);
      this.labGain.gain.setTargetAtTime(1.05, now, 0.015);
    } else if (band === 'high') {
      this.labFilterLow.type = 'highpass';
      this.labFilterLow.frequency.setTargetAtTime(3000, now, 0.015);
      this.labFilterHigh.type = 'allpass';
      this.labGain.gain.setTargetAtTime(1.18, now, 0.015);
    } else {
      this.labFilterLow.type = 'allpass';
      this.labFilterHigh.type = 'allpass';
      this.labGain.gain.setTargetAtTime(1.0, now, 0.015);
    }
  }

  applyRegionEQ(region, gainDb) {
    const safeGain = Number(gainDb) || 0;
    this.regionEq = { region, gainDb: safeGain };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.shelfLow.gain.setTargetAtTime(region === 'low' ? safeGain : 0, now, 0.015);
    this.midPeak.gain.setTargetAtTime(region === 'mid' ? safeGain : 0, now, 0.015);
    this.shelfHigh.gain.setTargetAtTime(region === 'high' ? safeGain : 0, now, 0.015);
  }

  resetAllFilters() {
    this.applyLabBand('full');
    this.applyRegionEQ('none', 0);
    this.applyCompareMode('A');
  }

  setTestEQ(freq, gainDb, q) {
    const parsedFreq = Number(freq);
    const parsedGain = Number(gainDb);
    this.eqFreq = Number.isFinite(parsedFreq) && parsedFreq > 0 ? parsedFreq : 1000;
    this.eqGainDb = Number.isFinite(parsedGain) ? parsedGain : 0;
    if (q !== undefined && q !== null && Number.isFinite(Number(q))) {
      this.eqQ = Math.max(0.3, Math.min(18, Number(q)));
    }
    this.applyCompareMode(this.compareMode);
  }

  applyCompareMode(mode) {
    this.compareMode = mode === 'B' ? 'B' : 'A';
    if (!this.testFilter || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.testFilter.type = 'peaking';
    this.testFilter.Q.setTargetAtTime(this.eqQ, now, 0.015);
    this.testFilter.frequency.setTargetAtTime(this.eqFreq, now, 0.015);
    this.testFilter.gain.setTargetAtTime(this.compareMode === 'B' ? this.eqGainDb : 0, now, 0.015);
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
      src.connect(this.labFilterLow);
      src.start(0);

      this.sourceNode = src;
      this.isPlaying = true;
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
