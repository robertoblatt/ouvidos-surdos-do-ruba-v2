# Relatório de encerramento — Gate 1 e Gate 2

Data local: 2026-12-25  
Repositório: `/home/ruba/PROJETOS/OUVIDOS SURDOS DO RUBA`  
Branch: `main`

## 1. Encerramento documental do Gate 1

O Gate 1 já estava consolidado no commit **`a721c54`** — “Conclui Gate 1: true peak integral, bloqueio e prefetch”. A consolidação aqui é documental: os testes do Gate 1 não foram repetidos para “preencher lacunas”.

Baseline registrada:

- **20/20 testes**, **153,8 s**, sem falhas.
- True peak 4× integral nas cinco fontes reais, com comparação contra `OfflineAudioContext` 4×.
- Margem conservadora de **2 dB** no headroom, justificada pelo FIR 4× do runtime.
- Bloqueio de Play, resposta e A/B durante a preparação do trial.
- Prefetch de um próximo trial em background e troca por cache hit.
- Snapshot de configuração, invalidação de job antigo e parada da reprodução no novo trial.
- **Limitação conhecida:** sem Web Worker; cache miss de alvo novo ~4,9 s, primeiro alvo ~9,7 s, cache hit ~0,1 ms, prefetch ~4,9 s em background, troca preparada ~27 ms.

**Pendência explícita:** P1-E (Safari/iPadOS real) permanece pendente. O WebKit do Playwright não abriu por falta de bibliotecas de sistema; o app **não é declarado compatível** com Safari/iPadOS nesta rodada.

## 2. Gate 2A — transições A/B

Implementado na mesma fonte, com ramos A e B:

- A = cadeia comum, sem filtro de teste/Laboratório e sem `abTrim`.
- B = cadeia comum + filtro de teste + banco do Laboratório + `abTrim`.
- O ganho do filtro de teste permanece no valor-alvo; quem alterna A/B são os ganhos dos ramos.
- Modos: **direta** (padrão), **crossfade linear** e **fade-out/fade-in** com gap curto.
- Crossfade com ganhos complementares; histerese desnecessária. Para sinais correlacionados, a soma convexa não ultrapassa o maior pico de A/B.
- Inversão no meio da rampa usa `cancelAndHoldAtTime` quando disponível e fallback sem salto.
- Nova reprodução/`start()` cancela a rampa e aplica o alvo direto; não deixa callback ou automação órfã.
- O modo escolhido é persistido em `localStorage` (`ruba_ab_transition`).
- Integração: testes 2.1–2.3, preview A/B da Prática 1.5 e A/B do Laboratório. **Não** foi criado crossfade universal; mudanças internas de alvo/calibração continuam diretas.

Aceitação automatizada (`tests/gate2a.test.mjs`):

- direta, crossfade, fade, inversão e nova reprodução;
- soma linear 50/50 A/B em `OfflineAudioContext` 4×, com limite de true peak;
- persistência do modo e ausência de rampas órfãs.

**Limite declarado:** a transição é de ganho dos ramos; não é um crossfade entre fontes diferentes. A troca de fonte continua com o fluxo de carregamento/parada do Gate 1.

## 3. Gate 2B1 — 3. Laboratório Sonoro EQ. Paramétrico

Rota `#/laboratorio`, item **3** do menu, com identidade visual própria e banco **exclusivo** do laboratório. Saiu do 1. Carnaval de Frequências e da Prática 1.5.

### Equalizador e segurança

- **Dez filtros peaking** paramétricos: Fc 20 Hz–20 kHz, Q 0,3–10, ganho ±6 dB padrão e faixa avançada ±12 dB por banda.
- Bypass individual e geral, reset individual e reset geral.
- **Teto combinado de +12 dB** em qualquer frequência, verificado pela resposta combinada dos dez filtros.
- Ao ultrapassar o teto, o último estado válido é preservado; o controle é devolvido ao valor válido com aviso contextual perto do gráfico, incluindo a frequência aproximada (ex.: “1,0 kHz”). Não há reposicionamento silencioso.
- A curva exibida é a resposta real dos filtros que estão processando o áudio (`getFrequencyResponse` dos nós do banco). A validação de teto usa o mesmo desenho de biquad, conferido contra a resposta dos nós no teste.
- **Sem compressor/limiter dinâmico.**

### Headroom estático do Laboratório

- Cálculo dedicado com o teto de **+12 dB**, a margem de true peak de **2 dB** e o `masterMax` do Gate 1.
- O `abTrim` do pareamento A/B é incluído quando ele eleva B; nesse caso o trim estático é reduzido para manter o headroom.
- O trim usa o **máximo real da curva atual**, limitado ao teto de +12 dB, e é recalculado de forma barata quando a curva muda. Antes ele era calculado sempre para +12 dB, o que atenuava também perfis flat e exigia volume muito alto.
- A entrada é em **A Original**; A fica disponível durante a preparação do B. Antes o laboratório forçava B e desabilitava A até a calibração do loudness.
- Validado com fonte hostil 0 dBFS e com fonte real (piano), perfil +12 dB, em `OfflineAudioContext` 4× (`tests/gate2b.test.mjs`): saída abaixo de −1 dBTP.
- É uma atenuação estática de sinal digital; não é SPL, não mede o fone/caixa e não substitui uma análise acústica.

