// Strumento del publisher delle ricompense (ADR 0008). Due passi separati, così il file si può
// controllare prima di firmare:
//
//   npm run rewards -- prepara <mint> [--rpc URL] [--fine <unix>]
//     ricostruisce i saldi dalla blockchain, calcola le quote con jar-snapshot e scrive
//     public/rewards/<mint>/<epoch>-dati.json e <epoch>.json (serviti dal sito).
//
//   npm run rewards -- pubblica <mint> <epoch> --chiave <file keypair> [--rpc URL]
//     ricontrolla il file e pubblica la radice. La chiave deve essere quella del publisher
//     registrato nella governance: solo keypair usa-e-getta di localnet/devnet, mai committate.
//
//   npm run rewards -- verifica <mint> <epoch> [--dati <file>] [--rpc URL]
//     verifica indipendente (per chiunque, in particolare i guardian): ricostruisce i dati del
//     periodo dalla blockchain, ricalcola le quote e confronta la radice pubblicata. Senza
//     --dati usa public/rewards/<mint>/<epoch>-dati.json. Esce con codice 2 se trova problemi.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { address, createKeyPairSignerFromBytes, createSolanaRpc } from '@solana/kit';
import { publishRewardEpochIxs } from '@/lib/actions.ts';
import { clusterTime } from '@/lib/data.ts';
import { leafHash, merkleRoot, parseClaimFile, toHex } from '@/lib/rewards.ts';
import { sendIxs } from '@/lib/send.ts';
import { ROOT, ensureSnapshotBin, prepareEpoch, verifyEpoch } from './epoch.ts';

const PUBLIC = path.join(ROOT, 'web/public/rewards');

function option(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const [cmd, mintArg, epochArg] = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !all[i - 1]?.startsWith('--'));
  const rpc = createSolanaRpc(option('--rpc') ?? 'http://127.0.0.1:8899');
  if (!cmd || !mintArg) throw new Error('uso: prepara <mint> | pubblica <mint> <epoch> --chiave <file> | verifica <mint> <epoch> [--dati <file>]');
  const mint = address(mintArg);

  if (cmd === 'prepara') {
    ensureSnapshotBin();
    const end = option('--fine') ? BigInt(option('--fine')!) : (await clusterTime(rpc)) - 60n;
    const { file, dataPath, rowsPath } = await prepareEpoch(rpc, mint, end, PUBLIC);
    console.log(`Periodo ${file.epoch}: ${file.claims.length} righe, totale ${file.total}`);
    console.log(`radice    ${toHex(file.root)}`);
    console.log(`data_hash ${toHex(file.dataHash)}`);
    console.log(`File: ${path.relative(process.cwd(), dataPath)} e ${path.relative(process.cwd(), rowsPath)}`);
    console.log('Controllali, poi esegui "pubblica". Dopo la pubblicazione restano 24 ore per contestare.');
    return;
  }

  if (cmd === 'pubblica') {
    if (!epochArg) throw new Error('manca il numero del periodo');
    const keyPath = option('--chiave');
    if (!keyPath) throw new Error('manca --chiave <file keypair del publisher>');
    const file = parseClaimFile(JSON.parse(readFileSync(path.join(PUBLIC, mint, `${epochArg}.json`), 'utf8')));
    // Ricontrollo indipendente: radice ricalcolata dalle righe, hash dei dati dal file su disco.
    const leaves = await Promise.all(file.claims.map((c) => leafHash(file.mint, file.epoch, c.index, c.wallet, c.amount)));
    if (toHex(await merkleRoot(leaves)) !== toHex(file.root)) throw new Error('La radice non corrisponde alle righe');
    const data = readFileSync(path.join(PUBLIC, mint, `${epochArg}-dati.json`));
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    if (toHex(hash) !== toHex(file.dataHash)) throw new Error('Il file dei dati non corrisponde al data_hash');
    if (file.mint !== mint) throw new Error('Il file è di un altro token');
    const signer = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(keyPath, 'utf8'))));
    const sig = await sendIxs(rpc, signer, await publishRewardEpochIxs(signer, mint, file));
    console.log(`Pubblicato il periodo ${file.epoch}: ${sig}`);
    return;
  }
  if (cmd === 'verifica') {
    if (!epochArg) throw new Error('manca il numero del periodo');
    ensureSnapshotBin();
    const data = readFileSync(option('--dati') ?? path.join(PUBLIC, mint, `${epochArg}-dati.json`));
    const problems = await verifyEpoch(rpc, mint, BigInt(epochArg), data);
    if (problems.length === 0) {
      console.log(`Periodo ${epochArg}: dati e radice corrispondono alla blockchain. Nessun problema.`);
      return;
    }
    console.log(`Periodo ${epochArg}: TROVATI PROBLEMI. I guardian devono annullarlo entro le 24 ore di contestazione.`);
    for (const p of problems) console.log(`- ${p}`);
    process.exit(2);
  }
  throw new Error(`comando sconosciuto: ${cmd}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
