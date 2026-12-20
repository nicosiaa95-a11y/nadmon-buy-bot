'use client';
import useSWR from 'swr';
import { TxStatus, useTx } from '@/components/tx.tsx';
import { buybackJarWithSolIxs } from '@/lib/actions.ts';
import { explorerAddress } from '@/lib/config.ts';
import { executeChangeIxs, fetchPendingChanges } from '@/lib/dashboard.ts';
import { fetchTransparency } from '@/lib/data.ts';
import { date, duration, short, sol, tokens } from '@/lib/format.ts';
import { FACTORY, GOVERNANCE, LAUNCHPAD, TAX, VAULT } from '@/lib/jar.ts';
import { useApp } from '../providers.tsx';

const DEFAULT = '11111111111111111111111111111111';
const MODULES = ['Vault (lock e burn)', 'Launchpad (lanci e acquisti)', 'Motore delle tasse (liquidità e buyback)'];
const PROGRAMS = [
  ['Governance', GOVERNANCE],
  ['Vault', VAULT],
  ['Creazione token', FACTORY],
  ['Motore delle tasse', TAX],
  ['Launchpad', LAUNCHPAD],
] as const;

const Addr = ({ a }: { a: string }) => (
  <a className="addr" href={explorerAddress(a)} target="_blank" rel="noreferrer" title={a}>
    {short(a)}
  </a>
);

