// Dati della dashboard: modifiche della governance in attesa e riepilogo di un wallet.
// Tutto letto dagli account dei programmi; nessun indice esterno.
import {
  type Address,
  type Instruction,
  type ReadonlyUint8Array,
  type Rpc,
  type SolanaRpcApi,
  getBase64Decoder,
  parseBase64RpcAccount,
} from '@solana/kit';
import {
  type Change,
  PENDING_CHANGE_DISCRIMINATOR,
  type PendingChange,
  decodePendingChange,
  getExecuteChangeInstructionAsync,
} from '@/clients/jar_governance/index.ts';
import {
  CLAIM_RECEIPT_DISCRIMINATOR,
  TAX_STATE_DISCRIMINATOR,
  type TaxState,
  decodeClaimReceipt,
  decodeTaxState,
  fetchRewardEpoch,
  getCloseClaimReceiptInstruction,
  getCloseRewardEpochInstruction,
} from '@/clients/jar_tax_engine/index.ts';
import { LOCK_POSITION_DISCRIMINATOR, decodeLockPosition } from '@/clients/jar_vault/index.ts';
import { type LaunchRow, type PositionRow, clusterTime, fetchLaunches, vested } from './data.ts';
import { GOVERNANCE, MODULE_LAUNCHPAD, MODULE_TAX, MODULE_VAULT, TAX, TOKEN_2022, VAULT, pausePda, taxStatePda } from './jar.ts';
import { EPOCH_ACTIVE, type EpochRow, epochPhase, fetchEpochs } from './rewards.ts';

type AppRpc = Rpc<SolanaRpcApi>;

const disc = (d: ReadonlyUint8Array) => getBase64Decoder().decode(d) as never;
const short = (a: Address) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const MODULES = ['vault', 'launchpad', 'motore delle tasse'];

/** La modifica in parole semplici. */
export function describeChange(c: Change): string {
  switch (c.__kind) {
    case 'SetAdmin':
      return `Nuovo amministratore: ${short(c.newAdmin)}`;
    case 'SetGuardians':
      return `Nuovi guardian: ${c.guardians.slice(0, c.count).map(short).join(', ')} (soglia ${c.threshold} su ${c.count})`;
    case 'SetTimelock':
      return `Nuova attesa obbligatoria: ${Number(c.secs) / 3600} ore`;
    case 'ResetPauseCounter':
      return `Azzera il contatore delle pause del ${MODULES[c.module] ?? `modulo ${c.module}`}`;
    case 'AddQuoteAsset':
      return `Nuovo asset di coppia: ${short(c.mint)}`;
    case 'RemoveQuoteAsset':
      return `Rimuove l'asset di coppia ${short(c.mint)}`;
    case 'SetRewardPublisher':
      return `Nuovo pubblicatore delle ricompense: ${short(c.publisher)}`;
    case 'SetFeeReceiver':
      return `Nuovo destinatario delle commissioni: ${short(c.receiver)}`;
    case 'SetJarMint':
      return `Fissa il token JAR: ${short(c.mint)} (una volta sola)`;
  }
}

export type PendingRow = { address: Address; pending: PendingChange; text: string; executable: boolean };

/** Modifiche accodate dall'amministratore, in ordine di esecuzione possibile. */
export async function fetchPendingChanges(rpc: AppRpc): Promise<PendingRow[]> {
  const [accounts, now] = await Promise.all([
    rpc
      .getProgramAccounts(GOVERNANCE, {
        commitment: 'confirmed',
        encoding: 'base64',
        filters: [{ memcmp: { offset: 0n, bytes: disc(PENDING_CHANGE_DISCRIMINATOR), encoding: 'base64' } }],
      })
      .send(),
    clusterTime(rpc),
  ]);
  return accounts
    .map((a) => {
      const p = decodePendingChange(parseBase64RpcAccount(a.pubkey, a.account)).data;
      return { address: a.pubkey, pending: p, text: describeChange(p.change), executable: now >= p.eta };
    })
    .sort((x, y) => Number(x.pending.eta - y.pending.eta));
}

/** Esecuzione di una modifica scaduta l'attesa: chiunque può avviarla. */
export async function executeChangeIxs(row: PendingRow): Promise<Instruction[]> {
  const c = row.pending.change;
  if (c.__kind === 'AddQuoteAsset') throw new Error('Questa modifica si esegue con execute_add_quote_asset');
  const pause = c.__kind === 'ResetPauseCounter' ? await pausePda([MODULE_VAULT, MODULE_LAUNCHPAD, MODULE_TAX][c.module]) : undefined;
  return [await getExecuteChangeInstructionAsync({ pending: row.address, rentReceiver: row.pending.rentPayer, pause })];
}

export type WalletView = Awaited<ReturnType<typeof fetchWallet>>;

/**
 * Riepilogo di un wallet: token JAR posseduti, lock (come proprietario o beneficiario),
 * quote del creatore e periodi di ricompensa aperti dei token che riguardano il wallet.
 */
