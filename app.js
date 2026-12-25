(function () {
  /* =========================================================================
     1. DADOS E CONSTANTES
     ========================================================================= */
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
  const LAB_BAND_LABELS = {
    full: 'Flat (sem filtro)',
    low: 'Passa Grave (LPF ≤ 250 Hz)',
    mid: 'Passa Médio (BPF 250 Hz–3 kHz)',
    high: 'Passa Agudo (HPF ≥ 3 kHz)'
  };
  const DIR_LABELS = { boost: 'Reforço (Boost)', cut: 'Corte (Cut)' };
  const TRAIN_MODE_LABELS = {
    polarity: '2.1 Pico (↑ / ↓)',
    region: '2.2 Pico + Região',
    full: '2.3 Completo'
  };
  const LEVEL_OPTIONS = [
    { db: 6, label: 'Iniciante (±6 dB)', shortLabel: 'Iniciante' },
    { db: 3, label: 'Intermediário (±3 dB)', shortLabel: 'Intermediário' },
    { db: 1.5, label: 'Avançado (±1,5 dB)', shortLabel: 'Avançado' }
  ];
  const STATS_KEY = 'ruba_eq_stats_v2';
  const PEAK_Q = 1.4;

  const CARNIVAL_STEPS = {
    1: {
      src: './passo-1-bloco.jpeg',
      alt: '1.1 Bloco Exclusivo — só entra quem tem o abadá (filtro excludente)',
      label: '1.1 Bloco Exclusivo — só entra quem tem o abadá',
      tech: 'Filtro excludente · Low-Pass (LPF), Band-Pass (BPF) e High-Pass (HPF)',
      summary: 'Só se ouve a frequência liberada: o portal deixa passar apenas o bloco credenciado e segura o restante.'
    },
    2: {
      src: './passo-2-massa.jpeg',
      alt: '1.2 Carnaval de rua geral, mas com bloco destacado (ganho regional)',
      label: '1.2 Carnaval de rua geral, mas com bloco destacado',
      tech: 'Ganho regional · Shelving Filter (Low/High-Shelf) & Bell largo',
      summary: 'Todo o cortejo segue na rua, mas uma região inteira ganha reforço (+dB) ou corte (-dB).'
    },
    3: {
      src: './passo-3-ponto.jpeg',
      alt: '1.3 Artista solo no meio da folia (foco pontual ISO)',
      label: '1.3 Artista solo no meio da folia',
      tech: 'EQ Paramétrico · Bell estreito (Peak / Boost & Notch / Cut) em banda ISO',
      summary: 'Um solista ganha o holofote estreito — para destacar um timbre ou limpar uma ressonância pontual.'
    },
    4: {
      src: './passo-4-panorama.jpeg',
      alt: '1.4 Festa geral — carnaval com todo mundo em harmonia (Curva FR)',
      label: '1.4 Festa geral — carnaval com todo mundo em harmonia',
      tech: 'Curva de Resposta de Frequência (Frequency Response / FR · 20 Hz – 20 kHz)',
      summary: 'Leitura conjunta de 20 Hz a 20 kHz reunindo filtros, massas e solos no mesmo mapa.'
    }
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function ensureHeroResponsiveStyle() {
    if (document.getElementById('ruba-hero-responsive')) return;
    const style = document.createElement('style');
    style.id = 'ruba-hero-responsive';
    style.textContent = `
      .ruba-hero-2col {
        display: grid;
        grid-template-columns: minmax(0, 0.95fr) minmax(320px, 1.15fr);
        align-items: center;
        gap: 28px;
        overflow: hidden;
        padding: 26px 26px;
      }
      .ruba-hero-copy {
        text-align: left;
        min-width: 0;
        align-self: center;
      }
      .ruba-hero-stage {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 14px;
        width: 100%;
        min-width: 0;
      }
      .ruba-vinyl-frame {
        position: relative;
        width: clamp(270px, 34vw, 410px);
        max-width: 100%;
        aspect-ratio: 1 / 1;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ruba-vinyl-frame .vinyl {
        width: 100% !important;
        height: 100% !important;
        max-width: none !important;
        max-height: none !important;
      }
      .ruba-vinyl-frame .vinyl-center {
        width: 52% !important;
        height: 52% !important;
      }
      .ruba-vinyl-chips {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 9px 10px;
        width: 100%;
        max-width: 410px;
      }
      .ruba-vinyl-chip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 8px 12px;
        border-radius: 999px;
        font-size: .86rem;
        font-weight: 700;
        color: #f4efff;
        background: rgba(14, 10, 26, 0.88);
        border: 1px solid rgba(176, 148, 255, 0.42);
        text-align: center;
        line-height: 1.2;
      }
      .band-option.is-in-lab {
        box-shadow: inset 0 0 0 1px rgba(94, 194, 183, 0.45);
      }
      .band-option.is-out-lab {
        opacity: 0.56;
        border-style: dashed;
      }
      .band-lab-tag {
        display: inline-block;
        margin-top: 3px;
        font-size: .72rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        color: var(--cyan);
        white-space: nowrap;
      }
      .band-option.is-out-lab .band-lab-tag {
        color: var(--accent-amber);
      }
      .ruba-ctx-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin: 8px 0 12px;
      }
      .ruba-ctx-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 10px;
        border-radius: 999px;
        font-size: .8rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        background: rgba(14, 10, 26, 0.72);
        border: 1px solid rgba(176, 148, 255, 0.28);
        color: #e6defa;
      }
      .ruba-inline-warn {
        margin-top: 12px;
        padding: 10px 14px;
        border-radius: 10px;
        background: rgba(245, 158, 11, 0.14);
        border: 1px solid rgba(245, 158, 11, 0.42);
        color: #fde68a;
        font-size: .95rem;
        font-weight: 600;
      }
      .ruba-step-media-card {
        display: grid;
        grid-template-columns: minmax(240px, 340px) minmax(0, 1fr);
        align-items: center;
        gap: 24px;
        margin: 14px 0 20px;
        padding: 8px 0 4px;
      }
      .ruba-step-media-card img {
        display: block;
        width: 100%;
        height: auto;
        border-radius: 12px;
      }
      .ruba-step-media-body strong {
        display: block;
        font-size: 1.24rem;
        line-height: 1.25;
        color: #f4efff;
        margin-bottom: 6px;
      }
      .ruba-step-tech {
        display: block;
        font-size: .92rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
        color: var(--cyan);
        margin-bottom: 10px;
      }
      .ruba-step-media-body p {
        margin: 0;
        font-size: 1.08rem;
        line-height: 1.65;
        color: #e5ddf9;
      }
      .ruba-section-spaced {
        margin-top: 22px;
        padding: 22px 24px;
      }
      .ruba-practice-block {
        margin-top: 16px;
        padding-top: 14px;
        border-top: 1px solid rgba(176, 148, 255, 0.18);
      }
      .ruba-practice-block h4 {
        margin: 0 0 6px;
        font-size: 1.05rem;
      }
      .ruba-practice-note {
        margin: 0 0 10px;
        font-size: .92rem;
        color: #c8bddf;
        line-height: 1.48;
      }
      .ruba-practice-compact-row {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
        gap: 12px;
        align-items: start;
      }
      .ruba-iso-workbench {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(290px, 0.85fr);
        gap: 16px;
        align-items: start;
      }
      .ruba-iso-workbench .bands-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
      }
      .ruba-iso-workbench .band-option {
        padding: 9px 11px;
        gap: 2px;
      }
      .ruba-iso-side {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-width: 0;
      }
      .ruba-iso-side .eq-canvas {
        height: 170px !important;
        margin-top: 0 !important;
      }
      .lab-bands {
        gap: 8px !important;
      }
      .lab-info-grid {
        gap: 18px !important;
        margin-top: 22px !important;
      }
      .lab-info-card {
        padding: 20px 20px 22px !important;
        line-height: 1.65 !important;
      }
      .info-callout {
        margin-top: 22px !important;
        padding: 18px 20px !important;
        line-height: 1.65 !important;
        font-size: 1.02rem;
      }
      .ruba-compare-anchor {
        margin: 0 0 10px;
        padding: 9px 13px;
        border-radius: 10px;
        background: rgba(94, 194, 183, 0.12);
        border: 1px solid rgba(94, 194, 183, 0.32);
        color: #dff7f4;
        font-size: .98rem;
        font-weight: 600;
        line-height: 1.48;
      }
      @media (max-width: 920px) {
        .ruba-hero-2col {
          grid-template-columns: 1fr;
          gap: 20px;
          padding: 20px 16px;
        }
        .ruba-vinyl-frame {
          width: min(295px, 78vw);
        }
        .ruba-vinyl-chips {
          max-width: 100%;
        }
        .ruba-vinyl-chip {
          font-size: .8rem;
          padding: 7px 10px;
        }
        .ruba-step-media-card,
        .ruba-practice-compact-row,
        .ruba-iso-workbench {
          grid-template-columns: 1fr;
          gap: 14px;
        }
        .ruba-iso-workbench .bands-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 560px) {
        .ruba-section-spaced {
          padding: 16px 14px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function renderFrOverviewSvg() {
    return `
      <div style="margin:14px 0 18px">
        <svg width="100%" height="118" viewBox="0 0 720 118" fill="none" style="display:block" aria-label="Gráfico de resposta de frequência de 20 Hz a 20 kHz">
          <defs>
            <linearGradient id="frMapGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#ea580c"/>
              <stop offset="38%" stop-color="#34d399"/>
              <stop offset="72%" stop-color="#5ec2b7"/>
              <stop offset="100%" stop-color="#e0f2fe"/>
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="716" height="114" rx="12" fill="rgba(14,10,26,0.92)" stroke="rgba(176,148,255,0.28)" stroke-width="1"/>
          <rect x="24" y="16" width="192" height="72" fill="rgba(234,88,12,0.10)"/>
          <rect x="216" y="16" width="256" height="72" fill="rgba(52,211,153,0.08)"/>
          <rect x="472" y="16" width="224" height="72" fill="rgba(224,242,254,0.08)"/>
          <line x1="24" y1="52" x2="696" y2="52" stroke="rgba(255,255,255,0.25)" stroke-width="1" stroke-dasharray="4 4"/>
          <path d="M 24 58 Q 92 26 168 48 T 320 38 T 488 54 T 696 34" stroke="url(#frMapGrad)" stroke-width="3.4" stroke-linecap="round"/>
          <text x="120" y="32" fill="#fb923c" font-size="11" font-family="monospace" text-anchor="middle">GRAVES (20–250 Hz)</text>
          <text x="344" y="32" fill="#6ee7b7" font-size="11" font-family="monospace" text-anchor="middle">MÉDIOS (250 Hz–3 kHz)</text>
          <text x="584" y="32" fill="#e0f2fe" font-size="11" font-family="monospace" text-anchor="middle">AGUDOS (3–20 kHz)</text>
          <g fill="#c9bedf" font-size="11" font-family="monospace" text-anchor="middle">
            <text x="24" y="106">20 Hz</text>
            <text x="136" y="106">100</text>
            <text x="248" y="106">500</text>
            <text x="360" y="106">1 kHz</text>
            <text x="472" y="106">4 kHz</text>
            <text x="584" y="106">10 kHz</text>
            <text x="696" y="106">20 kHz</text>
          </g>
        </svg>
        <p style="margin:8px 0 0;font-size:.76rem;color:var(--text-muted)">Esquema didático de leitura do espectro: não é a curva medida da cadeia.</p>
      </div>
    `;
  }

  function renderStepGraphicSvg(stepNum) {
    if (stepNum === 1) {
      return `
        <svg width="100%" height="104" viewBox="0 0 420 104" fill="none" style="display:block;margin-top:14px" aria-hidden="true">
          <line x1="12" y1="68" x2="408" y2="68" stroke="rgba(255,255,255,0.2)" stroke-width="1" stroke-dasharray="3 3"/>
          <path d="M 12 30 L 92 30 Q 128 34 158 68 L 182 76" stroke="#ea580c" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M 136 76 Q 170 68 190 30 L 246 30 Q 266 68 298 76" stroke="#34d399" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M 256 76 L 280 68 Q 310 34 346 30 L 408 30" stroke="#e0f2fe" stroke-width="3.2" stroke-linecap="round"/>
          <text x="68" y="94" fill="#fb923c" font-size="11" font-family="monospace" text-anchor="middle">LPF · Passa Grave</text>
          <text x="218" y="94" fill="#6ee7b7" font-size="11" font-family="monospace" text-anchor="middle">BPF · Passa Médio</text>
          <text x="354" y="94" fill="#e0f2fe" font-size="11" font-family="monospace" text-anchor="middle">HPF · Passa Agudo</text>
        </svg>
      `;
    }
    if (stepNum === 2) {
      return `
        <svg width="100%" height="104" viewBox="0 0 420 104" fill="none" style="display:block;margin-top:14px" aria-hidden="true">
          <line x1="12" y1="54" x2="408" y2="54" stroke="rgba(255,255,255,0.25)" stroke-width="1" stroke-dasharray="3 3"/>
          <path d="M 12 54 Q 76 16 158 22 T 250 54" fill="rgba(94,194,183,0.18)" stroke="#5ec2b7" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M 164 54 Q 242 88 326 80 T 408 54" fill="rgba(245,158,11,0.16)" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round"/>
          <text x="122" y="38" fill="#5ec2b7" font-size="11.5" font-weight="700" font-family="monospace" text-anchor="middle">SHELF / BOOST (+6 dB)</text>
          <text x="304" y="74" fill="#fbbf24" font-size="11.5" font-weight="700" font-family="monospace" text-anchor="middle">CUT (-6 dB)</text>
          <text x="210" y="97" fill="#c9bedf" font-size="10.5" font-family="monospace" text-anchor="middle">Ganho regional · todo o cortejo permanece audível</text>
        </svg>
      `;
    }
    if (stepNum === 3) {
      return `
        <svg width="100%" height="104" viewBox="0 0 420 104" fill="none" style="display:block;margin-top:14px" aria-hidden="true">
          <line x1="12" y1="60" x2="408" y2="60" stroke="rgba(255,255,255,0.22)" stroke-width="1" stroke-dasharray="3 3"/>
          <line x1="210" y1="14" x2="210" y2="76" stroke="rgba(94,194,183,0.5)" stroke-width="1.3" stroke-dasharray="3 3"/>
          <path d="M 12 60 L 154 60 Q 186 60 210 18 Q 234 60 266 60 L 408 60" fill="rgba(94,194,183,0.22)" stroke="#5ec2b7" stroke-width="3.2" stroke-linecap="round"/>
          <circle cx="210" cy="18" r="5" fill="#5ec2b7"/>
          <text x="210" y="95" fill="#e5ddf9" font-size="11" font-family="monospace" text-anchor="middle">EQ Paramétrico · Peak / Notch em banda ISO</text>
        </svg>
      `;
    }
    return `
      <svg width="100%" height="104" viewBox="0 0 420 104" fill="none" style="display:block;margin-top:14px" aria-hidden="true">
        <defs>
          <linearGradient id="panGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#ea580c"/>
            <stop offset="50%" stop-color="#34d399"/>
            <stop offset="100%" stop-color="#e0f2fe"/>
          </linearGradient>
        </defs>
        <line x1="12" y1="54" x2="408" y2="54" stroke="rgba(255,255,255,0.22)" stroke-width="1" stroke-dasharray="3 3"/>
        <path d="M 12 58 Q 72 28 132 48 T 226 26 T 326 62 T 408 38" stroke="url(#panGrad)" stroke-width="3.4" stroke-linecap="round"/>
        <text x="210" y="94" fill="#d8cff0" font-size="11" font-family="monospace" text-anchor="middle">20 Hz ────────────── 20 kHz (Curva FR completa)</text>
      </svg>
    `;
  }

  function renderStepMediaCard(stepNum) {
    const step = CARNIVAL_STEPS[stepNum];
    if (!step) return '';
    return `
      <div class="ruba-step-media-card">
        <img src="${step.src}" alt="${escapeHtml(step.alt)}" loading="lazy" />
        <div class="ruba-step-media-body">
          <strong>${step.label}</strong>
          <span class="ruba-step-tech">${step.tech}</span>
          <p>${step.summary}</p>
          ${renderStepGraphicSvg(stepNum)}
          <p style="margin:6px 0 0;font-size:.74rem;color:var(--text-muted)">Esquema didático — não é a resposta medida desta sessão.</p>
        </div>
      </div>
    `;
  }

  function getBandLabStatus(band, labBand) {
    if (labBand === 'full') return { inLab: true, tag: 'Flat · livre' };
    if (band.region === labBand) {
      if (labBand === 'low') return { inLab: true, tag: 'Dentro · LPF' };
      if (labBand === 'mid') return { inLab: true, tag: 'Dentro · BPF' };
      return { inLab: true, tag: 'Dentro · HPF' };
    }
    if (labBand === 'low') return { inLab: false, tag: 'Fora · LPF' };
    if (labBand === 'mid') return { inLab: false, tag: 'Fora · BPF' };
    return { inLab: false, tag: 'Fora · HPF' };
  }

  /* =========================================================================
     2. GRÁFICOS SVG E CANVAS
     ========================================================================= */
  const SVG_PEAK_ARROWS = `
    <svg width="100%" height="44" viewBox="0 0 220 44" fill="none" style="display:block" aria-hidden="true">
      <rect x="2" y="3" width="144" height="30" rx="6" fill="rgba(14,10,26,0.88)" stroke="rgba(176,148,255,0.3)" stroke-width="1"/>
      <line x1="8" y1="19" x2="140" y2="19" stroke="rgba(255,255,255,0.28)" stroke-width="1" stroke-dasharray="3 3"/>
      <path d="M 14 19 Q 42 19 74 7 T 134 19" fill="rgba(94,194,183,0.18)" stroke="#5ec2b7" stroke-width="2.3" stroke-linecap="round"/>
      <text x="10" y="42" fill="#a89cc8" font-size="7.5" font-family="monospace">0 dB · FR</text>
      <path d="M 172 32 V 8 M 165 15 L 172 8 L 179 15" stroke="#e0f2fe" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 198 8 V 32 M 191 25 L 198 32 L 205 25" stroke="#b45309" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;

  function renderDirCardSvg(dir) {
    const isBoost = dir === 'boost';
    const color = isBoost ? '#5ec2b7' : '#f59e0b';
    const fill = isBoost ? 'rgba(94,194,183,0.22)' : 'rgba(245,158,11,0.20)';
    const curve = isBoost
      ? 'M 10 34 Q 44 34 76 11 T 142 34'
      : 'M 10 14 Q 44 14 76 37 T 142 14';
    const arrow = isBoost
      ? 'M 182 38 V 10 M 174 18 L 182 10 L 190 18'
      : 'M 182 10 V 38 M 174 30 L 182 38 L 190 30';
    const tag = isBoost ? '↑ BOOST' : '↓ CUT';

    return `
      <svg width="100%" height="52" viewBox="0 0 212 52" fill="none" style="display:block;margin-top:4px" aria-hidden="true">
        <rect x="2" y="2" width="148" height="48" rx="7" fill="rgba(14,10,26,0.9)" stroke="rgba(176,148,255,0.26)" stroke-width="1"/>
        <line x1="8" y1="24" x2="144" y2="24" stroke="rgba(255,255,255,0.22)" stroke-width="1" stroke-dasharray="3 3"/>
        <path d="${curve}" fill="${fill}" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="158" y="2" width="52" height="48" rx="7" fill="rgba(14,10,26,0.9)" stroke="rgba(176,148,255,0.26)" stroke-width="1"/>
        <path d="${arrow}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="184" y="47" fill="${color}" font-size="7.5" font-weight="700" font-family="monospace" text-anchor="middle">${tag}</text>
      </svg>
    `;
  }

  const SVG_REGION_SPECTRUM = `
    <svg width="100%" height="54" viewBox="0 0 220 54" fill="none" style="display:block" aria-hidden="true">
      <rect x="2" y="3" width="216" height="22" rx="5" fill="rgba(14,10,26,0.82)" stroke="rgba(176,148,255,0.3)" stroke-width="1"/>
      <line x1="74" y1="3" x2="74" y2="25" stroke="rgba(255,255,255,0.16)" stroke-width="0.9"/>
      <line x1="146" y1="3" x2="146" y2="25" stroke="rgba(255,255,255,0.16)" stroke-width="0.9"/>
      <line x1="6" y1="15" x2="214" y2="15" stroke="rgba(255,255,255,0.28)" stroke-width="1" stroke-dasharray="2.5 2.5"/>
      <path d="M 10 15 Q 38 15 42 8 T 70 15 M 78 15 Q 110 15 110 6 T 142 15 M 150 15 Q 180 15 186 9 T 212 15" fill="rgba(94,194,183,0.14)" stroke="#5ec2b7" stroke-width="2" stroke-linecap="round"/>
      <path d="M 20 34 H 104 M 26 30 L 20 34 L 26 38 M 98 30 L 104 34 L 98 38" stroke="#b45309" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 116 34 H 200 M 122 30 L 116 34 L 122 38 M 194 30 L 200 34 L 194 38" stroke="#e0f2fe" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="38" y="50" fill="#d8cff0" font-size="7.5" text-anchor="middle" font-family="sans-serif">GRAVE</text>
      <text x="110" y="50" fill="#d8cff0" font-size="7.5" text-anchor="middle" font-family="sans-serif">MÉDIO</text>
      <text x="182" y="50" fill="#d8cff0" font-size="7.5" text-anchor="middle" font-family="sans-serif">AGUDO</text>
    </svg>
  `;

  const SVG_FULL_ISO = `
    <svg width="100%" height="52" viewBox="0 0 220 52" fill="none" style="display:block" aria-hidden="true">
      <rect x="2" y="3" width="216" height="22" rx="5" fill="rgba(14,10,26,0.82)" stroke="rgba(176,148,255,0.3)" stroke-width="1"/>
      <line x1="6" y1="15" x2="214" y2="15" stroke="rgba(255,255,255,0.26)" stroke-width="1" stroke-dasharray="2 2"/>
      <path d="M 10 15 Q 30 15 46 7 T 84 15 T 136 15 T 182 9 T 212 15" fill="rgba(94,194,183,0.14)" stroke="#5ec2b7" stroke-width="2" stroke-linecap="round"/>
      <path d="M 18 33 V 27 M 15 30 L 18 27 L 21 30" stroke="#e0f2fe" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 28 27 V 33 M 25 30 L 28 33 L 31 30" stroke="#b45309" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M 40 30 H 64 M 44 27 L 40 30 L 44 33 M 60 27 L 64 30 L 60 33" stroke="#c9b8ff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
      <g fill="#5ec2b7">
        <circle cx="84" cy="30" r="2"/>
        <circle cx="106" cy="30" r="2"/>
        <circle cx="128" cy="30" r="2"/>
        <circle cx="150" cy="30" r="2"/>
        <circle cx="172" cy="30" r="2"/>
        <circle cx="194" cy="30" r="2"/>
        <circle cx="212" cy="30" r="2"/>
      </g>
      <g fill="#c9b8ff" font-size="6.5" font-family="monospace" text-anchor="middle">
        <text x="18" y="47">31</text>
        <text x="40" y="47">63</text>
        <text x="62" y="47">125</text>
        <text x="84" y="47">250</text>
        <text x="106" y="47">500</text>
        <text x="128" y="47">1k</text>
        <text x="150" y="47">2k</text>
        <text x="172" y="47">4k</text>
        <text x="194" y="47">8k</text>
        <text x="212" y="47">16k</text>
      </g>
    </svg>
  `;

  function renderRegionFrSvg(mode) {
    const configs = {
      full: {
        strokeId: 'frStrokeFull',
        fillId: 'frGradFull',
        color: '#c9b8ff',
        strokeDef: `<linearGradient id="frStrokeFull" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c2410c"/>
          <stop offset="50%" stop-color="#34d399"/>
          <stop offset="100%" stop-color="#e0f2fe"/>
        </linearGradient>`,
        areaDef: `<linearGradient id="frGradFull" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c2410c" stop-opacity="0.22"/>
          <stop offset="50%" stop-color="#34d399" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#e0f2fe" stop-opacity="0.20"/>
        </linearGradient>`,
        path: 'M 10 26 L 210 26',
        area: 'M 10 26 L 210 26 L 210 46 L 10 46 Z',
        badge: '0 dB · Flat',
        rangeNote: 'Curva FR · 20 Hz – 20 kHz (sem corte)',
        ticks: ['20', '100', '500', '2k', '10k', '20k']
      },
      low: {
        strokeId: 'frStrokeLow',
        fillId: 'frGradLow',
        color: '#ea580c',
        strokeDef: `<linearGradient id="frStrokeLow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c2410c"/>
          <stop offset="55%" stop-color="#ea580c"/>
          <stop offset="100%" stop-color="#9a3412"/>
        </linearGradient>`,
        areaDef: `<linearGradient id="frGradLow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c2410c" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#c2410c" stop-opacity="0.03"/>
        </linearGradient>`,
        path: 'M 10 14 L 78 14 Q 108 16 134 40 L 210 44',
        area: 'M 10 14 L 78 14 Q 108 16 134 40 L 210 44 L 210 46 L 10 46 Z',
        badge: 'LPF · FR',
        rangeNote: 'Low-Pass Filter (LPF) · 20 – 250 Hz',
        ticks: ['20', '63', '250', '1k', '4k', '20k']
      },
      mid: {
        strokeId: 'frStrokeMid',
        fillId: 'frGradMid',
        color: '#34d399',
        strokeDef: `<linearGradient id="frStrokeMid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c2410c"/>
          <stop offset="50%" stop-color="#34d399"/>
          <stop offset="100%" stop-color="#bae6fd"/>
        </linearGradient>`,
        areaDef: `<linearGradient id="frGradMid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#c2410c" stop-opacity="0.18"/>
          <stop offset="50%" stop-color="#34d399" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#bae6fd" stop-opacity="0.18"/>
        </linearGradient>`,
        path: 'M 10 44 Q 48 43 74 15 L 138 15 Q 168 39 210 44',
        area: 'M 10 44 Q 48 43 74 15 L 138 15 Q 168 39 210 44 L 210 46 L 10 46 Z',
        badge: 'BPF · FR',
        rangeNote: 'Band-Pass Filter (BPF) · 250 Hz – 3 kHz',
        ticks: ['20', '250', '500', '1k', '3k', '20k']
      },
      high: {
        strokeId: 'frStrokeHigh',
        fillId: 'frGradHigh',
        color: '#e0f2fe',
        strokeDef: `<linearGradient id="frStrokeHigh" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#64748b"/>
          <stop offset="48%" stop-color="#7dd3fc"/>
          <stop offset="100%" stop-color="#f0f9ff"/>
        </linearGradient>`,
        areaDef: `<linearGradient id="frGradHigh" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.40"/>
          <stop offset="100%" stop-color="#7dd3fc" stop-opacity="0.03"/>
        </linearGradient>`,
        path: 'M 10 44 L 94 40 Q 120 16 152 14 L 210 14',
        area: 'M 10 44 L 94 40 Q 120 16 152 14 L 210 14 L 210 46 L 10 46 Z',
        badge: 'HPF · FR',
        rangeNote: 'High-Pass Filter (HPF) · 3 – 20 kHz',
        ticks: ['20', '250', '1k', '3k', '8k', '20k']
      }
    };

    const cfg = configs[mode] || configs.full;
    const tickX = [10, 50, 90, 130, 170, 210];

    return `
      <svg width="100%" height="62" viewBox="0 0 222 62" fill="none" style="display:block;margin:10px 0 8px" aria-hidden="true">
        <defs>
          ${cfg.strokeDef}
          ${cfg.areaDef}
        </defs>
        <line x1="8" y1="14" x2="214" y2="14" stroke="rgba(255,255,255,0.14)" stroke-width="0.9" stroke-dasharray="2 3"/>
        <line x1="8" y1="26" x2="214" y2="26" stroke="rgba(255,255,255,0.28)" stroke-width="1" stroke-dasharray="3 3"/>
        <line x1="8" y1="38" x2="214" y2="38" stroke="rgba(255,255,255,0.14)" stroke-width="0.9" stroke-dasharray="2 3"/>
        <text x="8" y="12" fill="#9f92bf" font-size="7" font-family="monospace">+dB</text>
        <text x="8" y="24" fill="#b7aad8" font-size="7" font-family="monospace">0</text>
        <text x="8" y="44" fill="#9f92bf" font-size="7" font-family="monospace">-dB</text>
        <path d="${cfg.area}" fill="url(#${cfg.fillId})"/>
        <path d="${cfg.path}" stroke="url(#${cfg.strokeId})" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="212" y="13" fill="${cfg.color}" font-size="8.5" font-weight="700" font-family="monospace" text-anchor="end">${cfg.badge}</text>
        ${cfg.ticks.map((t, i) => `
          <text x="${tickX[i]}" y="59" fill="#c9bedf" font-size="8.5" font-family="monospace" text-anchor="middle">${t}</text>
        `).join('')}
      </svg>
      <div style="font-size:.86rem;color:var(--text-muted);font-family:monospace;margin:0 0 12px">${cfg.rangeNote}</div>
    `;
  }

  function drawEqGraph(canvas, freq, labBand = 'full', options = {}) {
    if (!canvas) return;
    const audio = window.rubaAudio;
    const isPanorama = Boolean(options.panorama);
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(260, rect.width || 560);
    const h = isPanorama ? 235 : Math.max(150, Math.min(205, rect.height || 170));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#0e0a1a';
    ctx.fillRect(0, 0, w, h);

    const sampleRate = audio && audio.ctx ? audio.ctx.sampleRate : 48000;
    const maxFrequency = Math.min(20000, sampleRate * 0.49);
    const minLog = Math.log10(20);
    const maxLog = Math.log10(maxFrequency);
    const freqToX = (f) => ((Math.log10(f) - minLog) / (maxLog - minLog)) * w;
    const midY = h / 2;

    const bandRanges = {
      low: { start: 20, end: 250, fill: 'rgba(234, 88, 12, 0.14)', stroke: 'rgba(234, 88, 12, 0.55)', label: 'LPF · ≤ 250 Hz' },
      mid: { start: 250, end: 3000, fill: 'rgba(52, 211, 153, 0.12)', stroke: 'rgba(52, 211, 153, 0.55)', label: 'BPF · 250 Hz–3 kHz' },
      high: { start: 3000, end: 20000, fill: 'rgba(224, 242, 254, 0.12)', stroke: 'rgba(224, 242, 254, 0.55)', label: 'HPF · ≥ 3 kHz' }
    };
    const activeRange = bandRanges[labBand];
    if (activeRange) {
      const x0 = freqToX(activeRange.start);
      const x1 = freqToX(Math.min(activeRange.end, maxFrequency));
      ctx.fillStyle = activeRange.fill;
      ctx.fillRect(x0, 0, Math.max(2, x1 - x0), h);
      ctx.strokeStyle = activeRange.stroke;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (labBand === 'low') {
        ctx.moveTo(x1, 0);
        ctx.lineTo(x1, h);
      } else if (labBand === 'high') {
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0, h);
      } else {
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0, h);
        ctx.moveTo(x1, 0);
        ctx.lineTo(x1, h);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = activeRange.stroke;
      ctx.font = '10.5px monospace';
      ctx.fillText(`1.1: ${activeRange.label}`, 10, 16);
    }

    if (!audio) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = '12px sans-serif';
      ctx.fillText('Curva indisponível: motor de áudio não inicializado.', 12, h - 18);
      return;
    }
    if (audio.volume <= 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = '12px sans-serif';
      ctx.fillText('Volume em 0% — sem sinal para medir.', 12, h - 18);
      return;
    }
    audio.prepareContext();
    const pointCount = Math.max(2, Math.min(512, Math.ceil(w)));
    const freqs = [];
    for (let i = 0; i < pointCount; i++) {
      freqs.push(20 * Math.pow(maxFrequency / 20, i / (pointCount - 1)));
    }
    const response = audio.getFrequencyResponse(freqs);

    ctx.fillStyle = 'rgba(195,185,222,0.8)';
    ctx.font = '11px sans-serif';
    [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000].forEach((f) => {
      if (f > maxFrequency) return;
      const x = freqToX(f);
      ctx.strokeStyle = 'rgba(176,148,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, x - 10, h - 7);
    });

    if (!response) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = '12px sans-serif';
      ctx.fillText('Curva indisponível: resposta real não pôde ser medida.', 12, h - 18);
      return;
    }

    let minDb = Infinity;
    let maxDb = -Infinity;
    for (let i = 0; i < response.length; i++) {
      const value = Number(response[i]);
      if (!Number.isFinite(value)) {
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.font = '12px sans-serif';
        ctx.fillText('Curva indisponível: resposta contém valor inválido.', 12, h - 18);
        return;
      }
      minDb = Math.min(minDb, value);
      maxDb = Math.max(maxDb, value);
    }
    const pad = Math.max(2, (maxDb - minDb) * 0.1);
    let yMin = Math.floor((minDb - pad) / 3) * 3;
    let yMax = Math.ceil((maxDb + pad) / 3) * 3;
    if (yMax - yMin < 9) {
      const center = (yMin + yMax) / 2;
      yMin = Math.floor((center - 4.5) / 3) * 3;
      yMax = yMin + 9;
    }
    const top = midY - h * 0.42;
    const bottom = midY + h * 0.42;
    const yFor = (db) => bottom - ((db - yMin) / (yMax - yMin)) * (bottom - top);

    if (yMin < 0 && yMax > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, yFor(0));
      ctx.lineTo(w, yFor(0));
      ctx.stroke();
    }

    if (freq && freq >= 20 && freq <= maxFrequency) {
      const targetX = freqToX(freq);
      ctx.strokeStyle = 'rgba(255,255,255,0.26)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(targetX, 0);
      ctx.lineTo(targetX, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const side = options.side || state.compare || 'A';
    const curveColor = isPanorama ? '#34d399' : (side === 'A' ? '#9d7bff' : '#5ec2b7');
    ctx.strokeStyle = curveColor;
    ctx.lineWidth = isPanorama ? 3.5 : 3.2;
    ctx.beginPath();
    for (let i = 0; i < response.length; i++) {
      const x = (i / (response.length - 1)) * w;
      const y = yFor(response[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '10.5px monospace';
    ctx.fillText(`real ${side} · ${yMin}…${yMax} dB`, w - 8, 14);
    ctx.textAlign = 'left';
  }

  let graphRefreshTimer = null;

  function drawCurrentGraphs(root) {
    if (!root) return;
    if (state.mode === 'aprender') {
      drawEqGraph(root.querySelector('#labPreviewCanvas'), state.previewFreq, state.labBand, { side: state.compare });
      drawEqGraph(root.querySelector('#panoramaEqCanvas'), state.previewFreq, state.labBand, { panorama: true, side: state.compare });
    } else if (state.mode === 'teste' && state.answered) {
      drawEqGraph(root.querySelector('#resultEqCanvas'), state.target.freq, state.labBand, { side: state.compare });
    }
  }

  function scheduleGraphRefresh(root) {
    if (graphRefreshTimer) clearTimeout(graphRefreshTimer);
    graphRefreshTimer = setTimeout(() => {
      graphRefreshTimer = null;
      if (root && root.isConnected) drawCurrentGraphs(root);
    }, 190);
  }

  /* =========================================================================
     3. ESTADO E PERSISTÊNCIA
     ========================================================================= */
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

  function formatGainDb(db) {
    const value = Number(db);
    if (!Number.isFinite(value) || value === 0) return '0 dB';
    const abs = String(Math.abs(value)).replace('.', ',');
    return `${value > 0 ? '+' : '-'}${abs} dB`;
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
    audioError: '',
    validationError: '',
    fileName: '',
    volume: (() => {
      const raw = localStorage.getItem('ruba_vol');
      const parsed = raw === null ? NaN : Number(raw);
      return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 50;
    })(),
    labBand: 'full',
    labRegion: 'low',
    labRegionGain: 0,
    labLevelDb: 6,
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
    calibrationPending: false,
    calibrationReady: false,
    calibrationError: '',
    calibrationFallback: false,
    calibrationMethod: null,
    preparedRound: null,
    roundId: 0,
    snapshot: null,
    recordedRoundId: 0,
    sourceRequestId: 0,
    score: 0,
    rounds: 0
  };

  function makeRoundSnapshot() {
    return {
      roundId: state.roundId,
      target: { ...state.target },
      levelDb: state.levelDb,
      source: state.source,
      q: PEAK_Q,
      gainDb: state.target.dir === 'boost' ? state.levelDb : -state.levelDb
    };
  }

  function refreshSnapshotLevel() {
    if (!state.snapshot || state.answered) return;
    state.snapshot.levelDb = state.levelDb;
    state.snapshot.gainDb = state.snapshot.target.dir === 'boost'
      ? state.levelDb
      : -state.levelDb;
  }

  function applyTargetEQ() {
    if (!window.rubaAudio || typeof window.rubaAudio.setTestEQ !== 'function') return;
    const snapshot = state.snapshot;
    if (!snapshot) return;
    window.rubaAudio.setTestEQ(snapshot.target.freq, snapshot.gainDb, snapshot.q);
    if (state.mode === 'teste') {
      window.rubaAudio.applyCompareMode(state.compare);
    }
  }

  function recordBandResult(source, freq, isCorrect) {
    if (state.recordedRoundId === state.roundId) return;
    const key = `${source}:${freq}`;
    if (!stats.bands[key]) stats.bands[key] = { hits: 0, tries: 0 };
    stats.bands[key].tries += 1;
    state.rounds += 1;

    const modeKey = ['polarity', 'region', 'full'].includes(state.trainMode)
      ? state.trainMode
      : 'polarity';
    const bucket = stats.modes[modeKey];
    stats.lastMode = modeKey;

    if (isCorrect) {
      stats.bands[key].hits += 1;
      bucket.streak += 1;
      state.score += 1;
      if (bucket.streak > bucket.best) bucket.best = bucket.streak;
    } else {
      bucket.streak = 0;
    }
    state.lastCorrect = isCorrect;
    state.recordedRoundId = state.roundId;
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

  function randomRoundTarget() {
    const pool = getRoundPool();
    const band = pool[Math.floor(Math.random() * pool.length)];
    const dir = Math.random() > 0.5 ? 'boost' : 'cut';
    return { freq: band.freq, dir, region: band.region };
  }

  function pickNewRound(preparedTarget) {
    state.roundId += 1;
    const prepared = state.preparedRound;
    state.preparedRound = null;
    const usablePrepared = prepared
      && prepared.levelDb === state.levelDb
      && prepared.source === state.source
      && prepared.trainMode === state.trainMode;
    const target = preparedTarget || (usablePrepared ? prepared.target : randomRoundTarget());
    state.target = { freq: target.freq, dir: target.dir, region: target.region };
    state.guessRegion = null;
    state.guessDir = null;
    state.guessFreq = null;
    state.answered = false;
    state.lastCorrect = null;
    state.validationError = '';
    state.recordedRoundId = 0;
    state.compare = 'A';
    state.snapshot = makeRoundSnapshot();
    applyTargetEQ();
  }

  function maybePrepareNextRound() {
    if (state.mode !== 'teste' || !state.answered || state.preparedRound) return;
    const audio = window.rubaAudio;
    if (!audio || audio.calibrationPending || !audio.calibrationReady || !audio.testFilter) return;
    const target = randomRoundTarget();
    const levelDb = state.levelDb;
    state.preparedRound = {
      target,
      levelDb,
      source: state.source,
      trainMode: state.trainMode
    };
    if (typeof audio.prefetchTrial !== 'function') return;
    const gainDb = target.dir === 'boost' ? levelDb : -levelDb;
    audio.prefetchTrial({
      labBand: audio.labBand,
      regionEq: { ...audio.regionEq },
      eqFreq: target.freq,
      eqGainDb: gainDb,
      eqQ: PEAK_Q
    });
  }

  /* =========================================================================
     4. TELAS E COMPONENTES
     ========================================================================= */
  function renderAppNote() {
    return `
      <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:6px 14px;margin:0 0 8px;padding:0 2px">
        <span style="font-size:.82rem;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--text-muted)">Ouvidos Surdos do Ruba</span>
        <span style="font-size:.78rem;color:var(--text-muted)">Feito por não-desenvolvedor · projeto independente para ajudar a comunidade audiófila brasileira e inspirar outros projetos</span>
      </div>
    `;
  }

  function renderHud(options = {}) {
    const showModeToggle = Boolean(options.showModeToggle) && state.mode === 'teste';
    const activeMode = showModeToggle ? state.trainMode : stats.lastMode;
    const activeBucket = stats.modes[activeMode] || stats.modes.polarity;
    const polBucket = stats.modes.polarity;
    const regBucket = stats.modes.region;
    const fullBucket = stats.modes.full;

    const clamped = Math.min(activeBucket.streak, 10);
    const angle = -55 + (clamped / 10) * 107;
    const isLocked = activeBucket.streak >= 3;

    let subText = `Modo: ${TRAIN_MODE_LABELS[activeMode] || '2.1 Pico (↑ / ↓)'}`;
    if (state.lastCorrect === true) {
      subText = isLocked ? 'Lock de precisão ativo' : 'Sinal alinhado';
    } else if (state.lastCorrect === false) {
      subText = 'Recalibrando referência';
    }

    return `
      ${renderAppNote()}
      <div class="ruba-hud" style="${showModeToggle ? '' : 'grid-template-columns:minmax(0,1fr)'}">
        <div class="vu-card" id="vuCard" title="Medidor do seu desempenho no curso (não é volume do áudio)">
          <svg class="vu-svg" viewBox="0 0 180 95" aria-label="Medidor VU de desempenho">
            <path class="vu-track" d="M 20 82 A 70 70 0 0 1 160 82" fill="none" stroke-width="6" stroke-linecap="round"/>
            <path class="vu-danger-zone" d="M 125 22 A 70 70 0 0 1 160 82" fill="none" stroke-width="6" stroke-linecap="round" opacity="0.65"/>
            <text class="vu-label" x="20" y="92" font-size="9" font-family="monospace">-20</text>
            <text class="vu-label" x="86" y="18" font-size="9" font-family="monospace">0</text>
            <text class="vu-label vu-label-danger" x="148" y="92" font-size="9" font-family="monospace">+3</text>
            <g id="vuNeedle" style="transform-origin: 90px 82px; transform: rotate(${angle}deg); transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);">
              <line class="vu-needle-line" x1="90" y1="82" x2="90" y2="20" stroke-width="2.5" stroke-linecap="round"/>
            </g>
            <circle class="vu-needle-hub" cx="90" cy="82" r="5"/>
          </svg>
          <div class="vu-meta">
            <div class="vu-stats">
              <span>SEQ <strong>${activeBucket.streak}</strong></span>
              <span>REC <strong>${activeBucket.best}</strong></span>
              <span class="vu-led ${isLocked ? 'is-on' : ''}" title="Lock de precisão (3 acertos seguidos)"></span>
            </div>
            <div class="vu-sub">${subText}</div>
            <div class="vu-sub" style="font-size:.73rem;opacity:.82;margin-top:2px">
              Acertos seguidos · Lock em 3 · 2.3: ${fullBucket.streak}/${fullBucket.best} · 2.1: ${polBucket.streak}/${polBucket.best} · 2.2: ${regBucket.streak}/${regBucket.best}
            </div>
          </div>
        </div>
        ${showModeToggle ? `
          <div class="mode-toggle" role="group" aria-label="Modo de treino">
            <button type="button" class="mode-btn ${state.trainMode === 'polarity' ? 'is-active' : ''}" data-train-mode="polarity">
              <span>2.1 Pico</span>${SVG_PEAK_ARROWS}
            </button>
            <button type="button" class="mode-btn ${state.trainMode === 'region' ? 'is-active' : ''}" data-train-mode="region">
              <span>2.2 Pico + Região</span>${SVG_REGION_SPECTRUM}
            </button>
            <button type="button" class="mode-btn ${state.trainMode === 'full' ? 'is-active' : ''}" data-train-mode="full">
              <span>2.3 Completo</span>${SVG_FULL_ISO}
            </button>
          </div>
        ` : ''}
      </div>
      <div style="font-size:.74rem;color:var(--text-muted);margin:-4px 0 12px;padding:0 2px">
        Este medidor indica o seu desempenho no curso (sequência atual de acertos, recorde e lock em 3 seguidos).
      </div>
    `;
  }

  function updateActiveNav(route) {
    document.querySelectorAll('.nav-item').forEach((a) => {
      a.classList.toggle('is-active', a.dataset.route === route);
    });
  }

  function renderSourceRow() {
    const locked = state.mode === 'teste' && state.answered;
    return `
      <div class="source-row">
        ${AUDIO_SOURCES.map((s) => `
          <button type="button" class="pill-btn ${state.source === s.id ? 'is-active' : ''}" data-src="${s.id}" ${locked ? 'disabled' : ''}>
            ${s.label}
          </button>
        `).join('')}
        <label class="pill-btn ${state.source === 'file' ? 'is-active' : ''}" style="display:inline-flex;align-items:center;cursor:${locked ? 'not-allowed' : 'pointer'};${locked ? 'opacity:.55' : ''}">
          Carregar minha música (MP3 ou FLAC)
          <input type="file" class="audio-file-input" accept="audio/*,.flac,.mp3" hidden ${locked ? 'disabled' : ''} />
        </label>
      </div>
      ${state.loadingSource ? `<p style="font-size:.95rem;color:var(--cyan);margin:8px 0 0">Carregando faixa...</p>` : ''}
      <p id="calibrationStatus" style="font-size:.9rem;color:${state.calibrationError ? 'var(--accent-amber)' : 'var(--text-muted)'};margin:8px 0 0" role="status">${
        state.calibrationPending
          ? 'Calibrando análise completa (pico, true peak e loudness BS.1770-4)...'
          : state.calibrationError
            ? escapeHtml(state.calibrationError)
            : state.calibrationReady && state.calibrationFallback
              ? 'Fallback K-weighted: sinal curto/silencioso; não é BS.1770-4 completo.'
              : ''
      }</p>
      ${state.audioError ? `<p style="font-size:.95rem;color:var(--accent-amber);margin:8px 0 0">${escapeHtml(state.audioError)}</p>` : ''}
      ${state.fileName && state.source === 'file' ? `<p style="font-size:.95rem;color:var(--cyan);margin:8px 0 0">Arquivo local: ${escapeHtml(state.fileName)}</p>` : ''}
    `;
  }

  function renderFrequencyGuideCards() {
    return `
      <div class="freq-guide-grid">
        <div class="freq-guide-card">
          <div class="freq-guide-eyebrow" style="color:#ea580c">Esquerda · 20 – 250 Hz</div>
          <strong>Graves &amp; Sub-graves</strong>
          <p>O peso e o impacto que você sente no peito. É onde moram o bumbo da bateria e o contrabaixo.</p>
        </div>
        <div class="freq-guide-card">
          <div class="freq-guide-eyebrow" style="color:#34d399">Meio · 250 Hz – 3 kHz</div>
          <strong>Médios</strong>
          <p>O corpo e a clareza da música. Vozes, violão, guitarra, piano e quase toda a melodia vivem aqui.</p>
        </div>
        <div class="freq-guide-card">
          <div class="freq-guide-eyebrow" style="color:#e0f2fe">Direita · 3 – 20 kHz</div>
          <strong>Agudos &amp; Brilho</strong>
          <p>O detalhe, o "ar" e a definição. Pratos da bateria, chimbal, respiração da voz e brilho geral.</p>
        </div>
      </div>
    `;
  }

  function renderTrailIndexCard() {
    const steps = [
      {
        title: '1.1 Bloco Exclusivo — só entra quem tem o abadá',
        badge: 'Ativo',
        badgeBg: 'rgba(94,194,183,0.18)',
        badgeColor: '#6ee7b7',
        desc: 'Filtro excludente (LPF / BPF / HPF): só se ouve a frequência liberada; o restante fica contido.'
      },
      {
        title: '1.2 Carnaval de rua geral, mas com bloco destacado',
        badge: 'Ativo',
        badgeBg: 'rgba(94,194,183,0.18)',
        badgeColor: '#6ee7b7',
        desc: 'Ganho regional (Low/High-Shelf · Bell largo): todo o cortejo segue, mas uma região ganha reforço ou corte.'
      },
      {
        title: '1.3 Artista solo no meio da folia',
        badge: 'Ativo',
        badgeBg: 'rgba(94,194,183,0.18)',
        badgeColor: '#6ee7b7',
        desc: 'Foco pontual em banda ISO (EQ Paramétrico · Peak / Notch): destaque ou limpeza cirúrgica.'
      },
      {
        title: '1.4 Festa geral — carnaval com todo mundo em harmonia',
        badge: 'Ativo',
        badgeBg: 'rgba(94,194,183,0.18)',
        badgeColor: '#6ee7b7',
        desc: 'Panorama completo de 20 Hz a 20 kHz (Curva FR) unindo filtros, massas e solos.'
      },
      {
        title: '1.5 Prática',
        badge: 'Ativo',
        badgeBg: 'rgba(94,194,183,0.18)',
        badgeColor: '#6ee7b7',
        desc: 'Bancada prática interativa para operar filtros, ganho regional e bandas ISO com áudio.'
      }
    ];

    const modules = [
      {
        title: '2. Teste de Frequências Sonoras — aprimore seu ouvido (2.1 · 2.2 · 2.3)',
        badge: 'Ativo',
        badgeBg: 'rgba(94,194,183,0.18)',
        badgeColor: '#6ee7b7',
        desc: 'Avaliação em 3 partes com comparação A/B e Caça a Picos e Vales.'
      },
      {
        title: '3. Equalização & Alvos',
        badge: 'Cap. 3',
        badgeBg: 'rgba(245,158,11,0.16)',
        badgeColor: '#fbbf24',
        desc: 'Curvas isofônicas (Fletcher-Munson), equalização corretiva, shelves e alvos de frequência.'
      },
      {
        title: '4. Teoria Musical',
        badge: 'Em breve',
        badgeBg: 'rgba(157,123,255,0.18)',
        badgeColor: '#d8c9ff',
        desc: 'Campo harmônico, graus, ciclo das quintas e percepção de intervalos musicais.'
      },
      {
        title: '5. Escuta Ativa & Biblioteca',
        badge: 'Em breve',
        badgeBg: 'rgba(157,123,255,0.18)',
        badgeColor: '#d8c9ff',
        desc: 'Análise de mixagem, escuta crítica de timbres e acervo de referências sonoras.'
      }
    ];

    const badgeTone = (item) => item.badge === 'Ativo'
      ? 'teal'
      : item.badge === 'Cap. 3'
        ? 'amber'
        : 'violet';

    return `
      <section class="card ruba-section-spaced" aria-label="1. Trilha de Aprendizagem — Carnaval de Frequências">
        <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:6px">
          <div>
            <span style="font-size:.78rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">1. Trilha de Aprendizagem</span>
            <h3 style="margin:4px 0 0;font-size:1.35rem">Carnaval de Frequências</h3>
          </div>
          <span style="font-size:.84rem;color:var(--text-muted)">1.1 a 1.5 · 2.1 a 2.3</span>
        </div>
        <div style="display:grid;gap:14px">
          ${steps.map((item) => `
            <div class="ruba-trail-row">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:6px">
                <strong class="ruba-trail-title" style="font-size:1.02rem">${item.title}</strong>
                <span class="ruba-trail-badge is-${badgeTone(item)}">${item.badge}</span>
              </div>
              <p class="ruba-trail-desc" style="margin:0;font-size:.96rem;line-height:1.58">${item.desc}</p>
            </div>
          `).join('')}
        </div>
        <div style="margin-top:20px;padding-top:18px;border-top:1px solid rgba(176,148,255,0.18);display:grid;gap:12px">
          ${modules.map((item) => `
            <div class="ruba-trail-row is-module">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:4px">
                <strong class="ruba-trail-title" style="font-size:1rem">${item.title}</strong>
                <span class="ruba-trail-badge is-${badgeTone(item)}">${item.badge}</span>
              </div>
              <p class="ruba-trail-desc" style="margin:0;font-size:.93rem;line-height:1.54">${item.desc}</p>
            </div>
          `).join('')}
        </div>
      </section>
    `;
  }

  function renderHome(root) {
    ensureHeroResponsiveStyle();
    const activeBucket = stats.modes[stats.lastMode] || stats.modes.polarity;
    const activeLabel = TRAIN_MODE_LABELS[stats.lastMode] || '2.1 Pico (↑ / ↓)';

    root.innerHTML = `
      ${renderHud({ showModeToggle: false })}
      <section class="hero ruba-hero-2col">
        <div class="ruba-hero-copy">
          <p class="nav-group-label" style="color:#5ec2b7;font-size:.92rem;letter-spacing:.1em">Ouvidos Surdos do Ruba · v3.1-carnaval</p>
          <h1 style="margin:8px 0 12px;font-size:2.55rem;line-height:1.1">Treine o ouvido para enxergar frequências.</h1>
          <p style="margin:0 0 14px;font-size:1.3rem;font-weight:700;color:#5ec2b7">Enxergue as frequências para ouvi-las melhor.</p>
          <p style="margin:0;color:#e2daf7;line-height:1.68;font-size:1.14rem">Comece por <strong>1. Trilha de Aprendizagem — Carnaval de Frequências</strong> (1.1 a 1.5) e avance para <strong>2. Teste de Frequências Sonoras — aprimore seu ouvido</strong> (2.1 a 2.3) com comparação A/B e Caça a Picos e Vales.</p>
        </div>
        <div class="ruba-hero-stage">
          <div class="ruba-vinyl-frame">
            <div class="vinyl">
              <div class="vinyl-center">
                <img src="./ruba-orelhudo.jpg" alt="Ruba" />
              </div>
            </div>
          </div>
          <div class="ruba-vinyl-chips" aria-label="Recursos do aplicativo">
            <span class="ruba-vinyl-chip">10 Bandas ISO</span>
            <span class="ruba-vinyl-chip">A/B + Caça a Picos e Vales</span>
            <span class="ruba-vinyl-chip">5 Faixas + Ruído</span>
            <span class="ruba-vinyl-chip">Seu áudio local (MP3 ou FLAC)</span>
          </div>
        </div>
      </section>

      ${renderTrailIndexCard()}

      <section class="card ruba-section-spaced">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:14px">
          <h3 style="margin:0;display:flex;align-items:center;gap:8px">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5ec2b7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M2 12h2l3-7 4 14 4-10 3 6 2-3h2"/>
            </svg>
            O que é um gráfico de resposta de frequência?
          </h3>
          <span style="font-size:.9rem;color:var(--text-muted)">Curva FR · 20 Hz → 20.000 Hz</span>
        </div>
        <p style="color:var(--text-muted);line-height:1.68;margin:0 0 12px;font-size:1.06rem">
          É uma <strong>imagem representativa de um som</strong> — uma tradução para o sentido da visão daquilo que é captado pelo sentido da audição. Em vez de mostrar o som em si, ele organiza em mapa, de 20 Hz a 20 kHz, onde há mais ou menos energia. Ainda assim, nunca é uma sentença absoluta: o que chega ao seu ouvido passa pela sua anatomia, pelo volume e pela sua própria escuta.
        </p>
        ${renderFrOverviewSvg()}
        ${renderFrequencyGuideCards()}
        <div class="hero-actions" style="margin-top:22px;justify-content:flex-start">
          <a class="btn btn-primary" href="#/percepcao" id="openLearnHomeBtn">Abrir 1. Carnaval de Frequências →</a>
          <a class="btn btn-secondary" href="#/teste" id="openTestHomeBtn">2. Abrir Teste</a>
        </div>
      </section>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">2.1 Pico ↑ / ↓</div>
          ${SVG_PEAK_ARROWS}
          <div class="stat-sub" style="margin-top:6px">Resposta FR · polaridade</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">2.2 Pico + Região</div>
          ${SVG_REGION_SPECTRUM}
          <div class="stat-sub" style="margin-top:6px">Andamento horizontal + 3 regiões</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">2.3 Completo</div>
          ${SVG_FULL_ISO}
          <div class="stat-sub" style="margin-top:6px">Região + pico + bandas do gráfico FR</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Sequência (${activeLabel})</div>
          <div class="stat-value">${activeBucket.streak}</div>
          <div class="stat-sub">Recorde: ${activeBucket.best}</div>
        </div>
      </div>
    `;

  }

  function renderPercepcao(root) {
    ensureHeroResponsiveStyle();
    const audio = window.rubaAudio;
    audio.setVolume(state.volume);
    // Prepara a cadeia mesmo antes do primeiro play para que o gráfico venha
    // de getFrequencyResponse() dos nós reais, não de uma curva ilustrativa.
    audio.prepareContext();
    audio.recalibrate();
    const locked = state.mode === 'teste'
      && (state.answered || state.calibrationPending || !state.calibrationReady);
    const lockedAttr = locked ? 'disabled' : '';
    const audioLocked = state.calibrationPending || !state.calibrationReady;
    const audioLockedAttr = audioLocked ? 'disabled' : '';
    const isPolarity = state.trainMode === 'polarity';
    const isRegion = state.trainMode === 'region';

    const previewBand = ISO_BANDS.find((b) => b.freq === state.previewFreq) || ISO_BANDS[5];
    const previewStatus = getBandLabStatus(previewBand, state.labBand);
    const regionGainLabel = formatGainDb(state.labRegionGain);

    const testAnchorText = isPolarity
      ? 'Você está fazendo o teste de pico (2.1): descubra primeiro a direção — subida (Boost) ou descida (Cut).'
      : isRegion
        ? 'Você está fazendo o teste de pico e região (2.2): siga a ordem — direção (Boost/Cut) e depois região (Grave, Médio ou Agudo).'
        : 'Você está fazendo o teste geral (2.3): siga a ordem — pico (Boost/Cut), região e banda ISO.';

    const learnView = `
      <div class="card ruba-section-spaced">
        <span style="font-size:.8rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">1.1 Bloco Exclusivo — só entra quem tem o abadá</span>
        <h3 style="margin:4px 0 6px;font-size:1.38rem">Filtro excludente · só se ouve a frequência liberada</h3>
        ${renderStepMediaCard(1)}
        <div class="lab-info-grid">
          <div class="lab-info-card ${state.labBand === 'low' ? 'is-active-band' : ''}">
            <div class="freq-guide-eyebrow" style="color:#ea580c">Low-Pass Filter (LPF) · ≤ 250 Hz</div>
            <strong style="color:#fb923c">Passa Grave</strong>
            ${renderRegionFrSvg('low')}
            <p style="margin:0;color:var(--text-muted)">Como ouvir uma festa do lado de fora com a porta fechada.</p>
          </div>
          <div class="lab-info-card ${state.labBand === 'mid' ? 'is-active-band' : ''}">
            <div class="freq-guide-eyebrow" style="color:#34d399">Band-Pass Filter (BPF) · 250 Hz – 3 kHz</div>
            <strong style="color:#6ee7b7">Passa Médio</strong>
            ${renderRegionFrSvg('mid')}
            <p style="margin:0;color:var(--text-muted)">Como ouvir num telefone antigo ou megafone.</p>
          </div>
          <div class="lab-info-card ${state.labBand === 'high' ? 'is-active-band' : ''}">
            <div class="freq-guide-eyebrow" style="color:#e0f2fe">High-Pass Filter (HPF) · ≥ 3 kHz</div>
            <strong style="color:#f0f9ff">Passa Agudo</strong>
            ${renderRegionFrSvg('high')}
            <p style="margin:0;color:var(--text-muted)">Como um fone distante focado em pratos e chiado.</p>
          </div>
        </div>
      </div>

      <div class="card ruba-section-spaced">
        <span style="font-size:.8rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">1.2 Carnaval de rua geral, mas com bloco destacado</span>
        <h3 style="margin:4px 0 10px">Ganho regional · Shelf (prateleira) &amp; Bell largo</h3>
        ${renderStepMediaCard(2)}
        <div class="info-callout">
          <strong>Diferença para o 1.1:</strong> na <strong>1.1</strong> há exclusão de fato — o filtro corta/abafa o resto, como se só um bloco entrasse na rua. Na <strong>1.2</strong>, todo mundo continua na rua e você inclina uma <strong>prateleira (Shelf)</strong> em cima ou embaixo de uma região (<em>Low Shelf</em> nos graves, <em>High Shelf</em> nos agudos) para dar mais presença ou recuo ao conjunto.
        </div>
      </div>

      <div class="card ruba-section-spaced">
        <span style="font-size:.8rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">1.3 Artista solo no meio da folia</span>
        <h3 style="margin:4px 0 10px">Foco pontual em banda ISO · EQ Paramétrico (Peak / Notch)</h3>
        ${renderStepMediaCard(3)}
      </div>

      <div class="card ruba-section-spaced">
        <span style="font-size:.8rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">1.4 Festa geral — carnaval com todo mundo em harmonia</span>
        <h3 style="margin:4px 0 10px">Curva de Resposta de Frequência (FR · 20 Hz – 20 kHz)</h3>
        ${renderStepMediaCard(4)}
        <canvas class="eq-canvas" id="panoramaEqCanvas" style="height:235px;margin-top:8px"></canvas>
        <p style="margin:6px 0 0;font-size:.76rem;color:var(--text-muted)">Curva real da cadeia (volume incluído). Ícones e desenhos estáticos acima são esquemas didáticos.</p>
      </div>

      <div class="card card-hero ruba-section-spaced" id="pratica-audio">
        <span style="font-size:.8rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">1.5 Prática</span>
        <h3 style="margin:4px 0 8px">Bancada prática · Fonte de áudio, Player &amp; Controles</h3>
        ${renderSourceRow()}
        <div class="compare-controls" style="margin-top:12px;margin-bottom:4px">
          <button type="button" class="btn btn-primary" id="playToggleBtn" ${audioLockedAttr}>${audio.isPlaying ? '⏸ Pausar' : '▶ Tocar'}</button>
          <div class="vol-wrap">
            <span>🔊 Volume</span>
            <input type="range" id="volSlider" min="0" max="100" value="${state.volume}" aria-label="Volume" />
            <span id="volLabel">${state.volume}%</span>
          </div>
        </div>

        <div class="ruba-practice-compact-row">
          <div class="ruba-practice-block" style="margin-top:12px">
            <h4>1.1 Filtros de faixa (LPF / BPF / HPF)</h4>
            <div class="lab-bands">
              <button type="button" class="pill-btn ${state.labBand === 'full' ? 'is-active' : ''}" data-lab="full">Flat</button>
              <button type="button" class="pill-btn ${state.labBand === 'low' ? 'is-active' : ''}" data-lab="low">LPF Grave</button>
              <button type="button" class="pill-btn ${state.labBand === 'mid' ? 'is-active' : ''}" data-lab="mid">BPF Médio</button>
              <button type="button" class="pill-btn ${state.labBand === 'high' ? 'is-active' : ''}" data-lab="high">HPF Agudo</button>
            </div>
          </div>

          <div class="ruba-practice-block" style="margin-top:12px">
            <h4>1.2 Ganho regional · <strong>${REGION_LABELS[state.labRegion]} ${regionGainLabel}</strong></h4>
            <div class="lab-bands" style="align-items:center">
              <span style="font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--text-muted)">Região</span>
              <button type="button" class="pill-btn ${state.labRegion === 'low' ? 'is-active' : ''}" data-lab-region="low">Grave</button>
              <button type="button" class="pill-btn ${state.labRegion === 'mid' ? 'is-active' : ''}" data-lab-region="mid">Médio</button>
              <button type="button" class="pill-btn ${state.labRegion === 'high' ? 'is-active' : ''}" data-lab-region="high">Agudo</button>
            </div>
            <div class="lab-bands" style="margin-top:8px;align-items:center">
              <span style="font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--text-muted)">Nível</span>
              ${LEVEL_OPTIONS.map((level) => `
                <button type="button" class="pill-btn ${state.labLevelDb === level.db ? 'is-active' : ''}" data-lab-level="${level.db}" aria-label="${level.label}">${level.shortLabel}</button>
              `).join('')}
            </div>
            <div class="lab-bands" style="margin-top:8px;align-items:center">
              <span style="font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--text-muted)">Ganho</span>
              ${[state.labLevelDb, 0, -state.labLevelDb].map((gain) => `
                <button type="button" class="pill-btn ${state.labRegionGain === gain ? 'is-active' : ''}" data-lab-gain="${gain}">${formatGainDb(gain)}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="ruba-practice-block">
          <h4>1.3 Ponto ISO (EQ Paramétrico)</h4>
          <div class="ruba-ctx-strip">
            <span class="ruba-ctx-chip">1.1: <strong>${LAB_BAND_LABELS[state.labBand] || 'Flat'}</strong></span>
            <span class="ruba-ctx-chip">1.2: <strong>${REGION_LABELS[state.labRegion]} ${regionGainLabel}</strong></span>
            <span class="ruba-ctx-chip">1.3: <strong>${previewBand.label} (${state.previewGain > 0 ? '+' : ''}${state.previewGain} dB · ${previewStatus.tag})</strong></span>
          </div>

          <div class="ruba-iso-workbench">
            <div class="bands-grid">
              ${ISO_BANDS.map((b) => {
                const mastery = getBandMastery(state.source, b.freq);
                const st = getBandLabStatus(b, state.labBand);
                const labCls = state.labBand === 'full' ? '' : (st.inLab ? 'is-in-lab' : 'is-out-lab');
                return `
                  <button type="button" class="band-option ${state.previewFreq === b.freq ? 'is-selected' : ''} ${labCls}" data-preview-freq="${b.freq}">
                    <strong>${b.label}<span class="freq-mastery-dot ${mastery.cls}" title="Domínio: ${Math.round(mastery.ratio * 100)}%"></span></strong>
                    <small>${b.name}</small>
                    <span class="band-lab-tag">${st.tag}</span>
                  </button>
                `;
              }).join('')}
            </div>

            <div class="ruba-iso-side">
              <div class="lab-bands">
                <button type="button" class="pill-btn ${state.previewGain === 6 ? 'is-active' : ''}" data-preview-gain="6">Pico +6</button>
                <button type="button" class="pill-btn ${state.previewGain === 0 ? 'is-active' : ''}" data-preview-gain="0">0 dB</button>
                <button type="button" class="pill-btn ${state.previewGain === -6 ? 'is-active' : ''}" data-preview-gain="-6">Vale -6</button>
              </div>
              <canvas class="eq-canvas" id="labPreviewCanvas"></canvas>
              <p style="margin:6px 0 0;font-size:.74rem;color:var(--text-muted)">Curva real da cadeia (volume incluído).</p>
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;margin-top:18px;padding-top:14px;border-top:1px solid rgba(176,148,255,0.2)">
          <p style="margin:0;color:var(--text-muted);font-size:.98rem">Pronto para testar de ouvido com comparação A/B?</p>
          <button type="button" class="btn btn-primary" id="goToTestBtn">2. Abrir Teste →</button>
        </div>
      </div>
    `;

    const targetBand = ISO_BANDS.find((b) => b.freq === state.target.freq) || ISO_BANDS[5];
    const guessBand = ISO_BANDS.find((b) => b.freq === state.guessFreq);
    const regionOk = state.guessRegion === state.target.region;
    const dirOk = state.guessDir === state.target.dir;
    const freqOk = state.guessFreq === state.target.freq;

    const getRegionCls = (r) => {
      if (!state.answered) return state.guessRegion === r ? 'is-selected' : '';
      const base = state.guessRegion === r ? 'is-selected ' : '';
      if (r === state.target.region) return `${base}is-correct`;
      if (r === state.guessRegion) return `${base}is-wrong`;
      return '';
    };

    const getDirCls = (d) => {
      if (!state.answered) return state.guessDir === d ? 'is-selected' : '';
      const base = state.guessDir === d ? 'is-selected ' : '';
      if (d === state.target.dir) return `${base}is-correct`;
      if (d === state.guessDir) return `${base}is-wrong`;
      return '';
    };

    const getFreqCls = (f) => {
      if (!state.answered) return state.guessFreq === f ? 'is-selected' : '';
      const base = state.guessFreq === f ? 'is-selected ' : '';
      if (f === state.target.freq) return `${base}is-correct`;
      if (f === state.guessFreq) return `${base}is-wrong`;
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

    const liveSelectionText = [
      `Direção: <strong>${state.guessDir ? DIR_LABELS[state.guessDir] : '—'}</strong>`,
      !isPolarity ? `Região: <strong>${state.guessRegion ? REGION_LABELS[state.guessRegion] : '—'}</strong>` : null,
      state.trainMode === 'full' ? `Banda ISO: <strong>${guessBand ? guessBand.label : '—'}</strong>` : null
    ].filter(Boolean).join(' · ');

    const statusBadge = !state.answered
      ? '<span class="ruba-status-badge is-neutral">Clique para acender e depois conferir</span>'
      : state.lastCorrect
        ? '<span class="ruba-status-badge is-correct">✓ Acertou</span>'
        : '<span class="ruba-status-badge is-wrong">× Você errou essa</span>';

    const liveGuessBar = `
      <div class="live-guess-bar">
        <span>Seu palpite atual: ${liveSelectionText}</span>
        ${statusBadge}
      </div>
      ${state.validationError ? `<div class="ruba-inline-warn" role="alert">${escapeHtml(state.validationError)}</div>` : ''}
    `;

    const resultCanvasBlock = state.answered ? `
      <div class="feedback-box">
        <strong>Curva real da cadeia ${state.compare} — alvo ${targetBand.label} (${DIR_LABELS[state.target.dir]}):</strong>
        <canvas class="eq-canvas" id="resultEqCanvas"></canvas>
        <p style="margin:6px 0 0;font-size:.74rem;color:var(--text-muted)">Curva medida dos nós ativos, com volume incluído; ícones de pico/corte são esquemas didáticos.</p>
      </div>
    ` : '';

    const testAnswerBlock = isPolarity ? `
      <div class="card card-hero ruba-section-spaced">
        <div class="exercise-head">
          <div>
            <h3 style="margin:0 0 4px">2.1 Pico: subida ou descida?</h3>
            <p style="margin:0;color:var(--text-muted);font-size:.98rem">
              Clique no card para acender a seleção — depois confira em <strong>Verificar resposta</strong>.
            </p>
          </div>
          <div class="exercise-head-svg">${SVG_PEAK_ARROWS}</div>
        </div>
        <div class="step-grid-equal">
          <button type="button" class="dir-option dir-option-visual ${getDirCls('boost')}" data-guess-dir="boost" ${lockedAttr}>
            <strong>Subida (Boost)${markTag('boost', state.target.dir, state.guessDir)}</strong>
            <small>+${state.levelDb} dB · pico para cima</small>
            ${renderDirCardSvg('boost')}
          </button>
          <button type="button" class="dir-option dir-option-visual ${getDirCls('cut')}" data-guess-dir="cut" ${lockedAttr}>
            <strong>Descida (Cut)${markTag('cut', state.target.dir, state.guessDir)}</strong>
            <small>-${state.levelDb} dB · corte para baixo</small>
            ${renderDirCardSvg('cut')}
          </button>
        </div>
        ${liveGuessBar}
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px">
          <button type="button" class="btn btn-secondary" id="checkAnswerBtn" ${lockedAttr}>Verificar resposta</button>
          <button type="button" class="btn btn-ghost" id="newRoundBtn">Nova rodada</button>
        </div>
        ${resultCanvasBlock}
      </div>
    ` : isRegion ? `
      <div class="card ruba-section-spaced">
        <div class="exercise-head">
          <div>
            <h3 style="margin:0 0 4px">2.2 Pico + Região</h3>
            <p style="margin:0;color:var(--text-muted);font-size:.98rem">Siga a ordem: direção (pico) e depois região antes de verificar.</p>
          </div>
          <div class="exercise-head-svg">${SVG_REGION_SPECTRUM}</div>
        </div>
        <div class="step-block">
            <h4>Passo 1 — Direção (Pico)</h4>
            <div class="step-grid-equal">
              <button type="button" class="dir-option dir-option-visual ${getDirCls('boost')}" data-guess-dir="boost" ${lockedAttr}>
                <strong>Subida (Boost)${markTag('boost', state.target.dir, state.guessDir)}</strong>
                ${renderDirCardSvg('boost')}
              </button>
              <button type="button" class="dir-option dir-option-visual ${getDirCls('cut')}" data-guess-dir="cut" ${lockedAttr}>
                <strong>Descida (Cut)${markTag('cut', state.target.dir, state.guessDir)}</strong>
                ${renderDirCardSvg('cut')}
              </button>
            </div>
            ${state.answered ? (dirOk ? `<p class="step-msg is-ok">✓ ${DIR_LABELS[state.target.dir]}</p>` : `<p class="step-msg is-err">× Era ${DIR_LABELS[state.target.dir]}</p>`) : ''}
        </div>
        <div class="step-block">
          <h4>Passo 2 — Região</h4>
          <div class="step-grid-equal">
            ${['low', 'mid', 'high'].map((r) => `
              <button type="button" class="dir-option ${getRegionCls(r)}" data-guess-region="${r}" ${lockedAttr}>
                <strong>${REGION_LABELS[r]}${markTag(r, state.target.region, state.guessRegion)}</strong>
              </button>
            `).join('')}
          </div>
          ${state.answered ? (regionOk ? `<p class="step-msg is-ok">✓ ${REGION_LABELS[state.target.region]}</p>` : `<p class="step-msg is-err">× Era ${REGION_LABELS[state.target.region]}</p>`) : ''}
        </div>
        ${liveGuessBar}
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px">
          <button type="button" class="btn btn-secondary" id="checkAnswerBtn" ${lockedAttr}>Verificar resposta</button>
          <button type="button" class="btn btn-ghost" id="newRoundBtn">Nova rodada</button>
        </div>
        ${resultCanvasBlock}
      </div>
    ` : `
      <div class="card ruba-section-spaced">
        <div class="exercise-head">
          <div>
            <h3 style="margin:0 0 4px">2.3 Teste completo (Pico + região + banda ISO)</h3>
            <p style="margin:0;color:var(--text-muted);font-size:.98rem">Siga a ordem: direção (pico), região e banda ISO.</p>
          </div>
          <div class="exercise-head-svg">${SVG_FULL_ISO}</div>
        </div>
        <div class="step-block">
            <h4>Passo 1 — Direção (Pico)</h4>
            <div class="step-grid-equal">
              <button type="button" class="dir-option dir-option-visual ${getDirCls('boost')}" data-guess-dir="boost" ${lockedAttr}>
                <strong>Boost${markTag('boost', state.target.dir, state.guessDir)}</strong>
                ${renderDirCardSvg('boost')}
              </button>
              <button type="button" class="dir-option dir-option-visual ${getDirCls('cut')}" data-guess-dir="cut" ${lockedAttr}>
                <strong>Cut${markTag('cut', state.target.dir, state.guessDir)}</strong>
                ${renderDirCardSvg('cut')}
              </button>
            </div>
            ${state.answered ? (dirOk ? `<p class="step-msg is-ok">✓ ${DIR_LABELS[state.target.dir]}</p>` : `<p class="step-msg is-err">× Era ${DIR_LABELS[state.target.dir]}</p>`) : ''}
        </div>
        <div class="step-block">
          <h4>Passo 2 — Região</h4>
          <div class="step-grid-equal">
            ${['low', 'mid', 'high'].map((r) => `
              <button type="button" class="dir-option ${getRegionCls(r)}" data-guess-region="${r}" ${lockedAttr}>
                <strong>${REGION_LABELS[r]}${markTag(r, state.target.region, state.guessRegion)}</strong>
              </button>
            `).join('')}
          </div>
          ${state.answered ? (regionOk ? `<p class="step-msg is-ok">✓ ${REGION_LABELS[state.target.region]}</p>` : `<p class="step-msg is-err">× Era ${REGION_LABELS[state.target.region]}</p>`) : ''}
        </div>
        <div class="step-block">
          <h4>Passo 3 — Banda ISO no gráfico FR</h4>
          <div class="bands-grid">
            ${ISO_BANDS.map((b) => `
              <button type="button" class="band-option ${getFreqCls(b.freq)}" data-guess-freq="${b.freq}" ${lockedAttr}>
                <strong>${b.label}${markTag(b.freq, state.target.freq, state.guessFreq)}</strong>
                <small>${b.name}</small>
              </button>
            `).join('')}
          </div>
          ${state.answered ? `<p class="step-msg ${freqOk && regionOk && dirOk ? 'is-ok' : 'is-err'}">Alvo: ${targetBand.label} (${DIR_LABELS[state.target.dir]}) · Seu palpite: ${guessBand?.label || '—'}</p>` : ''}
        </div>
        ${liveGuessBar}
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:16px">
          <button type="button" class="btn btn-secondary" id="checkAnswerBtn" ${lockedAttr}>Verificar resposta</button>
          <button type="button" class="btn btn-ghost" id="newRoundBtn">Nova rodada</button>
        </div>
        ${resultCanvasBlock}
      </div>
    `;

    const nextTestCard = state.trainMode === 'polarity' ? `
      <div class="card ruba-section-spaced" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px">
        <div>
          <span style="font-size:.76rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">Próxima etapa</span>
          <h3 style="margin:4px 0 4px">Pronto para 2.2?</h3>
          <p style="margin:0;color:var(--text-muted);font-size:.98rem">Avance para <strong>2.2 Pico + Região</strong> (Grave, Médio ou Agudo).</p>
        </div>
        <button type="button" class="btn btn-primary" data-jump-test="region">Ir para 2.2 →</button>
      </div>
    ` : state.trainMode === 'region' ? `
      <div class="card ruba-section-spaced" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px">
        <div>
          <span style="font-size:.76rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">Próxima etapa</span>
          <h3 style="margin:4px 0 4px">Pronto para 2.3?</h3>
          <p style="margin:0;color:var(--text-muted);font-size:.98rem">Avance para <strong>2.3 Completo</strong> (Pico/Vale + Região + Banda ISO).</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px">
          <button type="button" class="btn btn-ghost" data-jump-test="polarity">← 2.1</button>
          <button type="button" class="btn btn-primary" data-jump-test="full">Ir para 2.3 →</button>
        </div>
      </div>
    ` : `
      <div class="card ruba-section-spaced" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px">
        <div>
          <span style="font-size:.76rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">Trilha concluída</span>
          <h3 style="margin:4px 0 4px">Ciclo completo (2.1 → 2.2 → 2.3)</h3>
          <p style="margin:0;color:var(--text-muted);font-size:.98rem">Refaça 2.1 para consolidar ou volte para 1. Carnaval de Frequências.</p>
        </div>
        <button type="button" class="btn btn-secondary" data-jump-test="polarity">Recomeçar por 2.1</button>
      </div>
    `;

    const testView = `
      <div class="card ruba-section-spaced" style="margin-top:0">
        <h3>Fonte de áudio &amp; Nível</h3>
        ${renderSourceRow()}
        <div class="level-row" style="margin-top:14px">
          ${LEVEL_OPTIONS.map((level) => `
            <button type="button" class="pill-btn ${state.levelDb === level.db ? 'is-active' : ''}" data-level="${level.db}" ${lockedAttr}>${level.label}</button>
          `).join('')}
        </div>
      </div>
      ${polarityBanner}
      <div class="card card-hero ruba-section-spaced" style="margin-top:0">
        <p class="ruba-compare-anchor">${testAnchorText}</p>
        <h3>Compare (A = Original · B = Colorido)</h3>
        <div class="compare-controls">
          <button type="button" class="btn btn-primary" id="playToggleBtn" ${audioLockedAttr}>${audio.isPlaying ? '⏸ Pausar' : '▶ Tocar'}</button>
          <div class="vol-wrap">
            <span>🔊 Volume</span>
            <input type="range" id="volSlider" min="0" max="100" value="${state.volume}" aria-label="Volume" />
            <span id="volLabel">${state.volume}%</span>
          </div>
        </div>
        <div class="ab-grid">
          <button type="button" class="ab-card ${state.compare === 'A' ? 'is-active' : ''}" data-ab="A" ${audioLockedAttr}>
            <strong>A · Original</strong>
            <small>Sem alteração de equalização</small>
          </button>
          <button type="button" class="ab-card ${state.compare === 'B' ? 'is-active' : ''}" data-ab="B" ${audioLockedAttr}>
            <strong>B · Colorido</strong>
            <small>Com EQ Peaking (Boost ou Cut)</small>
          </button>
        </div>
      </div>
      ${testAnswerBlock}
      ${nextTestCard}
      <div class="card ruba-section-spaced" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px">
        <div>
          <h3 style="margin:0 0 4px">Quer rever 1. Carnaval de Frequências?</h3>
          <p style="margin:0;color:var(--text-muted);font-size:.98rem">Volte para 1.1, 1.2, 1.3, 1.4 e 1.5 quando quiser.</p>
        </div>
        <button type="button" class="btn btn-ghost" id="backToLearnBtn">← Voltar para 1. Carnaval de Frequências</button>
      </div>
    `;

    const learnHeaderCard = `
      <div class="card" style="margin-bottom:18px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
          <div>
            <span style="font-size:.78rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">1. Trilha de Aprendizagem</span>
            <h2 style="margin:4px 0 4px;font-size:1.4rem">Carnaval de Frequências</h2>
            <p style="margin:0;color:var(--text-muted);font-size:.96rem">1.1 Bloco Exclusivo · 1.2 Carnaval de rua · 1.3 Artista solo · 1.4 Festa geral · 1.5 Prática — o Teste 2 aparece no final.</p>
          </div>
        </div>
      </div>
    `;

    const testHeaderCard = `
      <div class="card" style="margin-bottom:18px">
        <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px">
          <div>
            <span style="font-size:.78rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--cyan)">Modo de avaliação</span>
            <h2 style="margin:4px 0 4px;font-size:1.35rem">2. Teste de Frequências Sonoras — aprimore seu ouvido</h2>
            <p style="margin:0;color:var(--text-muted);font-size:.96rem">Escolha uma das 3 partes (2.1, 2.2 ou 2.3) para treinar o ouvido com comparação A/B.</p>
          </div>
        </div>
        <div class="mode-toggle" role="group" aria-label="2. Teste de Frequências Sonoras em 3 partes" style="width:100%">
          <button type="button" class="mode-btn ${state.trainMode === 'polarity' ? 'is-active' : ''}" data-train-mode="polarity">
            <span>2.1 Pico</span>${SVG_PEAK_ARROWS}
          </button>
          <button type="button" class="mode-btn ${state.trainMode === 'region' ? 'is-active' : ''}" data-train-mode="region">
            <span>2.2 Pico + Região</span>${SVG_REGION_SPECTRUM}
          </button>
          <button type="button" class="mode-btn ${state.trainMode === 'full' ? 'is-active' : ''}" data-train-mode="full">
            <span>2.3 Completo</span>${SVG_FULL_ISO}
          </button>
        </div>
      </div>
    `;

    root.innerHTML = `
      <header style="margin-bottom:8px">
        <p class="nav-group-label" style="color:var(--cyan)">Ouvidos Surdos do Ruba · v3.1-carnaval</p>
        <h1 style="margin:4px 0 6px;font-size:1.85rem">Percepção auditiva</h1>
      </header>
      ${renderHud({ showModeToggle: true })}
      ${state.mode === 'aprender' ? learnHeaderCard : testHeaderCard}
      ${state.mode === 'aprender' ? learnView : testView}
    `;

    root.querySelector('#goToTestBtn')?.addEventListener('click', () => {
      window.location.hash = '#/teste';
    });

    root.querySelector('#backToLearnBtn')?.addEventListener('click', () => {
      window.location.hash = '#/percepcao';
    });

    root.querySelectorAll('[data-jump-test]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.trainMode = btn.dataset.jumpTest;
        stats.lastMode = state.trainMode;
        saveStats();
        state.mode = 'teste';
        audio.resetAllFilters();
        pickNewRound();
        renderPercepcao(root);
        scrollTopNow();
      });
    });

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

    root.querySelectorAll('[data-src]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (state.mode === 'teste' && state.answered) return;
        const srcId = btn.dataset.src;
        const found = AUDIO_SOURCES.find((s) => s.id === srcId);
        if (!found) return;
        const requestId = ++state.sourceRequestId;
        state.audioError = '';
        if (!found.url) {
          state.loadingSource = false;
          audio.cancelPendingLoad();
          const previousSourceType = audio.sourceType;
          const wasPlaying = audio.isPlaying;
          audio.sourceType = 'pink';
          if (wasPlaying) {
            const started = await audio.start();
            if (requestId !== state.sourceRequestId) return;
            if (!started) {
              audio.sourceType = previousSourceType;
              state.audioError = audio.lastError || 'Não foi possível iniciar o ruído rosa.';
              renderPercepcao(root);
              return;
            }
          }
          if (requestId !== state.sourceRequestId) return;
          state.source = 'pink';
          state.fileName = '';
          pickNewRound();
          renderPercepcao(root);
          return;
        }
        // Só confirma a fonte nova depois que o motor terminar de decodificar.
        // Até lá, state.source e a UI continuam apontando para a fonte antiga.
        state.loadingSource = true;
        renderPercepcao(root);
        try {
          const result = await audio.loadUrl(found.url);
          if (requestId !== state.sourceRequestId) return;
          if (!result || !result.ok) {
            if (!result || result.reason !== 'cancelled') {
              state.audioError = 'Não foi possível carregar ' + found.label + '.';
            }
            state.loadingSource = false;
            renderPercepcao(root);
            return;
          }
          state.source = srcId;
          state.fileName = '';
          state.loadingSource = false;
          pickNewRound();
        } catch {
          if (requestId !== state.sourceRequestId) return;
          state.audioError = 'Não foi possível carregar ' + found.label + '.';
          state.loadingSource = false;
        }
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('.audio-file-input').forEach((fileInput) => {
      fileInput.addEventListener('change', async (e) => {
        if (state.mode === 'teste' && state.answered) return;
        const file = e.target.files?.[0];
        if (!file) return;
        const requestId = ++state.sourceRequestId;
        state.audioError = '';
        state.loadingSource = true;
        renderPercepcao(root);
        try {
          const result = await audio.loadFile(file);
          if (requestId !== state.sourceRequestId) return;
          if (!result || !result.ok) {
            if (!result || result.reason !== 'cancelled') {
              state.audioError = 'Não foi possível decodificar o arquivo local.';
            }
            state.loadingSource = false;
            renderPercepcao(root);
            return;
          }
          state.fileName = file.name;
          state.source = 'file';
          state.loadingSource = false;
          pickNewRound();
        } catch {
          if (requestId !== state.sourceRequestId) return;
          state.audioError = 'Não foi possível decodificar o arquivo local.';
          state.loadingSource = false;
        }
        renderPercepcao(root);
      });
    });

    root.querySelector('#playToggleBtn')?.addEventListener('click', async () => {
      if (state.calibrationPending || !state.calibrationReady) return;
      state.audioError = '';
      if (audio.isPlaying) {
        audio.stop();
      } else {
        const ok = await audio.start();
        if (!ok && audio.lastError) state.audioError = audio.lastError;
      }
      renderPercepcao(root);
    });

    root.querySelector('#volSlider')?.addEventListener('input', (e) => {
      state.volume = Number(e.target.value);
      localStorage.setItem('ruba_vol', String(state.volume));
      audio.setVolume(state.volume);
      const lbl = root.querySelector('#volLabel');
      if (lbl) lbl.textContent = `${state.volume}%`;
      drawCurrentGraphs(root);
      if (audio.ctx && audio.ctx.state === 'running') scheduleGraphRefresh(root);
    });

    root.querySelectorAll('[data-lab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.labBand = btn.dataset.lab;
        audio.applyLabBand(state.labBand);
        if (state.previewGain !== 0) audio.applyCompareMode('B');
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-lab-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.labRegion = btn.dataset.labRegion;
        audio.applyRegionEQ(state.labRegion, state.labRegionGain);
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-lab-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLevel = Number(btn.dataset.labLevel);
        if (!Number.isFinite(nextLevel) || nextLevel === state.labLevelDb) return;
        state.labLevelDb = nextLevel;
        if (state.labRegionGain !== 0) {
          state.labRegionGain = Math.sign(state.labRegionGain) * nextLevel;
        }
        audio.applyRegionEQ(state.labRegion, state.labRegionGain);
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-lab-gain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.labRegionGain = Number(btn.dataset.labGain);
        audio.applyRegionEQ(state.labRegion, state.labRegionGain);
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-preview-freq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.previewFreq = Number(btn.dataset.previewFreq);
        if (state.previewGain === 0) state.previewGain = 6;
        audio.setTestEQ(state.previewFreq, state.previewGain, PEAK_Q);
        state.compare = 'B';
        audio.applyCompareMode('B');
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-preview-gain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.previewGain = Number(btn.dataset.previewGain);
        if (state.previewGain === 0) {
          state.compare = 'A';
          audio.applyCompareMode('A');
        } else {
          audio.setTestEQ(state.previewFreq, state.previewGain, PEAK_Q);
          state.compare = 'B';
          audio.applyCompareMode('B');
        }
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.mode === 'teste' && state.answered) return;
        state.levelDb = Number(btn.dataset.level);
        refreshSnapshotLevel();
        applyTargetEQ();
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-ab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.calibrationPending || !state.calibrationReady) return;
        state.compare = btn.dataset.ab;
        audio.applyCompareMode(state.compare);
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-guess-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.mode === 'teste' && state.answered) return;
        state.guessRegion = btn.dataset.guessRegion;
        state.validationError = '';
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-guess-dir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.mode === 'teste' && state.answered) return;
        state.guessDir = btn.dataset.guessDir;
        state.validationError = '';
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-guess-freq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.mode === 'teste' && state.answered) return;
        const f = Number(btn.dataset.guessFreq);
        state.guessFreq = state.guessFreq === f ? null : f;
        state.validationError = '';
        renderPercepcao(root);
      });
    });

    root.querySelector('#checkAnswerBtn')?.addEventListener('click', () => {
      if (!state.snapshot || state.answered || state.recordedRoundId === state.roundId
        || state.calibrationPending || !state.calibrationReady) return;
      const snapshot = state.snapshot;
      if (state.trainMode === 'polarity') {
        if (!state.guessDir) {
          state.validationError = 'Escolha Subida ou Descida antes de verificar.';
          renderPercepcao(root);
          return;
        }
        state.validationError = '';
        const ok = state.guessDir === snapshot.target.dir;
        state.answered = true;
        recordBandResult(snapshot.source, snapshot.target.freq, ok);
        state.compare = 'B';
        audio.applyCompareMode('B');
        renderPercepcao(root);
        return;
      }
      if (state.trainMode === 'region') {
        if (!state.guessRegion || !state.guessDir) {
          state.validationError = 'Escolha direção e região antes de verificar.';
          renderPercepcao(root);
          return;
        }
        state.validationError = '';
        const ok = state.guessRegion === snapshot.target.region && state.guessDir === snapshot.target.dir;
        state.answered = true;
        recordBandResult(snapshot.source, snapshot.target.freq, ok);
        state.compare = 'B';
        audio.applyCompareMode('B');
        renderPercepcao(root);
        return;
      }
      if (!state.guessRegion || !state.guessDir || !state.guessFreq) {
        state.validationError = 'Escolha direção, região e banda ISO antes de verificar.';
        renderPercepcao(root);
        return;
      }
      state.validationError = '';
      const ok =
        state.guessRegion === snapshot.target.region &&
        state.guessDir === snapshot.target.dir &&
        state.guessFreq === snapshot.target.freq;
      state.answered = true;
      recordBandResult(snapshot.source, snapshot.target.freq, ok);
      state.compare = 'B';
      audio.applyCompareMode('B');
      renderPercepcao(root);
    });

    root.querySelector('#newRoundBtn')?.addEventListener('click', () => {
      pickNewRound();
      renderPercepcao(root);
    });

    drawCurrentGraphs(root);
    if (window.rubaAudio && window.rubaAudio.ctx && window.rubaAudio.ctx.state === 'running') {
      scheduleGraphRefresh(root);
    }
    maybePrepareNextRound();
  }

  function renderEqualizacao(root) {
    root.innerHTML = `
      ${renderHud({ showModeToggle: false })}
      <div class="card">
        <h3>3. Equalização &amp; Alvos — Curva de Fletcher-Munson</h3>
        <p style="line-height:1.65">As curvas isofônicas mostram que o ouvido exige mais energia em graves e agudos em volumes baixos. <strong>Peaking</strong> atua em um pico pontual; <strong>Shelf</strong> levanta ou corta uma ponta inteira.</p>
      </div>
    `;
  }

  function renderPlaceholder(root, title, desc) {
    root.innerHTML = `
      ${renderHud({ showModeToggle: false })}
      <div class="card">
        <span style="font-size:.78rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#d8c9ff">Em breve</span>
        <h3 style="margin:6px 0 8px">${title}</h3>
        <p style="margin:0 0 14px;color:var(--text-muted);line-height:1.6">${desc}</p>
        <a class="btn btn-primary" href="#/percepcao">Voltar para 1. Carnaval de Frequências →</a>
      </div>
    `;
  }

  /* =========================================================================
     5. ROTEADOR E INICIALIZAÇÃO
     ========================================================================= */
  function syncLearnAudio() {
    const audio = window.rubaAudio;
    if (!audio) return;
    audio.resetAllFilters();
    audio.applyLabBand(state.labBand);
    audio.applyRegionEQ(state.labRegion, state.labRegionGain);
    if (state.previewGain !== 0) {
      audio.setTestEQ(state.previewFreq, state.previewGain, PEAK_Q);
      state.compare = 'B';
      audio.applyCompareMode('B');
    } else {
      state.compare = 'A';
    }
  }

  function calibrationStatusText() {
    if (state.calibrationPending) {
      return 'Calibrando análise completa (pico, true peak e loudness BS.1770-4)...';
    }
    if (state.calibrationError) return state.calibrationError;
    if (state.calibrationReady && state.calibrationFallback) {
      return 'Fallback K-weighted: sinal curto/silencioso; não é BS.1770-4 completo.';
    }
    return '';
  }

  function syncCalibrationUi() {
    const root = document.getElementById('app-root');
    if (!root) return;
    const locked = state.mode === 'teste'
      && (state.answered || state.calibrationPending || !state.calibrationReady);
    const audioLocked = state.calibrationPending || !state.calibrationReady;
    root.querySelectorAll('#playToggleBtn, [data-ab]').forEach((button) => {
      button.disabled = audioLocked;
    });
    root.querySelectorAll('[data-level], [data-guess-dir], [data-guess-region], [data-guess-freq], #checkAnswerBtn')
      .forEach((button) => {
        button.disabled = locked;
      });
    const status = root.querySelector('#calibrationStatus');
    if (status) {
      status.textContent = calibrationStatusText();
      status.style.color = state.calibrationError ? 'var(--accent-amber)' : 'var(--text-muted)';
    }
    if (state.calibrationReady) drawCurrentGraphs(root);
  }

  window.addEventListener('ruba-calibration', (event) => {
    const detail = event.detail || {};
    state.calibrationPending = !!detail.pending;
    state.calibrationReady = !!detail.ready;
    state.calibrationError = detail.error || '';
    state.calibrationFallback = !!detail.fallback;
    state.calibrationMethod = detail.method || null;
    syncCalibrationUi();
  });

  function router() {
    const rawHash = window.location.hash || '#/inicio';
    const [baseHash, queryString = ''] = rawHash.split('?');
    let hash = baseHash;
    if (baseHash === '#/percepcao' && new URLSearchParams(queryString).get('mode') === 'teste') {
      hash = '#/teste';
      window.history.replaceState(null, '', hash);
    }
    const root = document.getElementById('app-root');
    if (!root) return;
    // Qualquer mudança de rota invalida carregamentos pendentes. Rotas sem
    // player também não podem deixar uma fonte tocando em segundo plano.
    state.sourceRequestId += 1;
    state.loadingSource = false;
    if (window.rubaAudio) {
      window.rubaAudio.cancelPendingLoad();
      if (hash !== '#/percepcao' && hash !== '#/teste') {
        window.rubaAudio.stop();
      }
    }
    updateActiveNav(hash);
    if (hash === '#/percepcao') {
      state.mode = 'aprender';
      state.validationError = '';
      syncLearnAudio();
      renderPercepcao(root);
    } else if (hash === '#/teste') {
      state.mode = 'teste';
      state.validationError = '';
      if (window.rubaAudio) window.rubaAudio.resetAllFilters();
      state.compare = 'A';
      pickNewRound();
      renderPercepcao(root);
    } else if (hash === '#/equalizacao') renderEqualizacao(root);
    else if (hash === '#/teoria') {
      renderPlaceholder(
        root,
        '4. Teoria Musical',
        'Módulo planejado para campo harmônico, graus, ciclo das quintas e intervalos.'
      );
    } else if (hash === '#/escuta-ativa') {
      renderPlaceholder(
        root,
        '5. Escuta Ativa & Biblioteca',
        'Módulo planejado para análise de mixagem, escuta crítica e referências sonoras.'
      );
    } else if (hash === '#/biblioteca') {
      renderPlaceholder(
        root,
        'Biblioteca',
        'Acervo de referências e materiais de apoio em preparação.'
      );
    } else {
      renderHome(root);
    }
    scrollTopNow();
  }

  pickNewRound();
  window.addEventListener('hashchange', router);
  window.addEventListener('DOMContentLoaded', router);
  router();
})();
