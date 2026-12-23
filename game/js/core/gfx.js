// Resa: uniformi condivise, materiali a inchiostro (cel shading), ombra statica, bagliore e adattamento automatico della qualità.
import * as T from '../../vendor/three.js';
import { clamp, rng } from './util.js';

T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{[^}]*\}/,
  'vec3 CustomToneMapping( vec3 color ) { vec3 x = 1. - exp( -max( color, 0. ) * toneMappingExposure * 1.35 ); float l = dot( x, vec3( .3, .5, .2 ) ); return clamp( mix( vec3( l ), x, 1.1 ), 0., 1. ); }');

const v3 = (x, y, z) => ({ value: new T.Vector3(x, y, z) });
export const U = {
  uTime: { value: 0 }, uWater: { value: .6 }, uAurora: { value: 0 }, uFogD: { value: .0072 }, uLitWin: { value: .6 }, uShK: { value: 1 }, uVein: { value: .7 },
  uSun: { value: new T.Vector3(.52, .74, .42).normalize() }, uSunC: v3(1.0, .92, 1.55), uSky: v3(.25, .20, .60), uGnd: v3(.13, .06, .33), uAurC: v3(.10, .55, .68),
  uLamp: { value: new T.Vector4(0, -99, 0, 0) }, uLampC: v3(.35, .75, 1.4), uWave: { value: new T.Vector4(0, 0, 900, 0) }, uGlow: { value: new T.Vector2(.7, -.7) },
  uShadow: { value: null }, uShadowM: { value: new T.Matrix4() }, uRock: { value: null }, uPlanet: { value: new T.Vector4(.66, .42, -.62, .1) },
};

export const GLSL = /* glsl */`
uniform float uTime,uWater,uAurora,uFogD,uLitWin,uShK,uVein;uniform vec3 uSun,uSunC,uSky,uGnd,uAurC,uLampC;uniform vec4 uLamp,uWave;uniform vec2 uGlow;uniform sampler2D uShadow;uniform mat4 uShadowM;
vec3 skyGrad(vec3 d){float h=d.y;vec3 c=mix(vec3(.046,.018,.150),vec3(.006,.003,.028),smoothstep(-.05,.42,h));
 c+=vec3(.105,.036,.27)*exp(-max(h+.02,0.)*8.5)*.75;float e=max(dot(normalize(d.xz+1e-4),uGlow),0.);c+=vec3(.26,.07,.40)*e*e*e*exp(-abs(h-.02)*5.5)*.5;
 c+=uAurora*vec3(.008,.065,.105)*exp(-abs(h-.14)*4.5);return c;}
float unpk(vec4 v){return dot(v,vec4(1.,1./255.,1./65025.,1./16581375.));}
float sunShade(vec3 w,vec3 n){if(uShK<.5)return 1.;vec3 q=(uShadowM*vec4(w+n*.16,1.)).xyz*.5+.5;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.)return 1.;
 float z=q.z-.0011,s=0.,k=1./2048.;s+=step(z,unpk(texture2D(uShadow,q.xy+vec2(-.6,-.35)*k)));s+=step(z,unpk(texture2D(uShadow,q.xy+vec2(.6,-.6)*k)));s+=step(z,unpk(texture2D(uShadow,q.xy+vec2(.35,.6)*k)));s+=step(z,unpk(texture2D(uShadow,q.xy+vec2(-.4,.5)*k)));return s*.25;}
float lightOn(vec3 w){return 1.-smoothstep(uWave.z-6.,uWave.z,distance(w.xz,uWave.xy));}
vec3 waveGlow(vec3 w){float d=distance(w.xz,uWave.xy)-uWave.z;return vec3(.35,.8,1.6)*uWave.w*(exp(-abs(d)*.55)+.35*exp(-max(-d,0.)*.12)*step(d,0.));}
vec3 toon(vec3 alb,vec3 n,vec3 w,vec3 v,float bake){
 float l=dot(n,uSun),sh=l>-.05?sunShade(w,n):0.;float k=smoothstep(-.02,.05,l)*sh,k2=smoothstep(.52,.58,l)*sh;
 vec3 c=alb*(mix(uGnd,uSky,n.y*.5+.5)+uSunC*(k*.62+k2*.42));
 c+=alb*uAurC*uAurora*(.18+.5*max(n.y,0.))*(.8+.2*sin(uTime*.6+w.x*.05));
 c+=alb*vec3(3.1,1.35,.34)*bake*lightOn(w);
 vec3 d=uLamp.xyz-w;float dd=dot(d,d);c+=alb*uLampC*uLamp.w*(.35+.65*smoothstep(-.1,.3,dot(n,d)/sqrt(dd+.01)))/(1.+dd*.22);
 c/=1.+max(max(c.r,max(c.g,c.b))-.85,0.)*.55;float f=1.-max(dot(n,v),0.);f=smoothstep(.62,.95,f);c+=mix(vec3(.42,.12,.85),vec3(.16,.62,1.),smoothstep(-.35,.35,l))*f*.26*(n.y*.35+.65);
 return c;}
vec3 fogged(vec3 c,vec3 w){vec3 d=w-cameraPosition;float L=length(d);d/=max(L,1e-3);float a=1.-exp(-pow(L*uFogD,1.6));
 float m=exp(-max(w.y-uWater,0.)*.22)*(1.-exp(-L*.010))*.34*step(.0001,uFogD);vec3 f=skyGrad(vec3(d.x,max(d.y,-.02)*.7+.015,d.z));
 c=mix(c,f*1.02,clamp(a,0.,1.));return mix(c,vec3(.050,.024,.175)+uAurora*vec3(0.,.03,.05),m*(1.-a));}
`;
const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

