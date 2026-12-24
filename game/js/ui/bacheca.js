// La bacheca: i post che le persone hanno scelto di mostrare, una busta a testa con il proprio francobollo. E lo sportello di chi amministra il Rift.
import { h, icon, ui } from './ui.js';
import { fuori } from './missioni.js';
import { G } from '../state.js';
import { emit } from '../core/util.js';
import { oggi, nato, tema, fatta, versoPost } from '../gioco/missioni.js';
import { B, bacheca, metti, togli, salvaTema, manda, rimuovi } from '../rete/archivio.js';

const giorni = ms => oggi() - oggi(new Date(ms)), plur = (n, u, t) => n === 1 ? u : n + ' ' + t;
/** da quanto è stato scritto: l'ora la dice il numero del post */
const quando = ms => { const d = Math.max(0, Date.now() - ms), g = giorni(ms); return d < 18e4 ? 'adesso' : d < 36e5 ? Math.round(d / 6e4) + ' minuti fa' : g < 1 || d < 252e5 ? plur(Math.round(d / 36e5), 'un’ora fa', 'ore fa') : g === 1 ? 'ieri' : g + ' giorni fa'; };
/** il francobollo con il volto: nella fascia, i giorni di fila. Una serie interrotta non si vanta */
const effigie = (look, serie) => h('div.effigie', { 'aria-hidden': 'true' }, G.ritratti?.chiedi(look, 'viso', 0x4a3392), h('b' + (serie > 9 ? '.lungo' : ''), serie > 1 ? serie + ' giorni' : 'NCAT'));

/** sì o no alla bacheca: lo si chiede una volta, vale per i post che verranno, e si cambia quando si vuole */
export function mostraIlMio() {
  const nota = h('small', { role: 'status' }), sc = h('div.scelta', { role: 'group', 'aria-label': 'Mostra i tuoi post in bacheca' }), el = h('div.voce.la-mia', h('span', 'Mostralo in bacheca', nota), sc);
  el.agg = () => {
    const q = G.s.miss, si = q.bac === 1; nota.textContent = !si ? 'Chi entra nel Rift vede il nome del tuo personaggio, ' + (q.conto ? '@' + q.conto : 'il tuo conto') + ' e il link. Vale anche per i prossimi.' : B.scrive !== false && B.stato !== 'solo' ? 'È in bacheca. I prossimi ci vanno da soli.' : G.s.opz.rete === 1 ? 'Lo vede chi è nel Rift insieme a te: qui la bacheca non conserva i post.' : 'Per ora lo vedi solo tu: qui la bacheca non conserva i post, e stai giocando per conto tuo.';
    if (sc.dataset.v === String(q.bac)) return; const f = sc.contains(document.activeElement); sc.dataset.v = q.bac; sc.replaceChildren(...[[1, 'Sì'], [0, 'No']].map(([v, t]) => h('button', { 'aria-pressed': String(q.bac === v), onclick: () => { if (q.bac === v) return; emit('ui', 'tab'); v ? metti() : togli(); el.agg(); } }, t))); if (f) sc.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
  }; el.agg(); return el;
}

function busta(v) {
  const p0 = v.post[0], fresca = giorni(nato(p0)) <= 1, vecchi = v.post.slice(1, 3), via = v.mia ? h('button.tondo', { 'aria-label': 'Togli il tuo post dalla bacheca', title: 'Togli dalla bacheca', onclick: () => togli() }, icon('trash', 20)) : G.admin && h('button.tondo', { 'aria-label': 'Togli dalla bacheca il post di ' + v.nome, title: 'Togli dalla bacheca', onclick: async e => {
    if (!await ui.ask('Togliere il post di ' + v.nome + '?', 'Sparisce dalla bacheca per tutti. Su X il post resta dov’è.', 'Togli', 'Annulla', true)) return; try { await rimuovi(v); } catch (x) { nota.textContent = guaio(x); } } }, icon('trash', 20)), nota = h('small.male', { role: 'status' });
  const ora = h('p'), el = h('article.busta' + (v.mia ? '.mia' : ''), h('div.indirizzo', h('h3', v.nome, (v.capo || v.mia) && h('i.placca' + (v.capo ? '.oro' : ''), v.capo ? 'Admin' : 'Tu')), v.conto && h('small', '@' + v.conto), ora, vecchi.length > 0 && h('p.vecchi', 'Prima: ', vecchi.map((p, i) => [i ? ', ' : '', h('a', { href: versoPost(p, v.conto), target: '_blank', rel: 'noopener' }, quando(nato(p)))]).flat())), effigie(v.look, fresca ? v.serie : 0), h('i.annullo', { 'aria-hidden': 'true' }),
    h('div.fare', fuori('.btn', versoPost(p0, v.conto), 'eye', 'Leggi su X', { 'aria-label': 'Leggi su X il post di ' + v.nome }), via, nota));
  el.agg = () => { const t = quando(nato(p0)); if (ora.textContent !== t) ora.textContent = t; }; el.agg(); return el;
}

