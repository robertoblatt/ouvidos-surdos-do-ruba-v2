# Testes P1 e Gate 2 — Ruba

## Como rodar

```bash
npm install
npm test
```

O harness usa o Google Chrome instalado no sistema (`/usr/bin/google-chrome` ou
`CHROME_PATH`). Para usar um Chrome em outro caminho:

```bash
CHROME_PATH=/caminho/para/chrome npm test
```

O Playwright também aceita o WebKit:

```bash
PLAYWRIGHT_BROWSER=webkit PLAYWRIGHT_BROWSERS_PATH="$PWD/.playwright-browsers" npm test
```

Neste ambiente Linux o WebKit do Playwright não abriu por falta de bibliotecas
de sistema (`libevent`, `libavif`, `libmanette`). O teste em Safari/iPadOS real
continua sendo validação externa obrigatória. O Gate 1 teve 20 testes de
baseline (153,8 s); com Gate 2 a suíte tem 32 testes (full run: 32/32, 154,4 s).

## O que a suíte mede por software

- **P1-1 (`app-state.test.mjs`)**: trava de rodada, snapshot, bloqueio de
  nível/palpite e um único registro por verificação.
- **P1-2 (`app-state.test.mjs`)**: corrida de carregamento (ruído rosa vence
  fetch atrasado), rollback em falha, parada em rota sem player, recriação
  após `AudioContext.close()`, corrida `start()`/`stop()` e retomada de
  contexto suspenso.
- **P1-3 (`dsp-filters.test.mjs`)**: Q em dB de lowpass/highpass, cascata de
  4ª ordem, resposta ao impulso comparada à resposta do motor (magnitude e
  fase), limite de Nyquist e entradas inválidas.
- **P1-4 (`dsp-loudness.test.mjs`)**: pareamento A/B com K-weighting
  independente em ruído rosa e Jazz, gating BS.1770-4, A/B medido no
  arquivo inteiro, pico de amostra, true peak por sobreamostragem 4× e
  fonte hostil em 0 dBFS.
- **P1-A/P1-C (`p1-full.test.mjs`)**: fonte sintética de 164 s com pico
  tardio; análise integral de pico de amostra, true peak e loudness;
  responsividade da UI; headroom integral; true peak 4× no trecho tardio.
- **P1-B (`p1-full.test.mjs`)**: calibração por valores-alvo finais,
  snapshot de configuração, invalidação de job antigo, bloqueio de
  resposta/Play/A-B durante a preparação, parada da reprodução ao iniciar
  novo trial, prefetch do próximo trial e troca por cache hit.
- **P1-C (`p1-full.test.mjs`)**: true peak 4× integral nas cinco fontes
  reais, incluindo A e B, com comparação contra OfflineAudioContext 4×,
  margem conservadora do FIR e verificação de sample peak/clipping.
- **P1-D (`p1-full.test.mjs`)**: gating, silêncio, sinal curto, mono,
  estéreo e fallback explicitamente rotulado.
- **Gate 2A (`gate2a.test.mjs`)**: transições A/B direta, crossfade e fade;
  ganhos complementares; inversão no meio da rampa; cancelamento por nova
  reprodução; soma linear de A/B no meio da transição; teto de headroom.
- **Gate 2B1 (`gate2b.test.mjs`)**: dez bandas paramétricas, teto combinado
  de +12 dB, aviso sem reposicionar o valor válido, curva real dos filtros,
  bypass geral e por banda, reset, perfis locais versionados, persistência
  após recarga, headroom estático no pior caso +12 dB com fonte 0 dBFS e
  com fonte real (piano), o item 3 no menu (fora do Carnaval), A original inicial, o trim recalculado pela curva atual, A/B neutro equivalente, transições do laboratório sem reinício e contenção mobile do painel ANÁLISE.
- **Gate 2B2 (`gate2b.test.mjs`)**: exportação JSON versionada, texto
  paramétrico, Equalizer APO/Peace com Preamp e importação JSON validada;
  rejeição de JSON inválido sem corromper perfis.
- **Gate 2C (`gate2b.test.mjs`)**: correlação estéreo e indicação de mono,
  sample peak, true peak estimado 4×, RMS, clipping, headroom, espectro,
  pré-calculado da fonte inteira e ausência de LUFS ao vivo sem gating.

## O que a suíte NÃO mede

- SPL no ouvido, resposta acústica do fone/caixa, ganho real do sistema de
  saída, conforto, fadiga ou segurança auditiva em dB SPL.
- Reconstrução real do DAC: o true peak 4× é uma estimativa digital.
- O runtime usa um FIR 4× de 8 taps por fase para estimar true peak; os
  testes de aceitação usam `OfflineAudioContext` em 4× como referência
  independente. A comparação nas cinco fontes reais e o ensaio hostil
  justificam uma margem conservadora de 2 dB no headroom.
- O prefetch prepara um único próximo trial em background; ele é
  invalidado por mudança de modo, fonte ou nível. Cache miss em trial com
  parâmetros novos ainda é CPU-bound; os tempos medidos estão no relatório
  do Gate 1.
- Estado nativo `interrupted`, sessão de áudio do iPadOS, troca de rota
  Bluetooth/USB e comportamento do Safari real. Isso exige dispositivo físico.
- Fontes com menos de 400 ms não têm LUFS integrado BS.1770-4; o motor
  usa e identifica o fallback K-weighted. Silêncio é identificado como
  `silence` e não recebe valor integrado.
- O headroom é atenuação estática; não há limiter nem compressor nesta
  etapa. A validação acústica e em iPadOS continua pendente.
- O headroom do Laboratório (item 3) usa o teto combinado de +12 dB, margem
  conservadora de 2 dB no true peak e compensação do `abTrim` quando o
  pareamento A/B eleva B. O limite é de sinal digital, não de SPL.
- A comparação A/B do Laboratório é preparada em background; a audição livre
  continua. Os testes verificam que A/B fica bloqueado durante a
  preparação, mas não medem tempo de cache miss em todos os aparelhos.
- A importação automática em Poweramp Equalizer e Wavelet não foi
  comprovada; o app oferece o texto paramétrico e instruções manuais. A
  sintaxe APO/Peace é validada no app; a importação real no Windows não é
  testada aqui.
- Não há biblioteca de referência de fones embutida: faltam dados com
  procedência e licença adequadas.
- O painel 2C usa AnalyserNode e o FIR 4× do runtime; não mede SPL,
  resposta acústica do fone/caixa nem LUFS integrado ao vivo.
