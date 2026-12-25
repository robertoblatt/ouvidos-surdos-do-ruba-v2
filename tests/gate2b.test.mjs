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

async function openLab(browserInstance, base) {
  const opened = await openApp(browserInstance, base, '#/laboratorio');
  await opened.page.waitForFunction(() => {
    const a = window.rubaAudio;
    return a && a.labMode === true && a.sourceAnalysis;
  }, { timeout: 30000 });
  return opened;
}

test('Gate 2B1: Laboratório é o item 3, sai do Carnaval e Praticar sai do menu', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/');
  try {
    await page.waitForFunction(() => document.body.textContent.includes('1.1 a 1.5'), { timeout: 15000 });
    const menu = await page.evaluate(() => ({
      items: [...document.querySelectorAll('.side-nav .nav-item')].map((a) => a.textContent.trim()),
      hasPraticar: Boolean(document.querySelector('.side-nav .nav-group-label')),
      trail: document.body.textContent.includes('1.1 a 1.5'),
      old16: document.body.textContent.includes('1.6 Laboratório'),
      labModule: document.body.textContent.includes('3. Laboratório Sonoro EQ. Paramétrico')
    }));
    assert.deepEqual(menu.items, [
      'Início',
      '1. Carnaval de Frequências',
      '2. Teste de Frequências',
      '3. Laboratório Sonoro EQ. Paramétrico',
      '4. Equalização & Alvos',
      '5. Teoria musical'
    ]);
    assert.equal(menu.hasPraticar, false);
    assert.equal(menu.trail, true);
    assert.equal(menu.old16, false);
    assert.equal(menu.labModule, true);

    await page.locator('a[data-route="#/percepcao"]').click();
    await page.waitForFunction(() => Boolean(document.querySelector('#pratica-audio')), { timeout: 15000 });
    const practice = await page.evaluate(() => ({
      labCard: Boolean(document.querySelector('#pratica-16')),
      topLink: Boolean(document.querySelector('#openLabTopBtn')),
      text16: document.body.textContent.includes('1.6 Laboratório')
    }));
    assert.equal(practice.labCard, false);
    assert.equal(practice.topLink, false);
    assert.equal(practice.text16, false);

    await page.locator('a[data-route="#/laboratorio"]').click();
    await page.waitForFunction(() => location.hash === '#/laboratorio'
      && window.rubaAudio?.labMode === true, { timeout: 30000 });
    assert.equal(await page.locator('h1').textContent(), 'Laboratório Sonoro');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2B1: dez bandas livres, teto combinado, curva real, bypass e reset', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    await page.waitForTimeout(120);
    const initial = await page.evaluate(() => ({
      nodes: window.rubaAudio.labEqNodes.length,
      chips: document.querySelectorAll('[data-lab-band]').length,
      bands: window.rubaAudio.labEqBands.length
    }));
    assert.equal(initial.nodes, 10);
    assert.equal(initial.chips, 10);
    assert.equal(initial.bands, 10);

    await page.locator('[data-lab-band="5"]').click();
    await page.locator('#labAdvanced').check();
    await page.locator('#labGainNumber').fill('12');
    await page.locator('#labGainNumber').dispatchEvent('change');
    await page.waitForTimeout(150);
    const one = await page.evaluate(() => ({
      gain: window.rubaAudio.labEqBands[5].gainDb,
      max: window.rubaAudio.getLabEqMaxBoost(window.rubaAudio.labEqBands, false),
      warning: document.querySelector('#labWarning').textContent
    }));
    assert.equal(one.gain, 12);
    assert.ok(one.max.maxDb <= 12.01);
    assert.equal(one.warning, '');

    // A segunda banda tenta ultrapassar o teto combinado. A primeira deve sobreviver.
    await page.locator('[data-lab-band="6"]').click();
    await page.locator('#labGainNumber').fill('6');
    await page.locator('#labGainNumber').dispatchEvent('change');
    await page.waitForTimeout(150);
    const capped = await page.evaluate(() => ({
      first: window.rubaAudio.labEqBands[5].gainDb,
      second: window.rubaAudio.labEqBands[6].gainDb,
      warning: document.querySelector('#labWarning').textContent,
      inputValue: document.querySelector('#labGainNumber').value
    }));
    assert.equal(capped.first, 12);
    assert.equal(capped.second, 0);
    assert.match(capped.warning, /Teto combinado de \+12 dB/);
    assert.match(capped.warning, /1,0 kHz/);
    assert.equal(capped.inputValue, '0');

    const curve = await page.evaluate(() => {
      const a = window.rubaAudio;
      const freqs = [];
      for (let i = 0; i < 160; i++) freqs.push(20 * Math.pow(1000, i / 159));
      const actual = a.getLabEqResponse(freqs);
      const preview = a.previewLabEqResponse(a.labEqBands, false, freqs);
      let maxError = 0;
      for (let i = 0; i < freqs.length; i++) maxError = Math.max(maxError, Math.abs(actual[i] - preview[i]));
      return { maxError, pointDb: actual[Math.floor(freqs.length * 0.75)] };
    });
    assert.ok(curve.maxError < 0.05, `curva real divergiu do preview: ${curve.maxError}`);

    await page.locator('#labBypass').check();
    await page.waitForTimeout(120);
    const bypass = await page.evaluate(() => window.rubaAudio.getLabEqResponse([20, 100, 1000, 10000, 20000]));
    assert.ok(Math.max(...Array.from(bypass).map(Math.abs)) < 1e-6);
    await page.locator('#labBypass').uncheck();

    await page.locator('#labResetAll').click();
    await page.waitForTimeout(120);
    const reset = await page.evaluate(() => window.rubaAudio.labEqBands.map((band) => band.gainDb));
    assert.deepEqual(reset, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

    await page.locator('[data-lab-band="5"]').click();
    await page.locator('#labFreqNumber').fill('25000');
    await page.locator('#labFreqNumber').dispatchEvent('change');
    await page.waitForTimeout(120);
    const invalid = await page.evaluate(() => ({
      freq: window.rubaAudio.labEqBands[5].freq,
      warning: document.querySelector('#labWarning').textContent
    }));
    assert.equal(invalid.freq, 1000);
    assert.match(invalid.warning, /Frequência central fora/);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2B1: audição livre continua, A/B aguarda, perfil persiste', { timeout: 180000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    await page.waitForTimeout(120);
    const initial = await page.evaluate(() => ({
      compare: window.rubaAudio.compareMode,
      aActive: document.querySelector('[data-lab-ab="A"]').classList.contains('is-active'),
      trim: window.rubaAudio.labStaticTrimBase,
      master: window.rubaAudio.masterGain.gain.value,
      aText: document.querySelector('[data-lab-ab="A"]').textContent,
      bText: document.querySelector('[data-lab-ab="B"]').textContent
    }));
    assert.equal(initial.compare, 'A', 'o Laboratório deve iniciar em A original');
    assert.equal(initial.aActive, true);
    assert.ok(initial.trim > 1, 'EQ neutro não deve carregar corte permanente de +12 dB');
    assert.ok(initial.master > 0.6, 'a curva de volume do laboratório deve entregar nível útil em 50%');
    assert.match(initial.aText, /A · Original/);
    assert.match(initial.aText, /Áudio sem sua equalização\./);
    assert.match(initial.bText, /B · Experimente sua equalização/);
    assert.match(initial.bText, /Equalize a faixa ao seu gosto e compare suas escolhas com o áudio original\./);

    await page.locator('#labPlayToggleBtn').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);
    await page.locator('[data-lab-band="5"]').click();
    await page.locator('#labGainNumber').fill('6');
    await page.locator('#labGainNumber').dispatchEvent('change');
    await page.waitForFunction(() => {
      const a = document.querySelector('[data-lab-ab="A"]');
      const b = document.querySelector('[data-lab-ab="B"]');
      return a && b && !a.disabled && b.disabled;
    }, { timeout: 5000 });
    const pending = await page.evaluate(() => ({
      playing: window.rubaAudio.isPlaying,
      aDisabled: document.querySelector('[data-lab-ab="A"]').disabled,
      bDisabled: document.querySelector('[data-lab-ab="B"]').disabled,
      compare: window.rubaAudio.compareMode,
      trim: window.rubaAudio.labStaticTrimBase,
      status: document.querySelector('#labAbStatus').textContent
    }));
    assert.equal(pending.playing, true, 'a audição livre não pode parar durante a calibração do B');
    assert.equal(pending.aDisabled, false, 'A original fica disponível de imediato');
    assert.equal(pending.bDisabled, true);
    assert.equal(pending.compare, 'A', 'a preparação do B não deve forçar B');
    assert.ok(pending.trim < initial.trim, 'a curva atual deve orientar o trim, não o teto fixo de +12 dB');
    assert.match(pending.status, /Calibrando/);

    await page.waitForFunction(() => {
      const buttons = [...document.querySelectorAll('[data-lab-ab]')];
      return buttons.length === 2 && buttons.every((button) => !button.disabled);
    }, { timeout: 30000 });
    const ready = await page.evaluate(() => ({
      status: document.querySelector('#labAbStatus').textContent,
      gain: window.rubaAudio.abTrimGainForB,
      playing: window.rubaAudio.isPlaying
    }));
    assert.equal(ready.playing, true);
    assert.match(ready.status, /pronta/);
    assert.ok(ready.gain > 0);

    await page.locator('#labProfileName').fill('Perfil 2B1');
    await page.locator('[data-lab-profile-action="save"]').click();
    await page.waitForTimeout(150);
    const saved = await page.evaluate(() => ({
      storage: JSON.parse(localStorage.getItem('ruba_lab_profiles_v1') || '[]'),
      status: document.querySelector('#labProfileStatus').textContent
    }));
    assert.equal(saved.storage.length, 1);
    assert.equal(saved.storage[0].version, 1);
    assert.equal(saved.storage[0].bands.length, 10);
    assert.equal(saved.storage[0].name, 'Perfil 2B1');
    assert.equal(saved.status, 'Perfil salvo');

    await page.reload();
    await page.waitForFunction(() => window.rubaAudio?.labMode === true, { timeout: 30000 });
    await page.waitForTimeout(300);
    const restored = await page.evaluate(() => ({
      name: document.querySelector('#labProfileName').value,
      gain: window.rubaAudio.labEqBands[5].gainDb,
      options: document.querySelector('#labProfileSelect').options.length
    }));
    assert.equal(restored.name, 'Perfil 2B1');
    assert.equal(restored.gain, 6);
    assert.ok(restored.options >= 2);

    // Bypass individual e reset individual devem alterar o audio e o estado.
    await page.locator('[data-lab-band="5"]').click();
    await page.locator('#labBandEnabled').uncheck();
    await page.waitForTimeout(100);
    const bypassed = await page.evaluate(() => window.rubaAudio.labEqBands[5].enabled);
    assert.equal(bypassed, false);
    await page.locator('#labResetBand').click();
    await page.waitForTimeout(100);
    const resetBand = await page.evaluate(() => ({ enabled: window.rubaAudio.labEqBands[5].enabled, gain: window.rubaAudio.labEqBands[5].gainDb }));
    assert.equal(resetBand.enabled, true);
    assert.equal(resetBand.gain, 0);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2B1: headroom estático no pior caso +12 dB com fonte 0 dBFS', { timeout: 180000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.setVolume(100);
      const sr = a.ctx.sampleRate;
      const buffer = a.ctx.createBuffer(2, sr * 2, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.max(-1, Math.min(1,
            0.9 * Math.sin(2 * Math.PI * 997 * i / sr) + 0.25 * Math.sin(2 * Math.PI * 12000 * i / sr)));
        }
      }
      a.audioBuffer = buffer;
      a.sourceType = 'buffer';
      a.audioBufferId = 9182736;
      a.sourceAnalysisCache.clear();
      a.sourceAnalysisPromise = null;
      const bands = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
        .map((freq, index) => ({ id: index + 1, freq, gainDb: index === 5 ? 12 : 0, q: 1.4, enabled: true }));
      a.applyLabEq(bands, false, true);
      const lab = await a.enterLabMode();
      const config = {
        labBand: 'full',
        regionEq: { region: 'none', gainDb: 0 },
        eqFreq: 1000,
        eqGainDb: 0,
        eqQ: 1.4,
        labEq: bands,
        labEqBypass: false
      };
      const cal = await a.prefetchTrial(config);
      a.setLabAbTrim(cal.abTrimGainForB);
      await new Promise((resolve) => setTimeout(resolve, 600));
      const clone = (oc, node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const osr = sr * 4;
      const oc = new OfflineAudioContext(2, sr * 2 * 4, osr);
      const source = oc.createBufferSource();
      source.buffer = buffer;
      const common = [
        clone(oc, a.labLowA), clone(oc, a.labLowB), clone(oc, a.labHighA), clone(oc, a.labHighB),
        oc.createGain(), clone(oc, a.shelfLow), clone(oc, a.midPeak), clone(oc, a.shelfHigh), oc.createGain()
      ];
      common[4].gain.value = a.labGain.gain.value;
      common[8].gain.value = a.regionTrim.gain.value;
      let previous = source;
      for (const node of common) { previous.connect(node); previous = node; }
      const afterCommon = common[common.length - 1];
      const test = clone(oc, a.testFilter);
      const eqNodes = a.labEqNodes.map((node) => clone(oc, node));
      const ab = oc.createGain();
      const bGain = oc.createGain();
      const aGain = oc.createGain();
      const trim = oc.createGain();
      const master = oc.createGain();
      ab.gain.value = a.abTrimGainForB;
      bGain.gain.value = 1;
      aGain.gain.value = 0;
      trim.gain.value = a.trimGainLevel;
      master.gain.value = a.masterGain.gain.value;
      afterCommon.connect(aGain);
      aGain.connect(trim);
      afterCommon.connect(test);
      previous = test;
      for (const node of eqNodes) { previous.connect(node); previous = node; }
      previous.connect(ab);
      ab.connect(bGain);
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
      return {
        peak,
        trim: a.labStaticTrim,
        abTrim: a.abTrimGainForB,
        cap: a.getLabEqMaxBoost(bands, false),
        frames: cal.framesAnalyzed,
        bufferFrames: buffer.length
      };
    });
    assert.equal(result.frames, result.bufferFrames);
    assert.ok(result.cap.maxDb <= 12.01);
    assert.ok(result.trim > 0 && result.trim <= 1);
    assert.ok(20 * Math.log10(result.peak) <= -1, `headroom do Laboratório: ${20 * Math.log10(result.peak)} dBTP`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2B1: headroom do Laboratório em fonte real (piano) com +12 dB', { timeout: 180000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    await page.locator('[data-src="piano"]').click();
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.sourceType === 'buffer' && a.labMode === true
        && a.sourceAnalysis && a.sourceAnalysis.frames > 100000;
    }, { timeout: 60000 });
    await page.waitForFunction(() => {
      const buttons = [...document.querySelectorAll('[data-lab-ab]')];
      return buttons.length === 2 && buttons.every((button) => !button.disabled);
    }, { timeout: 60000 });

    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      a.setVolume(100);
      const sr = a.ctx.sampleRate;
      const buffer = a.audioBuffer;
      const bands = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
        .map((freq, index) => ({ id: index + 1, freq, gainDb: index === 5 ? 12 : 0, q: 1.4, enabled: true }));
      a.applyLabEq(bands, false, true);
      await a.enterLabMode();
      const config = {
        labBand: 'full', regionEq: { region: 'none', gainDb: 0 },
        eqFreq: 1000, eqGainDb: 0, eqQ: 1.4, labEq: bands, labEqBypass: false
      };
      const cal = await a.prefetchTrial(config);
      a.setLabAbTrim(cal.abTrimGainForB);
      await new Promise((resolve) => setTimeout(resolve, 600));
      const clone = (oc, node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const osr = sr * 4;
      const oc = new OfflineAudioContext(2, Math.floor(buffer.length * 4), osr);
      const source = oc.createBufferSource();
      source.buffer = buffer;
      const common = [
        clone(oc, a.labLowA), clone(oc, a.labLowB), clone(oc, a.labHighA), clone(oc, a.labHighB),
        oc.createGain(), clone(oc, a.shelfLow), clone(oc, a.midPeak), clone(oc, a.shelfHigh), oc.createGain()
      ];
      common[4].gain.value = a.labGain.gain.value;
      common[8].gain.value = a.regionTrim.gain.value;
      let previous = source;
      for (const node of common) { previous.connect(node); previous = node; }
      const afterCommon = common[common.length - 1];
      const test = clone(oc, a.testFilter);
      const eqNodes = a.labEqNodes.map((node) => clone(oc, node));
      const ab = oc.createGain();
      const bGain = oc.createGain();
      const trim = oc.createGain();
      const master = oc.createGain();
      ab.gain.value = a.abTrimGainForB;
      bGain.gain.value = 1;
      trim.gain.value = a.trimGainLevel;
      master.gain.value = a.masterGain.gain.value;
      afterCommon.connect(test);
      previous = test;
      for (const node of eqNodes) { previous.connect(node); previous = node; }
      previous.connect(ab);
      ab.connect(bGain);
      bGain.connect(trim);
      trim.connect(master);
      master.connect(oc.destination);
      source.start(0);
      const rendered = await oc.startRendering();
      let truePeak4x = 0;
      for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
        const data = rendered.getChannelData(ch);
        for (let i = 0; i < data.length; i++) truePeak4x = Math.max(truePeak4x, Math.abs(data[i]));
      }
      return {
        truePeak4x,
        trim: a.labStaticTrim,
        abTrim: a.abTrimGainForB,
        cap: a.getLabEqMaxBoost(bands, false),
        frames: cal.framesAnalyzed,
        bufferFrames: buffer.length
      };
    });
    assert.equal(result.frames, result.bufferFrames);
    assert.ok(result.cap.maxDb <= 12.01);
    assert.ok(20 * Math.log10(result.truePeak4x) <= -1, `headroom do Laboratório em piano: ${20 * Math.log10(result.truePeak4x)} dBTP`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2B1: A/B neutro com dez bandas em 0 dB soa equivalente', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.setVolume(100);
      a.applyLabEq(a.labEqBands.map((band) => ({ ...band, gainDb: 0, enabled: true })), false, true);
      a.setLabAbTrim(1);
      await new Promise((resolve) => setTimeout(resolve, 80));
      const sr = a.ctx.sampleRate;
      const buffer = a.pinkBuffer || a.getAnalysisBuffer();
      const clone = (oc, node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const makeCommon = (oc) => {
        const nodes = [
          clone(oc, a.labLowA), clone(oc, a.labLowB), clone(oc, a.labHighA), clone(oc, a.labHighB),
          oc.createGain(), clone(oc, a.shelfLow), clone(oc, a.midPeak), clone(oc, a.shelfHigh), oc.createGain()
        ];
        nodes[4].gain.value = a.labGain.gain.value;
        nodes[8].gain.value = a.regionTrim.gain.value;
        return nodes;
      };
      const render = async (isB) => {
        const oc = new OfflineAudioContext(2, sr * 2, sr);
        const source = oc.createBufferSource();
        source.buffer = buffer;
        const common = makeCommon(oc);
        let previous = source;
        for (const node of common) { previous.connect(node); previous = node; }
        const afterCommon = common[common.length - 1];
        const trim = oc.createGain();
        const master = oc.createGain();
        trim.gain.value = a.labStaticTrim;
        master.gain.value = a.masterGain.gain.value;
        if (isB) {
          const test = clone(oc, a.testFilter);
          const eq = a.labEqNodes.map((node) => clone(oc, node));
          const ab = oc.createGain();
          ab.gain.value = a.labEqAbTrim;
          previous = test;
          afterCommon.connect(test);
          for (const node of eq) { previous.connect(node); previous = node; }
          previous.connect(ab);
          ab.connect(trim);
        } else {
          afterCommon.connect(trim);
        }
        trim.connect(master);
        master.connect(oc.destination);
        source.start(0);
        const rendered = await oc.startRendering();
        return rendered.getChannelData(0);
      };
      const aData = await render(false);
      const bData = await render(true);
      let maxDiff = 0;
      for (let i = 0; i < aData.length; i++) maxDiff = Math.max(maxDiff, Math.abs(aData[i] - bData[i]));
      return {
        maxDiff,
        abTrim: a.labEqAbTrim,
        testGain: a.testFilter.gain.value,
        bands: a.labEqBands.map((band) => band.gainDb)
      };
    });
    assert.equal(result.abTrim, 1);
    assert.equal(result.testGain, 0);
    assert.deepEqual(result.bands, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.ok(result.maxDiff < 2e-3, `A/B neutro divergiu: ${result.maxDiff}`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2B1: transições do Laboratório nos três modos sem reiniciar a música', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    await page.locator('#labPlayToggleBtn').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);
    await page.waitForFunction(() => {
      const b = document.querySelector('[data-lab-ab="B"]');
      return Boolean(b && !b.disabled);
    }, { timeout: 30000 });
    const baseDuration = await page.evaluate(() => window.rubaAudio.transitionDuration);
    assert.ok(baseDuration >= 0.5 && baseDuration <= 0.8, `duração de transição fora da faixa: ${baseDuration}`);
    await page.evaluate(() => {
      window.__labSource = window.rubaAudio.sourceNode;
      window.__labPlayToken = window.rubaAudio.playToken;
      window.rubaAudio.transitionDuration = 2;
    });
    const sourceUnchanged = async () => {
      const value = await page.evaluate(() => ({
        sameSource: window.rubaAudio.sourceNode === window.__labSource,
        sameToken: window.rubaAudio.playToken === window.__labPlayToken,
        playing: window.rubaAudio.isPlaying
      }));
      assert.equal(value.sameSource, true, 'A/B não deve recriar a fonte');
      assert.equal(value.sameToken, true, 'A/B não deve reiniciar a reprodução');
      assert.equal(value.playing, true);
    };
    const settle = async (target) => {
      await page.evaluate(() => { window.rubaAudio.transitionDuration = 0.01; });
      await page.locator(`[data-lab-ab="${target}"]`).click();
      await page.waitForTimeout(250);
    };
    const startLong = async (target) => {
      await page.evaluate(() => { window.rubaAudio.transitionDuration = 2; });
      await page.locator(`[data-lab-ab="${target}"]`).click();
    };

    await page.locator('[data-transition-mode="crossfade"]').click();
    await settle('A');
    await startLong('B');
    await page.waitForTimeout(200);
    let g = await page.evaluate(() => ({ a: window.rubaAudio.branchAGain.gain.value, b: window.rubaAudio.branchBGain.gain.value }));
    assert.ok(g.a > 0.02 && g.a < 0.98 && g.b > 0.02 && g.b < 0.98);
    await sourceUnchanged();
    await settle('B');

    await page.locator('[data-transition-mode="fade"]').click();
    await settle('A');
    await startLong('B');
    await page.waitForTimeout(1100);
    g = await page.evaluate(() => ({ a: window.rubaAudio.branchAGain.gain.value, b: window.rubaAudio.branchBGain.gain.value }));
    assert.ok(g.a < 0.08 && g.b < 0.08, 'fade deve passar pelo silêncio');
    await sourceUnchanged();
    await settle('B');

    await page.locator('[data-transition-mode="crossfade"]').click();
    await startLong('B');
    await page.waitForTimeout(150);
    await page.locator('[data-lab-ab="A"]').click();
    await page.waitForTimeout(80);
    g = await page.evaluate(() => ({ a: window.rubaAudio.branchAGain.gain.value, b: window.rubaAudio.branchBGain.gain.value }));
    assert.ok(g.a > 0 && g.b > 0, 'alternância rápida deve ser cancelada sem corte rígido');
    await sourceUnchanged();
    await settle('A');

    await page.locator('[data-transition-mode="direct"]').click();
    await page.locator('[data-lab-ab="B"]').click();
    await page.waitForTimeout(120);
    g = await page.evaluate(() => ({ a: window.rubaAudio.branchAGain.gain.value, b: window.rubaAudio.branchBGain.gain.value }));
    assert.ok(g.a < 0.05 && g.b > 0.95, 'direta deve trocar imediatamente');
    await sourceUnchanged();
    await page.locator('[data-lab-ab="A"]').click();
    await page.waitForTimeout(120);
    await sourceUnchanged();
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2B1: painel ANÁLISE e cartões não vazam no mobile', { timeout: 90000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.locator('details').evaluate((details) => { details.open = true; });
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(() => {
      const out = [];
      const selector = '.lab-analysis-card, .lab-analysis-card *, .lab-eq-card, .lab-eq-card *, .lab-q-card, .lab-q-card *, .lab-profiles-card, .lab-profiles-card *, .lab-export-card, .lab-export-card *';
      for (const element of document.querySelectorAll(selector)) {
        if (element.closest('.lab-band-list')) continue;
        if (element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1) {
          out.push({
            tag: element.tagName,
            id: element.id,
            className: String(element.className || '').slice(0, 60),
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth
          });
        }
      }
      return { out, pageOverflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
    });
    assert.deepEqual(overflow.out, [], 'há conteúdo vazando para fora dos cartões');
    assert.equal(overflow.pageOverflow, false);
    assert.equal(await page.locator('.lab-carnival-mark').count(), 1);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2B2: exportação JSON/texto/APO e importação validada', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    await page.locator('[data-lab-band="5"]').click();
    await page.locator('#labGainNumber').fill('6');
    await page.locator('#labGainNumber').dispatchEvent('change');
    await page.locator('#labProfileName').fill('Exportável');
    await page.locator('[data-lab-profile-action="save"]').click();
    await page.waitForTimeout(120);

    await page.locator('[data-lab-export="json"]').click();
    const jsonText = await page.locator('#labExportPreview').textContent();
    const parsed = JSON.parse(jsonText);
    assert.equal(parsed.format, 'ruba-lab-eq');
    assert.equal(parsed.version, 1);
    assert.equal(parsed.name, 'Exportável');
    assert.equal(parsed.bands.length, 10);
    assert.equal(parsed.bands[5].gainDb, 6);

    await page.locator('[data-lab-export="text"]').click();
    const text = await page.locator('#labExportPreview').textContent();
    assert.match(text, /Banda \| Fc \(Hz\) \| Gain \(dB\) \| Q \| Bypass/);
    assert.equal(text.split('\n').length, 12);

    await page.locator('[data-lab-export="apo"]').click();
    const apo = await page.locator('#labExportPreview').textContent();
    assert.match(apo, /^Preamp:/);
    assert.match(apo, /Filter 1: ON PK Fc 31\.5 Hz/);
    assert.match(apo, /Filter 10: ON PK Fc 16000 Hz/);
    assert.match(apo, /Filter 6: ON PK Fc 1000 Hz Gain 6\.0 dB Q 1\.400/);

    const imported = {
      format: 'ruba-lab-eq', version: 1, name: 'Importado', bypass: false, advanced: true,
      bands: [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]
        .map((freq, index) => ({ freq, gainDb: index === 4 ? 3 : 0, q: 1.4, enabled: true }))
    };
    await page.locator('#labImportInput').setInputFiles({
      name: 'import.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(imported))
    });
    await page.waitForFunction(() => document.querySelector('#labProfileName')?.value === 'Importado');
    const state = await page.evaluate(() => ({
      name: document.querySelector('#labProfileName').value,
      gain: window.rubaAudio.labEqBands[4].gainDb,
      profiles: JSON.parse(localStorage.getItem('ruba_lab_profiles_v1') || '[]').map((p) => p.name),
      note: document.body.textContent.includes('Poweramp Equalizer e Wavelet') && document.body.textContent.includes('não foi comprovada')
    }));
    assert.equal(state.name, 'Importado');
    assert.equal(state.gain, 3);
    assert.ok(state.profiles.includes('Importado'));
    assert.equal(state.note, true);

    // Importação inválida não corrompe os perfis.
    await page.locator('#labImportInput').setInputFiles({
      name: 'invalid.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"version":1,"bands":"nope"}')
    });
    await page.waitForTimeout(200);
    const afterInvalid = await page.evaluate(() => ({
      warning: document.querySelector('#labWarning').textContent,
      profiles: JSON.parse(localStorage.getItem('ruba_lab_profiles_v1') || '[]').length
    }));
    assert.match(afterInvalid.warning, /Importa[cç][aã]o rejeitada/);
    assert.ok(afterInvalid.profiles >= 2);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('Gate 2C: métricas reais, true peak estimado e correlação mono/estéreo', { timeout: 180000 }, async () => {
  const { context, page, pageErrors } = await openLab(browser, baseUrl);
  try {
    await page.locator('#labPlayToggleBtn').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);
    await page.waitForTimeout(350);
    const mono = await page.evaluate(() => ({
      correlation: document.querySelector('#labMeterCorr').textContent,
      sample: document.querySelector('#labMeterSample').textContent,
      truePeak: document.querySelector('#labMeterTrue').textContent,
      rms: document.querySelector('#labMeterRms').textContent,
      clip: document.querySelector('#labMeterClip').textContent,
      headroom: document.querySelector('#labMeterHeadroom').textContent,
      pre: document.querySelector('#labMeterPre').textContent,
      noLufs: document.body.textContent.includes('LUFS integrado/momentâneo ao vivo não é exibido')
    }));
    assert.equal(mono.correlation, 'não aplicável');
    assert.match(mono.sample, /dBFS/);
    assert.match(mono.truePeak, /dBTP \(est\.\)/);
    assert.match(mono.rms, /dBFS/);
    assert.equal(mono.clip, 'não');
    assert.match(mono.headroom, /dB/);
    assert.match(mono.pre, /frames/);
    assert.equal(mono.noLufs, true);

    await page.locator('[data-src="jazz"]').click();
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.sourceType === 'buffer' && a.labMode === true && a.sourceAnalysis?.channelsAnalyzed === 2;
    }, { timeout: 60000 });
    const alreadyPlaying = await page.evaluate(() => window.rubaAudio.isPlaying);
    if (!alreadyPlaying) {
      await page.locator('#labPlayToggleBtn').click();
    }
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);
    await page.waitForTimeout(500);
    const stereo = await page.evaluate(() => ({
      correlation: document.querySelector('#labMeterCorr').textContent,
      pre: document.querySelector('#labMeterPre').textContent,
      live: window.rubaAudio.getLiveMetrics()
    }));
    assert.notEqual(stereo.correlation, 'não aplicável');
    assert.ok(Number.isFinite(Number(stereo.correlation.replace(',', '.'))));
    assert.match(stereo.pre, /frames/);
    assert.ok(stereo.live.samplePeak >= 0);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});
