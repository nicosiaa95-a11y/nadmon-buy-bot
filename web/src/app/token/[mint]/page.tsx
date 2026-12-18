'use client';
import { address, isAddress } from '@solana/kit';
import Link from 'next/link';
import { use } from 'react';
import useSWR from 'swr';
import { BurnPanel, LinksPanel, LockPanel, RewardsPanel, TaxPanel } from '@/components/holder.tsx';
import { JarGauge } from '@/components/jar-gauge.tsx';
import { GraduatePanel, SniperBanner, TradePanel, useElapsed } from '@/components/trade.tsx';
import { explorerAddress } from '@/lib/config.ts';
import { CURVE_TOKENS, progressBps, spotPrice } from '@/lib/curve.ts';
import { STATUS_LABEL, type TokenView, curveOf, fetchToken } from '@/lib/data.ts';
import { date, pct, sol, tokens } from '@/lib/format.ts';
import { useApp } from '../../providers.tsx';

export default function TokenPage({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = use(params);
  if (!isAddress(mint)) return <p className="warn">Questo non è un indirizzo di token Solana valido.</p>;
  return <TokenLoader mint={mint} />;
}

function TokenLoader({ mint }: { mint: string }) {
  const { rpc } = useApp();
  const { data, error } = useSWR(['token', mint], () => fetchToken(rpc, address(mint)), { refreshInterval: 5_000 });
  if (error)
    return (
      <p className="warn">
        Token non trovato su questa rete. Controlla l&apos;indirizzo o la rete selezionata. ({String(error.message ?? error)})
      </p>
    );
  if (!data) return <p className="muted">Lettura del token dalla blockchain…</p>;
  if (!data.launch)
    return <p className="warn">Questo token esiste ma non è stato lanciato sul launchpad JAR.</p>;
  return <Token t={data} />;
}

function Token({ t }: { t: TokenView }) {
  const l = t.launch!;
  const elapsed = useElapsed(t);
  const c = curveOf(l);
  const progress = progressBps(c);
  const sold = CURVE_TOKENS - l.realToken;
  return (
    <>
      <div className="token-head">
        <div>
          <h1>{t.meta.name || 'Senza nome'}</h1>
          <span className="symbol">{t.meta.symbol}</span>
        </div>
        <span className={`status status-${l.status}`}>{STATUS_LABEL[l.status]}</span>
      </div>

      {l.status === 0 && <SniperBanner elapsed={elapsed} />}

      <div className="token-grid">
        <div>
          <section className="jar-panel" aria-label="Avanzamento della curva">
            <JarGauge bps={progress} size={130} done={l.status > 0} />
            <div>
              <p style={{ fontFamily: 'var(--font-display)', fontSize: '2.4rem', fontWeight: 800, margin: 0 }} className="num">
                {pct(progress, 1)}
              </p>
              <p className="muted">
                {tokens(sold, 0)} di {tokens(CURVE_TOKENS, 0)} token venduti dalla curva. Raccolti {sol(l.realSol, 2)}.
              </p>
            </div>
          </section>
          <dl className="facts" style={{ marginTop: '1.5rem' }}>
            <dt>Prezzo attuale</dt>
            <dd>{sol(spotPrice(c) * 1_000_000n, 4)} per milione di token</dd>
            <dt>Offerta</dt>
            <dd>{tokens(t.meta.supply, 0)} token</dd>
            <dt>Creato</dt>
            <dd>{date(l.createdAt)}</dd>
            <dt>Creatore</dt>
            <dd>
              <a className="addr" href={explorerAddress(l.creator)} target="_blank" rel="noreferrer">
                {l.creator}
              </a>
            </dd>
            <dt>Indirizzo del token</dt>
            <dd>
              <a className="addr" href={explorerAddress(t.mint)} target="_blank" rel="noreferrer">
                {t.mint}
              </a>
            </dd>
            {l.status === 2 && (
              <>
                <dt>Pool Raydium</dt>
                <dd>
                  <a className="addr" href={explorerAddress(l.pool)} target="_blank" rel="noreferrer">
                    {l.pool}
                  </a>
                </dd>
                <dt>Su Raydium dal</dt>
                <dd>{date(l.graduatedAt)}</dd>
              </>
            )}
            {t.links && (t.links.website || t.links.telegram || t.links.x) && (
              <>
                <dt>Link</dt>
                <dd style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  {t.links.website && <a href={t.links.website} target="_blank" rel="noreferrer nofollow">Sito</a>}
                  {t.links.telegram && <a href={t.links.telegram} target="_blank" rel="noreferrer nofollow">Telegram</a>}
                  {t.links.x && <a href={t.links.x} target="_blank" rel="noreferrer nofollow">X</a>}
                </dd>
              </>
            )}
          </dl>
          <p />
          <TaxPanel t={t} />
          <RewardsPanel t={t} />
          <LinksPanel t={t} />
        </div>
        <div>
          {l.status === 0 && <TradePanel t={t} elapsed={elapsed} />}
          {l.status === 1 && <GraduatePanel t={t} />}
          {l.status === 2 && (
            <section className="panel">
              <h2>Il token è su Raydium</h2>
              <p>
                La curva è chiusa. Il token si scambia sul pool Raydium creato alla graduation; la liquidità è bloccata per
                sempre perché i token LP sono stati bruciati.
              </p>
              <a className="button" href={explorerAddress(l.pool)} target="_blank" rel="noreferrer">
                Vedi il pool
              </a>
            </section>
          )}
          <LockPanel t={t} />
          <BurnPanel t={t} />
          <p className="muted">
            <Link href="/">Torna ai lanci</Link>
          </p>
        </div>
      </div>
    </>
  );
}
