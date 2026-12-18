// Validatore locale vero (solana-test-validator) con i 5 programmi JAR compilati e Raydium
// CPMM reale (fixture di devnet). Solo keypair usa-e-getta in memoria: nessuna chiave su disco.
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type Address,
  type Instruction,
  type TransactionSigner,
  address,
  airdropFactory,
  getAddressEncoder,
  getProgramDerivedAddress,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  generateKeyPairSigner,
  lamports,
} from '@solana/kit';
import { sendIxs } from '@/lib/send.ts';
import { getInitializeInstructionAsync } from '@/clients/jar_governance/index.ts';
import { buyIxs, initSolBuybackIxs } from '@/lib/actions.ts';
import { SNIPER_MAX_TOKENS, applyBuy, previewBuy } from '@/lib/curve.ts';
import { curveOf, fetchToken, solTreasuryPda } from '@/lib/data.ts';
import { MODULE_LAUNCHPAD, MODULE_TAX, MODULE_VAULT, pausePda } from '@/lib/jar.ts';
import { AMM_CONFIG, CPMM_PROGRAM, CREATE_POOL_FEE, FACTORY, GOVERNANCE, LAUNCHPAD, TAX, VAULT } from '@/lib/jar.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DEPLOY = path.join(ROOT, 'target/deploy');
const RAY = path.join(ROOT, 'tests/spikes/fixtures/raydium-cpmm-devnet');
const BIN = process.env.SOLANA_BIN ?? path.join(process.env.HOME ?? '/root', '.local/share/solana/active/bin');

export const SOL = 1_000_000_000n;

export type Localnet = Awaited<ReturnType<typeof startLocalnet>>;

export async function startLocalnet(port = 20_000 + Math.floor(Math.random() * 20_000)) {
  const deployer = await generateKeyPairSigner();
  const ledger = mkdtempSync(path.join(tmpdir(), 'jar-ledger-'));
  const programs: [Address, string][] = [
    [GOVERNANCE, 'jar_governance.so'],
    [VAULT, 'jar_vault.so'],
    [FACTORY, 'jar_factory.so'],
    [TAX, 'jar_tax_engine.so'],
    [LAUNCHPAD, 'jar_launchpad.so'],
  ];
  const args = [
    '--reset',
    '--quiet',
    '--ledger', ledger,
    '--rpc-port', String(port),
    '--faucet-port', String(port + 2),
    '--gossip-port', String(port + 3),
    '--dynamic-port-range', `${port + 10}-${port + 40}`,
    ...programs.flatMap(([id, so]) => ['--upgradeable-program', id, path.join(DEPLOY, so), deployer.address]),
    '--bpf-program', CPMM_PROGRAM, path.join(RAY, 'cpmm.so'),
    '--account', AMM_CONFIG, path.join(RAY, `${AMM_CONFIG}.json`),
    '--account', CREATE_POOL_FEE, path.join(RAY, `${CREATE_POOL_FEE}.json`),
  ];
  const proc: ChildProcess = spawn(path.join(BIN, 'solana-test-validator'), args, { stdio: 'ignore' });
  const rpc = createSolanaRpc(`http://127.0.0.1:${port}`);
  const rpcSubscriptions = createSolanaRpcSubscriptions(`ws://127.0.0.1:${port + 1}`);
  const stop = () => {
    proc.kill('SIGTERM');
    rmSync(ledger, { recursive: true, force: true });
  };
  try {
    for (let i = 0; ; i++) {
      if (proc.exitCode !== null) throw new Error(`validatore uscito con codice ${proc.exitCode}`);
      try {
        if ((await rpc.getSlot().send()) > 1n) break;
      } catch {
        /* non ancora pronto */
      }
      if (i > 120) throw new Error('validatore non pronto dopo 60 s');
      await new Promise((r) => setTimeout(r, 500));
    }
  } catch (e) {
    stop();
    throw e;
  }

  const airdrop = airdropFactory({ rpc, rpcSubscriptions });

  async function fund(sol: bigint) {
    const s = await generateKeyPairSigner();
    await airdrop({ recipientAddress: s.address, lamports: lamports(sol * SOL), commitment: 'confirmed' });
    return s;
  }

  /** Invia le istruzioni con la stessa funzione dell'app (`src/lib/send.ts`). */
  const send = (payer: TransactionSigner, ixs: Instruction[]) => sendIxs(rpc, payer, ixs);

  const balance = async (a: Address) => (await rpc.getBalance(a, { commitment: 'confirmed' }).send()).value;
  const tokenBalance = async (a: Address) =>
    BigInt((await rpc.getTokenAccountBalance(a, { commitment: 'confirmed' }).send()).value.amount);

  /** Dati degli eventi Anchor (`Program data: …`) e ora del blocco di una transazione. */
  async function txEvents(sig: string) {
    const tx = await rpc
      .getTransaction(sig as Parameters<typeof rpc.getTransaction>[0], {
        commitment: 'confirmed',
        maxSupportedTransactionVersion: 0,
        encoding: 'json',
      })
      .send();
    if (!tx) throw new Error('transazione non trovata');
    const data = (tx.meta?.logMessages ?? [])
      .filter((l) => l.startsWith('Program data: '))
      .map((l) => new Uint8Array(Buffer.from(l.slice('Program data: '.length), 'base64')));
    return { data, blockTime: tx.blockTime ?? 0n, cu: tx.meta?.computeUnitsConsumed ?? 0n };
  }

  return { rpc, rpcSubscriptions, deployer, fund, send, balance, tokenBalance, txEvents, stop };
}

