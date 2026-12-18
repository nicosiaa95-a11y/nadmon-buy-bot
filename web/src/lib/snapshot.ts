// Ricostruzione dalla blockchain del file di dati di `tools/snapshot` (struct `Input`).
// Tutto viene da transazioni confermate che toccano il mint (ogni trasferimento Token-2022
// con transfer fee usa `transfer_checked`, che include il mint):
// - saldi: `postTokenBalances` di ogni transazione, per conto e per proprietario;
// - lock: eventi `Locked` / `Withdrawn` del vault (la posizione conta per il beneficiario);
// - quota JAR in attesa nel vault: eventi `JarLockFee` / `JarOwedSwept`.
// Il calcolo delle quote resta in Rust (`jar-snapshot`), così chiunque può rifarlo.
//
// Limite noto: un cambio di proprietario di un conto (SetAuthority) non tocca il mint e non
// viene visto; il conto resta attribuito al proprietario precedente.
import { type Address, type Rpc, type Signature, type SolanaRpcApi } from '@solana/kit';
import {
  getJarLockFeeEventDiscriminatorBytes,
  getJarLockFeeEventDecoder,
  getJarOwedSweptEventDiscriminatorBytes,
  getLockedEventDecoder,
  getLockedEventDiscriminatorBytes,
  getWithdrawnEventDecoder,
  getWithdrawnEventDiscriminatorBytes,
} from '@/clients/jar_vault/index.ts';
import { VAULT, launchSignerPda, lockVaultPda, pda, poolAddresses, withheldAuthorityPda } from './jar.ts';

type AppRpc = Rpc<SolanaRpcApi>;

export type Timeline = { initial: number; changes: [number, number][] };
export type SnapshotInput = {
  mint: string;
  epoch: number;
  period_start: number;
  period_end: number;
  total: number;
  excluded_wallets: string[];
  holders: { wallet: string; balance: Timeline }[];
  locks: { position: string; beneficiary: string; multiplier_bps: number; remaining: Timeline }[];
  lock_check: { lock_vault_balance: number; jar_owed: number } | null;
};

type TxRecord = {
  time: number;
  balances: { account: string; owner: string; amount: bigint }[];
  events: Uint8Array[];
};

const startsWith = (d: Uint8Array, p: Uint8Array) => p.every((b, i) => d[i] === b);
const safe = (n: bigint) => {
  if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('importo oltre 2^53: non rappresentabile nel file JSON');
  return Number(n);
};

/** Firme confermate e riuscite che toccano `who`, dalla più vecchia, fino a `until` incluso. */
async function signaturesOf(rpc: AppRpc, who: Address, until: number): Promise<Signature[]> {
  const out: { signature: Signature; slot: bigint; time: number }[] = [];
  let before: Signature | undefined;
  for (;;) {
    const page = await rpc.getSignaturesForAddress(who, { commitment: 'confirmed', limit: 1000, before }).send();
    for (const s of page) if (!s.err && s.blockTime !== null && Number(s.blockTime) <= until) out.push({ signature: s.signature, slot: s.slot, time: Number(s.blockTime) });
    if (page.length < 1000) break;
    before = page[page.length - 1].signature;
  }
  // L'RPC le restituisce dalla più recente: invertite sono in ordine di esecuzione.
  return out.reverse().map((s) => s.signature);
}

async function readTx(rpc: AppRpc, sig: Signature, mint: Address): Promise<TxRecord> {
  const tx = await rpc
    .getTransaction(sig, { commitment: 'confirmed', maxSupportedTransactionVersion: 0, encoding: 'jsonParsed' })
    .send();
  if (!tx || tx.blockTime === null) throw new Error(`transazione ${sig} non disponibile`);
  const keys = tx.transaction.message.accountKeys.map((k) => String((k as { pubkey: string }).pubkey ?? k));
  const balances = (tx.meta?.postTokenBalances ?? [])
    .filter((b) => b.mint === mint)
    .map((b) => ({ account: keys[Number(b.accountIndex)], owner: String(b.owner), amount: BigInt(b.uiTokenAmount.amount) }));
  // Conti del mint chiusi nella transazione: spariscono dai saldi finali, valgono 0.
  for (const b of tx.meta?.preTokenBalances ?? []) {
    if (b.mint !== mint) continue;
    const account = keys[Number(b.accountIndex)];
    if (!balances.some((x) => x.account === account)) balances.push({ account, owner: String(b.owner), amount: 0n });
  }
  const events = (tx.meta?.logMessages ?? [])
    .filter((l) => l.startsWith('Program data: '))
    .map((l) => Uint8Array.from(atob(l.slice('Program data: '.length)), (c) => c.charCodeAt(0)));
  return { time: Number(tx.blockTime), balances, events };
}

