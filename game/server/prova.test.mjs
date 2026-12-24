// npm test: file serviti, ingresso, presenze, uscite, limiti, dati ostili
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { avvia } from './server.mjs';
import { scriviPos } from '../js/rete/protocollo.js';
import { lookCorto } from '../js/rete/protocollo.js';
import { DEFAULT } from '../js/data/wardrobe.js';
let S, H, W; const att = ms => new Promise(k => setTimeout(k, ms));
const io = (i, x = 0, e = {}) => ({ v: 1, i, n: 'Gatto ' + i.slice(0, 4), l: lookCorto(DEFAULT), d: 'm', p: scriviPos({ x, y: 2, z: 3, yaw: 0, vel: 0, siede: 0 }, 1000 + x), u: 0, a: 0, o: '0', ...e });
/** un giocatore finto: tiene la stessa mappa che tiene il gioco */
const entra = (o = {}) => new Promise((ok, no) => {
  const ws = new WebSocket(W, { origin: o.origin ?? H }), g = { ws, id: null, m: new Map(), chiuso: null, n: 0, di: x => ws.send(typeof x === 'string' || Buffer.isBuffer(x) ? x : JSON.stringify(x)), via: () => new Promise(f => { ws.on('close', f); ws.close(); }) };
  ws.on('message', b => { g.n++; const d = JSON.parse(b); if (d.k === 'io') { g.id = d.id; g.m = new Map(d.L); ok(g); } else if (d.k === 'g') for (const [id, p] of d.L) { if (p === null) g.m.delete(id); else { const n = { ...g.m.get(id) }; for (const k in p) if (p[k] === null) delete n[k]; else n[k] = p[k]; g.m.set(id, n); } } }); ws.on('close', c => { g.chiuso = c; if (!g.id) ok(g); }); ws.on('error', e => { g.err = e; if (!g.id) ok(g); });
});
const prendi = (p, h = {}, m = 'GET') => new Promise((ok, no) => { const u = new URL(H), q = http.request({ host: u.hostname, port: u.port, path: p, method: m, headers: h }, r => { const L = []; r.on('data', b => L.push(b)); r.on('end', () => ok({ c: r.statusCode, h: r.headers, b: Buffer.concat(L) })); }); q.on('error', no); q.end(); });
before(async () => { S = await avvia({ porta: 0, limiti: { perStanza: 5, stanze: 2, perIndirizzo: 9, battito: 400 } }); H = 'http://localhost:' + S.porta; W = 'ws://localhost:' + S.porta + '/rift'; });
after(async () => { await S.chiudi(); });

