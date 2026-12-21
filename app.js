/**
 * Ouvidos Surdos do Ruba v2 - app.js completo
 * Níveis: Iniciante (±6 dB, 6 bandas) | Intermediário (±3 dB, 6 bandas) | Avançado (±1.5 dB, 10 bandas ISO)
 * Feedback visual (✕ rosa claro no erro, ✓ verde-água no acerto) + Curva SVG EQ para Audacity
 */

const PRESET_TRACKS = window.RUBA_PRESETS || [
  { id: 'jazz',     label: 'Jazz',       url: './jazz.mp3' },
  { id: 'piano',    label: 'Piano (C)',  url: './piano-C.wav' },
  { id: 'pop',      label: 'Pop',        url: './pop.mp3' },
  { id: 'rock',     label: 'Rock',       url: './rock.mp3' },
  { id: 'rock-pop', label: 'Rock / Pop', url: './rock-pop.mp3' }
];

const BANDS_6 = [
  { id: 'sub',     label: 'Sub-grave',    range: '30 – 80 Hz',     freq: 60,    Q: 1.1 },
  { id: 'bass',    label: 'Grave',        range: '80 – 200 Hz',    freq: 140,   Q: 1.2 },
  { id: 'lowmid',  label: 'Médio-grave',  range: '200 – 500 Hz',   freq: 320,   Q: 1.3 },
  { id: 'mid',     label: 'Médios',       range: '500 Hz – 2 kHz', freq: 1000,  Q: 1.4 },
  { id: 'highmid', label: 'Médio-agudo',  range: '2 – 6 kHz',      freq: 3500,  Q: 1.4 },
  { id: 'high',    label: 'Agudos / Ar',  range: '6 – 16 kHz',     freq: 10000, Q: 1.1 }
];

const BANDS_10 = [
  { id: 'b31',   label: '31 Hz',  range: 'Sub-grave',    freq: 31,    Q: 1.4 },
  { id: 'b63',   label: '63 Hz',  range: 'Sub-grave',    freq: 63,    Q: 1.4 },
  { id: 'b125',  label: '125 Hz', range: 'Grave',        freq: 125,   Q: 1.4 },
  { id: 'b250',  label: '250 Hz', range: 'Médio-grave',  freq: 250,   Q: 1.4 },
  { id: 'b500',  label: '500 Hz', range: 'Médio-grave',  freq: 500,   Q: 1.4 },
  { id: 'b1k',   label: '1 kHz',  range: 'Médios',       freq: 1000,  Q: 1.4 },
  { id: 'b2k',   label: '2 kHz',  range: 'Médio-agudo',  freq: 2000,  Q: 1.4 },
  { id: 'b4k',   label: '4 kHz',  range: 'Médio-agudo',  freq: 4000,  Q: 1.4 },
  { id: 'b8k',   label: '8 kHz',  range: 'Agudos',       freq: 8000,  Q: 1.4 },
  { id: 'b16k',  label: '16 kHz', range: 'Ar / Brilho',  freq: 16000, Q: 1.4 }
];

const DIFFICULTIES = {
  iniciante: {
    id: 'iniciante',
    label: 'Iniciante',
    gainDb: 6,
    compDb: 2,
    desc: '±6 dB · 6 bandas',
    bands: BANDS_6
  },
  intermediario: {
    id: 'intermediario',
    label: 'Intermediário',
    gainDb: 3,
    compDb: 1,
    desc: '±3 dB · 6 bandas',
    bands: BANDS_6
  },
  avancado: {
    id: 'avancado',
    label: 'Avançado',
    gainDb: 1.5,
    compDb: 0.5,
    desc: '±1,5 dB · 10 bandas ISO',
    bands: BANDS_10
  }
};

const quizState = {
  difficulty: localStorage.getItem('ruba-diff') || 'iniciante',
  targetBand: null,
  targetDir: null,
  selectedBand: null,
  selectedDir: null,
  revealed: false,
  score: Number(localStorage.getItem('ruba-score') || 0),
  total: Number(localStorage.getItem('ruba-total') || 0)
};

function getDiff() {
  return DIFFICULTIES[quizState.difficulty] || DIFFICULTIES.iniciante;
}

function setActiveNav(route) {
  document.querySelectorAll('.side-nav a').forEach((link) => {
    link.classList.toggle('is-active', link.getAttribute('data-route') === route);
  });
}

