import type { Metadata } from 'next';
import { Bricolage_Grotesque, IBM_Plex_Sans } from 'next/font/google';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { WalletButton } from '@/components/wallet-button.tsx';
import { CLUSTER } from '@/lib/config.ts';
import { Providers } from './providers.tsx';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', weight: ['500', '700', '800'] });
const body = IBM_Plex_Sans({ subsets: ['latin'], variable: '--font-body', weight: ['400', '500', '600'] });

export const metadata: Metadata = {
  title: 'The Last Degen — launchpad su Solana',
  description: 'Launchpad su Solana: curva uguale per tutti, lock senza tassa, commissioni e autorità verificabili on-chain.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it" className={`${display.variable} ${body.variable}`}>
      <body>
        <Providers>
          <header className="site-header">
            <Link href="/" className="wordmark" aria-label="The Last Degen, pagina iniziale">
              the last degen
            </Link>
            <nav aria-label="Principale">
              <Link href="/">Lanci</Link>
              <Link href="/crea">Crea un token</Link>
              <Link href="/portafoglio">Il mio wallet</Link>
              <Link href="/trasparenza">Trasparenza</Link>
            </nav>
            <span className={`cluster cluster-${CLUSTER}`} title="Rete a cui è collegata l'app">
              {CLUSTER === 'devnet' ? 'Devnet' : 'Rete locale'}
            </span>
            <WalletButton />
          </header>
          <main>{children}</main>
          <footer className="site-footer">
            <p>
              Ogni numero di questa pagina viene dalla blockchain. Nessuno, nemmeno chi gestisce The Last Degen, può spostare i
              fondi depositati dagli utenti.
            </p>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