export async function fetchWallet(rpc: AppRpc, who: Address) {
  const [launches, now, accounts, ownLocks, benLocks, created] = await Promise.all([
    fetchLaunches(rpc),
    clusterTime(rpc),
    rpc.getTokenAccountsByOwner(who, { programId: TOKEN_2022 }, { commitment: 'confirmed', encoding: 'jsonParsed' }).send(),
    lockAccounts(rpc, 8n, who),
    lockAccounts(rpc, 40n, who),
    rpc
      .getProgramAccounts(TAX, {
        commitment: 'confirmed',
        encoding: 'base64',
        filters: [
          { memcmp: { offset: 0n, bytes: disc(TAX_STATE_DISCRIMINATOR), encoding: 'base64' } },
          { memcmp: { offset: 40n, bytes: who as never, encoding: 'base58' } },
        ],
      })
      .send(),
  ]);
  const byMint = new Map<Address, LaunchRow>(launches.map((l) => [l.launch.mint, l]));

  const holdings = accounts.value
    .map((a) => {
      const info = (a.account.data as unknown as { parsed: { info: { mint: Address; tokenAmount: { amount: string } } } }).parsed.info;
      return { mint: info.mint, account: a.pubkey, amount: BigInt(info.tokenAmount.amount) };
    })
    .filter((h) => h.amount > 0n && byMint.has(h.mint))
    .map((h) => ({ ...h, launch: byMint.get(h.mint)! }));

  const seen = new Set<string>();
  const locks: (PositionRow & { role: 'proprietario' | 'beneficiario' | 'entrambi'; launch?: LaunchRow })[] = [];
  for (const a of [...ownLocks, ...benLocks]) {
    if (seen.has(a.pubkey)) continue;
    seen.add(a.pubkey);
    const p = decodeLockPosition(parseBase64RpcAccount(a.pubkey, a.account)).data;
    if (p.amount <= p.withdrawn) continue;
    const role = p.owner === who && p.beneficiary === who ? 'entrambi' : p.owner === who ? 'proprietario' : 'beneficiario';
    locks.push({
      address: a.pubkey,
      position: p,
      withdrawable: vested(p.amount, p.startTs, p.cliffTs, p.unlockTs, now) - p.withdrawn,
      role,
      launch: byMint.get(p.mint),
    });
  }
  locks.sort((x, y) => Number(x.position.unlockTs - y.position.unlockTs));

  const creator = created
    .map((a) => decodeTaxState(parseBase64RpcAccount(a.pubkey, a.account)).data as TaxState)
    .map((t) => ({ mint: t.mint, pending: t.creatorPending, claimed: t.totalCreatorClaimed, launch: byMint.get(t.mint) }));

  // Periodi aperti dei token posseduti o bloccati a favore del wallet.
  const mints = new Set<Address>([...holdings.map((h) => h.mint), ...locks.filter((l) => l.role !== 'proprietario').map((l) => l.position.mint)]);
  const rewards: (EpochRow & { launch?: LaunchRow })[] = [];
  for (const m of mints) {
    for (const e of await fetchEpochs(rpc, m)) if (epochPhase(e.epoch, now) === 'aperto') rewards.push({ ...e, launch: byMint.get(m) });
  }
  const receipts = await fetchClosableReceipts(rpc, who, now);
  return { who, now, holdings, locks, creator, rewards, receipts };
}

export type ReceiptRow = { address: Address; epoch: Address; mint: Address; number: bigint; rent: bigint; epochActive: boolean };

/**
 * Ricevute dei claim già fatti dal wallet, nei periodi finiti: la loro rent (circa
 * 0,0015 SOL l'una) torna al wallet chiudendole (`close_claim_receipt`).
 */
export async function fetchClosableReceipts(rpc: AppRpc, who: Address, now: bigint): Promise<ReceiptRow[]> {
  const found = await rpc
    .getProgramAccounts(TAX, {
      commitment: 'confirmed',
      encoding: 'base64',
      filters: [
        { memcmp: { offset: 0n, bytes: disc(CLAIM_RECEIPT_DISCRIMINATOR), encoding: 'base64' } },
        // epoch (32) + index (8) dopo il discriminatore: il claimant sta all'offset 48.
        { memcmp: { offset: 48n, bytes: who as never, encoding: 'base58' } },
      ],
    })
    .send();
  const rows: ReceiptRow[] = [];
  const epochs = new Map<Address, Awaited<ReturnType<typeof fetchRewardEpoch>>>();
  for (const a of found) {
    const r = decodeClaimReceipt(parseBase64RpcAccount(a.pubkey, a.account)).data;
    if (!epochs.has(r.epoch)) epochs.set(r.epoch, await fetchRewardEpoch(rpc, r.epoch, { commitment: 'confirmed' }));
    const e = epochs.get(r.epoch)!.data;
    if (epochPhase(e, now) !== 'chiuso') continue;
    rows.push({ address: a.pubkey, epoch: r.epoch, mint: e.mint, number: e.epoch, rent: a.account.lamports, epochActive: e.status === EPOCH_ACTIVE });
  }
  return rows;
}

/** Chiude le ricevute; se il periodo non è ancora stato chiuso, lo chiude prima (permissionless). */
export async function closeReceiptsIxs(rows: ReceiptRow[], claimant: Address): Promise<Instruction[]> {
  const ixs: Instruction[] = [];
  const closed = new Set<Address>();
  for (const r of rows) {
    if (r.epochActive && !closed.has(r.epoch)) {
      closed.add(r.epoch);
      ixs.push(getCloseRewardEpochInstruction({ taxState: await taxStatePda(r.mint), epoch: r.epoch }));
    }
    ixs.push(getCloseClaimReceiptInstruction({ epoch: r.epoch, receipt: r.address, claimant }));
  }
  return ixs;
}

function lockAccounts(rpc: AppRpc, offset: bigint, who: Address) {
  return rpc
    .getProgramAccounts(VAULT, {
      commitment: 'confirmed',
      encoding: 'base64',
      filters: [
        { memcmp: { offset: 0n, bytes: disc(LOCK_POSITION_DISCRIMINATOR), encoding: 'base64' } },
        { memcmp: { offset, bytes: who as never, encoding: 'base58' } },
      ],
    })
    .send();
}

