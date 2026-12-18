// Wallet Standard di prova, SOLO per i test E2E su rete locale. Playwright lo inietta nella
// pagina con una chiave usa-e-getta generata dal test (mai su disco, mai nel sito pubblicato).
// Firma con Ed25519 di WebCrypto le transazioni che l'app gli passa, senza chiedere conferma.
(() => {
  const cfg = window.__JAR_TEST_WALLET__;
  if (!cfg) return;
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const publicKey = b64(cfg.publicKey);
  const keyPromise = crypto.subtle.importKey('pkcs8', b64(cfg.pkcs8), { name: 'Ed25519' }, false, ['sign']);
  const chains = ['solana:localnet'];
  const account = Object.freeze({
    address: cfg.address,
    publicKey,
    chains,
    features: ['solana:signTransaction'],
    label: 'Prova',
  });
  const listeners = { change: new Set() };
  let accounts = [];

  // compact-u16 della forma di trasmissione.
  function readShortU16(bytes, offset) {
    let value = 0;
    let size = 0;
    for (;;) {
      const b = bytes[offset + size];
      value |= (b & 0x7f) << (7 * size);
      size++;
      if ((b & 0x80) === 0) return [value, size];
    }
  }

  async function sign(wire) {
    const [numSigs, sigLen] = readShortU16(wire, 0);
    const messageStart = sigLen + numSigs * 64;
    const message = wire.slice(messageStart);
    let o = message[0] & 0x80 ? 1 : 0; // prefisso di versione (v0)
    const required = message[o];
    o += 3;
    const [numKeys, keysLen] = readShortU16(message, o);
    o += keysLen;
    let index = -1;
    for (let i = 0; i < Math.min(numKeys, required); i++) {
      const k = message.slice(o + 32 * i, o + 32 * (i + 1));
      if (k.every((b, j) => b === publicKey[j])) index = i;
    }
    if (index < 0) throw new Error('Il wallet di prova non è tra i firmatari');
    const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, await keyPromise, message));
    const out = wire.slice();
    out.set(sig, sigLen + index * 64);
    return out;
  }

  const wallet = {
    version: '1.0.0',
    name: 'Wallet di prova',
    icon: 'data:image/svg+xml;base64,' + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" rx="8" fill="#E0A526"/></svg>'),
    chains,
    get accounts() {
      return accounts;
    },
    features: {
      'standard:connect': {
        version: '1.0.0',
        connect: async () => {
          accounts = [account];
          for (const l of listeners.change) l({ accounts });
          return { accounts };
        },
      },
      'standard:disconnect': {
        version: '1.0.0',
        disconnect: async () => {
          accounts = [];
          for (const l of listeners.change) l({ accounts });
        },
      },
      'standard:events': {
        version: '1.0.0',
        on: (event, listener) => {
          listeners[event]?.add(listener);
          return () => listeners[event]?.delete(listener);
        },
      },
      'solana:signTransaction': {
        version: '1.0.0',
        supportedTransactionVersions: ['legacy', 0],
        signTransaction: async (...inputs) => Promise.all(inputs.map(async (i) => ({ signedTransaction: await sign(i.transaction) }))),
      },
    },
  };

  const callback = ({ register }) => register(wallet);
  try {
    window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', { detail: callback }));
  } catch (e) {
    console.error('registrazione del wallet di prova', e);
  }
  window.addEventListener('wallet-standard:app-ready', ({ detail }) => callback(detail));
})();
