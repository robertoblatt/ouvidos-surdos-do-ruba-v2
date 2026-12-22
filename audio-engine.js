class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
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
    this.isPlaying = false;
    this.sourceType = 'pink';
    this.volume = 0.5;

    // Estados de processamento
    this.labBand = 'full';       // 'full' | 'low' | 'mid' | 'high'
    this.regionEq = { region: 'none', gainDb: 0 }; // Seção 2 (Boost/Cut por região)
    this.compareMode = 'A';      // 'A' | 'B'
    this.eqFreq = 1000;
    this.eqGainDb = 6;
    this.eqQ = 1.4;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      // Filtros de isolamento (Seção 1: Passa-graves / Passa-médios / Passa-agudos)
      this.labFilterLow = this.ctx.createBiquadFilter();
      this.labFilterHigh = this.ctx.createBiquadFilter();

      // Filtros de região com música inteira (Seção 2: Boost / Cut)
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

      // Filtro de pico pontual (Seção 3 & Teste de Percepção: Peaking)
      this.testFilter = this.ctx.createBiquadFilter();
      this.testFilter.type = 'peaking';
      this.testFilter.Q.value = this.eqQ;

      this.labGain = this.ctx.createGain();
      this.masterGain = this.ctx.createGain();
      this.updateMasterGain();

      // Cadeia de áudio
      this.labFilterLow.connect(this.labFilterHigh);
      this.labFilterHigh.connect(this.shelfLow);
      this.shelfLow.connect(this.midPeak);
      this.midPeak.connect(this.shelfHigh);
      this.shelfHigh.connect(this.testFilter);
      this.testFilter.connect(this.labGain);
      this.labGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyLabBand(this.labBand);
      this.applyRegionEQ(this.regionEq.region, this.regionEq.gainDb);
      this.applyCompareMode(this.compareMode);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  createPinkNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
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
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  updateMasterGain() {
    if (!this.masterGain || !this.ctx) return;
    const effective = Math.pow(this.volume, 2) * 0.9;
    this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.02);
  }

  setVolume(percent) {
    this.volume = Math.max(0, Math.min(1, percent / 100));
    this.updateMasterGain();
  }

  applyLabBand(band) {
    this.labBand = band;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (band === 'low') {
      this.labFilterLow.type = 'lowpass';
      this.labFilterLow.frequency.setTargetAtTime(250, now, 0.02);
      this.labFilterHigh.type = 'allpass';
      this.labGain.gain.setTargetAtTime(1.45, now, 0.02);
    } else if (band === 'mid') {
      this.labFilterLow.type = 'highpass';
      this.labFilterLow.frequency.setTargetAtTime(250, now, 0.02);
      this.labFilterHigh.type = 'lowpass';
      this.labFilterHigh.frequency.setTargetAtTime(3000, now, 0.02);
      this.labGain.gain.setTargetAtTime(1.05, now, 0.02);
    } else if (band === 'high') {
      this.labFilterLow.type = 'highpass';
      this.labFilterLow.frequency.setTargetAtTime(3000, now, 0.02);
      this.labFilterHigh.type = 'allpass';
      this.labGain.gain.setTargetAtTime(1.2, now, 0.02);
    } else {
      this.labFilterLow.type = 'allpass';
      this.labFilterHigh.type = 'allpass';
      this.labGain.gain.setTargetAtTime(1.0, now, 0.02);
    }
  }

  applyRegionEQ(region, gainDb) {
    this.regionEq = { region, gainDb };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.shelfLow.gain.setTargetAtTime(region === 'low' ? gainDb : 0, now, 0.02);
    this.midPeak.gain.setTargetAtTime(region === 'mid' ? gainDb : 0, now, 0.02);
    this.shelfHigh.gain.setTargetAtTime(region === 'high' ? gainDb : 0, now, 0.02);
  }

  resetAllFilters() {
    this.applyLabBand('full');
    this.applyRegionEQ('none', 0);
    this.applyCompareMode('A');
  }

  setTestEQ(freq, gainDb) {
    this.eqFreq = freq;
    this.eqGainDb = gainDb;
    this.applyCompareMode(this.compareMode);
  }

  applyCompareMode(mode) {
    this.compareMode = mode;
    if (!this.testFilter || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.testFilter.type = 'peaking';
    this.testFilter.frequency.setTargetAtTime(this.eqFreq, now, 0.02);
    this.testFilter.gain.setTargetAtTime(mode === 'B' ? this.eqGainDb : 0, now, 0.02);
  }

  async loadUrl(url) {
    this.ensureContext();
    if (this.urlCache[url]) {
      this.audioBuffer = this.urlCache[url];
    } else {
      const res = await fetch(url);
      if (!res.ok) throw new Error('Falha ao carregar áudio: ' + url);
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr);
      this.urlCache[url] = decoded;
      this.audioBuffer = decoded;
    }
    this.sourceType = 'buffer';
    if (this.isPlaying) this.start();
  }

  async loadFile(file) {
    this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    this.audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.sourceType = 'buffer';
    if (this.isPlaying) this.start();
  }

  start() {
    this.ensureContext();
    this.stop();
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
  }

  stop() {
    if (this.sourceNode) {
      try { this.sourceNode.stop(); } catch (e) {}
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    this.isPlaying = false;
  }
}

window.rubaAudio = new RubaAudioEngine();