### A/B em background

- Snapshot imutável de Fc/Gain/Q/bypass/ativo no momento do pedido.
- Tokens de geração/signatura: resultado antigo não vence mudança de perfil, fonte ou faixa.
- A audição livre continua; apenas A/B fica bloqueado durante a preparação.
- O `abTrim` é vinculado à mesma assinatura do snapshot.
- Cache/preparo usam o mecanismo de prefetch do Gate 1; sem Web Worker, cache miss continua CPU-bound.
- O A/B do Laboratório usa a transição do Gate 2A. A entrada é em **A Original**; A fica disponível de imediato e B aguarda a calibração.

### Acesso e nomenclatura

- O laboratório é o item **3. Laboratório Sonoro EQ. Paramétrico** do menu, depois do Teste (2).
- Saiu do 1. Carnaval de Frequências e da Prática 1.5. O antigo 3 virou **4. Equalização & Alvos**; o antigo 4 virou **5. Teoria musical**.
- A seção **Praticar** saiu do menu, junto com Escuta ativa & mixagem e Biblioteca.

### Perfis, didática e visual

- Perfis locais versionados (`version: 1`), com criar, salvar, abrir, duplicar, excluir, nomes únicos, tratamento de JSON inválido e reparo/ignorância de dados locais corrompidos.
- O perfil armazena as dez bandas, bypass geral e faixa avançada.
- Gráfico real com manipulação direta (arrasto do Fc/ganho), seleção de banda, chips e editor da banda selecionada.
- Didática do Q com as duas analogias visuais (**holofote** e **funil**) e demonstração em 1 kHz/+6 dB para variar o Q mantendo Fc e ganho.
- Aviso técnico obrigatório: equalização de parâmetros não é calibração acústica individual, medição física do transdutor nem SPL.

## 4. Gate 2B2 — Exportação e importação

- **JSON versionado** (`format`, `version`, nome, bypass, faixa avançada e dez bandas com tipo peaking).
- **Texto paramétrico** com banda, Fc, ganho, Q e bypass.
- **Equalizer APO/Peace**: `Preamp` calculado a partir do máximo da resposta combinada e linhas `Filter n: ON/OFF PK Fc ... Hz Gain ... dB Q ...`. A sintaxe é validada no app; a importação real no Windows depende do ambiente de destino.
- **Importação JSON** com validação de estrutura, versão, dez bandas, limites e teto combinado. JSON inválido é rejeitado sem corromper os perfis existentes.
- **Poweramp Equalizer e Wavelet:** a importação automática de dez bandas paramétricas com Fc/Q livres **não foi comprovada**. O app oferece o texto e instruções manuais, sem prometer importação.
- **Bibliotecas de referência de fones:** não incluídas. O projeto ainda não tem dados com procedência e licença adequadas; o app não mede o fone.

## 5. Gate 2C — Painel ANÁLISE

Painel no Laboratório, com:

- espectro em tempo real;
- RMS medido;
- sample peak medido;
- true peak estimado por FIR 4×;
- clipping;
- headroom;
- correlação estéreo;
- resposta combinada real do equalizador (gráfico principal do Laboratório);
- dados pré-calculados da fonte inteira (sample peak, true peak, loudness BS.1770-4 com gating);
- indicação de **mono** para correlação não aplicável;
- aviso explícito de que **RMS não é LUFS** e de que LUFS integrado/momentâneo ao vivo não é exibido sem gating.

Medições ao vivo usam `AnalyserNode`; não há medição de SPL. O painel não substitui uma ferramenta de medição de fones/espaço.

## 6. Testes e validação

Comando: `npm test` (equivalente a `node --test tests/*.test.mjs`).

- Gate 1: **20/20** (baseline documentada).
- Gate 2A: **2 testes**.
- Gate 2B1: **5 testes**.
- Gate 2B2: **1 teste**.
- Gate 2C: **1 teste**.
- Total da suíte: **29 testes**.
- Full run desta rodada: **29/29 testes**, **154,5 s**, sem falhas.

Limitações e validações externas permanecem:

- Safari/iPadOS real: pendente.
- Poweramp/Wavelet: importação automática não comprovada.
- APO/Peace: sintaxe validada; importação real não testada.
- Sem biblioteca de referência de fones.
- Sem compressor/limiter dinâmico.
- LUFS ao vivo sem gating: não exibido.
- Sem Web Worker; A/B do Laboratório e trial do Gate 1 continuam sujeitos a cache miss CPU-bound.
- SPL e resposta acústica do fone/caixa não medidas.

## 7. Arquivos principais alterados

- `audio-engine.js`: ramos A/B, transições, filtro de teste, banco do Laboratório, headroom estático, analisadores, A/B trim e métricas ao vivo.
- `app.js`: modo A/B, Laboratório, perfis, export/import, painel ANÁLISE, didática do Q.
- `index.html` e `style.css`: rota/nav e identidade visual.
- `tests/gate2a.test.mjs` e `tests/gate2b.test.mjs`: cobertura dos Gates 2A/2B/2C.
- `tests/README.md`: matriz de testes e limites.

## 8. Status

Gate 2A, 2B1, 2B2 e 2C implementados e validados em software. O Gate 1 permanece a referência estável. A compatibilidade Safari/iPadOS e as integrações externas condicionais **não** foram declaradas como comprovadas.
