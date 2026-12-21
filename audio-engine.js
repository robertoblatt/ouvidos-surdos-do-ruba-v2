/**
 * Ouvidos Surdos do Ruba v2 - audio-engine.js
 * Suporta os 5 arquivos reais + upload local de qualquer áudio.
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
    this.filterNode = null;
    this.gainNode = null;

    this.sourceType = 'jazz';
    this.mode = 'original'; // 'original' | 'colorido'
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
    if (!this.ctx || !this.filterNode || !this.gainNode) return;
    const now = this.ctx.currentTime;

    if (this.mode === 'colorido') {
      this.filterNode.type = this.currentFilter.type || 'peaking';
      this.filterNode.frequency.setTargetAtTime(this.currentFilter.frequency, now, 0.02);
      this.filterNode.Q.setTargetAtTime(this.currentFilter.Q, now, 0.02);
      this.filterNode.gain.setTargetAtTime(this.currentFilter.gain, now, 0.02);

      const linearGain = Math.pow(10, (this.currentFilter.compDb || 0) / 20);
      this.gainNode.gain.setTargetAtTime(linearGain, now, 0.02);
    } else {
      this.filterNode.gain.setTargetAtTime(0, now, 0.02);
      this.gainNode.gain.setTargetAtTime(1, now, 0.02);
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

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    this.sourceNode = source;
    this.filterNode = filter;
    this.gainNode = gain;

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
