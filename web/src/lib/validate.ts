// Stesse regole di `jar_common::token_params` (il programma le ricontrolla comunque):
// servono a mostrare l'errore prima della firma.
export const MAX_NAME_LEN = 32;
export const MAX_SYMBOL_LEN = 10;
export const MAX_URI_LEN = 200;

const URL_CHARS = /^[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]+$/;
const urlOk = (s: string, prefixes: string[], max: number) =>
  s.length <= max && prefixes.some((p) => s.length > p.length && s.startsWith(p)) && URL_CHARS.test(s);
const bytes = (s: string) => new TextEncoder().encode(s).length;

export function nameError(name: string) {
  if (!name) return 'Scrivi il nome del token';
  if (bytes(name) > MAX_NAME_LEN) return `Al massimo ${MAX_NAME_LEN} caratteri`;
  if (name.trim() !== name) return 'Niente spazi all\'inizio o alla fine';
  if (/\p{Cc}/u.test(name)) return 'Caratteri non ammessi';
  return null;
}

export function symbolError(symbol: string) {
  if (!symbol) return 'Scrivi il simbolo';
  if (symbol.length > MAX_SYMBOL_LEN) return `Al massimo ${MAX_SYMBOL_LEN} caratteri`;
  if (!/^[A-Za-z0-9$]+$/.test(symbol)) return 'Solo lettere, numeri e $';
  return null;
}

export const uriError = (uri: string) =>
  urlOk(uri, ['https://', 'ipfs://', 'ar://'], MAX_URI_LEN) ? null : 'Indirizzo https://, ipfs:// o ar:// dei metadati (immagine e descrizione)';

export function linksError(l: { website: string; telegram: string; x: string }) {
  if (l.website && !urlOk(l.website, ['https://'], 100)) return 'Il sito deve iniziare con https://';
  if (l.telegram && !(l.telegram.length <= 80 && /^https:\/\/t\.me\/[A-Za-z0-9_+-]{1,64}$/.test(l.telegram)))
    return 'Telegram: https://t.me/nome';
  if (l.x && !(l.x.length <= 40 && /^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,15}$/.test(l.x))) return 'X: https://x.com/utente';
  return null;
}
