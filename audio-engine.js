/**
 * Ouvidos Surdos do Ruba v2 - audio-engine.js
 * A = Original (bypass real, 100% limpo, sem filtro)
 * B = Colorido (com filtro EQ aplicado)
 */

window.RUBA_PRESETS = [
  { id: 'jazz',     label: 'Jazz',       url: './jazz.mp3' },
  { id: 'piano',    label: 'Piano (C)',  url: './piano-C.wav' },
  { id: 'pop',      label: 'Pop',        url: './pop.mp3' },
  { id: 'rock',     label: 'Rock',       url: './rock.mp3' },
  { id: 'rock-pop', label: 'Rock / Pop', url: './rock-pop.mp3' }
];

class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.buffer = null;
    this.sourceNode = null;
    this.dryGain = null;    // A — Original (caminho limpo)
    this.wetGain = null;    // B — Colorido (caminho com EQ)
    this.filterNode = null;
    this.eqCompGain = null;

    this.sourceType = 'jazz';
    this.mode = 'original';
    this.isPlaying = false;
    this.uploadedFileName = null;
    this.currentFilter = {
      type: 'peaking',
      frequency: 1000,
      gain: 0,
      Q: 1.2,
      compDb: 0,
      label: 'Flat'
    };

    this._bufferCache = {};
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  async loadPreset(trackId) {
    this.ensureContext();
    const preset = window.RUBA_PRESETS.find((p) => p.id === trackId);
    if (!preset) {
      throw new Error(`Faixa "${trackId}" não encontrada.`);
    }

    this.sourceType = trackId;
    this.uploadedFileName = null;

    if (this._bufferCache[trackId]) {
      this.buffer = this._bufferCache[trackId];
      return this.buffer;
    }

    const res = await fetch(preset.url);
    if (!res.ok) {
      throw new Error(`Não consegui carregar ${preset.url} (status ${res.status}).`);
    }
    const arrayBuffer = await res.arrayBuffer();
    const decoded = await this.ctx.decodeAudioData(arrayBuffer);
    this._bufferCache[trackId] = decoded;
    this.buffer = decoded;
    return decoded;
  }

  async setSourceType(trackId) {
    const wasPlaying = this.isPlaying;
    this.stop();
    await this.loadPreset(trackId);
    if (wasPlaying) {
      await this.play();
    }
  }

  async loadAudioFile(file) {
    this.ensureContext();
    this.stop();

    const arrayBuffer = await file.arrayBuffer();
    const decoded = await this.ctx.decodeAudioData(arrayBuffer);

    this.buffer = decoded;
    this.sourceType = 'upload';
    this.uploadedFileName = file.name;

    return {
      name: file.name,
      duration: decoded.duration
    };
  }

  setFilter(filterConfig) {
    this.currentFilter = Object.assign(
      { type: 'peaking', frequency: 1000, gain: 0, Q: 1.2, compDb: 0, label: 'EQ' },
      filterConfig
    );
    this._applyNodes();
  }

  setMode(mode) {
    this.mode = mode === 'colorido' ? 'colorido' : 'original';
    this._applyNodes();
  }

  _applyNodes() {
    if (!this.ctx || !this.dryGain || !this.wetGain || !this.filterNode || !this.eqCompGain) return;
    const now = this.ctx.currentTime;

    this.filterNode.type = this.currentFilter.type || 'peaking';
    this.filterNode.frequency.setTargetAtTime(this.currentFilter.frequency, now, 0.015);
    this.filterNode.Q.setTargetAtTime(this.currentFilter.Q, now, 0.015);
    this.filterNode.gain.setTargetAtTime(this.currentFilter.gain, now, 0.015);

    const linearComp = Math.pow(10, (this.currentFilter.compDb || 0) / 20);
    this.eqCompGain.gain.setTargetAtTime(linearComp, now, 0.015);

    if (this.mode === 'colorido') {
      // B — Colorido (com filtro EQ)
      this.dryGain.gain.setTargetAtTime(0, now, 0.01);
      this.wetGain.gain.setTargetAtTime(1, now, 0.01);
    } else {
      // A — Original (bypass real, 100% puro)
      this.dryGain.gain.setTargetAtTime(1, now, 0.01);
      this.wetGain.gain.setTargetAtTime(0, now, 0.01);
    }
  }

  async play() {
    this.ensureContext();

    if (!this.buffer) {
      await this.loadPreset(this.sourceType === 'upload' ? 'jazz' : this.sourceType);
    }

    this.stop();

    const source = this.ctx.createBufferSource();
    source.buffer = this.buffer;
    source.loop = true;

    // A — Original (bypass total)
    const dryGain = this.ctx.createGain();
    source.connect(dryGain);
    dryGain.connect(this.ctx.destination);

    // B — Colorido (com filtro EQ)
    const filter = this.ctx.createBiquadFilter();
    const eqCompGain = this.ctx.createGain();
    const wetGain = this.ctx.createGain();

    source.connect(filter);
    filter.connect(eqCompGain);
    eqCompGain.connect(wetGain);
    wetGain.connect(this.ctx.destination);

    this.sourceNode = source;
    this.dryGain = dryGain;
    this.filterNode = filter;
    this.eqCompGain = eqCompGain;
    this.wetGain = wetGain;

    this._applyNodes();
    source.start(0);
    this.isPlaying = true;
  }

  stop() {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch (e) {}
      this.sourceNode = null;
    }
    this.isPlaying = false;
  }
}

window.rubaAudio = new RubaAudioEngine();
