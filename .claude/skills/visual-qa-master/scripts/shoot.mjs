#!/usr/bin/env node
// Visual QA: screenshots at 1920, 1440, 768, 390, 360 px plus a JSON report
// (console errors, page errors, failed requests, horizontal overflow).
// Usage: node shoot.mjs <url|file.html> <outDir> [--full] [--reduced] [--block=host1,host2] [--wait=ms]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch { try { ({ chromium } = require('@playwright/test')); }
catch { console.error('Playwright non trovato: npm i -D playwright && npx playwright install chromium'); process.exit(2); } }

const args = process.argv.slice(2);
const pos = args.filter(a => !a.startsWith('--'));
const flag = n => args.find(a => a === `--${n}` || a.startsWith(`--${n}=`));
const val = n => (flag(n) || '').split('=')[1];
if (pos.length < 2) { console.error('Uso: node shoot.mjs <url|file.html> <outDir> [--full] [--reduced] [--block=host] [--wait=ms]'); process.exit(1); }

let target = pos[0];
if (!/^[a-z]+:\/\//i.test(target) && existsSync(target)) target = pathToFileURL(resolve(target)).href;
const out = resolve(pos[1]);
mkdirSync(out, { recursive: true });
const widths = [1920, 1440, 768, 390, 360];
const heights = { 1920: 1080, 1440: 900, 768: 1024, 390: 844, 360: 780 };
const blocked = (val('block') || '').split(',').filter(Boolean);
const wait = Number(val('wait') || 1500);

const browser = await chromium.launch();
const report = { target, reducedMotion: !!flag('reduced'), blocked, results: [] };
for (const w of widths) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: heights[w] }, deviceScaleFactor: 1,
    reducedMotion: flag('reduced') ? 'reduce' : 'no-preference',
    isMobile: w <= 768, hasTouch: w <= 768,
  });
  const page = await ctx.newPage();
  const r = { width: w, consoleErrors: [], pageErrors: [], failedRequests: [] };
  page.on('console', m => { if (m.type() === 'error') r.consoleErrors.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => r.pageErrors.push(String(e).slice(0, 300)));
  page.on('requestfailed', q => r.failedRequests.push(`${q.url().slice(0, 200)} ${q.failure()?.errorText || ''}`));
  if (blocked.length) await page.route('**/*', route => {
    const host = new URL(route.request().url()).hostname;
    return blocked.some(b => host === b || host.endsWith('.' + b)) ? route.abort() : route.continue();
  });
  try { await page.goto(target, { waitUntil: 'load', timeout: 45000 }); }
  catch (e) { r.pageErrors.push('goto: ' + String(e).slice(0, 200)); }
  await page.waitForTimeout(wait);
  r.overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth).catch(() => null);
  r.screenshot = `${out}/w${w}.png`;
  await page.screenshot({ path: r.screenshot, fullPage: !!flag('full') }).catch(e => r.pageErrors.push('screenshot: ' + e));
  report.results.push(r);
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
for (const r of report.results)
  console.log(`${r.width}px  overflowX=${r.overflowX}  console=${r.consoleErrors.length}  pageErrors=${r.pageErrors.length}  failed=${r.failedRequests.length}  -> ${r.screenshot}`);
console.log(`report: ${out}/report.json`);
