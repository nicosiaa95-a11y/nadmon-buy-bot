'use client';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { useApp } from '@/app/providers.tsx';
import { buyIxs, graduateIxs, sellIxs } from '@/lib/actions.ts';
import { CurveError, SNIPER_MAX_TOKENS, SNIPER_WINDOW_SECS, buyFeeBps, previewBuy, previewSell } from '@/lib/curve.ts';
import { type TokenView, curveOf } from '@/lib/data.ts';
import { duration, parseAmount, pct, sol, tokens } from '@/lib/format.ts';
import { ata } from '@/lib/jar.ts';
import { TxStatus, useTx } from './tx.tsx';

/** Secondi trascorsi dal lancio secondo l'orologio del cluster, aggiornati ogni secondo. */
export function useElapsed(t: TokenView) {
  const [offset] = useState(() => Number(t.now) - Date.now() / 1000);
  const [elapsed, setElapsed] = useState(t.elapsed);
  useEffect(() => {
    if (!t.launch) return;
    const tick = () => setElapsed(BigInt(Math.floor(Date.now() / 1000 + offset)) - t.launch!.createdAt);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [t.launch, offset]);
  return elapsed;
}

export function SniperBanner({ elapsed }: { elapsed: bigint }) {
  const left = SNIPER_WINDOW_SECS - elapsed;
  if (left <= 0n) return null;
  const fee = buyFeeBps(elapsed);
  return (
    <section className="sniper" aria-live="polite">
      <p>
        <strong>Protezione anti-sniper attiva.</strong> Chi compra adesso paga una commissione del {pct(fee, 1)}, che scende
        all&apos;1% tra {duration(left)}. Fino ad allora ogni acquisto è limitato a 1 milione di token.
      </p>
      <div className="fee-bar" aria-hidden="true">
        <span style={{ width: `${Number(fee) / 50}%` }} />
      </div>
    </section>
  );
}

const SLIPPAGE_BPS = 100n; // 1%

export function TradePanel({ t, elapsed }: { t: TokenView; elapsed: bigint }) {
  const { rpc } = useApp();
  const tx = useTx();
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [amount, setAmount] = useState('');
  const l = t.launch!;
  const taxBps = BigInt(t.record?.taxBps ?? 0);
  const holderAta = useSWR(tx.address ? ['ata', tx.address, t.mint] : null, async () => {
    const a = await ata(tx.address!, t.mint);
    const info = await rpc.getTokenAccountBalance(a, { commitment: 'confirmed' }).send().catch(() => null);
    return info ? BigInt(info.value.amount) : 0n;
  });
  const solBalance = useSWR(tx.address ? ['sol', tx.address] : null, async () =>
    (await rpc.getBalance(tx.address!, { commitment: 'confirmed' }).send()).value,
  );

  const parsed = parseAmount(amount, side === 'buy' ? 9 : 6);
  let quote: { lines: [string, string][]; min: bigint; error?: string } | null = null;
  if (parsed && parsed > 0n) {
    try {
      if (side === 'buy') {
        const p = previewBuy(curveOf(l), parsed, taxBps, elapsed);
        quote = {
          min: (p.tokens * (10_000n - SLIPPAGE_BPS)) / 10_000n,
          lines: [
            ['SOL alla curva', sol(p.used, 6)],
            [`Commissione (${pct(p.feeBps, 1)})`, sol(p.protocolFee, 6)],
            ['di cui al buyback di JAR', sol(p.buybackFee, 6)],
            [`Tassa del token (${pct(taxBps, 1)})`, `${tokens(p.tax)} token`],
            ['Ricevi', `${tokens(p.received)} token`],
          ],
          error: p.overCap
            ? `Nella prima mezz'ora un acquisto può dare al massimo 1 milione di token (questo ne darebbe ${tokens(p.tokens, 0)})`
            : undefined,
        };
        if (solBalance.data !== undefined && parsed > solBalance.data) quote.error = 'SOL insufficienti nel wallet';
      } else {
        const p = previewSell(curveOf(l), parsed, taxBps);
        quote = {
          min: (p.solOut * (10_000n - SLIPPAGE_BPS)) / 10_000n,
          lines: [
            [`Tassa del token (${pct(taxBps, 1)})`, `${tokens(p.tax)} token`],
            ['Commissione (1%)', sol(p.protocolFee, 6)],
            ['di cui al buyback di JAR', sol(p.buybackFee, 6)],
            ['Ricevi', sol(p.solOut, 6)],
          ],
        };
        if (holderAta.data !== undefined && parsed > holderAta.data) quote.error = 'Non hai abbastanza token';
      }
    } catch (e) {
      quote = { lines: [], min: 0n, error: e instanceof CurveError ? e.message : String(e) };
    }
  }

  async function submit() {
    if (!parsed || !quote || quote.error) return;
    const min = quote.min;
    await tx.run(
      [
        side === 'buy'
          ? { label: 'Acquisto', build: (s) => buyIxs(s, t.mint, t.feeReceiver, parsed, min > 0n ? min : 1n) }
          : { label: 'Vendita', build: (s) => sellIxs(s, t.mint, t.feeReceiver, parsed, min) },
      ],
      () => setAmount(''),
    );
  }

  return (
    <section className="panel" aria-labelledby="trade-title">
      <h2 id="trade-title">Compra o vendi sulla curva</h2>
      <div className="tabs" role="group" aria-label="Operazione">
        <button aria-pressed={side === 'buy'} onClick={() => { setSide('buy'); setAmount(''); }}>
          Compra
        </button>
        <button aria-pressed={side === 'sell'} onClick={() => { setSide('sell'); setAmount(''); }}>
          Vendi
        </button>
      </div>
      <label>
        {side === 'buy' ? 'SOL da spendere (commissione compresa)' : 'Token da vendere'}
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
        <small>
          {side === 'buy'
            ? solBalance.data !== undefined && `Nel wallet: ${sol(solBalance.data)}`
            : holderAta.data !== undefined && (
                <>
                  Nel wallet: {tokens(holderAta.data)} token{' '}
                  {holderAta.data > 0n && (
                    <button type="button" className="link" onClick={() => setAmount(tokens(holderAta.data!, 6).replace(/\./g, ''))}>
                      Vendi tutto
                    </button>
                  )}
                </>
              )}
        </small>
      </label>
      {quote && quote.lines.length > 0 && (
        <dl className="quote">
          {quote.lines.map(([k, v], i) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt className={i === quote!.lines.length - 1 ? 'total' : undefined}>{k}</dt>
              <dd className={i === quote!.lines.length - 1 ? 'total' : undefined}>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {quote?.error && <p className="warn">{quote.error}</p>}
      <button className="primary" onClick={submit} disabled={!tx.signer || tx.busy || !quote || !!quote.error}>
        {side === 'buy' ? 'Compra' : 'Vendi'}
      </button>
      <p className="muted" style={{ marginTop: '0.6rem', fontSize: '0.9rem' }}>
        Tolleranza di prezzo 1%: se il prezzo si muove di più prima della conferma, la transazione si annulla e non paghi
        nulla oltre alla rete.
        {elapsed < SNIPER_WINDOW_SECS && ` Tetto attuale: ${tokens(SNIPER_MAX_TOKENS, 0)} token per acquisto.`}
      </p>
      {!tx.signer && <p className="muted">Collega un wallet per comprare o vendere.</p>}
      <TxStatus state={tx.state} />
    </section>
  );
}

export function GraduatePanel({ t }: { t: TokenView }) {
  const tx = useTx();
  return (
    <section className="panel" aria-labelledby="grad-title">
      <h2 id="grad-title">La curva è piena</h2>
      <p>
        Il prossimo passo porta il token su Raydium: i SOL raccolti (meno l&apos;1,5% e i costi di Raydium) e 206,9
        milioni di token creano il pool, e i token LP vengono bruciati. Chiunque può avviarlo; paghi solo la rete.
      </p>
      <button className="primary" disabled={!tx.signer || tx.busy} onClick={() => tx.run([{ label: 'Passaggio su Raydium', build: (s) => graduateIxs(s, t.mint, t.feeReceiver) }])}>
        Porta su Raydium
      </button>
      <TxStatus state={tx.state} />
    </section>
  );
}