// ---- materiale degli oggetti -------------------------------------------------------------
// aPart = (arto, quota del perno, tinta sì/no) · iAnim = (fase, ampiezza, saluto, salto)
const CROWD = 'attribute vec3 aPart;attribute vec4 iAnim;attribute vec3 iTint;void crowd(inout vec3 p,inout vec3 n){float a=0.;if(aPart.x>.5&&aPart.x<4.5){float s=(aPart.x<1.5||aPart.x>3.5)?1.:-1.;a=sin(iAnim.x)*s*iAnim.y;if(aPart.x>2.5)a*=.8;}vec3 q=p;q.y-=aPart.y;float c=cos(a),d=sin(a);if(aPart.x>.5){q.yz=mat2(c,-d,d,c)*q.yz;n.yz=mat2(c,-d,d,c)*n.yz;}if(aPart.x>3.5&&aPart.x<4.5&&iAnim.z>.01){float w=iAnim.z*(2.5+.28*sin(uTime*11.+iAnim.x));float e=cos(w),f=sin(w);q.x+=.13;q.xy=mat2(e,-f,f,e)*q.xy;n.xy=mat2(e,-f,f,e)*n.xy;q.x-=.13;}p=q;p.y+=aPart.y+abs(cos(iAnim.x))*iAnim.y*.05+iAnim.w;}';
const PROP_V = /* glsl */`
attribute vec4 aFx;varying vec3 vN,vW,vC;varying vec4 vF;varying vec2 vU;uniform float uTime;
#ifdef CROWD
${CROWD}
#endif
void main(){vec3 p=position,n=normal;vF=aFx;vU=uv;vC=color;
#ifdef CROWD
 crowd(p,n);
 if(aPart.z>.5)vC*=iTint;
#endif
 mat4 M=modelMatrix;
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;vF.w=fract(aFx.w+instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);
#endif
#ifdef USE_INSTANCING_COLOR
 vC*=instanceColor;
#endif
 vec4 w=M*vec4(p,1.);
 if(aFx.x>4.5&&aFx.x<5.5){float k=sin(uTime*2.1+w.y*1.6+w.x*.8+w.z*.6)*.07*aFx.y;w.xyz+=normalize(mat3(M)*n)*k;}
 if(aFx.x>5.5&&aFx.x<6.5){w.x+=sin(uTime*1.25+w.z*.6)*.05*aFx.y;w.z+=cos(uTime*1.05+w.x*.7)*.05*aFx.y;}
 vW=w.xyz;vN=normalize(mat3(M)*n);gl_Position=projectionMatrix*viewMatrix*w;}`;
