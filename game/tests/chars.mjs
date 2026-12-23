// Provini dei personaggi: node tests/chars.mjs cartella
import { serve, browser, watch } from './lib.mjs'; import fs from 'node:fs';
const out = process.argv[2] || '/tmp/shots'; fs.mkdirSync(out, { recursive: true });
const s = await serve(), b = await browser(), p = await b.newPage({ viewport: { width: 1200, height: 420 } }), errs = watch(p); await p.goto(s.url + '/tests/chars.html'); await p.waitForFunction('window.ready', null, { timeout: 30000 }).catch(e => errs.push(e.message));
const run = async (n, f, a) => { const r = await p.evaluate(f, a).catch(e => 'ERR ' + e.message); await p.screenshot({ path: `${out}/${n}.png` }); if (typeof r === 'string') console.log(n, r); };
await run('a_base', () => { setup([{}, { fur: 0, pat: 0, eyeC: 2 }, { fur: 2, pat: 2, mark: 0, eyeC: 4 }, { fur: 4, pat: 3, mark: 5, eyeC: 8 }, { fur: 0, pat: 4, mark: 3, eyeC: 3 }, { fur: 6, pat: 6, mark: 4, eyeC: 9, tail: 4 }]); pose({}, 1); snap([0, 1.2, 4.4], [0, .72, 0]); });
await run('a_back', () => { setup([{}, { fur: 0, back: 2 }, { back: 3 }, { back: 4 }, { back: 5, backC: 13 }, { fur: 6, back: 8, tail: 4 }], { yaw: 2.6 }); pose({}, 1); snap([0, 1.2, 4.4], [0, .72, 0]); });
await run('a_tops', () => { setup([0, 1, 2, 3, 4, 5].map(i => ({ top: i, topC: [0, 6, 13, 9, 15, 13][i], topD: [4, 5, 0, 5, 10, 13][i], back: 0 })), { yaw: .35 }); pose({}, 1); snap([0, 1.2, 4.4], [0, .72, 0]); });
await run('a_tops2', () => { setup([6, 7, 8, 9, 10, 11].map(i => ({ top: i, topC: [10, 14, 6, 4, 10, 3][i - 6], topD: [8, 0, 13, 13, 0, 4][i - 6], back: 0 })), { yaw: .35 }); pose({}, 1); snap([0, 1.2, 4.4], [0, .72, 0]); });
await run('a_hats', () => { setup([1, 2, 3, 4, 5, 6, 7].map(i => ({ hat: i, hatC: [0, 8, 4, 7, 4, 8, 10][i - 1] })), { yaw: .35, gap: .9 }); pose({}, 1); snap([0, 1.35, 4.4], [0, .8, 0]); });
await run('a_hats2', () => { setup([8, 9, 10, 11, 12, 13].map(i => ({ hat: i, hatC: [10, 13, 6, 8, 6, 0][i - 8] })), { yaw: .35 }); pose({}, 1); snap([0, 1.35, 4.4], [0, .8, 0]); });
await run('a_face', () => { setup([1, 2, 3, 4, 5, 6].map(i => ({ face: i, faceC: [10, 13, 3, 10, 3, 0][i - 1], neck: i, neckC: [8, 6, 8, 4, 9, 13][i - 1], eyeS: i % 4, ears: i % 4 })), { yaw: .2 }); pose({}, 1); snap([0, 1.2, 4.0], [0, .85, 0]); });
await run('a_run', () => { setup([{}, {}, {}, {}, {}, {}], { yaw: 1.2 }); pose({ speed: 7.4 }, 1); snap([0, 1.2, 4.4], [0, .72, 0]); });
await run('a_rand', () => { setup(rand(7, 5), { yaw: .25, gap: .92 }); pose({}, 1); snap([0, 1.25, 4.5], [0, .75, 0]); });
console.log(errs.length ? 'ERRORI\n' + errs.slice(0, 5).join('\n') : 'nessun errore'); await b.close(); s.close();
