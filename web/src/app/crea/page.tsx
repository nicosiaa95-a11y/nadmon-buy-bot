'use client';
import { generateKeyPairSigner } from '@solana/kit';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { TxStatus, useTx } from '@/components/tx.tsx';
import { createLaunchIxs, prepareTokenIxs } from '@/lib/actions.ts';
import { linksError, nameError, symbolError, uriError } from '@/lib/validate.ts';

const PARTS = [
  { key: 'burnBps', label: 'Bruciata', hint: 'riduce l\'offerta del token' },
  { key: 'rewardsBps', label: 'Ai detentori', hint: 'anche a chi ha i token bloccati' },
  { key: 'creatorBps', label: 'A te, creatore', hint: 'la riscuoti quando vuoi' },
  { key: 'liquidityBps', label: 'Liquidità', hint: 'aggiunta al pool, LP bruciati' },
] as const;
type PartKey = (typeof PARTS)[number]['key'];

export default function CreaPage() {
  const router = useRouter();
  const tx = useTx();
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [uri, setUri] = useState('');
  const [taxTenths, setTaxTenths] = useState(30); // 3,0%
  const [split, setSplit] = useState<Record<PartKey, number>>({ burnBps: 25, rewardsBps: 50, creatorBps: 15, liquidityBps: 10 });
  const [links, setLinks] = useState({ website: '', telegram: '', x: '' });
  const [touched, setTouched] = useState(false);

  const splitSum = Object.values(split).reduce((a, b) => a + b, 0);
  const errors = {
    name: nameError(name),
    symbol: symbolError(symbol),
    uri: uriError(uri),
    split: splitSum === 100 ? null : `La ripartizione deve fare 100% (ora ${splitSum}%)`,
    links: linksError(links),
  };
  const valid = Object.values(errors).every((e) => e === null);
  const taxPct = taxTenths / 10;
  const above = taxPct - 1;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    const mint = await generateKeyPairSigner();
    const params = {
      name,
      symbol,
      uri,
      taxBps: taxTenths * 10,
      split: {
        burnBps: split.burnBps * 100,
        rewardsBps: split.rewardsBps * 100,
        creatorBps: split.creatorBps * 100,
        liquidityBps: split.liquidityBps * 100,
      },
      ...links,
    };
    const ok = await tx.run([
      { label: 'Creazione del token e del lancio', build: (s) => createLaunchIxs(s, mint, params) },
      { label: 'Preparazione dei conti del token', build: (s) => prepareTokenIxs(s, mint.address) },
    ]);
    if (ok) router.push(`/token/${mint.address}`);
  }

  const show = (k: keyof typeof errors) => (touched || k === 'split') && errors[k] && <small className="warn">{errors[k]}</small>;

  return (
    <>
      <h1>Crea un token</h1>
      <p className="lead">Una transazione crea il token e apre la sua curva. Da quel momento chiunque può comprare.</p>
      <div className="create-grid">
        <form onSubmit={submit} noValidate>
          <fieldset>
            <legend>Il token</legend>
            <div className="field-row">
              <label>
                Nome
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={32} autoComplete="off" />
                {show('name')}
              </label>
              <label>
                Simbolo
                <input value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} maxLength={10} autoComplete="off" />
                {show('symbol')}
              </label>
            </div>
            <label>
              Metadati
              <small>Indirizzo del file JSON con immagine e descrizione (https://, ipfs:// o ar://)</small>
              <input value={uri} onChange={(e) => setUri(e.target.value.trim())} placeholder="https://…/token.json" />
              {show('uri')}
            </label>
          </fieldset>

          <fieldset>
            <legend>Tassa sui trasferimenti</legend>
            <label>
              <span className="num">{taxPct.toLocaleString('it-IT', { minimumFractionDigits: 1 })}% su ogni trasferimento</span>
              <input
                type="range"
                min={10}
                max={100}
                step={1}
                value={taxTenths}
                onChange={(e) => setTaxTenths(Number(e.target.value))}
                aria-describedby="tax-help"
              />
              <small id="tax-help">
                Da 1% a 10%. L&apos;1% va sempre al buyback e burn di JAR; il resto ({above.toLocaleString('it-IT')}%) si
                divide come scegli qui sotto.
              </small>
            </label>
            {above > 0 && (
              <>
                <div className="split-bar" aria-hidden="true">
                  {PARTS.map((p) => (
                    <span key={p.key} style={{ width: `${Math.min(100, split[p.key])}%` }} />
                  ))}
                </div>
                <div className="field-row">
                  {PARTS.map((p) => (
                    <label key={p.key}>
                      {p.label} (%)
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        inputMode="numeric"
                        value={split[p.key]}
                        onChange={(e) => setSplit((s) => ({ ...s, [p.key]: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) }))}
                      />
                      <small>{p.hint}</small>
                    </label>
                  ))}
                </div>
                {show('split')}
              </>
            )}
          </fieldset>

          <fieldset>
            <legend>Link</legend>
            <p className="muted">Facoltativi. Sono l&apos;unica cosa che potrai cambiare dopo.</p>
            <label>
              Sito
              <input value={links.website} onChange={(e) => setLinks({ ...links, website: e.target.value.trim() })} placeholder="https://" />
            </label>
            <div className="field-row">
              <label>
                Telegram
                <input value={links.telegram} onChange={(e) => setLinks({ ...links, telegram: e.target.value.trim() })} placeholder="https://t.me/" />
              </label>
              <label>
                X
                <input value={links.x} onChange={(e) => setLinks({ ...links, x: e.target.value.trim() })} placeholder="https://x.com/" />
              </label>
            </div>
            {show('links')}
          </fieldset>

          <div>
            <button type="submit" className="primary" disabled={tx.busy || !tx.signer}>
              Crea e lancia
            </button>
            {!tx.signer && <p className="muted">Collega un wallet per creare il token.</p>}
            <TxStatus state={tx.state} />
          </div>
        </form>

        <aside className="summary panel">
          <h2>Cosa firmi</h2>
          <ul>
            <li>
              <strong>Il token non si potrà cambiare.</strong> Nome, simbolo, offerta, tassa e ripartizione restano quelli
              di oggi, per sempre. Nessuno può creare altri token.
            </li>
            <li>L&apos;offerta è di 1 miliardo di token e va tutta sulla curva: tu non ricevi token gratis.</li>
            <li>
              Ogni trasferimento paga il {taxPct.toLocaleString('it-IT')}%: 1% al buyback di JAR
              {above > 0 &&
                PARTS.filter((p) => split[p.key] > 0).map((p) => (
                  <span key={p.key}>
                    , {((above * split[p.key]) / 100).toLocaleString('it-IT', { maximumFractionDigits: 2 })}%{' '}
                    {p.label.toLowerCase()}
                  </span>
                ))}
              .
            </li>
            <li>
              Primi 30 minuti: chi compra paga una commissione che scende dal 50% all&apos;1% e prende al massimo 1 milione
              di token per acquisto. Vale anche per te.
            </li>
            <li>
              Commissioni del launchpad: 1% su acquisti e vendite, 1,5% quando la curva si completa e il token passa su
              Raydium. Metà va al buyback e burn di JAR.
            </li>
            <li>Alla fine della curva la liquidità va su Raydium e i token LP vengono bruciati: nessuno può ritirarla.</li>
          </ul>
          <p className="muted">Costo della creazione: le commissioni di rete e l&apos;affitto degli account (circa 0,025 SOL, misurati su un validatore locale).</p>
        </aside>
      </div>
    </>
  );
}