export default function Trasparenza() {
  const { rpc } = useApp();
  const tx = useTx();
  const { data, error } = useSWR('transparency', () => fetchTransparency(rpc), { refreshInterval: 10_000 });
  const pending = useSWR('pending-changes', () => fetchPendingChanges(rpc), { refreshInterval: 10_000 });
  const exec = useTx();
  const jarSet = data && data.config.jarMint !== DEFAULT;
  const nextBuyback = data?.buyback && data.buyback.lastBuybackTs > 0n ? data.buyback.lastBuybackTs + 900n - data.now : 0n;

  return (
    <>
      <h1>Trasparenza</h1>
      <p className="lead">
        Chi governa The Last Degen, cosa può fare e cosa non potrà mai fare. Tutti i dati sono letti dalla blockchain in questo
        momento.
      </p>

      <h2>Cosa nessuno può fare</h2>
      <ul className="cannot">
        <li>Prendere o spostare i token bloccati, i SOL sulle curve o i fondi in attesa nel motore delle tasse.</li>
        <li>Cambiare nome, offerta, tassa o ripartizione di un token dopo la creazione, o crearne di nuovi.</li>
        <li>
          Cambiare le commissioni: 1% su acquisti e vendite e 1,5% al passaggio su Raydium sono scritti nel programma. Fa
          eccezione solo la commissione anti-sniper dei primi 30 minuti, anch&apos;essa fissa.
        </li>
        <li>Bloccare le vendite sulla curva, i prelievi dei lock sbloccati o il passaggio su Raydium, nemmeno in pausa.</li>
        <li>Ritirare la liquidità da Raydium: i token LP vengono bruciati nella stessa transazione.</li>
        <li>Spendere il tesoro del buyback per altro che comprare JAR e bruciarlo.</li>
      </ul>

      {error && <p className="warn">Impossibile leggere la governance: {String(error.message ?? error)}</p>}
      {!data && !error && <p className="muted">Lettura dalla blockchain…</p>}
      {data && (
        <div className="two">
          <section className="panel quiet">
            <h2>Governance</h2>
            <dl className="facts">
              <dt>Amministratore</dt>
              <dd><Addr a={data.config.admin} /></dd>
              <dt>Attesa obbligatoria</dt>
              <dd>{Number(data.config.timelockSecs / 3600n)} ore</dd>
              {data.config.guardians.slice(0, data.config.guardianCount).map((g, i) => (
                <div key={g} style={{ display: 'contents' }}>
                  <dt>Guardian {i + 1}</dt>
                  <dd><Addr a={g} /></dd>
                </div>
              ))}
              <dt>Riceve le commissioni</dt>
              <dd><Addr a={data.config.feeReceiver} /></dd>
              <dt>Pubblica le ricompense</dt>
              <dd><Addr a={data.config.rewardPublisher} /></dd>
              <dt>Token JAR</dt>
              <dd>{jarSet ? <Addr a={data.config.jarMint} /> : 'Non ancora fissato (si fissa una volta sola)'}</dd>
            </dl>
            <p className="muted" style={{ marginTop: '1rem' }}>
              L&apos;amministratore può solo proporre modifiche alla governance stessa: amministratore, guardian, attesa,
              chi riceve le commissioni, chi pubblica le ricompense, asset di coppia e, una volta sola, il token JAR. Hanno
              effetto dopo {Number(data.config.timelockSecs / 3600n)} ore. In quell&apos;attesa{' '}
              {data.config.guardianThreshold} guardian su {data.config.guardianCount} possono annullarle. I guardian possono
              anche mettere in pausa per al massimo 72 ore.
            </p>
          </section>

          <section className="panel quiet" aria-labelledby="pending-title">
            <h2 id="pending-title">Modifiche in attesa</h2>
            {pending.data?.length === 0 && <p>Nessuna modifica in attesa.</p>}
            {pending.data && pending.data.length > 0 && (
              <ul className="pending">
                {pending.data.map((r) => (
                  <li key={r.address}>
                    <strong>{r.text}</strong>
                    <br />
                    {r.executable ? (
                      <>
                        Attesa finita: chiunque può applicarla.{' '}
                        {r.pending.change.__kind !== 'AddQuoteAsset' && (
                          <button disabled={!exec.signer || exec.busy} onClick={() => exec.run([{ label: 'Applica la modifica', build: () => executeChangeIxs(r) }])}>
                            Applica
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="muted">
                        Proposta il {date(r.pending.createdAt)}, applicabile dal {date(r.pending.eta)}. Fino ad allora{' '}
                        {data.config.guardianThreshold} guardian possono annullarla.
                      </span>
                    )}{' '}
                    <Addr a={r.address} />
                  </li>
                ))}
              </ul>
            )}
            <TxStatus state={exec.state} />
          </section>

          <section className="panel quiet">
            <h2>Pause</h2>
            <dl className="facts">
              {data.pauses.map((p, i) => (
                <div key={i} style={{ display: 'contents' }}>
                  <dt>{MODULES[i]}</dt>
                  <dd className={p.pausedUntil > data.now ? 'warn' : 'ok'}>
                    {p.pausedUntil > data.now ? `In pausa fino al ${date(p.pausedUntil)}` : 'Attivo'}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="muted" style={{ marginTop: '1rem' }}>
              Una pausa scade da sola e non sposta fondi. Vendite, prelievi e passaggio su Raydium funzionano anche in pausa.
            </p>
          </section>

          <section className="panel">
            <h2>Buyback e burn di JAR</h2>
            <p>
              Metà delle commissioni del launchpad, e tutto l&apos;extra pagato dagli sniper nei primi 30 minuti, arriva in
              questo tesoro. Da qui esce solo per comprare JAR su Raydium e bruciarlo, a piccoli lotti e al massimo ogni 15
              minuti. Chiunque può avviarlo.
            </p>
            <dl className="facts">
              <dt>Nel tesoro</dt>
              <dd>{sol(data.treasury)}</dd>
              <dt>Indirizzo</dt>
              <dd><Addr a={data.treasuryAddress} /></dd>
              {data.buyback && (
                <>
                  <dt>SOL spesi</dt>
                  <dd>{sol(data.buyback.totalSolSpent)}</dd>
                  <dt>JAR bruciati</dt>
                  <dd>{tokens(data.buyback.totalJarBurned)}</dd>
                  <dt>Buyback eseguiti</dt>
                  <dd>{data.buyback.buybacks.toString()}</dd>
                </>
              )}
            </dl>
            <p />
            {!jarSet ? (
              <p className="muted">Il buyback parte quando la governance avrà fissato il token JAR. Fino ad allora i SOL restano nel tesoro.</p>
            ) : nextBuyback > 0n ? (
              <p className="muted">Prossimo buyback possibile tra {duration(nextBuyback)}.</p>
            ) : (
              <button
                className="primary"
                disabled={!tx.signer || tx.busy}
                onClick={() => tx.run([{ label: 'Buyback', build: (s) => buybackJarWithSolIxs(s, data.config.jarMint) }])}
              >
                Esegui il buyback
              </button>
            )}
            <TxStatus state={tx.state} />
          </section>

          <section className="panel quiet">
            <h2>Programmi</h2>
            <dl className="facts">
              {PROGRAMS.map(([k, v]) => (
                <div key={k} style={{ display: 'contents' }}>
                  <dt>{k}</dt>
                  <dd><Addr a={v} /></dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </>
  );
}
