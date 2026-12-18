// Invio di una transazione con le istruzioni reali dei programmi. Funziona con un keypair
// (test) e con i wallet del browser, anche quelli che firmano e inviano da soli.
import {
  type Instruction,
  type Rpc,
  type Signature,
  type SolanaRpcApi,
  type TransactionSigner,
  appendTransactionMessageInstructions,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  isTransactionMessageWithSingleSendingSigner,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signAndSendTransactionMessageWithSigners,
  signTransactionMessageWithSigners,
} from '@solana/kit';
import { getBase58Decoder } from '@solana/kit';

export class TxError extends Error {
  constructor(
    message: string,
    readonly logs: string[] = [],
  ) {
    super(message);
  }
}

/** Log dei programmi contenuti in un errore di simulazione (anche annidati). */
export function errorLogs(e: unknown): string[] {
  for (let cur: unknown = e, i = 0; cur && i < 6; i++) {
    const c = cur as { logs?: string[]; context?: { logs?: string[] }; cause?: unknown };
    const logs = c.logs ?? c.context?.logs;
    if (logs?.length) return logs;
    cur = c.cause;
  }
  return [];
}

/** Messaggio leggibile: il messaggio d'errore Anchor del programma, se c'è. */
export function explainError(e: unknown): string {
  const logs = errorLogs(e);
  const anchor = logs.map((l) => l.match(/Error Message: (.*)$/)?.[1]).find(Boolean);
  if (anchor) return anchor.replace(/\.$/, '');
  if (logs.some((l) => l.includes('insufficient lamports'))) return 'SOL insufficienti nel wallet';
  if (logs.some((l) => l.includes('already in use'))) return 'Già fatto: questa operazione risulta già eseguita';
  const msg = (e as Error)?.message ?? String(e);
  if (/reject|denied|cancel/i.test(msg)) return 'Firma annullata nel wallet';
  return msg;
}

async function confirm(rpc: Rpc<SolanaRpcApi>, signature: Signature, timeoutMs = 60_000) {
  const start = Date.now();
  for (;;) {
    const { value } = await rpc.getSignatureStatuses([signature]).send();
    const s = value[0];
    if (s?.err) throw new TxError(`Transazione fallita: ${JSON.stringify(s.err, (_, v) => (typeof v === 'bigint' ? v.toString() : v))}`);
    if (s && (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized')) return;
    if (Date.now() - start > timeoutMs) throw new TxError('Conferma non arrivata in tempo: controlla la transazione sull\'explorer');
    await new Promise((r) => setTimeout(r, 400));
  }
}

/** Firma, simula (preflight), invia e attende la conferma. Restituisce la firma. */
export async function sendIxs(rpc: Rpc<SolanaRpcApi>, payer: TransactionSigner, ixs: Instruction[]): Promise<Signature> {
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(ixs, m),
  );
  let signature: Signature;
  try {
    if (isTransactionMessageWithSingleSendingSigner(msg)) {
      signature = getBase58Decoder().decode(await signAndSendTransactionMessageWithSigners(msg)) as Signature;
    } else {
      const tx = await signTransactionMessageWithSigners(msg);
      signature = getSignatureFromTransaction(tx);
      await rpc
        .sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: 'base64', preflightCommitment: 'confirmed' })
        .send();
    }
  } catch (e) {
    const logs = errorLogs(e);
    throw new TxError(`${(e as Error).message}${logs.length ? `\n${logs.slice(-12).join('\n')}` : ''}`, logs);
  }
  await confirm(rpc, signature);
  return signature;
}