const PROP_F = GLSL + /* glsl */`
varying vec3 vN,vW,vC;varying vec4 vF;varying vec2 vU;uniform float uFade;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(cameraPosition-vW),alb=vC,em=vec3(0.);float m=vF.x,on=lightOn(vW);
 if(m>.5&&m<1.5){float s=smoothstep(.86,.9,dot(reflect(-v,n),uSun));em=vec3(.5,.55,.9)*s*.7;alb*=.9+.12*step(.5,fract(vW.y*1.6));}
 else if(m<2.5&&m>1.5){float lit=step(vF.w,uLitWin)*on;vec3 w=mix(vec3(1.5,.62,.16),vec3(1.7,1.1,.55),smoothstep(.1,.9,vU.y));em=w*lit*(1.05+.1*sin(uTime*.9+vF.w*40.));alb=mix(vec3(.025,.025,.085),vec3(.3,.18,.08),lit*.4);float r=smoothstep(.5,.54,fract((vW.y+vW.x*.4+vW.z*.4)*.35));em+=vec3(.05,.06,.16)*r*(1.-lit);}
 else if(m<3.5&&m>2.5){em=vC*vF.y*on;alb=vC*.25*(1.-on);}
 else if(m<4.5&&m>3.5){float f=1.-abs(dot(n,v));float fa=smoothstep(.2,.95,f);em=vC*(.30+fa*1.5)*(.85+.15*sin(uTime*1.4+vF.w*6.28))*max(vF.y,.25)*(.35+.65*on)+vec3(.8,.9,1.2)*smoothstep(.93,.97,dot(reflect(-v,n),uSun))*.8;alb=vC*.55;}
 else if(m>6.5&&m<7.5){float f=pow(1.-abs(dot(n,v)),2.2);em=vec3(.3,.55,1.)*(.12+f*.9)+vec3(.9)*smoothstep(.93,.97,dot(reflect(-v,n),uSun));gl_FragColor=vec4(fogged(alb*.25+em,vW),clamp(.16+f*.75,0.,1.)*uFade);
 ${OUT}
 return;}
 else if(m>7.5){float s=.6+.4*sin(vW.y*22.-uTime*4.);em=vC*vF.y*s;gl_FragColor=vec4(em*on,.55*uFade);
 ${OUT}
 return;}
 vec3 c=toon(alb,n,vW,v,vF.z)+em+alb*waveGlow(vW);c=fogged(c,vW);gl_FragColor=vec4(c,uFade);
 ${OUT}
}`;
export const propUniforms = () => ({ ...U, uFade: { value: 1 } });
export const propMat = new T.ShaderMaterial({ uniforms: propUniforms(), vertexShader: PROP_V, fragmentShader: PROP_F, vertexColors: true });
export const propMat2 = new T.ShaderMaterial({ uniforms: propUniforms(), vertexShader: PROP_V, fragmentShader: PROP_F, vertexColors: true, side: T.DoubleSide });
export const glassMat = new T.ShaderMaterial({ uniforms: propUniforms(), vertexShader: PROP_V, fragmentShader: PROP_F, vertexColors: true, transparent: true, depthWrite: false });
export const crowdMat = () => new T.ShaderMaterial({ defines: { CROWD: 1 }, uniforms: propUniforms(), vertexShader: PROP_V, fragmentShader: PROP_F, vertexColors: true });
export const fadeMat = () => new T.ShaderMaterial({ uniforms: propUniforms(), vertexShader: PROP_V, fragmentShader: PROP_F, vertexColors: true, transparent: true });

// ---- contorno a inchiostro ----------------------------------------------------------------
const INK_F = GLSL + /* glsl */`varying vec3 vW;uniform float uFade;void main(){if(uFade<.02)discard;gl_FragColor=vec4(fogged(vec3(.010,.005,.030),vW),uFade);
 ${OUT}
}`;
const inkV = skin => /* glsl */`
attribute vec3 aOut;attribute vec4 aFx;varying vec3 vW;uniform float uTime,uInk;
#ifdef CROWD
${CROWD}
#endif
${skin ? '#include <common>\n#include <skinning_pars_vertex>' : ''}
void main(){vec3 p=position,o=aOut;
#ifdef CROWD
 crowd(p,o);
#endif
${skin ? 'vec3 objectNormal=o;\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\nvec3 transformed=p;\n#include <skinning_vertex>\np=transformed;o=objectNormal;' : ''}
 mat4 M=modelMatrix;
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;
#endif
 vec4 w=M*vec4(p,1.);
 if(aFx.x>5.5&&aFx.x<6.5){w.x+=sin(uTime*1.25+w.z*.6)*.05*aFx.y;w.z+=cos(uTime*1.05+w.x*.7)*.05*aFx.y;}
 float L=length(o);vec4 mv=viewMatrix*w;if(L>.01){vec3 n=normalize(mat3(viewMatrix)*mat3(M)*o);mv.xyz+=n*L*clamp(-mv.z*.0021,.010,.085)*uInk;}
 vW=w.xyz;gl_Position=L>.01?projectionMatrix*mv:vec4(0.,0.,2.,1.);}`;
