/**
 * Ouvidos Surdos do Ruba v2.5 - app.js completo
 * - 5 faixas reais + Ruído Rosa nativo (Web Audio API) + upload local offline
 * - Laboratório (Explorar bandas): Completo | Grave | Médio | Agudo
 * - 10 bandas ISO agrupadas por região em TODOS os níveis:
 *   Iniciante (±6 dB) | Intermediário (±3 dB) | Avançado (±1,5 dB)
 * - Cartões grandes A (Original) / B (Colorido) estilo estúdio + atalhos A e B
 * - Rótulos descritivos de sensação sonora (ex.: "embolado", "nasal", "presença", "ar")
 * - Gráfico em <canvas> HiDPI (20 Hz a 20 kHz, estilo analisador)
 * - Download de parâmetros EQ (.txt) + limpeza de listeners ao trocar de rota
 */

const PRESET_TRACKS = window.RUBA_PRESETS || [
  { id: 'pink-noise', label: 'Ruído Rosa', type: 'synthetic', band: 'full', url: null },
  { id: 'jazz',       label: 'Jazz',       type: 'file',      band: 'full', url: './jazz.mp3' },
  { id: 'piano',      label: 'Piano (C)',  type: 'file',      band: 'full', url: './piano-C.wav' },
  { id: 'pop',        label: 'Pop',        type: 'file',      band: 'full', url: './pop.mp3' },
  { id: 'rock',       label: 'Rock',       type: 'file',      band: 'full', url: './rock.mp3' },
  { id: 'rock-pop',   label: 'Rock / Pop', type: 'file',      band: 'full', url: './rock-pop.mp3' }
];

const LAB_BANDS = [
  { id: 'full',  label: 'Completo', desc: 'Espectro inteiro (20 Hz – 20 kHz)' },
  { id: 'grave', label: 'Grave',    desc: 'Até 250 Hz (peso e fundação)' },
  { id: 'medio', label: 'Médio',    desc: 'Em torno de 1 kHz (corpo e voz)' },
  { id: 'agudo', label: 'Agudo',    desc: 'Acima de 3,5 kHz (brilho e ar)' }
];

const BANDS_10 = [
  { id: 'b31',  label: '31 Hz',  region: 'Sub-grave',   freq: 31,    Q: 1.4, hint: 'Peso sub-sônico e vibração de palco (muito sutil em fones pequenos).' },
  { id: 'b63',  label: '63 Hz',  region: 'Sub-grave',   freq: 63,    Q: 1.4, hint: 'Fundação do bumbo e do baixo elétrico.' },
  { id: 'b125', label: '125 Hz', region: 'Grave',       freq: 125,   Q: 1.4, hint: 'Corpo e calor; em excesso pode soar "pesado" ou "boomy".' },
  { id: 'b250', label: '250 Hz', region: 'Médio-grave', freq: 250,   Q: 1.4, hint: 'Região do "embolado" / lama (muddiness) quando reforçada demais.' },
  { id: 'b500', label: '500 Hz', region: 'Médio-grave', freq: 500,   Q: 1.4, hint: 'Som de "caixa de papelão" no reforço ou "oco" no corte.' },
  { id: 'b1k',  label: '1 kHz',  region: 'Médios',      freq: 1000,  Q: 1.4, hint: 'Centro dos médios; em excesso lembra "som nasal" ou de telefone.' },
  { id: 'b2k',  label: '2 kHz',  region: 'Médio-agudo', freq: 2000,  Q: 1.4, hint: 'Ataque de voz, guitarras e sensação de proximidade.' },
  { id: 'b4k',  label: '4 kHz',  region: 'Médio-agudo', freq: 4000,  Q: 1.4, hint: 'Presença e definição; em excesso fica agressivo ou estridente.' },
  { id: 'b8k',  label: '8 kHz',  region: 'Agudos / Ar', freq: 8000,  Q: 1.4, hint: 'Brilho, pratos e sibilância ("S" e "T" na voz).' },
  { id: 'b16k', label: '16 kHz', region: 'Agudos / Ar', freq: 16000, Q: 1.4, hint: 'Sensação de "ar", abertura e espaço no topo do espectro.' }
];

const REGION_GROUPS = [
  { name: 'Sub-grave',   ids: ['b31', 'b63'] },
  { name: 'Grave',       ids: ['b125'] },
  { name: 'Médio-grave', ids: ['b250', 'b500'] },
  { name: 'Médios',      ids: ['b1k'] },
  { name: 'Médio-agudo', ids: ['b2k', 'b4k'] },
  { name: 'Agudos / Ar', ids: ['b8k', 'b16k'] }
];

const DIFFICULTIES = {
  iniciante:     { id: 'iniciante',     label: 'Iniciante',     gainDb: 6,   compDb: 2,   desc: '±6 dB · 10 bandas ISO' },
  intermediario: { id: 'intermediario', label: 'Intermediário', gainDb: 3,   compDb: 1,   desc: '±3 dB · 10 bandas ISO' },
  avancado:      { id: 'avancado',      label: 'Avançado',      gainDb: 1.5, compDb: 0.5, desc: '±1,5 dB · 10 bandas ISO' }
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

let routeCleanups = [];

function getDiff() {
  return DIFFICULTIES[quizState.difficulty] || DIFFICULTIES.iniciante;
}

function getBandById(id) {
  return BANDS_10.find((b) => b.id === id) || null;
}

function formatDb(val) {
  return String(val).replace('.', ',');
}

function downloadText(content, filename) {
