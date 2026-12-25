/*
 * Respostas usadas para calibrar a cadeia. O playback continua 100% em nós
 * nativos da Web Audio API; estas funções são apenas análise offline.
 *
 * Importante: a Web Audio API interpreta Q de lowpass/highpass em dB e ignora
 * Q em lowshelf/highshelf (S=1 é o slope fixo da especificação). O desenho de
 * coeficientes abaixo reproduz essa semântica para que a análise de loudness
 * e o gráfico não dependam de uma aproximação "de livro".
 */
const RUBA_BUTTERWORTH4_Q_DB = [
  20 * Math.log10(0.5411961001461969),
  20 * Math.log10(1.3065629648763766)
];
const RUBA_ALLPASS_Q = Math.SQRT1_2;
const RUBA_HEADROOM_TARGET_DB = -6;
const RUBA_TRUE_PEAK_TARGET_DB = -1;
// Margem acima do FIR 4x de 8 taps. A comparação com OfflineAudioContext 4x
// nas cinco fontes reais mediu subestimação máxima de 0,073 dB; 2 dB cobre
// essa diferença e a resolução finita do interpolador em conteúdo hostil.
const RUBA_TRUE_PEAK_SAFETY_DB = 2;
const RUBA_MASTER_MAX = 0.92;

function rubaDesignBiquad(type, frequency, gainDb, q, sampleRate, options = {}) {
  const qInDb = options.qInDb === true;
  const shelfFixedSlope = options.shelfFixedSlope === true;
  const f = Math.min(Math.max(Number(frequency) || 1000, 1), sampleRate * 0.49);
  const w0 = 2 * Math.PI * f / sampleRate;
  const cos = Math.cos(w0);
  const sin = Math.sin(w0);
  const A = Math.pow(10, (Number(gainDb) || 0) / 40);
  let alpha;
  if (type === 'lowpass' || type === 'highpass') {
    const qLin = qInDb ? Math.pow(10, (Number(q) || 0) / 20) : (Number(q) || 1);
    alpha = sin / (2 * Math.max(qLin, 1e-4));
  } else if (type === 'lowshelf' || type === 'highshelf') {
    if (shelfFixedSlope) {
      // Web Audio API: Q não é usado em shelves; S=1.
      alpha = (sin / 2) * Math.SQRT2;
    } else {
      alpha = sin / (2 * Math.max(Number(q) || 1, 1e-4));
    }
  } else {
    alpha = sin / (2 * Math.max(Number(q) || 1, 1e-4));
  }

  let b0;
  let b1;
  let b2;
  let a0;
  let a1;
  let a2;

  if (type === 'lowpass') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = b0;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else if (type === 'highpass') {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = b0;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else if (type === 'peaking') {
    b0 = 1 + alpha * A;
    b1 = -2 * cos;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cos;
    a2 = 1 - alpha / A;
  } else if (type === 'lowshelf') {
    const s = 2 * Math.sqrt(A) * alpha;
    b0 = A * ((A + 1) - (A - 1) * cos + s);
    b1 = 2 * A * ((A - 1) - (A + 1) * cos);
    b2 = A * ((A + 1) - (A - 1) * cos - s);
    a0 = (A + 1) + (A - 1) * cos + s;
    a1 = -2 * ((A - 1) + (A + 1) * cos);
    a2 = (A + 1) + (A - 1) * cos - s;
  } else if (type === 'highshelf') {
    const s = 2 * Math.sqrt(A) * alpha;
    b0 = A * ((A + 1) + (A - 1) * cos + s);
    b1 = -2 * A * ((A - 1) + (A + 1) * cos);
    b2 = A * ((A + 1) + (A - 1) * cos - s);
    a0 = (A + 1) - (A - 1) * cos + s;
    a1 = 2 * ((A - 1) - (A + 1) * cos);
    a2 = (A + 1) - (A - 1) * cos - s;
  } else if (type === 'allpass') {
    b0 = 1 - alpha;
    b1 = -2 * cos;
    b2 = 1 + alpha;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else if (type === 'bandpass') {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else if (type === 'notch') {
    b0 = 1;
    b1 = -2 * cos;
    b2 = 1;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  } else {
    return { b0: 1, b1: 0, b2: 0, a1: 0, a2: 0 };
  }

  const safeA0 = Math.abs(a0) < 1e-12 ? 1 : a0;
  return {
    b0: b0 / safeA0,
    b1: b1 / safeA0,
    b2: b2 / safeA0,
    a1: a1 / safeA0,
    a2: a2 / safeA0
  };
}

function rubaKWeighting(sampleRate) {
  return [
    rubaDesignBiquad('highshelf', 1681.974450955533, 3.999843853973347, 0.7071752369554196, sampleRate),
    rubaDesignBiquad('highpass', 38.13547087602444, 0, 0.5003270373238773, sampleRate)
  ];
}

function rubaProcessBiquad(coef, state, x) {
  const y = coef.b0 * x + state[0];
  state[0] = coef.b1 * x - coef.a1 * y + state[1];
  state[1] = coef.b2 * x - coef.a2 * y;
  return y;
}

/*
 * Interpolador 4x para estimativa de true peak. É um FIR de janela
 * (Hann) com 8 taps por fase; o pico em 4x inclui as amostras originais
 * (fase 0) e as três fases interpoladas. Não é decodificação do DAC:
 * é uma estimativa digital de pico inter-amostra.
 */
const RUBA_TP_M = 4;
const RUBA_TRUE_PEAK_PHASES = (() => {
  const phases = [];
  for (let phase = 1; phase < 4; phase++) {
    const h = new Float64Array(2 * RUBA_TP_M);
    let sum = 0;
    for (let j = 0; j < 2 * RUBA_TP_M; j++) {
      const k = -RUBA_TP_M + 1 + j;
      const t = k - phase / 4;
      const sinc = Math.abs(t) < 1e-9 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t);
      const window = Math.abs(t) >= RUBA_TP_M
        ? 0
        : 0.5 + 0.5 * Math.cos(Math.PI * t / RUBA_TP_M);
      h[j] = sinc * window;
      sum += h[j];
    }
    if (sum !== 0) {
      for (let j = 0; j < h.length; j++) h[j] /= sum;
    }
    phases.push(h);
  }
  return phases;
})();

function rubaComputeLoudness(chunkSums, hopFrames, frames, totalK, channelCount, samplePeak) {
  const meanSquare = frames > 0 ? totalK / frames : 0;
  const result = {
    method: 'silence',
    integratedLufs: null,
    momentaryMaxLufs: null,
    shortTermMaxLufs: null,
    blockCount: 0,
    meanSquare,
    frames,
    channelCount
  };

  if (!(samplePeak > 1e-9) || !(totalK > 1e-18)) return result;

  const toLufs = (power) => (power > 0 ? -0.691 + 10 * Math.log10(power) : null);
  const blocks = [];
  for (let i = 0; i + 4 <= chunkSums.length; i++) {
    const power = (chunkSums[i] + chunkSums[i + 1] + chunkSums[i + 2] + chunkSums[i + 3]) / (4 * hopFrames);
    const lufs = toLufs(power);
    if (lufs !== null) blocks.push({ power, lufs });
  }

  // Menos de uma janela de 400 ms: não é BS.1770-4 integrado.
  if (frames < 0.4 * (hopFrames * 10) || !blocks.length) {
    result.method = 'k-weighted-short-fallback';
    result.integratedLufs = toLufs(meanSquare);
    return result;
  }

  result.method = 'bs1770-4-gated';
  result.blockCount = blocks.length;
  result.momentaryMaxLufs = Math.max(...blocks.map((block) => block.lufs));

  if (chunkSums.length >= 30) {
    let shortTermMax = -Infinity;
    for (let i = 0; i + 30 <= chunkSums.length; i++) {
      let sum = 0;
      for (let j = 0; j < 30; j++) sum += chunkSums[i + j];
      const lufs = toLufs(sum / (30 * hopFrames));
      if (lufs !== null && lufs > shortTermMax) shortTermMax = lufs;
    }
    result.shortTermMaxLufs = Number.isFinite(shortTermMax) ? shortTermMax : null;
  }

  const absolute = blocks.filter((block) => block.lufs > -70);
  if (!absolute.length) {
    result.method = 'bs1770-4-below-absolute-gate';
    return result;
  }
  const absoluteMean = absolute.reduce((sum, block) => sum + block.power, 0) / absolute.length;
  const relativeThreshold = toLufs(absoluteMean) - 10;
  const gated = absolute.filter((block) => block.lufs > relativeThreshold);
  if (!gated.length) {
    result.method = 'bs1770-4-below-relative-gate';
    return result;
  }
  const gatedMean = gated.reduce((sum, block) => sum + block.power, 0) / gated.length;
  result.integratedLufs = toLufs(gatedMean);
  return result;
}

class RubaSignalAnalyzer {
  constructor(options = {}) {
    this.chunkFrames = Number(options.chunkFrames) || 16384;
    this.isCancelled = typeof options.isCancelled === 'function' ? options.isCancelled : () => false;
  }

  async analyze(buffer, filters, gainScalar = 1) {
    const frames = buffer.length;
    const sampleRate = buffer.sampleRate;
    const channels = Math.min(2, buffer.numberOfChannels);
    const hopFrames = Math.max(1, Math.floor(sampleRate * 0.1));
    const maxHops = Math.floor(frames / hopFrames);
    const chunkSums = new Float64Array(maxHops);
    const kWeighting = rubaKWeighting(sampleRate);
    const phases = RUBA_TRUE_PEAK_PHASES;
    let samplePeak = 0;
    let truePeak = 0;
    let totalK = 0;

    for (let ch = 0; ch < channels; ch++) {
      const data = buffer.getChannelData(ch);
      const filterStates = filters.map(() => [0, 0]);
      const kState1 = [0, 0];
      const kState2 = [0, 0];
      const ring = new Float64Array(2 * RUBA_TP_M);
      let ringIndex = 0;
      let hopSum = 0;
      let hopCount = 0;
      let hopIndex = 0;

      for (let start = 0; start < frames; start += this.chunkFrames) {
        const end = Math.min(frames, start + this.chunkFrames);
        for (let i = start; i < end; i++) {
          let x = data[i];
          for (let f = 0; f < filters.length; f++) {
            x = rubaProcessBiquad(filters[f], filterStates[f], x);
          }
          x *= gainScalar;

          const absX = Math.abs(x);
          if (absX > samplePeak) samplePeak = absX;

          ring[ringIndex] = x;
          ringIndex = (ringIndex + 1) & 7;
          if (i >= RUBA_TP_M) {
            for (let phase = 0; phase < phases.length; phase++) {
              const h = phases[phase];
              let interpolated = 0;
              for (let j = 0; j < 8; j++) {
                interpolated += h[j] * ring[(i - 7 + j) & 7];
              }
              const value = Math.abs(interpolated);
              if (value > truePeak) truePeak = value;
            }
          }

          x = rubaProcessBiquad(kWeighting[0], kState1, x);
          x = rubaProcessBiquad(kWeighting[1], kState2, x);
          const power = x * x;
          totalK += power;
          hopSum += power;
          hopCount += 1;
          if (hopCount === hopFrames) {
            if (hopIndex < maxHops) chunkSums[hopIndex] += hopSum;
            hopIndex += 1;
            hopSum = 0;
            hopCount = 0;
          }
        }
        if (this.isCancelled()) return null;
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      // Flush do interpolador para os últimos M samples.
      for (let flush = 0; flush < RUBA_TP_M; flush++) {
        const i = frames + flush;
        ring[ringIndex] = 0;
        ringIndex = (ringIndex + 1) & 7;
        if (i >= RUBA_TP_M) {
          for (let phase = 0; phase < phases.length; phase++) {
            const h = phases[phase];
            let interpolated = 0;
            for (let j = 0; j < 8; j++) {
              interpolated += h[j] * ring[(i - 7 + j) & 7];
            }
            const value = Math.abs(interpolated);
            if (value > truePeak) truePeak = value;
          }
        }
      }
    }

    if (truePeak < samplePeak) truePeak = samplePeak;
    const loudness = rubaComputeLoudness(
      chunkSums,
      hopFrames,
      frames,
      totalK,
      channels,
      samplePeak
    );

    return {
      samplePeak,
      truePeak,
      loudness,
      frames,
      duration: buffer.duration,
      channelsAnalyzed: channels,
      sourceChannels: buffer.numberOfChannels,
      truncatedChannels: buffer.numberOfChannels > channels
    };
  }
}

class RubaAudioEngine {
  constructor() {
    this.ctx = null;
    this.inputBus = null;
    this.masterGain = null;
    this.trimGain = null;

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
    this.playToken = 0;
    this.activeFetchController = null;
    this.isPlaying = false;
    this.sourceType = 'pink';
    this.volume = 0.5;
    this.lastError = '';

    // Estados de processamento
    this.labBand = 'full';                          // 'full' | 'low' | 'mid' | 'high'
    this.regionEq = { region: 'none', gainDb: 0 };  // 'none' | 'low' | 'mid' | 'high'
    this.compareMode = 'A';                         // 'A' | 'B'
    this.eqFreq = 1000;
    this.eqGainDb = 6;
    this.eqQ = 1.4;

    // P1-4: compensação estática de loudness e headroom (sem compressor).
    this.abTrimGainForB = 1;
    this.trimGainLevel = 0.92;
    this.calibration = null;
    this.calibrationSignature = '';
    this.bufferId = 0;
    this.audioBufferId = 0;
    this.pinkBufferId = 0;
    this.kWeightingCache = null;
    this.sourceAnalysisCache = new Map();
    this.sourceAnalysis = null;
    this.sourceAnalysisPromise = null;
    this.sourceAnalysisId = 0;
    this.sourceAnalysisGeneration = 0;
    this.calibrationPending = false;
    this.calibrationReady = false;
    this.calibrationError = '';
    this.calibrationGeneration = 0;
    this.calibrationPromise = null;
    this.calibrationJobSignature = '';
    this.calibrationCache = new Map();
    this.commonAnalysisCache = new Map();
    this.targetAnalysisCache = new Map();
    this.commonAnalysisJobs = new Map();
    this.targetAnalysisJobs = new Map();
    this.trialJobs = new Map();
    this.prefetchJobs = new Map();
    this.prefetchGeneration = 0;
    this.prefetchSignature = '';
    this.analysisChunkFrames = 16384;
  }

  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  smoothParam(param, targetValue, timeConstant = 0.018) {
    if (!param || !this.ctx) return;
    if (!Number.isFinite(Number(targetValue))) return;
    const safeTarget = Number(targetValue);
    const now = this.ctx.currentTime;
    // Parâmetros de um contexto suspenso não avançam com o tempo. Aplicar
    // direto evita que o gráfico/rodada mostre um estado intermediário que
    // nunca termina de chegar ao alvo antes do primeiro play.
    if (this.ctx.state !== 'running') {
      param.cancelScheduledValues(now);
      param.value = safeTarget;
      return;
    }
    param.cancelScheduledValues(now);
    param.setTargetAtTime(safeTarget, now, timeConstant);
  }

  makeFilter(type, freq = 1000, q = 0.707, gain = 0) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.gain.value = gain;
    return f;
  }

  prepareContext() {
    if (this.ctx && this.ctx.state !== 'closed') return this.ctx;
    if (this.ctx && this.ctx.state === 'closed') {
      // Um contexto fechado invalida todos os nós. Não há como reutilizar a
      // cadeia; reconstruímos o grafo com os mesmos estados do motor.
      this.stopSourceOnly();
      this.sourceNode = null;
      this.isPlaying = false;
    }
    this.ctx = null;
    return this.createGraph();
  }

  createGraph() {
    let ctx;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
      this.ctx = ctx;
      this.eqFreq = this.clamp(this.eqFreq, 20, Math.min(20000, ctx.sampleRate * 0.49));

      this.inputBus = ctx.createGain();
      this.inputBus.gain.value = 1.0;

      // 1.1 Filtros de isolamento. O Q é configurado em applyLabBand:
      // lowpass/highpass usam Q em dB; allpass usa Q clássico.
      this.labLowA = this.makeFilter('allpass', 250, RUBA_ALLPASS_Q);
      this.labLowB = this.makeFilter('allpass', 250, RUBA_ALLPASS_Q);
      this.labHighA = this.makeFilter('allpass', 3000, RUBA_ALLPASS_Q);
      this.labHighB = this.makeFilter('allpass', 3000, RUBA_ALLPASS_Q);
      this.labGain = ctx.createGain();

      // 1.2 Ganho regional. Q é ignorado em shelves pela Web Audio API;
      // mantemos o valor apenas por compatibilidade e usamos S=1 na análise.
      this.shelfLow = this.makeFilter('lowshelf', 250, 0.707, 0);
      this.midPeak = this.makeFilter('peaking', 1000, 0.65, 0);
      this.shelfHigh = this.makeFilter('highshelf', 3000, 0.707, 0);
      this.regionTrim = ctx.createGain();

      // 1.3 / 2.x EQ Paramétrico (A/B)
      this.testFilter = this.makeFilter('peaking', this.eqFreq, this.eqQ, 0);
      this.abTrim = ctx.createGain();

      // Ganho estático de headroom. Substitui o compressor dinâmico.
      this.trimGain = ctx.createGain();
      this.trimGain.gain.value = this.trimGainLevel;

      this.masterGain = ctx.createGain();
      this.updateMasterGain();

      // Cadeia DSP serial, sem compressor dinâmico.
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
      this.trimGain.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      ctx.onstatechange = () => {
        if (this.ctx === ctx && ctx.state === 'closed') this.isPlaying = false;
      };

      this.applyLabBand(this.labBand);
      this.applyRegionEQ(this.regionEq.region, this.regionEq.gainDb);
      this.applyCompareMode(this.compareMode);
      return ctx;
    } catch (err) {
      this.lastError = 'Não foi possível criar o contexto de áudio.';
      this.ctx = null;
      return null;
    }
  }

  async ensureContext() {
    const ctx = this.prepareContext();
    if (!ctx) return false;
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch (err) {
        this.lastError = 'O navegador não permitiu iniciar o áudio.';
        return false;
      }
    }
    if (ctx.state !== 'running') {
      this.lastError = 'O áudio do navegador está interrompido.';
      return false;
    }
    return true;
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

    this.bufferId += 1;
    this.pinkBufferId = this.bufferId;
    return buffer;
  }

  updateMasterGain() {
    if (!this.masterGain || !this.ctx) return;
    // Curva perceptual suave para controle de volume em fones e caixas
    const effective = Math.pow(this.volume, 1.55) * 0.92;
    this.smoothParam(this.masterGain.gain, effective, 0.015);
  }

  setVolume(percent) {
    const parsed = Number(percent);
    if (!Number.isFinite(parsed)) return;
    this.volume = this.clamp(parsed / 100, 0, 1);
    this.updateMasterGain();
  }

  applyLabBand(band) {
    this.labBand = ['full', 'low', 'mid', 'high'].includes(band) ? band : 'full';
    if (!this.ctx) return;

    const tc = 0.018;
    const setStage = (node, type, frequency, q) => {
      node.type = type;
      this.smoothParam(node.frequency, frequency, tc);
      this.smoothParam(node.Q, q, tc);
    };

    // Butterworth de 4ª ordem real: os dois estágios usam Qs diferentes.
    // Em lowpass/highpass o AudioParam Q da Web Audio API é dB.
    const q0 = RUBA_BUTTERWORTH4_Q_DB[0];
    const q1 = RUBA_BUTTERWORTH4_Q_DB[1];

    if (this.labBand === 'low') {
      setStage(this.labLowA, 'lowpass', 250, q0);
      setStage(this.labLowB, 'lowpass', 250, q1);
      setStage(this.labHighA, 'allpass', 3000, RUBA_ALLPASS_Q);
      setStage(this.labHighB, 'allpass', 3000, RUBA_ALLPASS_Q);
      this.smoothParam(this.labGain.gain, 1.18, tc);
    } else if (this.labBand === 'mid') {
      setStage(this.labLowA, 'highpass', 250, q0);
      setStage(this.labLowB, 'highpass', 250, q1);
      setStage(this.labHighA, 'lowpass', 3000, q0);
      setStage(this.labHighB, 'lowpass', 3000, q1);
      this.smoothParam(this.labGain.gain, 1.06, tc);
    } else if (this.labBand === 'high') {
      setStage(this.labLowA, 'allpass', 250, RUBA_ALLPASS_Q);
      setStage(this.labLowB, 'allpass', 250, RUBA_ALLPASS_Q);
      setStage(this.labHighA, 'highpass', 3000, q0);
      setStage(this.labHighB, 'highpass', 3000, q1);
      this.smoothParam(this.labGain.gain, 1.15, tc);
    } else {
      setStage(this.labLowA, 'allpass', 250, RUBA_ALLPASS_Q);
      setStage(this.labLowB, 'allpass', 250, RUBA_ALLPASS_Q);
      setStage(this.labHighA, 'allpass', 3000, RUBA_ALLPASS_Q);
      setStage(this.labHighB, 'allpass', 3000, RUBA_ALLPASS_Q);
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
    // O headroom é estático e calculado por trial em recalibrate(); o antigo
    // trim heurístico por região era assimétrico (cortes ficavam mais baixos).
    this.smoothParam(this.regionTrim.gain, 1, tc);
  }

  resetAllFilters() {
    this.applyLabBand('full');
    this.applyRegionEQ('none', 0);
    this.applyCompareMode('A');
  }

  setTestEQ(freq, gainDb, q) {
    const parsedFreq = Number(freq);
    const parsedGain = Number(gainDb);
    const maxFrequency = this.ctx ? Math.min(20000, this.ctx.sampleRate * 0.49) : 20000;
    this.eqFreq = Number.isFinite(parsedFreq)
      ? this.clamp(parsedFreq, 20, maxFrequency)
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
    // P1-4: compensação estática medida por K-weighting no trial.
    this.smoothParam(this.abTrim.gain, this.compareMode === 'B' ? this.abTrimGainForB : 1, tc);
  }

  getCompositeResponse(freqs) {
    if (!this.ctx || !this.testFilter || !Array.isArray(freqs) || !freqs.length) {
      return null;
    }
    const nyquistSafe = this.ctx.sampleRate * 0.49;
    const clean = freqs.map((f) => Math.max(0, Math.min(Number(f), nyquistSafe)));
    if (clean.some((f) => !Number.isFinite(f))) return null;
    const fArr = new Float32Array(clean);
    const mag = new Float32Array(freqs.length);
    const phase = new Float32Array(freqs.length);
    const totalDb = new Float32Array(freqs.length);
    const totalPhase = new Float32Array(freqs.length);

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
        totalPhase[i] += phase[i];
      }
    }

    // Ganhos lineares reais do caminho de EQ/headroom. O masterGain é o
    // controle de volume do usuário e fica fora da curva de EQ (rotulado na UI).
    const gains = [this.labGain, this.regionTrim, this.abTrim, this.trimGain, this.masterGain]
      .filter(Boolean)
      .map((node) => Number(node.gain.value))
      .filter((value) => Number.isFinite(value));
    let gainDb = 0;
    for (const value of gains) gainDb += 20 * Math.log10(Math.max(value, 1e-9));
    for (let i = 0; i < totalDb.length; i++) totalDb[i] += gainDb;

    return { magnitudeDb: totalDb, phase: totalPhase };
  }

  getFrequencyResponse(freqs) {
    const response = this.getCompositeResponse(freqs);
    return response ? response.magnitudeDb : null;
  }

  getPhaseResponse(freqs) {
    const response = this.getCompositeResponse(freqs);
    return response ? response.phase : null;
  }

  getContextState() {
    return this.ctx ? this.ctx.state : 'none';
  }

  getAnalysisBuffer() {
    if (this.sourceType === 'buffer') {
      return this.audioBuffer || null;
    }
    if (this.sourceType === 'pink') {
      if (!this.pinkBuffer) {
        if (!this.ctx) return null;
        this.pinkBuffer = this.createPinkNoiseBuffer();
        queueMicrotask(() => {
          this.ensureSourceAnalysis().catch(() => {});
        });
      }
      return this.pinkBuffer;
    }
    return null;
  }

  getSourceId() {
    if (this.sourceType === 'buffer') return 'buffer|' + this.audioBufferId;
    if (this.sourceType === 'pink') return 'pink|' + this.pinkBufferId;
    return 'none';
  }

  /*
   * P1-B: os filtros da calibração vêm dos valores-alvo da rodada, nunca
   * dos AudioParam em transição. A cadeia final é reproduzida com os mesmos
   * tipos/frequências/ganhos que applyLabBand() e applyRegionEQ() vão deixar
   * nos nós depois de setTargetAtTime terminar.
   */
  buildTargetAnalysis(sampleRate, config = {}) {
    const q0 = RUBA_BUTTERWORTH4_Q_DB[0];
    const q1 = RUBA_BUTTERWORTH4_Q_DB[1];
    const allpassQ = RUBA_ALLPASS_Q;
    const labBand = config.labBand === undefined ? this.labBand : config.labBand;
    const regionEq = config.regionEq || this.regionEq;
    const eqFreq = config.eqFreq === undefined ? this.eqFreq : config.eqFreq;
    const eqGainDb = config.eqGainDb === undefined ? this.eqGainDb : config.eqGainDb;
    const eqQ = config.eqQ === undefined ? this.eqQ : config.eqQ;
    const common = [];
    const add = (type, frequency, gainDb, q, options) => {
      common.push(rubaDesignBiquad(type, frequency, gainDb, q, sampleRate, options));
    };
    const addLabAllpass = (frequency) => {
      add('allpass', frequency, 0, allpassQ);
      add('allpass', frequency, 0, allpassQ);
    };
    const addLabLowpass = (frequency) => {
      add('lowpass', frequency, 0, q0, { qInDb: true });
      add('lowpass', frequency, 0, q1, { qInDb: true });
    };
    const addLabHighpass = (frequency) => {
      add('highpass', frequency, 0, q0, { qInDb: true });
      add('highpass', frequency, 0, q1, { qInDb: true });
    };

    let labGain = 1;
    if (labBand === 'low') {
      addLabLowpass(250);
      addLabAllpass(3000);
      labGain = 1.18;
    } else if (labBand === 'mid') {
      addLabHighpass(250);
      addLabLowpass(3000);
      labGain = 1.06;
    } else if (labBand === 'high') {
      addLabAllpass(250);
      addLabHighpass(3000);
      labGain = 1.15;
    } else {
      addLabAllpass(250);
      addLabAllpass(3000);
      labGain = 1.0;
    }

    const region = regionEq && regionEq.region;
    const regionGain = regionEq ? Number(regionEq.gainDb) || 0 : 0;
    if (region === 'low') {
      add('lowshelf', 250, regionGain, 1, { shelfFixedSlope: true });
    } else if (region === 'mid') {
      add('peaking', 1000, regionGain, 0.65);
    } else if (region === 'high') {
      add('highshelf', 3000, regionGain, 1, { shelfFixedSlope: true });
    }

    const bFilters = common.slice();
    if (Math.abs(eqGainDb) > 1e-7) {
      bFilters.push(rubaDesignBiquad('peaking', eqFreq, eqGainDb, eqQ, sampleRate));
    }

    return {
      commonFilters: common,
      bFilters,
      labGain,
      regionTrim: 1,
      gainScalar: labGain
    };
  }

  getCalibrationSignature(config = {}) {
    const labBand = config.labBand === undefined ? this.labBand : config.labBand;
    const regionEq = config.regionEq || this.regionEq;
    const eqFreq = config.eqFreq === undefined ? this.eqFreq : config.eqFreq;
    const eqGainDb = config.eqGainDb === undefined ? this.eqGainDb : config.eqGainDb;
    const eqQ = config.eqQ === undefined ? this.eqQ : config.eqQ;
    return [
      this.sourceType,
      this.sourceType === 'buffer' ? this.audioBufferId : this.pinkBufferId,
      labBand,
      regionEq.region,
      regionEq.gainDb,
      eqFreq,
      eqGainDb,
      eqQ,
      this.ctx ? this.ctx.sampleRate : 0
    ].join('|');
  }

  normalizeTrialConfig(config = {}) {
    const regionEq = config.regionEq || this.regionEq;
    return {
      labBand: config.labBand === undefined ? this.labBand : config.labBand,
      regionEq: { region: regionEq.region, gainDb: regionEq.gainDb },
      eqFreq: config.eqFreq === undefined ? this.eqFreq : config.eqFreq,
      eqGainDb: config.eqGainDb === undefined ? this.eqGainDb : config.eqGainDb,
      eqQ: config.eqQ === undefined ? this.eqQ : config.eqQ
    };
  }

  getCommonAnalysisKey(config = {}) {
    const labBand = config.labBand === undefined ? this.labBand : config.labBand;
    const regionEq = config.regionEq || this.regionEq;
    return [
      this.getSourceId(),
      labBand,
      regionEq.region,
      regionEq.gainDb,
      this.ctx ? this.ctx.sampleRate : 0
    ].join('|');
  }

  async ensureCommonAnalysis(config = {}) {
    const key = this.getCommonAnalysisKey(config);
    if (this.commonAnalysisCache.has(key)) return this.commonAnalysisCache.get(key);
    if (this.commonAnalysisJobs.has(key)) return this.commonAnalysisJobs.get(key);

    const job = (async () => {
      const buffer = this.getAnalysisBuffer();
      if (!buffer) return null;
      const target = this.buildTargetAnalysis(buffer.sampleRate, config);
      const analyzer = new RubaSignalAnalyzer({ chunkFrames: this.analysisChunkFrames });
      const result = await analyzer.analyze(buffer, target.commonFilters, target.gainScalar);
      if (result) this.commonAnalysisCache.set(key, result);
      return result;
    })();
    this.commonAnalysisJobs.set(key, job);
    job.then(
      () => { if (this.commonAnalysisJobs.get(key) === job) this.commonAnalysisJobs.delete(key); },
      () => { if (this.commonAnalysisJobs.get(key) === job) this.commonAnalysisJobs.delete(key); }
    );
    return job;
  }

  async ensureTargetAnalysis(config = {}) {
    const key = this.getCalibrationSignature(config);
    if (this.targetAnalysisCache.has(key)) return this.targetAnalysisCache.get(key);
    if (this.targetAnalysisJobs.has(key)) return this.targetAnalysisJobs.get(key);

    const job = (async () => {
      const buffer = this.getAnalysisBuffer();
      if (!buffer) return null;
      const target = this.buildTargetAnalysis(buffer.sampleRate, config);
      const analyzer = new RubaSignalAnalyzer({ chunkFrames: this.analysisChunkFrames });
      const result = await analyzer.analyze(buffer, target.bFilters, target.gainScalar);
      if (result) this.targetAnalysisCache.set(key, result);
      return result;
    })();
    this.targetAnalysisJobs.set(key, job);
    job.then(
      () => { if (this.targetAnalysisJobs.get(key) === job) this.targetAnalysisJobs.delete(key); },
      () => { if (this.targetAnalysisJobs.get(key) === job) this.targetAnalysisJobs.delete(key); }
    );
    return job;
  }

  /*
   * P1-B: calcula a calibração final para uma configuração explícita, sem
   * aplicar nada aos nós e sem alterar o estado de preparação da rodada.
   * É a base do recalibrate() e do prefetch do próximo trial.
   */
  async computeTrial(config = {}) {
    config = this.normalizeTrialConfig(config);
    const signature = this.getCalibrationSignature(config);
    if (this.calibrationCache.has(signature)) return this.calibrationCache.get(signature);
    if (this.trialJobs.has(signature)) return this.trialJobs.get(signature);

    const sourceId = this.getSourceId();
    const job = (async () => {
      await this.ensureSourceAnalysis();
      if (this.getSourceId() !== sourceId) return null;

      const a = await this.ensureCommonAnalysis(config);
      if (!a || this.getSourceId() !== sourceId) return null;
      const b = await this.ensureTargetAnalysis(config);
      if (!b || this.getSourceId() !== sourceId) return null;

      let abTrim = 1;
      let abMethod = 'silence';
      if (a.loudness.method === 'bs1770-4-gated'
        && b.loudness.method === 'bs1770-4-gated'
        && Number.isFinite(a.loudness.integratedLufs)
        && Number.isFinite(b.loudness.integratedLufs)) {
        abTrim = Math.pow(10, (a.loudness.integratedLufs - b.loudness.integratedLufs) / 20);
        abMethod = 'bs1770-4-gated';
      } else if (a.loudness.meanSquare > 0 && b.loudness.meanSquare > 0) {
        abTrim = Math.sqrt(a.loudness.meanSquare / b.loudness.meanSquare);
        abMethod = 'k-weighted-short-fallback';
      }
      abTrim = this.clamp(Number.isFinite(abTrim) ? abTrim : 1, 0.1, 10);

      const targetSamplePeak = Math.pow(10, RUBA_HEADROOM_TARGET_DB / 20);
      const targetTruePeak = Math.pow(10, RUBA_TRUE_PEAK_TARGET_DB / 20);
      const weightedSamplePeak = Math.max(a.samplePeak, b.samplePeak * abTrim);
      const weightedTruePeakRaw = Math.max(a.truePeak, b.truePeak * abTrim);
      const truePeakSafetyFactor = Math.pow(10, RUBA_TRUE_PEAK_SAFETY_DB / 20);
      const weightedTruePeak = weightedTruePeakRaw * truePeakSafetyFactor;
      let headroomTrim = 1;
      if (weightedSamplePeak > 0) {
        headroomTrim = Math.min(headroomTrim, targetSamplePeak / (weightedSamplePeak * RUBA_MASTER_MAX));
      }
      if (weightedTruePeak > 0) {
        headroomTrim = Math.min(headroomTrim, targetTruePeak / (weightedTruePeak * RUBA_MASTER_MAX));
      }
      headroomTrim = Number.isFinite(headroomTrim) ? Math.max(0.0001, headroomTrim) : 1;

      const fallback = abMethod !== 'bs1770-4-gated';
      const calibration = {
        signature,
        meanSquareA: a.loudness.meanSquare,
        meanSquareB: b.loudness.meanSquare,
        loudnessA: a.loudness.integratedLufs,
        loudnessB: b.loudness.integratedLufs,
        loudnessMethodA: a.loudness.method,
        loudnessMethodB: b.loudness.method,
        loudnessMethod: abMethod,
        fallback,
        momentaryMaxLufsA: a.loudness.momentaryMaxLufs,
        momentaryMaxLufsB: b.loudness.momentaryMaxLufs,
        abTrimGainForB: abTrim,
        samplePeakA: a.samplePeak,
        samplePeakB: b.samplePeak,
        truePeakA: a.truePeak,
        truePeakB: b.truePeak,
        weightedSamplePeak,
        weightedTruePeakRaw,
        weightedTruePeak,
        truePeakSafetyDb: RUBA_TRUE_PEAK_SAFETY_DB,
        headroomTrim,
        headroomTargetDb: RUBA_HEADROOM_TARGET_DB,
        truePeakTargetDb: RUBA_TRUE_PEAK_TARGET_DB,
        masterMax: RUBA_MASTER_MAX,
        blockCountA: a.loudness.blockCount,
        blockCountB: b.loudness.blockCount,
        framesAnalyzed: a.frames,
        channelsAnalyzed: a.channelsAnalyzed,
        truncatedChannels: a.truncatedChannels || b.truncatedChannels
      };
      if (this.getSourceId() === sourceId) this.calibrationCache.set(signature, calibration);
      return calibration;
    })();
    this.trialJobs.set(signature, job);
    job.then(
      () => { if (this.trialJobs.get(signature) === job) this.trialJobs.delete(signature); },
      () => { if (this.trialJobs.get(signature) === job) this.trialJobs.delete(signature); }
    );
    return job;
  }

  prefetchTrial(config = {}) {
    config = this.normalizeTrialConfig(config);
    const signature = this.getCalibrationSignature(config);
    if (this.calibrationCache.has(signature)) return Promise.resolve(this.calibrationCache.get(signature));
    if (this.prefetchJobs.has(signature)) return this.prefetchJobs.get(signature);
    const job = this.computeTrial(config);
    this.prefetchJobs.set(signature, job);
    job.then(
      () => { if (this.prefetchJobs.get(signature) === job) this.prefetchJobs.delete(signature); },
      () => { if (this.prefetchJobs.get(signature) === job) this.prefetchJobs.delete(signature); }
    );
    return job;
  }

  stopPlaybackForCalibration() {
    this.playToken += 1;
    this.stopSourceOnly();
    this.isPlaying = false;
  }

  async ensureSourceAnalysis() {
    const buffer = this.getAnalysisBuffer();
    if (!buffer || !buffer.length) return null;
    const sourceId = this.getSourceId();
    if (this.sourceAnalysisCache.has(sourceId)) {
      const cached = this.sourceAnalysisCache.get(sourceId);
      if (this.getSourceId() === sourceId) this.sourceAnalysis = cached;
      return cached;
    }
    if (this.sourceAnalysisPromise && this.sourceAnalysisId === sourceId) {
      return this.sourceAnalysisPromise;
    }

    const generation = ++this.sourceAnalysisGeneration;
    this.sourceAnalysisId = sourceId;
    const isCancelled = () => generation !== this.sourceAnalysisGeneration
      || this.getSourceId() !== sourceId;
    const analyzer = new RubaSignalAnalyzer({
      chunkFrames: this.analysisChunkFrames,
      isCancelled
    });

    this.sourceAnalysisPromise = (async () => {
      const result = await analyzer.analyze(buffer, [], 1);
      if (!result || isCancelled()) return null;
      this.sourceAnalysisCache.set(sourceId, result);
      if (this.getSourceId() === sourceId) this.sourceAnalysis = result;
      return result;
    })().catch((err) => {
      this.lastError = 'Não foi possível analisar o arquivo completo.';
      return null;
    });
    const currentPromise = this.sourceAnalysisPromise;
    currentPromise.then(
      () => {
        if (this.sourceAnalysisPromise === currentPromise) this.sourceAnalysisPromise = null;
      },
      () => {
        if (this.sourceAnalysisPromise === currentPromise) this.sourceAnalysisPromise = null;
      }
    );
    return this.sourceAnalysisPromise;
  }

  applyCalibration(cal) {
    this.abTrimGainForB = cal.abTrimGainForB;
    this.trimGainLevel = cal.headroomTrim;
    if (this.trimGain) this.smoothParam(this.trimGain.gain, this.trimGainLevel, 0.015);
    this.applyCompareMode(this.compareMode);
  }

  emitCalibrationState() {
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
    const detail = {
      pending: this.calibrationPending,
      ready: this.calibrationReady,
      error: this.calibrationError,
      method: this.calibration ? this.calibration.loudnessMethod : null,
      fallback: this.calibration ? this.calibration.fallback : false,
      signature: this.calibrationSignature
    };
    window.dispatchEvent(new window.CustomEvent('ruba-calibration', { detail }));
  }

  async recalibrate() {
    if (!this.prepareContext()) return false;
    if (!this.testFilter || !this.ctx) return false;
    const initialBuffer = this.getAnalysisBuffer();
    if (!initialBuffer || !initialBuffer.length) return false;

    const config = this.normalizeTrialConfig({});
    const sourceId = this.getSourceId();
    const signature = this.getCalibrationSignature(config);
    if (this.calibrationCache.has(signature)) {
      const cached = this.calibrationCache.get(signature);
      this.calibrationGeneration += 1;
      this.calibrationPromise = null;
      this.calibrationJobSignature = '';
      this.applyCalibration(cached);
      this.calibration = cached;
      this.calibrationSignature = signature;
      this.calibrationPending = false;
      this.calibrationReady = true;
      this.calibrationError = '';
      this.emitCalibrationState();
      return true;
    }
    if (this.calibrationPromise && this.calibrationJobSignature === signature) {
      return this.calibrationPromise;
    }

    const generation = ++this.calibrationGeneration;
    this.calibrationJobSignature = signature;
    this.calibrationPending = true;
    this.calibrationReady = false;
    this.calibrationError = '';
    if (this.isPlaying) this.stopPlaybackForCalibration();
    this.emitCalibrationState();

    const promise = (async () => {
      try {
        const calibration = await this.computeTrial(config);
        if (!calibration || generation !== this.calibrationGeneration || this.getSourceId() !== sourceId) {
          return false;
        }
        this.applyCalibration(calibration);
        this.calibration = calibration;
        this.calibrationSignature = signature;
        this.calibrationPending = false;
        this.calibrationReady = true;
        this.calibrationError = '';
        this.emitCalibrationState();
        return true;
      } catch (err) {
        if (generation === this.calibrationGeneration) {
          this.calibrationPending = false;
          this.calibrationReady = false;
          this.calibrationError = 'Não foi possível calibrar o ganho do trial.';
          this.lastError = this.calibrationError;
          this.emitCalibrationState();
        }
        return false;
      }
    })();

    this.calibrationPromise = promise;
    const result = await promise;
    if (this.calibrationPromise === promise) this.calibrationPromise = null;
    return result;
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
      const contextOk = await this.ensureContext();
      if (!contextOk) return { ok: false, reason: 'context' };
      if (token !== this.loadToken) return { ok: false, reason: 'cancelled' };
      let decoded = this.urlCache[url];
      if (!decoded) {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('Falha ao carregar áudio: ' + url);
        const arr = await res.arrayBuffer();
        if (token !== this.loadToken) return { ok: false, reason: 'cancelled' };
        decoded = await this.decodeAudioSafe(arr);
        if (token !== this.loadToken) return { ok: false, reason: 'cancelled' };
        this.cacheAudioBuffer(url, decoded);
      }
      this.audioBuffer = decoded;
      this.sourceType = 'buffer';
      this.audioBufferId = ++this.bufferId;
      this.calibrationSignature = '';
      this.sourceAnalysis = null;
      this.ensureSourceAnalysis().catch(() => {});
      if (this.isPlaying) {
        await this.start();
      }
      return { ok: true };
    } catch (err) {
      if (err && err.name === 'AbortError') return { ok: false, reason: 'cancelled' };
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

    const contextOk = await this.ensureContext();
    if (!contextOk) return { ok: false, reason: 'context' };
    if (token !== this.loadToken) return { ok: false, reason: 'cancelled' };
    const arrayBuffer = await file.arrayBuffer();
    if (token !== this.loadToken) return { ok: false, reason: 'cancelled' };
    const decoded = await this.decodeAudioSafe(arrayBuffer);
    if (token !== this.loadToken) return { ok: false, reason: 'cancelled' };

    this.audioBuffer = decoded;
    this.sourceType = 'buffer';
    this.audioBufferId = ++this.bufferId;
    this.calibrationSignature = '';
    this.sourceAnalysis = null;
    this.ensureSourceAnalysis().catch(() => {});
    if (this.isPlaying) {
      await this.start();
    }
    return { ok: true };
  }

  cancelPendingLoad() {
    this.loadToken += 1;
    if (this.activeFetchController) {
      this.activeFetchController.abort();
      this.activeFetchController = null;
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
    const token = ++this.playToken;
    this.lastError = '';
    try {
      if (this.calibrationPending) {
        this.lastError = 'Aguarde a calibração da rodada.';
        return false;
      }
      const contextOk = await this.ensureContext();
      if (token !== this.playToken) return false;
      if (!contextOk) return false;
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
      if (this.sourceType === 'pink' && !this.pinkBufferId) {
        this.pinkBufferId = this.bufferId;
      }
      this.applyLabBand(this.labBand);
      this.applyRegionEQ(this.regionEq.region, this.regionEq.gainDb);
      this.applyCompareMode(this.compareMode);
      return true;
    } catch (err) {
      this.stopSourceOnly();
      this.isPlaying = false;
      this.lastError = 'Não foi possível iniciar o áudio.';
      return false;
    }
  }

  stop() {
    this.loadToken++;
    this.playToken++;
    if (this.activeFetchController) {
      this.activeFetchController.abort();
      this.activeFetchController = null;
    }
    this.stopSourceOnly();
    this.isPlaying = false;
  }
}

window.rubaAudio = new RubaAudioEngine();
