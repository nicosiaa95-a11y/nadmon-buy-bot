// Strato sottile sopra WebGL2: contesto, programmi, bersagli di disegno, texture.
export class GL {
  constructor(canvas, opt = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep, desynchronized: false });
    if (!gl) throw new Error('no-webgl2');
    this.canvas = canvas; this.ext = {};
    for (const e of ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic', 'KHR_parallel_shader_compile', 'WEBGL_compressed_texture_s3tc', 'WEBGL_compressed_texture_s3tc_srgb', 'EXT_texture_compression_rgtc', 'EXT_float_blend', 'EXT_disjoint_timer_query_webgl2', 'WEBGL_lose_context']) this.ext[e] = gl.getExtension(e);
    this.maxAniso = this.ext.EXT_texture_filter_anisotropic ? gl.getParameter(this.ext.EXT_texture_filter_anisotropic.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
    this.float = !!this.ext.EXT_color_buffer_float; this.vao0 = gl.createVertexArray(); this.chunks = {}; this.progs = []; this.units = 0;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }
  // ---- programmi: #include <nome> prende i pezzi registrati in chunks
  _src(s, def, stage) {
    const inc = t => t.replace(/#include <(\w+)>/g, (_, n) => { if (!(n in this.chunks)) throw new Error('manca il pezzo ' + n); return inc(this.chunks[n]); });
    return '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler3D;precision highp usampler2D;precision highp sampler2DShadow;precision highp sampler2DArrayShadow;precision highp samplerCube;\n' +
      Object.entries(def || {}).filter(([, v]) => v !== false && v != null).map(([k, v]) => `#define ${k} ${v === true ? 1 : v}`).join('\n') + '\n#define ' + stage + '\n' + inc(s);
  }
  program(name, vs, fs, def, attribs) {
    const gl = this.gl, p = gl.createProgram(), mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; };
    const V = this._src(vs, def, 'VERTICE'), F = this._src(fs, def, 'FRAMMENTO'), hv = mk(gl.VERTEX_SHADER, V), hf = mk(gl.FRAGMENT_SHADER, F);
    if (attribs) for (const k in attribs) gl.bindAttribLocation(p, attribs[k], k);
    gl.linkProgram(p); const o = { name, p, hv, hf, V, F, u: null, ready: false }; this.progs.push(o); return o;
  }
  done(o) { const e = this.ext.KHR_parallel_shader_compile; return o.ready || !e || this.gl.getProgramParameter(o.p, e.COMPLETION_STATUS_KHR); }
  _link(o) {
    const gl = this.gl;
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) {
      const num = (s, l) => { const m = /ERROR: \d+:(\d+)/.exec(l || ''); const L = s.split('\n'); if (!m) return ''; const k = +m[1]; return L.slice(Math.max(0, k - 3), k + 2).map((x, i) => (Math.max(0, k - 3) + i + 1) + ': ' + x).join('\n'); };
      const a = gl.getShaderInfoLog(o.hv), b = gl.getShaderInfoLog(o.hf); throw new Error('Shader ' + o.name + '\n' + (a || '') + num(o.V, a) + '\n' + (b || '') + num(o.F, b) + '\n' + gl.getProgramInfoLog(o.p));
    }
    o.u = {}; const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); let t = 0; gl.useProgram(o.p);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(o.p, i), nm = a.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(o.p, a.name); if (loc === null) continue;
      const s = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW, gl.UNSIGNED_INT_SAMPLER_2D, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D_ARRAY].includes(a.type);
      o.u[nm] = { loc, type: a.type, size: a.size, unit: s ? t : -1 }; if (s) { gl.uniform1i(loc, t); t++; }
    }
    gl.deleteShader(o.hv); gl.deleteShader(o.hf); o.V = o.F = null; o.ready = true;
  }
  use(o, uni) { if (!o.ready) this._link(o); if (this.cur !== o) { this.gl.useProgram(o.p); this.cur = o; } if (uni) this.set(uni); return o; }
  set(uni) {
    const gl = this.gl, U = this.cur.u;
    for (const k in uni) {
      const u = U[k]; if (!u) continue; const v = uni[k];
      if (u.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(v.target, v.tex); continue; }
      switch (u.type) {
        case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(u.loc, v); break;
        case gl.UNSIGNED_INT: gl.uniform1ui(u.loc, v); break;
        case gl.INT_VEC2: gl.uniform2iv(u.loc, v); break;
        case gl.INT_VEC4: gl.uniform4iv(u.loc, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break;
        default: throw new Error('uniform ' + k + ' tipo ' + u.type);
      }
    }
  }
  // ---- texture
  fmt(f) {
    const g = this.gl; return {
      rgba8: [g.RGBA8, g.RGBA, g.UNSIGNED_BYTE], srgba8: [g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE], rgb10a2: [g.RGB10_A2, g.RGBA, g.UNSIGNED_INT_2_10_10_10_REV], r8: [g.R8, g.RED, g.UNSIGNED_BYTE], rg8: [g.RG8, g.RG, g.UNSIGNED_BYTE],
      rgba16f: [g.RGBA16F, g.RGBA, g.HALF_FLOAT], r11f: [g.R11F_G11F_B10F, g.RGB, g.HALF_FLOAT], rgba32f: [g.RGBA32F, g.RGBA, g.FLOAT], r32f: [g.R32F, g.RED, g.FLOAT], rg16f: [g.RG16F, g.RG, g.HALF_FLOAT], r16f: [g.R16F, g.RED, g.HALF_FLOAT], rg32f: [g.RG32F, g.RG, g.FLOAT],
      d24: [g.DEPTH_COMPONENT24, g.DEPTH_COMPONENT, g.UNSIGNED_INT], d16: [g.DEPTH_COMPONENT16, g.DEPTH_COMPONENT, g.UNSIGNED_SHORT], d32f: [g.DEPTH_COMPONENT32F, g.DEPTH_COMPONENT, g.FLOAT], r32ui: [g.R32UI, g.RED_INTEGER, g.UNSIGNED_INT], rgba16ui: [g.RGBA16UI, g.RGBA_INTEGER, g.UNSIGNED_SHORT], rg32ui: [g.RG32UI, g.RG_INTEGER, g.UNSIGNED_INT], rgba32ui: [g.RGBA32UI, g.RGBA_INTEGER, g.UNSIGNED_INT]
    }[f];
  }
  tex(f, w, h, o = {}) {
    const gl = this.gl, [inf, form, type] = this.fmt(f), d = o.d || 0, target = o.cube ? gl.TEXTURE_CUBE_MAP : o.vol ? gl.TEXTURE_3D : d ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tex = gl.createTexture(), lv = o.mips === true ? Math.floor(Math.log2(Math.max(w, h))) + 1 : (o.mips || 1);
    gl.activeTexture(gl.TEXTURE15); gl.bindTexture(target, tex);
    if (target === gl.TEXTURE_2D || o.cube) gl.texStorage2D(target, lv, inf, w, h); else gl.texStorage3D(target, lv, inf, w, h, d);
    const lin = o.linear !== false && !/ui$|^d/.test(f) || o.shadow; gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, lin ? (lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR) : (lv > 1 ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST));
    const wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(target, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(target, gl.TEXTURE_WRAP_T, o.repeatS ? gl.CLAMP_TO_EDGE : wr); if (o.repeatS) gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.REPEAT); if (o.vol) gl.texParameteri(target, gl.TEXTURE_WRAP_R, wr);
    if (o.shadow) { gl.texParameteri(target, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(target, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    if (o.aniso && this.maxAniso > 1) gl.texParameterf(target, this.ext.EXT_texture_filter_anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, this.maxAniso));
    const t = { tex, target, w, h, d, f, form, type, lv };
    if (o.data) this.up(t, o.data, 0, 0, w, h);
    return t;
  }
  up(t, data, x, y, w, h, z = 0, d = 1, lv = 0) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(t.target, t.tex);
    if (t.target === gl.TEXTURE_2D) gl.texSubImage2D(t.target, lv, x, y, w, h, t.form, t.type, data); else gl.texSubImage3D(t.target, lv, x, y, z, w, h, t.target === gl.TEXTURE_3D ? t.d : d, t.form, t.type, data);
  }
  img(t, src, z = 0, flip = false) { const gl = this.gl; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(t.target, t.tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); if (t.d) gl.texSubImage3D(t.target, 0, 0, 0, z, t.w, t.h, 1, t.form, t.type, src); else gl.texSubImage2D(t.target, 0, 0, 0, t.w, t.h, t.form, t.type, src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); }
  mip(t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(t.target, t.tex); gl.generateMipmap(t.target); }
  free(t) { if (t && t.tex) { this.gl.deleteTexture(t.tex); t.tex = null; } }
  // ---- bersagli: colori=[texture|[texture,strato,livello]], profondità
  fbo(cols, depth) {
    const gl = this.gl, fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); const at = (p, c) => { const [t, l, m] = Array.isArray(c) ? c : [c]; if (t.target === gl.TEXTURE_2D) gl.framebufferTexture2D(gl.FRAMEBUFFER, p, t.target, t.tex, m || 0); else if (t.target === gl.TEXTURE_CUBE_MAP) gl.framebufferTexture2D(gl.FRAMEBUFFER, p, gl.TEXTURE_CUBE_MAP_POSITIVE_X + (l || 0), t.tex, m || 0); else gl.framebufferTextureLayer(gl.FRAMEBUFFER, p, t.tex, m || 0, l || 0); return [t, m || 0]; };
    let s; cols.forEach((c, i) => { const r = at(gl.COLOR_ATTACHMENT0 + i, c); s = s || r; }); if (depth) { const r = at(gl.DEPTH_ATTACHMENT, depth); s = s || r; }
    gl.drawBuffers(cols.length ? cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('bersaglio incompleto 0x' + st.toString(16) + ' ' + cols.map(c => (Array.isArray(c) ? c[0] : c).f));
    return { fb, w: Math.max(1, s[0].w >> s[1]), h: Math.max(1, s[0].h >> s[1]) };
  }
  bind(f, w, h) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.fb : null); gl.viewport(0, 0, w || (f ? f.w : this.canvas.width), h || (f ? f.h : this.canvas.height)); }
  // triangolo a tutto schermo
  full(prog, uni, f, w, h) { const gl = this.gl; if (f !== undefined) this.bind(f, w, h); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE); this.use(prog, uni); gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  err(w) { const e = this.gl.getError(); if (e) throw new Error('GL ' + w + ' 0x' + e.toString(16)); }
}
export const FULL = `out vec2 vUv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