export const inkMat = new T.ShaderMaterial({ uniforms: { ...U, uFade: { value: 1 }, uInk: { value: 1 } }, vertexShader: inkV(false), fragmentShader: INK_F, side: T.BackSide });
export const inkCrowdMat = () => new T.ShaderMaterial({ defines: { CROWD: 1 }, uniforms: { ...U, uFade: { value: 1 }, uInk: { value: 1 } }, vertexShader: inkV(false), fragmentShader: INK_F, side: T.BackSide });
export const inkSkinMat = () => new T.ShaderMaterial({ uniforms: { ...U, uFade: { value: 1 }, uInk: { value: 1.15 } }, vertexShader: inkV(true), fragmentShader: INK_F, side: T.BackSide });

// ---- pelle/vestiti dei personaggi ---------------------------------------------------------
export const skinMat = face => new T.ShaderMaterial({
  uniforms: { ...U, uFace: { value: face }, uFaceO: { value: new T.Vector2(0, .5) }, uFaceS: { value: .5 }, uFade: { value: 1 }, uFlash: { value: 0 } }, vertexColors: true,
  vertexShader: /* glsl */`
attribute vec4 aFx;varying vec3 vN,vW,vC;varying vec4 vF;varying vec2 vU;
#include <common>
#include <skinning_pars_vertex>
void main(){vec3 objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
 vec3 transformed=position;
#include <skinning_vertex>
 vF=aFx;vU=uv;vC=color;vec4 w=modelMatrix*vec4(transformed,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*objectNormal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: GLSL + /* glsl */`
varying vec3 vN,vW,vC;varying vec4 vF;varying vec2 vU;uniform sampler2D uFace;uniform vec2 uFaceO;uniform float uFade,uFlash,uFaceS;
void main(){if(uFade<.98){float d=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));if(d>uFade)discard;}
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(cameraPosition-vW),alb=vC,em=vec3(0.);float m=vF.x;
 if(m>8.5){vec4 t=m>9.5?texture2D(uFace,vU):texture2D(uFace,clamp(vU,.004,.996)*uFaceS+uFaceO);alb=t.rgb;}
 else if(m>.5&&m<1.5)em=vec3(.55,.6,.95)*smoothstep(.86,.9,dot(reflect(-v,n),uSun))*.8;
 else if(m>2.5&&m<3.5){em=vC*vF.y;alb=vC*.2;}
 else if(m>3.5&&m<4.5){float f=1.-abs(dot(n,v));em=vC*(.35+smoothstep(.2,.95,f)*1.4)*max(vF.y,.3);alb=vC*.5;}
 else if(m>6.5&&m<7.5){float f=pow(1.-abs(dot(n,v)),2.);alb=vC*.35;em=vec3(.35,.6,1.)*f*.8+vec3(1.)*smoothstep(.9,.95,dot(reflect(-v,n),uSun));}
 vec3 c=toon(alb,n,vW,v,.0)+em+vec3(.5,.8,1.4)*uFlash;c+=alb*.10;c=fogged(c,vW);gl_FragColor=vec4(c,1.);
 ${OUT}
}` });

// ---- roccia: crepe, inclinazione delle lastre e vene luminose da una texture generata qui ---
export function rockTexture(size = 512, cells = 11) {
  const R = rng(77), px = [], py = [], tx = [], ty = [], vn = []; for (let i = 0; i < cells * cells; i++) { px.push(R()); py.push(R()); tx.push(R()); ty.push(R()); vn.push(R()); }
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * cells, v = y / size * cells, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9, ia = 0, ib = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const gx = (cx + i + cells) % cells, gy = (cy + j + cells) % cells, k = gy * cells + gx, dx = cx + i + px[k] - u, dy = cy + j + py[k] - v, q = Math.sqrt(dx * dx + dy * dy); if (q < a) { b = a; ib = ia; a = q; ia = k; } else if (q < b) { b = q; ib = k; } }
    const e = b - a, o = (y * size + x) * 4, vein = vn[ia] + vn[ib] > 1.32 ? 1 : 0;
    d[o] = 255 * (1 - clamp((e - .03) / .07)); d[o + 1] = 255 * vein * clamp(Math.exp(-e * 9)); d[o + 2] = 255 * tx[ia]; d[o + 3] = 255 * ty[ia];
  }
  const t = new T.DataTexture(d, size, size, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// aT = (sentiero, luce calda, vene, muschio)
export const rockMat = new T.ShaderMaterial({ uniforms: { ...U }, vertexShader: /* glsl */`
attribute vec4 aT;varying vec3 vN,vW;varying vec4 vT;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vT=aT;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: GLSL + /* glsl */`
varying vec3 vN,vW;varying vec4 vT;uniform sampler2D uRock;
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);vec3 k=pow(abs(n),vec3(5.));k/=k.x+k.y+k.z;
 vec4 a=texture2D(uRock,vW.xz/11.5),b=texture2D(uRock,vec2(vW.x+vW.z*.18,vW.y*.38)/12.5),c=texture2D(uRock,vec2(vW.z-vW.x*.18,vW.y*.38)/12.5+.37),t=a*k.y+b*k.z+c*k.x;
 float big=texture2D(uRock,vW.xz/83.+.11).b,path=smoothstep(.35,.62,vT.x+(t.r-.5)*.18);
 vec2 q=t.ba-.5;vec3 nn=normalize(n+vec3(q.x*(k.y+k.z),q.y*(k.x+k.z)*.7,q.y*k.y+q.x*k.x)*mix(1.05,.35,path));
 float top=smoothstep(.45,.75,n.y);
 vec3 alb=mix(vec3(.062,.036,.215),vec3(.108,.074,.315),top);alb*=.72+.5*t.b*.6+big*.3;
 alb=mix(alb,vec3(.128,.100,.330)*(.80+.4*t.b),path);
 alb=mix(alb,vec3(.055,.125,.215),vT.w*top*.8);
 float wet=1.-smoothstep(8.2,9.0,vW.y+t.b*.35);alb*=mix(1.,.72,wet*(1.-path*.6));alb=mix(alb,alb*vec3(.75,1.05,1.25),wet*.6);
 float ring=smoothstep(.10,.03,abs(fract((vW.y-.6)/1.975+.5)-.5))*step(vW.y,8.9)*step(1.2,vW.y)*(1.-top);
 float soft=texture2D(uRock,vW.xz/47.+vW.y*.013).a;vec4 f2=k.y>.5?texture2D(uRock,vW.xz/3.9+.21):texture2D(uRock,vec2((k.x>k.z?vW.z:vW.x),vW.y*.55)/4.6+.13);alb*=.86+.28*f2.b;
 float crack=t.r*mix(smoothstep(.18,.8,soft)*.95+.05,.42,path)+f2.r*(1.-path)*.30*smoothstep(.75,.25,soft);alb*=1.-min(crack,1.)*.82;
 vec3 col=toon(alb,nn,vW,v,vT.y);
 float pul=.72+.28*sin(uTime*.8+vW.x*.09+vW.z*.07);float vein=t.g*vT.z*(1.-path)*pul*uVein*(.25+.75*lightOn(vW));
 col+=vec3(.70,.13,1.35)*vein*1.15+vec3(.9,.6,1.)*pow(vein,3.)*1.5;
 col+=vec3(.05,.42,.52)*ring*.20*(1.-t.r);
 float sh=abs(vW.y-uWater);col+=vec3(.10,.75,.95)*exp(-sh*3.2)*step(uWater-.05,vW.y)*.42;
 if(vW.y<uWater){float dp=uWater-vW.y;float ca=pow(texture2D(uRock,vW.xz/7.+uTime*.012).r,1.5)*.5+pow(texture2D(uRock,vW.xz/9.-uTime*.010).r,1.5)*.5;col=col*mix(vec3(1.),vec3(.25,.75,.95),clamp(dp*.35,0.,1.))+vec3(.03,.42,.5)*ca*exp(-dp*.35)*max(n.y,.0);}
 col+=alb*waveGlow(vW)*1.4;gl_FragColor=vec4(fogged(col,vW),1.);
 ${OUT}
}` });

