// Deploy dei cinque programmi JAR e inizializzazione del protocollo, su devnet o su un
// validatore locale (prova generale). Il mainnet è rifiutato: richiede l'approvazione
// esplicita del proprietario (CLAUDE.md, regola 2) e i controlli dell'ADR 0006.
//
//   npm run deploy -- [--url URL] [--chiavi DIR] [--rapporto FILE]
//
// --url      RPC (default https://api.devnet.solana.com). Ammessi solo devnet e 127.0.0.1.
// --chiavi   cartella delle chiavi usa-e-getta (default ~/.jar-devnet, fuori dal repository):
//            deployer, admin, tre guardian, publisher, destinatario delle commissioni. Le
//            chiavi mancanti vengono create. Le chiavi dei program ID sono in target/deploy
//            (ignorate da git). Nessuna chiave viene stampata o copiata nel repository.
// --prova    dopo il deploy crea un token di prova, lo prepara e ne compra 0,01 SOL: le firme
//            finiscono nel rapporto (verifica d'uso reale, Definition of Done punto 6).
// --rapporto file JSON con indirizzi pubblici, impronte dei .so e firme (default
//            deployments/<rete>.json).
//
// Si può rilanciare: i programmi già pubblicati con lo stesso codice e gli account già
// inizializzati vengono saltati.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import {
  type Address,
  type TransactionSigner,
  address,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  getAddressEncoder,
  generateKeyPairSigner,
  getProgramDerivedAddress,
  lamports,
} from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import { fetchMaybeConfig, getInitializeInstructionAsync } from '@/clients/jar_governance/index.ts';
import { buyIxs, createLaunchIxs, initSolBuybackIxs, prepareTokenIxs } from '@/lib/actions.ts';
import { solTreasuryPda } from '@/lib/data.ts';
import {
  AMM_CONFIG,
  CPMM_PROGRAM,
  FACTORY,
  GOVERNANCE,
  LAUNCHPAD,
  MODULE_LAUNCHPAD,
  MODULE_TAX,
  MODULE_VAULT,
  TAX,
  VAULT,
  configPda,
  pausePda,
} from '@/lib/jar.ts';
import { sendIxs } from '@/lib/send.ts';
import { ROOT } from './epoch.ts';

const DEVNET_GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
const LOADER = address('BPFLoaderUpgradeab1e11111111111111111111111');
const BIN = process.env.SOLANA_BIN ?? path.join(homedir(), '.local/share/solana/active/bin');
const SOL = 1_000_000_000n;
// Parametri della governance su devnet: 2 guardian su 3, attesa di 48 ore.
const THRESHOLD = 2;
const TIMELOCK_SECS = 2n * 86_400n;

export const PROGRAMS: [string, Address][] = [
  ['jar_governance', GOVERNANCE],
  ['jar_vault', VAULT],
  ['jar_factory', FACTORY],
  ['jar_tax_engine', TAX],
  ['jar_launchpad', LAUNCHPAD],
];

function option(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const sol = (l: bigint) => `${(Number(l) / 1e9).toFixed(3)} SOL`;
const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const cli = (args: string[]) => execFileSync(path.join(BIN, 'solana'), args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** Legge una chiave usa-e-getta; se manca la crea (permessi 600). */
async function key(dir: string, name: string): Promise<TransactionSigner & { file: string }> {
  const file = path.join(dir, `${name}.json`);
  if (!existsSync(file)) {
    execFileSync(path.join(BIN, 'solana-keygen'), ['new', '--no-bip39-passphrase', '--silent', '--force', '-o', file], { stdio: 'ignore' });
    chmodSync(file, 0o600);
  }
  const s = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(file, 'utf8'))));
  return { ...s, file };
}

/** ELF64: e_flags all'offset 48. Devnet accetta solo SBPFv3 (flag 3). */
function sbpfVersion(so: Uint8Array) {
  return new DataView(so.buffer, so.byteOffset).getUint32(48, true);
}

