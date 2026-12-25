import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, openApp, startServer, waitForCalibration } from './support.mjs';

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

test('Gate 2A: direta, crossfade, fade e inversão de ganhos', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await waitForCalibration(page);
    await page.locator('#playToggleBtn').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);
    // A suíte roda vários arquivos em paralelo. Alongamos a rampa para que a
    // leitura do meio da transição não dependa de o event loop não atrasar.
    await page.evaluate(() => { window.rubaAudio.transitionDuration = 0.01; });
    const settleClick = async (selector) => {
      await page.evaluate(() => { window.rubaAudio.transitionDuration = 0.01; });
      await page.locator(selector).click();
      // O modo fade tem um gap de 50 ms mesmo com rampa curta.
      await page.waitForTimeout(250);
    };
    const startLongRamp = async (selector, seconds) => {
      await page.evaluate((value) => { window.rubaAudio.transitionDuration = value; }, seconds);
      await page.locator(selector).click();
    };

    // Direta é o padrão.
    await page.locator('[data-ab="B"]').click();
    await page.waitForTimeout(80);
    let gains = await page.evaluate(() => ({
      a: window.rubaAudio.branchAGain.gain.value,
      b: window.rubaAudio.branchBGain.gain.value,
      mode: window.rubaAudio.transitionMode
    }));
    assert.equal(gains.mode, 'direct');
    assert.ok(gains.a < 0.05 && gains.b > 0.95);

    // Crossfade linear: os dois ficam ativos no meio. A rampa longa mantém o
    // meio legível mesmo quando a suíte paralela atrasa o event loop.
    await page.locator('[data-transition-mode="crossfade"]').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('ruba_ab_transition')), 'crossfade');
    await settleClick('[data-ab="A"]');
    await startLongRamp('[data-ab="B"]', 10);
    await page.waitForTimeout(200);
    gains = await page.evaluate(() => ({
      a: window.rubaAudio.branchAGain.gain.value,
      b: window.rubaAudio.branchBGain.gain.value
    }));
    assert.ok(gains.a > 0.02 && gains.a < 0.98);
    assert.ok(gains.b > 0.02 && gains.b < 0.98);
    assert.ok(Math.abs((gains.a + gains.b) - 1) < 0.15);
    await settleClick('[data-ab="B"]');
    gains = await page.evaluate(() => ({
      a: window.rubaAudio.branchAGain.gain.value,
      b: window.rubaAudio.branchBGain.gain.value
    }));
    assert.ok(gains.a < 0.05 && gains.b > 0.95);

    // Fade-out/fade-in passa por silêncio.
    await page.locator('[data-transition-mode="fade"]').click();
    await settleClick('[data-ab="A"]');
    await startLongRamp('[data-ab="B"]', 5);
    await page.waitForTimeout(2600);
    const fade = await page.evaluate(() => ({
      a: window.rubaAudio.branchAGain.gain.value,
      b: window.rubaAudio.branchBGain.gain.value
    }));
    assert.ok(fade.a < 0.08 && fade.b < 0.08, 'fade deve passar pelo silêncio');
    await settleClick('[data-ab="B"]');
    gains = await page.evaluate(() => ({
      a: window.rubaAudio.branchAGain.gain.value,
      b: window.rubaAudio.branchBGain.gain.value
    }));
    assert.ok(gains.a < 0.05 && gains.b > 0.95);

    // Inversão no meio do crossfade: não pode saltar abruptamente.
    await page.locator('[data-transition-mode="crossfade"]').click();
    await settleClick('[data-ab="A"]');
    await startLongRamp('[data-ab="B"]', 10);
    await page.waitForTimeout(150);
    const beforeInvert = await page.evaluate(() => window.rubaAudio.branchBGain.gain.value);
    await page.locator('[data-ab="A"]').click();
    await page.waitForTimeout(20);
    const afterInvert = await page.evaluate(() => window.rubaAudio.branchBGain.gain.value);
    assert.ok(Math.abs(afterInvert - beforeInvert) < 0.5, 'inversão não deve saltar');
    await settleClick('[data-ab="A"]');
    gains = await page.evaluate(() => ({
      a: window.rubaAudio.branchAGain.gain.value,
      b: window.rubaAudio.branchBGain.gain.value
    }));
    assert.ok(gains.a > 0.95 && gains.b < 0.05);

    // Nova reprodução no meio da rampa: start aplica o alvo direto, cancela a
    // automação anterior e não deixa callback/rampa órfã.
    await page.locator('[data-transition-mode="crossfade"]').click();
    await settleClick('[data-ab="A"]');
    await startLongRamp('[data-ab="B"]', 10);
    await page.waitForTimeout(150);
    await page.evaluate(() => window.rubaAudio.start());
    await page.waitForTimeout(120);
    gains = await page.evaluate(() => ({
      a: window.rubaAudio.branchAGain.gain.value,
      b: window.rubaAudio.branchBGain.gain.value
    }));
    assert.ok(gains.a < 0.05 && gains.b > 0.95, 'start deve cancelar a rampa anterior');
    await page.waitForTimeout(1300);
    const stable = await page.evaluate(() => ({
      a: window.rubaAudio.branchAGain.gain.value,
      b: window.rubaAudio.branchBGain.gain.value,
      isPlaying: window.rubaAudio.isPlaying,
      hasSource: Boolean(window.rubaAudio.sourceNode)
    }));
    assert.ok(stable.a < 0.05 && stable.b > 0.95);
    assert.equal(stable.isPlaying, true);
    assert.equal(stable.hasSource, true);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2A: soma linear A/B preserva headroom no meio da transição', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.applyLabBand('full');
      a.applyRegionEQ('none', 0);
      a.setTransitionMode('crossfade');
      a.setTestEQ(1000, 6, 1.4);
      a.calibrationCache.clear();
      a.calibrationSignature = '';
      await a.recalibrate();
      await new Promise((resolve) => setTimeout(resolve, 600));
      const sr = a.ctx.sampleRate;
      const sourceBuffer = a.audioBuffer || a.getAnalysisBuffer();
      const cloneFilter = (oc, node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const oc = new OfflineAudioContext(2, Math.floor(sr * 4 * sourceBuffer.duration), sr * 4);
      const source = oc.createBufferSource();
      source.buffer = sourceBuffer;
      const common = [
        cloneFilter(oc, a.labLowA),
        cloneFilter(oc, a.labLowB),
        cloneFilter(oc, a.labHighA),
        cloneFilter(oc, a.labHighB),
        oc.createGain(),
        cloneFilter(oc, a.shelfLow),
        cloneFilter(oc, a.midPeak),
        cloneFilter(oc, a.shelfHigh),
        oc.createGain()
      ];
      common[4].gain.value = a.labGain.gain.value;
      common[8].gain.value = a.regionTrim.gain.value;
      let previous = source;
      for (const node of common) {
        previous.connect(node);
        previous = node;
      }
      const afterCommon = common[common.length - 1];
      const aGain = oc.createGain();
      const bTest = cloneFilter(oc, a.testFilter);
      const bTrim = oc.createGain();
      const bGain = oc.createGain();
      const trim = oc.createGain();
      const master = oc.createGain();
      aGain.gain.value = 0.5;
      bGain.gain.value = 0.5;
      bTrim.gain.value = a.abTrimGainForB;
      trim.gain.value = a.trimGainLevel;
      master.gain.value = a.masterGain.gain.value;
      afterCommon.connect(aGain);
      aGain.connect(trim);
      afterCommon.connect(bTest);
      bTest.connect(bTrim);
      bTrim.connect(bGain);
      bGain.connect(trim);
      trim.connect(master);
      master.connect(oc.destination);
      source.start(0);
      const rendered = await oc.startRendering();
      let peak = 0;
      for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
        const data = rendered.getChannelData(ch);
        for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
      }
      return { peak, trim: a.trimGainLevel, abTrim: a.abTrimGainForB };
    });
    assert.ok(20 * Math.log10(result.peak) <= -1, `soma 50/50: ${20 * Math.log10(result.peak)} dBTP`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});
