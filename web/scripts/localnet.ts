// Validatore locale per provare l'app: programmi JAR + Raydium CPMM reale, protocollo
// inizializzato e due lanci di prova. Solo chiavi usa-e-getta in memoria; nessun fondo reale.
// Avvio: npm run localnet (poi, in un altro terminale, npm run dev).
import { generateKeyPairSigner } from '@solana/kit';
import { buyUntil, initProtocol, startLocalnet } from '../tests/chain/localnet.ts';
import { createLaunchIxs, prepareTokenIxs } from '@/lib/actions.ts';
import { CURVE_TOKENS } from '@/lib/curve.ts';

const net = await startLocalnet(8899);
process.on('SIGINT', () => {
  net.stop();
  process.exit(0);
});
const { feeReceiver } = await initProtocol(net);
const creator = await net.fund(10n);
const buyer = await net.fund(200n);

async function launch(name: string, symbol: string, taxBps: number) {
  const mint = await generateKeyPairSigner();
  await net.send(
    creator,
    await createLaunchIxs(creator, mint, {
      name,
      symbol,
      uri: `https://example.com/${symbol.toLowerCase()}.json`,
      taxBps,
      split: { burnBps: 2_500, rewardsBps: 5_000, creatorBps: 1_500, liquidityBps: 1_000 },
      website: 'https://example.com',
      telegram: '',
      x: '',
    }),
  );
  await net.send(creator, await prepareTokenIxs(creator, mint.address));
  return mint.address;
}

const a = await launch('Prova Miele', 'MIELE', 300);
await buyUntil(net, buyer, a, feeReceiver.address, (CURVE_TOKENS * 65n) / 100n);
const b = await launch('Prova Vetro', 'VETRO', 500);

console.log(`
Validatore locale pronto su http://127.0.0.1:8899
Lanci di prova:
  ${a}  (curva al 35%)
  ${b}  (appena creato: anti-sniper attivo per 30 minuti)
Riceve le commissioni: ${feeReceiver.address}

Per comprare dal browser: collega un wallet impostato sulla rete locale e chiedi SOL di prova con
  solana airdrop 10 <tuo indirizzo> --url http://127.0.0.1:8899
Ctrl+C per fermare (il registro del validatore viene cancellato).
`);
await new Promise(() => {});
