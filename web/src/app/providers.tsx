'use client';
// Client dell'app: RPC del cluster scelto e wallet (Wallet Standard: Phantom, Solflare, …).
// Creato solo nel browser: i wallet esistono solo lì.
import { createClient, createSolanaRpc } from '@solana/kit';
import { walletSigner } from '@solana/kit-plugin-wallet';
import { type ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { CHAIN, RPC_URL } from '@/lib/config.ts';

const makeWalletClient = () => createClient().use(walletSigner({ chain: CHAIN }));
export type WalletClient = ReturnType<typeof makeWalletClient>;

const rpc = createSolanaRpc(RPC_URL);
export type AppRpc = typeof rpc;

const Ctx = createContext<{ rpc: AppRpc; wallet: WalletClient | null }>({ rpc, wallet: null });

export function Providers({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<WalletClient | null>(null);
  useEffect(() => {
    const c = makeWalletClient();
    setWallet(c);
    return () => c[Symbol.dispose]?.();
  }, []);
  return <Ctx.Provider value={{ rpc, wallet }}>{children}</Ctx.Provider>;
}

export const useApp = () => useContext(Ctx);
