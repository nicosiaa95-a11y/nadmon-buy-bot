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
  airdropFactory,
  appendTransactionMessageInstructions,
  createSolanaRpc,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  generateKeyPairSigner,
  getSignatureFromTransaction,
  lamports,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from '@solana/kit';
import { AMM_CONFIG, CPMM_PROGRAM, CREATE_POOL_FEE, FACTORY, GOVERNANCE, LAUNCHPAD, TAX, VAULT } from '@/lib/jar.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DEPLOY = path.join(ROOT, 'target/deploy');
const RAY = path.join(ROOT, 'tests/spikes/fixtures/raydium-cpmm-devnet');
const BIN = process.env.SOLANA_BIN ?? path.join(process.env.HOME ?? '/root', '.local/share/solana/active/bin');

export const SOL = 1_000_000_000n;

export type Localnet = Awaited<ReturnType<typeof startLocalnet>>;

export async function startLocalnet() {
  const deployer = await generateKeyPairSigner();
  const port = 20_000 + Math.floor(Math.random() * 20_000);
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
  const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });

  async function fund(sol: bigint) {
    const s = await generateKeyPairSigner();
    await airdrop({ recipientAddress: s.address, lamports: lamports(sol * SOL), commitment: 'confirmed' });
    return s;
  }

  /** Invia le istruzioni in una transazione firmata da `payer` (e dai firmatari dentro le istruzioni). */
  async function send(payer: TransactionSigner, ixs: Instruction[]) {
    const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send();
    const msg = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(payer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions(ixs, m),
    );
    const tx = await signTransactionMessageWithSigners(msg);
    try {
      await sendAndConfirm(tx as Parameters<typeof sendAndConfirm>[0], { commitment: 'confirmed' });
    } catch (e) {
      const err = e as { message: string; context?: { logs?: string[] }; cause?: { context?: { logs?: string[] } } };
      const logs = err.context?.logs ?? err.cause?.context?.logs ?? [];
      throw new Error(`${err.message}\n${logs.slice(-12).join('\n')}`);
    }
    return getSignatureFromTransaction(tx);
  }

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