// ---- aloni dei lampioni (tutti in un disegno) ---------------------------------------------
export function halos(list, additive = true) { // {x,y,z,s,c,p:pulsazione}
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
  const n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), C = new T.Color(); list.forEach((h, i) => { C.set(h.c ?? 0xffb24a); a.set([h.x, h.y, h.z, h.s ?? 1.6], i * 4); b.set([C.r, C.g, C.b, h.p ?? 0], i * 4); });
  g.setAttribute('iA', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new T.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...U, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: /* glsl */`
attribute vec4 iA,iB;varying vec2 u;varying vec4 c;varying vec3 w;uniform float uTime;void main(){u=uv-.5;c=iB;vec4 p=viewMatrix*vec4(iA.xyz,1.);w=iA.xyz;float s=iA.w*(1.+iB.w*.18*sin(uTime*2.+iA.x));p.xy+=position.xy*s;p.z+=min(.4,-p.z*.02);gl_Position=projectionMatrix*p;}`,
    fragmentShader: GLSL + /* glsl */`varying vec2 u;varying vec4 c;varying vec3 w;uniform float uK;void main(){float d=length(u)*2.;float a=pow(max(1.-d,0.),2.4);float L=distance(w,cameraPosition);gl_FragColor=vec4(c.rgb*a*uK*lightOn(w)*exp(-L*.009),1.);
 ${OUT}
}` })); m.frustumCulled = false; m.renderOrder = 5; return m;
}

