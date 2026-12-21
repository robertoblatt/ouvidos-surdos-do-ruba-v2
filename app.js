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

/* Desenha a curva de resposta do filtro Peaking EQ em SVG (20 Hz a 20 kHz) */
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

  const xOf = (f) => padL + (Math.log10(f / minF) / Math.log10(maxF /