class Series {
  initial = 0n;
  value = 0n;
  changes: [number, bigint][] = [];
  set(time: number, v: bigint, start: number) {
    if (time < start) this.initial = v;
    else if (v !== this.value) this.changes.push([time, v]);
    this.value = v;
  }
  timeline(): Timeline {
    return { initial: safe(this.initial), changes: this.changes.map(([t, v]) => [t, safe(v)]) };
  }
}

/** Proprietari dei conti dei programmi: curva, vault dei lock, motore delle tasse, pool Raydium. */
export async function programOwners(mint: Address): Promise<Address[]> {
  return [
    await launchSignerPda(mint),
    await pda(VAULT, ['vault_authority']),
    await withheldAuthorityPda(),
    (await poolAddresses(mint)).authority,
  ];
}

/**
 * File di dati di un periodo `[periodStart, periodEnd)`. Le transazioni dopo `periodEnd` sono
 * ignorate, quindi lo stesso periodo dà sempre lo stesso file (e lo stesso `data_hash`).
 */
export async function buildSnapshotInput(
  rpc: AppRpc,
  p: { mint: Address; epoch: bigint; periodStart: bigint; periodEnd: bigint; total: bigint },
): Promise<SnapshotInput> {
  const start = Number(p.periodStart);
  const end = Number(p.periodEnd);
  const lockVault = String(await lockVaultPda(p.mint));
  const excluded = (await programOwners(p.mint)).map(String);

  const accounts = new Map<string, { owner: string; amount: bigint }>();
  const wallets = new Map<string, Series>();
  const positions = new Map<string, { beneficiary: string; multiplier: number; s: Series }>();
  let lockVaultBalance = 0n;
  let jarOwed = 0n;

  const [locked, withdrawn, fee, swept] = [
    getLockedEventDiscriminatorBytes(),
    getWithdrawnEventDiscriminatorBytes(),
    getJarLockFeeEventDiscriminatorBytes(),
    getJarOwedSweptEventDiscriminatorBytes(),
  ].map((b) => new Uint8Array(b));

  for (const sig of await signaturesOf(rpc, p.mint, end)) {
    const tx = await readTx(rpc, sig, p.mint);
    if (tx.time >= end) continue;
    const touched = new Set<string>();
    for (const b of tx.balances) {
      const prev = accounts.get(b.account);
      if (prev) touched.add(prev.owner);
      accounts.set(b.account, { owner: b.owner, amount: b.amount });
      touched.add(b.owner);
      if (b.account === lockVault) lockVaultBalance = b.amount;
    }
    for (const owner of touched) {
      let total = 0n;
      for (const a of accounts.values()) if (a.owner === owner) total += a.amount;
      if (!wallets.has(owner)) wallets.set(owner, new Series());
      wallets.get(owner)!.set(tx.time, total, start);
    }
    for (const d of tx.events) {
      if (startsWith(d, locked)) {
        const e = getLockedEventDecoder().decode(d);
        if (e.mint !== p.mint) continue;
        const s = new Series();
        s.set(tx.time, e.credited, start);
        positions.set(e.position, { beneficiary: e.beneficiary, multiplier: e.multiplierBps, s });
      } else if (startsWith(d, withdrawn)) {
        const e = getWithdrawnEventDecoder().decode(d);
        if (e.mint !== p.mint) continue;
        positions.get(e.position)?.s.set(tx.time, e.remaining, start);
      } else if (startsWith(d, fee)) {
        const e = getJarLockFeeEventDecoder().decode(d);
        if (e.mint === p.mint) jarOwed = e.jarOwed;
      } else if (startsWith(d, swept)) {
        jarOwed = 0n;
      }
    }
  }

  const holders = [...wallets.entries()]
    .filter(([, s]) => s.initial > 0n || s.changes.length > 0)
    .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
    .map(([wallet, s]) => ({ wallet, balance: s.timeline() }));
  const locks = [...positions.entries()]
    .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))
    .map(([position, l]) => ({ position, beneficiary: l.beneficiary, multiplier_bps: l.multiplier, remaining: l.s.timeline() }));
  return {
    mint: p.mint,
    epoch: safe(p.epoch),
    period_start: start,
    period_end: end,
    total: safe(p.total),
    excluded_wallets: excluded,
    holders,
    locks,
    lock_check: { lock_vault_balance: safe(lockVaultBalance), jar_owed: safe(jarOwed) },
  };
}

