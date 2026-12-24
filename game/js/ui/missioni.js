// Le missioni stanno fuori dal Rift. La lettera di oggi è il post su $NCAT, scritto con parole proprie; accanto, gli altri incarichi.
// Il gioco apre soltanto la finestra di scrittura di X: chi gioca pubblica se vuole, poi incolla il link e ci mette la ceralacca.
import { h, icon, ui, sheet, tabs } from './ui.js';
import { gemme } from './pannelli.js';
import { affissi, sportello, mostraIlMio } from './bacheca.js';
import { G, save } from '../state.js';
import { emit, on } from '../core/util.js';
import { MISSIONI, CONTO, FINE, MINIMO, oggi, fatta, fra, serie, extra, leggiLink, compi, scrivi, conta, tema, sue, bozza, intero, versoPost } from '../gioco/missioni.js';

export const fuori = (cls, href, ic, t, a = {}) => h('a' + cls, { href, target: '_blank', rel: 'noopener', ...a }, icon(ic, 20), h('span', t));
const valore = (n, t = 'cristalli') => h('div.francobollo', { role: 'img', 'aria-label': 'Vale ' + n + ' ' + t }, h('b', String(n)), icon('gem', 16));

/** il link del post e la ceralacca: controlla la forma, segna la missione e chiama dopo(cristalli) quando il timbro è asciutto */
export function prova(id, dopo, nota0 = 'Lo trovi su X, nel menu Condividi del post: «Copia link».', segno = 'x.com/nome/status/…') {
  const n = 'nota-' + id, nota = h('small', { id: n, role: 'status' }, nota0), legge = () => leggiLink(campo.value, MISSIONI[id].ogni > 1 ? 8 : 2); let fatto = 0;
  const dice = (t, male) => { nota.textContent = t || nota0; nota.classList.toggle('male', !!male); campo.classList.toggle('male', !!male); campo.setAttribute('aria-invalid', String(!!male)); };
  const campo = h('input', { type: 'text', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', placeholder: segno, 'aria-label': 'Link del tuo post', 'aria-describedby': n,
    oninput: () => { const r = legge(), lungo = campo.value.trim().length > 24; dice(r.err && lungo ? r.err : '', r.err && lungo); timbro.classList.toggle('pronto', !r.err); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); timbra(); } } });
  const timbro = h('button.sigillo', { onclick: () => timbra() }, h('i'), h('span', 'Timbra'));
  function timbra() {
    if (fatto) return; const r = legge(); if (r.err) { dice(campo.value.trim() ? r.err : 'Prima incolla qui il link del post che hai pubblicato.', 1); campo.focus(); emit('ui', 'back'); return; }
    const g = compi(id, r); if (!g) return; fatto = 1; dice(''); campo.disabled = true; timbro.classList.add('giu'); setTimeout(() => dopo(g), 900);
  }
  return { el: h('div.prova', h('div', campo, nota), timbro), campo };
}

/** sette sigilli: quelli messi di fila, e il posto di quello di oggi */
function fila(fatto) {
  const n = serie(), p = fatto ? (n - 1) % 7 + 1 : n % 7, domani = MISSIONI.post.gemme + extra(n + 1);
  const t = fatto ? (n > 1 ? n + ' giorni di fila. ' : '') + 'Domani il post vale ' + domani + ' cristalli.' : n ? 'Con oggi sono ' + (n + 1) + ' giorni di fila.' : 'Ogni giorno di fila vale 2 cristalli in più.';
  return h('div.serie', h('div', { role: 'img', 'aria-label': n + ' giorni di fila' }, [0, 1, 2, 3, 4, 5, 6].map(i => h('i' + (i < p ? '.si' : i === p && !fatto ? '.ora' : '')))), h('small', t));
}
const patti = () => h('p.patti', 'Scrivi quello che pensi davvero e, se possiedi $NCAT, dillo. Niente promesse di guadagno. Il gioco non entra nel tuo profilo: guarda solo se il link è quello di un post. I cristalli servono qui dentro e non valgono denaro.');

