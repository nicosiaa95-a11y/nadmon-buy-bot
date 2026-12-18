// Test E2E nel browser (Playwright) contro un validatore locale vero. Il sito viene compilato
// con l'RPC del validatore; un wallet di prova con chiave usa-e-getta firma come farebbe una
// persona. Ogni passo controlla sia la pagina sia la blockchain.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Address, getAddressDecoder } from '@solana/kit';
import { fetchMaybeLaunch } from '@/clients/jar_launchpad/index.ts';
import { ata, launchPda } from '@/lib/jar.ts';
import { SOL, type Localnet, initProtocol, startLocalnet } from '../chain/localnet.ts';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright') as typeof import('playwright');
type Page = import('playwright').Page;
type Browser = import('playwright').Browser;

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHOTS = path.join(WEB, 'tests/e2e/shots');
const DIST = '.next-e2e';

let net: Localnet;
let server: ChildProcess;
let browser: Browser;
let page: Page;
let wallet: Address;
let mint: Address;
let base: string;

const balance = async (owner: Address) => {
  try {
    return BigInt((await net.rpc.getTokenAccountBalance(await ata(owner, mint), { commitment: 'confirmed' }).send()).value.amount);
  } catch {
    return 0n;
  }
};

async function confirmed(label: string) {
  const status = page.locator('.tx-status').filter({ hasText: label });
  await status.filter({ hasText: /confermato|non riuscito/ }).first().waitFor({ timeout: 90_000 });
  const text = await status.first().innerText();
  assert.match(text, /confermato/, text);
}

before(async () => {
  net = await startLocalnet();
  await initProtocol(net);
  // Chiave del wallet di prova: solo in memoria, passata alla pagina dal test.
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const raw = new Uint8Array(publicKey.export({ format: 'der', type: 'spki' }).subarray(-32));
  wallet = getAddressDecoder().decode(raw) as Address;
  await net.rpc.requestAirdrop(wallet, (20n * SOL) as never).send();
  while ((await net.balance(wallet)) === 0n) await new Promise((r) => setTimeout(r, 300));

  const env = { ...process.env, NEXT_DIST_DIR: DIST, NEXT_PUBLIC_RPC_URL: net.url, NEXT_PUBLIC_CLUSTER: 'localnet' };
  execFileSync('npx', ['next', 'build'], { cwd: WEB, env, stdio: 'pipe' });
  const port = 30_000 + Math.floor(Math.random() * 10_000);
  base = `http://127.0.0.1:${port}`;
  server = spawn('npx', ['next', 'start', '-p', String(port), '-H', '127.0.0.1'], { cwd: WEB, env, stdio: 'ignore', detached: true });
  for (let i = 0; ; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {
      /* non ancora pronto */
    }
    if (i > 120) throw new Error('il sito non parte');
    await new Promise((r) => setTimeout(r, 500));
  }

  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript({
    content: `window.__JAR_TEST_WALLET__ = ${JSON.stringify({
      address: wallet,
      publicKey: Buffer.from(raw).toString('base64'),
      pkcs8: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'),
    })};`,
  });
  await context.addInitScript({ content: readFileSync(path.join(WEB, 'tests/e2e/test-wallet.js'), 'utf8') });
  page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  mkdirSync(SHOTS, { recursive: true });
});

after(async () => {
  await browser?.close();
  if (server?.pid) process.kill(-server.pid, 'SIGTERM');
  net?.stop();
});

test('collego il wallet di prova', async () => {
  await page.goto(`${base}/crea`);
  await page.getByRole('button', { name: 'Collega wallet' }).click();
  await page.getByRole('menuitem', { name: 'Wallet di prova' }).click();
  await page.getByRole('button', { name: `${wallet.slice(0, 4)}…${wallet.slice(-4)}` }).waitFor();
});

test('creo e lancio un token dal modulo', async () => {
  await page.getByLabel('Nome').fill('Prova Browser');
  await page.getByLabel('Simbolo').fill('PBRW');
  await page.getByLabel(/Metadati/).fill('https://example.com/pbrw.json');
  await page.getByRole('button', { name: 'Crea e lancia' }).click();
  await page.waitForURL(/\/token\//, { timeout: 120_000 });
  mint = page.url().split('/token/')[1] as Address;
  await page.getByRole('heading', { name: 'Prova Browser' }).waitFor();
  const l = await fetchMaybeLaunch(net.rpc, await launchPda(mint), { commitment: 'confirmed' });
  assert.ok(l.exists);
  assert.equal(l.data.creator, wallet);
  await page.screenshot({ path: path.join(SHOTS, 'token.png'), fullPage: true });
});

test('compro sulla curva', async () => {
  await page.getByLabel('SOL da spendere (commissione compresa)').fill('0,02');
  await page.getByRole('button', { name: 'Compra', exact: true }).last().click();
  await confirmed('Acquisto');
  assert.ok((await balance(wallet)) > 0n);
});

test('blocco e brucio una parte dei token', async () => {
  const before = await balance(wallet);
  const lock = page.locator('section', { has: page.getByRole('heading', { name: 'Blocca token' }) });
  await lock.getByLabel('Quantità').fill('1000');
  await lock.getByRole('button', { name: 'Blocca' }).click();
  await confirmed('Lock');
  const burn = page.locator('section', { has: page.getByRole('heading', { name: 'Brucia token' }) });
  await burn.getByLabel('Quantità').fill('500');
  await burn.getByRole('button', { name: 'Brucia per sempre' }).click();
  await confirmed('Burn');
  assert.equal(before - (await balance(wallet)), 1_500n * 1_000_000n);
});

test('la pagina del wallet mostra token, lock e token creato', async () => {
  await page.goto(`${base}/portafoglio`);
  const hold = page.locator('section', { has: page.getByRole('heading', { name: 'Token', exact: true }) });
  await hold.getByRole('link', { name: 'PBRW' }).waitFor({ timeout: 30_000 });
  const locks = page.locator('section', { has: page.getByRole('heading', { name: 'Lock' }) });
  await locks.getByText(/^990/).waitFor(); // 1000 meno l'1% trattenuto per il buyback di JAR
  const created = page.locator('section', { has: page.getByRole('heading', { name: 'Token che hai creato' }) });
  await created.getByRole('link', { name: 'PBRW' }).waitFor();
  await page.screenshot({ path: path.join(SHOTS, 'portafoglio.png'), fullPage: true });
});

test('la pagina della trasparenza legge la governance', async () => {
  await page.goto(`${base}/trasparenza`);
  await page.getByRole('heading', { name: 'Modifiche in attesa' }).waitFor();
  await page.getByText('Nessuna modifica in attesa.').waitFor({ timeout: 30_000 });
  await page.screenshot({ path: path.join(SHOTS, 'trasparenza.png'), fullPage: true });
});
