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

test('P1-4: A/B pareado e headroom estático em ruído rosa e música', { timeout: 240000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.setVolume(100);
      a.applyLabBand('full');
      a.applyRegionEQ('none', 0);
      const sr = a.ctx.sampleRate;

      const designK = (type, frequency, gainDb, q) => {
        const w0 = 2 * Math.PI * frequency / sr;
        const c = Math.cos(w0);
        const s = Math.sin(w0);
        const A = Math.pow(10, (gainDb || 0) / 40);
        let alpha;
        if (type === 'highpass') alpha = s / (2 * q);
        else alpha = s / (2 * q);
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
      const kGatedLoudness = (buffer) => {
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
      const samplePeak = (buffer) => {
        let peak = 0;
        for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
          const data = buffer.getChannelData(ch);
          for (let i = 0; i < data.length; i++) {
            const value = Math.abs(data[i]);
            if (value > peak) peak = value;
          }
        }
        return peak;
      };

      const cloneFilter = (oc, node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const renderChain = async (buffer, side, target, abTrim, trim, master, mult, frames = sr * 2) => {
        const osr = sr * mult;
        const oc = new OfflineAudioContext(2, osr * frames / sr, osr);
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
        chain[9].frequency.value = target.freq;
        chain[9].Q.value = target.q;
        chain[9].gain.value = side === 'B' ? target.gain : 0;
        chain[10].gain.value = side === 'B' ? abTrim : 1;
        chain[11].gain.value = trim;
        chain[12].gain.value = master;
        let previous = source;
        for (const node of chain) {
          previous.connect(node);
          previous = node;
        }
        previous.connect(oc.destination);
        source.start(0);
        return await oc.startRendering();
      };

      const targets = [
        { freq: 1000, gain: 6, q: 1.4 },
        { freq: 1000, gain: -6, q: 1.4 },
        { freq: 63, gain: 6, q: 1.4 },
        { freq: 8000, gain: -3, q: 1.4 },
        { freq: 250, gain: 1.5, q: 1.4 }
      ];
      const measure = async (buffer, label) => {
        const rows = [];
        for (const target of targets) {
          a.setTestEQ(target.freq, target.gain, target.q);
          await a.recalibrate();
          const abTrim = a.abTrimGainForB;
          const trim = a.trimGainLevel;
          const master = a.masterGain.gain.value;
          const A = await renderChain(buffer, 'A', target, abTrim, trim, master, 1, buffer.length);
          const B = await renderChain(buffer, 'B', target, abTrim, trim, master, 1, buffer.length);
          const B4 = await renderChain(buffer, 'B', target, abTrim, trim, master, 4);
          const A4 = await renderChain(buffer, 'A', target, abTrim, trim, master, 4);
          const lufsA = kGatedLoudness(A);
          const lufsB = kGatedLoudness(B);
          const differenceLU = lufsA !== null && lufsB !== null ? lufsA - lufsB : null;
          rows.push({
            label,
            freq: target.freq,
            gain: target.gain,
            differenceLU,
            lufsA,
            lufsB,
            samplePeakDb: 20 * Math.log10(samplePeak(B)),
            samplePeakA4Db: 20 * Math.log10(samplePeak(A4)),
            truePeakDb: 20 * Math.log10(samplePeak(B4)),
            truePeakA4Db: 20 * Math.log10(samplePeak(A4)),
            trim,
            abTrim
          });
        }
        return rows;
      };

      a.sourceType = 'pink';
      const pinkRows = await measure(a.pinkBuffer, 'pink');
      const loaded = await a.loadUrl('./jazz.mp3');
      if (!loaded.ok) throw new Error('falha ao carregar jazz');
      a.calibrationSignature = '';
      a.calibrationCache.clear();
      const jazzRows = await measure(a.audioBuffer, 'jazz');
      return { pinkRows, jazzRows };
    });

    for (const row of [...result.pinkRows, ...result.jazzRows]) {
      assert.ok(row.differenceLU !== null && Math.abs(row.differenceLU) <= 0.5, `${row.label} ${row.freq}Hz ${row.gain}dB: ${row.differenceLU} LU`);
      assert.ok(row.samplePeakDb <= -3, `${row.label} ${row.freq}Hz ${row.gain}dB: pico ${row.samplePeakDb} dBFS`);
      assert.ok(row.truePeakDb <= -1, `${row.label} ${row.freq}Hz ${row.gain}dB: true peak 4x ${row.truePeakDb} dBTP`);
      assert.ok(row.samplePeakA4Db <= -3, `${row.label} ${row.freq}Hz ${row.gain}dB: pico A ${row.samplePeakA4Db} dBFS`);
      assert.ok(row.truePeakA4Db <= -1, `${row.label} ${row.freq}Hz ${row.gain}dB: true peak A 4x ${row.truePeakA4Db} dBTP`);
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});

test('P1-4: fonte de pico em 0 dBFS não clipa no headroom estático', { timeout: 120000 }, async () => {
  const { context, page, pageErrors } = await openApp(browser, baseUrl, '#/teste');
  try {
    const result = await page.evaluate(async () => {
      const a = window.rubaAudio;
      if (a.ctx.state !== 'running') await a.ctx.resume();
      a.setVolume(100);
      a.applyLabBand('full');
      a.applyRegionEQ('none', 0);
      const sr = a.ctx.sampleRate;
      const hostile = a.ctx.createBuffer(2, sr * 2, sr);
      for (let ch = 0; ch < 2; ch++) {
        const data = hostile.getChannelData(ch);
        for (let i = 0; i < data.length; i++) {
          data[i] = Math.max(-1, Math.min(1, Math.sin(2 * Math.PI * 997 * i / sr) * 0.9 + Math.sin(2 * Math.PI * 12000 * i / sr) * 0.25));
        }
      }
      a.audioBuffer = hostile;
      a.sourceType = 'buffer';
      a.audioBufferId = 999999;
      a.calibrationSignature = '';
      a.calibrationCache.clear();
      const targets = [
        { freq: 1000, gain: 6, q: 1.4 },
        { freq: 16000, gain: 6, q: 1.4 },
        { freq: 63, gain: 6, q: 1.4 },
        { freq: 250, gain: -6, q: 1.4 },
        { freq: 4000, gain: 3, q: 1.4 }
      ];
      const cloneFilter = (oc, node) => {
        const filter = oc.createBiquadFilter();
        filter.type = node.type;
        filter.frequency.value = node.frequency.value;
        filter.Q.value = node.Q.value;
        filter.gain.value = node.gain.value;
        return filter;
      };
      const renderB = async (target, mult) => {
        const osr = sr * mult;
        const oc = new OfflineAudioContext(2, osr * 2, osr);
        const source = oc.createBufferSource();
        source.buffer = hostile;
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
        chain[9].frequency.value = target.freq;
        chain[9].Q.value = target.q;
        chain[9].gain.value = target.gain;
        chain[10].gain.value = a.abTrimGainForB;
        chain[11].gain.value = a.trimGainLevel;
        chain[12].gain.value = a.masterGain.gain.value;
        let previous = source;
        for (const node of chain) {
          previous.connect(node);
          previous = node;
        }
        previous.connect(oc.destination);
        source.start(0);
        return await oc.startRendering();
      };
      const peak = (buffer) => {
        let peak = 0;
        for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
          const data = buffer.getChannelData(ch);
          for (let i = 0; i < data.length; i++) {
            const value = Math.abs(data[i]);
            if (value > peak) peak = value;
          }
        }
        return peak;
      };
      const rows = [];
      for (const target of targets) {
        a.setTestEQ(target.freq, target.gain, target.q);
        await a.recalibrate();
        const B = await renderB(target, 1);
        const B4 = await renderB(target, 4);
        rows.push({
          freq: target.freq,
          gain: target.gain,
          samplePeakDb: 20 * Math.log10(peak(B)),
          truePeakDb: 20 * Math.log10(peak(B4)),
          trim: a.trimGainLevel
        });
      }
      return rows;
    });
    for (const row of result) {
      assert.ok(row.samplePeakDb <= -3, `${row.freq}Hz ${row.gain}dB: ${row.samplePeakDb} dBFS`);
      assert.ok(row.truePeakDb <= -1, `${row.freq}Hz ${row.gain}dB: true peak 4x ${row.truePeakDb} dBTP`);
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await context.close();
  }
});
