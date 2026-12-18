'use client';
// Esecuzione delle azioni: una o più transazioni in fila, firmate dal wallet collegato.
// Lo stato mostrato all'utente dice sempre cosa è successo e dove verificarlo.
import { type Instruction, type TransactionSigner, address } from '@solana/kit';
import { useCallback, useState, useSyncExternalStore } from 'react';
import { mutate } from 'swr';
import { useApp } from '@/app/providers.tsx';
import { explorerTx } from '@/lib/config.ts';
import { explainError, sendIxs } from '@/lib/send.ts';

/** Connessione del wallet (account e firmatario), o null. */
export function useConnected() {
  const { wallet } = useApp();
  const subscribe = useCallback((cb: () => void) => (wallet ? wallet.wallet.subscribe(cb) : () => {}), [wallet]);
  const get = useCallback(() => wallet?.wallet.getState().connected ?? null, [wallet]);
  return useSyncExternalStore(subscribe, get, () => null);
}

export type Step = { label: string; build: (signer: TransactionSigner) => Promise<Instruction[]> };
type TxState =
  | { kind: 'idle' }
  | { kind: 'running'; label: string }
  | { kind: 'done'; label: string; sig: string }
  | { kind: 'error'; label: string; message: string };

export function useTx() {
  const { rpc } = useApp();
  const connected = useConnected();
  const [state, setState] = useState<TxState>({ kind: 'idle' });
  const run = useCallback(
    async (steps: Step[], onDone?: () => void) => {
      const signer = connected?.signer;
      if (!signer) {
        setState({ kind: 'error', label: steps[0]?.label ?? '', message: 'Collega un wallet per firmare' });
        return false;
      }
      let last = '';
      for (const step of steps) {
        setState({ kind: 'running', label: step.label });
        try {
          last = await sendIxs(rpc, signer, await step.build(signer));
        } catch (e) {
          setState({ kind: 'error', label: step.label, message: explainError(e) });
          return false;
        }
      }
      setState({ kind: 'done', label: steps[steps.length - 1].label, sig: last });
      await mutate(() => true);
      onDone?.();
      return true;
    },
    [rpc, connected],
  );
  return { run, state, busy: state.kind === 'running', signer: connected?.signer ?? null, address: connected ? address(connected.account.address) : null };
}

export function TxStatus({ state }: { state: ReturnType<typeof useTx>['state'] }) {
  if (state.kind === 'idle') return null;
  if (state.kind === 'running')
    return (
      <p className="tx-status running" role="status">
        {state.label}: firma nel wallet e attendi la conferma…
      </p>
    );
  if (state.kind === 'error')
    return (
      <p className="tx-status error" role="alert">
        {state.label} non riuscito: {state.message}
      </p>
    );
  return (
    <p className="tx-status done" role="status">
      {state.label}: confermato.{' '}
      <a href={explorerTx(state.sig)} target="_blank" rel="noreferrer">
        Vedi la transazione
      </a>
    </p>
  );
}
