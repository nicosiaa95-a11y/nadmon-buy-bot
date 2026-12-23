// La coda di fiamma: ciano alla base, blu, viola, magenta in punta. Colori campionati dall'illustrazione ufficiale.
import * as T from '../../vendor/three.js';
import { U, GLSL } from '../core/gfx.js';
const geo = new T.PlaneGeometry(1, 1); geo.translate(0, .5, 0);
export function makeFlame(size = 1) {
  const un = { ...U, uK: { value: 1 }, uLean: { value: new T.Vector2() }, uS: { value: size }, uSeed: { value: Math.random() * 9 } };
  const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: /* glsl */`uniform float uS,uK,uTime;uniform vec2 uLean;varying vec2 u;varying vec3 w;void main(){u=uv;vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;vec3 r=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]));float s=uS*(.35+.65*uK);w=o+r*position.x*s*.86+vec3(0.,1.,0.)*(position.y-.045)*s*1.12+vec3(uLean.x,0.,uLean.y)*position.y*position.y*s;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: GLSL + /* glsl */`varying vec2 u;varying vec3 w;uniform float uK,uSeed;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float body(vec2 p,float t){float y=p.y,b=.15*sin(y*5.4-t*2.4)*smoothstep(.04,.45,y)+.045*sin(y*11.-t*4.1)*y;float x=p.x-b;float wd=mix(.085,.255,smoothstep(0.,.24,y))*pow(max(1.-y,0.),.70)+.004;
 float lick=n2(vec2(sign(x)*3.+2.,y*7.5-t*3.1));lick=pow(lick,1.6);float n=n2(vec2(p.x*7.+3.,y*6.-t*2.6));wd+=(lick*.20-.075+(n-.5)*.10)*smoothstep(.06,.34,y)*(1.-y*.45);
 float hole=smoothstep(.62,.80,n2(vec2(x*8.+7.,y*5.-t*2.2)))*smoothstep(.30,.6,y)*.10;return wd-abs(x)-hole;}
void main(){float t=uTime*1.1+uSeed;vec2 p=vec2(u.x-.5,u.y);float d=body(p,t);float al=smoothstep(.0,.012,d);if(al<.01||uK<.02)discard;float y=u.y;
 vec3 cy=vec3(.004,.80,.98),bl=vec3(.0,.10,.95),vi=vec3(.10,.0,.86),mg=vec3(.58,.008,.92),pk=vec3(1.,.13,.90);
 vec3 core=mix(cy,bl,smoothstep(.10,.30,y));core=mix(core,vi,smoothstep(.38,.62,y));core=mix(core,mg,smoothstep(.62,.88,y));
 vec3 edge=mix(cy*1.15,vec3(.02,.42,1.05),smoothstep(.22,.44,y));edge=mix(edge,mg*1.15,smoothstep(.40,.62,y));edge=mix(edge,pk,smoothstep(.70,.95,y));
 float w1=n2(vec2(p.x*9.,y*7.-t*3.2));float e1=smoothstep(.062,.050,d+(w1-.5)*.035);vec3 c=mix(core,edge,e1);
 c=mix(c,mix(vec3(.45,.95,1.),pk*1.05+.08,smoothstep(.30,.62,y)),smoothstep(.60,.66,w1)*smoothstep(.075,.10,d)*.62);
 c=mix(c,vec3(.90,.97,1.),smoothstep(.15,.02,y)*.6);
 gl_FragColor=vec4(fogged(c*1.38,w),al*smoothstep(0.,.08,uK));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` })); m.renderOrder = 4; m.frustumCulled = false;
  return { mesh: m, update(k, lx = 0, lz = 0) { un.uK.value = k; un.uLean.value.set(lx, lz); } };
}
