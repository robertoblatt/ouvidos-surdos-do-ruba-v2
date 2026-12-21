/**
 * Ouvidos Surdos do Ruba v2 - Motor de Áudio v3.0 (Amostras Reais)
 */

const PRESET_TRACKS = [
  { id: 'jazz',     label: 'Jazz',          url: './jazz.mp3' },
  { id: 'piano',    label: 'Piano (C)',     url: './piano-C.wav' },
  { id: 'pop',      label: 'Pop',           url: './pop.mp3' },
  { id: 'rock',     label: 'Rock',          url: './rock.mp3' },
  { id: 'rock-pop', label: 'Rock / Pop',    url: './rock-pop.mp3' }
];

class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.mode = 'original'; // 'original' | 'colorido'
    this.sourceType = 'jazz'; // id de PRESET_TRACKS ou 'file'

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

    // Cache de buffers reais
    this.presetBuffers = new Map();
    this.uploadedBuffer = null;
    this.uploadedFileName = '';
    this.activeSourceNode = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.inputBus = this.ctx.createGain();
      this.inputBus.gain.value = 0.9;

      // Caminho A (Original / Bypass)
      this.dryGain = this.ctx.createGain();
      this.dryGain.gain.value = 1;

      // Caminho B (Colorido: BiquadFilterNode + GainNode de compensação)
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = this.currentFilter.type;
      this.filterNode.frequency.value = this.currentFilter.frequency;
      this.filterNode.gain.value = this.currentFilter.gain;
      this.filterNode.Q.value = this.currentFilter.Q;

      this.compGain = this.ctx.createGain();
      this.compGain.gain.value = this.dbToGain(this.currentFilter.compDb || 0);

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
    const tc = 0.01;
    if (this.mode === 'colorido') {
      this.dryGain.gain.setTargetAtTime(0, now, tc);
      this.wetGain.gain.setTargetAtTime(1, now, tc);
    } else {
      this.dryGain.gain.setTargetAtTime(1, now, tc);
      this.wetGain.gain.setTargetAtTime(0, now, tc);
    }
  }

  async loadPreset(trackId) {
    this.ensureContext();
    if (this.presetBuffers.has(trackId)) {
      return this.presetBuffers.get(trackId);
    }
    const track = PRESET_TRACKS.find((t) => t.id === trackId);
    if (!track) {
      throw new Error(`Faixa não encontrada: ${trackId}`);
    }
    const resp = await fetch(track.url);
    if (!resp.ok) {
      throw new Error(`Erro ao carregar ${track.url} (${resp.status})`);
    }
    const arrayBuffer = await resp.arrayBuffer();
    const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.presetBuffers.set(trackId, audioBuffer);
    return audioBuffer;
  }

  async loadAudioFile(file) {
    this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    this.uploadedBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.uploadedFileName = file.name;
    this.sourceType = 'file';
    if (this.isPlaying) {
      this.stop();
      await this.play();
    }
    return {
      name: file.name,
      duration: this.uploadedBuffer.duration
    };
  }

  async setSourceType(type) {
    this.sourceType = type;
    if (this.isPlaying) {
      this.stop();
      await this.play();
    }
  }

  async play() {
    this.ensureContext();
    if (this.isPlaying) return;

    let buffer = null;
    if (this.sourceType === 'file') {
      buffer = this.uploadedBuffer;
    } else {
      buffer = await this.loadPreset(this.sourceType);
    }
    if (!buffer) return;

    this.isPlaying = true;
    this.setMode(this.mode);

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(this.inputBus);
    src.start(0);
    this.activeSourceNode = src;
  }

  stop() {
    this.isPlaying = false;
    if (this.activeSourceNode) {
      try {
        this.activeSourceNode.stop();
        this.activeSourceNode.disconnect();
      } catch (_) {}
      this.activeSourceNode = null;
    }
  }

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

  async exportWavPair() {
    this.ensureContext();
    const sampleRate = 44100;
    const buffer = this.sourceType === 'file'
      ? this.uploadedBuffer
      : await this.loadPreset(this.sourceType);
    if (!buffer) return;

    const duration = Math.min(buffer.duration, 10);
    const origBuffer = await this.renderOffline(buffer, sampleRate, duration, false);
    const colBuffer = await this.renderOffline(buffer, sampleRate, duration, true);

    this.downloadBlob(this.audioBufferToWavBlob(origBuffer), 'original.wav');
    this.downloadBlob(this.audioBufferToWavBlob(colBuffer), 'colorido.wav');
  }

  async renderOffline(buffer, sampleRate, duration, withFilter) {
    const length = Math.ceil(sampleRate * duration);
    const offline = new OfflineAudioContext(2, length, sampleRate);
    const src = offline.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const bus = offline.createGain();
    bus.gain.value = 0.9;
    src.connect(bus);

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

    src.start(0);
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

window.RUBA_PRESETS = PRESET_TRACKS;
window.rubaAudio = new RubaAudioEngine();