/** la pagina della bacheca: si aggiorna da sola senza far perdere il segno a chi la sta leggendo */
export function affissi(vai) {
  const st = h('p.vuoto', { role: 'status' }), capo = h('div'), corpo = h('div.giornate'), C = new Map(), el = h('div.bacheca', capo, st, corpo); let era = null, eraA = null, mia = null;
  el.agg = () => {
    const L = bacheca(), ora = Date.now(), tutti = L.flatMap(v => v.post).map(nato), nO = tutti.filter(t => giorni(t) === 0).length, nS = tutti.filter(t => ora - t < 6048e5).length, a = B.avviso;
    st.textContent = B.stato === 'cerco' ? 'Cerco i post…' : B.stato === 'tardi' ? 'La bacheca non risponde ancora. Intanto qui ci sono i post di chi è nel Rift adesso.' : B.stato === 'solo' ? 'Qui ci sono i post di chi è nel Rift adesso.' : nS ? (nO ? plur(nO, 'Un post oggi', 'post oggi') + (nS > nO ? ', ' + nS + ' in questa settimana.' : '.') : plur(nS, 'Un post', 'post') + ' in questa settimana. Quello di oggi manca ancora.') : ''; st.hidden = !st.textContent; st.classList.toggle('conta', B.stato === 'dentro' && nO > 0);
    const kA = a ? a.d + a.t : ''; if (kA !== eraA) { eraA = kA; capo.replaceChildren(...(a ? [h('div.dal-capo', h('span.bollo', icon('corona', 24)), h('p', h('b', B.capo?.nome || 'L’admin'), a.t))] : [])); }
    const firma = L.map(v => [v.k, v.nome, v.lk, v.conto, v.serie, v.post, v.mia, v.capo].join('|')), k = firma.join('~') + (fatta('post') ? 1 : 0) + G.s.miss.bac + oggi(); for (const c of C.values()) c.agg(); mia?.agg(); if (k === era) return; era = k; const attivo = document.activeElement, dentro = corpo.contains(attivo);
    const nuove = new Map(); L.forEach((v, i) => nuove.set(firma[i], C.get(firma[i]) || busta(v))); C.clear(); for (const [f, c] of nuove) C.set(f, c); const carte = [...nuove.values()], gr = [[], [], []]; L.forEach((v, i) => gr[Math.min(2, Math.max(0, giorni(nato(v.post[0]))))].push(carte[i]));
    mia = fatta('post') && G.s.miss.bac !== 1 ? mostraIlMio() : null; if (mia) mia.querySelector('span').firstChild.data = 'Metti in bacheca il tuo post';
    corpo.replaceChildren(...(mia ? [mia] : []), ...(L.length ? gr.map((b, i) => b.length && h('section.giornata', h('header', h('h3', ['Oggi', 'Ieri', 'Prima'][i]), i < 2 && h('small', (i ? 'Si parlava di: ' : 'Si parla di: ') + tema(oggi() - i)[0])), h('div.buste', b))).filter(Boolean) : B.stato === 'cerco' ? [] : [h('div.niente', h('i.busta-vuota', { 'aria-hidden': 'true' }), h('div', h('h3', 'Qui non c’è ancora nessun post'), h('p', mia ? 'Il primo può essere il tuo: basta dire di sì qui sopra.' : 'Il primo può essere il tuo. Scrivilo, timbralo e mettilo in bacheca.'), !fatta('post') && h('button.btn.pri', { onclick: () => vai('oggi') }, icon('penna', 20), 'Scrivi il post di oggi')))]));
    if (dentro && attivo.isConnected) attivo.focus({ preventScroll: true }); else if (dentro) corpo.querySelector('a,button')?.focus({ preventScroll: true });
  }; el.agg(); return el;
}

