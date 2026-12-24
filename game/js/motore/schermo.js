// Uno schermo luminoso nel mondo: un disegno 2D su un rettangolo che segue curvatura e nebbia come tutto il resto.
import * as T from '../../vendor/three.js';
import { U } from './base.js';
import { COMUNE, VERT, LUCE } from './glsl.js';
export class Schermo {
  constructor(R, w, h, px, py) {
    const c = this.c = document.createElement('canvas'); c.width = px; c.height = py; this.g = c.getContext('2d'); const t = this.t = new T.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4;
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U, uImg: { value: t }, uV: { value: 0 } }, defines: { OMBRE: 0 },
      vertexShader: `${COMUNE}${VERT} in vec2 uv; out vec2 vU; out vec3 vW; void main(){ mat3 R; vec3 w=mondo(position,R,0.); vW=w; vU=uv; gl_Position=schermo(w); }`,
      fragmentShader: `${COMUNE}${LUCE} uniform sampler2D uImg; uniform float uV; in vec2 vU; in vec3 vW; out vec4 o; void main(){ vec3 c=lin(texture(uImg,vU).rgb)*(1.05+.35*uNotte); c=nebbia(c,vW); o=vec4(gam(min(c,vec3(1.))),.06+.24*uNotte);
#ifdef VELO
 o.a=1.-uV*.86;
#endif
 }` });
    // quando ciò che lo regge si vela davanti a chi gioca, si vela anche lui
    const n = m.clone(); n.uniforms = m.uniforms; n.defines = { OMBRE: 0, VELO: 1 }; Object.assign(n, { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); this.R = R; this.mm = [m, n]; this.v = 0;
    this.mesh = new T.Mesh(new T.PlaneGeometry(w, h, 6, 4), m); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; R.scena.add(this.mesh);
  }
  metti(x, y, z, rot) { this.mesh.matrix.makeRotationY(rot).setPosition(x, y, z); this.mesh.matrixWorld.copy(this.mesh.matrix); return this; }
  velo(v) { v = v > .02 ? v : 0; if (v > 0 !== this.v > 0) { this.mesh.material = this.mm[v ? 1 : 0]; this.mesh.renderOrder = v ? 32 : 0; (v ? this.R.acque : this.R.scena).add(this.mesh); } this.v = v; this.mm[0].uniforms.uV.value = v; }
  aggiorna() { this.t.needsUpdate = true; }
  via() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.t.dispose(); for (const m of this.mm) m.dispose(); }
}
