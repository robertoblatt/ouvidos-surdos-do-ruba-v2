/**
 * Ouvidos Surdos do Ruba v2.5 - audio-engine.js
 * - A = Original (bypass real, 100% limpo, sem filtro)
 * - B = Colorido (com filtro EQ + compensação de loudness)
 * - Ruído Rosa nativo (Web Audio API, zero arquivo externo)
 * - Suporte a bandas isoladas para o Laboratório (Grave / Médio / Agudo / Completo)
 */

window.RUBA_PRESETS = [
  { id: 'pink-noise', label: 'Ruído Rosa', type: 'synthetic', band: 'full', url: null },
  { id: 'jazz',       label: 'Jazz',       type: 'file',      band: 'full', url: './jazz.mp3' },
  { id: 'piano',      label: 'Piano (C)',  type: 'file',      band: 'full', url: './piano-C.wav' },
  { id: 'pop',        label: 'Pop',        type: 'file',      band: 'full', url: './pop.mp3' },
  { id: 'rock',       label: 'Rock',       type: 'file',      band: 'full', url: './rock.mp3' },
  { id: 'rock-pop',   label: 'Rock / Pop', type: 'file',      band: 'full', url: './rock-pop.mp3' }
];

class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.buffer = null;
    this.sourceNode = null;

    // Cadeia de áudio
    this.dryGain = null;      // A — Original (caminho limpo)
    this.wetGain = null;      // B — Colorido (caminho com EQ)
    this.filterNode = null;
    this.eqCompGain = null;
    this.labFilter = null;    // Filtro auxiliar para isolar Grave/Médio/Agudo no Laboratório
    this.labGain = null;
    this.masterGain = null;
    this.limiter = null;

    this.sourceType = 'jazz';
    this.mode = 'original';
    this.labBand = 'full';    // 'full' | 'grave' | 'medio' | 'agudo'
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

  /**
   * Gera um buffer estéreo de 4 segundos de Ruído Rosa (filtro de Paul Kellet)
   * com normalização suave para não soar mais alto que as músicas.
   */
  _createPinkNoiseBuffer(durationSec = 4) {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * durationSec;
    const buffer = this.ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const output = buffer.getChannelData(ch);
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
    }
    return buffer;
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

    if (preset.type === 'synthetic' && preset.id === 'pink-noise') {
      const decoded = this._createPinkNoiseBuffer(4);
      this._bufferCache[trackId] = decoded;
      this.buffer = decoded;
      return decoded;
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

  /**
   * Controle do Laboratório (Explorar):
   * Isola uma região de frequência para treino didático.
   * valores aceitos: 'full' | 'grave' | 'medio' | 'agudo'
   */
  setLabBand(band) {
    const valid = ['full', 'grave', 'medio', 'agudo'];
    this.labBand = valid.includes(band) ? band : 'full';
    this._applyNodes();
  }

  _applyNodes() {
    if (
      !this.ctx ||
      !this.dryGain ||
      !this.wetGain ||
      !this.filterNode ||
      !this.eqCompGain ||
      !this.labFilter ||
      !this.labGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;

    // 1. Filtro do Laboratório (antes do A/B)
    if (this.labBand === 'grave') {
      this.labFilter.type = 'lowpass';
      this.labFilter.frequency.setTargetAtTime(250, now, 0.02);
      this.labFilter.Q.setTargetAtTime(0.7, now, 0.02);
      this.labGain.gain.setTargetAtTime(1.15, now, 0.02);
    } else if (this.labBand === 'medio') {
      this.labFilter.type = 'bandpass';
      this.labFilter.frequency.setTargetAtTime(1000, now, 0.02);
      this.labFilter.Q.setTargetAtTime(0.6, now, 0.02);
      this.labGain.gain.setTargetAtTime(1.25, now, 0.02);
    } else if (this.labBand === 'agudo') {
      this.labFilter.type = 'highpass';
      this.labFilter.frequency.setTargetAtTime(3500, now, 0.02);
      this.labFilter.Q.setTargetAtTime(0.7, now, 0.02);
      this.labGain.gain.setTargetAtTime(1.3, now, 0.02);
    } else {
      // 'full' — passa tudo sem alteração
      this.labFilter.type = 'allpass';
      this.labFilter.frequency.setTargetAtTime(1000, now, 0.02);
      this.labFilter.Q.setTargetAtTime(0.7, now, 0.02);
      this.labGain.gain.setTargetAtTime(1.0, now, 0.02);
    }

    // 2. Filtro EQ do quiz (B — Colorido)
    this.filterNode.type = this.currentFilter.type || 'peaking';
    this.filterNode.frequency.setTargetAtTime(this.currentFilter.frequency, now, 0.015);
    this.filterNode.Q.setTargetAtTime(this.currentFilter.Q, now, 0.015);
    this.filterNode.gain.setTargetAtTime(this.currentFilter.gain, now, 0.015);

    const linearComp = Math.pow(10, (this.currentFilter.compDb || 0) / 20);
    this.eqCompGain.gain.setTargetAtTime(linearComp, now, 0.015);

    // 3. Chave A/B
    if (this.mode === 'colorido') {
      this.dryGain.gain.setTargetAtTime(0, now, 0.01);
      this.wetGain.gain.setTargetAtTime(1, now, 0.01);
    } else {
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

    // Estágio do Laboratório
    const labFilter = this.ctx.createBiquadFilter();
    const labGain = this.ctx.createGain();
    source.connect(labFilter);
    labFilter.connect(labGain);

    // Estágio de saída protegido por limiter suave
    const masterGain = this.ctx.createGain();
    masterGain.gain.value = 0.92;

    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;

    masterGain.connect(limiter);
    limiter.connect(this.ctx.destination);

    // A — Original (bypass total do EQ)
    const dryGain = this.ctx.createGain();
    labGain.connect(dryGain);
    dryGain.connect(masterGain);

    // B — Colorido (com filtro EQ + compensação)
    const filter = this.ctx.createBiquadFilter();
    const eqCompGain = this.ctx.createGain();
    const wetGain = this.ctx.createGain();

    labGain.connect(filter);
    filter.connect(eqCompGain);
    eqCompGain.connect(wetGain);
    wetGain.connect(masterGain);

    this.sourceNode = source;
    this.labFilter = labFilter;
    this.labGain = labGain;
    this.dryGain = dryGain;
    this.filterNode = filter;
    this.eqCompGain = eqCompGain;
    this.wetGain = wetGain;
    this.masterGain = masterGain;
    this.limiter = limiter;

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