// ---- lo sportello: tema del giorno e messaggio a tutti. Lo vede solo chi possiede la pagina; l'archivio rifiuta comunque le scritture degli altri --------------------------------------------
const guaio = e => e?.code === 'quota_exceeded' ? 'L’archivio è pieno: togli dalla bacheca i post più vecchi e riprova.' : e?.code === 'invalid_argument' ? 'L’archivio non ha accettato la modifica: può farla solo chi possiede la pagina.' : 'Non è andata: l’archivio non risponde. Riprova fra un momento.';
export function sportello() {
  let g = oggi(), sporco = 0; const campo = (t, max, a = {}) => h('input', { type: 'text', maxLength: max, autocomplete: 'off', 'aria-label': t, oninput: () => { sporco = 1; dice(nT, ''); }, ...a }), titolo = campo('Titolo del tema', 40), inizi = ['Primo', 'Secondo', 'Terzo'].map(t => campo(t + ' modo di cominciare', 140)), nT = h('small', { role: 'status' }), nM = h('small', { role: 'status' }), dice = (n, t, male) => { n.textContent = t; n.classList.toggle('male', !!male); if (t && n.isConnected) n.scrollIntoView({ block: 'nearest' }); };
  const giorno = h('div.scelta', { role: 'group', 'aria-label': 'Giorno' }), serie = h('button.btn', { onclick: () => fai(serie, nT, () => salvaTema(g, ''), 'È tornato lo spunto di serie.', () => { sporco = 0; carica(); }) }, icon('undo', 20), 'Torna allo spunto di serie');
  const carica = () => { const T = tema(g); titolo.value = T[0]; inizi.forEach((c, i) => { c.value = T[1][i] || ''; }); }, stato = () => { serie.hidden = !G.temi?.[g]; via.hidden = !B.avviso; const spento = B.stato !== 'dentro'; for (const b of [salva, serie, spedisci, via]) if (!b.dataset.lavora) b.disabled = spento; if (spento && !nT.textContent) dice(nT, B.stato === 'solo' ? 'In questa pagina non c’è un archivio: qui non si può salvare.' : 'Aspetto l’archivio…'); else if (!spento && /^(Aspetto|In questa)/.test(nT.textContent)) dice(nT, ''); };
  const giorniB = () => giorno.replaceChildren(...[[oggi(), 'Oggi'], [oggi() + 1, 'Domani']].map(([v, t]) => h('button', { 'aria-pressed': String(v === g), onclick: () => { if (v === g) return; g = v; sporco = 0; giorniB(); carica(); dice(nT, ''); stato(); giorno.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); emit('ui', 'tab'); } }, t)));
  async function fai(b, nota, lavoro, detto, dopo) { if (b.dataset.lavora) return; b.dataset.lavora = 1; b.disabled = true; dice(nota, 'Un momento…'); try { await lavoro(); dopo?.(); dice(nota, detto); emit('ui', 'sel'); } catch (e) { dice(nota, guaio(e), 1); emit('ui', 'back'); } finally { delete b.dataset.lavora; b.disabled = false; stato(); } }
  const salva = h('button.btn.pri', { onclick: () => { const t = titolo.value.trim(), a = inizi.map(c => c.value).filter(x => x.trim()); if (!t || !a.length) { dice(nT, t ? 'Serve almeno un modo di cominciare.' : 'Serve un titolo.', 1); (t ? inizi[0] : titolo).focus(); return emit('ui', 'back'); } fai(salva, nT, () => salvaTema(g, t, a.map(x => /[\s@#(«]$/.test(x) ? x : x + ' ')), g === oggi() ? 'Salvato: da adesso il tema di oggi è questo per tutti.' : 'Salvato: comincia domani.', () => { sporco = 0; }); } }, icon('check', 20), 'Salva il tema');
  const testo = h('textarea', { rows: 3, maxLength: 160, 'aria-label': 'Messaggio a tutti', placeholder: 'Stasera alle 21 ci troviamo al molo!', oninput: () => dice(nM, testo.value.length + ' su 160') }), spedisci = h('button.btn.pri', { onclick: () => { const t = testo.value.trim(); if (!t) { dice(nM, 'Scrivi prima il messaggio.', 1); testo.focus(); return emit('ui', 'back'); } fai(spedisci, nM, () => manda(t), 'Mandato: arriva a chi è nel Rift e a chi entra nei prossimi sette giorni.', () => { testo.value = ''; }); } }, icon('users', 20), 'Manda a tutti'), via = h('button.btn', { onclick: () => fai(via, nM, () => manda(''), 'Tolto dalla bacheca.') }, icon('trash', 20), 'Togli quello di adesso');
  giorniB(); carica(); const el = h('div.lettera.sportello', h('div.foglio', h('header', h('h3', 'Il tema del post'), giorno), h('label', h('span', 'Titolo'), titolo), h('div.inizi', h('span', 'Tre modi di cominciare'), inizi), h('div.tasti-lettera', salva, serie), nT), h('div.dopo', h('h3', 'Un messaggio a tutti'), h('p', 'Si legge una volta entrando nel Rift, poi resta in cima alla bacheca.'), testo, h('div.tasti-lettera', spedisci, via), nM, h('p.patti', 'Per togliere un post usa il cestino sulla sua busta, in bacheca. Questa pagina la vedi solo tu.')));
  el.agg = () => { stato(); if (!sporco && !el.contains(document.activeElement)) carica(); }; stato(); return el;
}
