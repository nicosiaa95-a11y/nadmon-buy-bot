// Caricamento dei dati di gioco nella scheda grafica.
import { pacchetto, immagini, bitmap } from './packs.js';
const ERR = (n, r, it) => it.w ? { err: [0, .02, .13], dmax: 4000 } : it.strada ? { err: [0, .012, .045], dmax: 900, ombra: true } : /^(tiglio|edera|siepe|conifera|fiori|foglie|albero|pianta)/.test(n) ? { err: [0, .014, .05], dmax: /^(tiglio|albero|edera_p)/.test(n) ? 900 : r * 130 } : { err: [0, .012, .045], dmax: r * 190 };
export async function materiali(R, base, avanza) {
  const G = R.G, j = await (await fetch(base + 'materiali.json')).json(); R.texture(j.t); R.nomi = j.nomi; const an = 8, mk = (f, s, n) => G.tex(f, s, s, { d: n, mips: true, repeat: true, aniso: an });
  await Promise.all([['a1024', 'tA1', 'srgba8', 1024], ['a512', 'tA2', 'srgba8', 512], ['n1024', 'tN1', 'rgba8', 1024], ['n512', 'tN2', 'rgba8', 512]].map(async ([f, k, fm, s]) => {
    const l = await immagini(base + 'tex_' + f + '.bin', avanza), rid = R.q.texR || 1, S = s / rid, t = R[k] = mk(fm, S, l.length); let i = 0;
    const lav = async () => { while (i < l.length) { const z = i++; const b = await bitmap(l[z].blob); if (f[0] === 'a') G.img(t, rid > 1 ? await createImageBitmap(b, { resizeWidth: S, resizeHeight: S, premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : b, z); else rilievo(R, t, b, z, S); b.close(); } };
    await Promise.all([lav(), lav(), lav(), lav()]); G.mip(t);
  }));
}
// le immagini di rilievo contengono tre fasce in scala di grigi (x, y, altezza): le unisce in uno strato
const RFS = `uniform sampler2D uI;in vec2 vUv;out vec4 o;void main(){vec2 u=vec2(vUv.x,vUv.y/3.);float x=textureLod(uI,u,0.).r,y=textureLod(uI,u+vec2(0.,1./3.),0.).r,h=textureLod(uI,u+vec2(0.,2./3.),0.).r;o=vec4(x,y,h,1.);}`;
import { FULL } from './gl.js';
function rilievo(R, t, b, z, S) {
  const G = R.G, gl = G.gl; if (!R._pr) R._pr = G.program('rilievo', FULL, RFS); const k = b.width + 'x' + b.height; const T = (R._tr ??= {})[k] ??= G.tex('r8', b.width, b.height, { linear: true }); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, T.tex); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, b); const fb = G.fbo([[t, z]]); G.full(R._pr, { uI: T }, fb); gl.deleteFramebuffer(fb.fb);
}
export async function banca(R, url, avanza) { R.mondo.banca(await pacchetto(url, avanza), ERR); }
