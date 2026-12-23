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
  const DIR_LABELS = { boost: 'Reforço (Boost)', cut: 'Corte (Cut)' };
  const TRAIN_MODE_LABELS = {
    polarity: '1. Pico (↑ / ↓)',
    region: '2. Região + Pico',
    full: '3. Completo'
  };
  const STATS_KEY = 'ruba_eq_stats_v2';

  const SVG_PEAK_ARROWS = `
    <svg width="100%" height="36" viewBox="0 0 148 36" fill="none" style="display:block;margin:6px auto 0" aria-hidden="true">
      <rect x="2" y="3" width="98" height="24" rx="5" fill="rgba(14,10,26,0.82)" stroke="rgba(176,148,255,0.3)" stroke-width="1"/>
      <line x1="8" y1="18" x2="94" y2="18" stroke="rgba(255,255,255,0.28)" stroke-width="1" stroke-dasharray="2.5 2.5"/>
      <path d="M 10 18 Q 30 18 51 7 T 92 18" fill="rgba(94,194,183,0.16)" stroke="#5ec2b7" stroke-width="2.2" stroke-linecap="round"/>
      <text x="10" y="34" fill="#a89cc8" font-size="7" font-family="monospace">0 dB · FR</text>
      <path d="M 116 26 V 8 M 111 13 L 116 8 L 121 13" stroke="#5ec2b7" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 134 8 V 26 M 129 21 L 134 26 L 139 21" stroke="#c9b8ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;

  const SVG_REGION_SPECTRUM = `
    <svg width="100%" height="44" viewBox="0 0 220 44" fill="none" style="display:block;margin:6px auto 0" aria-hidden="true">
      <rect x="2" y="3" width="216" height="24" rx="5" fill="rgba(14,10,26,0.82)" stroke="rgba(176,148,255,0.3)" stroke-width="1"/>
      <line x1="74" y1="3" x2="74" y2="27" stroke="rgba(255,255,255,0.16)" stroke-width="0.9"/>
      <line x1="146" y1="3" x2="146" y2="27" stroke="rgba(255,255,255,0.16)" stroke-width="0.9"/>
      <line x1="6" y1="17" x2="214" y2="17" stroke="rgba(255,255,255,0.28)" stroke-width="1" stroke-dasharray="2.5 2.5"/>
      <path d="M 10 17 Q 38 17 42 10 T 70 17 M 78 17 Q 110 17 110 7.5 T 142 17 M 150 17 Q 180 17 186 11 T 212 17" fill="rgba(94,194,183,0.14)" stroke="#5ec2b7" stroke-width="2" stroke-linecap="round"/>
      <text x="38" y="39" fill="#d8cff0" font-size="7.5" text-anchor="middle" font-family="sans-serif">GRAVE</text>
      <text x="110" y="39" fill="#d8cff0" font-size="7.5" text-anchor="middle" font-family="sans-serif">MÉDIO</text>
      <text x="182" y="39" fill="#d8cff0" font-size="7.5" text-anchor="middle" font-family="sans-serif">AGUDO</text>
    </svg>
  `;

  const SVG_FULL_ISO = `
    <svg width="100%" height="44" viewBox="0 0 220 44" fill="none" style="display:block;margin:6px auto 0" aria-hidden="true">
      <rect x="2" y="3" width="216" height="24" rx="5" fill="rgba(14,10,26,0.82)" stroke="rgba(176,148,255,0.3)" stroke-width="1"/>
      <line x1="6" y1="17" x2="214" y2="17" stroke="rgba(255,255,255,0.26)" stroke-width="1" stroke-dasharray="2 2"/>
      <path d="M 10 17 Q 30 17 46 8 T 84 17 T 136 17 T 182 10 T 212 17" fill="rgba(94,194,183,0.14)" stroke="#5ec2b7" stroke-width="2" stroke-linecap="round"/>
      <g fill="#c9b8ff" font-size="6.5" font-family="monospace" text-anchor="middle">
        <text x="18" y="38">31</text>
        <text x="40" y="38">63</text>
        <text x="62" y="38">125</text>
        <text x="84" y="38">250</text>
        <text x="106" y="38">500</text>
        <text x="128" y="38">1k</text>
        <text x="150" y="38">2k</text>
        <text x="172" y="38">4k</text>
        <text x="194" y="38">8k</text>
        <text x="212" y="38">16k</text>
      </g>
    </svg>
  `;

  function scrollTopNow() {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  const stats = (() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STATS_KEY));
      const modes = parsed?.modes && typeof parsed.modes === 'object' ? parsed.modes : {};
      const validLast = ['polarity', 'region', 'full'].includes(parsed?.lastMode)
        ? parsed.lastMode
        : 'polarity';
      return {
        lastMode: validLast,
        modes: {
          polarity: {
            streak: Number(modes.polarity?.streak) || 0,
            best: Number(modes.polarity?.best) || 0
          },
          region: {
            streak: Number(modes.region?.streak) || 0,
            best: Number(modes.region?.best) || 0
          },
          full: {
            streak: Number(modes.full?.streak ?? parsed?.streak) || 0,
            best: Number(modes.full?.best ?? parsed?.best) || 0
          }
        },
        bands: parsed?.bands && typeof parsed.bands === 'object' ? parsed.bands : {}
      };
    } catch {
      return {
        lastMode: 'polarity',
        modes: {
          polarity: { streak: 0, best: 0 },
          region: { streak: 0, best: 0 },
          full: { streak: 0, best: 0 }
        },
        bands: {}
      };
    }
  })();

  function saveStats() {
    try {
      const active = stats.modes[stats.lastMode] || stats.modes.polarity;
      localStorage.setItem(STATS_KEY, JSON.stringify({
        lastMode: stats.lastMode,
        streak: active.streak,
        best: active.best,
        modes: stats.modes,
        bands: stats.bands
      }));
    } catch {
      // ignora erro de armazenamento
    }
  }

  function formatFreq(freq) {
    return freq >= 1000 ? `${freq / 1000} kHz` : `${freq} Hz`;
  }

  function getBandMastery(source, freq) {
    const entry = stats.bands[`${source}:${freq}`];
    if (!entry || !entry.tries) return { ratio: 0, tries: 0, cls: '' };
    const ratio = entry.hits / entry.tries;
    if (entry.tries >= 2 && ratio >= 0.75) return { ratio, tries: entry.tries, cls: 'is-high' };
    if (ratio >= 0.4) return { ratio, tries: entry.tries, cls: 'is-mid' };
    return { ratio, tries: entry.tries, cls: 'is-low' };
  }

  const state = {
    mode: 'aprender',
    trainMode: stats.lastMode,
    source: 'pink',
    loadingSource: false,
    fileName: '',
    volume: Number(localStorage.getItem('ruba_vol') || 50),
    labBand: 'full',
    labRegion: 'low',
    labRegionGain: 0,
    previewFreq: 1000,
    previewGain: 0,
    levelDb: 6,
    compare: 'A',
    target: { freq: 1000, dir: 'boost', region: 'mid' },
    guessRegion: null,
    guessDir: null,
    guessFreq: null,
    answered: false,
    lastCorrect: null,
    score: 0,
    rounds: 0
  };

  function recordBandResult(source, freq, isCorrect) {
    const key = `${source}:${freq}`;
    if (!stats.bands[key]) stats.bands[key] = { hits: 0, tries: 0 };
    stats.bands[key].tries += 1;

    const modeKey = ['polarity', 'region', 'full'].includes(state.trainMode)
      ? state.trainMode
      : 'polarity';
    const bucket = stats.modes[modeKey];
    stats.lastMode = modeKey;

    if (isCorrect) {
      stats.bands[key].hits += 1;
      bucket.streak += 1;
      if (bucket.streak > bucket.best) bucket.best = bucket.streak;
    } else {
      bucket.streak = 0;
    }
    state.lastCorrect = isCorrect;
    saveStats();
  }

  function getRoundPool() {
    if (state.source === 'piano') {
      return ISO_BANDS.filter((b) => b.freq >= 63 && b.freq <= 4000);
    }
    if (state.source === 'pink' && state.trainMode === 'polarity') {
      return ISO_BANDS.filter((b) => b.freq >= 63 && b.freq <= 8000);
    }
    return ISO_BANDS;
  }

  function pickNewRound() {
    const pool = getRoundPool();
    const band = pool[Math.floor(Math.random() * pool.length)];
    const dir = Math.random() > 0.5 ? 'boost' : 'cut';
    state.target = { freq: band.freq, dir, region: band.region };
    state.guessRegion = null;
    state.guessDir = null;
    state.guessFreq = null;
    state.answered = false;
    state.lastCorrect = null;
    state.compare = 'A';
    const gainDb = dir === 'boost' ? state.levelDb : -state.levelDb;
    if (window.rubaAudio) {
      window.rubaAudio.setTestEQ(band.freq, gainDb);
      window.rubaAudio.applyCompareMode('A');
    }
  }

  function renderHud(options = {}) {
    const showModeToggle = Boolean(options.showModeToggle);
    const activeMode = showModeToggle ? state.trainMode : stats.lastMode;
    const activeBucket = stats.modes[activeMode] || stats.modes.polarity;
    const polBucket = stats.modes.polarity;
    const regBucket = stats.modes.region;
    const fullBucket = stats.modes.full;

    const clamped = Math.min(activeBucket.streak, 10);
    const angle = -55 + (clamped / 10) * 107;
    const isLocked = activeBucket.streak >= 3;

    let subText = `Sessão: ${TRAIN_MODE_LABELS[activeMode] || '1. Pico (↑ / ↓)'}`;
    if (state.lastCorrect === true) {
      subText = isLocked ? 'Lock de precisão ativo' : 'Sinal alinhado';
    } else if (state.lastCorrect === false) {
      subText = 'Recalibrando referência';
    }

    return `
      <div class="ruba-hud">
        <div class="vu-card" id="vuCard" title="Precisão e sequência atual">
          <svg class="vu-svg" viewBox="0 0 180 95" aria-label="Medidor VU de desempenho">
            <path d="M 20 82 A 70 70 0 0 1 160 82" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="6" stroke-linecap="round"/>
            <path d="M 125 22 A 70 70 0 0 1 160 82" fill="none" stroke="#ff6b35" stroke-width="6" stroke-linecap="round" opacity="0.65"/>
            <text x="20" y="92" fill="#888" font-size="9" font-family="monospace">-20</text>
            <text x="86" y="18" fill="#888" font-size="9" font-family="monospace">0</text>
            <text x="148" y="92" fill="#ff6b35" font-size="9" font-family="monospace">+3</text>
            <g id="vuNeedle" style="transform-origin: 90px 82px; transform: rotate(${angle}deg); transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);">
              <line x1="90" y1="82" x2="90" y2="20" stroke="#f5f5f5" stroke-width="2.5" stroke-linecap="round"/>
            </g>
            <circle cx="90" cy="82" r="5" fill="#f5f5f5"/>
          </svg>
          <div class="vu-meta">
            <div class="vu-stats">
              <span>SEQ <strong>${activeBucket.streak}</strong></span>
              <span>REC <strong>${activeBucket.best}</strong></span>
              <span class="vu-led ${isLocked ? 'is-on' : ''}" title="Lock de precisão"></span>
            </div>
            <div class="vu-sub">${subText}</div>
            <div class="vu-sub" style="font-size:.74rem;opacity:.82;margin-top:2px">
