'use client';
import { address, isAddress } from '@solana/kit';
import { useState } from 'react';
import useSWR from 'swr';
import { useApp } from '@/app/providers.tsx';
import { burnIxs, claimCreatorIxs, collectTaxesIxs, lockIxs, setLinksIxs, withdrawIxs } from '@/lib/actions.ts';
import { fee } from '@/lib/curve.ts';
import { type TokenView, fetchPositions, fetchWithheldAccounts } from '@/lib/data.ts';
import { date, parseAmount, pct, tokens } from '@/lib/format.ts';
import { linksError } from '@/lib/validate.ts';
import { TxStatus, useTx } from './tx.tsx';

const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function LockPanel({ t }: { t: TokenView }) {
  const { rpc } = useApp();
  const tx = useTx();
  const [amount, setAmount] = useState('');
  const [beneficiary, setBeneficiary] = useState('');
  const [unlock, setUnlock] = useState(() => toLocalInput(new Date(Date.now() + 30 * 86_400_000)));
  const [vesting, setVesting] = useState(false);
  const positions = useSWR(tx.address ? ['positions', t.mint, tx.address] : null, () =>
    fetchPositions(rpc, t.mint, tx.address!, t.now),
  );

  const units = parseAmount(amount, 6);
  const unlockTs = BigInt(Math.floor(new Date(unlock).getTime() / 1000));
  const benef = beneficiary.trim() === '' ? tx.address : isAddress(beneficiary.trim()) ? address(beneficiary.trim()) : null;
  const error =
    beneficiary.trim() !== '' && !benef
      ? 'Indirizzo del beneficiario non valido'
      : unlockTs <= t.now
        ? 'La data di sblocco deve essere nel futuro'
        : null;

  async function lock() {
    if (!units || !benef || error) return;
    const nonce = BigInt(Date.now());
    await tx.run(
      [
        {
          label: 'Lock',
          build: (s) =>
            lockIxs(s, t.mint, { nonce, amount: units, cliffTs: vesting ? t.now + 120n : unlockTs, unlockTs, beneficiary: benef }),
        },
      ],
      () => setAmount(''),
    );
  }

  return (
    <section className="panel quiet" aria-labelledby="lock-title">
      <h2 id="lock-title">Blocca token</h2>
      <p className="muted">
        I token restano nel vault fino allo sblocco e nessuno, nemmeno JAR, può toglierli prima. Chi li riceve allo
        sblocco continua a prendere le ricompense dei detentori. Sul lock non paghi la tassa del token: il vault trattiene
        solo l&apos;1% per il buyback di JAR.
      </p>
      {positions.data && positions.data.length > 0 && (
        <>
          <h3>I tuoi lock</h3>
          <ul className="positions">
            {positions.data.map((r) => (
              <li key={r.address}>
                <span className="num">
                  {tokens(r.position.amount - r.position.withdrawn)} token, sblocco {date(r.position.unlockTs)}
                  {r.position.cliffTs !== r.position.unlockTs && ' (graduale)'}
                </span>
                {r.withdrawable > 0n ? (
                  <button
                    disabled={tx.busy}
                    onClick={() => tx.run([{ label: 'Prelievo', build: (s) => withdrawIxs(s, t.mint, r.address, r.withdrawable) }])}
                  >
                    Preleva {tokens(r.withdrawable)}
                  </button>
                ) : (
                  <span className="muted">Ancora bloccati</span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="field-row">
        <label>
          Quantità
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          {units ? <small>Nel vault: {tokens(units - fee(units, 100n))} token</small> : null}
        </label>
        <label>
          Sblocco
          <input type="datetime-local" value={unlock} onChange={(e) => setUnlock(e.target.value)} />
        </label>
      </div>
      <label>
        Beneficiario
        <small>Chi potrà prelevare allo sblocco. Vuoto: il tuo wallet.</small>
        <input value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} placeholder={tx.address ?? 'Indirizzo Solana'} />
      </label>
      <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', margin: '0.8rem 0' }}>
        <input type="checkbox" checked={vesting} onChange={(e) => setVesting(e.target.checked)} style={{ width: 'auto' }} />
        Sblocco graduale: i token si liberano poco per volta da subito fino alla data scelta
      </label>
      {error && <p className="warn">{error}</p>}
      <button className="primary" disabled={!tx.signer || tx.busy || !units || !!error} onClick={lock}>
        Blocca
      </button>
      <TxStatus state={tx.state} />
    </section>
  );
}

export function BurnPanel({ t }: { t: TokenView }) {
  const tx = useTx();
  const [amount, setAmount] = useState('');
  const units = parseAmount(amount, 6);
  return (
    <section className="panel quiet" aria-labelledby="burn-title">
      <h2 id="burn-title">Brucia token</h2>
      <p className="muted">I token bruciati spariscono per sempre e l&apos;offerta totale scende. Non si torna indietro.</p>
      <label>
        Quantità
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
      </label>
      <p />
      <button disabled={!tx.signer || tx.busy || !units} onClick={() => units && tx.run([{ label: 'Burn', build: (s) => burnIxs(s, t.mint, units) }], () => setAmount(''))}>
        Brucia per sempre
      </button>
      <TxStatus state={tx.state} />
    </section>
  );
}

export function TaxPanel({ t }: { t: TokenView }) {
  const { rpc } = useApp();
  const tx = useTx();
  const tax = t.tax;
  const isCreator = tx.address !== null && t.record?.creator === tx.address;
  if (!t.record) return null;
  const parts = [
    ['Bruciata', t.record.split.burnBps],
    ['Ai detentori', t.record.split.rewardsBps],
    ['Al creatore', t.record.split.creatorBps],
    ['Liquidità', t.record.split.liquidityBps],
  ] as const;
  const above = t.record.taxBps - 100;
  return (
    <section className="panel quiet" aria-labelledby="tax-title">
      <h2 id="tax-title">Tassa del token</h2>
      <p>
        {pct(t.record.taxBps, 1)} su ogni trasferimento: 1% al buyback di JAR
        {above > 0 &&
          parts
            .filter(([, b]) => b > 0)
            .map(([k, b]) => `, ${pct(Math.floor((above * b) / 10_000), 2)} ${k.toLowerCase()}`)
            .join('')}
        . Fissata alla creazione, non cambia più.
      </p>
      {tax ? (
        <dl className="facts">
          <dt>Raccolta finora</dt>
          <dd>{tokens(tax.totalCollected)}</dd>
          <dt>Bruciata</dt>
          <dd>{tokens(tax.totalBurned)}</dd>
          <dt>Per i detentori, in attesa</dt>
          <dd>{tokens(tax.rewardsPending)}</dd>
          <dt>Al creatore, da riscuotere</dt>
          <dd>{tokens(tax.creatorPending)}</dd>
          <dt>Per la liquidità, in attesa</dt>
          <dd>{tokens(tax.liquidityPending)}</dd>
        </dl>
      ) : (
        <p className="muted">I conti delle tasse di questo token non sono ancora stati preparati.</p>
      )}
      <p />
      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <button
          disabled={!tx.signer || tx.busy || !tax}
          onClick={() =>
            tx.run([
              {
                label: 'Raccolta delle tasse',
                build: async () => collectTaxesIxs(t.mint, await fetchWithheldAccounts(rpc, t.mint)),
              },
            ])
          }
        >
          Raccogli e dividi le tasse
        </button>
        {isCreator && tax && tax.creatorPending > 0n && (
          <button className="primary" disabled={tx.busy} onClick={() => tx.run([{ label: 'Riscossione', build: (s) => claimCreatorIxs(s, t.mint) }])}>
            Riscuoti {tokens(tax.creatorPending)} token
          </button>
        )}
      </div>
      <p className="muted" style={{ marginTop: '0.6rem', fontSize: '0.9rem' }}>
        Chiunque può raccogliere le tasse: paga solo la rete. Le ricompense dei detentori si distribuiscono a periodi, con
        la prova pubblicata on-chain per ogni periodo.
      </p>
      <TxStatus state={tx.state} />
    </section>
  );
}

export function LinksPanel({ t }: { t: TokenView }) {
  const tx = useTx();
  const [l, setL] = useState({ website: t.links?.website ?? '', telegram: t.links?.telegram ?? '', x: t.links?.x ?? '' });
  if (!t.record || tx.address !== t.record.creator) return null;
  const err = linksError(l);
  return (
    <section className="panel quiet" aria-labelledby="links-title">
      <h2 id="links-title">Link del token</h2>
      <p className="muted">Sei il creatore: puoi cambiare solo i link. Tutto il resto del token è immutabile.</p>
      <label>
        Sito
        <input value={l.website} onChange={(e) => setL({ ...l, website: e.target.value.trim() })} />
      </label>
      <div className="field-row">
        <label>
          Telegram
          <input value={l.telegram} onChange={(e) => setL({ ...l, telegram: e.target.value.trim() })} />
        </label>
        <label>
          X
          <input value={l.x} onChange={(e) => setL({ ...l, x: e.target.value.trim() })} />
        </label>
      </div>
      {err && <p className="warn">{err}</p>}
      <p />
      <button disabled={tx.busy || !!err} onClick={() => tx.run([{ label: 'Aggiornamento dei link', build: (s) => setLinksIxs(s, t.mint, l) }])}>
        Salva i link
      </button>
      <TxStatus state={tx.state} />
    </section>
  );
}