test('serve la pagina e dichiara la stanza', async () => { const r = await prendi('/'); assert.equal(r.c, 200); assert.match(r.b.toString(), /<meta name="nc-server" content="auto">/); assert.match(r.h['content-type'], /text\/html/); assert.equal((await prendi('/', { 'If-None-Match': r.h.etag })).c, 304); assert.equal((await prendi('/js/main.js', { 'Accept-Encoding': 'br' })).h['content-encoding'], 'br'); assert.match((await prendi('/data/gatti.txt')).h['content-type'], /text\/plain/); });
test('non serve altro', async () => { for (const p of ['/server/server.mjs', '/server/package.json', '/cucina/gatti.py', '/../README.md', '/%2e%2e/%2e%2e/etc/passwd', '/js/../server/server.mjs', '/.gitignore', '/js/.x', '/data/', '/js', '/nulla.html', '/js/%00.js', '/%E0%A4%A']) assert.ok([400, 404].includes((await prendi(p)).c), p); assert.equal((await prendi('/', {}, 'POST')).c, 405); });
test('due si vedono, si aggiornano e si salutano', async () => {
  const a = await entra(), b = await entra(); a.di({ k: 'p', p: io('aaaa1111') }); b.di({ k: 'p', p: io('bbbb2222', 5) }); await att(200); assert.equal(a.m.get(b.id).n, 'Gatto bbbb'); assert.equal(b.m.get(a.id).i, 'aaaa1111');
  a.di({ k: 'u', p: { f: [3, 7] } }); a.di({ k: 'u', p: { p: io('x', 9).p } }); await att(150); assert.deepEqual(b.m.get(a.id).f, [3, 7]); assert.equal(b.m.get(a.id).p[0], 900); a.di({ k: 'u', p: { f: null } }); await att(150); assert.ok(!('f' in b.m.get(a.id)));
  const c = await entra(); assert.equal(c.m.size, 2); assert.equal(c.m.get(a.id).p[0], 900); await c.via(); a.di({ k: 'u', p: Object.fromEntries([...'vinldpuaoefrh'].map(k => [k, null])) }); await att(150); assert.ok(!b.m.has(a.id), 'chi spegne sparisce'); a.di({ k: 'p', p: io('aaaa1111', 1) }); await att(150); assert.equal(b.m.get(a.id).p[0], 100); await a.via(); await att(150); assert.ok(!b.m.has(a.id), 'chi esce sparisce'); await b.via(); await att(60); assert.equal(S.stanze.conta().persone, 0);
});
test('i dati guasti non passano', async () => {
  const a = await entra(), b = await entra(); a.di({ k: 'p', p: io('aaaa1111') }); await att(150); const prima = JSON.stringify(b.m.get(a.id)); for (const x of ['{', '[]', '5', 'null', '{"k":"p"}', '{"k":"p","p":[]}', '{"k":"u","p":{"__proto__":{"x":1}}}', { k: 'u', p: { v: 2 } }, { k: 'u', p: { p: [1e9, 0, 0, 0, 0, 0, 0] } }, { k: 'u', p: { i: '<b>' } }, { k: 'u', p: { nome: 'x' } }, { k: 'x', p: {} }]) a.di(x); await att(200); assert.equal(JSON.stringify(b.m.get(a.id)), prima); assert.equal(a.chiuso, null); assert.equal({}.x, undefined);
  a.di({ k: 'p', p: io('aaaa1111', 0, { h: 'x'.repeat(5000) }) }); await att(150); assert.equal(a.chiuso, 1009, 'messaggio troppo grande'); await att(100); assert.ok(!b.m.has(a.id)); await b.via();
});
test('chi martella viene fermato', async () => { const a = await entra(), b = await entra(); a.di({ k: 'p', p: io('aaaa1111') }); for (let i = 0; i < 600; i++) a.di({ k: 'u', p: { f: [1, i] } }); await att(500); assert.equal(a.chiuso, 1008); assert.ok(b.n < 20, 'agli altri arrivano pochi messaggi: ' + b.n); await b.via(); });
test('altri siti, altre strade: no', async () => { const a = await entra({ origin: 'https://altro.example' }); assert.ok(a.err && !a.id); const x = new WebSocket(W.replace('/rift', '/altro'), { origin: H }); await new Promise(k => x.on('error', k)); });
test('stanza piena: se ne apre un’altra; tutto pieno: si riprova più tardi', async () => { const L = []; for (let i = 0; i < 9; i++) { const g = await entra(); g.di({ k: 'p', p: io('gatto' + i, i) }); L.push(g); } await att(200); assert.deepEqual(S.stanze.conta(), { stanze: 2, persone: 9 }); assert.equal(L[0].m.size - (L[0].m.has(L[0].id) ? 1 : 0), 4); assert.equal(L[8].m.size - (L[8].m.has(L[8].id) ? 1 : 0), 3); const x = await entra(); await att(80); assert.equal(x.chiuso, 4003); for (const g of L) await g.via(); await att(80); assert.equal(S.stanze.conta().persone, 0); assert.equal(S.stanze.conta().stanze, 1); });
test('chi non risponde più viene tolto', async () => { const a = await entra(), b = await entra(); a.di({ k: 'p', p: io('aaaa1111') }); await att(120); assert.ok(b.m.has(a.id)); a.ws.pong = () => {}; a.ws._receiver.removeAllListeners('ping'); await att(1100); assert.ok(!b.m.has(a.id)); assert.equal(b.chiuso, null, 'chi risponde resta'); await b.via(); });
