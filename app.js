(function () {
  const AUDIO_SOURCES = [
    { id: 'pink', label: 'Ruído Rosa', url: null },
    { id: 'jazz', label: 'Jazz', url: './jazz.mp3' },
    { id: 'piano', label: 'Piano (C)', url: './piano-C.wav' },
    { id: 'pop', label: 'Pop', url: './pop.mp3' },
    { id: 'rock', label: 'Rock', url: './rock.mp3' },
    { id: 'rock-pop', label: 'Rock / Pop', url: './rock-pop.mp3' }
  ];

  const ISO_BANDS = [
    { freq: 31, label: '31 Hz', region: 'low', name: 'Sub-grave' },
    { freq: 63, label: '63 Hz', region: 'low', name: 'Grave' },
    { freq: 125, label: '125 Hz', region: 'low', name: 'Grave' },
    { freq: 250, label: '250 Hz', region: 'mid', name: 'Médio-grave' },
    { freq: 500, label: '500 Hz', region: 'mid', name: 'Médio' },
    { freq: 1000, label: '1 kHz', region: 'mid', name: 'Médio' },
    { freq: 2000, label: '2 kHz', region: 'mid', name: 'Médio-agudo' },
    { freq: 4000, label: '4 kHz', region: 'high', name: 'Agudo' },
    { freq: 8000, label: '8 kHz', region: 'high', name: 'Agudo' },
    { freq: 16000, label: '16 kHz', region: 'high', name: 'Brilho / Ar' }
  ];

  const REGION_LABELS = { low: 'Grave', mid: 'Médio', high: 'Agudo' };

  const state = {
    mode: 'aprender',
    source: 'pink',
    loadingSource: false,
    fileName: '',
    volume: Number(localStorage.getItem('ruba_vol') || 50),

    // Seção 1 do Aprender (Isolar)
    labBand: 'full',

    // Seção 2 do Aprender (Boost/Cut por região)
    labRegion: 'low',
    labRegionGain: 0, // 6 | 0 | -6

    // Seção 3 do Aprender (Prévia Peaking)
    previewFreq: 1000,
    previewGain: 0, // 6 | 0 | -6

    // Teste de Percepção
    levelDb: 6,
    compare: 'A',
    target: { freq: 1000, dir: 'boost', region: 'mid' },
    guessRegion: null,
    guessDir: null,
    guessFreq: null,
    answered: false,
    score: 0,
    rounds: 0
  };

  function pickNewRound() {
    const band = ISO_BANDS[Math.floor(Math.random() * ISO_BANDS.length)];
    const dir = Math.random() > 0.5 ? 'boost' : 'cut';
    state.target = { freq: band.freq, dir, region: band.region };
    state.guessRegion = null;
    state.guessDir = null;
    state.guessFreq = null;
    state.answered = false;
    state.compare = 'A';
    const gainDb = dir === 'boost' ? state.levelDb : -state.levelDb;
    window.rubaAudio.setTestEQ(band.freq, gainDb);
    window.rubaAudio.applyCompareMode('A');
  }

  function updateActiveNav(route) {
    document.querySelectorAll('.nav-item').forEach((a) => {
      a.classList.toggle('is-active', a.dataset.route === route);
    });
  }

  function renderSourceRow() {
    return `
      <div class="source-row">
        ${AUDIO_SOURCES.map((s) => `
          <button type="button" class="pill-btn ${state.source === s.id ? 'is-active' : ''}" data-src="${s.id}">
            ${s.label}
          </button>
        `).join('')}
        <label class="pill-btn ${state.source === 'file' ? 'is-active' : ''}" style="display:inline-flex;align-items:center;cursor:pointer">
          Carregar minha música
          <input type="file" id="audioFileInput" accept="audio/*" hidden />
        </label>
      </div>
      ${state.loadingSource ? `<p style="font-size:.82rem;color:#38e2c7;margin:8px 0 0">Carregando faixa...</p>` : ''}
      ${state.fileName && state.source === 'file' ? `<p style="font-size:.82rem;color:#38e2c7;margin:8px 0 0">Arquivo local: ${state.fileName}</p>` : ''}
    `;
  }

  function renderFrequencyGuideCards() {
    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px">
        <div style="padding:16px;border-radius:14px;background:rgba(23,16,44,.9);border:1px solid rgba(176,148,255,.22)">
          <div style="font-size:.73rem;font-weight:700;color:#38e2c7;text-transform:uppercase;letter-spacing:.06em">Esquerda · 20 – 250 Hz</div>
          <strong style="display:block;font-size:1.02rem;margin:5px 0;color:#f6f3ff">Graves &amp; Sub-graves</strong>
          <p style="margin:0;font-size:.85rem;color:#b7aad8;line-height:1.45">O peso e o impacto que você sente no peito. É onde moram o bumbo da bateria e o contrabaixo.</p>
        </div>
        <div style="padding:16px;border-radius:14px;background:rgba(23,16,44,.9);border:1px solid rgba(176,148,255,.22)">
          <div style="font-size:.73rem;font-weight:700;color:#38e2c7;text-transform:uppercase;letter-spacing:.06em">Meio · 250 Hz – 3 kHz</div>
          <strong style="display:block;font-size:1.02rem;margin:5px 0;color:#f6f3ff">Médios</strong>
          <p style="margin:0;font-size:.85rem;color:#b7aad8;line-height:1.45">O corpo e a clareza da música. Vozes, violão, guitarra, piano e quase toda a melodia vivem aqui.</p>
        </div>
        <div style="padding:16px;border-radius:14px;background:rgba(23,16,44,.9);border:1px solid rgba(176,148,255,.22)">
          <div style="font-size:.73rem;font-weight:700;color:#38e2c7;text-transform:uppercase;letter-spacing:.06em">Direita · 3 – 20 kHz</div>
          <strong style="display:block;font-size:1.02rem;margin:5px 0;color:#f6f3ff">Agudos &amp; Brilho</strong>
          <p style="margin:0;font-size:.85rem;color:#b7aad8;line-height:1.45">O detalhe, o "ar" e a definição. Pratos da bateria, chimbal, respiração da voz e brilho geral.</p>
        </div>
      </div>
    `;
  }

  function drawEqGraph(canvas, freq, gainDb) {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width || 600);
    const h = 190;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#0e0a1a';
    ctx.fillRect(0, 0, w, h);

    const midY = h / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);
    ctx.fillStyle = 'rgba(183,170,216,0.75)';
    ctx.font = '11px sans-serif';
    [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000].forEach((f) => {
      const x = ((Math.log10(f) - minLog) / (maxLog - minLog)) * w;
      ctx.strokeStyle = 'rgba(176,148,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x - 10, h - 8);
    });

    const targetLog = Math.log10(freq);
    ctx.strokeStyle = '#38e2c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= w; x++) {
      const logF = minLog + (x / w) * (maxLog - minLog);
      const dist = (logF - targetLog) / 0.24;
      const db = gainDb * Math.exp(-(dist * dist));
      const y = midY - (db / 9) * (h * 0.42);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function renderHome(root) {
    root.innerHTML = `
      <section class="hero">
        <div>
          <p class="nav-group-label" style="color:#38e2c7">Ouvidos Surdos do Ruba v2.7</p>
          <h1 style="margin:6px 0 6px;font-size:2rem;line-height:1.15">Treine o ouvido para enxergar frequências.</h1>
          <p style="margin:0 0 14px;font-size:1.12rem;font-weight:700;color:#38e2c7">Enxergue as frequências para ouvi-las melhor.</p>
          <p style="color:#dcd3f5;line-height:1.55">Explore as regiões do som no <strong>Laboratório</strong> (em 3 degraus práticos) e depois encare o <strong>Teste de Percepção de Frequências Sonoras</strong> com comparação A/B em 3 passos.</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#/percepcao">Abrir Percepção Auditiva →</a>
            <a class="btn btn-secondary" href="#/equalizacao">Equalização &amp; Alvos</a>
          </div>
        </div>
        <div class="hero-visual">
          <div class="vinyl">
            <div class="vinyl-center">
              <img src="./ruba-orelhudo.jpg" alt="Ruba" />
            </div>
          </div>
          <span class="vinyl-chip chip-top">10 Bandas ISO</span>
          <span class="vinyl-chip chip-bottom-left">Peaking A/B</span>
          <span class="vinyl-chip chip-bottom-right">5 faixas + Ruído</span>
        </div>
      </section>

      <div class="stats-grid">
        <div class="stat-card"><div class="stat-label">Passo 1</div><div class="stat-value">3</div><div class="stat-sub">Regiões gerais</div></div>
        <div class="stat-card"><div class="stat-label">Passo 2</div><div class="stat-value">2</div><div class="stat-sub">Boost ou Cut</div></div>
        <div class="stat-card"><div class="stat-label">Passo 3</div><div class="stat-value">10</div><div class="stat-sub">Bandas ISO (Hz)</div></div>
        <div class="stat-card"><div class="stat-label">Sua sessão</div><div class="stat-value">${state.score}</div><div class="stat-sub">${state.rounds} rodada(s)</div></div>
      </div>

      <section class="card" style="margin-top:20px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:12px">
          <h3 style="margin:0;display:flex;align-items:center;gap:8px">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#38e2c7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2 12h2l3-7 4 14 4-10 3 6 2-3h2"/>
            </svg>
            O que são frequências sonoras?
          </h3>
          <span style="font-size:.78rem;color:#9e91c4">20 Hz (grave) → 20.000 Hz (agudo)</span>
        </div>
        <p style="color:#d7ccf5;line-height:1.6;margin:0 0 16px;font-size:.93rem">
          Todo som é uma vibração no ar. A <strong>frequência</strong> (medida em <strong>Hz</strong>) é simplesmente a velocidade dessa vibração: quanto mais lenta, mais <strong>grave</strong>; quanto mais rápida, mais <strong>aguda</strong>. Uma música inteira acontece ao mesmo tempo em três grandes faixas:
        </p>
        ${renderFrequencyGuideCards()}
      </section>
    `;
  }

  function renderPercepcao(root) {
    const audio = window.rubaAudio;
    audio.setVolume(state.volume);

    const labView = `
      <div class="card">
        <h3>Fonte de áudio &amp; Player</h3>
        ${renderSourceRow()}
        <div class="compare-controls" style="margin-top:16px;margin-bottom:0">
          <button type="button" class="btn btn-primary" id="playToggleBtn">${audio.isPlaying ? '⏸ Pausar' : '▶ Tocar'}</button>
          <div class="vol-wrap">
            <span>🔊 Volume</span>
            <input type="range" id="volSlider" min="0" max="100" value="${state.volume}" />
            <span id="volLabel">${state.volume}%</span>
          </div>
        </div>
      </div>

      <div class="card">
        <h3>Degrau 1 — Isolar faixas (filtros de corte)</h3>
        <p style="font-size:.88rem;color:#c8bde6;margin:0 0 12px">Aqui a música é dividida para você descobrir <strong>o que mora</strong> em cada pedaço do som (cortando o restante):</p>
        <div class="lab-bands">
          <button type="button" class="pill-btn ${state.labBand === 'full' ? 'is-active' : ''}" data-lab="full">Completo (sem corte)</button>
          <button type="button" class="pill-btn ${state.labBand === 'low' ? 'is-active' : ''}" data-lab="low">Passa-graves (Low Pass)</button>
          <button type="button" class="pill-btn ${state.labBand === 'mid' ? 'is-active' : ''}" data-lab="mid">Passa-médios (Band Pass)</button>
          <button type="button" class="pill-btn ${state.labBand === 'high' ? 'is-active' : ''}" data-lab="high">Passa-agudos (High Pass)</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin-top:14px">
          <div style="padding:12px 14px;border-radius:12px;background:rgba(15,10,29,.65);border:1px solid rgba(176,148,255,.16);font-size:.82rem;color:#d7ccf5;line-height:1.45">
            <strong style="color:#38e2c7">Passa-graves (Low Pass):</strong> deixa passar só os graves. É como ouvir uma <em>festa do lado de fora com a porta fechada</em> — só o bum-bum atravessa.
          </div>
          <div style="padding:12px 14px;border-radius:12px;background:rgba(15,10,29,.65);border:1px solid rgba(176,148,255,.16);font-size:.82rem;color:#d7ccf5;line-height:1.45">
            <strong style="color:#38e2c7">Passa-médios (Band Pass):</strong> deixa passar só o meio. É como ouvir música pelo <em>telefone antigo ou megafone</em> — sobra o "miolo" da voz.
          </div>
          <div style="padding:12px 14px;border-radius:12px;background:rgba(15,10,29,.65);border:1px solid rgba(176,148,255,.16);font-size:.82rem;color:#d7ccf5;line-height:1.45">
            <strong style="color:#38e2c7">Passa-agudos (High Pass):</strong> deixa passar só os agudos. É como ouvir um <em>fone fraquinho de longe</em> — some o corpo e sobra o brilho dos pratos.
          </div>
        </div>
      </div>

      <div class="card">
        <h3>Degrau 2 — Subir ou descer a região inteira (Boost &amp; Cut)</h3>
        <p style="font-size:.88rem;color:#c8bde6;margin:0 0 12px">Agora a <strong>música inteira continua tocando</strong> (nada é abafado!). Pense no palco de uma banda: <strong>Boost (Reforço)</strong> é pedir para aquela faixa dar <em>um passo à frente e aumentar o volume</em>; <strong>Cut (Corte)</strong> é dar <em>um passo para trás e abrir espaço</em>.</p>
        <div class="lab-bands">
          <button type="button" class="pill-btn ${state.labRegion === 'low' ? 'is-active' : ''}" data-lab-region="low">Grave (até 250 Hz)</button>
          <button type="button" class="pill-btn ${state.labRegion === 'mid' ? 'is-active' : ''}" data-lab-region="mid">Médio (250 Hz – 3 kHz)</button>
          <button type="button" class="pill-btn ${state.labRegion === 'high' ? 'is-active' : ''}" data-lab-region="high">Agudo (acima de 3 kHz)</button>
        </div>
        <div class="lab-bands" style="margin-top:10px">
          <button type="button" class="pill-btn ${state.labRegionGain === 6 ? 'is-active' : ''}" data-lab-gain="6">Reforço / Boost (+6 dB · pra cima)</button>
          <button type="button" class="pill-btn ${state.labRegionGain === 0 ? 'is-active' : ''}" data-lab-gain="0">Normal (0 dB)</button>
          <button type="button" class="pill-btn ${state.labRegionGain === -6 ? 'is-active' : ''}" data-lab-gain="-6">Corte / Cut (-6 dB · pra baixo)</button>
        </div>
        <div class="info-callout" style="margin-top:14px;margin-bottom:0">
          <strong>Por que o grave pode parecer mais baixo?</strong> Pela <em>curva de Fletcher-Munson</em>, o ouvido humano é menos sensível aos graves em volumes baixos ou médios (e alto-falantes de celular cortam frequências abaixo de 150–200 Hz). Use fones se possível!
        </div>
      </div>

      <div class="card">
        <h3>Degrau 3 — Prévia do pico pontual (Peaking)</h3>
        <p style="font-size:.88rem;color:#c8bde6;margin:0 0 12px">No teste ao lado, não mexemos na faixa inteira — usamos um filtro <strong>Peaking (pico)</strong> em <strong>apenas uma</strong> das 10 bandas ISO, para cima (<em>Boost</em>) ou para baixo (<em>Cut</em>). Experimente antes de encarar o teste:</p>
        <div class="bands-grid">
          ${ISO_BANDS.map((b) => `
            <button type="button" class="band-option ${state.previewFreq === b.freq ? 'is-selected' : ''}" data-preview-freq="${b.freq}">
              <strong>${b.label}</strong>
              <small>${b.name}</small>
            </button>
          `).join('')}
        </div>
        <div class="lab-bands" style="margin-top:12px">
          <button type="button" class="pill-btn ${state.previewGain === 6 ? 'is-active' : ''}" data-preview-gain="6">Pico para cima (+6 dB · Boost)</button>
          <button type="button" class="pill-btn ${state.previewGain === 0 ? 'is-active' : ''}" data-preview-gain="0">Desligado (0 dB)</button>
          <button type="button" class="pill-btn ${state.previewGain === -6 ? 'is-active' : ''}" data-preview-gain="-6">Pico para baixo (-6 dB · Cut)</button>
        </div>
        <canvas class="eq-canvas" id="labPreviewCanvas"></canvas>
      </div>
    `;

    const targetBand = ISO_BANDS.find((b) => b.freq === state.target.freq);
    const regionOk = state.guessRegion === state.target.region;
    const dirOk = state.guessDir === state.target.dir;
    const freqOk = state.guessFreq === state.target.freq;

    const testView = `
      <div class="info-callout">
        <strong>Como ouvir este teste:</strong> o filtro usado aqui é sempre <strong>Peaking (pico/sino)</strong> — ele cria um <strong>pico pontual</strong> em apenas uma frequência específica do espectro, podendo ser <strong>para cima</strong> (<em>Reforço / Boost</em>, subindo acima do restante da música) ou <strong>para baixo</strong> (<em>Corte / Cut</em>, descendo abaixo do restante da música). Ele <strong>não</strong> é uma prateleira (<em>Shelf</em>), que alteraria uma ponta inteira.<br><br>
        <strong>Mapa visual:</strong> pense da esquerda para a direita — <strong>mais para a esquerda</strong> = mais grave (sub-grave e grave); <strong>no meio</strong> = médios; <strong>mais para a direita</strong> = mais agudo.
      </div>

      <div class="card">
        <h3>1. Fonte de áudio &amp; Nível de dificuldade</h3>
        ${renderSourceRow()}
        <div class="level-row" style="margin-top:14px">
          <button type="button" class="pill-btn ${state.levelDb === 6 ? 'is-active' : ''}" data-level="6">Iniciante (±6 dB)</button>
          <button type="button" class="pill-btn ${state.levelDb === 3 ? 'is-active' : ''}" data-level="3">Intermediário (±3 dB)</button>
          <button type="button" class="pill-btn ${state.levelDb === 1.5 ? 'is-active' : ''}" data-level="1.5">Avançado (±1,5 dB)</button>
        </div>
      </div>

      <div class="card">
        <h3>2. Compare (A = Original · B = Colorido)</h3>
        <div class="compare-controls">
          <button type="button" class="btn btn-primary" id="playToggleBtn">${audio.isPlaying ? '⏸ Pausar' : '▶ Tocar'}</button>
          <div class="vol-wrap">
            <span>🔊 Volume</span>
            <input type="range" id="volSlider" min="0" max="100" value="${state.volume}" />
            <span id="volLabel">${state.volume}%</span>
          </div>
        </div>
        <div class="ab-grid">
          <button type="button" class="ab-card ${state.compare === 'A' ? 'is-active' : ''}" data-ab="A">
            <strong>A · Original</strong>
            <small>Sem alteração de equalização</small>
          </button>
          <button type="button" class="ab-card ${state.compare === 'B' ? 'is-active' : ''}" data-ab="B">
            <strong>B · Colorido (com pico Peaking)</strong>
            <small>Tem um pico para cima ou para baixo</small>
          </button>
        </div>
      </div>

      <div class="card">
        <h3>3. Sua resposta (em 3 passos)</h3>

        <div class="step-block" style="margin-top:0;padding-top:0;border-top:none">
          <h4>Passo 1 — Em qual região geral você sentiu a mudança?</h4>
          <div class="step-grid">
            ${['low', 'mid', 'high'].map((r) => `
              <button type="button" class="dir-option ${state.guessRegion === r ? 'is-selected' : ''}" data-guess-region="${r}">
                <strong>${REGION_LABELS[r]}</strong>
                <small>${r === 'low' ? 'Esquerda (31–125 Hz)' : r === 'mid' ? 'Meio (250 Hz–2 kHz)' : 'Direita (4–16 kHz)'}</small>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="step-block">
          <h4>Passo 2 — O pico foi para cima ou para baixo?</h4>
          <div class="step-grid">
            <button type="button" class="dir-option ${state.guessDir === 'boost' ? 'is-selected' : ''}" data-guess-dir="boost">
              <strong>Reforço (aumentou · Boost)</strong>
              <small>+${state.levelDb} dB · pico para cima</small>
            </button>
            <button type="button" class="dir-option ${state.guessDir === 'cut' ? 'is-selected' : ''}" data-guess-dir="cut">
              <strong>Corte (diminuiu · Cut)</strong>
              <small>-${state.levelDb} dB · pico para baixo</small>
            </button>
          </div>
        </div>

        <div class="step-block">
          <h4>Passo 3 — (Opcional) Qual das 10 bandas ISO exatas?</h4>
          <div class="bands-grid">
            ${ISO_BANDS.map((b) => `
              <button type="button" class="band-option ${state.guessFreq === b.freq ? 'is-selected' : ''}" data-guess-freq="${b.freq}">
                <strong>${b.label}</strong>
                <small>${b.name}</small>
              </button>
            `).join('')}
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:18px">
          <button type="button" class="btn btn-secondary" id="checkAnswerBtn">Verificar resposta</button>
          <button type="button" class="btn btn-ghost" id="newRoundBtn">Nova rodada</button>
        </div>

        ${state.answered ? `
          <div class="feedback-box">
            <strong>Resultado:</strong>
            Região (${REGION_LABELS[state.target.region]}): ${regionOk ? '✅ Acertou' : '❌ Errou'} ·
            Direção (${state.target.dir === 'boost' ? 'Reforço / Boost' : 'Corte / Cut'}): ${dirOk ? '✅ Acertou' : '❌ Errou'} ·
            Banda exata (${targetBand.label}): ${state.guessFreq ? (freqOk ? '✅ Acerto cheio!' : '❌ Era ' + targetBand.label) : '— (não selecionada)'}
            <canvas class="eq-canvas" id="resultEqCanvas"></canvas>
          </div>
        ` : ''}
      </div>
    `;

    root.innerHTML = `
      <header style="margin-bottom:8px">
        <p class="nav-group-label" style="color:#38e2c7">Ouvidos Surdos do Ruba v2.7</p>
        <h1 style="margin:4px 0 6px;font-size:1.7rem">Percepção auditiva</h1>
      </header>
      <div class="mode-tabs">
        <button type="button" class="mode-tab ${state.mode === 'aprender' ? 'is-active' : ''}" data-mode="aprender">
          1. Aprender (Laboratório)
          <small>3 degraus: Isolar, Boost/Cut e Pico Peaking</small>
        </button>
        <button type="button" class="mode-tab ${state.mode === 'teste' ? 'is-active' : ''}" data-mode="teste">
          2. Teste de Percepção de Frequências Sonoras
          <small>Comparação A/B em 3 passos (sempre som Completo)</small>
        </button>
      </div>
      ${state.mode === 'aprender' ? labView : testView}
    `;

    // Alternar aba principal
    root.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.mode;
        audio.resetAllFilters();
        if (state.mode === 'teste') {
          const gainDb = state.target.dir === 'boost' ? state.levelDb : -state.levelDb;
          audio.setTestEQ(state.target.freq, gainDb);
          audio.applyCompareMode(state.compare);
        } else {
          audio.applyLabBand(state.labBand);
          audio.applyRegionEQ(state.labRegion, state.labRegionGain);
          if (state.previewGain !== 0) {
            audio.setTestEQ(state.previewFreq, state.previewGain);
            audio.applyCompareMode('B');
          }
        }
        renderPercepcao(root);
      });
    });

    // Fontes de áudio
    root.querySelectorAll('[data-src]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const srcId = btn.dataset.src;
        const found = AUDIO_SOURCES.find((s) => s.id === srcId);
        if (!found) return;
        state.source = srcId;
        if (!found.url) {
          audio.sourceType = 'pink';
          if (audio.isPlaying) audio.start();
          renderPercepcao(root);
          return;
        }
        state.loadingSource = true;
        renderPercepcao(root);
        try {
          await audio.loadUrl(found.url);
        } catch (err) {
          alert('Não foi possível carregar ' + found.label + ' (' + found.url + ').');
        }
        state.loadingSource = false;
        renderPercepcao(root);
      });
    });

    const fileInput = root.querySelector('#audioFileInput');
    if (fileInput) {
      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        state.fileName = file.name;
        state.source = 'file';
        await audio.loadFile(file);
        renderPercepcao(root);
      });
    }

    const playBtn = root.querySelector('#playToggleBtn');
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        if (audio.isPlaying) audio.stop();
        else audio.start();
        renderPercepcao(root);
      });
    }

    const volSlider = root.querySelector('#volSlider');
    const volLabel = root.querySelector('#volLabel');
    if (volSlider) {
      volSlider.addEventListener('input', (e) => {
        state.volume = Number(e.target.value);
        localStorage.setItem('ruba_vol', String(state.volume));
        audio.setVolume(state.volume);
        if (volLabel) volLabel.textContent = `${state.volume}%`;
      });
    }

    // Degrau 1 (Isolar)
    root.querySelectorAll('[data-lab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.labBand = btn.dataset.lab;
        state.labRegionGain = 0;
        state.previewGain = 0;
        audio.applyRegionEQ('none', 0);
        audio.applyCompareMode('A');
        audio.applyLabBand(state.labBand);
        renderPercepcao(root);
      });
    });

    // Degrau 2 (Boost/Cut por região com música inteira)
    root.querySelectorAll('[data-lab-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.labRegion = btn.dataset.labRegion;
        state.labBand = 'full';
        state.previewGain = 0;
        audio.applyLabBand('full');
        audio.applyCompareMode('A');
        audio.applyRegionEQ(state.labRegion, state.labRegionGain);
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-lab-gain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.labRegionGain = Number(btn.dataset.labGain);
        state.labBand = 'full';
        state.previewGain = 0;
        audio.applyLabBand('full');
        audio.applyCompareMode('A');
        audio.applyRegionEQ(state.labRegion, state.labRegionGain);
        renderPercepcao(root);
      });
    });

    // Degrau 3 (Prévia Peaking)
    root.querySelectorAll('[data-preview-freq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.previewFreq = Number(btn.dataset.previewFreq);
        if (state.previewGain === 0) state.previewGain = 6;
        state.labBand = 'full';
        state.labRegionGain = 0;
        audio.applyLabBand('full');
        audio.applyRegionEQ('none', 0);
        audio.setTestEQ(state.previewFreq, state.previewGain);
        audio.applyCompareMode('B');
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-preview-gain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.previewGain = Number(btn.dataset.previewGain);
        state.labBand = 'full';
        state.labRegionGain = 0;
        audio.applyLabBand('full');
        audio.applyRegionEQ('none', 0);
        if (state.previewGain === 0) {
          audio.applyCompareMode('A');
        } else {
          audio.setTestEQ(state.previewFreq, state.previewGain);
          audio.applyCompareMode('B');
        }
        renderPercepcao(root);
      });
    });

    // Teste de Percepção
    root.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.levelDb = Number(btn.dataset.level);
        const gainDb = state.target.dir === 'boost' ? state.levelDb : -state.levelDb;
        audio.setTestEQ(state.target.freq, gainDb);
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-ab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.compare = btn.dataset.ab;
        audio.applyLabBand('full');
        audio.applyRegionEQ('none', 0);
        audio.applyCompareMode(state.compare);
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-guess-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.guessRegion = btn.dataset.guessRegion;
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-guess-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.guessDir = btn.dataset.guessDir;
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-guess-freq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = Number(btn.dataset.guessFreq);
        state.guessFreq = state.guessFreq === f ? null : f;
        renderPercepcao(root);
      });
    });

    const checkBtn = root.querySelector('#checkAnswerBtn');
    if (checkBtn) {
      checkBtn.addEventListener('click', () => {
        if (!state.guessRegion || !state.guessDir) {
          alert('Escolha pelo menos o Passo 1 (região geral) e o Passo 2 (para cima ou para baixo).');
          return;
        }
        state.answered = true;
        state.rounds += 1;
        if (state.guessRegion === state.target.region) state.score += 1;
        if (state.guessDir === state.target.dir) state.score += 1;
        if (state.guessFreq === state.target.freq) state.score += 2;
        renderPercepcao(root);
      });
    }

    const newBtn = root.querySelector('#newRoundBtn');
    if (newBtn) {
      newBtn.addEventListener('click', () => {
        pickNewRound();
        renderPercepcao(root);
      });
    }

    if (state.mode === 'aprender') {
      drawEqGraph(root.querySelector('#labPreviewCanvas'), state.previewFreq, state.previewGain);
    }

    if (state.answered && state.mode === 'teste') {
      const gainDb = state.target.dir === 'boost' ? state.levelDb : -state.levelDb;
      drawEqGraph(root.querySelector('#resultEqCanvas'), state.target.freq, gainDb);
    }
  }

  function renderEqualizacao(root) {
    root.innerHTML = `
      <div class="card">
        <h3>Equalização &amp; Alvos — Curva de Fletcher-Munson</h3>
        <p style="color:#c8bde6;line-height:1.55">As <strong>curvas isofônicas</strong> (Fletcher-Munson / ISO 226) mostram que o nosso ouvido não escuta todas as frequências com a mesma sensibilidade. Em <strong>volumes baixos</strong>, precisamos de muito mais energia nos <strong>graves</strong> (e um pouco nos agudos) para que eles pareçam ter o mesmo volume dos médios (1 kHz – 4 kHz).</p>
        <p style="color:#c8bde6;line-height:1.55"><strong>Peaking (pico) vs. Shelf (prateleira):</strong> o <em>Peaking</em> cria um pico para cima ou para baixo em apenas uma frequência específica; já o <em>Low Shelf</em> e o <em>High Shelf</em> levantam ou abaixam toda uma ponta (todos os graves abaixo ou todos os agudos acima de um ponto).</p>
      </div>
    `;
  }

  function renderPlaceholder(root, title) {
    root.innerHTML = `<div class="card"><h3>${title}</h3><p style="color:#b7aad8">Módulo em construção para as próximas versões do Ouvidos Surdos do Ruba.</p></div>`;
  }

  function router() {
    const hash = window.location.hash || '#/inicio';
    const root = document.getElementById('app-root');
    updateActiveNav(hash);
    if (hash === '#/percepcao') renderPercepcao(root);
    else if (hash === '#/equalizacao') renderEqualizacao(root);
    else if (hash === '#/teoria') renderPlaceholder(root, 'Teoria musical');
    else if (hash === '#/escuta-ativa') renderPlaceholder(root, 'DJ & mixagem');
    else if (hash === '#/biblioteca') renderPlaceholder(root, 'Biblioteca');
    else renderHome(root);
  }

  pickNewRound();
  window.addEventListener('hashchange', router);
  window.addEventListener('DOMContentLoaded', router);
  router();
})();
