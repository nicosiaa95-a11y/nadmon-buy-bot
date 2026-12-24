// Le tinte del Rift: famiglie di colori a tema cripto. Sono solo colori con un nome descrittivo: nessun marchio e nessun logo.
const T = s => s.trim().split(/\s*\n\s*/).map(r => { const [c, ...n] = r.split(' '); return [n.join(' '), parseInt(c, 16)]; });
export const FAMIGLIE = [
  { id: 'monete', n: 'Monete', c: T(`F7931A Arancio Bitcoin
    627EEA Blu Ethereum
    9945FF Viola Solana
    14F195 Verde Solana
    2775CA Blu USDC
    26A17B Verde Tether
    F3BA2F Giallo BNB
    C2A633 Oro Doge
    0033AD Blu Cardano
    FF007A Rosa Uniswap
    0098EA Azzurro TON
    FF6600 Arancio Monero
    2A5ADA Blu Chainlink
    BFBBBB Grigio Litecoin
    0052FF Blu Base
    E84142 Rosso Avalanche
    8247E5 Viola Polygon
    111014 Nero ledger`) },
  { id: 'mercato', n: 'Mercato', c: T(`16C784 Candela verde
    EA3943 Candela rossa
    2BFF88 Pump
    B3122A Dump
    38D6F5 Liquidità
    FF8AD8 Volume
    FFB020 Leva
    5B6CFF Order book
    0E1118 Grafico notte
    F5F7FA Grafico giorno
    8A93A6 Laterale
    00C2A8 Stop profit`) },
  { id: 'nebula', n: 'Nebula', c: T(`8A2FF0 Viola Nebula
    1D9BF0 Blu chiave
    39DCFF Ciano Rift
    E04BFF Magenta aurora
    FFC857 Oro stella
    B99BFF Lilla quarzo
    3A2A8C Indaco Orbit
    1B1040 Notte fonda
    2FE6B0 Aurora verde
    FF6FA8 Rosa cometa
    7AD0F2 Pianeta di ghiaccio
    F1EAFF Bianco Nebula`) },
  { id: 'metalli', n: 'Metalli', c: T(`F5C542 Oro
    C9D3E0 Argento
    B0713A Bronzo
    E5E4E2 Platino
    878681 Titanio
    B9F2FF Diamante
    C8693C Rame
    E8B4A0 Oro rosa
    4A4E57 Acciaio
    2C2F36 Canna di fucile`) },
  { id: 'neon', n: 'Neon', c: T(`FF2BD6 Magenta
    00F0FF Ciano
    39FF14 Verde
    FAFF00 Giallo
    FF5E00 Arancio
    7B2BFF Viola
    FF1744 Rosso
    2979FF Blu`) },
  { id: 'pastello', n: 'Pastello', c: T(`FFD1DC Rosa
    FFE3B0 Pesca
    FFF3B8 Vaniglia
    CDEFC9 Menta
    BFE9F2 Cielo
    CFD4FF Pervinca
    E3CCFF Glicine
    F6D0E6 Confetto`) },
  { id: 'neutri', n: 'Neutri', c: T(`FFFFFF Bianco
    F6E8E6 Panna
    D9D2C5 Lino
    A89F91 Tortora
    7A6A5A Nocciola
    5A3A22 Cuoio
    352B29 Caffè
    23213A Navy
    3A4F86 Denim
    6B6E78 Grigio
    3A3D46 Grafite
    16151A Nero`) },
];
export const PELLI = T(`FFE4D0 Porcellana
  FFD3B2 Avorio
  F6C39B Pesca
  E9B083 Miele
  D49A6C Sabbia
  B97B50 Caramello
  9A6240 Nocciola
  7C4B30 Castagna
  5D3724 Cacao
  42271B Ebano
  B9A4F2 Lilla di Orbit
  8FD9E8 Ghiaccio
  9BE3B5 Menta lunare
  F2A7C8 Rosa cometa
  8F96B8 Polvere di Luna
  F2CF6B Oro di stella`);
export const CHIOME = T(`FFBB62 Biondo
  F2DDA0 Platino
  C98A4B Miele
  8A5A33 Castano
  5A3520 Cioccolato
  2B2027 Nero caldo
  16151F Corvino
  C2502A Rame
  9A2F2A Rosso
  E9E6EF Bianco luna
  A3A7B8 Argento
  63C3BC Turchese
  F7931A Arancio Bitcoin
  627EEA Blu Ethereum
  9945FF Viola Solana
  14F195 Verde Solana
  FF8AD8 Rosa volume
  EA3943 Candela rossa`);
const TUTTE = [...FAMIGLIE.flatMap(f => f.c), ...PELLI, ...CHIOME];
/** nome della tinta, se è una di quelle con un nome; altrimenti il suo codice */
export const nomeTinta = c => TUTTE.find(t => t[1] === c)?.[0] || '#' + c.toString(16).padStart(6, '0').toUpperCase();
