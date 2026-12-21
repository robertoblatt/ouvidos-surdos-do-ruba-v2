/**
 * Ouvidos Surdos do Ruba v2 - app.js completo
 * 10 bandas ISO agrupadas por região (Sub-grave → Agudos / Ar) em TODOS os níveis
 * Níveis: Iniciante (±6 dB) | Intermediário (±3 dB) | Avançado (±1,5 dB)
 * Feedback visual (✕ rosa claro no erro, ✓ verde-água no acerto) + Curva SVG EQ para Audacity
 */

const PRESET_TRACKS = window.RUBA_PRESETS || [
  { id: 'jazz',     label: 'Jazz',       url: './jazz.mp3' },
  { id: 'piano',    label: 'Piano (C)',  url: './piano-C.wav' },
  { id: 'pop',      label: 'Pop',        url: './pop.mp3' },
  { id: 'rock',     label: 'Rock',       url: './rock.mp3' },
  { id: 'rock-pop', label: 'Rock / Pop', url: './rock-pop.mp3' }
];

const BANDS_10 = [
  { id: 'b31',  label: '31 Hz',  region: 'Sub-grave',   freq: 31,    Q: 1.4 },
  { id: 'b63',  label: '63 Hz',  region: 'Sub-grave',   freq: 63,    Q: 1.4 },
  { id: 'b125', label: '125 Hz', region: 'Grave',       freq: 125,   Q: 1.4 },
  { id: 'b250', label: '250 Hz', region: 'Médio-grave', freq: 250,   Q: 1.4 },
  { id: 'b500', label: '500 Hz', region: 'Médio-grave', freq: 500,   Q: 1.4 },
  { id: 'b1k',  label: '1 kHz',  region: 'Médios',      freq: 1000,  Q: 1.4 },
  { id: 'b2k',  label: '2 kHz',  region: 'Médio-agudo', freq: 2000,  Q: 1.4 },
  { id: 'b4k',  label: '4 kHz',  region: 'Médio-agudo', freq: 4000,  Q: 1.4 },
  { id: 'b8k',  label: '8 kHz',  region: 'Agudos / Ar', freq: 8000,  Q: 1.4 },
  { id: 'b16k', label: '16 kHz', region: 'Agudos / Ar', freq: 16000, Q: 1.4 }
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
  iniciante: {
    id: 'iniciante',
    label: 'Iniciante',
    gainDb: 6,
    compDb: 2,
    desc: '±6 dB · 10 bandas ISO'
  },
  intermediario: {
    id: 'intermediario',
    label: 'Intermediário',
    gainDb: 3,
    compDb: 1,
    desc: '±3 dB · 10 bandas ISO'
  },
  avancado: {
    id: 'avancado',
    label: 'Avançado',
    gainDb: 1.5,
    compDb: 0.5,
    desc: '±1,5 dB · 10 bandas ISO'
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

function getBandById(id) {
  return BANDS_10.find((b) => b.id === id) || null;
}

function setActiveNav(route) {
  document.querySelectorAll('.side-nav a').forEach((link) => {
    link.classList.toggle('is-active', link.getAttribute('data-route') === route);
  });
}

function pickRandomChallenge() {
  const diff = getDiff();
  const band = BANDS_10[Math.floor(Math.random() * BANDS_10.length)];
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
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;" aria-label="Curva de equalização aplicada">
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
        Parâmetros no Audacity (Peaking EQ): <strong>Frequência ${freq} Hz</strong> · <strong>Ganho ${gainDb > 0 ? '+' : ''}${formatDb(gainDb)} dB</strong> · <strong>Q ${Q}</strong>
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
            10 bandas ISO agrupadas por região e níveis Iniciante, Intermediário e Avançado.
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
          <div class="stat-label">Nível atual</div>
          <div class="stat-value" style="font-size:1.35rem;">${getDiff().label}</div>
          <div class="stat-sub">${getDiff().desc}</div>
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
  const diff = getDiff();
  if (!quizState.targetBand) {
    pickRandomChallenge();
  }

  const diffButtonsHtml = Object.values(DIFFICULTIES).map((d) => {
    const active = d.id === diff.id ? 'is-active' : '';
    return `<button type="button" class="pill-btn diff-btn ${active}" data-diff="${d.id}">${d.label} <span style="opacity:0.8;font-size:0.82rem;">(${d.desc})</span></button>`;
  }).join('');

  const presetButtonsHtml = PRESET_TRACKS.map((track) => {
    const active = window.rubaAudio && window.rubaAudio.sourceType === track.id ? 'is-active' : '';
    return `<button type="button" class="pill-btn preset-btn ${active}" data-track="${track.id}">${track.label}</button>`;
  }).join('');

  const regionGroupsHtml = REGION_GROUPS.map((group) => {
    const btns = group.ids.map((id) => {
      const band = getBandById(id);
      return `
        <button type="button" class="band-option" data-band="${band.id}" style="flex:1 1 82px;min-height:48px;align-items:center;text-align:center;">
          <strong>${band.label}</strong>
        </button>
      `;
    }).join('');
    return `
      <div style="background:rgba(15,10,29,0.45);border:1px solid rgba(176,148,255,0.16);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:0.75rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#a999d6;text-align:center;">
          ${group.name}
        </div>
        <div style="display:flex;gap:8px;">
          ${btns}
        </div>
      </div>
    `;
  }).join('');

  const dbText = formatDb(diff.gainDb);

  root.innerHTML = `
    <section class="page">
      <p class="eyebrow">Ouvidos Surdos do Ruba v2</p>
      <h1 style="margin:0;">Treino de Equalização (A/B)</h1>
      <p class="lead">As 10 bandas ISO ficam organizadas por região em todos os níveis — a dificuldade sobe conforme o ganho fica mais sutil.</p>

      <div class="card" style="margin-top:20px;">
        <h3>Nível de dificuldade</h3>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          ${diffButtonsHtml}
        </div>
      </div>

      <div class="card" style="margin-top:16px;">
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
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin-top:12px;">
          ${regionGroupsHtml}
        </div>

        <div class="dir-options" style="margin-top:14px;">
          <button type="button" class="dir-option" data-dir="boost">
            <strong>Reforço (+${dbText} dB)</strong>
            <small>Mais energia nessa região</small>
          </button>
          <button type="button" class="dir-option" data-dir="cut">
            <strong>Corte (-${dbText} dB)</strong>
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

function styleSelected(btn, selected) {
  if (selected) {
    btn.classList.add('is-selected');
    btn.style.borderColor = '#38e2c7';
    btn.style.background = 'rgba(56, 226, 199, 0.16)';
  } else {
    btn.classList.remove('is-selected');
    btn.style.borderColor = '';
    btn.style.background = '';
  }
}

function markOptionResult(btn, isCorrect, isWrong) {
  btn.style.position = 'relative';
  if (isWrong) {
    btn.style.borderColor = '#f29bc1';
    btn.style.background = 'rgba(242, 155, 193, 0.22)';
    const badge = document.createElement('span');
    badge.textContent = '✕';
    badge.style.cssText = 'position:absolute;top:6px;right:8px;color:#f7b6d2;font-weight:900;font-size:0.95rem;';
    btn.appendChild(badge);
  } else if (isCorrect) {
    btn.style.borderColor = '#38e2c7';
    btn.style.background = 'rgba(56, 226, 199, 0.2)';
    const badge = document.createElement('span');
    badge.textContent = '✓';
    badge.style.cssText = 'position:absolute;top:6px;right:8px;color:#38e2c7;font-weight:900;font-size:0.95rem;';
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

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextDiff = btn.getAttribute('data-diff');
      if (!DIFFICULTIES[nextDiff]) return;
      quizState.difficulty = nextDiff;
      localStorage.setItem('ruba-diff', nextDiff);
      pickRandomChallenge();
      renderPercepcao(root);
    });
  });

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
      document.querySelectorAll('.band-option').forEach((b) => styleSelected(b, false));
      styleSelected(btn, true);
    });
  });

  document.querySelectorAll('.dir-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (quizState.revealed) return;
      quizState.selectedDir = btn.getAttribute('data-dir');
      document.querySelectorAll('.dir-option').forEach((b) => styleSelected(b, false));
      styleSelected(btn, true);
    });
  });

  verifyBtn.addEventListener('click', () => {
    if (quizState.revealed) return;
    if (!quizState.selectedBand || !quizState.selectedDir) {
      feedbackEl.innerHTML = `<p class="muted small">Selecione uma frequência e se é Reforço ou Corte antes de verificar.</p>`;
      return;
    }

    quizState.revealed = true;
    quizState.total += 1;

    const selectedObj = getBandById(quizState.selectedBand);
    const okBand = quizState.selectedBand === quizState.targetBand.id;
    const okRegion = selectedObj && selectedObj.region === quizState.targetBand.region;
    const okDir = quizState.selectedDir === quizState.targetDir;
    const acertouTudo = okBand && okDir;
    if (acertouTudo) quizState.score += 1;

    localStorage.setItem('ruba-score', String(quizState.score));
    localStorage.setItem('ruba-total', String(quizState.total));

    document.querySelectorAll('.band-option').forEach((btn) => {
      const id = btn.getAttribute('data-band');
      markOptionResult(btn, id === quizState.targetBand.id, id === quizState.selectedBand && !okBand);
    });
    document.querySelectorAll('.dir-option').forEach((btn) => {
      const id = btn.getAttribute('data-dir');
      markOptionResult(btn, id === quizState.targetDir, id === quizState.selectedDir && !okDir);
    });

    const diff = getDiff();
    const gainDb = quizState.targetDir === 'boost' ? diff.gainDb : -diff.gainDb;
    const dirLabel = gainDb > 0 ? `Reforço (+${formatDb(diff.gainDb)} dB)` : `Corte (-${formatDb(diff.gainDb)} dB)`;
    const curveHtml = buildEqCurveSvg(quizState.targetBand.freq, gainDb, quizState.targetBand.Q);

    const regionNote = (!okBand && okRegion)
      ? `<p class="small" style="margin:6px 0 0;color:#38e2c7;">✨ Você errou a frequência exata, mas <strong>acertou a região (${quizState.targetBand.region})</strong>!</p>`
      : '';

    feedbackEl.innerHTML = `
      <div class="callout ${acertouTudo ? 'callout-tip' : 'callout-warning'}">
        <p class="callout-title">${acertouTudo ? '✅ Acertou em cheio!' : '🎯 Quase lá!'}</p>
        <p style="margin:0;">A alteração era <strong>${quizState.targetBand.label} (${quizState.targetBand.region})</strong> com <strong>${dirLabel}</strong>.</p>
        ${regionNote}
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
    case '#/inicio': renderInicio(root); break;
    case '#/percepcao': renderPercepcao(root); break;
    case '#/equalizacao': renderPlaceholder(root, 'Equalização & Alvos'); break;
    case '#/teoria': renderPlaceholder(root, 'Teoria musical'); break;
    case '#/escuta-ativa': renderPlaceholder(root, 'DJ & mixagem'); break;
    case '#/biblioteca': renderPlaceholder(root, 'Biblioteca'); break;
    default: window.location.hash = '#/inicio';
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
