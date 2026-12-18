'use client';
import { useConnect, useConnectedWallet, useDisconnect, useWallets, useWalletStatus } from '@solana/kit-plugin-wallet/react';
import { useState } from 'react';
import { type WalletClient, useApp } from '@/app/providers.tsx';
import { short } from '@/lib/format.ts';

function Inner({ client }: { client: WalletClient }) {
  const status = useWalletStatus(client);
  const wallets = useWallets(client);
  const connected = useConnectedWallet(client);
  const connect = useConnect(client);
  const disconnect = useDisconnect(client);
  const [open, setOpen] = useState(false);

  if (status === 'pending' || status === 'reconnecting') return <span className="wallet-btn muted">Wallet…</span>;
  if (connected)
    return (
      <button className="wallet-btn" onClick={() => disconnect.dispatch()} title="Disconnetti">
        {short(connected.account.address)}
      </button>
    );
  return (
    <div className="wallet-menu">
      <button className="wallet-btn primary" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        Collega wallet
      </button>
      {open && (
        <div className="wallet-list" role="menu">
          {wallets.length === 0 && <p className="muted">Nessun wallet trovato nel browser. Installa Phantom o Solflare.</p>}
          {wallets.map((w) => (
            <button
              key={w.name}
              role="menuitem"
              disabled={connect.isRunning}
              onClick={() => {
                connect.dispatch(w);
                setOpen(false);
              }}
            >
              {w.icon && <img src={w.icon} alt="" width={20} height={20} />}
              {w.name}
            </button>
          ))}
          {connect.error ? <p className="error">{String((connect.error as Error).message ?? connect.error)}</p> : null}
        </div>
      )}
    </div>
  );
}

export function WalletButton() {
  const { wallet } = useApp();
  return wallet ? <Inner client={wallet} /> : <span className="wallet-btn muted">Wallet…</span>;
}

