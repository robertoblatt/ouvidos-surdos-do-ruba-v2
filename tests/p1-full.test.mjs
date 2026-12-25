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

test('P1-A: fonte longa, pico tardio, análise integral e UI responsiva', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      const sr = a.ctx.sampleRate;
      const buffer = a.ctx.createBuffer(2, Math.floor(sr * 164), sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        data.fill(0);
        const start = Math.floor(sr * 160);
        for (let i = 0; i < sr * 2; i++) {
          data[start + i] = 0.9 * Math.sin(2 * Math.PI * 12000 * i / sr + 0.37);
        }
      }
      const first2Peak = Math.max(...Array.from(buffer.getChannelData(0).subarray(0, sr * 2)).map(Math.abs));

      a.audioBuffer = buffer;
      a.sourceType = 'buffer';
      a.audioBufferId = 24681357;
      a.sourceAnalysisCache.clear();
      a.sourceAnalysisPromise = null;
      a.calibrationCache.clear();
      a.calibrationSignature = '';

      let running = true;
      let last = performance.now();
      let maxGap = 0;
      let ticks = 0;
      const loop = (now) => {
        if (!running) return;
        maxGap = Math.max(maxGap, now - last);
        last = now;
        ticks++;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);

      const startedAt = performance.now();
      const analysis = await a.ensureSourceAnalysis();
      const elapsed = performance.now() - startedAt;
      const cachedAt = performance.now();
      const repeated = await a.ensureSourceAnalysis();
      const cacheMs = performance.now() - cachedAt;
      running = false;

      return {
        elapsed,
        cacheMs,
        maxGap,
        ticks,
        frames: analysis.frames,
        bufferFrames: buffer.length,
        first2Peak,
        samplePeak: analysis.samplePeak,
        truePeak: analysis.truePeak,
        method: analysis.loudness.method,
        integratedLufs: analysis.loudness.integratedLufs,
        blockCount: analysis.loudness.blockCount,
        repeatedFrames: repeated.frames
      };
    });

    assert.equal(result.frames, result.bufferFrames, 'a análise deve cobrir o arquivo inteiro');
    assert.equal(result.repeatedFrames, result.frames);
    assert.equal(result.first2Peak, 0, 'o pico tardio está fora dos primeiros 2 s');
    assert.ok(result.samplePeak > 0.1, 'o pico de amostra deve incluir o trecho tardio');
    assert.ok(result.truePeak >= result.samplePeak);
    assert.equal(result.method, 'bs1770-4-gated');
    assert.equal(result.blockCount, 39);
    assert.ok(Number.isFinite(result.integratedLufs));
    assert.ok(result.elapsed > 100, 'a fonte longa deve ser processada');
    assert.ok(result.cacheMs < 100, 'a segunda consulta deve vir do cache por audioBufferId');
    assert.ok(result.ticks >= 10, 'a UI deve continuar pintando durante a análise');
    assert.ok(result.maxGap < 120, `maior intervalo de rAF: ${result.maxGap.toFixed(1)} ms`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-B: calibração final, invalidação e bloqueio de respostas', { timeout: 180000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.calibrationReady && !a.calibrationPending;
    });

    await page.locator('[data-src="rock"]').click();
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.sourceType === 'buffer' && a.calibrationPending;
    });
    const whilePending = await page.evaluate(() => ({
      checkDisabled: document.querySelector('#checkAnswerBtn').disabled,
      playDisabled: document.querySelector('#playToggleBtn').disabled,
      abADisabled: document.querySelector('[data-ab="A"]').disabled,
      abBDisabled: document.querySelector('[data-ab="B"]').disabled,
      pending: window.rubaAudio.calibrationPending,
      ready: window.rubaAudio.calibrationReady
    }));
    assert.equal(whilePending.pending, true);
    assert.equal(whilePending.ready, false);
    assert.equal(whilePending.checkDisabled, true, 'não pode responder durante a calibração');
    assert.equal(whilePending.playDisabled, true, 'não pode tocar durante a calibração');
    assert.equal(whilePending.abADisabled, true, 'não pode alternar A/B durante a calibração');
    assert.equal(whilePending.abBDisabled, true, 'não pode alternar A/B durante a calibração');

    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.calibrationReady && !a.calibrationPending;
    });
    const ready = await page.evaluate(() => ({
      checkDisabled: document.querySelector('#checkAnswerBtn').disabled,
      playDisabled: document.querySelector('#playToggleBtn').disabled,
      abBDisabled: document.querySelector('[data-ab="B"]').disabled,
      ready: window.rubaAudio.calibrationReady
    }));
    assert.equal(ready.ready, true);
    assert.equal(ready.checkDisabled, false);
    assert.equal(ready.playDisabled, false);
    assert.equal(ready.abBDisabled, false);

    await page.locator('[data-src="pink"]').click();
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.calibrationReady && !a.calibrationPending;
    });

    const targetResult = await page.evaluate(async () => {
      const a = window.rubaAudio;
      const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      a.applyLabBand('low');
      a.applyRegionEQ('high', 6);
      a.setTestEQ(1000, 6, 1.4);
      a.calibrationCache.clear();
      a.calibrationSignature = '';
      const pendingPromise = a.recalibrate();
      const warning = { pending: a.calibrationPending, ready: a.calibrationReady };
      await pendingPromise;
      const first = {
        abTrim: a.abTrimGainForB,
        trim: a.trimGainLevel,
        signature: a.calibration.signature
      };

      await wait(600);
      a.calibrationCache.clear();
      a.calibrationSignature = '';
      await a.recalibrate();
      const second = {
        abTrim: a.abTrimGainForB,
        trim: a.trimGainLevel,
        signature: a.calibration.signature
      };

      a.applyLabBand('full');
      a.applyRegionEQ('none', 0);
      a.setTestEQ(4000, 6, 1.4);
      a.calibrationCache.clear();
      a.calibrationSignature = '';
      const oldJob = a.recalibrate();
      a.setTestEQ(12000, 6, 1.4);
      const newJob = a.recalibrate();
      await Promise.all([oldJob, newJob]);
      await wait(300);
      const finalState = {
        signature: a.calibration.signature,
        pending: a.calibrationPending,
        ready: a.calibrationReady,
        freq: a.eqFreq,
        sourceType: a.sourceType
      };
      return { warning, first, second, finalState };
    });

    assert.equal(targetResult.warning.pending, true);
    assert.equal(targetResult.warning.ready, false);
    assert.equal(targetResult.first.signature, targetResult.second.signature);
    assert.ok(Math.abs(targetResult.first.abTrim - targetResult.second.abTrim) < 1e-9);
    assert.ok(Math.abs(targetResult.first.trim - targetResult.second.trim) < 1e-9);
    assert.equal(targetResult.finalState.ready, true);
    assert.equal(targetResult.finalState.pending, false);
    assert.equal(targetResult.finalState.freq, 12000);
    assert.match(targetResult.finalState.signature, /\|12000\|/);
    assert.equal(targetResult.finalState.sourceType, 'pink');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-B: prefetch do próximo trial e troca por cache hit', { timeout: 180000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.calibrationReady && !a.calibrationPending;
    });
    await page.locator('[data-src="rock"]').click();
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.sourceType === 'buffer'
        && a.calibrationReady
        && !a.calibrationPending
        && document.querySelector('[data-src="rock"]')?.classList.contains('is-active');
    });

    await page.locator('[data-guess-dir]').first().click();
    await page.locator('#checkAnswerBtn').click();
    await page.waitForFunction(() => window.rubaAudio.prefetchJobs.size > 0, { timeout: 10000 }).catch(() => {});
    await page.waitForFunction(() => window.rubaAudio.prefetchJobs.size === 0, { timeout: 90000 });

    const before = await page.evaluate(() => ({
      cacheKeys: [...window.rubaAudio.calibrationCache.keys()],
      prefetchJobs: window.rubaAudio.prefetchJobs.size
    }));
    const clickedAt = Date.now();
    await page.locator('#newRoundBtn').click();
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.calibrationReady && !a.calibrationPending;
    });
    const elapsed = Date.now() - clickedAt;
    const after = await page.evaluate(() => ({
      signature: window.rubaAudio.calibration.signature,
      cacheKeys: [...window.rubaAudio.calibrationCache.keys()],
      playDisabled: document.querySelector('#playToggleBtn').disabled,
      abDisabled: document.querySelector('[data-ab="B"]').disabled
    }));

    assert.equal(before.prefetchJobs, 0);
    assert.ok(before.cacheKeys.includes(after.signature),
      'o próximo trial deveria já estar no cache antes de Nova rodada');
    assert.ok(elapsed < 500, `troca impreparada levou ${elapsed} ms`);
    assert.equal(after.playDisabled, false);
    assert.equal(after.abDisabled, false);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-B: mudança de trial interrompe reprodução e bloqueia o chain intermediário', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.calibrationReady && !a.calibrationPending;
    });
    await page.locator('#playToggleBtn').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);

    await page.locator('[data-level="3"]').click();
    await page.waitForFunction(() => window.rubaAudio.calibrationPending === true);
    const during = await page.evaluate(() => ({
      isPlaying: window.rubaAudio.isPlaying,
      hasSource: Boolean(window.rubaAudio.sourceNode),
      playDisabled: document.querySelector('#playToggleBtn').disabled,
      abDisabled: document.querySelector('[data-ab="B"]').disabled,
      checkDisabled: document.querySelector('#checkAnswerBtn').disabled
    }));
    assert.equal(during.isPlaying, false);
    assert.equal(during.hasSource, false);
    assert.equal(during.playDisabled, true);
    assert.equal(during.abDisabled, true);
    assert.equal(during.checkDisabled, true);
    const directStart = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (!a.calibrationPending) return null;
      const started = await a.start();
      return { started, isPlaying: a.isPlaying, hasSource: Boolean(a.sourceNode) };
    });
    assert.equal(directStart.started, false, 'o motor também deve recusar start durante a preparação');
    assert.equal(directStart.isPlaying, false);
    assert.equal(directStart.hasSource, false);

    await page.waitForFunction(() => {
      const a = window.rubaAudio;
      return a.calibrationReady && !a.calibrationPending;
    });
    await page.locator('#playToggleBtn').click();
    await page.waitForFunction(() => window.rubaAudio.isPlaying === true);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-C: headroom integral e true peak 4x com pico tardio', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.setVolume(100);
      const sr = a.ctx.sampleRate;
      const buffer = a.ctx.createBuffer(2, Math.floor(sr * 164), sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        data.fill(0);
        const start = Math.floor(sr * 160);
        for (let i = 0; i < sr * 2; i++) {
          data[start + i] = 0.9 * Math.sin(2 * Math.PI * 12000 * i / sr + 0.37);
        }
      }
      a.audioBuffer = buffer;
      a.sourceType = 'buffer';
      a.audioBufferId = 13579246;
      a.sourceAnalysisCache.clear();
      a.sourceAnalysisPromise = null;
      a.calibrationCache.clear();
      a.calibrationSignature = '';
      a.applyLabBand('full');
      a.applyRegionEQ('high', 6);
      a.applyCompareMode('B');
      a.setTestEQ(12000, 6, 1.4);

      await a.recalibrate();
      const cacheStartedAt = performance.now();
      await a.recalibrate();
      const cacheMs = performance.now() - cacheStartedAt;
      const trim = a.trimGainLevel;
      const calibration = {
        framesAnalyzed: a.calibration.framesAnalyzed,
        trim,
        fallback: a.calibration.fallback,
        method: a.calibration.loudnessMethod,
        truePeakTargetDb: a.calibration.truePeakTargetDb
      };
      await new Promise((resolve) => setTimeout(resolve, 600));

      const cloneFilter = (oc, node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const peak = (renderedBuffer) => {
        let max = 0;
        for (let ch = 0; ch < renderedBuffer.numberOfChannels; ch++) {
          const data = renderedBuffer.getChannelData(ch);
          for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
        }
        return max;
      };
      const renderLate = async (mult) => {
        const oc = new OfflineAudioContext(2, sr * 4 * mult, sr * mult);
        const source = oc.createBufferSource();
        source.buffer = buffer;
        const chain = [
          cloneFilter(oc, a.labLowA),
          cloneFilter(oc, a.labLowB),
          cloneFilter(oc, a.labHighA),
          cloneFilter(oc, a.labHighB),
          oc.createGain(),
          cloneFilter(oc, a.shelfLow),
          cloneFilter(oc, a.midPeak),
          cloneFilter(oc, a.shelfHigh),
          oc.createGain(),
          cloneFilter(oc, a.testFilter),
          oc.createGain(),
          oc.createGain(),
          oc.createGain()
        ];
        chain[4].gain.value = a.labGain.gain.value;
        chain[8].gain.value = a.regionTrim.gain.value;
        chain[9].frequency.value = 12000;
        chain[9].Q.value = 1.4;
        chain[9].gain.value = 6;
        chain[10].gain.value = a.abTrimGainForB;
        chain[11].gain.value = trim;
        chain[12].gain.value = a.masterGain.gain.value;
        let previous = source;
        for (const node of chain) {
          previous.connect(node);
          previous = node;
        }
        previous.connect(oc.destination);
        source.start(0, 160, 4);
        return oc.startRendering();
      };
      const rendered1 = await renderLate(1);
      const rendered4 = await renderLate(4);
      return {
        calibration,
        cacheMs,
        fullFrames: buffer.length,
        lateSamplePeakDb: 20 * Math.log10(peak(rendered1)),
        lateTruePeakDb: 20 * Math.log10(peak(rendered4))
      };
    });

    assert.equal(result.calibration.framesAnalyzed, result.fullFrames);
    assert.equal(result.calibration.fallback, false);
    assert.equal(result.calibration.method, 'bs1770-4-gated');
    assert.equal(result.calibration.truePeakTargetDb, -1);
    assert.ok(result.cacheMs < 100, 'a mesma assinatura de trial deve usar o cache');
    assert.ok(result.calibration.trim < 1, 'o headroom deve considerar o pico tardio, não os 2 s iniciais');
    assert.ok(result.lateSamplePeakDb <= -3, `pico de amostra tardio: ${result.lateSamplePeakDb} dBFS`);
    assert.ok(result.lateTruePeakDb <= -1, `true peak 4x tardio: ${result.lateTruePeakDb} dBTP`);
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-C: true peak integral em todas as fontes reais', { timeout: 900000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.setVolume(100);
      const sr = a.ctx.sampleRate;
      const sources = [
        ['jazz', './jazz.mp3'],
        ['piano', './piano-C.wav'],
        ['pop', './pop.mp3'],
        ['rock', './rock.mp3'],
        ['rock-pop', './rock-pop.mp3']
      ];
      const cloneFilter = (oc, node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const peak = (buffer) => {
        let max = 0;
        for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
          const data = buffer.getChannelData(ch);
          for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]));
        }
        return max;
      };
      const renderAndPeak = async (sourceBuffer, side, mult) => {
        const osr = sr * mult;
        const oc = new OfflineAudioContext(2, Math.floor(osr * sourceBuffer.duration), osr);
        const source = oc.createBufferSource();
        source.buffer = sourceBuffer;
        const chain = [
          cloneFilter(oc, a.labLowA),
          cloneFilter(oc, a.labLowB),
          cloneFilter(oc, a.labHighA),
          cloneFilter(oc, a.labHighB),
          oc.createGain(),
          cloneFilter(oc, a.shelfLow),
          cloneFilter(oc, a.midPeak),
          cloneFilter(oc, a.shelfHigh),
          oc.createGain(),
          cloneFilter(oc, a.testFilter),
          oc.createGain(),
          oc.createGain(),
          oc.createGain()
        ];
        chain[4].gain.value = a.labGain.gain.value;
        chain[8].gain.value = a.regionTrim.gain.value;
        chain[9].frequency.value = 12000;
        chain[9].Q.value = 1.4;
        chain[9].gain.value = side === 'B' ? 6 : 0;
        chain[10].gain.value = side === 'B' ? a.abTrimGainForB : 1;
        chain[11].gain.value = a.trimGainLevel;
        chain[12].gain.value = a.masterGain.gain.value;
        let previous = source;
        for (const node of chain) {
          previous.connect(node);
          previous = node;
        }
        previous.connect(oc.destination);
        source.start(0);
        return peak(await oc.startRendering());
      };

      const rows = [];
      for (const [name, url] of sources) {
        const loaded = await a.loadUrl(url);
        if (!loaded.ok) throw new Error(`falha ao carregar ${name}: ${loaded.reason}`);
        a.calibrationCache.clear();
        a.commonAnalysisCache.clear();
        a.targetAnalysisCache.clear();
        a.calibrationSignature = '';
        a.applyLabBand('high');
        a.applyRegionEQ('high', 6);
        a.setTestEQ(12000, 6, 1.4);
        a.applyCompareMode('B');
        const startedAt = performance.now();
        await a.recalibrate();
        const calibrationMs = performance.now() - startedAt;
        await new Promise((resolve) => setTimeout(resolve, 600));
        const trim = a.trimGainLevel;
        const abTrim = a.abTrimGainForB;
        const master = a.masterGain.gain.value;
        const cal = a.calibration;
        const a4 = await renderAndPeak(a.audioBuffer, 'A', 4);
        const b4 = await renderAndPeak(a.audioBuffer, 'B', 4);
        const b1 = await renderAndPeak(a.audioBuffer, 'B', 1);
        const a1 = await renderAndPeak(a.audioBuffer, 'A', 1);
        const factorB = abTrim * trim * master;
        const factorA = trim * master;
        const safetyFactor = Math.pow(10, cal.truePeakSafetyDb / 20);
        rows.push({
          name,
          duration: a.audioBuffer.duration,
          calibrationMs,
          framesAnalyzed: cal.framesAnalyzed,
          frames: a.audioBuffer.length,
          method: cal.loudnessMethod,
          fallback: cal.fallback,
          trim,
          abTrim,
          master,
          samplePeakA: cal.samplePeakA,
          samplePeakB: cal.samplePeakB,
          truePeakA: cal.truePeakA,
          truePeakB: cal.truePeakB,
          rawSampleOfflineA: a1 / factorA,
          rawSampleOfflineB: b1 / factorB,
          rawTrueOfflineA: a4 / factorA,
          rawTrueOfflineB: b4 / factorB,
          finalSampleA: a1,
          finalSampleB: b1,
          finalTrueA: a4,
          finalTrueB: b4,
          safetyFactor
        });
      }
      return rows;
    });

    const summary = result.map((row) => ({
      source: row.name,
      frames: row.frames,
      calibrationMs: Math.round(row.calibrationMs),
      truePeakErrorADb: 20 * Math.log10(row.truePeakA / row.rawTrueOfflineA),
      truePeakErrorBDb: 20 * Math.log10(row.truePeakB / row.rawTrueOfflineB),
      finalTruePeakADb: 20 * Math.log10(row.finalTrueA),
      finalTruePeakBDb: 20 * Math.log10(row.finalTrueB)
    }));
    console.log('P1-C true peak integral:', JSON.stringify(summary));

    for (const row of result) {
      assert.equal(row.framesAnalyzed, row.frames, `${row.name}: análise não integral`);
      assert.equal(row.method, 'bs1770-4-gated', `${row.name}: método`);
      assert.equal(row.fallback, false, `${row.name}: fallback`);
      assert.ok(row.finalSampleA <= 10 ** (-3 / 20), `${row.name}: pico A ${20 * Math.log10(row.finalSampleA)} dBFS`);
      assert.ok(row.finalSampleB <= 10 ** (-3 / 20), `${row.name}: pico B ${20 * Math.log10(row.finalSampleB)} dBFS`);
      assert.ok(row.finalTrueA <= 10 ** (-1 / 20), `${row.name}: true peak A ${20 * Math.log10(row.finalTrueA)} dBTP`);
      assert.ok(row.finalTrueB <= 10 ** (-1 / 20), `${row.name}: true peak B ${20 * Math.log10(row.finalTrueB)} dBTP`);
      assert.ok(row.finalSampleA < 1 && row.finalSampleB < 1 && row.finalTrueB < 1, `${row.name}: clipping`);
      assert.ok(row.truePeakA * row.safetyFactor >= row.rawTrueOfflineA - 1e-4,
        `${row.name}: FIR 4x A subestimou o Offline além da margem`);
      assert.ok(row.truePeakB * row.safetyFactor >= row.rawTrueOfflineB - 1e-4,
        `${row.name}: FIR 4x B subestimou o Offline além da margem`);
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-D: gating BS.1770-4, silêncio, curto, mono/estéreo e fallback', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      const sr = a.ctx.sampleRate;
      const designK = (type, frequency, gainDb, q) => {
        const w0 = 2 * Math.PI * frequency / sr;
        const c = Math.cos(w0);
        const s = Math.sin(w0);
        const A = Math.pow(10, (gainDb || 0) / 40);
        const alpha = s / (2 * q);
        let b0;
        let b1;
        let b2;
        let a0;
        let a1;
        let a2;
        if (type === 'highpass') {
          b0 = (1 + c) / 2;
          b1 = -(1 + c);
          b2 = b0;
          a0 = 1 + alpha;
          a1 = -2 * c;
          a2 = 1 - alpha;
        } else {
          const ss = 2 * Math.sqrt(A) * alpha;
          b0 = A * ((A + 1) + (A - 1) * c + ss);
          b1 = -2 * A * ((A - 1) + (A + 1) * c);
          b2 = A * ((A + 1) + (A - 1) * c - ss);
          a0 = (A + 1) - (A - 1) * c + ss;
          a1 = 2 * ((A - 1) - (A + 1) * c);
          a2 = (A + 1) - (A - 1) * c - ss;
        }
        return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
      };
      const k = [
        designK('highshelf', 1681.974450955533, 3.999843853973347, 0.7071752369554196),
        designK('highpass', 38.13547087602444, 0, 0.5003270373238773)
      ];
      const independentLoudness = (buffer) => {
        const hop = Math.floor(sr * 0.1);
        const hops = Math.floor(buffer.length / hop);
        const sums = new Float64Array(hops);
        for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
          const data = buffer.getChannelData(ch);
          const s1 = [0, 0];
          const s2 = [0, 0];
          let hopSum = 0;
          let hopCount = 0;
          let hopIndex = 0;
          for (let i = 0; i < data.length; i++) {
            let x = data[i];
            let y = k[0].b0 * x + s1[0];
            s1[0] = k[0].b1 * x - k[0].a1 * y + s1[1];
            s1[1] = k[0].b2 * x - k[0].a2 * y;
            x = y;
            y = k[1].b0 * x + s2[0];
            s2[0] = k[1].b1 * x - k[1].a1 * y + s2[1];
            s2[1] = k[1].b2 * x - k[1].a2 * y;
            x = y;
            hopSum += x * x;
            hopCount++;
            if (hopCount === hop) {
              if (hopIndex < hops) sums[hopIndex] += hopSum;
              hopIndex++;
              hopSum = 0;
              hopCount = 0;
            }
          }
        }
        const blocks = [];
        for (let i = 0; i + 4 <= sums.length; i++) {
          const power = (sums[i] + sums[i + 1] + sums[i + 2] + sums[i + 3]) / (4 * hop);
          if (power > 0) blocks.push({ power, lufs: -0.691 + 10 * Math.log10(power) });
        }
        if (!blocks.length) return null;
        const absolute = blocks.filter((block) => block.lufs > -70);
        if (!absolute.length) return null;
        const absoluteMean = absolute.reduce((sum, block) => sum + block.power, 0) / absolute.length;
        const relativeThreshold = -0.691 + 10 * Math.log10(absoluteMean) - 10;
        const gated = absolute.filter((block) => block.lufs > relativeThreshold);
        if (!gated.length) return null;
        const mean = gated.reduce((sum, block) => sum + block.power, 0) / gated.length;
        return -0.691 + 10 * Math.log10(mean);
      };
      const setSource = (buffer, id) => {
        a.audioBuffer = buffer;
        a.sourceType = 'buffer';
        a.audioBufferId = id;
        a.sourceAnalysisCache.clear();
        a.sourceAnalysisPromise = null;
        a.calibrationCache.clear();
        a.calibrationSignature = '';
      };
      const tone = (seconds, amplitude, channels) => {
        const buffer = a.ctx.createBuffer(channels, Math.floor(sr * seconds), sr);
        for (let ch = 0; ch < channels; ch++) {
          const data = buffer.getChannelData(ch);
          for (let i = 0; i < data.length; i++) {
            data[i] = amplitude * Math.sin(2 * Math.PI * 1000 * i / sr);
          }
        }
        return buffer;
      };

      const dynamic = a.ctx.createBuffer(2, sr * 4, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = dynamic.getChannelData(ch);
        for (let i = 0; i < data.length; i++) {
          const amplitude = i < sr * 2 ? 0.003 : 0.9;
          data[i] = amplitude * Math.sin(2 * Math.PI * 1000 * i / sr);
        }
      }
      setSource(dynamic, 30000001);
      const dynamicAnalysis = await a.ensureSourceAnalysis();
      const dynamicReference = independentLoudness(dynamic);

      const short = tone(0.2, 0.5, 2);
      setSource(short, 30000002);
      const shortAnalysis = await a.ensureSourceAnalysis();

      const silence = a.ctx.createBuffer(2, sr * 2, sr);
      setSource(silence, 30000003);
      const silenceAnalysis = await a.ensureSourceAnalysis();

      const mono = tone(2, 0.3, 1);
      setSource(mono, 30000004);
      const monoAnalysis = await a.ensureSourceAnalysis();

      const stereo = tone(2, 0.3, 2);
      setSource(stereo, 30000005);
      const stereoAnalysis = await a.ensureSourceAnalysis();

      setSource(short, 30000006);
      a.applyLabBand('full');
      a.applyRegionEQ('none', 0);
      a.setTestEQ(1000, 6, 1.4);
      a.calibrationCache.clear();
      a.calibrationSignature = '';
      await a.recalibrate();
      const fallbackCalibration = {
        fallback: a.calibration.fallback,
        method: a.calibration.loudnessMethod,
        sourceMethod: a.calibration.loudnessMethodA
      };

      return {
        dynamic: {
          method: dynamicAnalysis.loudness.method,
          integrated: dynamicAnalysis.loudness.integratedLufs,
          momentaryMax: dynamicAnalysis.loudness.momentaryMaxLufs,
          shortTermMax: dynamicAnalysis.loudness.shortTermMaxLufs,
          reference: dynamicReference
        },
        short: {
          method: shortAnalysis.loudness.method,
          integrated: shortAnalysis.loudness.integratedLufs,
          blockCount: shortAnalysis.loudness.blockCount,
          momentaryMax: shortAnalysis.loudness.momentaryMaxLufs
        },
        silence: {
          method: silenceAnalysis.loudness.method,
          integrated: silenceAnalysis.loudness.integratedLufs
        },
        mono: {
          channels: monoAnalysis.channelsAnalyzed,
          method: monoAnalysis.loudness.method,
          integrated: monoAnalysis.loudness.integratedLufs
        },
        stereo: {
          channels: stereoAnalysis.channelsAnalyzed,
          method: stereoAnalysis.loudness.method,
          integrated: stereoAnalysis.loudness.integratedLufs
        },
        fallbackCalibration
      };
    });

    assert.equal(result.dynamic.method, 'bs1770-4-gated');
    assert.ok(Number.isFinite(result.dynamic.integrated));
    assert.ok(Math.abs(result.dynamic.integrated - result.dynamic.reference) <= 0.2,
      `gating: ${result.dynamic.integrated} vs ${result.dynamic.reference}`);
    assert.ok(result.dynamic.momentaryMax > result.dynamic.integrated);
    assert.ok(result.dynamic.shortTermMax !== null);

    assert.equal(result.short.method, 'k-weighted-short-fallback');
    assert.ok(Number.isFinite(result.short.integrated));
    assert.equal(result.short.blockCount, 0);
    assert.equal(result.short.momentaryMax, null);

    assert.equal(result.silence.method, 'silence');
    assert.equal(result.silence.integrated, null);

    assert.equal(result.mono.channels, 1);
    assert.equal(result.mono.method, 'bs1770-4-gated');
    assert.equal(result.stereo.channels, 2);
    assert.equal(result.stereo.method, 'bs1770-4-gated');
    assert.ok(Math.abs((result.stereo.integrated - result.mono.integrated) - 3.0103) < 0.2,
      'estéreo com dois canais iguais deve somar +3 LU');

    assert.equal(result.fallbackCalibration.fallback, true);
    assert.equal(result.fallbackCalibration.method, 'k-weighted-short-fallback');
    assert.equal(result.fallbackCalibration.sourceMethod, 'k-weighted-short-fallback');
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});