async function main() {
  const url = option('--url') ?? 'https://api.devnet.solana.com';
  const rpc = createSolanaRpc(url);
  const genesis = await rpc.getGenesisHash().send();
  const local = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(url);
  if (genesis !== DEVNET_GENESIS && !local) {
    throw new Error(`Rete rifiutata (genesis ${genesis}): sono ammessi solo devnet e un validatore locale. Il mainnet richiede l'approvazione del proprietario.`);
  }
  const cluster = genesis === DEVNET_GENESIS ? 'devnet' : 'localnet';
  console.log(`Rete: ${cluster} (${url})`);

  const dir = option('--chiavi') ?? path.join(homedir(), '.jar-devnet');
  if (path.resolve(dir).startsWith(ROOT + path.sep)) throw new Error('La cartella delle chiavi deve stare fuori dal repository');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const deployer = await key(dir, 'deployer');
  const admin = await key(dir, 'admin');
  const guardians = [await key(dir, 'guardiano-1'), await key(dir, 'guardiano-2'), await key(dir, 'guardiano-3')];
  const publisher = await key(dir, 'publisher');
  const feeReceiver = await key(dir, 'commissioni');
  console.log(`Deployer: ${deployer.address}`);

  // Controlli sui programmi compilati: chiave del program ID giusta e formato accettato.
  const builds = PROGRAMS.map(([name, id]) => {
    const so = new Uint8Array(readFileSync(path.join(ROOT, 'target/deploy', `${name}.so`)));
    const kp = path.join(ROOT, 'target/deploy', `${name}-keypair.json`);
    const fromKey = execFileSync(path.join(BIN, 'solana-keygen'), ['pubkey', kp], { encoding: 'utf8' }).trim();
    if (fromKey !== id) throw new Error(`${name}: la chiave ${kp} non corrisponde al program ID ${id}`);
    if (sbpfVersion(so) !== 3) throw new Error(`${name}: il .so non è SBPFv3 (flag ${sbpfVersion(so)}): ricompila con anchor build`);
    return { name, id, so, kp, hash: sha256(so) };
  });

  // Raydium CPMM deve esistere sulla rete (la graduation lo usa).
  const ray = await rpc.getAccountInfo(CPMM_PROGRAM, { encoding: 'base64' }).send();
  const ammConfig = await rpc.getAccountInfo(AMM_CONFIG, { encoding: 'base64' }).send();
  if (!ray.value?.executable || !ammConfig.value) throw new Error('Raydium CPMM o la sua configurazione non ci sono su questa rete');

  // SOL necessari: affitto dei programmi non ancora pubblicati + un buffer temporaneo + margine.
  const todo: typeof builds = [];
  for (const b of builds) {
    const acc = await rpc.getAccountInfo(b.id, { encoding: 'base64' }).send();
    if (acc.value) {
      const dump = path.join(dir, `${b.name}.onchain.so`);
      cli(['program', 'dump', b.id, dump, '--url', url, '--keypair', deployer.file]);
      const onchain = readFileSync(dump).subarray(0, b.so.length);
      if (sha256(onchain) === b.hash) {
        console.log(`${b.name}: già pubblicato con lo stesso codice, salto`);
        continue;
      }
    }
    todo.push(b);
  }
  const rent = async (n: number) => BigInt(await rpc.getMinimumBalanceForRentExemption(BigInt(n + 45)).send());
  let need = SOL / 2n;
  let biggest = 0n;
  for (const b of todo) {
    const r = await rent(b.so.length);
    need += r;
    if (r > biggest) biggest = r;
  }
  need += biggest;
  const have = BigInt((await rpc.getBalance(deployer.address).send()).value);
  if (have < need) {
    console.log(`Servono circa ${sol(need)} sul deployer, ce ne sono ${sol(have)}.`);
    console.log(`Manda SOL di ${cluster} a ${deployer.address} (devnet: faucet.solana.com) e rilancia.`);
    process.exit(3);
  }

  const report: Record<string, unknown> = {
    rete: cluster,
    genesis,
    data: new Date().toISOString(),
    deployer: deployer.address,
    programmi: {} as Record<string, unknown>,
  };
  for (const b of todo) {
    console.log(`${b.name}: pubblicazione (${b.so.length} byte)…`);
    const out = cli([
      'program', 'deploy', path.join(ROOT, 'target/deploy', `${b.name}.so`),
      '--program-id', b.kp,
      '--keypair', deployer.file,
      '--upgrade-authority', deployer.file,
      '--url', url,
      '--use-rpc',
      '--commitment', 'confirmed',
    ]);
    const sig = out.match(/Signature: (\w+)/)?.[1];
    console.log(`  fatto${sig ? `: ${sig}` : ''}`);
    (report.programmi as Record<string, unknown>)[b.name] = { firma: sig ?? null };
  }
  for (const b of builds) {
    const shown = cli(['program', 'show', b.id, '--url', url, '--keypair', deployer.file, '--output', 'json']);
    const info = JSON.parse(shown) as { authority: string; programdataAddress: string };
    (report.programmi as Record<string, Record<string, unknown>>)[b.name] = {
      ...((report.programmi as Record<string, Record<string, unknown>>)[b.name] ?? {}),
      id: b.id,
      sha256_so: b.hash,
      upgrade_authority: info.authority,
      programdata: info.programdataAddress,
    };
  }

  // Inizializzazione: governance (solo l'upgrade authority può farla) e tesoro del buyback.
  const cfg = await fetchMaybeConfig(rpc, await configPda(), { commitment: 'confirmed' });
  const signatures: Record<string, string> = {};
  if (!cfg.exists) {
    // Il destinatario delle commissioni e il publisher devono esistere come conti.
    const fund: Address[] = [];
    for (const a of [feeReceiver.address, publisher.address]) {
      if (BigInt((await rpc.getBalance(a).send()).value) === 0n) fund.push(a);
    }
    if (fund.length) {
      signatures.fondi_ruoli = await sendIxs(
        rpc,
        deployer,
        fund.map((a) => getTransferSolInstruction({ source: deployer, destination: a, amount: lamports(SOL / 100n) })),
      );
    }
    const [programData] = await getProgramDerivedAddress({ programAddress: LOADER, seeds: [getAddressEncoder().encode(GOVERNANCE)] });
    signatures.initialize = await sendIxs(rpc, deployer, [
      await getInitializeInstructionAsync({
        authority: deployer,
        programData,
        pauseVault: await pausePda(MODULE_VAULT),
        pauseLaunchpad: await pausePda(MODULE_LAUNCHPAD),
        pauseTax: await pausePda(MODULE_TAX),
        admin: admin.address,
        guardians: guardians.map((g) => g.address),
        threshold: THRESHOLD,
        timelockSecs: TIMELOCK_SECS,
        rewardPublisher: publisher.address,
        feeReceiver: feeReceiver.address,
      }),
    ]);
    console.log(`Governance inizializzata: ${signatures.initialize}`);
  } else {
    console.log('Governance già inizializzata, salto');
  }
  const treasury = await solTreasuryPda();
  if (!(await rpc.getAccountInfo(treasury, { encoding: 'base64' }).send()).value) {
    signatures.tesoro_buyback = await sendIxs(rpc, deployer, await initSolBuybackIxs(deployer));
    console.log(`Tesoro del buyback creato: ${signatures.tesoro_buyback}`);
  }

  // Verifica finale letta dalla rete.
  const c = (await fetchMaybeConfig(rpc, await configPda(), { commitment: 'confirmed' }));
  if (!c.exists) throw new Error('Configurazione della governance assente dopo l\'inizializzazione');
  const g = c.data;
  report.governance = {
    config: c.address,
    admin: g.admin,
    guardiani: g.guardians.slice(0, g.guardianCount),
    soglia: g.guardianThreshold,
    attesa_secondi: Number(g.timelockSecs),
    publisher: g.rewardPublisher,
    destinatario_commissioni: g.feeReceiver,
  };
  report.tesoro_buyback = treasury;
  if (process.argv.includes('--prova')) {
    const m = await generateKeyPairSigner();
    signatures.prova_crea_token = await sendIxs(
      rpc,
      deployer,
      await createLaunchIxs(deployer, m, {
        name: 'Prova JAR',
        symbol: 'PJAR',
        uri: 'https://example.com/pjar.json',
        taxBps: 300,
        split: { burnBps: 2_500, rewardsBps: 2_500, creatorBps: 2_500, liquidityBps: 2_500 },
        website: '',
        telegram: '',
        x: '',
      }),
    );
    signatures.prova_prepara = await sendIxs(rpc, deployer, await prepareTokenIxs(deployer, m.address));
    signatures.prova_acquisto = await sendIxs(rpc, deployer, await buyIxs(deployer, m.address, g.feeReceiver, SOL / 100n, 0n));
    report.token_di_prova = m.address;
    console.log(`Prova d'uso: token ${m.address} creato e comprato (${signatures.prova_acquisto})`);
  }
  report.firme = signatures;
  report.raydium_cpmm = CPMM_PROGRAM;

  const out = option('--rapporto') ?? path.join(ROOT, 'deployments', `${cluster}.json`);
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  console.log(`Rapporto: ${path.relative(process.cwd(), out)}`);
  console.log(`Per il sito: NEXT_PUBLIC_CLUSTER=${cluster === 'devnet' ? 'devnet' : 'localnet'} NEXT_PUBLIC_RPC_URL=${url}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
