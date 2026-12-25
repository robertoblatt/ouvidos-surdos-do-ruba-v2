import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium, webkit } from 'playwright';

const ROOT = process.cwd();
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav'
};

export async function startServer() {
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent((request.url || '/').split('?')[0]);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const file = path.resolve(ROOT, relative);
    if (!file.startsWith(ROOT + path.sep)) {
      response.writeHead(403);
      response.end('forbidden');
      return;
    }
    fs.readFile(file, (error, data) => {
      if (error) {
        response.writeHead(404);
        response.end('not found');
        return;
      }
      response.writeHead(200, {
        'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      response.end(data);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`
  };
}

export async function launchBrowser() {
  const engine = process.env.PLAYWRIGHT_BROWSER || 'chromium';
  if (engine === 'webkit') {
    return webkit.launch({ headless: true });
  }
  const executablePath = process.env.CHROME_PATH || '/usr/bin/google-chrome';
  const options = {
    headless: true,
    args: [
      '--no-sandbox',
      '--autoplay-policy=no-user-gesture-required'
    ]
  };
  if (fs.existsSync(executablePath)) {
    options.executablePath = executablePath;
  } else {
    options.channel = 'chrome';
  }
  return chromium.launch(options);
}

export async function openApp(browser, baseUrl, hash = '#/teste') {
  const context = await browser.newContext();
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(String(error && error.stack ? error.stack : error)));
  await page.goto(`${baseUrl}/index.html${hash}`);
  await page.waitForFunction(() => Boolean(window.rubaAudio));
  if (hash === '#/teste') {
    await page.waitForFunction(() => Boolean(document.querySelector('#checkAnswerBtn')));
  }
  return { context, page, pageErrors };
}

export async function waitForCalibration(page) {
  await page.waitForFunction(() => {
    const a = window.rubaAudio;
    return Boolean(a && a.calibrationReady && !a.calibrationPending);
  });
}

export async function statsOf(page) {
  return page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('ruba_eq_stats_v2') || '{}');
    } catch {
      return {};
    }
  });
}

export function totalStatsTries(stats) {
  return Object.values(stats.bands || {}).reduce((sum, entry) => sum + (Number(entry.tries) || 0), 0);
}