// ---- ombra statica del sole: disegnata una volta sola ---------------------------------------
export function bakeShadow(renderer, scene, box) {
  const rt = new T.WebGLRenderTarget(2048, 2048, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: true });
  const c = box.getCenter(new T.Vector3()), R = 150, cam = new T.OrthographicCamera(-R * .92, R * .92, R * .74, -R * .74, 1, 420);
  cam.position.copy(c).addScaledVector(U.uSun.value, 210); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const mat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float z;void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;z=gl_Position.z*.5+.5;}', fragmentShader: 'varying float z;void main(){vec4 e=fract(vec4(1.,255.,65025.,16581375.)*z);e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);gl_FragColor=e;}' });
  scene.overrideMaterial = mat; const old = renderer.getRenderTarget(), cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.setClearColor(cc, ca); scene.overrideMaterial = null;
  U.uShadow.value = rt.texture; U.uShadowM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); mat.dispose();
}

// ---- catena finale: scena HDR → bagliore → gradazione ----------------------------------------
const FSV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const QUALITY = {
  bassa: { dpr: 1, post: false, msaa: 0, ink: true, parts: .45 },
  media: { dpr: 1.25, post: true, msaa: 2, ink: true, parts: .75 },
  alta: { dpr: 1.75, post: true, msaa: 4, ink: true, parts: 1 },
};
export class Gfx {
  constructor(canvas, q = 'media') {
    this.qName = q; this.q = QUALITY[q]; this.scale = 1; this.acc = 0; this.n = 0; this.good = 0; this.auto = true;
    this.r = new T.WebGLRenderer({ canvas, antialias: !this.q.post, powerPreference: 'high-performance', stencil: false }); this.r.toneMapping = T.CustomToneMapping; this.r.outputColorSpace = T.SRGBColorSpace; this.r.info.autoReset = false; this.r.setClearColor(0x05030f, 1);
    this.cam = new T.PerspectiveCamera(55, 1, .12, 620); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.ocam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qs = new T.Scene(); this.qs.add(this.quad);
    const mk = (f, un) => new T.ShaderMaterial({ uniforms: un, vertexShader: FSV, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false });
    this.mBright = mk(`varying vec2 u;uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.);vec3 s=min(texture2D(t,u+o*p).rgb,vec3(6.));c+=s;}c*=.25;float l=max(c.r,max(c.g,c.b));c*=mix(1.,smoothstep(.85,1.6,l),k);gl_FragColor=vec4(c,1.);}`, { t: { value: null }, p: { value: new T.Vector2() }, k: { value: 1 } });
    this.mBlur = mk(`varying vec2 u;uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+p*1.385).rgb+texture2D(t,u-p*1.385).rgb)*.316;c+=(texture2D(t,u+p*3.231).rgb+texture2D(t,u-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, p: { value: new T.Vector2() } });
    this.mFinal = mk(`varying vec2 u;uniform sampler2D t,a,b,c;uniform float uB,uV,uT,uFlash,uSat;uniform vec3 uTint;
float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec3 x=texture2D(t,u).rgb;x+=(texture2D(a,u).rgb*.50+texture2D(b,u).rgb*.42+texture2D(c,u).rgb*.42)*uB;x+=uFlash*vec3(.5,.75,1.2);x*=uTint;
x=1.-exp(-max(x,0.)*1.35);float l=dot(x,vec3(.3,.5,.2));x=mix(vec3(l),x,1.1*uSat);vec2 q=u-.5;x*=1.-uV*smoothstep(.25,.95,dot(q,q)*2.);
x=clamp(x,0.,1.);x=mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x));gl_FragColor=vec4(x+(h(gl_FragCoord.xy)-.5)/255.,1.);}`, { t: { value: null }, a: { value: null }, b: { value: null }, c: { value: null }, uB: { value: .85 }, uV: { value: .38 }, uT: { value: 0 }, uFlash: { value: 0 }, uSat: { value: 1 }, uTint: { value: new T.Vector3(1, 1, 1) } });
    this.resize();
  }
  setQuality(name) { if (!QUALITY[name] || name === this.qName) return; this.qName = name; this.q = QUALITY[name]; this.scale = 1; this.resize(true); }
  resize(force) {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.q.dpr); if (!force && this.w === w && this.h === h && this.d === d && this.s0 === this.scale) return; this.w = w; this.h = h; this.d = d; this.s0 = this.scale;
    const pr = this.q.post ? d : d * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; const a = w / h; this.cam.fov = a >= 1 ? 52 : clamp(2 * Math.atan(Math.tan(25 * Math.PI / 180) / Math.max(a, .42)) * 180 / Math.PI, 52, 74); this.cam.updateProjectionMatrix();
    for (const k of ['rt', 'b1', 'b1b', 'b2', 'b2b', 'b3', 'b3b']) { this[k]?.dispose(); this[k] = null; }
    if (this.q.post) { const W = Math.max(2, Math.round(w * d * this.scale)), H = Math.max(2, Math.round(h * d * this.scale)), o = { type: T.HalfFloatType, depthBuffer: false }; this.rt = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: this.q.msaa }); const m = (s) => new T.WebGLRenderTarget(Math.max(2, W / s | 0), Math.max(2, H / s | 0), o); this.b1 = m(4); this.b1b = m(4); this.b2 = m(8); this.b2b = m(8); this.b3 = m(20); this.b3b = m(20); }
  }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.ocam); }
  render(scene, cam = this.cam) {
    const r = this.r; r.info.reset(); r.autoClear = true; if (!this.q.post) { r.setRenderTarget(null); r.render(scene, cam); this.stats = { ...r.info.render }; return; }
    r.setRenderTarget(this.rt); r.render(scene, cam); this.stats = { ...r.info.render }; const B = this.mBright.uniforms, L = this.mBlur.uniforms, F = this.mFinal.uniforms;
    const down = (from, to, k) => { B.t.value = from.texture; B.p.value.set(1 / from.width, 1 / from.height); B.k.value = k; this.pass(this.mBright, to); };
    const blur = (a, b) => { L.t.value = a.texture; L.p.value.set(1 / a.width, 0); this.pass(this.mBlur, b); L.t.value = b.texture; L.p.value.set(0, 1 / a.height); this.pass(this.mBlur, a); };
    down(this.rt, this.b1, 1); blur(this.b1, this.b1b); down(this.b1, this.b2, 0); blur(this.b2, this.b2b); down(this.b2, this.b3, 0); blur(this.b3, this.b3b); blur(this.b3, this.b3b);
    F.t.value = this.rt.texture; F.a.value = this.b1.texture; F.b.value = this.b2.texture; F.c.value = this.b3.texture; this.pass(this.mFinal, null);
  }
  // Se i fotogrammi rallentano abbassa la risoluzione interna, poi la rialza con calma
  govern(dt) { if (!this.auto || document.hidden || dt > .3) return; this.acc += dt; this.n++; if (this.acc < 1.2) return; const ms = this.acc / this.n * 1000; this.acc = this.n = 0; this.ms = ms; if (ms > 23 && this.scale > .5) { this.scale = Math.max(.5, this.scale * (ms > 40 ? .72 : .86)); this.good = 0; this.resize(); } else if (ms < 17.4 && this.scale < 1) { if (++this.good > 6) { this.good = 0; this.scale = Math.min(1, this.scale * 1.12); this.resize(); } } else this.good = 0; }
}
