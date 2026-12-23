// Lettura dei pacchetti: geometria compressa e pacchi di immagini WebP.
export async function scarica(url, prog) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!prog || !r.body) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), c = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; c.push(value); n += value.length; prog(value.length); }
  const o = new Uint8Array(n); let k = 0; for (const x of c) { o.set(x, k); k += x.length; } return o;
}
export async function inflate(b) { const s = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); }
// i dati sono filtrati: differenze per colonna (zigzag) e piani di byte
export function leggi(raw) {
  const dv = new DataView(raw.buffer, raw.byteOffset), n = dv.getUint32(0, true), h = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n))), base = 4 + n, A = {};
  for (const k in h.a) {
    const [t, off, cnt, col, mode] = h.a[k], sz = +t.slice(1), tot = cnt * col, src = raw.subarray(base + off, base + off + tot * sz);
    const C = { u1: Uint8Array, i1: Int8Array, u2: Uint16Array, i2: Int16Array, u4: Uint32Array, i4: Int32Array, f4: Float32Array }[t], out = new C(tot);
    if (mode === 'p') { const o = new Uint8Array(out.buffer), st = sz * col; for (let b = 0; b < st; b++) { const s = b * cnt; for (let i = 0, j = b; i < cnt; i++, j += st) o[j] = src[s + i]; } }
    else for (let c = 0; c < col; c++) {
      const p = c * sz * cnt; let acc = 0;
      if (sz === 1) for (let i = 0, j = c; i < cnt; i++, j += col) { const z = src[p + i]; acc += (z >>> 1) ^ -(z & 1); out[j] = acc; }
      else if (sz === 2) { const p1 = p + cnt; for (let i = 0, j = c; i < cnt; i++, j += col) { const z = src[p + i] | src[p1 + i] << 8; acc = (acc + ((z >>> 1) ^ -(z & 1))) | 0; out[j] = acc; } }
      else { const p1 = p + cnt, p2 = p1 + cnt, p3 = p2 + cnt; for (let i = 0, j = c; i < cnt; i++, j += col) { const z = (src[p + i] | src[p1 + i] << 8 | src[p2 + i] << 16 | src[p3 + i] << 24) >>> 0; acc = (acc + ((z >>> 1) ^ -(z & 1))) | 0; out[j] = acc; } }
    }
    A[k] = out;
  }
  return { h, a: A };
}
export async function pacchetto(url, prog) { return leggi(await inflate(await scarica(url, prog))); }
export async function immagini(url, prog) { const b = await scarica(url, prog), n = new DataView(b.buffer).getUint32(0, true), ix = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), o = 4 + n; return ix.map(([k, off, l]) => ({ k, blob: new Blob([b.subarray(o + off, o + off + l)], { type: 'image/webp' }) })); }
export const bitmap = b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
