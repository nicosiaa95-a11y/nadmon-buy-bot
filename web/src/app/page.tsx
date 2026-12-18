'use client';
import Link from 'next/link';
import useSWR from 'swr';
import { JarGauge } from '@/components/jar-gauge.tsx';
import { STATUS_LABEL, fetchLaunches } from '@/lib/data.ts';
import { date, pct, sol } from '@/lib/format.ts';
import { useApp } from './providers.tsx';

export default function Home() {
  const { rpc } = useApp();
  const { data, error, isLoading } = useSWR('launches', () => fetchLaunches(rpc), { refreshInterval: 10_000 });
  const latest = data?.[0];

  return (
    <>
      <section className="hero">
        <div>
          <h1>Token sotto vetro.</h1>
          <p className="lead">
            Lancia un token su una curva uguale per tutti. Tassa, sblocchi, commissioni e autorità si leggono sulla
            blockchain, e nessun amministratore può toccare i fondi depositati.
          </p>
          <p className="muted">
            Nei primi 30 minuti di ogni lancio chi compra paga una commissione che scende dal 50% all&apos;1% e non può
            prendere più di 1 milione di token per volta. Metà delle commissioni compra JAR e lo brucia.
          </p>
          <div className="actions">
            <Link href="/crea" className="button primary">
              Crea un token
            </Link>
            <Link href="/trasparenza" className="button">
              Cosa può fare la governance
            </Link>
          </div>
        </div>
        <div className="hero-jar">
          <JarGauge bps={latest?.progressBps ?? 0n} size={150} done={latest ? latest.launch.status > 0 : false} />
          {latest ? (
            <p>
              Ultimo lancio: <Link href={`/token/${latest.launch.mint}`}>{latest.meta.name}</Link>, curva al{' '}
              {pct(latest.progressBps, 1)}
            </p>
          ) : (
            <p className="muted">Barattolo vuoto: ancora nessun lancio.</p>
          )}
        </div>
      </section>

      <section aria-labelledby="lanci">
        <h2 id="lanci">Lanci</h2>
        {error && <p className="warn">Impossibile leggere i lanci dalla rete: {String(error.message ?? error)}</p>}
        {isLoading && <p className="muted">Lettura dei lanci dalla blockchain…</p>}
        {data && data.length === 0 && (
          <div className="empty">
            <p>Su questa rete non c&apos;è ancora nessun lancio.</p>
            <Link href="/crea" className="button primary">
              Crea il primo token
            </Link>
          </div>
        )}
        {data && data.length > 0 && (
          <>
            <div className="launch-head" aria-hidden="true">
              <span />
              <span>Token</span>
              <span>Stato</span>
              <span className="hide-s">Prezzo per milione</span>
              <span className="hide-s">Creato</span>
            </div>
            <ul className="launch-list">
              {data.map((r) => (
                <li key={r.address}>
                  <Link href={`/token/${r.launch.mint}`}>
                    <JarGauge bps={r.progressBps} size={36} done={r.launch.status > 0} />
                    <span className="name">
                      <strong>{r.meta.name || 'Senza nome'}</strong>
                      <span className="muted">{r.meta.symbol}</span>
                    </span>
                    <span>
                      {STATUS_LABEL[r.launch.status] ?? '—'}
                      {r.launch.status === 0 && <span className="muted num"> ({pct(r.progressBps, 1)})</span>}
                    </span>
                    <span className="hide-s num">{sol(r.priceLamports * 1_000_000n, 4)}</span>
                    <span className="hide-s muted">{date(r.launch.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </>
  );
}
