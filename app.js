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
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;" aria-label="Curva de equalização aplicada">
        ${tickLines}
        <line x1="${padL}" y1="${zeroY}" x2="${padL + plotW}" y2="${zeroY}" stroke="rgba(255,255,255,0.25)" stroke-dasharray="4 4" />
        <text x="6" y="${yOf(6) + 3}" fill="#9e91c4" font-size="10">+6</text>
        <text x="12" y="${yOf(0) + 3}" fill="#9e91c4" font-size="10">0</text>
        <text x="6" y="${yOf(-6) + 3}" fill="#9e91c4" font-size="10">-6</text>
        <polyline fill="none" stroke="${strokeColor}" stroke-width="3" points="${points.join(' ')}" />
        <circle cx="${peakX}" cy="${peakY}" r="5" fill="${strokeColor}" />
      </svg>
      <p class="small muted" style="margin:6px 0 0;">
        Parâmetros no Audacity (Peaking EQ): <strong>Frequência ${freq} Hz</strong> · <strong>Ganho ${gainDb > 0 ? '+' : ''}${gainDb} dB</strong> · <strong>Q ${Q}</strong>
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
          <p class="eyebrow">Do primeiro semitom à cabine</p>
          <h1>Treine o ouvido.<br />Entenda a música.<br />Misture com intenção.</h1>
          <p>
            Percepção auditiva em cinco faixas reais, upload da sua própria música (100% offline),
            equalização, teoria e prática de cabine.
          </p>
          <div class="hero-actions">
            <a href="#/percepcao" class="btn btn-primary">🎧 Treinar meu ouvido</a>
            <a href="#/teoria" class="btn btn-secondary">Ver trilha de teoria</a>
          </div>
          <p class="hero-note">🔒 Áudios próprios processados no seu navegador — sem enviar nada para servidores.</p>
        </div>

        <div class="hero-visual">
          <div class="vinyl" aria-label="Disco de vinil girando com foto do Ruba">
            <div class="vinyl-center">
              <img src="./ruba-orelhudo.jpg" alt="Foto do Ruba" />
            </div>
          </div>
          <span class="vinyl-chip chip-top">8B · Dó maior</span>
          <span class="vinyl-chip chip-bottom-left">Lá menor</span>
          <span class="vinyl-chip chip-bottom-right">♪ 112 BPM</span>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Sequência</div>
          <div class="stat-value">1 dia</div>
          <div class="stat-sub">Continue assim hoje</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Testes de ouvido</div>
          <div class="stat-value">${quizState.total}</div>
          <div class="stat-sub">${pct}% de acerto</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Faixas prontas</div>
          <div class="stat-value">${PRESET_TRACKS.length}</div>
          <div class="stat-sub">+ upload local</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Acertos</div>
          <div class="stat-value">${quizState.score}</div>
          <div class="stat-sub">No seu ritmo</div>
        </div>
      </div>
    </section>
  `;
}

function renderPercepcao(root) {
  if (!quizState.targetBand) {
    pickRandomChallenge();
  }

  const presetButtonsHtml = PRESET_TRACKS.map((track) => {
    const active = window.rubaAudio && window.rubaAudio.sourceType === track.id ? 'is-active' : '';
    return `<button type="button" class="pill-btn preset-btn ${active}" data-track="${track.id}">${track.label}</button>`;
  }).join('');

  const bandButtonsHtml = EQ_BANDS.map((band) => {
    const isSel = quizState.selectedBand === band.id ? 'is-selected' : '';
    return `
      <button type="button" class="band-option ${isSel}" data-band="${band.id}">
        <strong>${band.label}</strong>
        <small>${band.range}</small>
      </button>
    `;
  }).join('');

  root.innerHTML = `
    <section class="page">
      <p class="eyebrow">Ouvidos Surdos do Ruba v2</p>
      <h1 style="margin:0;">Treino de Equalização (A/B)</h1>
      <p class="lead">Escolha uma faixa de referência — ou suba a sua própria música — e descubra qual região de frequência foi reforçada ou cortada.</p>

      <div class="card" style="margin-top:20px;">
        <h3>1. Fonte de áudio</h3>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          ${presetButtonsHtml}
        </div>

        <div class="upload-box">
          <p class="upload-box-title">🎧 Use a sua própria música para treinar</p>
          <p class="upload-box-desc">
            Carregue qualquer arquivo <strong>.mp3, .wav ou .flac</strong> (inclusive faixas longas) que você já conhece de cor — funciona muito melhor para perceber cortes e reforços de frequência.
          </p>
          <input id="audioFileInput" type="file" accept=".mp3,.wav,.flac,audio/*" />
          <p id="uploadStatus" class="upload-box-note">
            ${window.rubaAudio && window.rubaAudio.uploadedFileName
              ? `✅ Arquivo carregado: ${window.rubaAudio.uploadedFileName}`
              : '🔒 Processado 100% no seu navegador: seu arquivo não é enviado para a internet nem salvo em nenhum servidor.'}
          </p>
        </div>
      </div>

      <div class="card" style="margin-top:16px;">
        <h3>2. Ouça e compare A / B</h3>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin:12px 0;">
          <button id="playToggleBtn" type="button" class="btn btn-primary">▶ Tocar</button>
          <button id="modeOrigBtn" type="button" class="btn btn-secondary">A — Original (Flat)</button>
          <button id="modeColBtn" type="button" class="btn btn-ghost">B — Colorido (EQ)</button>
        </div>
        <p id="audioStatus" class="muted small">Clique em Tocar e alterne entre Original e Colorido.</p>
      </div>

      <div class="card" style="margin-top:16px;">
        <h3>3. Qual frequência foi alterada?</h3>
        <div class="band-options" style="margin-top:12px;">
          ${bandButtonsHtml}
        </div>

        <div class="dir-options" style="margin-top:12px;">
          <button type="button" class="dir-option" data-dir="boost">
            <strong>Reforço (+6 dB)</strong>
            <small>Mais energia nessa região</small>
          </button>
          <button type="button" class="dir-option" data-dir="cut">
            <strong>Corte (-6 dB)</strong>
            <small>Menos energia nessa região</small>
          </button>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
          <button id="verifyBtn" type="button" class="btn btn-primary">Verificar resposta</button>
          <button id="nextRoundBtn" type="button" class="btn btn-ghost">Nova rodada</button>
        </div>

        <div id="quizFeedback" style="margin-top:14px;"></div>
      </div>
    </section>
  `;

  bindPercepcaoEvents(root);
}

function markOptionResult(btn, isCorrect, isWrong) {
  btn.style.position = 'relative';
  if (isWrong) {
    btn.style.borderColor = '#f29bc1';
    btn.style.background = 'rgba(242, 155, 193, 0.22)';
    const badge = document.createElement('span');
    badge.textContent = '✕';
    badge.style.cssText = 'position:absolute;top:10px;right:12px;color:#f7b6d2;font-weight:900;font-size:1.1rem;';
    btn.appendChild(badge);
  } else if (isCorrect) {
    btn.style.borderColor = '#38e2c7';
    btn.style.background = 'rgba(56, 226, 199, 0.2)';
    const badge = document.createElement('span');
    badge.textContent = '✓';
    badge.style.cssText = 'position:absolute;top:10px;right:12px;color:#38e2c7;font-weight:900;font-size:1.1rem;';
    btn.appendChild(badge);
  }
}

function bindPercepcaoEvents(root) {
  const playBtn = document.getElementById('playToggleBtn');
  const modeOrigBtn = document.getElementById('modeOrigBtn');
  const modeColBtn = document.getElementById('modeColBtn');
  const audioStatus = document.getElementById('audioStatus');
  const fileInput = document.getElementById('audioFileInput');
  const uploadStatus = document.getElementById('uploadStatus');
  const verifyBtn = document.getElementById('verifyBtn');
  const nextRoundBtn = document.getElementById('nextRoundBtn');
  const feedbackEl = document.getElementById('quizFeedback');

  const updatePlayButton = () => {
    const playing = window.rubaAudio && window.rubaAudio.isPlaying;
    playBtn.textContent = playing ? '⏹ Parar' : '▶ Tocar';
  };

  const updateModeButtons = () => {
    const isCol = window.rubaAudio && window.rubaAudio.mode === 'colorido';
    modeOrigBtn.className = isCol ? 'btn btn-ghost' : 'btn btn-secondary';
    modeColBtn.className = isCol ? 'btn btn-secondary' : 'btn btn-ghost';
    audioStatus.textContent = isCol
      ? 'Ouvindo: B — Colorido (com filtro EQ aplicado)'
      : 'Ouvindo: A — Original (Flat / sem filtro)';
  };

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const trackId = btn.getAttribute('data-track');
      document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      if (window.rubaAudio) {
        audioStatus.textContent = 'Carregando faixa...';
        try {
          await window.rubaAudio.setSourceType(trackId);
          updateModeButtons();
          updatePlayButton();
        } catch (err) {
          audioStatus.textContent = `Erro ao carregar áudio: ${err.message}`;
        }
      }
    });
  });

  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file || !window.rubaAudio) return;
      uploadStatus.textContent = 'Carregando seu arquivo...';
      try {
        const info = await window.rubaAudio.loadAudioFile(file);
        document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('is-active'));
        uploadStatus.textContent = `✅ Arquivo carregado: ${info.name} (${Math.round(info.duration)}s)`;
        updateModeButtons();
        updatePlayButton();
      } catch (err) {
        uploadStatus.textContent = `Erro ao ler o arquivo: ${err.message}`;
      }
    });
  }

  playBtn.addEventListener('click', async () => {
    if (!window.rubaAudio) return;
    if (window.rubaAudio.isPlaying) {
      window.rubaAudio.stop();
      updatePlayButton();
      audioStatus.textContent = 'Reprodução pausada.';
    } else {
      audioStatus.textContent = 'Preparando áudio...';
      try {
        await window.rubaAudio.play();
        updatePlayButton();
        updateModeButtons();
      } catch (err) {
        audioStatus.textContent = `Não foi possível tocar: ${err.message}`;
      }
    }
  });

  modeOrigBtn.addEventListener('click', () => {
    if (!window.rubaAudio) return;
    window.rubaAudio.setMode('original');
    updateModeButtons();
  });

  modeColBtn.addEventListener('click', () => {
    if (!window.rubaAudio) return;
    window.rubaAudio.setMode('colorido');
    updateModeButtons();
  });

  document.querySelectorAll('.band-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (quizState.revealed) return;
      quizState.selectedBand = btn.getAttribute('data-band');
      document.querySelectorAll('.band-option').forEach((b) => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
    });
  });

  document.querySelectorAll('.dir-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (quizState.revealed) return;
      quizState.selectedDir = btn.getAttribute('data-dir');
      document.querySelectorAll('.dir-option').forEach((b) => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
    });
  });

  verifyBtn.addEventListener('click', () => {
    if (quizState.revealed) return;
    if (!quizState.selectedBand || !quizState.selectedDir) {
      feedbackEl.innerHTML = `<p class="muted small">Selecione uma região de frequência e se é Reforço ou Corte antes de verificar.</p>`;
      return;
    }

    quizState.revealed = true;
    quizState.total += 1;

    const okBand = quizState.selectedBand === quizState.targetBand.id;
    const okDir = quizState.selectedDir === quizState.targetDir;
    const acertouTudo = okBand && okDir;
    if (acertouTudo) quizState.score += 1;

    localStorage.setItem('ruba-score', String(quizState.score));
    localStorage.setItem('ruba-total', String(quizState.total));

    // Destaca erros com ✕ rosa claro e acertos com ✓ verde-água
    document.querySelectorAll('.band-option').forEach((btn) => {
      const id = btn.getAttribute('data-band');
      markOptionResult(btn, id === quizState.targetBand.id, id === quizState.selectedBand && !okBand);
    });
    document.querySelectorAll('.dir-option').forEach((btn) => {
      const id = btn.getAttribute('data-dir');
      markOptionResult(btn, id === quizState.targetDir, id === quizState.selectedDir && !okDir);
    });

    const gainDb = quizState.targetDir === 'boost' ? 6 : -6;
    const dirLabel = gainDb > 0 ? 'Reforço (+6 dB)' : 'Corte (-6 dB)';
    const curveHtml = buildEqCurveSvg(quizState.targetBand.freq, gainDb, quizState.targetBand.Q);

    feedbackEl.innerHTML = `
      <div class="callout ${acertouTudo ? 'callout-tip' : 'callout-warning'}">
        <p class="callout-title">${acertouTudo ? '✅ Acertou em cheio!' : '🎯 Quase lá!'}</p>
        <p style="margin:0;">A alteração era <strong>${quizState.targetBand.label} (${quizState.targetBand.range})</strong> com <strong>${dirLabel}</strong>.</p>
        <p class="small muted" style="margin:6px 0 0;">Placar da sessão: ${quizState.score} de ${quizState.total}</p>
        ${curveHtml}
      </div>
    `;
  });

  nextRoundBtn.addEventListener('click', () => {
    pickRandomChallenge();
    renderPercepcao(root);
  });

  updatePlayButton();
  updateModeButtons();
}

function renderPlaceholder(root, title) {
  root.innerHTML = `
    <section class="page">
      <div class="card">
        <h2 style="margin:0 0 8px;">${title}</h2>
        <p class="muted" style="margin:0;">Seção em construção na v2. Volte para <strong>Início</strong> ou <strong>Percepção auditiva</strong>.</p>
      </div>
    </section>
  `;
}

function router() {
  const root = document.getElementById('app-root');
  if (!root) return;

  const hash = window.location.hash || '#/inicio';
  setActiveNav(hash);

  switch (hash) {
    case '#/inicio':
      renderInicio(root);
      break;
    case '#/percepcao':
      renderPercepcao(root);
      break;
    case '#/equalizacao':
      renderPlaceholder(root, 'Equalização & Alvos');
      break;
    case '#/teoria':
      renderPlaceholder(root, 'Teoria musical');
      break;
    case '#/escuta-ativa':
      renderPlaceholder(root, 'DJ & mixagem');
      break;
    case '#/biblioteca':
      renderPlaceholder(root, 'Biblioteca');
      break;
    default:
      window.location.hash = '#/inicio';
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
    btn.textContent = theme === 'light' ? '🌙 Modo escuro' : '☀️ Tema claro';
  };

  applyTheme(saved);

  btn.addEventListener('click', () => {
    const current = root.getAttribute('data-theme') || 'dark';
    applyTheme(current === 'light' ? 'dark' : 'light');
  });
})();