/** la lettera ancora da scrivere */
function daScrivere(api, ridisegna) {
  const b = bozza(), titolo = h('h3', tema()[0]), foglio = h('textarea', { rows: 5, maxLength: 900, 'aria-label': 'Testo del post', spellcheck: 'true', oninput: () => { b.t = foglio.value; agg(); } }), n = h('span.battute', { 'aria-live': 'off' }), nota = h('small', { id: 'nota-testo', role: 'status' });
  const vai = fuori('.btn.pri', '', 'penna', 'Scrivi su X', { 'aria-describedby': 'nota-testo', onclick: e => { if (!vai.href) { e.preventDefault(); foglio.focus(); foglio.selectionStart = foglio.value.length; emit('ui', 'back'); return; } b.via = 1; agg(); save(true); } }), altro = h('button.btn', { onclick: () => { const L = tema()[1], a = L.find(q => b.t.startsWith(q)) || ''; b.i = (b.i + 1) % L.length; b.t = foglio.value = L[b.i] + b.t.slice(a.length); agg(); foglio.focus({ preventScroll: true }); foglio.selectionStart = foglio.value.length; emit('ui', 'tab'); } }, icon('rifai', 20), 'Un altro inizio');
  const code = FINE.map(([t, d], i) => { const c = h('button.coda', { 'aria-pressed': 'false', title: d, onclick: () => { b.fine ^= 1 << i; agg(); emit('ui', 'tab'); } }, t.replace('https://', '')); return c; }), p = prova('post', g => ridisegna(g));
  function agg() {
    const s = sue(b.t), l = conta(intero(b)), pieno = l > 280, ok = s >= MINIMO && !pieno; n.textContent = l + ' su 280'; n.classList.toggle('male', pieno); nota.textContent = pieno ? 'È troppo lungo per un post: togli ' + (l - 280) + (l - 280 === 1 ? ' battuta.' : ' battute.') : s < MINIMO ? 'Finisci la frase con parole tue, poi lo porti su X.' : b.via ? 'Pubblicato? Torna qui con il link.' : 'Si apre X con il testo pronto: puoi ancora cambiarlo.'; nota.classList.toggle('male', pieno);
    if (ok) vai.href = scrivi(intero(b)); else vai.removeAttribute('href'); vai.setAttribute('aria-disabled', String(!ok)); vai.setAttribute('role', 'link'); vai.tabIndex = 0; code.forEach((c, i) => c.setAttribute('aria-pressed', String(!!(b.fine >> i & 1)))); altro.disabled = !!b.t.trim() && !tema()[1].some(q => b.t.startsWith(q)); el.classList.toggle('via', !!b.via);
    clearTimeout(api.tB); api.tB = setTimeout(() => save(), 700);
  }
  foglio.value = b.t; api.torna = () => { if (b.via && !p.campo.value) p.campo.focus({ preventScroll: true }); };
  const el = h('div.lettera', h('div.foglio', h('header', h('div', h('small', 'Il tema di oggi'), titolo), valore(MISSIONI.post.gemme + extra(serie() + 1))), foglio, h('div.riga-fine', h('span', 'In fondo'), code, n), h('div.tasti-lettera', vai, altro), nota), h('div.dopo', h('h3', 'Hai pubblicato?'), h('p', 'Incolla il link del post e chiudi la lettera con la ceralacca.'), p.el, fila(false), patti())); agg();
  // l'admin può cambiare il tema mentre la lettera è aperta: un inizio senza seguito si aggiorna, le parole di chi scrive non si toccano
  el.agg = () => { const T = tema(); if (titolo.textContent === T[0]) return; titolo.textContent = T[0]; if (!sue(b.t)) { b.i = 0; b.t = foglio.value = T[1][0]; } agg(); }; api.viva = el; return el;
}
/** la lettera spedita: il francobollo è annullato, il sigillo è messo */
function spedita(api, vinti, cambia) {
  const mia = api.viva = mostraIlMio(), q = G.s.miss, D = tema(oggi() + 1), n = serie(), V = Object.keys(MISSIONI).filter(k => k !== 'post' && !fatta(k)).length;
  return h('div.lettera.spedita' + (vinti ? '.appena' : ''), h('div.foglio', h('header', h('div', h('small', 'Il tema di oggi'), h('h3', tema()[0])), valore(MISSIONI.post.gemme + extra(n)), h('i.annullo', { 'aria-hidden': 'true' })), h('div.chiusa', h('i.cera', { 'aria-hidden': 'true' }), h('p', vinti ? 'Fatto! Hai guadagnato ' + vinti + ' cristalli.' : 'Il post di oggi è fatto.')), h('div.tasti-lettera', q.post && fuori('.btn', versoPost(q.post, q.conto), 'eye', 'Rivedi il post'), V > 0 && h('button.btn.pri', { onclick: cambia }, icon('star', 20), 'Altri incarichi'))),
    h('div.dopo', h('h3', 'Domani si parla di'), h('p.domani', D[0]), fila(true), q.miei.length > 0 && mia, patti()));
}

