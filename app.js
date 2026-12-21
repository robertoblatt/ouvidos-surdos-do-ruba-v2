/**
 * Ouvidos Surdos do Ruba v2 - app.js completo
 */

const PRESET_TRACKS = window.RUBA_PRESETS || [
  { id: 'jazz',     label: 'Jazz',       url: './jazz.mp3' },
  { id: 'piano',    label: 'Piano (C)',  url: './piano-C.wav' },
  { id: 'pop',      label: 'Pop',        url: './pop.mp3' },
  { id: 'rock',     label: 'Rock',       url: './rock.mp3' },
  { id: 'rock-pop', label: 'Rock / Pop', url: './rock-pop.mp3' }
];

const EQ_BANDS = [
  { id: 'sub',     label: 'Sub-grave',    range: '30 – 80 Hz',     freq: 60,   Q: 1.1 },
  { id: 'bass',    label: 'Grave',        range: '80 – 200 Hz',    freq: 140,  Q: 1.2 },
  { id: 'lowmid',  label: 'Médio-grave',  range: '200 – 500 Hz',   freq: 320,  Q: 1.3 },
  { id: 'mid',     label: 'Médios',       range: '500 Hz – 2 kHz', freq: 1000, Q: 1.4 },
  { id: 'highmid', label: 'Médio-agudo',  range: '2 – 6 kHz',      freq: 3500, Q: 1.4 },
  { id: 'high',    label: 'Agudos / Ar',  range: '6 – 16 kHz',     freq: 10000, Q: 1.1 }
];

const quizState = {
  targetBand: null,
  targetDir: null, // 'boost' | 'cut'
  selectedBand: null,
  selectedDir: null,
  revealed: false,
  score: 0,
  total: 0
};

function setActiveNav(route) {
  document.querySelectorAll('.app-nav a').forEach((link) => {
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
        <span class="band-option-body">
          <strong>${band.label}</strong>
          <small>${band.range}</small>
        </span>
      </button>
    `;
  }).join('');

  root.innerHTML = `
    <section class="page">
      <div class="page-head">
        <div>
          <p class="eyebrow">Ouvidos Surdos do Ruba v2</p>
          <h1>Treino de Equalização (A/B)</h1>
          <p class="lead">Escolha uma faixa de referência — ou suba a sua própria música — e descubra qual região de frequência foi reforçada ou cortada.</p>
        </div>
      </div>

      <div class="card">
        <h3>1. Fonte de áudio</h3>
        <div class="preset-row" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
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

  verifyBtn.addEvent
