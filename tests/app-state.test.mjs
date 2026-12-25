import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, openApp, startServer, statsOf, totalStatsTries, waitForCalibration } from './support.mjs';

let server;
let browser;
let baseUrl;

before(async () => {
  const started = await startServer();
  server = started.server;
  baseUrl = started.baseUrl;
  browser = await launchBrowser();
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((resolve) => server.close(resolve));
});

test('P1-1: uma verificação por rodada, snapshot e controles travados', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await page.waitForTimeout(400);
    const before = await page.evaluate(() => {
      const a = window.rubaAudio;
      return { freq: a.eqFreq, gain: a.eqGainDb, q: a.eqQ };
    });
    assert.ok(Math.abs(Math.abs(before.gain) - 6) < 1e-6, 'nível inicial deve ser ±6 dB');

    // Mudança antes da resposta deve atualizar o snapshot/rodada.
    await page.locator('[data-level="3"]').click();
    await page.waitForTimeout(150);
    const preAnswer = await page.evaluate(() => {
      const a = window.rubaAudio;
      return { freq: a.eqFreq, gain: a.eqGainDb, q: a.eqQ };
    });
    assert.equal(Math.sign(preAnswer.gain), Math.sign(before.gain));
    assert.ok(Math.abs(Math.abs(preAnswer.gain) - 3) < 1e-6, 'nível antes da resposta deve virar ±3 dB');
    assert.equal(preAnswer.freq, before.freq);
    assert.equal(preAnswer.q, before.q);

    await page.locator('[data-guess-dir]').first().click();
    assert.equal(totalStatsTries(await statsOf(page)), 0);
    await page.locator('#checkAnswerBtn').click();
    await page.waitForTimeout(150);

    const afterAnswer = await page.evaluate(() => {
      const a = window.rubaAudio;
      return {
        checkDisabled: document.querySelector('#checkAnswerBtn').disabled,
        levelDisabled: [...document.querySelectorAll('[data-level]')].every((b) => b.disabled),
        guessDisabled: [...document.querySelectorAll('[data-guess-dir]')].every((b) => b.disabled),
        freq: a.eqFreq,
        gain: a.eqGainDb,
        q: a.eqQ,
        compare: a.compareMode
      };
    });
    assert.equal(afterAnswer.checkDisabled, true);
    assert.equal(afterAnswer.levelDisabled, true);
    assert.equal(afterAnswer.guessDisabled, true);
    assert.equal(afterAnswer.compare, 'B', 'a resposta deve revelar B');
    assert.equal(afterAnswer.freq, preAnswer.freq);
    assert.equal(afterAnswer.gain, preAnswer.gain);
    assert.equal(afterAnswer.q, preAnswer.q);
    assert.equal(totalStatsTries(await statsOf(page)), 1, 'uma verificação = um registro');

    // Força os controles a ficarem clicáveis e tenta reenviar/alterar.
    await page.evaluate(() => {
      const check = document.querySelector('#checkAnswerBtn');
      check.disabled = false;
      for (let i = 0; i < 10; i++) check.click();
      const level = document.querySelector('[data-level="6"]');
      level.disabled = false;
      level.click();
      const guess = [...document.querySelectorAll('[data-guess-dir]')].find((b) => b.dataset.guessDir === 'boost');
      if (guess) {
        guess.disabled = false;
        guess.click();
      }
    });
    await page.waitForTimeout(150);
    const afterAttempts = await page.evaluate(() => {
      const a = window.rubaAudio;
      return { freq: a.eqFreq, gain: a.eqGainDb, q: a.eqQ };
    });
    assert.equal(totalStatsTries(await statsOf(page)), 1, '10 cliques extras não podem registrar de novo');
    assert.equal(afterAttempts.freq, preAnswer.freq);
    assert.equal(afterAttempts.gain, preAnswer.gain);
    assert.equal(afterAttempts.q, preAnswer.q);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-2: carga atrasada não vence a troca para ruído rosa', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await context.route('**/jazz.mp3', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 900));
      try {
        await route.continue();
      } catch {
        // A requisição pode ter sido abortada pelo token de intenção.
      }
    });
    await page.locator('[data-src="jazz"]').click();
    await page.waitForTimeout(120);
    await page.locator('[data-src="pink"]').click();
    await page.waitForTimeout(250);
    const targetAfterPink = await page.locator('.polarity-prompt strong').textContent();
    await page.waitForTimeout(1200);

    const result = await page.evaluate(() => {
      const active = [...document.querySelectorAll('[data-src]')].find((b) => b.classList.contains('is-active'));
      return {
        active: active?.dataset.src,
        sourceType: window.rubaAudio.sourceType,
        target: document.querySelector('.polarity-prompt strong')?.textContent
      };
    });
    assert.equal(result.active, 'pink');
    assert.equal(result.sourceType, 'pink', 'o fetch atrasado não pode assumir o motor');
    assert.equal(result.target, targetAfterPink, 'o handler obsoleto não pode iniciar outra rodada');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-2: falha de carregamento preserva fonte anterior', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await context.route('**/jazz.mp3', (route) => route.fulfill({ status: 500, body: 'erro' }));
    await page.waitForTimeout(250);
    const beforeTarget = await page.locator('.polarity-prompt strong').textContent();
    await page.locator('[data-src="jazz"]').click();
    await page.waitForFunction(() => document.body.textContent.includes('Não foi possível carregar Jazz'));

    const result = await page.evaluate(() => {
      const active = [...document.querySelectorAll('[data-src]')].find((b) => b.classList.contains('is-active'));
      return {
        active: active?.dataset.src,
        sourceType: window.rubaAudio.sourceType,
        target: document.querySelector('.polarity-prompt strong')?.textContent,
        loading: document.body.textContent.includes('Carregando faixa')
      };
    });
    assert.equal(result.active, 'pink');
    assert.equal(result.sourceType, 'pink');
    assert.equal(result.target, beforeTarget);
    assert.equal(result.loading, false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-2: rota sem player para o áudio e fecha o sourceNode', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await page.locator('#playToggleBtn').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);
    await page.locator('.nav-item[href="#/inicio"]').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === false);
    const state = await page.evaluate(() => ({
      isPlaying: window.rubaAudio.isPlaying,
      hasSource: Boolean(window.rubaAudio.sourceNode),
      hash: location.hash
    }));
    assert.equal(state.isPlaying, false);
    assert.equal(state.hasSource, false);
    assert.equal(state.hash, '#/inicio');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-2: recria o grafo após ctx.close()', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await page.locator('#playToggleBtn').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);
    const oldContext = await page.evaluateHandle(() => window.rubaAudio.ctx);
    await page.evaluate(async () => {
      await window.rubaAudio.ctx.close();
    });
    await page.waitForFunction(() => window.rubaAudio.getContextState() === 'closed');
    await page.waitForFunction(() => window.rubaAudio.isPlaying === false);
    await page.locator('#playToggleBtn').click();
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.isPlaying === true && a.getContextState() === 'running';
    });
    const result = await page.evaluate((old) => ({
      same: window.rubaAudio.ctx === old,
      state: window.rubaAudio.getContextState(),
      isPlaying: window.rubaAudio.isPlaying
    }), oldContext);
    assert.equal(result.same, false);
    assert.equal(result.state, 'running');
    assert.equal(result.isPlaying, true);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-2: stop vence um start() que aguarda resume()', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await waitForCalibration(page);
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.isPlaying) a.stop();
      await a.ctx.suspend();
      const originalResume = a.ctx.resume.bind(a.ctx);
      let release;
      a.ctx.resume = () => new Promise((resolve, reject) => {
        release = () => originalResume().then(resolve, reject);
      });
      const startPromise = a.start();
      setTimeout(() => a.stop(), 50);
      setTimeout(() => { if (release) release(); }, 600);
      const started = await startPromise;
      const result = {
        started,
        isPlaying: a.isPlaying,
        hasSource: Boolean(a.sourceNode)
      };
      a.ctx.resume = originalResume;
      return result;
    });
    assert.equal(result.started, false);
    assert.equal(result.isPlaying, false);
    assert.equal(result.hasSource, false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-2: suspended retoma em start()', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await waitForCalibration(page);
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.isPlaying) a.stop();
      await a.ctx.suspend();
      const started = await a.start();
      const state = a.getContextState();
      a.stop();
      return { started, state };
    });
    assert.equal(result.started, true);
    assert.equal(result.state, 'running');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});
