/**
 * Ouvidos Surdos do Ruba v2 - Interface & Roteador SPA
 * Rotas por hash: #/percepcao, #/equalizacao, #/teoria, #/escuta-ativa, #/biblioteca
 */

const COLORATION_PRESETS = [
  {
    id: 'sub-boost',
    label: 'Reforço de Sub-graves (Low-shelf 90 Hz, +6 dB)',
    type: 'lowshelf',
    frequency: 90,
    gain: 6,
    Q: 0.707,
    compDb: -2.0
  },
  {
    id: 'mud-boost',
    label: 'Embolado / Médio-grave (Peaking 250 Hz, +6 dB)',
    type: 'peaking',
    frequency: 250,
    gain: 6,
    Q: 1.4,
    compDb: -1.8
  },
  {
    id: 'honk-boost',
    label: 'Nasal / Médio (Peaking 1000 Hz, +6 dB)',
    type: 'peaking',
    frequency: 1000,
    gain: 6,
    Q: 1.6,
    compDb: -1.8
  },
  {
    id: 'presence-boost',
    label: 'Presença / Mordida (Peaking 3200 Hz, +6 dB)',
    type: 'peaking',
    frequency: 3200,
    gain: 6,
    Q: 1.5,
    compDb: -1.5
  },
  {
    id: 'air-boost',
    label: 'Brilho / Ar (High-shelf 8000 Hz, +6 dB)',
    type: 'highshelf',
    frequency: 8000,
    gain: 6,
    Q: 0.707,
    compDb: -1.2
  },
  {
    id: 'mud-cut',
    label: 'Corte de Corpo / Médio-grave (Peaking 300 Hz, -7 dB)',
    type: 'peaking',
    frequency: 300,
    gain: -7,
    Q: 1.2,
    compDb: 1.5
  },
  {
    id: 'mid-cut',
    label: 'Som em V / Médio cavado (Peaking 1200 Hz, -7 dB)',
    type: 'peaking',
    frequency: 1200,
    gain: -7,
    Q: 1.2,
    compDb: 1.8
  },
  {
    id: 'dark-cut',
    label: 'Escuro / Corte de agudos (High-shelf 6000 Hz, -7 dB)',
    type: 'highshelf',
    frequency: 6000,
    gain: -7,
    Q: 0.707,
    compDb: 1.5
  }
];

const state = {
  currentTarget: null,
  options: [],
  answered: false,
  selectedId: null,
  score: { correct: 0, total: 0 }
};

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function newRound() {
  const target = COLORATION_PRESETS[Math.floor(Math.random() * COLORATION_PRESETS.length)];
  const distractors = shuffleArray(COLORATION_PRESETS.filter((p) => p.id !== target.id)).slice(0, 3);
  state.currentTarget = target;
  state.options = shuffleArray([target, ...distractors]);
  state.answered = false;
  state.selectedId = null;

  window.rubaAudio.setFilter(target);
  window.rubaAudio.setMode('original');
}

