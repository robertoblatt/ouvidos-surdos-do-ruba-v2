import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser, openApp, startServer } from './support.mjs';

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

test('P1-3: lowpass/highpass usam Butterworth de 4ª ordem em Q dB', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.applyLabBand('low');
      await new Promise((resolve) => setTimeout(resolve, 400));
      const q0 = a.labLowA.Q.value;
      const q1 = a.labLowB.Q.value;
      const sr = a.ctx.sampleRate;
      const oc = new OfflineAudioContext(1, sr, sr);
      const impulse = oc.createBuffer(1, sr, sr);
      impulse.getChannelData(0)[0] = 1;
      const source = oc.createBufferSource();
      source.buffer = impulse;
      const lowA = oc.createBiquadFilter();
      lowA.type = 'lowpass';
      lowA.frequency.value = a.labLowA.frequency.value;
      lowA.Q.value = q0;
      const lowB = oc.createBiquadFilter();
      lowB.type = 'lowpass';
      lowB.frequency.value = a.labLowB.frequency.value;
      lowB.Q.value = q1;
      source.connect(lowA);
      lowA.connect(lowB);
      lowB.connect(oc.destination);
      source.start(0);
      const rendered = await oc.startRendering();
      const data = rendered.getChannelData(0);
      const magnitude = (frequency) => {
        let re = 0;
        let im = 0;
        for (let n = 0; n < data.length; n++) {
          const phase = 2 * Math.PI * frequency * n / sr;
          re += data[n] * Math.cos(phase);
          im -= data[n] * Math.sin(phase);
        }
        return 20 * Math.log10(Math.max(Math.hypot(re, im), 1e-12));
      };
      const fc = a.labLowA.frequency.value;
      return {
        q0,
        q1,
        fc,
        atFc: magnitude(fc),
        at4Fc: magnitude(fc * 4),
        at8Fc: magnitude(fc * 8)
      };
    });

    assert.ok(Math.abs(result.q0 - 20 * Math.log10(0.5411961001461969)) < 0.02);
    assert.ok(Math.abs(result.q1 - 20 * Math.log10(1.3065629648763766)) < 0.02);
    assert.ok(Math.abs(result.atFc + 3.0103) < 0.35, `fc deveria cair perto de -3 dB; veio ${result.atFc}`);
    const slope = result.at8Fc - result.at4Fc;
    assert.ok(Math.abs(slope + 24.2) < 1.2, `inclinação 4fc→8fc deveria ser ~24 dB/oct; veio ${slope}`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-3: resposta do motor bate com impulso/DFT (magnitude e fase)', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.setVolume(100);
      a.applyLabBand('full');
      a.applyRegionEQ('none', 0);
      a.setTestEQ(1000, 6, 1.4);
      a.applyCompareMode('B');
      await a.recalibrate();
      await new Promise((resolve) => setTimeout(resolve, 450));

      const sr = a.ctx.sampleRate;
      const oc = new OfflineAudioContext(1, sr, sr);
      const impulse = oc.createBuffer(1, sr, sr);
      impulse.getChannelData(0)[0] = 1;
      const source = oc.createBufferSource();
      source.buffer = impulse;
      const cloneFilter = (node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const chain = [
        cloneFilter(a.labLowA),
        cloneFilter(a.labLowB),
        cloneFilter(a.labHighA),
        cloneFilter(a.labHighB),
        oc.createGain(),
        cloneFilter(a.shelfLow),
        cloneFilter(a.midPeak),
        cloneFilter(a.shelfHigh),
        oc.createGain(),
        cloneFilter(a.testFilter),
        oc.createGain(),
        oc.createGain(),
        oc.createGain()
      ];
      chain[4].gain.value = a.labGain.gain.value;
      chain[8].gain.value = a.regionTrim.gain.value;
      chain[9].gain.value = a.eqGainDb;
      chain[10].gain.value = a.abTrimGainForB;
      chain[11].gain.value = a.trimGain.gain.value;
      chain[12].gain.value = a.masterGain.gain.value;
      let previous = source;
      for (const node of chain) {
        previous.connect(node);
        previous = node;
      }
      previous.connect(oc.destination);
      source.start(0);
      const rendered = await oc.startRendering();
      const data = rendered.getChannelData(0);
      const frequencies = [20, 31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
      const measuredMagnitude = [];
      const measuredPhase = [];
      for (const frequency of frequencies) {
        let re = 0;
        let im = 0;
        for (let n = 0; n < data.length; n++) {
          const phase = 2 * Math.PI * frequency * n / sr;
          re += data[n] * Math.cos(phase);
          im -= data[n] * Math.sin(phase);
        }
        measuredMagnitude.push(20 * Math.log10(Math.max(Math.hypot(re, im), 1e-12)));
        measuredPhase.push(Math.atan2(im, re));
      }
      const engineMagnitude = Array.from(a.getFrequencyResponse(frequencies));
      const enginePhase = Array.from(a.getPhaseResponse(frequencies));
      let maxMagnitudeError = 0;
      let maxPhaseError = 0;
      for (let i = 0; i < frequencies.length; i++) {
        maxMagnitudeError = Math.max(maxMagnitudeError, Math.abs(engineMagnitude[i] - measuredMagnitude[i]));
        let difference = enginePhase[i] - measuredPhase[i];
        while (difference > Math.PI) difference -= 2 * Math.PI;
        while (difference < -Math.PI) difference += 2 * Math.PI;
        maxPhaseError = Math.max(maxPhaseError, Math.abs(difference));
      }
      return { maxMagnitudeError, maxPhaseError };
    });

    assert.ok(result.maxMagnitudeError <= 0.2, `erro max de magnitude ${result.maxMagnitudeError}`);
    assert.ok(result.maxPhaseError <= 0.05, `erro max de fase ${result.maxPhaseError} rad`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-3: frequência é limitada a Nyquist e entradas inválidas não geram NaN', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(() => {
      const a = window.rubaAudio;
      a.setTestEQ(999999, 6, 1.4);
      const limited = a.eqFreq;
      const nyquistLimit = a.ctx.sampleRate * 0.49;
      a.setTestEQ(1000, NaN, NaN);
      const invalidGain = a.eqGainDb;
      const invalidQ = a.eqQ;
      const response = a.getFrequencyResponse([20, 1000, 16000]);
      a.setTestEQ(1000, 6, 1.4);
      return {
        limited,
        nyquistLimit,
        invalidGain,
        invalidQ,
        response: Array.from(response),
        badResponse: a.getFrequencyResponse([NaN, 1000])
      };
    });
    assert.ok(result.limited <= result.nyquistLimit + 1e-6);
    assert.ok(Number.isFinite(result.invalidGain));
    assert.ok(Number.isFinite(result.invalidQ));
    assert.ok(result.response.every(Number.isFinite));
    assert.equal(result.badResponse, null);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-3: o gráfico da UI consome a resposta real do motor', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await page.locator('[data-guess-dir]').first().click();
    await page.locator('#checkAnswerBtn').click();
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      const a = window.rubaAudio;
      const original = a.getFrequencyResponse.bind(a);
      window.__graphCalls = 0;
      a.getFrequencyResponse = (freqs) => {
        window.__graphCalls += 1;
        return original(freqs);
      };
    });
    await page.locator('[data-ab="A"]').click();
    await page.waitForTimeout(100);
    const calls = await page.evaluate(() => window.__graphCalls);
    assert.ok(calls >= 1, 'drawEqGraph deve chamar getFrequencyResponse do motor');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});