/** gli altri incarichi: ognuno è una scheda con il suo francobollo */
function incarico(id, api, ridisegna) {
  const m = MISSIONI[id], ok = fatta(id), g = fra(id), c = h('article.incarico' + (ok ? '.ok' : ''), h('span.bollo', icon(m.ic, 26)), h('div', h('h3', m.t), h('p', m.d)), valore(m.gemme));
  if (ok) { c.append(h('div.fare', h('i.cera', { 'aria-hidden': 'true' }), h('b', !m.ogni ? 'Fatto' : g === 1 ? 'Di nuovo domani' : 'Di nuovo fra ' + g + ' giorni'))); return c; }
  const f = h('div.fare'), dopo = () => ridisegna(); if (m.apri) f.append(fuori('.btn', m.apri, 'right', m.vai, { onclick: () => { visto = 1; if (sig) { sig.disabled = false; sig.classList.add('pronto'); } } })); let visto = 0, sig = null;
  if (m.posa) f.append(h('button.btn', { onclick: () => { ui.closeAll(); ui.open('posa'); } }, icon('cam', 20), 'Mettiti in posa'));
  if (id === 'invita') { const link = location.origin + location.pathname, no = () => ui.toast({ t: 'Il link è questo', s: link, ic: 'copy', ms: 9000 }); f.append(h('claude-share', { hidden: true }, h('button.btn', icon('users', 20), 'Invita qualcuno'))); if (G.partita?.altri?.r?.proprio) f.append(h('button.btn', { onclick: () => { navigator.clipboard ? navigator.clipboard.writeText(link).then(() => ui.toast({ t: 'Link copiato', s: 'Mandalo a chi vuoi.', ic: 'copy' }), no) : no(); } }, icon('copy', 20), 'Copia il link')); }
  if (m.prova === 'link') f.append(prova(id, dopo, '', 'Poi il link: x.com/nome/status/…').el);
  else { sig = h('button.sigillo', { disabled: !!m.apri, onclick: () => { if (!compi(id)) return; sig.classList.add('giu'); sig.disabled = true; setTimeout(dopo, 900); } }, h('i'), h('span', 'L’ho fatto')); f.append(sig); }
  c.append(f); return c;
}

ui.panels.missioni = {
  make(api) {
    const corpo = h('div.missioni'), vai = (t, vinti) => { api.t = t; api.torna = null; api.viva = null; corpo.closest('.body')?.scrollTo(0, 0); corpo.replaceChildren(...(t === 'bacheca' ? [api.viva = affissi(t => linguette.vai(t))] : t === 'admin' ? [api.viva = sportello()] : t === 'oggi' ? [fatta('post') ? spedita(api, vinti, () => linguette.vai('altre')) : daScrivere(api, g => { api.festa = 1; vai('oggi', g); ui.focusIn(corpo); })] : [h('div.incarichi', Object.keys(MISSIONI).filter(k => k !== 'post').map(k => incarico(k, api, () => { api.festa = 1; vai('altre'); }))), patti()])); };
    const L = [['oggi', 'Il post di oggi', 'penna'], ['altre', 'Altri incarichi', 'star'], ['bacheca', 'Bacheca', 'busta'], ...(G.admin ? [['admin', 'Admin', 'corona']] : [])], linguette = tabs(L, api.args?.t || 'oggi', t => vai(t)); linguette.vai = t => { linguette.set(t); vai(t); }; vai(api.args?.t || 'oggi');
    api.vis = () => { if (!document.hidden) api.torna?.(); }; addEventListener('focus', api.vis); linguette.classList.add('corte'); api.off = on('bacheca', () => api.viva?.agg?.()); api.iv = setInterval(() => api.viva?.agg?.(), 1500); return sheet('Missioni', 'penna', { cls: 'perg.larga', extra: gemme(), tabs: linguette }, corpo);
  },
  /** il foglio copre il mondo: la contentezza di chi gioca si vede appena lo si chiude */
  done(api) { api.off(); clearInterval(api.iv); removeEventListener('focus', api.vis); clearTimeout(api.tB); save(true); if (!api.festa || G.scena !== 'mondo') return; const { pl, fx } = G.vill; setTimeout(() => { if (!pl.nuota) pl.g.fai('gioia', 2.6); fx.stelle(pl.p.x, pl.y + 1.3, pl.p.z, 18, [0xf7e3ae, 0x7de9f5, 0xffb3e0], 3.6); }, 260); },
};
