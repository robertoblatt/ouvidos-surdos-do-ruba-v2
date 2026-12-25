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

  function formatFreqApprox(freq) {
    const value = Number(freq) || 0;
    return value >= 1000
      ? `${(value / 1000).toFixed(1).replace('.', ',')} kHz`
      : `${Math.round(value)} Hz`;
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
    transitionMode: (() => {
      const saved = localStorage.getItem('ruba_ab_transition');
      return ['direct', 'crossfade', 'fade'].includes(saved) ? saved : 'direct';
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
    labBands: [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
      .map((freq, index) => ({ id: index + 1, freq, gainDb: 0, q: 1.4, enabled: true })),
    labBypass: false,
    labAdvanced: false,
    labSelected: 3,
    labProfiles: [],
    labActiveProfileId: null,
    labProfileName: 'Meu perfil',
    labDirty: false,
    labWarning: '',
    labAbPending: false,
    labAbReady: false,
    labAbSignature: '',
    labAbToken: 0,
    labAbTimer: null,
    labMeterFrame: 0,
    labStatic: null,
    labSourceReady: false,
    labEntering: false,
    roundId: 0,
    snapshot: null,
    recordedRoundId: 0,
    sourceRequestId: 0,
    score: 0,
    rounds: 0
  };

  const LAB_PROFILE_KEY = 'ruba_lab_profiles_v1';
  const LAB_ACTIVE_KEY = 'ruba_lab_active_v1';
  const LAB_MAX_COMBINED_DB = 12;

  function defaultLabBands() {
    return [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
      .map((freq, index) => ({ id: index + 1, freq, gainDb: 0, q: 1.4, enabled: true }));
  }

  function normalizeLabBands(input) {
    const fallback = defaultLabBands();
    if (!Array.isArray(input) || input.length !== 10) return fallback;
    return fallback.map((base, index) => {
      const band = input[index] || {};
      return {
        id: index + 1,
        freq: Math.min(20000, Math.max(20, Number(band.freq) || base.freq)),
        gainDb: Math.min(12, Math.max(-12, Number(band.gainDb) || 0)),
        q: Math.min(10, Math.max(0.3, Number(band.q) || 1.4)),
        enabled: band.enabled !== false
      };
    });
  }

  function normalizeLabProfile(profile) {
    if (!profile || typeof profile !== 'object') return null;
    return {
      version: 1,
      id: String(profile.id || `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`),
      name: String(profile.name || 'Meu perfil').trim().slice(0, 60) || 'Meu perfil',
      bands: normalizeLabBands(profile.bands),
      bypass: Boolean(profile.bypass),
      advanced: Boolean(profile.advanced)
    };
  }

  function loadLabProfiles() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LAB_PROFILE_KEY) || '[]');
      state.labProfiles = [];
      if (!Array.isArray(parsed)) throw new Error('profiles');
      const ids = new Set();
      const names = new Set();
      let repaired = false;
      for (const raw of parsed) {
        if (!raw || !Array.isArray(raw.bands) || raw.bands.length !== 10) {
          repaired = true;
          continue;
        }
        const profile = normalizeLabProfile(raw);
        if (!profile) {
          repaired = true;
          continue;
        }
        let id = profile.id;
        let guard = 2;
        while (ids.has(id)) {
          id = `${profile.id}_${guard}`;
          guard += 1;
          repaired = true;
        }
        profile.id = id;
        const baseName = profile.name;
        let name = baseName;
        guard = 2;
        while (names.has(name.toLowerCase())) {
          name = `${baseName} (${guard})`;
          guard += 1;
          repaired = true;
        }
        profile.name = name;
        ids.add(profile.id);
        names.add(name.toLowerCase());
        state.labProfiles.push(profile);
      }
      if (repaired) state.labWarning = 'Alguns perfis locais inválidos ou duplicados foram corrigidos.';
    } catch {
      state.labProfiles = [];
      state.labWarning = 'Os perfis locais estavam corrompidos e foram ignorados.';
    }
    const savedActive = localStorage.getItem(LAB_ACTIVE_KEY);
    const active = state.labProfiles.find((profile) => profile.id === savedActive) || null;
    if (active) {
      state.labActiveProfileId = active.id;
      state.labBands = active.bands.map((band) => ({ ...band }));
      state.labBypass = active.bypass;
      state.labAdvanced = active.advanced;
      state.labProfileName = active.name;
    }
  }

  function saveLabProfiles() {
    try {
      localStorage.setItem(LAB_PROFILE_KEY, JSON.stringify(state.labProfiles));
      localStorage.setItem(LAB_ACTIVE_KEY, state.labActiveProfileId || '');
    } catch {
      state.labWarning = 'Não foi possível gravar os perfis no armazenamento local.';
    }
  }

  function activeLabProfile() {
    return state.labProfiles.find((profile) => profile.id === state.labActiveProfileId) || null;
  }

  function uniqueLabProfileName(base) {
    const root = String(base || 'Meu perfil').trim().slice(0, 50) || 'Meu perfil';
    const names = new Set(state.labProfiles.map((profile) => profile.name.toLowerCase()));
    if (!names.has(root.toLowerCase())) return root;
    let index = 2;
    while (names.has(`${root} (${index})`.toLowerCase())) index += 1;
    return `${root} (${index})`;
  }

  function labMaxBandGain() {
    return state.labAdvanced ? 12 : 6;
  }

  function validateLabCandidate(candidate) {
    if (!Array.isArray(candidate) || candidate.length !== 10) {
      return { ok: false, warning: 'Configuração de equalização inválida.' };
    }
    const maxBandGain = labMaxBandGain();
    for (const band of candidate) {
      if (!Number.isFinite(band.freq) || band.freq < 20 || band.freq > 20000) {
        return { ok: false, warning: 'Frequência central fora da faixa permitida (20 Hz–20 kHz).' };
      }
      if (!Number.isFinite(band.q) || band.q < 0.3 || band.q > 10) {
        return { ok: false, warning: 'Fator Q fora da faixa permitida (0,3–10).' };
      }
      if (Math.abs(band.gainDb) > maxBandGain + 1e-9) {
        return { ok: false, warning: `Ganho máximo de ±${maxBandGain} dB. Ative a faixa avançada para usar ±12 dB.` };
      }
    }
    const audio = window.rubaAudio;
    if (!audio) return { ok: true };
    const peak = audio.getLabEqMaxBoost(candidate, state.labBypass);
    if (peak.maxDb > LAB_MAX_COMBINED_DB + 1e-4) {
      return {
        ok: false,
        warning: `Teto combinado de +${LAB_MAX_COMBINED_DB} dB atingido em aproximadamente ${formatFreqApprox(peak.atHz)}. Reduza o reforço de outra banda ou ajuste esta frequência.`
      };
    }
    return { ok: true };
  }

  function applyLabStateToAudio() {
    const audio = window.rubaAudio;
    if (!audio) return;
    audio.applyLabEq(state.labBands, state.labBypass, true);
  }

  function getLabTrialConfig() {
    return {
      labBand: 'full',
      regionEq: { region: 'none', gainDb: 0 },
      eqFreq: 1000,
      eqGainDb: 0,
      eqQ: PEAK_Q,
      labEq: state.labBands.map((band) => ({ ...band })),
      labEqBypass: state.labBypass
    };
  }

  function syncLabAbUi() {
    const root = document.getElementById('app-root');
    if (!root) return;
    const locked = state.labAbPending || !state.labAbReady;
    root.querySelectorAll('[data-lab-ab]').forEach((button) => {
      button.disabled = button.dataset.labAb === 'B' ? locked : false;
      button.classList.toggle('is-active', button.dataset.labAb === state.compare);
    });
    const status = root.querySelector('#labAbStatus');
    if (status) {
      status.textContent = state.labAbPending
        ? 'Calibrando comparação A/B (loudness e headroom)...'
        : state.labAbReady
          ? 'Comparação A/B pronta.'
          : 'A comparação A/B será liberada após a calibração.';
    }
  }

  function prepareLabAb() {
    if (state.mode !== 'laboratorio') return;
    const audio = window.rubaAudio;
    if (!audio) return;
    const config = getLabTrialConfig();
    const signature = audio.getCalibrationSignature(config);
    const token = state.labAbToken;
    state.labAbSignature = signature;
    state.labAbPending = true;
    state.labAbReady = false;
    syncLabAbUi();
    audio.prefetchTrial(config).then((calibration) => {
      if (token !== state.labAbToken || state.mode !== 'laboratorio' || !calibration) return;
      audio.setLabAbTrim(calibration.abTrimGainForB);
      state.labAbReady = true;
      state.labAbPending = false;
      syncLabAbUi();
    }).catch(() => {
      if (token === state.labAbToken) {
        state.labAbPending = false;
        state.labAbReady = false;
        syncLabAbUi();
      }
    });
  }

  function queueLabAb() {
    if (state.mode !== 'laboratorio' || !window.rubaAudio) return;
    clearTimeout(state.labAbTimer);
    state.labAbToken += 1;
    state.labAbPending = true;
    state.labAbReady = false;
    state.labAbSignature = '';
    window.rubaAudio.setLabAbTrim(1);
    state.labAbTimer = setTimeout(() => {
      state.labAbTimer = null;
      prepareLabAb();
    }, 350);
    syncLabAbUi();
  }

  function commitLabBands(candidate, options = {}) {
    const validation = validateLabCandidate(candidate);
    if (!validation.ok) {
      state.labWarning = validation.warning;
      return false;
    }
    state.labBands = candidate.map((band) => ({ ...band }));
    state.labWarning = '';
    state.labDirty = true;
    applyLabStateToAudio();
    if (options.invalidate !== false) queueLabAb();
    return true;
  }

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

  function renderSourceRow(options = {}) {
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
      ${options.lab ? '' : `<p id="calibrationStatus" style="font-size:.9rem;color:${state.calibrationError ? 'var(--accent-amber)' : 'var(--text-muted)'};margin:8px 0 0" role="status">${
        state.calibrationPending
          ? 'Calibrando análise completa (pico, true peak e loudness BS.1770-4)...'
          : state.calibrationError
            ? escapeHtml(state.calibrationError)
            : state.calibrationReady && state.calibrationFallback
              ? 'Fallback K-weighted: sinal curto/silencioso; não é BS.1770-4 completo.'
              : ''
      }</p>`}
      ${state.audioError ? `<p style="font-size:.95rem;color:var(--accent-amber);margin:8px 0 0">${escapeHtml(state.audioError)}</p>` : ''}
      ${state.fileName && state.source === 'file' ? `<p style="font-size:.95rem;color:var(--cyan);margin:8px 0 0">Arquivo local: ${escapeHtml(state.fileName)}</p>` : ''}
    `;
  }

  function renderTransitionControl() {
    const options = [
      ['direct', 'Direta'],
      ['crossfade', 'Crossfade'],
      ['fade', 'Fade-out/in']
    ];
    return `
      <div class="lab-bands" style="margin-top:10px;align-items:center;gap:8px">
        <span style="font-size:.78rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--text-muted)">Transição A/B</span>
        ${options.map(([value, label]) => `
          <button type="button" class="pill-btn ${state.transitionMode === value ? 'is-active' : ''}" data-transition-mode="${value}">${label}</button>
        `).join('')}
      </div>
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
        title: '3. Laboratório Sonoro EQ. Paramétrico',
        badge: 'Ativo',
        badgeBg: 'rgba(94,194,183,0.18)',
        badgeColor: '#6ee7b7',
        desc: 'Equalizador de dez bandas com Fc, ganho e Q livres, teto combinado de +12 dB, perfis locais, A/B em background e painel de análise.'
      },
      {
        title: '4. Equalização & Alvos',
        badge: 'Cap. 4',
        badgeBg: 'rgba(245,158,11,0.16)',
        badgeColor: '#fbbf24',
        desc: 'Curvas isofônicas (Fletcher-Munson), equalização corretiva, shelves e alvos de frequência.'
      },
      {
        title: '5. Teoria Musical',
        badge: 'Em breve',
        badgeBg: 'rgba(157,123,255,0.18)',
        badgeColor: '#d8c9ff',
        desc: 'Campo harmônico, graus, ciclo das quintas e percepção de intervalos musicais.'
      }
    ];

    const badgeTone = (item) => item.badge === 'Ativo'
      ? 'teal'
      : item.badge.startsWith('Cap.')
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
    audio.setTransitionMode(state.transitionMode);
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
              ${renderTransitionControl()}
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
        ${renderTransitionControl()}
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
        audio.transitionTo('B');
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-preview-gain]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.previewGain = Number(btn.dataset.previewGain);
        if (state.previewGain === 0) {
          state.compare = 'A';
          audio.transitionTo('A');
        } else {
          audio.setTestEQ(state.previewFreq, state.previewGain, PEAK_Q);
          state.compare = 'B';
          audio.transitionTo('B');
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
        audio.transitionTo(state.compare);
        renderPercepcao(root);
      });
    });

    root.querySelectorAll('[data-transition-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.transitionMode;
        if (!['direct', 'crossfade', 'fade'].includes(mode)) return;
        state.transitionMode = mode;
        localStorage.setItem('ruba_ab_transition', mode);
        audio.setTransitionMode(mode);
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
        audio.transitionTo('B');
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
        audio.transitionTo('B');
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
      audio.transitionTo('B');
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

  const LAB_GRAPH = { left: 44, right: 12, top: 16, bottom: 28, minF: 20, maxF: 20000, minDb: -12, maxDb: 12 };

  function labFreqToX(freq, width) {
    const t = Math.log(Math.max(20, Math.min(20000, freq)) / 20) / Math.log(1000);
    return LAB_GRAPH.left + t * (width - LAB_GRAPH.left - LAB_GRAPH.right);
  }

  function labXToFreq(x, width) {
    const t = Math.max(0, Math.min(1, (x - LAB_GRAPH.left) / (width - LAB_GRAPH.left - LAB_GRAPH.right)));
    return 20 * Math.pow(1000, t);
  }

  function labDbToY(db, height) {
    const t = (Math.max(LAB_GRAPH.minDb, Math.min(LAB_GRAPH.maxDb, db)) - LAB_GRAPH.minDb)
      / (LAB_GRAPH.maxDb - LAB_GRAPH.minDb);
    return height - LAB_GRAPH.bottom - t * (height - LAB_GRAPH.top - LAB_GRAPH.bottom);
  }

  function labYToDb(y, height) {
    const t = 1 - (y - LAB_GRAPH.top) / (height - LAB_GRAPH.top - LAB_GRAPH.bottom);
    return LAB_GRAPH.minDb + Math.max(0, Math.min(1, t)) * (LAB_GRAPH.maxDb - LAB_GRAPH.minDb);
  }

  function drawLabEqGraph(canvas, bands, selected, bypass) {
    if (!canvas) return;
    const audio = window.rubaAudio;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, rect.width || 640);
    const height = Math.max(220, rect.height || 260);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const grad = ctx.createLinearGradient(0, LAB_GRAPH.top, 0, height - LAB_GRAPH.bottom);
    grad.addColorStop(0, 'rgba(176,148,255,0.10)');
    grad.addColorStop(0.5, 'rgba(94,194,183,0.05)');
    grad.addColorStop(1, 'rgba(18,16,38,0.10)');
    ctx.fillStyle = grad;
    ctx.fillRect(LAB_GRAPH.left, LAB_GRAPH.top, width - LAB_GRAPH.left - LAB_GRAPH.right, height - LAB_GRAPH.top - LAB_GRAPH.bottom);

    ctx.strokeStyle = 'rgba(176,148,255,0.16)';
    ctx.lineWidth = 1;
    for (const f of [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]) {
      const x = labFreqToX(f, width);
      ctx.beginPath();
      ctx.moveTo(x, LAB_GRAPH.top);
      ctx.lineTo(x, height - LAB_GRAPH.bottom);
      ctx.stroke();
      ctx.fillStyle = 'rgba(226,218,247,0.61)';
      ctx.font = '10px ui-monospace,monospace';
      ctx.textAlign = 'center';
      ctx.fillText(formatFreq(f).replace(' Hz', '').replace(' kHz', 'k'), x, height - 8);
    }
    for (const db of [-12, -6, 0, 6, 12]) {
      const y = labDbToY(db, height);
      ctx.strokeStyle = db === 0 ? 'rgba(94,194,183,0.45)' : 'rgba(176,148,255,0.12)';
      ctx.beginPath();
      ctx.moveTo(LAB_GRAPH.left, y);
      ctx.lineTo(width - LAB_GRAPH.right, y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(226,218,247,0.6)';
      ctx.font = '10px ui-monospace,monospace';
      ctx.textAlign = 'right';
      ctx.fillText(db === 0 ? '0' : `${db > 0 ? '+' : ''}${db}`, LAB_GRAPH.left - 6, y + 3);
    }

    const freqs = [];
    for (let i = 0; i < 320; i++) freqs.push(20 * Math.pow(1000, i / 319));
    const response = audio
      ? (audio.labEqActive ? audio.getLabEqResponse(freqs) : audio.previewLabEqResponse(bands, bypass, freqs))
      : freqs.map(() => 0);
    ctx.beginPath();
    for (let i = 0; i < freqs.length; i++) {
      const x = labFreqToX(freqs[i], width);
      const y = labDbToY(response ? response[i] : 0, height);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = bypass ? 'rgba(226,218,247,0.35)' : '#5ec2b7';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = 'rgba(94,194,183,0.5)';
    ctx.shadowBlur = bypass ? 0 : 8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    bands.forEach((band, index) => {
      const x = labFreqToX(band.freq, width);
      const y = labDbToY(bypass || !band.enabled ? 0 : band.gainDb, height);
      const active = index === selected;
      ctx.beginPath();
      ctx.arc(x, y, active ? 6.5 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = band.enabled && !bypass ? '#b094ff' : 'rgba(226,218,247,0.35)';
      ctx.fill();
      ctx.lineWidth = active ? 2 : 1;
      ctx.strokeStyle = active ? '#f6e7ad' : 'rgba(18,16,38,0.9)';
      ctx.stroke();
      ctx.fillStyle = active ? '#f6e7ad' : 'rgba(226,218,247,0.7)';
      ctx.font = active ? 'bold 10px ui-monospace,monospace' : '9px ui-monospace,monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`B${index + 1}`, x, y - 10);
    });
  }

  function drawLabSpectrum(canvas, metrics) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(260, rect.width || 480);
    const height = Math.max(120, rect.height || 150);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(18,16,38,0.25)';
    ctx.fillRect(0, 0, width, height);
    if (!metrics || !metrics.spectrum) {
      ctx.fillStyle = 'rgba(226,218,247,0.55)';
      ctx.font = '12px ui-sans-serif,system-ui';
      ctx.fillText('Aguardando sinal...', 12, 22);
      return;
    }
    const nyquist = metrics.sampleRate / 2;
    const spectrum = metrics.spectrum;
    ctx.beginPath();
    for (let i = 0; i < spectrum.length; i++) {
      const freq = (i / (spectrum.length - 1)) * nyquist;
      if (freq < 20 || freq > 20000) continue;
      const x = labFreqToX(freq, width);
      const db = Math.max(-90, Math.min(0, Number(spectrum[i]) || -90));
      const y = (height - 14) - ((db + 90) / 90) * (height - 24);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#5ec2b7';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.lineTo(labFreqToX(20000, width), height - 14);
    ctx.lineTo(labFreqToX(20, width), height - 14);
    ctx.closePath();
    ctx.fillStyle = 'rgba(94,194,183,0.12)';
    ctx.fill();
    ctx.fillStyle = 'rgba(226,218,247,0.55)';
    ctx.font = '10px ui-monospace,monospace';
    ctx.fillText('20 Hz', 8, height - 3);
    ctx.fillText('20 kHz', width - 50, height - 3);
  }

  function updateLabMeters(metrics, sourceAnalysis) {
    const set = (id, text, cls) => {
      const node = document.getElementById(id);
      if (!node) return;
      node.textContent = text;
      node.classList.remove('is-warn', 'is-ok');
      if (cls) node.classList.add(cls);
    };
    if (!metrics) return;
    const silent = metrics.samplePeak < 1e-7;
    set('labMeterSample', silent ? '—' : `${metrics.samplePeakDb.toFixed(2)} dBFS`, metrics.clipping ? 'is-warn' : 'is-ok');
    set('labMeterTrue', silent ? '—' : `${metrics.truePeakDb.toFixed(2)} dBTP (est.)`, metrics.truePeak > 10 ** (-1 / 20) ? 'is-warn' : 'is-ok');
    set('labMeterRms', silent ? '—' : `${metrics.rmsDb.toFixed(2)} dBFS`);
    set('labMeterHeadroom', silent || metrics.headroomDb === null ? '—' : `${metrics.headroomDb.toFixed(2)} dB`);
    set('labMeterClip', metrics.clipping ? 'SIM' : 'não', metrics.clipping ? 'is-warn' : 'is-ok');
    set('labMeterCorr', metrics.stereo
      ? (metrics.correlation === null ? '—' : metrics.correlation.toFixed(2))
      : 'não aplicável');
    if (sourceAnalysis) {
      set('labMeterPre', `${sourceAnalysis.frames} frames · sample ${(20 * Math.log10(Math.max(sourceAnalysis.samplePeak, 1e-12))).toFixed(2)} dBFS · true ${(20 * Math.log10(Math.max(sourceAnalysis.truePeak, 1e-12))).toFixed(2)} dBTP · ${sourceAnalysis.loudness.method}`);
    }
  }

  function startLabMeters() {
    if (state.labMeterFrame) cancelAnimationFrame(state.labMeterFrame);
    let last = 0;
    const loop = (now) => {
      if (state.mode !== 'laboratorio') {
        state.labMeterFrame = 0;
        return;
      }
      if (now - last >= 80) {
        last = now;
        const audio = window.rubaAudio;
        if (audio) {
          const metrics = audio.getLiveMetrics();
          updateLabMeters(metrics, audio.sourceAnalysis);
          drawLabSpectrum(document.getElementById('labSpectrumCanvas'), metrics);
        }
      }
      state.labMeterFrame = requestAnimationFrame(loop);
    };
    state.labMeterFrame = requestAnimationFrame(loop);
  }

  function labProfileExportData() {
    return {
      format: 'ruba-lab-eq',
      version: 1,
      name: state.labProfileName || 'Meu perfil',
      bypass: state.labBypass,
      advanced: state.labAdvanced,
      bands: state.labBands.map((band) => ({
        id: band.id,
        freq: band.freq,
        gainDb: band.gainDb,
        q: band.q,
        enabled: band.enabled,
        type: 'peaking'
      }))
    };
  }

  function downloadTextFile(name, text, type = 'text/plain') {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function labTextExport(data) {
    return [
      `Perfil: ${data.name}`,
      'Banda | Fc (Hz) | Gain (dB) | Q | Bypass',
      ...data.bands.map((band, index) => `${index + 1} | ${band.freq} | ${band.gainDb} | ${band.q} | ${band.enabled ? 'OFF' : 'ON'}`)
    ].join('\n');
  }

  function labApoExport(data) {
    const audio = window.rubaAudio;
    const max = audio ? audio.getLabEqMaxBoost(data.bands, data.bypass) : { maxDb: 0 };
    const preamp = Math.max(0, max.maxDb);
    const lines = [`Preamp: -${preamp.toFixed(1)} dB`];
    data.bands.forEach((band, index) => {
      const on = !data.bypass && band.enabled;
      lines.push(`Filter ${index + 1}: ${on ? 'ON' : 'OFF'} PK Fc ${band.freq} Hz Gain ${Number(band.gainDb).toFixed(1)} dB Q ${Number(band.q).toFixed(3)}`);
    });
    return lines.join('\n');
  }

  async function ensureLabAudio() {
    const audio = window.rubaAudio;
    if (!audio || state.labEntering) return;
    state.labEntering = true;
    audio.cancelCalibrationPending();
    audio.applyLabBand('full');
    audio.applyRegionEQ('none', 0);
    audio.setTestEQ(1000, 0, PEAK_Q);
    audio.applyLabEq(state.labBands, state.labBypass, true);
    const result = await audio.enterLabMode();
    state.labEntering = false;
    if (state.mode !== 'laboratorio') return;
    if (!result) {
      state.labSourceReady = false;
      return;
    }
    state.labStatic = result;
    state.labSourceReady = Boolean(result);
    state.compare = 'A';
    audio.applyCompareMode('A');
    queueLabAb();
    const root = document.getElementById('app-root');
    if (root && state.mode === 'laboratorio') renderLaboratorio(root);
  }

  function labSelectedBand() {
    return state.labBands[state.labSelected] || state.labBands[0];
  }

  function labBandFrequencySliderValue(freq) {
    return Math.round((Math.log(Math.max(20, Math.min(20000, freq)) / 20) / Math.log(1000)) * 1000);
  }

  function labBandFrequencyFromSlider(value) {
    return 20 * Math.pow(1000, Math.max(0, Math.min(1000, Number(value) || 0)) / 1000);
  }

  function updateLabEditorDom(root, band) {
    if (!root || !band) return;
    const maxGain = labMaxBandGain();
    const set = (id, value) => {
      const node = root.querySelector(`#${id}`);
      if (node && node !== document.activeElement) node.value = value;
    };
    set('labFreqRange', labBandFrequencySliderValue(band.freq));
    set('labFreqNumber', Math.round(band.freq * 10) / 10);
    set('labGainRange', band.gainDb);
    set('labGainNumber', band.gainDb);
    set('labQRange', band.q);
    set('labQNumber', band.q);
    const enabled = root.querySelector('#labBandEnabled');
    if (enabled) enabled.checked = band.enabled;
    const freqOut = root.querySelector('#labFreqOut');
    if (freqOut) freqOut.textContent = formatFreq(band.freq);
    const gainOut = root.querySelector('#labGainOut');
    if (gainOut) gainOut.textContent = formatGainDb(band.gainDb);
    const qOut = root.querySelector('#labQOut');
    if (qOut) qOut.textContent = `Q ${Number(band.q).toFixed(2)}`;
    const warning = root.querySelector('#labWarning');
    if (warning) {
      warning.textContent = state.labWarning || '';
      warning.style.display = state.labWarning ? '' : 'none';
    }
    const status = root.querySelector('#labProfileStatus');
    if (status) status.textContent = state.labDirty ? 'Alterações não salvas' : (activeLabProfile() ? 'Perfil salvo' : 'Sem perfil salvo');
    const silence = root.querySelector('#labBandBypassLabel');
    if (silence) silence.textContent = band.enabled ? 'Banda ativa' : 'Banda em bypass';
  }

  function renderLaboratorio(root) {
    ensureHeroResponsiveStyle();
    const audio = window.rubaAudio;
    if (!audio) return;
    if (!state.labSourceReady) state.compare = 'A';
    audio.setTransitionMode(state.transitionMode);
    const selected = labSelectedBand();
    const active = activeLabProfile();
    const maxGain = labMaxBandGain();
    const abLocked = state.labAbPending || !state.labAbReady;
    const profileOptions = [...state.labProfiles]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((profile) => `<option value="${escapeHtml(profile.id)}" ${profile.id === state.labActiveProfileId ? 'selected' : ''}>${escapeHtml(profile.name)}</option>`)
      .join('');
    const bandChips = state.labBands.map((band, index) => `
      <button type="button" class="lab-band-chip ${index === state.labSelected ? 'is-selected' : ''} ${band.enabled ? '' : 'is-bypassed'}" data-lab-band="${index}" aria-label="Banda ${index + 1}: ${formatFreq(band.freq)}">
        <span>B${index + 1}</span>
        <small>${formatFreq(band.freq)}</small>
        <em>${band.enabled ? formatGainDb(band.gainDb) : 'off'}</em>
      </button>
    `).join('');

    root.innerHTML = `
      <header style="margin-bottom:8px">
        <p class="nav-group-label" style="color:var(--cyan)">Ouvidos Surdos do Ruba · 3</p>
        <h1 style="margin:4px 0 6px;font-size:1.85rem">Laboratório Sonoro</h1>
        <p style="margin:0;color:var(--text-muted)">Equalizador paramétrico de dez bandas · perfis de escuta · análise do processamento</p>
      </header>

      <div class="card card-hero ruba-section-spaced lab-shell">
        <div class="lab-shell-head">
          <div>
            <span class="nav-group-label" style="color:var(--cyan)">3. Laboratório Sonoro EQ. Paramétrico</span>
            <h3 style="margin:4px 0 6px">Ouça, experimente, compare e guarde seu perfil</h3>
            <p style="margin:0;color:var(--text-muted);font-size:.96rem">O equalizador paramétrico abaixo é exclusivo deste laboratório e não altera as demais práticas do app.</p>
          </div>
          <svg class="lab-carnival-mark" viewBox="0 0 220 54" aria-hidden="true">
            <g fill="none" stroke-linecap="round" opacity=".82">
              <path d="M4 28 C 22 10 38 46 56 28 S 90 10 108 28 S 142 46 160 28 S 194 10 216 28" stroke="#5ec2b7" stroke-width="1.8"/>
              <path d="M4 31 C 25 48 41 12 62 31 S 96 48 117 31 S 151 12 172 31 S 198 45 216 31" stroke="#9d7bff" stroke-width="1.3"/>
              <path d="M8 25 C 30 16 48 37 70 25 S 104 16 126 25 S 160 37 182 25 S 206 18 214 25" stroke="#f59e0b" stroke-width="1" opacity=".65"/>
            </g>
            <g fill="#5ec2b7" opacity=".42">
              <rect x="20" y="44" width="2.5" height="6" rx="1"/>
              <rect x="34" y="40" width="2.5" height="10" rx="1"/>
              <rect x="48" y="46" width="2.5" height="4" rx="1"/>
              <rect x="62" y="41" width="2.5" height="9" rx="1"/>
              <rect x="76" y="45" width="2.5" height="5" rx="1"/>
              <rect x="90" y="39" width="2.5" height="11" rx="1"/>
              <rect x="104" y="44" width="2.5" height="6" rx="1"/>
              <rect x="118" y="42" width="2.5" height="8" rx="1"/>
              <rect x="132" y="47" width="2.5" height="3" rx="1"/>
              <rect x="146" y="40" width="2.5" height="10" rx="1"/>
              <rect x="160" y="45" width="2.5" height="5" rx="1"/>
              <rect x="174" y="38" width="2.5" height="12" rx="1"/>
              <rect x="188" y="43" width="2.5" height="7" rx="1"/>
              <rect x="202" y="41" width="2.5" height="9" rx="1"/>
            </g>
          </svg>
        </div>
        ${renderSourceRow({ lab: true })}
        <div class="compare-controls" style="margin-top:12px;margin-bottom:4px">
          <button type="button" class="btn btn-primary" id="labPlayToggleBtn" ${state.labSourceReady ? '' : 'disabled'}>${audio.isPlaying ? '⏸ Pausar' : '▶ Tocar'}</button>
          <div class="vol-wrap">
            <span>🔊 Volume</span>
            <input type="range" id="labVolSlider" min="0" max="100" value="${state.volume}" aria-label="Volume" />
            <span id="labVolLabel">${state.volume}%</span>
          </div>
        </div>
        <div class="lab-compare-row">
          <button type="button" class="ab-card ${state.compare === 'A' ? 'is-active' : ''}" data-lab-ab="A">
            <strong>A · Original</strong>
            <small>Áudio sem sua equalização.</small>
          </button>
          <button type="button" class="ab-card ${state.compare === 'B' ? 'is-active' : ''}" data-lab-ab="B" ${abLocked ? 'disabled' : ''}>
            <strong>B · Experimente sua equalização</strong>
            <small>Equalize a faixa ao seu gosto e compare suas escolhas com o áudio original.</small>
          </button>
          ${renderTransitionControl()}
        </div>
        <p id="labAbStatus" class="lab-ab-status" role="status">${state.labAbPending ? 'Calibrando comparação A/B (loudness e headroom)...' : state.labAbReady ? 'Comparação A/B pronta.' : 'A comparação A/B será liberada após a calibração.'}</p>
      </div>

      <div class="card ruba-section-spaced lab-eq-card">
        <div class="lab-eq-head">
          <div>
            <span class="nav-group-label" style="color:var(--cyan)">Equalizador paramétrico</span>
            <h3 style="margin:4px 0 4px">Dez bandas · Fc, ganho e Q livres</h3>
            <p style="margin:0;color:var(--text-muted);font-size:.94rem">A curva é a resposta real dos filtros que estão processando o áudio. A faixa combinada de reforço não pode passar de +12 dB.</p>
          </div>
          <div class="lab-eq-toolbar">
            <label class="lab-check"><input type="checkbox" id="labAdvanced" ${state.labAdvanced ? 'checked' : ''}> Faixa avançada (+12 dB)</label>
            <label class="lab-check"><input type="checkbox" id="labBypass" ${state.labBypass ? 'checked' : ''}> Bypass geral</label>
            <button type="button" class="btn btn-ghost" id="labResetAll">Resetar tudo</button>
          </div>
        </div>
        <p id="labWarning" class="lab-warning" role="alert" style="${state.labWarning ? '' : 'display:none'}">${escapeHtml(state.labWarning)}</p>
        <div class="lab-graph-wrap">
          <canvas id="labEqCanvas" class="eq-canvas lab-eq-canvas" aria-label="Curva de resposta do equalizador de dez bandas"></canvas>
        </div>
        <div class="lab-band-list" role="group" aria-label="Bandas do equalizador">${bandChips}</div>

        <div class="lab-eq-editor">
          <div class="lab-eq-selected">
            <span class="lab-eq-selected-index">B${state.labSelected + 1}</span>
            <div>
              <strong>Banda selecionada</strong>
              <p style="margin:2px 0 0;color:var(--text-muted);font-size:.9rem">Arraste no gráfico para mover Fc e ganho. O Q fica no controle separado.</p>
            </div>
            <label class="lab-check"><input type="checkbox" id="labBandEnabled" ${selected.enabled ? 'checked' : ''}> <span id="labBandBypassLabel">${selected.enabled ? 'Banda ativa' : 'Banda em bypass'}</span></label>
          </div>
          <div class="lab-eq-fields">
            <label class="lab-field">
              <span>Frequência central <output id="labFreqOut">${formatFreq(selected.freq)}</output></span>
              <div class="lab-field-controls">
                <input type="range" id="labFreqRange" min="0" max="1000" step="1" value="${labBandFrequencySliderValue(selected.freq)}" aria-label="Frequência central" />
                <input type="number" id="labFreqNumber" min="20" max="20000" step="0.1" value="${Math.round(selected.freq * 10) / 10}" aria-label="Frequência central em Hz" /> <small>Hz</small>
              </div>
            </label>
            <label class="lab-field">
              <span>Ganho <output id="labGainOut">${formatGainDb(selected.gainDb)}</output></span>
              <div class="lab-field-controls">
                <input type="range" id="labGainRange" min="${-maxGain}" max="${maxGain}" step="0.1" value="${selected.gainDb}" aria-label="Ganho da banda" />
                <input type="number" id="labGainNumber" min="${-maxGain}" max="${maxGain}" step="0.1" value="${selected.gainDb}" aria-label="Ganho em dB" /> <small>dB</small>
              </div>
            </label>
            <label class="lab-field">
              <span>Fator Q <output id="labQOut">Q ${Number(selected.q).toFixed(2)}</output></span>
              <div class="lab-field-controls">
                <input type="range" id="labQRange" min="0.3" max="10" step="0.01" value="${selected.q}" aria-label="Fator Q" />
                <input type="number" id="labQNumber" min="0.3" max="10" step="0.01" value="${selected.q}" aria-label="Fator Q numérico" />
              </div>
            </label>
          </div>
          <div class="lab-eq-actions">
            <button type="button" class="btn btn-ghost" id="labResetBand">Resetar banda</button>
            <span class="lab-hint">Faixa: 20 Hz–20 kHz · Q 0,3–10 · ganho ${state.labAdvanced ? '±12' : '±6'} dB · teto combinado +12 dB</span>
          </div>
        </div>
      </div>

      <div class="card ruba-section-spaced lab-q-card">
        <span class="nav-group-label" style="color:var(--cyan)">Didática do Q</span>
        <h3 style="margin:4px 0 6px">Holofote x funil: largura da intervenção</h3>
        <p style="margin:0 0 12px;color:var(--text-muted);line-height:1.6">Ganho diz <strong>quanto</strong> uma região sobe ou desce. Q diz <strong>quão larga</strong> é essa região. Q baixo abre o holofote; Q alto fecha o feixe.</p>
        <div class="lab-q-grid">
          <div class="lab-q-analogy">
            <svg viewBox="0 0 180 72" aria-hidden="true"><path d="M8 36h28M36 36L150 10v52L36 36" fill="rgba(94,194,183,.12)" stroke="#5ec2b7" stroke-width="2"/><path d="M36 36L150 26v20L36 36" fill="rgba(246,231,173,.16)" stroke="#f6e7ad" stroke-width="1.5"/></svg>
            <strong>Holofote</strong>
            <p>Q alto: feixe estreito, concentrado. Q baixo: feixe aberto, região maior.</p>
          </div>
          <div class="lab-q-analogy">
            <svg viewBox="0 0 180 72" aria-hidden="true"><path d="M12 8h52L34 64H12z" fill="rgba(176,148,255,.15)" stroke="#b094ff" stroke-width="2"/><path d="M74 8h52L96 64H74z" fill="rgba(246,231,173,.11)" stroke="#f6e7ad" stroke-width="1.5"/></svg>
            <strong>Funil</strong>
            <p>Q alto: abertura estreita, efeito concentrado. Q baixo: abertura larga, efeito abrangente.</p>
          </div>
        </div>
        <div class="lab-q-demo">
          <p style="margin:0 0 8px;font-size:.94rem;color:var(--text-muted)">Demonstração: deixe <strong>Fc em 1 kHz</strong> e <strong>ganho em +6 dB</strong>, varie só o Q e compare a largura da curva e o som.</p>
          <button type="button" class="btn btn-secondary" id="labQDemoBtn">Preparar B6 em 1 kHz / +6 dB</button>
        </div>
      </div>

      <div class="card ruba-section-spaced lab-profiles-card">
        <span class="nav-group-label" style="color:var(--cyan)">Perfis locais</span>
        <h3 style="margin:4px 0 8px">Salve, recupere e edite seus perfis</h3>
        <div class="lab-profile-row">
          <label class="lab-profile-select"><span>Perfil ativo</span>
            <select id="labProfileSelect">
              <option value="">Nenhum perfil salvo</option>
              ${profileOptions}
            </select>
          </label>
          <label class="lab-profile-name"><span>Nome do perfil</span>
            <input type="text" id="labProfileName" maxlength="60" value="${escapeHtml(state.labProfileName)}" placeholder="Ex.: Meu fone" />
          </label>
          <span id="labProfileStatus" class="lab-hint">${state.labDirty ? 'Alterações não salvas' : (active ? 'Perfil salvo' : 'Sem perfil salvo')}</span>
        </div>
        <div class="lab-profile-actions">
          <button type="button" class="btn btn-primary" data-lab-profile-action="save">Salvar</button>
          <button type="button" class="btn btn-secondary" data-lab-profile-action="create">Criar perfil</button>
          <button type="button" class="btn btn-secondary" data-lab-profile-action="duplicate">Duplicar</button>
          <button type="button" class="btn btn-ghost" data-lab-profile-action="delete">Excluir</button>
        </div>
        <p class="lab-hint" style="margin:10px 0 0">Os perfis ficam somente neste navegador. Não há conta, servidor ou sincronização externa.</p>
      </div>

      <div class="card ruba-section-spaced lab-export-card">
        <span class="nav-group-label" style="color:var(--cyan)">Exportação</span>
        <h3 style="margin:4px 0 8px">Levar seus parâmetros para outras ferramentas</h3>
        <div class="lab-profile-actions">
          <button type="button" class="btn btn-secondary" data-lab-export="json">Exportar JSON</button>
          <button type="button" class="btn btn-secondary" data-lab-export="text">Exportar texto</button>
          <button type="button" class="btn btn-secondary" data-lab-export="apo">Exportar Equalizer APO/Peace</button>
          <label class="btn btn-ghost" style="cursor:pointer">Importar JSON<input type="file" id="labImportInput" accept=".json,application/json" hidden /></label>
        </div>
        <pre id="labExportPreview" class="lab-export-preview" aria-live="polite"></pre>
        <p class="lab-hint" style="margin:10px 0 0">Poweramp Equalizer e Wavelet: a importação automática de 10 bandas paramétricas com Fc/Q livres não foi comprovada nesta rodada. Use o texto exportado como guia manual. Equalizer APO/Peace: sintaxe validada; a importação real no aplicativo Windows depende do ambiente de destino.</p>
        <p class="lab-hint" style="margin:6px 0 0">Bibliotecas de referência de fones não foram incluídas porque o projeto ainda não possui dados com procedência e licença adequadas. O app não mede o seu fone.</p>
        <div class="lab-disclaimer">A equalização representa os parâmetros dos filtros aplicados ao áudio. Ela não representa uma calibração acústica individual, uma medição física do transdutor ou um nível de pressão sonora (SPL) em dB.</div>
      </div>

      <div class="card ruba-section-spaced lab-analysis-card">
        <details open>
          <summary><span class="nav-group-label" style="color:var(--cyan)">Painel ANÁLISE</span> <strong>Veja o que está saindo pelo alto-falante</strong></summary>
          <div class="lab-analysis-grid">
            <div class="lab-analysis-graph">
              <canvas id="labSpectrumCanvas" class="eq-canvas lab-spectrum-canvas" aria-label="Espectro em tempo real"></canvas>
              <p class="lab-hint">Espectro em tempo real (medido). A curva principal do equalizador representa os filtros efetivos.</p>
            </div>
            <div class="lab-meters">
              <div class="lab-meter"><span>Sample peak (medido)</span><strong id="labMeterSample">—</strong></div>
              <div class="lab-meter"><span>True peak (estimado 4×)</span><strong id="labMeterTrue">—</strong></div>
              <div class="lab-meter"><span>RMS (medido)</span><strong id="labMeterRms">—</strong></div>
              <div class="lab-meter"><span>Headroom</span><strong id="labMeterHeadroom">—</strong></div>
              <div class="lab-meter"><span>Clipping</span><strong id="labMeterClip">—</strong></div>
              <div class="lab-meter"><span>Correlação estéreo</span><strong id="labMeterCorr">—</strong></div>
              <div class="lab-meter lab-meter-wide"><span>Arquivo inteiro (pré-calculado)</span><strong id="labMeterPre">—</strong></div>
            </div>
          </div>
          <p class="lab-hint">Medido: sample peak, RMS, correlação, espectro e clipping. Estimado: true peak 4×. Pré-calculado: métricas da fonte inteira. RMS não é LUFS; LUFS integrado/momentâneo ao vivo não é exibido sem gating.</p>
        </details>
      </div>
    `;

    bindLabHandlers(root);
    syncLabAbUi();
    drawLabEqGraph(root.querySelector('#labEqCanvas'), state.labBands, state.labSelected, state.labBypass);
    startLabMeters();
    if (!state.loadingSource && (!state.labSourceReady || !audio.labMode)) {
      ensureLabAudio();
    }
  }

  function bindLabHandlers(root) {
    const audio = window.rubaAudio;
    if (!audio) return;
    const selectedBand = () => state.labBands[state.labSelected];
    const maxGain = labMaxBandGain();

    const applyBandPatch = (patch, control, restoreValue) => {
      const index = state.labSelected;
      const current = state.labBands[index];
      const candidate = {
        ...current,
        ...patch
      };
      candidate.freq = Number(candidate.freq);
      candidate.gainDb = Number(candidate.gainDb) || 0;
      candidate.q = Number(candidate.q);
      const next = state.labBands.map((band, i) => (i === index ? candidate : band));
      if (!commitLabBands(next)) {
        if (control && restoreValue !== undefined) control.value = restoreValue;
        const warning = root.querySelector('#labWarning');
        if (warning) {
          warning.textContent = state.labWarning;
          warning.style.display = '';
        }
        drawLabEqGraph(root.querySelector('#labEqCanvas'), state.labBands, state.labSelected, state.labBypass);
        updateLabEditorDom(root, current);
        return;
      }
      const updated = selectedBand();
      updateLabEditorDom(root, updated);
      drawLabEqGraph(root.querySelector('#labEqCanvas'), state.labBands, state.labSelected, state.labBypass);
      const chip = root.querySelector(`[data-lab-band="${index}"]`);
      if (chip) {
        chip.classList.toggle('is-bypassed', !updated.enabled);
        chip.querySelector('small').textContent = formatFreq(updated.freq);
        chip.querySelector('em').textContent = updated.enabled ? formatGainDb(updated.gainDb) : 'off';
      }
    };

    root.querySelectorAll('[data-lab-band]').forEach((button) => {
      button.addEventListener('click', () => {
        state.labSelected = Number(button.dataset.labBand) || 0;
        renderLaboratorio(root);
      });
    });

    root.querySelector('#labFreqRange')?.addEventListener('input', (event) => {
      const freq = labBandFrequencyFromSlider(event.target.value);
      applyBandPatch({ freq }, event.target, labBandFrequencySliderValue(selectedBand().freq));
    });
    root.querySelector('#labFreqNumber')?.addEventListener('change', (event) => {
      applyBandPatch({ freq: Number(event.target.value) }, event.target, selectedBand().freq);
    });
    root.querySelector('#labGainRange')?.addEventListener('input', (event) => {
      applyBandPatch({ gainDb: Number(event.target.value) }, event.target, selectedBand().gainDb);
    });
    root.querySelector('#labGainNumber')?.addEventListener('change', (event) => {
      applyBandPatch({ gainDb: Number(event.target.value) }, event.target, selectedBand().gainDb);
    });
    root.querySelector('#labQRange')?.addEventListener('input', (event) => {
      applyBandPatch({ q: Number(event.target.value) }, event.target, selectedBand().q);
    });
    root.querySelector('#labQNumber')?.addEventListener('change', (event) => {
      applyBandPatch({ q: Number(event.target.value) }, event.target, selectedBand().q);
    });
    root.querySelector('#labBandEnabled')?.addEventListener('change', (event) => {
      applyBandPatch({ enabled: event.target.checked });
    });

    root.querySelector('#labAdvanced')?.addEventListener('change', (event) => {
      if (!event.target.checked && state.labBands.some((band) => Math.abs(band.gainDb) > 6)) {
        state.labWarning = 'Para sair da faixa avançada, reduza os ganhos para ±6 dB primeiro.';
        renderLaboratorio(root);
        return;
      }
      state.labAdvanced = event.target.checked;
      state.labDirty = true;
      const max = labMaxBandGain();
      const bands = state.labBands.map((band) => ({ ...band, gainDb: Math.max(-max, Math.min(max, band.gainDb)) }));
      commitLabBands(bands);
      renderLaboratorio(root);
    });
    root.querySelector('#labBypass')?.addEventListener('change', (event) => {
      state.labBypass = event.target.checked;
      state.labDirty = true;
      const validation = validateLabCandidate(state.labBands);
      if (!validation.ok) {
        state.labWarning = validation.warning;
        renderLaboratorio(root);
        return;
      }
      state.labWarning = '';
      applyLabStateToAudio();
      queueLabAb();
      renderLaboratorio(root);
    });
    root.querySelector('#labResetBand')?.addEventListener('click', () => {
      const defaults = defaultLabBands();
      const next = state.labBands.map((band, index) => (index === state.labSelected ? defaults[index] : band));
      commitLabBands(next);
      renderLaboratorio(root);
    });
    root.querySelector('#labResetAll')?.addEventListener('click', () => {
      state.labBypass = false;
      state.labAdvanced = false;
      state.labSelected = 3;
      state.labWarning = '';
      state.labBands = defaultLabBands();
      state.labDirty = true;
      applyLabStateToAudio();
      queueLabAb();
      renderLaboratorio(root);
    });
    root.querySelector('#labQDemoBtn')?.addEventListener('click', () => {
      const next = state.labBands.map((band) => ({ ...band, gainDb: 0, enabled: true }));
      const index = 5;
      next[index] = { ...next[index], freq: 1000, gainDb: 6, q: 1.4, enabled: true };
      state.labSelected = index;
      if (commitLabBands(next)) renderLaboratorio(root);
      else renderLaboratorio(root);
    });

    // Arrasto direto no gráfico: horizontal altera Fc, vertical altera ganho.
    const canvas = root.querySelector('#labEqCanvas');
    let dragging = false;
    const graphPoint = (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      return {
        freq: labXToFreq(x, rect.width),
        gainDb: labYToDb(y, rect.height)
      };
    };
    const moveGraphBand = (event) => {
      const point = graphPoint(event);
      const index = state.labSelected;
      const current = state.labBands[index];
      const candidate = {
        ...current,
        freq: Math.min(20000, Math.max(20, point.freq)),
        gainDb: Math.max(-maxGain, Math.min(maxGain, point.gainDb))
      };
      const next = state.labBands.map((band, i) => (i === index ? candidate : band));
      if (commitLabBands(next)) {
        const updated = selectedBand();
        updateLabEditorDom(root, updated);
        drawLabEqGraph(canvas, state.labBands, state.labSelected, state.labBypass);
        const chip = root.querySelector(`[data-lab-band="${index}"]`);
        if (chip) {
          chip.querySelector('small').textContent = formatFreq(updated.freq);
          chip.querySelector('em').textContent = updated.enabled ? formatGainDb(updated.gainDb) : 'off';
        }
      } else {
        const warning = root.querySelector('#labWarning');
        if (warning) {
          warning.textContent = state.labWarning;
          warning.style.display = '';
        }
        drawLabEqGraph(canvas, state.labBands, state.labSelected, state.labBypass);
      }
    };
    canvas?.addEventListener('pointerdown', (event) => {
      dragging = true;
      canvas.setPointerCapture(event.pointerId);
      moveGraphBand(event);
    });
    canvas?.addEventListener('pointermove', (event) => {
      if (dragging) moveGraphBand(event);
    });
    canvas?.addEventListener('pointerup', (event) => {
      dragging = false;
      try { canvas.releasePointerCapture(event.pointerId); } catch { /* ignore */ }
      renderLaboratorio(root);
    });
    canvas?.addEventListener('pointercancel', () => { dragging = false; renderLaboratorio(root); });

    // Perfis.
    root.querySelector('#labProfileSelect')?.addEventListener('change', (event) => {
      const profile = state.labProfiles.find((item) => item.id === event.target.value);
      if (!profile) return;
      if (state.labDirty && !window.confirm('Há alterações não salvas. Abrir outro perfil descarta essas alterações?')) {
        renderLaboratorio(root);
        return;
      }
      state.labActiveProfileId = profile.id;
      state.labProfileName = profile.name;
      state.labBands = profile.bands.map((band) => ({ ...band }));
      state.labBypass = profile.bypass;
      state.labAdvanced = profile.advanced;
      state.labDirty = false;
      state.labWarning = '';
      applyLabStateToAudio();
      queueLabAb();
      saveLabProfiles();
      renderLaboratorio(root);
    });
    root.querySelector('#labProfileName')?.addEventListener('input', (event) => {
      state.labProfileName = event.target.value;
      state.labDirty = true;
      const status = root.querySelector('#labProfileStatus');
      if (status) status.textContent = 'Alterações não salvas';
    });
    root.querySelectorAll('[data-lab-profile-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.labProfileAction;
        const name = (root.querySelector('#labProfileName')?.value || state.labProfileName || 'Meu perfil').trim().slice(0, 60) || 'Meu perfil';
        if (action === 'save') {
          const duplicate = state.labProfiles.find((profile) => profile.name.toLowerCase() === name.toLowerCase() && profile.id !== state.labActiveProfileId);
          if (duplicate) {
            state.labWarning = 'Já existe um perfil com esse nome. Escolha outro nome.';
            renderLaboratorio(root);
            return;
          }
          if (state.labActiveProfileId) {
            const profile = activeLabProfile();
            if (profile) {
              profile.name = name;
              profile.bands = state.labBands.map((band) => ({ ...band }));
              profile.bypass = state.labBypass;
              profile.advanced = state.labAdvanced;
              profile.version = 1;
            }
          } else {
            const created = normalizeLabProfile({
              id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
              name,
              bands: state.labBands,
              bypass: state.labBypass,
              advanced: state.labAdvanced
            });
            state.labProfiles.push(created);
            state.labActiveProfileId = created.id;
          }
          state.labProfileName = name;
          state.labDirty = false;
          state.labWarning = '';
          saveLabProfiles();
          renderLaboratorio(root);
          return;
        }
        if (action === 'create') {
          const finalName = uniqueLabProfileName(name);
          const created = normalizeLabProfile({
            id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
            name: finalName,
            bands: state.labBands,
            bypass: state.labBypass,
            advanced: state.labAdvanced
          });
          state.labProfiles.push(created);
          state.labActiveProfileId = created.id;
          state.labProfileName = finalName;
          state.labDirty = false;
          state.labWarning = '';
          saveLabProfiles();
          renderLaboratorio(root);
          return;
        }
        if (action === 'duplicate') {
          const source = activeLabProfile();
          const base = source ? source.name : name;
          const finalName = uniqueLabProfileName(`${base} (cópia)`);
          const created = normalizeLabProfile({
            id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
            name: finalName,
            bands: state.labBands,
            bypass: state.labBypass,
            advanced: state.labAdvanced
          });
          state.labProfiles.push(created);
          state.labActiveProfileId = created.id;
          state.labProfileName = finalName;
          state.labDirty = false;
          state.labWarning = '';
          saveLabProfiles();
          renderLaboratorio(root);
          return;
        }
        if (action === 'delete') {
          const profile = activeLabProfile();
          if (!profile) return;
          if (!window.confirm(`Excluir o perfil "${profile.name}"?`)) return;
          state.labProfiles = state.labProfiles.filter((item) => item.id !== profile.id);
          state.labActiveProfileId = null;
          state.labProfileName = 'Meu perfil';
          state.labDirty = false;
          state.labWarning = '';
          saveLabProfiles();
          renderLaboratorio(root);
        }
      });
    });

    // Exportação / importação.
    root.querySelectorAll('[data-lab-export]').forEach((button) => {
      button.addEventListener('click', () => {
        const data = labProfileExportData();
        const type = button.dataset.labExport;
        let text = '';
        let filename = `ruba-${(data.name || 'perfil').replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'perfil'}`;
        if (type === 'json') {
          text = JSON.stringify(data, null, 2);
          filename += '.json';
          downloadTextFile(filename, text, 'application/json');
        } else if (type === 'text') {
          text = labTextExport(data);
          filename += '.txt';
          downloadTextFile(filename, text);
        } else if (type === 'apo') {
          text = labApoExport(data);
          filename += '.txt';
          downloadTextFile(filename, text);
        }
        const preview = root.querySelector('#labExportPreview');
        if (preview) preview.textContent = text;
      });
    });
    root.querySelector('#labImportInput')?.addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed && parsed.format && parsed.format !== 'ruba-lab-eq') throw new Error('format');
        if (parsed && parsed.version !== undefined && parsed.version !== 1) throw new Error('version');
        const raw = parsed && parsed.profile ? parsed.profile : parsed;
        if (raw && raw.version !== undefined && raw.version !== 1) throw new Error('version');
        if (!raw || !Array.isArray(raw.bands) || raw.bands.length !== 10) {
          throw new Error('bands');
        }
        const normalized = normalizeLabProfile({
          ...raw,
          id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
          name: uniqueLabProfileName(raw?.name || 'Perfil importado')
        });
        if (!normalized) throw new Error('invalid');
        const validation = validateLabCandidate(normalized.bands);
        if (!validation.ok) {
          state.labWarning = `Importação rejeitada: ${validation.warning}`;
          renderLaboratorio(root);
          return;
        }
        state.labProfiles.push(normalized);
        state.labActiveProfileId = normalized.id;
        state.labProfileName = normalized.name;
        state.labBands = normalized.bands.map((band) => ({ ...band }));
        state.labBypass = normalized.bypass;
        state.labAdvanced = normalized.advanced;
        state.labDirty = false;
        state.labWarning = '';
        applyLabStateToAudio();
        queueLabAb();
        saveLabProfiles();
        renderLaboratorio(root);
      } catch {
        state.labWarning = 'Importação rejeitada: JSON inválido ou incompatível.';
        renderLaboratorio(root);
      } finally {
        event.target.value = '';
      }
    });

    // Fonte / player / A&B.
    root.querySelector('#labPlayToggleBtn')?.addEventListener('click', async () => {
      state.audioError = '';
      if (audio.isPlaying) audio.stop();
      else {
        const ok = await audio.start();
        if (!ok && audio.lastError) state.audioError = audio.lastError;
      }
      renderLaboratorio(root);
    });
    root.querySelector('#labVolSlider')?.addEventListener('input', (event) => {
      state.volume = Number(event.target.value);
      localStorage.setItem('ruba_vol', String(state.volume));
      audio.setVolume(state.volume);
      const lbl = root.querySelector('#labVolLabel');
      if (lbl) lbl.textContent = `${state.volume}%`;
    });
    root.querySelectorAll('[data-lab-ab]').forEach((button) => {
      button.addEventListener('click', () => {
        if (button.dataset.labAb === 'B' && (state.labAbPending || !state.labAbReady)) return;
        state.compare = button.dataset.labAb;
        audio.transitionTo(state.compare);
        renderLaboratorio(root);
      });
    });
    root.querySelectorAll('[data-transition-mode]').forEach((button) => {
      button.addEventListener('click', () => {
        const mode = button.dataset.transitionMode;
        if (!['direct', 'crossfade', 'fade'].includes(mode)) return;
        state.transitionMode = mode;
        localStorage.setItem('ruba_ab_transition', mode);
        audio.setTransitionMode(mode);
        renderLaboratorio(root);
      });
    });

    root.querySelectorAll('[data-src]').forEach((button) => {
      button.addEventListener('click', async () => {
        const srcId = button.dataset.src;
        const found = AUDIO_SOURCES.find((source) => source.id === srcId);
        if (!found) return;
        const wasPlaying = audio.isPlaying;
        state.audioError = '';
        state.loadingSource = true;
        state.labSourceReady = false;
        if (wasPlaying) audio.stop();
        renderLaboratorio(root);
        try {
          if (!found.url) {
            audio.cancelPendingLoad();
            audio.sourceType = 'pink';
            state.source = 'pink';
            state.fileName = '';
          } else {
            const result = await audio.loadUrl(found.url);
            if (!result || !result.ok) {
              if (!result || result.reason !== 'cancelled') state.audioError = `Não foi possível carregar ${found.label}.`;
              state.loadingSource = false;
              state.labSourceReady = false;
              renderLaboratorio(root);
              return;
            }
            state.source = srcId;
            state.fileName = '';
          }
          state.loadingSource = false;
          await ensureLabAudio();
          if (wasPlaying) await audio.start();
          renderLaboratorio(root);
        } catch {
          state.loadingSource = false;
          state.audioError = 'Não foi possível carregar a fonte.';
          state.labSourceReady = false;
          renderLaboratorio(root);
        }
      });
    });
    root.querySelector('.audio-file-input')?.addEventListener('change', async (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const wasPlaying = audio.isPlaying;
      state.audioError = '';
      state.loadingSource = true;
      state.labSourceReady = false;
      if (wasPlaying) audio.stop();
      renderLaboratorio(root);
      try {
        const result = await audio.loadFile(file);
        if (!result || !result.ok) {
          if (!result || result.reason !== 'cancelled') state.audioError = 'Não foi possível decodificar o arquivo local.';
          state.loadingSource = false;
          state.labSourceReady = false;
          renderLaboratorio(root);
          return;
        }
        state.source = 'file';
        state.fileName = file.name;
        state.loadingSource = false;
        await ensureLabAudio();
        if (wasPlaying) await audio.start();
        renderLaboratorio(root);
      } catch {
        state.loadingSource = false;
        state.audioError = 'Não foi possível decodificar o arquivo local.';
        state.labSourceReady = false;
        renderLaboratorio(root);
      }
    });
  }

  function renderEqualizacao(root) {
    root.innerHTML = `
      ${renderHud({ showModeToggle: false })}
      <div class="card">
        <h3>4. Equalização &amp; Alvos — Curva de Fletcher-Munson</h3>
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
    if (state.labMeterFrame) {
      cancelAnimationFrame(state.labMeterFrame);
      state.labMeterFrame = 0;
    }
    if (window.rubaAudio) {
      window.rubaAudio.cancelPendingLoad();
      if (hash !== '#/laboratorio' && window.rubaAudio.labMode) {
        window.rubaAudio.leaveLabMode();
      }
      if (hash !== '#/percepcao' && hash !== '#/teste' && hash !== '#/laboratorio') {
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
    } else if (hash === '#/laboratorio') {
      state.mode = 'laboratorio';
      state.validationError = '';
      renderLaboratorio(root);
    } else if (hash === '#/equalizacao') renderEqualizacao(root);
    else if (hash === '#/teoria') {
      renderPlaceholder(
        root,
        '5. Teoria Musical',
        'Módulo planejado para campo harmônico, graus, ciclo das quintas e intervalos.'
      );
    } else if (hash === '#/escuta-ativa') {
      renderPlaceholder(
        root,
        'Escuta Ativa & Biblioteca',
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

  loadLabProfiles();
  pickNewRound();
  window.addEventListener('hashchange', router);
  window.addEventListener('DOMContentLoaded', router);
  router();
})();
