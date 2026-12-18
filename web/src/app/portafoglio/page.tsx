'use client';
import Link from 'next/link';
import useSWR from 'swr';
import { TxStatus, useTx } from '@/components/tx.tsx';
import { claimCreatorIxs, withdrawIxs } from '@/lib/actions.ts';
import { explorerAddress } from '@/lib/config.ts';
import { fetchWallet } from '@/lib/dashboard.ts';
import { date, short, tokens } from '@/lib/format.ts';
import { useApp } from '../providers.tsx';

const Token = ({ mint, symbol }: { mint: string; symbol?: string }) => (
  <Link href={`/token/${mint}`}>{symbol ?? short(mint)}</Link>
);

export default function Portafoglio() {
  const { rpc } = useApp();
  const tx = useTx();
  const who = tx.address;
  const { data, error } = useSWR(who ? ['wallet', who] : null, () => fetchWallet(rpc, who!), { refreshInterval: 15_000 });

  return (
    <>
      <h1>Il mio wallet</h1>
      <p className="lead">I tuoi token JAR, i lock, le quote da creatore e le ricompense da riscuotere, letti dalla blockchain.</p>
      {!who && <p>Collega un wallet per vedere i tuoi dati.</p>}
      {error && <p className="warn">Impossibile leggere i dati: {String(error.message ?? error)}</p>}
      {who && !data && !error && <p className="muted">Lettura dalla blockchain…</p>}
      {data && (
        <div className="two">
          <section className="panel quiet" aria-labelledby="hold-title">
            <h2 id="hold-title">Token</h2>
            {data.holdings.length === 0 ? (
              <p>Nessun token lanciato su JAR in questo wallet.</p>
            ) : (
              <dl className="facts">
                {data.holdings.map((h) => (
                  <div key={h.account} style={{ display: 'contents' }}>
                    <dt><Token mint={h.mint} symbol={h.launch.meta.symbol} /></dt>
                    <dd>{tokens(h.amount)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <section className="panel quiet" aria-labelledby="locks-title">
            <h2 id="locks-title">Lock</h2>
            {data.locks.length === 0 ? (
              <p>Nessun lock aperto in cui compari come proprietario o beneficiario.</p>
            ) : (
              <ul className="pending">
                {data.locks.map((l) => {
                  const p = l.position;
                  const canWithdraw = p.beneficiary === who && l.withdrawable > 0n;
                  return (
                    <li key={l.address}>
                      <strong>
                        {tokens(p.amount - p.withdrawn)} <Token mint={p.mint} symbol={l.launch?.meta.symbol} />
                      </strong>{' '}
                      ({l.role === 'entrambi' ? 'tuo' : l.role === 'proprietario' ? `a favore di ${short(p.beneficiary)}` : `da ${short(p.owner)}`})
                      <br />
                      <span className="muted">
                        {p.cliffTs === p.unlockTs ? `Si sblocca il ${date(p.unlockTs)}` : `Si libera gradualmente fino al ${date(p.unlockTs)}`}.{' '}
                        {l.withdrawable > 0n && `Prelevabili ora: ${tokens(l.withdrawable)}.`}
                      </span>{' '}
                      <a className="addr" href={explorerAddress(l.address)} target="_blank" rel="noreferrer">
                        {short(l.address)}
                      </a>
                      {canWithdraw && (
                        <div>
                          <button
                            className="primary"
                            disabled={tx.busy}
                            onClick={() => tx.run([{ label: 'Prelievo', build: (s) => withdrawIxs(s, p.mint, l.address, l.withdrawable) }])}
                          >
                            Preleva {tokens(l.withdrawable)}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="panel quiet" aria-labelledby="creator-title">
            <h2 id="creator-title">Token che hai creato</h2>
            {data.creator.length === 0 ? (
              <p>Questo wallet non ha creato token.</p>
            ) : (
              <ul className="pending">
                {data.creator.map((c) => (
                  <li key={c.mint}>
                    <strong><Token mint={c.mint} symbol={c.launch?.meta.symbol} /></strong>: da riscuotere {tokens(c.pending)}, già
                    riscossi {tokens(c.claimed)}.
                    {c.pending > 0n && (
                      <div>
                        <button className="primary" disabled={tx.busy} onClick={() => tx.run([{ label: 'Riscossione', build: (s) => claimCreatorIxs(s, c.mint) }])}>
                          Riscuoti {tokens(c.pending)}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="muted" style={{ marginTop: '0.6rem', fontSize: '0.9rem' }}>
              La quota del creatore cresce quando qualcuno raccoglie le tasse del token.
            </p>
          </section>

          <section className="panel quiet" aria-labelledby="rew-title">
            <h2 id="rew-title">Ricompense aperte</h2>
            {data.rewards.length === 0 ? (
              <p>Nessun periodo di ricompense aperto per i tuoi token.</p>
            ) : (
              <ul className="pending">
                {data.rewards.map((r) => (
                  <li key={r.address}>
                    <Token mint={r.epoch.mint} symbol={r.launch?.meta.symbol} />, periodo {String(r.epoch.epoch)}: si riscuote fino al{' '}
                    {date(r.epoch.claimEndTs)}. <Link href={`/token/${r.epoch.mint}#rewards-title`}>Vedi la tua quota</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
      <TxStatus state={tx.state} />
    </>
  );
}