1. Pico ↑/↓: ${polBucket.streak}/${polBucket.best} · 2. Região+Pico: ${regBucket.streak}/${regBucket.best} · 3. Completo: ${fullBucket.streak}/${fullBucket.best}
            </div>
          </div>
        </div>
        ${showModeToggle ? `
          <div class="mode-toggle" role="group" aria-label="Modo de treino">
            <button type="button" class="mode-btn ${state.trainMode === 'polarity' ? 'is-active' : ''}" data-train-mode="polarity">
              <span>1. Pico</span>${SVG_PEAK_ARROWS}
            </button>
            <button type="button" class="mode-btn ${state.trainMode === 'region' ? 'is-active' : ''}" data-train-mode="region">
              <span>2. Região + Pico</span>${SVG_REGION_SPECTRUM}
            </button>
            <button type="button" class="mode-btn ${state.trainMode === 'full' ? 'is-active' : ''}" data-train-mode="full">
              <span>3. Completo</span>${SVG_FULL_ISO}
            </button>
          </div>
        ` : ''}
      </div>
    `;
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
          <input type="file" class="audio-file-input" accept="audio/*" hidden />
        </label>
      </div>
      ${state.loadingSource ? `<p style="font-size:.9rem;color:#5ec2b7;margin:10px 0 0">Carregando faixa...</p>` : ''}
      ${state.fileName && state.source === 'file' ? `<p style="font-size:.9rem;color:#5ec2b7;margin:10px 0 0">Arquivo local: ${state.fileName}</p>` : ''}
    `;
  }

  function renderFrequencyGuideCards() {
    return `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
        <div style="padding:18px;border-radius:14px;background:rgba(23,16,44,.9);border:1px solid rgba(176,148,255,.22)">
          <div style="font-size:.78rem;font-weight:700;color:#5ec2b7;text-transform:uppercase;letter-spacing:.06em">Esquerda · 20 – 250 Hz</div>
          <strong style="display:block;font-size:1.12rem;margin:6px 0;color:#f6f3ff">Graves &amp; Sub-graves</strong>
          <p style="margin:0;font-size:.94rem;color:#c9bedf;line-height:1.5">O peso e o impacto que você sente no peito. É onde moram o bumbo da bateria e o contrabaixo.</p>
        </div>
        <div style="padding:18px;border-radius:14px;background:rgba(23,16,44,.9);border:1px solid rgba(176,148,255,.22)">
          <div style="font-size:.78rem;font-weight:700;color:#5ec2b7;text-transform:uppercase;letter-spacing:.06em">Meio · 250 Hz – 3 kHz</div>
          <strong style="display:block;font-size:1.12rem;margin:6px 0;color:#f6f3ff">Médios</strong>
          <p style="margin:0;font-size:.94rem;color:#c9bedf;line-height:1.5">O corpo e a clareza da música. Vozes, violão, guitarra, piano e quase toda a melodia vivem aqui.</p>
        </div>
        <div style="padding:18px;border-radius:14px;background:rgba(23,16,44,.9);border:1px solid rgba(176,148,255,.22)">
          <div style="font-size:.78rem;font-weight:700;color:#5ec2b7;text-transform:uppercase;letter-spacing:.06em">Direita · 3 – 20 kHz</div>
          <strong style="display:block;font-size:1.12rem;margin:6px 0;color:#f6f3ff">Agudos &amp; Brilho</strong>
          <p style="margin:0;font-size:.94rem;color:#c9bedf;line-height:1.5">O detalhe, o "ar" e a definição. Pratos da bateria, chimbal, respiração da voz e brilho geral.</p>
        </div>
      </div>
    `;
  }

  function drawEqGraph(canvas, freq, gainDb) {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width || 600);
    const h = 195;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#0e0a1a';
    ctx.fillRect(0, 0, w, h);

    const midY = h / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);
    ctx.fillStyle = 'rgba(195,185,222,0.8)';
    ctx.font = '12px sans-serif';
    [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000].forEach((f) => {
      const x = ((Math.log10(f) - minLog) / (maxLog - minLog)) * w;
      ctx.strokeStyle = 'rgba(176,148,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x - 11, h - 8);
    });

    const targetLog = Math.log10(freq);
    ctx.strokeStyle = '#5ec2b7';
    ctx.lineWidth = 3.2;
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
    const activeBucket = stats.modes[stats.lastMode] || stats.modes.polarity;
    const activeLabel = TRAIN_MODE_LABELS[stats.lastMode] || '1. Pico (↑ / ↓)';

    root.innerHTML = `
      ${renderHud({ showModeToggle: false })}
      <section class="hero">
        <div>
          <p class="nav-group-label" style="color:#5ec2b7">Ouvidos Surdos do Ruba v2.8</p>
          <h1 style="margin:6px 0 8px;font-size:2.15rem;line-height:1.15">Treine o ouvido para enxergar frequências.</h1>
          <p style="margin:0 0 14px;font-size:1.18rem;font-weight:700;color:#5ec2b7">Enxergue as frequências para ouvi-las melhor.</p>
          <p style="color:#e2daf7;line-height:1.6;font-size:1.02rem">Explore as regiões do som no <strong>Laboratório</strong> (em 3 degraus práticos) e depois avance pelos 3 testes: <strong>1. Pico ↑/↓</strong>, <strong>2. Região + Pico</strong> e <strong>3. Completo</strong>.</p>
        </div>
        <div class="hero-visual">
          <div class="vinyl">
            <div class="vinyl-center" style="width:78%;height:78%;border-radius:999px;overflow:hidden;border:3px solid rgba(94,194,183,.85);background:#140d29;padding:4px">
              <img src="./ruba-orelhudo.jpg" alt="Ruba" style="width:100%;height:100%;object-fit:contain;object-position:center;border-radius:999px;display:block" />
            </div>
          </div>
          <span class="vinyl-chip chip-top">10 Bandas ISO</span>
          <span class="vinyl-chip chip-bottom-left">Peaking A/B</span>
          <span class="vinyl-chip chip-bottom-right">5 faixas + Ruído</span>
        </div>
      </section>

      <section class="card" style="margin-top:22px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:12px">
          <h3 style="margin:0;display:flex;align-items:center;gap:8px">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5ec2b7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2 12h2l3-7 4 14 4-10 3 6 2-3h2"/>
            </svg>
            O que são frequências sonoras?
          </h3>
          <span style="font-size:.86rem;color:#b2a4d8">20 Hz (grave) → 20.000 Hz (agudo)</span>
        </div>
        <p style="color:#dfd6f5;line-height:1.65;margin:0 0 18px;font-size:1rem">
          Todo som é uma vibração no ar. A <strong>frequência</strong> (medida em <strong>Hz</strong>) é simplesmente a velocidade dessa vibração: quanto mais lenta, mais <strong>grave</strong>; quanto mais rápida, mais <strong>aguda</strong>. Uma música inteira acontece ao mesmo tempo em três grandes faixas:
        </p>
        ${renderFrequencyGuideCards()}
      </section>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Teste 1 · Pico ↑ / ↓</div>
          ${SVG_PEAK_ARROWS}
          <div class="stat-sub" style="margin-top:6px">Resposta FR · polaridade</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Teste 2 · Região + Pico</div>
          ${SVG_REGION_SPECTRUM}
          <div class="stat-sub" style="margin-top:6px">3 regiões + subida/descida</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Teste 3 · Completo</div>
          ${SVG_FULL_ISO}
          <div class="stat-sub" style="margin-top:6px">Pico + polaridade + regiões + 10 ISO</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Sequência (${activeLabel})</div>
          <div class="stat-value">${activeBucket.streak}</div>
          <div class="stat-sub">Recorde: ${activeBucket.best}</div>
        </div>
      </div>

      <div style="display:flex;justify-content:flex-end;margin-top:20px">
        <a class="btn btn-primary" href="#/percepcao" style="padding:14px 26px;font-size:1rem">Abrir Percepção Auditiva →</a>
      </div>
    `;
  }

  function renderPercepcao(root) {
    const audio = window.rubaAudio;
    audio.setVolume(state.volume);
    const isPolarity = state.trainMode === 'polarity';
    const isRegion = state.trainMode === 'region';

    const labView = `
      <div class="card">
        <h3>Fonte de áudio &amp; Player</h3>
        ${renderSourceRow()}
        <div class="compare-controls" style="margin-top:18px;margin-bottom:0">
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
        <p style="color:#d2c8ec;margin:0 0 12px">Aqui a música é dividida para você descobrir <strong>o que mora</strong> em cada pedaço do som (cortando o restante):</p>
        <div class="lab-bands">
          <button type="button" class="pill-btn ${state.labBand === 'full' ? 'is-active' : ''}" data-lab="full">Completo (sem corte)</button>
          <button type="button" class="pill-btn ${state.labBand === 'low' ? 'is-active' : ''}" data-lab="low">Passa-graves (Low Pass)</button>
          <button type="button" class="pill-btn ${state.labBand === 'mid' ? 'is-active' : ''}" data-lab="mid">Passa-médios (Band Pass)</button>
          <button type="button" class="pill-btn ${state.labBand === 'high' ? 'is-active' : ''}" data-lab="high">Passa-agudos (High Pass)</button>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:16px">
          <div style="padding:14px 16px;border-radius:12px;background:rgba(15,10,29,.65);border:1px solid rgba(176,148,255,.18);font-size:.92rem;color:#dfd6f5;line-height:1.5">
            <strong style="color:#5ec2b7">Passa-graves (Low Pass):</strong> deixa passar só os graves. É como ouvir uma <em>festa do lado de fora com a porta fechada</em> — só o bum-bum atravessa.
          </div>
          <div style="padding:14px 16px;border-radius:12px;background:rgba(15,10,29,.65);border:1px solid rgba(176,148,255,.18);font-size:.92rem;color:#dfd6f5;line-height:1.5">
            <strong style="color:#5ec2b7">Passa-médios (Band Pass):</strong> deixa passar só o meio. É como ouvir música pelo <em>telefone antigo ou megafone</em> — sobra o "miolo" da voz.
          </div>
          <div style="padding:14px 16px;border-radius:12px;background:rgba(15,10,29,.65);border:1px solid rgba(176,148,255,.18);font-size:.92rem;color:#dfd6f5;line-height:1.5">
            <strong style="color:#5ec2b7">Passa-agudos (High Pass):</strong> deixa passar só os agudos. É como ouvir um <em>fone fraquinho de longe</em> — some o corpo e sobra o brilho dos pratos.
          </div>
        </div>
      </div>

      <div class="card">
        <h3>Degrau 2 — Subir ou descer a região inteira (Boost &amp; Cut)</h3>
        <p style="color:#d2c8ec;margin:0 0 12px">Agora a <strong>música inteira continua tocando</strong> (nada é abafado!). Pense no palco de uma banda: <strong>Boost (Reforço)</strong> é pedir para aquela faixa dar <em>um passo à frente e aumentar o volume</em>; <strong>Cut (Corte)</strong> é dar <em>um passo para trás e abrir espaço</em>.</p>
        <div class="lab-bands">
          <button type="button" class="pill-btn ${state.labRegion === 'low' ? 'is-active' : ''}" data-lab-region="low">Grave (até 250 Hz)</button>
          <button type="button" class="pill-btn ${state.labRegion === 'mid' ? 'is-active' : ''}" data-lab-region="mid">Médio (250 Hz – 3 kHz)</button>
          <button type="button" class="pill-btn ${state.labRegion === 'high' ? 'is-active' : ''}" data-lab-region="high">Agudo (acima de 3 kHz)</button>
        </div>
        <div class="lab-bands" style="margin-top:12px">
          <button type="button" class="pill-btn ${state.labRegionGain === 6 ? 'is-active' : ''}" data-lab-gain="6">Reforço / Boost (+6 dB · pra cima)</button>
          <button type="button" class="pill-btn ${state.labRegionGain === 0 ? 'is-active' : ''}" data-lab-gain="0">Normal (0 dB)</button>
          <button type="button" class="pill-btn ${state.labRegionGain === -6 ? 'is-active' : ''}" data-lab-gain="-6">Corte / Cut (-6 dB · pra baixo)</button>
        </div>
        <div class="info-callout" style="margin-top:16px;margin-bottom:0">
          <strong>Por que o grave pode parecer mais baixo?</strong> Pela <em>curva de Fletcher-Munson</em>, o ouvido humano é menos sensível aos graves em volumes baixos ou médios (e alto-falantes de celular cortam frequências abaixo de 150–200 Hz). Use fones se possível!
        </div>
      </div>

      <div class="card card-hero">
        <h3>Degrau 3 — Prévia do pico pontual (Peaking)</h3>
        <p style="margin:0 0 14px">No teste ao lado, não mexemos na faixa inteira — usamos um filtro <strong>Peaking (pico)</strong> em <strong>apenas uma</strong> das 10 bandas ISO, para cima (<em>Boost</em>) ou para baixo (<em>Cut</em>). Experimente antes de encarar o teste:</p>
        <div class="bands-grid">
          ${ISO_BANDS.map((b) => {
            const mastery = getBandMastery(state.source, b.freq);
            return `
              <button type="button" class="band-option ${state.previewFreq === b.freq ? 'is-selected' : ''}" data-preview-freq="${b.freq}">
                <strong>${b.label}<span class="freq-mastery-dot ${mastery.cls}" title="Domínio: ${Math.round(mastery.ratio * 100)}%"></span></strong>
                <small>${b.name}</small>
              </button>
            `;
          }).join('')}
        </div>
        <div class="lab-bands" style="margin-top:14px">
          <button type="button" class="pill-btn ${state.previewGain === 6 ? 'is-active' : ''}" data-preview-gain="6">Pico para cima (+6 dB · Boost)</button>
          <button type="button" class="pill-btn ${state.previewGain === 0 ? 'is-active' : ''}" data-preview-gain="0">Desligado (0 dB)</button>
          <button type="button" class="pill-btn ${state.previewGain === -6 ? 'is-active' : ''}" data-preview-gain="-6">Pico para baixo (-6 dB · Cut)</button>
        </div>
        <canvas class="eq-canvas" id="labPreviewCanvas"></canvas>
      </div>
    `;

    const targetBand = ISO_BANDS.find((b) => b.freq === state.target.freq) || ISO_BANDS[5];
    const guessBand = ISO_BANDS.find((b) => b.freq === state.guessFreq);
    const regionOk = state.guessRegion === state.target.region;
    const dirOk = state.guessDir === state.target.dir;
    const freqOk = state.guessFreq === state.target.freq;

    const getRegionCls = (r) => {
      if (!state.answered) return state.guessRegion === r ? 'is-selected' : '';
      if (r === state.target.region) return 'is-correct';
      if (r === state.guessRegion) return 'is-wrong';
      return '';
    };

    const getDirCls = (d) => {
      if (!state.answered) return state.guessDir === d ? 'is-selected' : '';
      if (d === state.target.dir) return 'is-correct';
      if (d === state.guessDir) return 'is-wrong';
      return '';
    };

    const getFreqCls = (f) => {
      if (!state.answered) return state.guessFreq === f ? 'is-selected' : '';
      if (f === state.target.freq) return 'is-correct';
      if (f === state.guessFreq) return 'is-wrong';
      return '';
    };

    const markTag = (val, targetVal, guessVal) => {
      if (!state.answered) return '';
      if (val === targetVal) return ' ✓';
      if (val === guessVal) return ' ×';
      return '';
    };

    const polarityBanner = isPolarity ? `
      <div class="polarity-prompt">
        <span>Alvo visível:</span>
        <strong>${formatFreq(state.target.freq)}</strong>
        <small>Ouça A → B e diga apenas se foi subida (↑) ou descida (↓).</small>
      </div>
    ` : '';

    const resultCanvasBlock = state.answered ? `
      <div class="feedback-box">
        <strong>Resumo da curva aplicada (${targetBand.label} · ${DIR_LABELS[state.target.dir]}):</strong>
        <canvas class="eq-canvas" id="resultEqCanvas"></canvas>
      </div>
    ` : '';

    const testAnswerBlock = isPolarity ? `
      <div class="card">
        <h3>1. Pico: subida ou descida? ${SVG_PEAK_ARROWS}</h3>
        <div class="step-block" style="margin-top:0;padding-top:0;border-top:none">
          <h4>Em ${formatFreq(state.target.freq)}, o pico foi de subida ou de descida?</h4>
          <div class="step-grid">
            <button type="button" class="dir-option ${getDirCls('boost')}" data-guess-dir="boost">
              <strong>Subida (Reforço · Boost)${markTag('boost', state.target.dir, state.guessDir)}</strong>
              <small>+${state.levelDb} dB · pico para cima</small>
            </button>
            <button type="button" class="dir-option ${getDirCls('cut')}" data-guess-dir="cut">
              <strong>Descida (Corte · Cut)${markTag('cut', state.target.dir, state.guessDir)}</strong>
              <small>-${state.levelDb} dB · pico para baixo</small>
            </button>
          </div>
          ${state.answered ? (
            dirOk
              ? `<p class="step-msg is-ok">✓ Acertou! Em ${formatFreq(state.target.freq)} foi ${DIR_LABELS[state.target.dir]}.</p>`
              : `<p class="step-msg is-err">× Não foi ${DIR_LABELS[state.guessDir]} — era ${DIR_LABELS[state.target.dir]}.</p>`
          ) : ''}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:20px">
          <button type="button" class="btn btn-secondary" id="checkAnswerBtn">Verificar resposta</button>
          <button type="button" class="btn btn-ghost" id="newRoundBtn">Nova rodada</button>
        </div>
        ${resultCanvasBlock}
      </div>
    ` : isRegion ? `
      <div class="card">
        <h3>2. Região + Pico (2 passos)</h3>
        ${SVG_REGION_SPECTRUM}
        <div class="step-block" style="margin-top:12px;padding-top:0;border-top:none">
          <h4>Passo 1 — Em qual das 3 grandes regiões está o pico?</h4>
          <div class="step-grid">
            ${['low', 'mid', 'high'].map((r) => `
              <button type="button" class="dir-option ${getRegionCls(r)}" data-guess-region="${r}">
                <strong>${REGION_LABELS[r]}${markTag(r, state.target.region, state.guessRegion)}</strong>
                <small>${r === 'low' ? 'Esquerda (31–125 Hz)' : r === 'mid' ? 'Meio (250 Hz–2 kHz)' : 'Direita (4–16 kHz)'}</small>
              </button>
            `).join('')}
          </div>
          ${state.answered ? (
            regionOk
              ? `<p class="step-msg is-ok">✓ Acertou! A região era ${REGION_LABELS[state.target.region]}.</p>`
              : `<p class="step-msg is-err">× Você marcou ${REGION_LABELS[state.guessRegion]}, mas era ${REGION_LABELS[state.target.region]}.</p>`
          ) : ''}
        </div>

        <div class="step-block">
          <h4>Passo 2 — O pico foi de subida ou de descida?</h4>
          <div class="step-grid">
            <button type="button" class="dir-option ${getDirCls('boost')}" data-guess-dir="boost">
              <strong>Subida (Reforço · Boost)${markTag('boost', state.target.dir, state.guessDir)}</strong>
              <small>+${state.levelDb} dB · pico para cima</small>
            </button>
            <button type="button" class="dir-option ${getDirCls('cut')}" data-guess-dir="cut">
              <strong>Descida (Corte · Cut)${markTag('cut', state.target.dir, state.guessDir)}</strong>
              <small>-${state.levelDb} dB · pico para baixo</small>
            </button>
          </div>
          ${state.answered ? (
            dirOk
              ? `<p class="step-msg is-ok">✓ Acertou! Foi ${DIR_LABELS[state.target.dir]}.</p>`
              : `<p class="step-msg is-err">× Não foi ${DIR_LABELS[state.guessDir]} — era ${DIR_LABELS[state.target.dir]}.</p>`
          ) : ''}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:20px">
          <button type="button" class="btn btn-secondary" id="checkAnswerBtn">Verificar resposta</button>
          <button type="button" class="btn btn-ghost" id="newRoundBtn">Nova rodada</button>
        </div>
        ${resultCanvasBlock}
      </div>
    ` : `
      <div class="card">
        <h3>3. Teste completo (Região + Pico + 10 bandas ISO)</h3>

        <div class="step-block" style="margin-top:0;padding-top:0;border-top:none">
          <h4>Passo 1 — Em qual região geral você sentiu a mudança?</h4>
          <div class="step-grid">
            ${['low', 'mid', 'high'].map((r) => `
              <button type="button" class="dir-option ${getRegionCls(r)}" data-guess-region="${r}">
                <strong>${REGION_LABELS[r]}${markTag(r, state.target.region, state.guessRegion)}</strong>
                <small>${r === 'low' ? 'Esquerda (31–125 Hz)' : r === 'mid' ? 'Meio (250 Hz–2 kHz)' : 'Direita (4–16 kHz)'}</small>
              </button>
            `).join('')}
          </div>
          ${state.answered ? (
            regionOk
              ? `<p class="step-msg is-ok">✓ Acertou! A mudança estava em ${REGION_LABELS[state.target.region]}.</p>`
              : `<p class="step-msg is-err">× Quase — você marcou ${REGION_LABELS[state.guessRegion]}, mas era ${REGION_LABELS[state.target.region]}.</p>`
          ) : ''}
        </div>

        <div class="step-block">
          <h4>Passo 2 — O pico foi para cima ou para baixo?</h4>
          <div class="step-grid">
            <button type="button" class="dir-option ${getDirCls('boost')}" data-guess-dir="boost">
              <strong>Reforço (aumentou · Boost)${markTag('boost', state.target.dir, state.guessDir)}</strong>
              <small>+${state.levelDb} dB · pico para cima</small>
            </button>
            <button type="button" class="dir-option ${getDirCls('cut')}" data-guess-dir="cut">
              <strong>Corte (diminuiu · Cut)${markTag('cut', state.target.dir, state.guessDir)}</strong>
              <small>-${state.levelDb} dB · pico para baixo</small>
            </button>
          </div>
          ${state.answered ? (
            dirOk
              ? `<p class="step-msg is-ok">✓ Acertou! Foi ${DIR_LABELS[state.target.dir]}.</p>`
              : `<p class="step-msg is-err">× Não foi ${DIR_LABELS[state.guessDir]} — era ${DIR_LABELS[state.target.dir]}.</p>`
          ) : ''}
        </div>

        <div class="step-block">
          <h4>Passo 3 — (Opcional) Qual das 10 bandas ISO exatas?</h4>
          <div class="bands-grid">
            ${ISO_BANDS.map((b) => {
              const mastery = getBandMastery(state.source, b.freq);
              return `
                <button type="button" class="band-option ${getFreqCls(b.freq)}" data-guess-freq="${b.freq}">
                  <strong>${b.label}${markTag(b.freq, state.target.freq, state.guessFreq)}<span class="freq-mastery-dot ${mastery.cls}" title="Domínio: ${Math.round(mastery.ratio * 100)}%"></span></strong>
                  <small>${b.name}</small>
                </button>
              `;
            }).join('')}
          </div>
          ${state.answered && state.guessFreq ? (
            freqOk
              ? `<p class="step-msg is-ok">✓ Acerto cheio! Banda exata: ${targetBand.label}.</p>`
              : `<p class="step-msg is-err">× Você marcou ${guessBand?.label || ''}, mas a banda exata era ${targetBand.label}.</p>`
          ) : (state.answered ? `<p class="step-msg is-ok">A banda exata era ${targetBand.label}.</p>` : '')}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:20px">
          <button type="button" class="btn btn-secondary" id="checkAnswerBtn">Verificar resposta</button>
          <button type="button" class="btn btn-ghost" id="newRoundBtn">Nova rodada</button>
        </div>

        ${resultCanvasBlock}
      </div>
    `;

    const testView = `
      <div class="card" style="margin-top:0">
        <h3>Fonte de áudio &amp; Nível de dificuldade</h3>
        ${renderSourceRow()}
        <div class="level-row" style="margin-top:14px">
          <button type="button" class="pill-btn ${state.levelDb === 6 ? 'is-active' : ''}" data-level="6">Iniciante (±6 dB)</button>
          <button type="button" class="pill-btn ${state.levelDb === 3 ? 'is-active' : ''}" data-level="3">Intermediário (±3 dB)</button>
          <button type="button" class="pill-btn ${state.levelDb === 1.5 ? 'is-active' : ''}" data-level="1.5">Avançado (±1,5 dB)</button>
        </div>
      </div>

      ${polarityBanner}

      <div class="card card-hero" style="margin-top:0">
        <h3>Compare (A = Original · B = Colorido) — subiu ou desceu?</h3>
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
            <small>
              A faixa ganhou presença/brilho
              <svg width="14" height="14" viewBox="0 0 24 24" fill="#5ec2b7" stroke="#5ec2b7" stroke-width="1.6" style="vertical-align:-2px;margin:0 2px;filter:drop-shadow(0 0 5px rgba(94,194,183,.75))" aria-hidden="true">
                <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z"/>
              </svg>
              ou recuou/escureceu
              <svg width="13" height="13" viewBox="0 0 24 24" fill="#c9b8ff" stroke="#c9b8ff" stroke-width="1.6" style="vertical-align:-2px;margin:0 2px;filter:drop-shadow(0 0 5px rgba(154,116,255,.65))" aria-hidden="true">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>
              </svg>?
              Subiu ou desceu?
            </small>
          </button>
        </div>
      </div>

      ${testAnswerBlock}

      <div class="info-callout">
        <strong>Como ouvir este teste:</strong> o filtro usado aqui é sempre <strong>Peaking (pico/sino)</strong> — ele cria um <strong>pico pontual</strong> em apenas uma frequência específica do espectro, podendo ser <strong>para cima</strong> (<em>Reforço / Boost</em>) ou <strong>para baixo</strong> (<em>Corte / Cut</em>).<br><br>
        <strong>Mapa visual:</strong> esquerda = graves · meio = médios · direita = agudos.
      </div>
    `;

    root.innerHTML = `
      <header style="margin-bottom:8px">
        <p class="nav-group-label" style="color:#5ec2b7">Ouvidos Surdos do Ruba v2.8</p>
        <h1 style="margin:4px 0 6px;font-size:1.85rem">Percepção auditiva</h1>
      </header>
      ${renderHud({ showModeToggle: true })}
      <div class="mode-tabs" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px">
        <button type="button" class="mode-tab ${state.mode === 'aprender' ? 'is-active' : ''}" data-mode="aprender">
1. Aprender (Laboratório)
          <small>3 degraus: Isolar, Boost/Cut e Pico Peaking</small>
        </button>
        <button type="button" class="mode-tab ${state.mode === 'teste' ? 'is-active' : ''}" data-mode="teste" style="grid-column:span 2">
2. Teste de Percepção de Frequências Sonoras
          <small>Escada: 1. Pico ↑/↓ → 2. Região+Pico → 3. Completo</small>
        </button>
      </div>
      ${state.mode === 'aprender' ? labView : testView}
    `;

    root.querySelectorAll('[data-train-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.trainMode = btn.dataset.trainMode;
        stats.lastMode = state.trainMode;
        saveStats();
        state.mode = 'teste';
        audio.resetAllFilters();
        pickNewRound();
        renderPercepcao(root);
        scrollTopNow();
      });
    });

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
        scrollTopNow();
      });
    });

    root.querySelectorAll('[data-src]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const srcId = btn.dataset.src;
        const found = AUDIO_SOURCES.find((s) => s.id === srcId);
        if (!found) return;
        state.source = srcId;
        if (!found.url) {
          audio.sourceType = 'pink';
          if (audio.isPlaying) audio.start();
          pickNewRound();
          renderPercepcao(root);
          return;
        }
        state.loadingSource = true;
        renderPercepcao(root);
        try {
          await audio.loadUrl(found.url);
          pickNewRound();
        } catch {
          alert('Não foi possível carregar ' + found.label + ' (' + found.url + ').');
        }
        state.loadingSource = false;
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('.audio-file-input').forEach((fileInput) => {
      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        state.fileName = file.name;
        state.source = 'file';
        await audio.loadFile(file);
        pickNewRound();
        renderPercepcao(root);
      });
    });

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
        if (state.trainMode === 'polarity') {
          if (!state.guessDir) {
            alert('Escolha Subida (Boost) ou Descida (Cut).');
            return;
          }
          const isCorrect = state.guessDir === state.target.dir;
          state.answered = true;
          state.rounds += 1;
          if (isCorrect) state.score += 1;
          recordBandResult(state.source, state.target.freq, isCorrect);
          renderPercepcao(root);
          return;
        }

        if (state.trainMode === 'region') {
          if (!state.guessRegion || !state.guessDir) {
            alert('Escolha a região geral e se o pico foi subida ou descida.');
            return;
          }
          const isCorrect = state.guessRegion === state.target.region && state.guessDir === state.target.dir;
          state.answered = true;
          state.rounds += 1;
          if (state.guessRegion === state.target.region) state.score += 1;
          if (state.guessDir === state.target.dir) state.score += 1;
          recordBandResult(state.source, state.target.freq, isCorrect);
          renderPercepcao(root);
          return;
        }

        if (!state.guessRegion || !state.guessDir) {
          alert('Escolha pelo menos o Passo 1 (região geral) e o Passo 2 (para cima ou para baixo).');
          return;
        }
        const rOk = state.guessRegion === state.target.region;
        const dOk = state.guessDir === state.target.dir;
        const fOk = state.guessFreq === state.target.freq;
        state.answered = true;
        state.rounds += 1;
        if (rOk) state.score += 1;
        if (dOk) state.score += 1;
        if (state.guessFreq && fOk) state.score += 2;
        recordBandResult(state.source, state.target.freq, rOk && dOk);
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
      ${renderHud({ showModeToggle: false })}
      <div class="card">
        <h3>Equalização &amp; Alvos — Curva de Fletcher-Munson</h3>
        <p style="color:#d2c8ec;line-height:1.65">As <strong>curvas isofônicas</strong> (Fletcher-Munson / ISO 226) mostram que o nosso ouvido não escuta todas as frequências com a mesma sensibilidade. Em <strong>volumes baixos</strong>, precisamos de muito mais energia nos <strong>graves</strong> (e um pouco nos agudos) para que eles pareçam ter o mesmo volume dos médios (1 kHz – 4 kHz).</p>
        <p style="color:#d2c8ec;line-height:1.65"><strong>Peaking (pico) vs. Shelf (prateleira):</strong> o <em>Peaking</em> cria um pico para cima ou para baixo em apenas uma frequência específica; já o <em>Low Shelf</em> e o <em>High Shelf</em> levantam ou abaixam toda uma ponta (todos os graves abaixo ou todos os agudos acima de um ponto).</p>
      </div>
    `;
  }

  function renderPlaceholder(root, title) {
    root.innerHTML = `
      ${renderHud({ showModeToggle: false })}
      <div class="card"><h3>${title}</h3><p style="color:#c1b5e0">Módulo em construção para as próximas versões do Ouvidos Surdos do Ruba.</p></div>
    `;
  }

  function router() {
    const hash = window.location.hash || '#/inicio';
    const root = document.getElementById('app-root');
    if (!root) return;
    updateActiveNav(hash);
    if (hash === '#/percepcao') renderPercepcao(root);
    else if (hash === '#/equalizacao') renderEqualizacao(root);
    else if (hash === '#/teoria') renderPlaceholder(root, 'Teoria musical');
    else if (hash === '#/escuta-ativa') renderPlaceholder(root, 'DJ & mixagem');
    else if (hash === '#/biblioteca') renderPlaceholder(root, 'Biblioteca');
    else renderHome(root);
    scrollTopNow();
  }

  pickNewRound();
  window.addEventListener('hashchange', router);
  window.addEventListener('DOMContentLoaded', router);
  router();
})();
