/**
 * Ouvidos Surdos do Ruba v2 - app.js completo
 * Visual v1 + Feedback visual (✕ rosa/roxo suave no erro, ✓ na correta) + Curva de Frequência EQ
 */

const PRESET_TRACKS = window.RUBA_PRESETS || [
  { id: 'jazz',     label: 'Jazz',       url: './jazz.mp3' },
  { id: 'piano',    label: 'Piano (C)',  url: './piano-C.wav' },
  { id: 'pop',      label: 'Pop',        url: './pop.mp3' },
  { id: 'rock',     label: 'Rock',       url: './rock.mp3' },
  { id: 'rock-pop', label: 'Rock / Pop', url: './rock-pop.mp3' }
];

const EQ_BANDS = [
  { id: 'sub',     label: 'Sub-grave',    range: '30 – 80 Hz',     freq: 60,    Q: 1.1 },
  { id: 'bass',    label: 'Grave',        range: '80 – 200 Hz',    freq: 140,   Q: 1.2 },
  { id: 'lowmid',  label: 'Médio-grave',  range: '200 – 500 Hz',   freq: 320,   Q: 1.3 },
  { id: 'mid',     label: 'Médios',       range: '500 Hz – 2 kHz', freq: 1000,  Q: 1.4 },
  { id: 'highmid', label: 'Médio-agudo',  range: '2 – 6 kHz',      freq: 3500,  Q: 1.4 },
  { id: 'high',    label: 'Agudos / Ar',  range: '6 – 16 kHz',     freq: 10000, Q: 1.1 }
];

const quizState = {
  targetBand: null,
  targetDir: null,
  selectedBand: null,
  selectedDir: null,
  revealed: false,
  score: Number(localStorage.getItem('ruba-score') || 0),
  total: Number(localStorage.getItem('ruba-total') || 0)
};

function setActiveNav(route) {
  document.querySelectorAll('.side-nav a').forEach((link) => {
    link.classList.toggle('is-active', link.getAttribute('data-route') === route);
  });
}

function pickRandomChallenge() {
  const band = EQ_BANDS[Math.floor(Math.random() * EQ_BANDS.length)];
  const dir = Math.random() < 0.5 ? 'boost' : 'cut';
  const gain = dir === 'boost' ? 6 : -6;
  const compDb = dir === 'boost' ? -2 : 2;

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
      label: `${band.label} (${dir === 'boost' ? '+6 dB' : '-6 dB'})`
    });
  }
}

/* Curva de resposta aproximada do filtro Peaking EQ em SVG (20 Hz a 20 kHz) */
function buildEqCurveSvg(freq, gainDb, Q) {
  const w = 520;
  const h = 150;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const minF = 20;
  const maxF = 20000;
  const minDb = -10;
  const maxDb = 10;

  const xOf = (f) => padL + (Math.log10(f / minF) / Math.log10(maxF / minF)) * plotW;
  const yOf = (db) => padT + ((maxDb - db) / (maxDb - minDb)) * plotH;

  const points = [];
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const f = minF * Math.pow(maxF / minF, i / steps);
    const oct = Math.log2(f / freq);
    const bw = 1 / Q;
    const db = gainDb * Math.exp(-(oct * oct) / (2 * bw * bw * 0.65));
    points.push(`${xOf(f).toFixed(1)},${yOf(db).toFixed(1)}`);
  }

  const ticks = [
    { f: 50, l: '50' },
    { f: 100, l: '100' },
    { f: 500, l: '500' },
    { f: 1000, l: '1k' },
    { f: 5000, l: '5k' },
    { f: 16000, l: '16k' }
  ];

  const tickLines = ticks.map((t) => {
    const x = xOf(t.f).toFixed(1);
    return `
      <line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + plotH}" stroke="rgba(255,255,255,0.08)" />
      <text x="${x}" y="${h - 8}" fill="#9e91c4" font-size="10" text-anchor="middle">${t.l}</text>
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
        <line x1="${padL}" y1="${zeroY}" x2="${padL + plotW}" y2="${zeroY}" stroke="rgba(255,255,
