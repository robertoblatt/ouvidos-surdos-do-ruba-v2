/**
 * Ouvidos Surdos do Ruba v2.5 - app.js completo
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
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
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

function drawEqCanvas(canvas, freq, gainDb, Q) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const W = Math.max(280, rect.width || 520);
  const H = Math.max(170, rect.height || 185);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);

  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);

  const m = { l: 42, r: 14, t: 12, b: 26 };
  const pw = W - m.l - m.r;
  const ph = H - m.t - m.b;
  const DB = 10;
  const lx = (f) => m.l + (Math.log10(f / 20) / 3) * pw;
  const ly = (d) => m.t + ((DB - d) / (2 * DB)) * ph;

  g.font = '11px system-ui, sans-serif';
  g.lineWidth = 1;
  g.textAlign = 'right';
  g.textBaseline = 'middle';
  for (let d = -DB; d <= DB; d += 5) {
    const y = Math.round(ly(d)) + 0.5;
    g.strokeStyle = 'rgba(255,255,255,0.09)';
    g.beginPath(); g.moveTo(m.l, y); g.lineTo(W - m.r, y); g.stroke();
    g.fillStyle = '#9e91c4';
    g.fillText((d > 0 ? '+' : '') + d, m.l - 6, y);
  }

  g.textAlign = 'center';
  g.textBaseline = 'top';
  [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].forEach((f) => {
    const x = Math.round(lx(f)) + 0.5;
    g.strokeStyle = 'rgba(255,255,255,0.08)';
    g.beginPath(); g.moveTo(x, m.t); g.lineTo(x, H - m.b); g.stroke();
    g.fillStyle = '#9e91c4';
    g.fillText(f >= 1000 ? (f / 1000) + 'k' : String(f), x, H - m.b + 6);
  });

  g.strokeStyle = '#7fb3d5';
  g.lineWidth = 1.5;
  g.setLineDash([6, 4]);
  g.beginPath(); g.moveTo(m.l, ly(0)); g.lineTo(W - m.r, ly(0)); g.stroke();
  g.setLineDash([]);

  const color = gainDb >= 0 ? '#ffb454' : '#f29bc1';
  g.beginPath();
  const steps = 260;
  for (let i = 0; i <= steps; i++) {
    const f = 20 * Math.pow(1000, i / steps);
    const oct = Math.log2(f / freq);
    const bw = 1 / Q;
    const db = gainDb * Math.exp(-(oct * oct) / (2 * bw * bw * 0.65));
    const x = lx(f);
    const y = ly(Math.max(-DB, Math.min(DB, db)));
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.strokeStyle = color;
  g.lineWidth = 2.6;
  g.lineJoin = 'round';
  g.stroke();

  g.fillStyle = color;
  g.beginPath();
  g.arc(lx(freq), ly(gainDb), 4.5, 0, Math.PI * 2);
  g.fill();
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
            Percepção auditiva em cinco faixas reais + <strong>Ruído Rosa nativo</strong>, Laboratório para isolar Grave, Médio e Agudo,
            upload da sua própria música (100% offline), 10 bandas ISO agrupadas por região, cartões A/B com atalhos e gráfico de estúdio.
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
          <div class="stat-label">Fontes prontas</div>
          <div class="stat-value">${PRESET_TRACKS.length}</div>
          <div class="stat-sub">5 faixas + Ruído Rosa</div>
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
  if (!quizState.targetBand) pickRandomChallenge();

  const diffButtonsHtml = Object.values(DIFFICULTIES).map((d) => {
    const active = d.id === diff.id ? 'is-active' : '';
    return `<button type="button" class="pill-btn diff-btn ${active}" data-diff="${d.id}">${d.label} <span style="opacity:0.8;font-size:0.82rem;">(${d.desc})</span></button>`;
  }).join('');

  const presetButtonsHtml = PRESET_TRACKS.map((track) => {
    const active = window.rubaAudio && window.rubaAudio.sourceType === track.id ? 'is-active' : '';
    return `<button type="button" class="pill-btn preset-btn ${active}" data-track="${track.id}">${track.label}</button>`;
  }).join('');

  const currentLabBand = (window.rubaAudio && window.rubaAudio.labBand) || 'full';
  const labButtonsHtml = LAB_BANDS.map((b) => {
    const active = b.id === currentLabBand ? 'is-active' : '';
    return `<button type="button" class="pill-btn lab-band-btn ${active}" data-lab-band="${b.id}" title="${b.desc}">${b.label}</button>`;
  }).join('');

  const regionGroupsHtml = REGION_GROUPS.map((group) => {
    const btns = group.ids.map((id) => {
      const band = getBandById(id);
      return `<button type="button" class="band-option" data-band="${band.id}" style="flex:1 1 82px;min-height:48px;align-items:center;text-align:center;"><strong>${band.label}</strong></button>`;
    }).join('');
    return `
      <div style="background:rgba(15,10,29,0.45);border:1px solid rgba(176,148,255,0.16);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px;">
        <div style="font-size:0.75rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#a999d6;text-align:center;">${group.name}</div>
        <div style="display:flex;gap:8px;">${btns}</div>
      </div>
    `;
  }).join('');

  const dbText = formatDb(diff.gainDb);

  root.innerHTML = `
    <section class="page">
      <p class="eyebrow">Ouvidos Surdos do Ruba v2.5</p>
      <h1 style="margin:0;">Treino de Equalização (A/B)</h1>
      <p class="lead">As 10 bandas ISO ficam organizadas por região em todos os níveis — a dificuldade sobe conforme o ganho fica mais sutil.</p>

      <div class="card" style="margin-top:20px;">
        <h3>Nível de dificuldade</h3>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">${diffButtonsHtml}</div>
      </div>

      <div class="card" style="margin-top:16px;">
        <h3>1. Fonte de áudio</h3>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">${presetButtonsHtml}</div>
        <div class="upload-box">
          <p class="upload-box-title">🎧 Use a sua própria música para treinar</p>
          <p class="upload-box-desc">Carregue qualquer arquivo <strong>.mp3, .wav ou .flac</strong> que você já conhece de cor — funciona muito melhor para perceber cortes e reforços de frequência.</p>
          <input id="audioFileInput" type="file" accept=".mp3,.wav,.flac,audio/*" />
          <p id="uploadStatus" class="upload-box-note">
            ${window.rubaAudio && window.rubaAudio.uploadedFileName
              ? `✅ Arquivo carregado: ${window.rubaAudio.uploadedFileName}`
              : '🔒 Processado 100% no seu navegador: seu arquivo não é enviado para a internet nem salvo em nenhum servidor.'}
          </p>
        </div>
      </div>

      <div class="card" style="margin-top:16px;">
        <h3>2. Aprenda — Laboratório de bandas</h3>
        <p class="muted small" style="margin:0 0 8px;">
          <strong>Comece por aqui para aprender!</strong> Antes de testar o ouvido no quiz, clique em <strong>Grave</strong>, <strong>Médio</strong> ou <strong>Agudo</strong> (funciona muito bem com o <strong>Ruído Rosa</strong>) para aprender a distinguir onde mora cada região do som. Quando quiser fazer o teste normal, volte para <strong>Completo</strong>.
        </p>
        <div class="lab-bands">${labButtonsHtml}</div>
        <p id="labStatus" class="small" style="margin:10px 0 0;color:#38e2c7;">
          Região ativa: <strong>${(LAB_BANDS.find((b) => b.id === currentLabBand) || LAB_BANDS[0]).label}</strong> — ${(LAB_BANDS.find((b) => b.id === currentLabBand) || LAB_BANDS[0]).desc}
        </p>
      </div>

      <div class="card" style="margin-top:16px;">
        <h3>3. Compare</h3>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin:12px 0;">
          <button id="playToggleBtn" type="button" class="btn btn-primary">▶ Tocar</button>
          <div style="display:flex;align-items:center;gap:10px;background:rgba(15,10,29,0.5);border:1px solid rgba(176,148,255,0.2);padding:8px 14px;border-radius:12px;flex:1;min-width:220px;max-width:340px;">
            <span style="font-size:0.85rem;color:#b7aad8;white-space:nowrap;">🔊 Volume</span>
            <input id="volumeSlider" type="range" min="0" max="100" value="50" style="flex:1;accent-color:#38e2c7;cursor:pointer;" aria-label="Controle de volume" />
            <strong id="volumeValue" style="font-size:0.85rem;color:#38e2c7;min-width:36px;text-align:right;">50%</strong>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:12px 0;" role="group" aria-label="Alternar entre Original e Colorido">
          <button id="modeOrigBtn" type="button" aria-pressed="true" style="text-align:left;padding:16px 18px;border-radius:12px;border:2px solid #7fb3d5;background:rgba(127,179,213,0.12);color:inherit;cursor:pointer;display:flex;flex-direction:column;gap:4px;transition:all 0.15s ease;">
            <span style="font-size:1.4rem;font-weight:800;color:#7fb3d5;line-height:1;">A</span>
            <strong style="font-size:1.05rem;">Original</strong>
            <small style="opacity:0.8;">Sem filtro (Flat)</small>
          </button>
          <button id="modeColBtn" type="button" aria-pressed="false" style="text-align:left;padding:16px 18px;border-radius:12px;border:2px solid rgba(255,255,255,0.14);background:rgba(15,10,29,0.4);color:inherit;cursor:pointer;display:flex;flex-direction:column;gap:4px;transition:all 0.15s ease;">
            <span style="font-size:1.4rem;font-weight:800;color:#ffb454;line-height:1;">B</span>
            <strong style="font-size:1.05rem;">Colorido</strong>
            <small style="opacity:0.8;">Com a coloração sorteada</small>
          </button>
        </div>
        <p id="audioStatus" class="muted small" role="status">Atalhos: tecla <strong>A</strong> para Original, tecla <strong>B</strong> para Colorido.</p>
      </div>

      <div class="card" style="margin-top:16px;">
        <h3>4. Qual frequência foi alterada?</h3>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin-top:12px;">${regionGroupsHtml}</div>
        <div class="dir-options" style="margin-top:14px;">
          <button type="button" class="dir-option" data-dir="boost"><strong>Reforço (+${dbText} dB)</strong><small>Mais energia nessa região</small></button>
          <button type="button" class="dir-option" data-dir="cut"><strong>Corte (-${dbText} dB)</strong><small>Menos energia nessa região</small></button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
          <button id="verifyBtn" type="button" class="btn btn-primary">Verificar resposta</button>
          <button id="nextRoundBtn" type="button" class="btn btn-ghost">Nova rodada</button>
        </div>
        <div id="quizFeedback" style="margin-top:14px;" role="status"></div>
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
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeValue = document.getElementById('volumeValue');
  const modeOrigBtn = document.getElementById('modeOrigBtn');
  const modeColBtn = document.getElementById('modeColBtn');
  const audioStatus = document.getElementById('audioStatus');
  const labStatus = document.getElementById('labStatus');
  const fileInput = document.getElementById('audioFileInput');
  const uploadStatus = document.getElementById('uploadStatus');
  const verifyBtn = document.getElementById('verifyBtn');
  const nextRoundBtn = document.getElementById('nextRoundBtn');
  const feedbackEl = document.getElementById('quizFeedback');

  if (volumeSlider && volumeValue) {
    const savedVol = Number(localStorage.getItem('ruba-vol') ?? 50);
    volumeSlider.value = String(savedVol);
    volumeValue.textContent = `${savedVol}%`;
    if (window.rubaAudio && typeof window.rubaAudio.setVolume === 'function') {
      window.rubaAudio.setVolume(savedVol);
    }
    volumeSlider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      volumeValue.textContent = `${val}%`;
      localStorage.setItem('ruba-vol', String(val));
      if (window.rubaAudio && typeof window.rubaAudio.setVolume === 'function') {
        window.rubaAudio.setVolume(val);
      }
    });
  }

  const updatePlayButton = () => {
    const playing = window.rubaAudio && window.rubaAudio.isPlaying;
    playBtn.textContent = playing ? '⏹ Parar' : '▶ Tocar';
  };

  const updateModeButtons = () => {
    const isCol = window.rubaAudio && window.rubaAudio.mode === 'colorido';
    modeOrigBtn.style.borderColor = isCol ? 'rgba(255,255,255,0.14)' : '#7fb3d5';
    modeOrigBtn.style.background = isCol ? 'rgba(15,10,29,0.4)' : 'rgba(127,179,213,0.14)';
    modeOrigBtn.setAttribute('aria-pressed', String(!isCol));
    modeColBtn.style.borderColor = isCol ? '#ffb454' : 'rgba(255,255,255,0.14)';
    modeColBtn.style.background = isCol ? 'rgba(255,180,84,0.14)' : 'rgba(15,10,29,0.4)';
    modeColBtn.setAttribute('aria-pressed', String(isCol));
    audioStatus.innerHTML = isCol
      ? 'Ouvindo: <strong style="color:#ffb454;">B — Colorido</strong> (com filtro EQ) · Atalhos: <strong>A</strong> / <strong>B</strong>'
      : 'Ouvindo: <strong style="color:#7fb3d5;">A — Original</strong> (Flat) · Atalhos: <strong>A</strong> / <strong>B</strong>';
  };

  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (e.key === 'a' || e.key === 'A') {
      if (window.rubaAudio) window.rubaAudio.setMode('original');
      updateModeButtons();
    } else if (e.key === 'b' || e.key === 'B') {
      if (window.rubaAudio) window.rubaAudio.setMode('colorido');
      updateModeButtons();
    }
  };
  document.addEventListener('keydown', onKey);
  routeCleanups.push(() => document.removeEventListener('keydown', onKey));

  const onResize = () => {
    if (!quizState.revealed) return;
    const canvas = document.getElementById('eqCanvas');
    if (canvas && quizState.targetBand) {
      const diff = getDiff();
      const gainDb = quizState.targetDir === 'boost' ? diff.gainDb : -diff.gainDb;
      drawEqCanvas(canvas, quizState.targetBand.freq, gainDb, quizState.targetBand.Q);
    }
  };
  window.addEventListener('resize', onResize);
  routeCleanups.push(() => window.removeEventListener('resize', onResize));

  document.querySelectorAll('.lab-band-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const bandId = btn.getAttribute('data-lab-band');
      document.querySelectorAll('.lab-band-btn').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      if (window.rubaAudio && typeof window.rubaAudio.setLabBand === 'function') {
        window.rubaAudio.setLabBand(bandId);
      }
      const info = LAB_BANDS.find((b) => b.id === bandId) || LAB_BANDS[0];
      if (labStatus) labStatus.innerHTML = `Região ativa: <strong>${info.label}</strong> — ${info.desc}`;
    });
  });

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextDiff = btn.getAttribute('data-diff');
      if (!DIFFICULTIES[nextDiff]) return;
      quizState.difficulty = nextDiff;
      localStorage.setItem('ruba-diff', nextDiff);
      pickRandomChallenge();
      routeCleanups.splice(0).forEach((fn) => fn());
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
    if (window.rubaAudio) window.rubaAudio.setMode('original');
    updateModeButtons();
  });

  modeColBtn.addEventListener('click', () => {
    if (window.rubaAudio) window.rubaAudio.setMode('colorido');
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
    const compDb = quizState.targetDir === 'boost' ? -diff.compDb : diff.compDb;

    const regionNote = (!okBand && okRegion)
      ? `<p class="small" style="margin:6px 0 0;color:#38e2c7;">✨ Você errou a frequência exata, mas <strong>acertou a região (${quizState.targetBand.region})</strong>!</p>`
      : '';

    feedbackEl.innerHTML = `
      <div class="callout ${acertouTudo ? 'callout-tip' : 'callout-warning'}">
        <p class="callout-title">${acertouTudo ? '✅ Acertou em cheio!' : '🎯 Quase lá!'}</p>
        <p style="margin:0;">A alteração era <strong>${quizState.targetBand.label} (${quizState.targetBand.region})</strong> com <strong>${dirLabel}</strong>.</p>
        ${regionNote}
        <p class="small muted" style="margin:6px 0 0;">💡 <em>${quizState.targetBand.hint}</em></p>
        <p class="small muted" style="margin:6px 0 0;">Placar da sessão: ${quizState.score} de ${quizState.total}</p>
        <div style="margin-top:12px;background:rgba(15,10,29,0.75);border:1px solid rgba(176,148,255,0.22);border-radius:14px;padding:12px;">
          <canvas id="eqCanvas" style="width:100%;height:185px;display:block;" aria-label="Curva de resposta em frequência"></canvas>
          <p class="small muted" style="margin:8px 0 10px;">
            Peaking EQ · <strong>${quizState.targetBand.freq} Hz</strong> · <strong>${gainDb > 0 ? '+' : ''}${formatDb(gainDb)} dB</strong> · <strong>Q ${quizState.targetBand.Q}</strong> · Compensação ${compDb > 0 ? '+' : ''}${formatDb(compDb)} dB
          </p>
          <button id="dlEqBtn" type="button" class="btn btn-ghost" style="font-size:0.85rem;padding:8px 12px;">⬇ Baixar EQ (.txt)</button>
        </div>
      </div>
    `;

    drawEqCanvas(document.getElementById('eqCanvas'), quizState.targetBand.freq, gainDb, quizState.targetBand.Q);

    const dlBtn = document.getElementById('dlEqBtn');
    if (dlBtn) {
      dlBtn.addEventListener('click', () => {
        const txt = [
          'Ouvidos Surdos do Ruba v2.5 — Parâmetros EQ',
          `Nivel: ${diff.label}`,
          'Tipo: Peaking (sino)',
          `Frequencia: ${quizState.targetBand.freq} Hz`,
          `Regiao: ${quizState.targetBand.region}`,
          `Ganho: ${gainDb > 0 ? '+' : ''}${formatDb(gainDb)} dB`,
          `Q: ${quizState.targetBand.Q}`,
          `Compensacao de volume: ${compDb > 0 ? '+' : ''}${formatDb(compDb)} dB`,
          `Dica sonora: ${quizState.targetBand.hint}`
        ].join('\n');
        downloadText(txt, `eq-${quizState.targetBand.freq}hz-${gainDb > 0 ? 'boost' : 'cut'}.txt`);
      });
    }
  });

  nextRoundBtn.addEventListener('click', () => {
    if (window.rubaAudio && typeof window.rubaAudio.setLabBand === 'function') {
      window.rubaAudio.setLabBand('full');
    }
    pickRandomChallenge();
    routeCleanups.splice(0).forEach((fn) => fn());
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
        <p class="muted" style="margin:0;">Seção em construção na v2.5. Volte para <strong>Início</strong> ou <strong>Percepção auditiva</strong>.</p>
      </div>
    </section>
  `;
}

function router() {
  const root = document.getElementById('app-root');
  if (!root) return;
  routeCleanups.splice(0).forEach((fn) => fn());
  if (window.rubaAudio && window.rubaAudio.isPlaying) window.rubaAudio.stop();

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
