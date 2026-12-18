// Rete dell'app. Default: validatore locale. Per devnet impostare NEXT_PUBLIC_CLUSTER=devnet
// e NEXT_PUBLIC_RPC_URL. Il mainnet non è previsto senza l'approvazione del proprietario.
export type Cluster = 'localnet' | 'devnet';

export const CLUSTER: Cluster = process.env.NEXT_PUBLIC_CLUSTER === 'devnet' ? 'devnet' : 'localnet';

export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL ?? (CLUSTER === 'devnet' ? 'https://api.devnet.solana.com' : 'http://127.0.0.1:8899');

/** Catena Wallet Standard: i wallet firmano solo per questa rete. */
export const CHAIN = CLUSTER === 'devnet' ? 'solana:devnet' : 'solana:localnet';

export const explorerTx = (sig: string) =>
  CLUSTER === 'devnet'
    ? `https://explorer.solana.com/tx/${sig}?cluster=devnet`
    : `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;

export const explorerAddress = (a: string) =>
  CLUSTER === 'devnet'
    ? `https://explorer.solana.com/address/${a}?cluster=devnet`
    : `https://explorer.solana.com/address/${a}?cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
