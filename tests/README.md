# Testes P1 — Ruba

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
continua sendo validação externa obrigatória.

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
  independente em ruído rosa e Jazz, pico de amostra, true peak por
  sobreamostragem 4× e fonte hostil em 0 dBFS.

## O que a suíte NÃO mede

- SPL no ouvido, resposta acústica do fone/caixa, ganho real do sistema de
  saída, conforto, fadiga ou segurança auditiva em dB SPL.
- Reconstrução real do DAC: o true peak 4× é uma estimativa digital.
- Estado nativo `interrupted`, sessão de áudio do iPadOS, troca de rota
  Bluetooth/USB e comportamento do Safari real. Isso exige dispositivo físico.
- Limitação conhecida: o pareamento/headroom é calculado sobre os primeiros
  2 s do buffer, não sobre a faixa inteira. Picos posteriores não são
  considerados por esta versão.