function drawFrequencyCurve(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 760;
  const height = canvas.clientHeight || 240;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  ctx.fillStyle = '#0d1015';
  ctx.fillRect(0, 0, width, height);

  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const minDb = -12;
  const maxDb = 12;
  const dbToY = (db) => padT + ((maxDb - db) / (maxDb - minDb)) * plotH;

  const minLog = Math.log10(20);
  const maxLog = Math.log10(20000);
  const freqToX = (f) => padL + ((Math.log10(f) - minLog) / (maxLog - minLog)) * plotW;

  // Grade horizontal (dB)
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  [-12, -6, 0, 6, 12].forEach((db) => {
    const y = dbToY(db);
    ctx.strokeStyle = db === 0 ? '#5b6678' : '#232a36';
    ctx.lineWidth = db === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();

    ctx.fillStyle = db === 0 ? '#eef1f6' : '#8d98aa';
    ctx.fillText(`${db > 0 ? '+' : ''}${db} dB`, padL - 6, y);
  });

  // Grade vertical (Hz)
  const ticks = [20, 50, 100, 250, 500, 1000, 2000, 5000, 10000, 20000];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ticks.forEach((f) => {
    const x = freqToX(f);
    ctx.strokeStyle = '#232a36';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = '#8d98aa';
    const label = f >= 1000 ? `${f / 1000}k` : `${f}`;
    ctx.fillText(label, x, padT + plotH + 8);
  });

  // Curva real via getFrequencyResponse()
  const { freqs, dbValues } = window.rubaAudio.getFrequencyResponseCurve(256);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < freqs.length; i++) {
    const x = freqToX(freqs[i]);
    const clampedDb = Math.max(minDb, Math.min(maxDb, dbValues[i]));
    const y = dbToY(clampedDb);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function downloadEqTxt() {
  const f = state.currentTarget;
  if (!f) return;
  const content = [
    'Ouvidos Surdos do Ruba v2 - Parâmetros do Filtro EQ',
    '=================================================',
    `Descrição: ${f.label}`,
    `Tipo: ${f.type}`,
    `Frequência: ${f.frequency} Hz`,
    `Ganho: ${f.gain > 0 ? '+' : ''}${f.gain} dB`,
    `Q: ${f.Q}`,
    `Compensação de volume: ${f.compDb > 0 ? '+' : ''}${f.compDb} dB`
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  window.rubaAudio.downloadBlob(blob, `eq-${f.id}.txt`);
}

function renderPercepcao(root) {
  if (!state.currentTarget) {
    newRound();
  }

  const audio = window.rubaAudio;
  const target = state.currentTarget;
  const pct = state.score.total > 0
    ? Math.round((state.score.correct / state.score.total) * 100)
    : 0;

  root.innerHTML = `
    <section class="card">
      <h2>1. Percepção de Coloração (Teste Cego A/B)</h2>
      <p class="muted">Escolha uma fonte sonora, dê Play, alterne entre <strong>Original</strong> e <strong>Colorido</strong> e identifique qual filtro está aplicado.</p>
    </section>

    <section class="card">
      <h3>Fonte Sonora</h3>
      <div class="row">
        <button data-src="piano" class="${audio.sourceType === 'piano' ? 'primary' : ''}">Piano</button>
        <button data-src="guitarra" class="${audio.sourceType === 'guitarra' ? 'primary' : ''}">Guitarra</button>
        <button data-src="violao" class="${audio.sourceType === 'violao' ? 'primary' : ''}">Violão</button>
        <label class="file-label" for="local-audio-input">
          ${audio.uploadedFileName ? `Arquivo: ${audio.uploadedFileName}` : 'Carregar áudio (.mp3, .flac, .wav)'}
        </label>
        <input id="local-audio-input" type="file" accept=".mp3,.flac,.wav,audio/*" />
      </div>
    </section>

    <section class="card">
      <h3>Reprodução e Comparação A/B</h3>
      <div class="row">
        <button id="btn-play-stop" class="primary">${audio.isPlaying ? '⏹ Parar' : '▶ Play'}</button>
        <button id="btn-mode-original" class="${audio.mode === 'original' ? 'ab-active' : ''}">A: Original (Bypass)</button>
        <button id="btn-mode-colorido" class="${audio.mode === 'colorido' ? 'ab-active' : ''}">B: Colorido (EQ)</button>
      </div>
      <div class="status-box">
        Placar: <strong>${state.score.correct}/${state.score.total}</strong> acertos (${pct}%)
      </div>
    </section>

    <section class="card">
      <h3>Qual é a coloração aplicada no modo B?</h3>
      <div class="options-grid" id="options-container">
        ${state.options.map((opt) => {
          let cls = 'option-btn';
          if (state.answered) {
            if (opt.id === target.id) cls += ' correct';
            else if (opt.id === state.selectedId) cls += ' wrong';
          }
          return `<button class="${cls}" data-opt-id="${opt.id}" ${state.answered ? 'disabled' : ''}>${opt.label}</button>`;
        }).join('')}
      </div>

      ${state.answered ? `
        <div class="status-box">
          ${state.selectedId === target.id
            ? `✅ <strong>Acertou!</strong> Era: ${target.label}`
            : `❌ <strong>Errou.</strong> A resposta correta era: ${target.label}`}
          <br />
          <span class="muted">Tipo: ${target.type} | Freq: ${target.frequency} Hz | Ganho: ${target.gain > 0 ? '+' : ''}${target.gain} dB | Q: ${target.Q} | Comp.: ${target.compDb > 0 ? '+' : ''}${target.compDb} dB</span>
        </div>

        <canvas id="freq-curve-canvas" aria-label="Curva de resposta em frequência"></canvas>

        <div class="row" style="margin-top: 0.85rem;">
          <button id="btn-next-round" class="primary">Próxima rodada</button>
          <button id="btn-export-wav">Exportar A/B (.WAV)</button>
          <button id="btn-export-txt">Baixar EQ (.txt)</button>
        </div>
      ` : ''}
    </section>
  `;

  // Eventos: Fonte sonora
  root.querySelectorAll('[data-src]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.setSourceType(btn.dataset.src);
      renderPercepcao(root);
    });
  });

  // Upload de arquivo local
  const fileInput = root.querySelector('#local-audio-input');
  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        await audio.loadAudioFile(file);
        renderPercepcao(root);
      } catch (err) {
        alert('Não foi possível decodificar esse arquivo de áudio.');
      }
    });
  }

  // Play / Stop
  const btnPlay = root.querySelector('#btn-play-stop');
  btnPlay.addEventListener('click', () => {
    if (audio.isPlaying) audio.stop();
    else audio.play();
    renderPercepcao(root);
  });

  // A/B
  const btnOrig = root.querySelector('#btn-mode-original');
  const btnCol = root.querySelector('#btn-mode-colorido');
  btnOrig.addEventListener('click', () => {
    audio.setMode('original');
    btnOrig.classList.add('ab-active');
    btnCol.classList.remove('ab-active');
  });
  btnCol.addEventListener('click', () => {
    audio.setMode('colorido');
    btnCol.classList.add('ab-active');
    btnOrig.classList.remove('ab-active');
  });

  // Alternativas
  root.querySelectorAll('[data-opt-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.answered) return;
      state.answered = true;
      state.selectedId = btn.dataset.optId;
      state.score.total++;
      if (state.selectedId === target.id) {
        state.score.correct++;
      }
      renderPercepcao(root);
    });
  });

  // Pós-resposta: Gráfico + Exportações
  if (state.answered) {
    drawFrequencyCurve(root.querySelector('#freq-curve-canvas'));

    root.querySelector('#btn-next-round').addEventListener('click', () => {
      newRound();
      renderPercepcao(root);
    });

    root.querySelector('#btn-export-wav').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Exportando...';
      try {
        await audio.exportWavPair();
      } catch (err) {
        alert('Erro ao exportar WAV.');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Exportar A/B (.WAV)';
      }
    });

    root.querySelector('#btn-export-txt').addEventListener('click', () => {
      downloadEqTxt();
    });
  }
}