/**
 * Inizializza il protocollo come al primo deploy: governance (admin, 3 guardian con soglia 2,
 * attesa di 48 ore, chi pubblica le ricompense, chi riceve le commissioni) e tesoro del buyback.
 * Tutte chiavi usa-e-getta in memoria.
 */
export async function initProtocol(net: Localnet) {
  const d = net.deployer;
  await net.rpc.requestAirdrop(d.address, (10n * SOL) as never).send();
  while ((await net.balance(d.address)) === 0n) await new Promise((r) => setTimeout(r, 300));
  const feeReceiver = await net.fund(1n);
  const [admin, publisher, g1, g2, g3] = await Promise.all([1, 2, 3, 4, 5].map(() => generateKeyPairSigner()));
  const [programData] = await getProgramDerivedAddress({
    programAddress: address('BPFLoaderUpgradeab1e11111111111111111111111'),
    seeds: [getAddressEncoder().encode(GOVERNANCE)],
  });
  await net.send(d, [
    await getInitializeInstructionAsync({
      authority: d,
      programData,
      pauseVault: await pausePda(MODULE_VAULT),
      pauseLaunchpad: await pausePda(MODULE_LAUNCHPAD),
      pauseTax: await pausePda(MODULE_TAX),
      admin: admin.address,
      guardians: [g1.address, g2.address, g3.address],
      threshold: 2,
      timelockSecs: 2n * 86_400n,
      rewardPublisher: publisher.address,
      feeReceiver: feeReceiver.address,
    }),
  ]);
  await net.send(d, await initSolBuybackIxs(d));
  return { feeReceiver, admin, guardians: [g1, g2, g3], publisher, treasury: await solTreasuryPda() };
}

/**
 * Compra sulla curva finché i token rimasti scendono a `targetRealToken` (0 = curva piena),
 * rispettando il tetto anti-sniper. Stima prudente in due sensi: la dimensione si calcola con
 * la commissione più bassa possibile (più token per SOL), l'avanzamento simulato con la più
 * alta (curva meno avanzata). Così ogni acquisto reale resta sotto il tetto.
 */
export async function buyUntil(net: Localnet, buyer: TransactionSigner, mint: Address, feeReceiver: Address, targetRealToken: bigint) {
  const taxBps = BigInt((await fetchToken(net.rpc, mint)).record?.taxBps ?? 0);
  for (let rounds = 0; ; rounds++) {
    const t = await fetchToken(net.rpc, mint);
    const l = t.launch!;
    if (l.status !== 0 || l.realToken <= targetRealToken) return;
    if (rounds > 400) throw new Error('troppe transazioni');
    const low = t.elapsed + 120n;
    const high = t.elapsed > 60n ? t.elapsed - 60n : 0n;
    let c = curveOf(l);
    const ixs: Instruction[] = [];
    const perTx = c.realToken - targetRealToken < 30_000_000n * 1_000_000n ? 1 : 10;
    for (let i = 0; i < perTx && c.realToken > targetRealToken; i++) {
      let lo = 1n;
      let hi = 50n * SOL;
      while (lo < hi) {
        const mid = (lo + hi + 1n) / 2n;
        if (previewBuy(c, mid, taxBps, low).tokens <= (SNIPER_MAX_TOKENS * 9n) / 10n) lo = mid;
        else hi = mid - 1n;
      }
      const [ataIx, buy] = await buyIxs(buyer, mint, feeReceiver, lo, 0n);
      if (i === 0) ixs.push(ataIx);
      ixs.push(buy);
      const p = previewBuy(c, lo, taxBps, high);
      c = applyBuy(c, p.tokens, p.used);
    }
    await net.send(buyer, ixs);
  }
}
