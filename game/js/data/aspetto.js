// L'aspetto di una persona: ogni parte ha una forma e i suoi colori, tutti liberi (24 bit). Questo elenco viaggia in rete e nei salvataggi:
// i campi e le scelte si aggiungono solo in fondo. Tipi: n = scelta, q = cursore da 0 a 100 (50 = misura normale), c = colore.
export const CAMPI = [
  // corpo
  ['alt', 'q', 50], ['cor', 'q', 50], ['tes', 'q', 50], ['spa', 'q', 50], ['bra', 'q', 50], ['man', 'q', 50], ['gam', 'q', 50], ['pie', 'q', 50], ['pel', 'c', 0xfdd9bd], ['peF', 'n', 0],
  // occhi
  ['occ', 'n', 0], ['ocG', 'q', 50], ['ocD', 'q', 50], ['ocH', 'q', 50], ['ocI', 'q', 50], ['ocA', 'q', 50], ['iSA', 'c', 0xd9820f], ['iSB', 'c', 0x6f93d6], ['iDA', 'c', 0xd9820f], ['iDB', 'c', 0x6f93d6], ['iri', 'n', 0], ['irG', 'q', 50], ['pup', 'n', 0], ['puG', 'q', 50], ['lus', 'n', 0], ['ocL', 'q', 0],
  ['cig', 'q', 50], ['cgB', 'n', 1], ['cgC', 'c', 0x33201c], ['omb', 'q', 0], ['omC', 'c', 0xb55cff],
  // sopracciglia, naso, bocca, guance, segni, barba
  ['sop', 'n', 0], ['soH', 'q', 50], ['soS', 'q', 50], ['soC', 'c', 0xa86a22], ['nas', 'n', 0], ['boc', 'n', 0], ['boL', 'q', 50], ['ros', 'q', 0], ['roC', 'c', 0xd8506a], ['gua', 'n', 1], ['guQ', 'q', 55], ['guC', 'c', 0xf28a72], ['len', 'n', 0], ['seg', 'n', 0], ['seL', 'n', 0], ['seC', 'c', 0x14f195], ['bar', 'n', 0], ['baC', 'c', 0x8a5a2a],
  ['ore', 'n', 0], ['orn', 'n', 0], ['orC', 'c', 0xf5c542],
  // capelli: davanti, dietro, ciuffi · colore, punte, ciocche, luce
  ['caF', 'n', 1], ['caD', 'n', 1], ['caX', 'n', 0], ['caA', 'c', 0xeeb257], ['caP', 'c', 0xeeb257], ['caQ', 'q', 0], ['caS', 'c', 0xeeb257], ['caL', 'q', 0],
  // vestiti: modello, tre colori, finitura, fantasia
  ...['hat', 'eye', 'nec', 'top', 'glo', 'leg', 'fee', 'bac'].flatMap(s => [[s, 'n', 0], [s + 'A', 'c', 0xffffff], [s + 'B', 'c', 0xffffff], [s + 'C', 'c', 0xffffff], [s + 'F', 'n', 0], [s + 'P', 'n', 0]]),
  ['cal', 'c', 0xf2ece6], ['luc', 'c', 0x39dcff], ['fer', 'c', 0xc9ccd4],
  // disegno sulla pelle e suo colore, bianco dell'occhio, pupilla
  ['peP', 'n', 0], ['pe2', 'c', 0x39dcff], ['ocB', 'c', 0xffffff], ['puC', 'c', 0x130806],
  // cappuccio; stampa davanti, dove, dietro, misura, luce e colori; linee al neon e colori
  ['cap', 'n', 0], ['emF', 'n', 0], ['emP', 'n', 0], ['emD', 'n', 0], ['emG', 'q', 50], ['emL', 'q', 0], ['emA', 'c', 0xffffff], ['emB', 'c', 0xffffff], ['led', 'n', 0], ['leA', 'c', 0xb37aff], ['leB', 'c', 0x39dcff],
];
export const TIPO = Object.fromEntries(CAMPI.map(([k, t]) => [k, t])), BASE = Object.fromEntries(CAMPI.map(([k, , d]) => [k, d]));
/** il personaggio dell'amministratore, ricalcato dalla sua immagine */
export const CAPO = { ...BASE, pel: 0xffd3b2, guC: 0xf5847a, guQ: 50, iSA: 0xd07e10, iDA: 0xd07e10, iSB: 0x5f8ace, iDB: 0x5f8ace, caA: 0xffbb62, caP: 0xffbb62, caS: 0xffbb62, fer: 0xd2cfcc, occ: 0, pup: 1, caF: 1, caD: 1, caX: 1, nec: 7, necA: 0x8a2ff0, necB: 0x1d9bf0, necC: 0x28221f, top: 1, topA: 0xf6e8e6, topB: 0xf3e6e4, topC: 0x8a5cf0, leg: 0, legA: 0x352b29, legB: 0x2a2220, legC: 0x352b29, fee: 0, feeA: 0xf1e9e6, feeB: 0xefe6e3, feeC: 0xf6efec, cal: 0xf3ede9 };
/** il ragazzo dai capelli turchesi del primo disegno: ora è uno del villaggio */
export const TURCHESE = { ...BASE, occ: 1, pup: 1, lus: 1, iri: 1, iSA: 0x3f9bdb, iSB: 0x9ae0ff, iDA: 0xe78610, iDB: 0xffc64d, soC: 0x201e20, sop: 1, boc: 1, nas: 1, caF: 2, caD: 8, caA: 0x63c3bc, caP: 0x63c3bc, caS: 0x63c3bc, top: 2, topA: 0xefebe6, topB: 0x29282b, topC: 0x46cbc6, leg: 4, legA: 0x29282b, legB: 0x46cbc6, legC: 0x46cbc6, fee: 1, feeA: 0x46cbc6, feeB: 0xefebe6, feeC: 0x29282b, luc: 0x5ff0e6 };
const S60 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', dentro = s => { let v = 0; for (const c of s) { const i = S60.indexOf(c); if (i < 0) return NaN; v = v * 64 + i; } return v; }, fuori = (v, n) => { let s = ''; for (let i = 0; i < n; i++) { s = S60[v % 64] + s; v = Math.floor(v / 64); } return s; };
const LUNGO = { n: 1, q: 2, c: 4 }, TETTO = { n: 63, q: 100, c: 0xffffff };
/** codice compatto: un segno per le scelte, due per i cursori, quattro per i colori */
export const codice = o => 'P' + CAMPI.map(([k, t, d]) => fuori(Math.max(0, Math.min(TETTO[t], Math.round(o[k] ?? d))), LUNGO[t])).join('');
export function daCodice(s) { const o = { ...BASE }; if (typeof s !== 'string' || s[0] !== 'P' || s.length > 900) return o; let i = 1; for (const [k, t] of CAMPI) { const v = dentro(s.slice(i, i + LUNGO[t])); if (i + LUNGO[t] > s.length) break; i += LUNGO[t]; if (Number.isInteger(v) && v >= 0 && v <= TETTO[t]) o[k] = v; } return o; }