function renderPlaceholder(root, title) {
  root.innerHTML = `
    <section class="card">
      <h2>${title}</h2>
      <p class="muted">Em construção.</p>
    </section>
  `;
}

function router() {
  const hash = window.location.hash || '#/percepcao';
  const root = document.getElementById('app-root');

  document.querySelectorAll('.app-nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === hash);
  });

  switch (hash) {
    case '#/percepcao':
      renderPercepcao(root);
      break;
    case '#/equalizacao':
      renderPlaceholder(root, '2. Equalização');
      break;
    case '#/teoria':
      renderPlaceholder(root, '3. Teoria');
      break;
    case '#/escuta-ativa':
      renderPlaceholder(root, '4. Escuta Ativa');
      break;
    case '#/biblioteca':
      renderPlaceholder(root, '5. Biblioteca');
      break;
    default:
      window.location.hash = '#/percepcao';
  }
}

window.addEventListener('hashchange', router);
window.addEventListener('DOMContentLoaded', router);
(function initThemeToggle() {
  const root = document.documentElement;
  const btn = document.getElementById('themeToggle');
  if (!btn) return;

  const saved = localStorage.getItem('ruba-theme') || 'dark';
  const applyTheme = (theme) => {
    root.setAttribute('data-theme', theme);
    localStorage.setItem('ruba-theme', theme);
    btn.textContent = theme === 'light' ? '🌙 Modo escuro' : '☀️ Modo claro';
  };

  applyTheme(saved);

  btn.addEventListener('click', () => {
    const current = root.getAttribute('data-theme') || 'dark';
    applyTheme(current === 'light' ? 'dark' : 'light');
  });
})();
