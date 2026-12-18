// Modifiche della governance viste dalla dashboard, su Surfpool (l'attesa è di 48 ore):
// accodata dall'amministratore, visibile con la data di esecuzione, rifiutata prima del
// tempo, eseguita da chiunque dopo.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { type TransactionSigner, generateKeyPairSigner } from '@solana/kit';
import { fetchConfig, getQueueChangeInstructionAsync } from '@/clients/jar_governance/index.ts';
import { executeChangeIxs, fetchPendingChanges } from '@/lib/dashboard.ts';
import { clusterTime } from '@/lib/data.ts';
import { changePda, configPda } from '@/lib/jar.ts';
import { explainError } from '@/lib/send.ts';
import { SOL, type Localnet, initProtocol, startSurfnet } from './localnet.ts';

let net: Localnet;
let admin: TransactionSigner;

before(async () => {
  net = await startSurfnet();
  ({ admin } = await initProtocol(net));
  await net.rpc.requestAirdrop(admin.address, SOL as never).send();
  while ((await net.balance(admin.address)) === 0n) await new Promise((r) => setTimeout(r, 200));
});

after(() => net?.stop());

test('una modifica accodata si vede, non si esegue prima di 48 ore, poi la esegue chiunque', async () => {
  const receiver = await generateKeyPairSigner();
  const configAddr = await configPda();
  const config = (await fetchConfig(net.rpc, configAddr, { commitment: 'confirmed' })).data;
  const pending = await changePda(config.nextChangeId);
  await net.send(admin, [
    await getQueueChangeInstructionAsync({ admin, pending, change: { __kind: 'SetFeeReceiver', receiver: receiver.address } }),
  ]);
  const now = await clusterTime(net.rpc);
  const [row] = await fetchPendingChanges(net.rpc);
  assert.equal(row.address, pending);
  assert.match(row.text, /Nuovo destinatario delle commissioni/);
  assert.equal(row.executable, false);
  assert.ok(row.pending.eta >= now + 48n * 3600n - 5n);

  const anyone = await net.fund(1n);
  try {
    await net.send(anyone, await executeChangeIxs(row));
    assert.fail('eseguita prima del tempo');
  } catch (e) {
    assert.equal(explainError(e), 'Timelock non ancora trascorso');
  }

  await net.timeTravel(49n * 3600n);
  const [ready] = await fetchPendingChanges(net.rpc);
  assert.equal(ready.executable, true);
  await net.send(anyone, await executeChangeIxs(ready));
  assert.equal((await fetchConfig(net.rpc, configAddr, { commitment: 'confirmed' })).data.feeReceiver, receiver.address);
  assert.deepEqual(await fetchPendingChanges(net.rpc), []);
});
