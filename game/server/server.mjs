// Server del Rift: serve i file del gioco e, su /rift, mette in contatto chi gioca.
//   npm ci && npm start            → http://localhost:8080
//   PORTA=80 ORIGINI=https://gioco.esempio.it FIDATI=1 npm start
// ORIGINI: da quali siti ci si può collegare (oltre a questo stesso). FIDATI=1: dietro un proxy che scrive x-forwarded-for.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Stanze } from './stanze.mjs';
const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip);
const TIPI = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', txt: 'text/plain; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', ico: 'image/x-icon' }, STRINGE = new Set(['html', 'js', 'css', 'txt', 'json', 'svg']);
const PUBBLICHE = /^(index\.html|(js|css|data|assets|vendor)\/[\w./-]+)$/; // niente cucina, server, prove, file nascosti
const TESTATE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss: blob: data:; worker-src 'self' blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'" };
export function avvia({ porta = 8080, origini = [], fidati = false, limiti, radice = RADICE } = {}) {
  const pronti = new Map(), stanze = new Stanze(limiti);
  /** legge, prepara e tiene in memoria: la pagina dichiara che qui c'è la stanza comune */
  async function pezzo(f) {
    const p = path.join(radice, f), st = await fs.stat(p); if (!st.isFile()) throw Object.assign(new Error('non è un file'), { code: 'ENOENT' }); const c = pronti.get(f); if (c && c.m === st.mtimeMs && c.l === st.size) return c; let b = await fs.readFile(p); const e = path.extname(f).slice(1);
    if (f === 'index.html') b = Buffer.from(b.toString('utf8').replace('<head>', '<head>\n<meta name="nc-server" content="auto">')); const o = { m: st.mtimeMs, l: st.size, tipo: TIPI[e], tag: '"' + createHash('sha256').update(b).digest('base64url').slice(0, 22) + '"', b }; if (STRINGE.has(e) && b.length > 800) { o.br = await br(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } }); o.gz = await gz(b, { level: 6 }); } pronti.set(f, o); return o;
  }
  const server = http.createServer(async (q, r) => {
    const fine = (c, t = '') => { r.writeHead(c, { ...TESTATE, 'Content-Type': 'text/plain; charset=utf-8' }); r.end(q.method === 'HEAD' ? undefined : t); }; if (q.method !== 'GET' && q.method !== 'HEAD') return fine(405, 'solo lettura'); let f; try { f = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1) || 'index.html'; } catch { return fine(400, 'indirizzo non valido'); }
    if (f === 'salute') { r.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return r.end(JSON.stringify({ ok: true, ...stanze.conta() })); } if (!PUBBLICHE.test(f) || f.split('/').some(x => x.startsWith('.')) || !TIPI[path.extname(f).slice(1)]) return fine(404, 'non c’è');
    try { const o = await pezzo(f), A = String(q.headers['accept-encoding'] || ''), k = o.br && /\bbr\b/.test(A) ? 'br' : o.gz && /\bgzip\b/.test(A) ? 'gz' : 'b', H = { ...TESTATE, 'Content-Type': o.tipo, 'Cache-Control': 'no-cache', ETag: o.tag, Vary: 'Accept-Encoding' }; if (q.headers['if-none-match'] === o.tag) { r.writeHead(304, H); return r.end(); } if (k !== 'b') H['Content-Encoding'] = k === 'gz' ? 'gzip' : 'br'; H['Content-Length'] = o[k].length; r.writeHead(200, H); r.end(q.method === 'HEAD' ? undefined : o[k]); } catch (e) { fine(e.code === 'ENOENT' ? 404 : 500, e.code === 'ENOENT' ? 'non c’è' : 'errore'); if (e.code !== 'ENOENT') console.error(e); }
  });
  const prese = new WebSocketServer({ noServer: true, maxPayload: stanze.L.messaggio, perMessageDeflate: { threshold: 512, serverNoContextTakeover: true, clientNoContextTakeover: true, zlibDeflateOptions: { level: 3 } } }), buone = new Set(origini);
  server.on('upgrade', (q, s, testa) => {
    s.on('error', () => {}); const o = q.headers.origin; let ok = false; try { ok = new URL(q.url, 'http://x').pathname === '/rift' && !!o && (buone.has(o) || new URL(o).host === q.headers.host); } catch { } if (!ok) { s.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return s.destroy(); }
    const ip = fidati && String(q.headers['x-forwarded-for'] || '').split(',').at(-1).trim() || q.socket.remoteAddress || '?'; prese.handleUpgrade(q, s, testa, ws => stanze.entra(ws, ip));
  });
  return new Promise(ok => server.listen(porta, () => ok({ server, stanze, porta: server.address().port, chiudi: () => new Promise(f => { stanze.chiudi(); prese.close(); server.close(f); server.closeAllConnections(); }) })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const E = process.env, x = await avvia({ porta: +(E.PORTA || E.PORT || 8080), origini: (E.ORIGINI || '').split(',').map(s => s.trim()).filter(Boolean), fidati: E.FIDATI === '1' }); console.log('Il Rift è aperto su http://localhost:' + x.porta); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => x.chiudi().then(() => process.exit(0))); }