function pickRandomChallenge() {
  const diff = getDiff();
  const band = diff.bands[Math.floor(Math.random() * diff.bands.length)];
  const dir = Math.random() < 0.5 ? 'boost' : 'cut';
  const gain = dir === 'boost' ? diff.gainDb : -diff.gainDb;
  const compDb = dir === 'boost' ? -diff.compDb : diff.compDb;

  quizState.targetBand = band;
  quizState.targetDir = dir;
  quizState.selectedBand = null;
  quizState.selectedDir = null;
  quizState.revealed = false;

  if (window.rubaAudio) {
    window.rubaAudio.setFilter({
      type: 'peaking',
      frequency: band.freq,
      gain,
      Q: band.Q,
      compDb,
      label: `${band.label} (${gain > 0 ? '+' : ''}${gain} dB)`
    });
  }
}

function formatDb(val) {
  return String(val).replace('.', ',');
}

function buildEqCurveSvg(freq, gainDb, Q) {
  const w = 520, h = 150, padL = 38, padR = 14, padT = 16, padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const minF = 20, maxF = 20000, minDb = -8, maxDb = 8;

  const xOf = (f) => padL + (Math.log10(f / minF) / Math.log10(maxF / minF)) * plotW;
  const yOf = (db) => padT + ((maxDb - db) / (maxDb - minDb)) * plotH;

  const points = [];
  for (let i = 0; i <= 120; i++) {
    const f = minF * Math.pow(maxF / minF, i / 120);
    const oct = Math.log2(f / freq);
    const bw = 1 / Q;
    const db = gainDb * Math.exp(-(oct * oct) / (2 * bw * bw * 0.65));
    points.push(`${xOf(f).toFixed(1)},${yOf(db).toFixed(1)}`);
  }

  const ticks = [
    { f: 31, l: '31' }, { f: 63, l: '63' }, { f: 125, l: '125' }, { f: 250, l: '250' },
    { f: 500, l: '500' }, { f: 1000, l: '1k' }, { f: 2000, l: '2k' }, { f: 4000, l: '4k' },
    { f: 8000, l: '8k' }, { f: 16000, l: '16k' }
  ];

  const tickLines = ticks.map((t) => {
    const x = xOf(t.f).toFixed(1);
    return `
      <line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + plotH}" stroke="rgba(255,255,255,0.08)" />
      <text x="${x}" y="${h - 8}" fill="#9e91c4" font-size="9.5" text-anchor="middle">${t.l}</text>
    `;
  }).join('');

  const zeroY = yOf(0).toFixed(1);
  const peakX = xOf(freq).toFixed(1);
  const peakY = yOf(gainDb).toFixed(1);
  const strokeColor = gainDb >= 0 ? '#38e2c7' : '#f29bc1';

  return `
    <div style="margin-top:12px;background:rgba(15,10,29,0.75);border:1px solid rgba(176,148,255,0.22);border-radius:14px;padding:12px;">
      <svg viewBox="0 0 ${w}${h}" style="width:100%;height:auto;display:block;" aria-label="Curva de equalização aplicada">
        ${tickLines}
        <line x1="${padL}" y1="${zeroY}" x2="${padL + plotW}" y2="${zeroY}" stroke="rgba(255,255,255,0.25)" stroke-dasharray="4 4" />
        <text x="6" y="${yOf(6) + 3}" fill="#9e91c4" font-size="9.5">+6</text>
        <text x="6" y="${yOf(3) + 3}" fill="#9e91c4" font-size="9.5">+3</text>
        <text x="14" y="${yOf(0) + 3}" fill="#9e91c4" font-size="9.5">0</text>
        <text x="6" y="${yOf(-3) + 3}" fill="#9e91c4" font-size="9.5">-3</text>
        <text x="6" y="${yOf(-6) + 3}" fill="#9e91c4" font-size="9.5">-6</text>
        <polyline fill="none" stroke="${strokeColor}" stroke-width="3" points="${points.join(' ')}" />
        <circle cx="${peakX}" cy="${peakY}" r="5" fill="${strokeColor}" />
      </svg>
      <p class="small muted" style="margin:6px 0 0;">
        Parâmetros no Audacity (Peaking EQ): <strong>Frequência ${freq} Hz</strong> · <strong>Ganho${gainDb > 0 ? '+' : ''}${formatDb(gainDb)} dB</strong> · <strong>Q${Q}</strong>
      </p>
    </div>
  `;
}

function renderInicio(root) {
  const pct = quizState.total > 0 ? Math.round((quizState.score / quizState.total) * 100) : 0;

  root.innerHTML = `
    <section class="page">
      <div class="hero">
        <div class="hero-copy">
