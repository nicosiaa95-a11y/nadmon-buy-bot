// Stampe, linee al neon e fantasie cripto dei vestiti, calcolate sul tessuto senza immagini: restano nitide da vicino e non pesano sulla memoria.
// Gli emblemi sono disegni nostri, ispirati ai temi delle monete: nessun marchio è copiato.
// Si incolla nello shader delle persone, dopo le funzioni di base (bor, seg, hsh, stl, rom, qua, cnd, noi, lis).
export const STAMPE = `
uniform vec4 uEm,uEp; uniform vec3 uEmA,uEmB,uLeA,uLeB; // stampa: davanti, dietro, misura, luce · posto davanti, linee al neon, cappuccio alzato, 0 · colori sopra e sotto
float gH=0.,gW=1.; // rilievo lasciato dalla fantasia, e quanto conta
const int LET[12]=int[12](18667121,16269839,15269425,32641156,16272943,18732593,18415153,15255086,32032318,17318431,18405233,14815374);
const int CU8[8]=int[8](198,495,511,511,254,124,56,16);
float rbx(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float mez(vec2 p,vec2 a,vec2 b){vec2 d=normalize(b-a);return dot(p-a,vec2(d.y,-d.x));}
float tri(vec2 p,vec2 a,vec2 b,vec2 c){return max(max(mez(p,a,b),mez(p,b,c)),mez(p,c,a));}
float hexa(vec2 p,float r){p=abs(p);return max(p.x,p.x*.5+p.y*.8660254)-r*.8660254;}
vec2 gir(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
float moB(vec2 q){ float d=min(min(rbx(q-vec2(.02,.25),vec2(.32,.27),.24),qua(q-vec2(-.14,.25),vec2(.18,.27))),min(rbx(q-vec2(.05,-.25),vec2(.36,.29),.26),qua(q-vec2(-.14,-.25),vec2(.18,.29))));
 float b=min(min(rbx(q-vec2(.03,.255),vec2(.15,.115),.10),qua(q-vec2(-.05,.255),vec2(.08,.115))),min(rbx(q-vec2(.06,-.25),vec2(.17,.13),.11),qua(q-vec2(-.05,-.25),vec2(.08,.13)))); d=max(d,-b); d=min(d,qua(vec2(q.x+.34,abs(q.y+.01)-.44),vec2(.11,.09))); return min(d,qua(vec2(abs(q.x+.005)-.115,abs(q.y+.01)-.62),vec2(.058,.14))); } // la B con le due stanghette
float paro(vec2 p,int n,int w){ float W=float(6*n-1),c=1.94/W; vec2 q=vec2(p.x/c+W*.5,2.5-p.y/c); float d=9.; for(int v=-1;v<2;v++)for(int u=-1;u<2;u++){ ivec2 k=ivec2(floor(q))+ivec2(u,v); if(k.x<0||k.x>=6*n-1||k.y<0||k.y>4)continue; int i=k.x/6,x=k.x-6*i; if(x<5&&((LET[(w>>(4*i))&15]>>(24-k.y*5-x))&1)==1)d=min(d,qua(q-vec2(k)-.5,vec2(.47))); } return min(d,1.5+max(qua(p/c,vec2(W*.5,2.5)),0.))*c; }
/** gli emblemi, dentro un cerchio di raggio 1: 1 serratura · 2 gatto · 3 moneta B · 4 sole a fasce · 5 ottaedro · 6 rombi · 7 occhio · 8 archi · 9 cubo · 10 candele · 11 diamante · 12 razzo · 13 luna · 14 fulmine · 15 cuore · 16 corona · 17 stella · 18 pianeta · 19 toro · 20 NCAT · 21 GM · 22 HODL · 23 WAGMI · 24 MOON */
float emb(vec2 p,int t){ vec2 a=vec2(abs(p.x),p.y); float d=1.;
 if(t==1){ d=min(length(p-vec2(0.,.22))-.30,max(a.x-mix(.31,.10,s01((p.y+.62)/.72)),abs(p.y+.24)-.38)); return min(d,abs(length(p)-.90)-.085); }
 if(t==2){ d=(length((a-vec2(0.,-.18))/vec2(.88,.66))-1.)*.70; d=min(d,tri(a,vec2(.10,.36),vec2(.80,.10),vec2(.74,.95))); vec2 e=(gir(a-vec2(.37,-.14),.25))/vec2(.17,.22); float o=(length(e)-1.)*.17; d=max(d,-o); d=min(d,(length((a-vec2(.37,-.14))/vec2(.055,.17))-1.)*.055); return max(d,-(rom(p-vec2(0.,-.46),vec2(.11,.075)))); }
 if(t==3){ d=length(p)-.96; d=max(d,-(abs(length(p)-.83)-.030)); return max(d,-moB(gir(p*1.13,.22))/1.13); }
 if(t==4){ float y=(p.y-.30*p.x)*.958; d=length(p)-.94; float c=min(min(abs(y-.22)-.032,abs(y+.06)-.052),min(abs(y+.34)-.072,abs(y+.63)-.092)); return max(d,-c); }
 if(t==5){ d=tri(a,vec2(.034,-.25),vec2(.64,.02),vec2(.034,1.02)); return min(d,tri(a,vec2(-.1,-1.15),vec2(.62,-.15),vec2(-.1,-.46))); }
 if(t==6){ float r=a.x+abs(p.y); return min(max(r-1.,.66-r),r-.36)*.7071; }
 if(t==7){ p.y+=.16; float v=max(length(p-vec2(0.,-.72))-1.23,length(p-vec2(0.,.72))-1.23); d=abs(v+.060)-.060; d=min(d,abs(length(p)-.255)-.055); d=min(d,length(p)-.115); d=min(d,seg(p,vec2(0.,.70),vec2(0.,.98))-.055); a=vec2(abs(p.x),p.y); return min(d,seg(a,vec2(.44,.60),vec2(.62,.84))-.055); }
 if(t==8){ p*=1.12; vec2 q=p-vec2(0.,-.56); float r=length(q); d=min(min(abs(r-1.02),abs(r-.66)),abs(r-.30))-.095; d=max(d,-q.y); return min(d,qua(p-vec2(0.,-.72),vec2(1.10,.055))); }
 if(t==9){ d=abs(hexa(p,.92))-.060; d=min(d,min(seg(p,vec2(0.),vec2(0.,-.9)),seg(a,vec2(0.),vec2(.78,.45)))-.055); return min(d,abs(hexa(p,.40))-.045); }
 if(t==10)return min(min(cnd(p-vec2(-.60,-.22),.26,.20,0.),cnd(p-vec2(0.,.0),.36,.20,0.)),cnd(p-vec2(.60,.24),.34,.20,0.));
 if(t==11){ d=max(max(p.y-.62,mez(a,vec2(.98,.16),vec2(.56,.62))),mez(a,vec2(0.,-.90),vec2(.98,.16))); float c=min(abs(p.y-.16),min(seg(a,vec2(.34,.16),vec2(0.,-.92)),seg(a,vec2(.34,.16),vec2(.0,.64))))-.028; return max(d,-c); }
 if(t==12){ vec2 q=gir(p,.70); a=vec2(abs(q.x),q.y); d=length(a-vec2(-.62,.16))-.93; d=max(d,-.52-q.y); d=min(d,tri(a,vec2(.10,-.20),vec2(.50,-.66),vec2(.24,.16))); d=max(d,-(length(q-vec2(0.,.30))-.115)); return min(d,rom(q-vec2(0.,-.76),vec2(.15,.24))); }
 if(t==13){ d=max(length(p)-.86,-(length(p-vec2(.38,.20))-.70)); a=abs(p-vec2(.36,.30)); d=min(d,(pow(pow(a.x,.6)+pow(a.y,.6),1./.6)-.30)*.5); a=abs(p-vec2(.66,-.14)); return min(d,(pow(pow(a.x,.6)+pow(a.y,.6),1./.6)-.17)*.5); }
 if(t==14)return min(tri(p,vec2(-.52,-.10),vec2(.10,-.10),vec2(.20,1.)),tri(p,vec2(.52,.10),vec2(-.10,.10),vec2(-.20,-1.)));
 if(t==15){ vec2 q=vec2(p.x/.21+4.5,4.-p.y/.21); d=9.; for(int v=-1;v<2;v++)for(int u=-1;u<2;u++){ ivec2 k=ivec2(floor(q))+ivec2(u,v); if(k.x>=0&&k.x<9&&k.y>=0&&k.y<8&&((CU8[k.y]>>(8-k.x))&1)==1)d=min(d,qua(q-vec2(k)-.5,vec2(.47))); } return min(d,1.6+max(length(p)-.9,0.)/.21)*.21; }
 if(t==16){ float u=abs(fract(p.x/.72+.5)-.5)*2.,hh=.52-.66*u; d=max(max((p.y-hh)*.48,-.34-p.y),a.x-.74); d=min(d,rbx(p-vec2(0.,-.55),vec2(.76,.12),.05)); return min(d,min(length(p-vec2(0.,.66)),length(a-vec2(.72,.60)))-.13); }
 if(t==17)return stl(p,.98);
 if(t==18){ vec2 q=gir(p,-.42); float o=length(p)-.60,r=(abs(length(q*vec2(1.,3.3))-1.02)-.085)*.42; if(q.y>0.)r=max(r,-(o-.07)); else o=max(o,-(r-.055)); return min(o,r); }
 if(t==19){ d=smn(rbx(p-vec2(0.,-.08),vec2(.44,.36),.20),rbx(p-vec2(0.,-.58),vec2(.27,.27),.16),.10); float r=length(a-vec2(.40,.62)),c=max(abs(r-.46)-mix(.025,.15,s01((.80-a.y)/.80)),.30-a.x); c=max(c,a.x<.40?a.y-.30:-9.); d=min(d,c); d=min(d,tri(a,vec2(.40,.02),vec2(.78,-.10),vec2(.42,.20))); d=max(d,-(seg(a,vec2(.15,-.13),vec2(.30,-.03))-.055)); return max(d,-(length((a-vec2(.105,-.64))*vec2(1.,1.3))-.055)); }
 if(t==20)return paro(p,4,0x3210); if(t==21)return paro(p,2,0x54); if(t==22)return paro(p,4,0x9876); if(t==23)return paro(p,5,0xB542A); if(t==24)return paro(p,4,0x0775);
 return d; }
void stampa(inout vec3 g,inout float luce,vec2 p,int t,float R){ if(max(abs(p.x),abs(p.y))>R*1.25)return; float px=fwidth(p.y)*.8+fwidth(p.x)*.2+.0002,d=emb(p/R,t)*R,k=bor(d,px),L=uEm.w; vec3 c=mix(uEmB,uEmA,smoothstep(-.75,.75,p.y/R));
 g*=1.-.34*bor(d-.0022,.0030)*(1.-k)*(1.-L); c*=1.-.20*bor(abs(d+.0020)-.0009,px)*(1.-L); g=mix(g,c,max(k,.34*L*exp(-max(d,0.)*150.))); luce=max(luce,L*max(k,.32*exp(-max(d,0.)*150.))); }
/** linee al neon: 1 profili · 2 anelli · 3 circuito · 4 costole · 5 grafico che scorre · 6 scansione */
void linee(inout vec3 g,inout float luce,bool gamba){ int t=int(uEp.y+.5); float d=1.,sg=vP.x>0.?1.:-1.; vec3 p=vec3(abs(vP.x),vP.yz),n=vec3(vR.x*sg,vR.yz); float x=p.x,y=p.y;
 if(t==6){ float q=1.-fract(uT*.16)*1.25; d=abs(y-q)-.0032; float w=.022; d=min(d,abs(fract(y/w)-.5)*w-.0004+(1.-smoothstep(.0,.16,y-q)*step(q,y)*.0)*step(y,q)); }
 else if(gamba){ if(t==2)d=min(abs(y-.305),abs(y-.200))-.0032; else if(n.x>.35){ float z=abs(p.z+.004); if(t==4)d=max(abs(fract((y+z*.7)/.030)-.5)*.030-.0032,z-.024); else if(t==5)d=max(z-.0030,abs(fract(y/.034)-.5)*.034-.0115); else { d=z-.0030; if(t==3)d=min(d,min(length(vec2(z,y-.300)),length(vec2(z,y-.215)))-.0085); } } }
 else if(vA>.5){ vec3 A=vec3(.558,-.828,.042),q=p-vec3(.147,.688,-.006); float s=dot(q,A),z=abs(q.z-.042*s); bool su=dot(n,vec3(.829,.559,0.))>.15; if(t==2)d=min(min(abs(s-.085),abs(s-.150)),abs(s-.215))-.0032; else if(su){ if(t==4)d=max(abs(fract((s-z*.7)/.030)-.5)*.030-.0032,z-.022); else if(t==5)d=max(z-.0030,abs(fract(s/.034)-.5)*.034-.0115); else { d=z-.0030; if(t==3)d=min(d,min(length(vec2(z,s-.110)),length(vec2(z,s-.215)))-.0085); } } }
 else if(abs(n.z)>.22||t==2||t==5){
  if(t==1)d=min(abs(y-.640-.46*x)*.908-.0030,abs(y-.4560)-.0026); else if(t==2)d=min(abs(y-.505),abs(y-.462))-.0030;
  else if(t==3){ d=min(seg(vec2(x,y),vec2(.050,.440),vec2(.050,.520)),seg(vec2(x,y),vec2(.050,.520),vec2(.105,.575))); d=min(d,seg(vec2(x,y),vec2(.105,.575),vec2(.105,.665))); d=min(d,seg(vec2(x,y),vec2(.088,.440),vec2(.088,.500)))-.0026; d=min(d,min(length(vec2(x-.105,y-.668)),min(length(vec2(x-.050,y-.480)),length(vec2(x-.088,y-.503))))-.0080); }
  else if(t==4){ float u=y+.42*x; d=max(abs(fract((u-.482)/.042)-.5)*.042*.92-.0034,max(max(.476-u,u-.692),max(.016-x,x-.118))); d=min(d,max(x-.0030,max(.470-y,y-.690))); }
  else if(t==5){ float a=atan(vP.x,vP.z+.006)*.155,u=(a+uT*.018)/.021,i=floor(u),f=fract(u),h0=noi(vec2(i*.37,3.))*.7+hsh(vec2(i,1.))*.3,h1=noi(vec2((i+1.)*.37,3.))*.7+hsh(vec2(i+1.,1.))*.3,sl=(h1-h0)*.120/.021; d=abs(y-(.520+.120*mix(h0,h1,f)))/sqrt(1.+sl*sl)-.0028; }
 }
 if(d>.05)return; float w=fwidth(y)*.8+fwidth(p.z)*.3+.0002,k=bor(d,w),a=exp(-max(d,0.)*190.); vec3 c=mix(uLeB,uLeA,s01((y-.12)/.58)); float pu=.86+.14*sin(uT*2.2-y*24.),ch=s01(dot(g,vec3(.3,.6,.1))*1.3-.2); c=mix(c,c*c*mix(vec3(1.),c,.4),ch*.8); g=mix(g*(1.-.45*ch*a),c,max(k,(.30+.45*ch)*a)); luce=max(luce,pu*max(k,.34*a)*(1.-.35*ch)); } // sul tessuto chiaro la luce si vede dal colore
/** 16 trapunta a rombi · 17 cristallo · 18 fasce oblique · 19 cento occhi · 20 archi · 21 monete · 22 serrature · 23 esagoni al neon · 24 cubi · 25 catena · 26 codice */
vec3 fanta2(vec3 g,vec3 b,int f,vec2 q,inout float luce){ float k=0.,w;
 if(f==16){ vec2 c=q/vec2(.054,.066); float a=.5-abs(fract(c.x+c.y)-.5),z=.5-abs(fract(c.x-c.y)-.5),d=min(a,z); w=fwidth(c.y)+.004; gH=.0085*(1.-exp(-d*6.5)); g*=mix(.55,1.,smoothstep(0.,.05+w,d)); return mix(g,b,bor(length(vec2(a,z))-.095,w)); }
 if(f==17){ vec2 c=q/.062; c=vec2(c.x-c.y*.57735,c.y*1.1547); vec2 i=floor(c),z=fract(c); float t=step(1.,z.x+z.y); vec3 l=t>.5?vec3(1.-z.x,1.-z.y,z.x+z.y-1.):vec3(z.x,z.y,1.-z.x-z.y); float e=min(l.x,min(l.y,l.z)),r=hsh(i+t*17.),s=hsh(i*1.7+t*9.+3.); w=fwidth(c.y)+.004; gH=.062*(.85*(r-.5)*(z.x-.5)+.85*(s-.5)*(z.y-.5)); gW=smoothstep(.02,.02+w*2.5,e); g*=.74+.52*s; g=mix(g,b,step(.80,hsh(i+t*5.+11.))*.85); return mix(g,mix(b,vec3(1.),.35),bor(e-.010,w)*.62); }
 if(f==18){ float u=(q.y-.62*q.x)/.118; k=max(lis(u,.30),lis(u+.28,.07)); return mix(g,b,k); }
 if(f==19){ vec2 c=q/vec2(.060,.047); c.x+=.5*mod(floor(c.y),2.); vec2 i=floor(c),z=fract(c)-.5; float h=hsh(i),v=step(.20,h),t=smoothstep(0.,.016,abs(fract(uT*.10+h*7.)-.5)); z*=1.12+.55*hsh(i+4.); z.y*=.80; w=fwidth(c.y)+.012; vec2 y=vec2(z.x,z.y/max(t,.05)); float d=max(length(y-vec2(0.,-.26))-.46,length(y-vec2(0.,.26))-.46); vec2 o=z-.075*vec2(sin(uT*.35+h*20.),.6*cos(uT*.27+h*9.)); vec3 e=mix(mix(b,vec3(1.),.86),b,bor(length(o)-.150,w)); e=mix(e,vec3(.02,.01,.05),bor(length(o)-.070,w)); g=mix(g,b*.62,bor(d-.060,w)*v); k=bor(d,w)*v; luce=max(luce,k*.72); return mix(g,e,k); }
 if(f==20){ vec2 c=q/.070; w=fwidth(c.y)+.006; float r=2.,m=0.; for(int j=0;j<4;j++){ float y=ceil((c.y-.5)/.25)+float(j),x=c.x+.5*mod(y,2.); vec2 z=vec2(fract(x)-.5,c.y-y*.25); float l=length(z); if(l<=.5){ r=l; m=y; break; } } k=smoothstep(w,-w,abs(r-.44)-.040)+smoothstep(w,-w,abs(r-.28)-.035)+smoothstep(w,-w,r-.13); return mix(g,b,min(k,1.)); }
 if(f==21){ vec2 c=q/.062; c.x+=.5*mod(floor(c.y),2.); vec2 z=(fract(c)-.5)*2.5; w=(fwidth(c.y)+.006)*2.5; float d=length(z)-1.; d=max(d,-(abs(length(z)-.82)-.05)); d=max(d,-moB(gir(z*1.15,.22))/1.15); return mix(g,b,bor(d,w)); }
 if(f==22){ vec2 c=q/vec2(.046,.052); c.x+=.5*mod(floor(c.y),2.); vec2 z=(fract(c)-.5)*2.7; w=(fwidth(c.y)+.006)*2.7; float d=min(length(z-vec2(0.,.30))-.36,max(abs(z.x)-mix(.36,.12,s01((z.y+.72)/.85)),abs(z.y+.26)-.46)); return mix(g,b,bor(d,w)); }
 if(f==23||f==24){ vec2 s=vec2(1.,1.7320508),c=q/(f==23?.050:.056),a=mod(c,s)-s*.5,e=mod(c-s*.5,s)-s*.5,z=dot(a,a)<dot(e,e)?a:e,i=floor((c-z)*4.+.5); w=fwidth(c.y)+.008; if(f==24){ float t=z.y>abs(z.x)*.57735?0.:z.x>0.?1.:2.; vec3 o=t<.5?mix(g,b,.92):t<1.5?g*.70:min(g*1.22+.03,1.); return o*mix(.80,1.,smoothstep(0.,.05+w,.5-max(abs(z.x),dot(abs(z),s*.5)))); }
  float d=.5-max(abs(z.x),dot(abs(z),s*.5)),h=hsh(i),o=step(.80,h)*(.5+.5*sin(uT*1.4+h*44.))*smoothstep(.07,.07+w,d); k=bor(d-.035,w); luce=max(luce,max(k*.85,o*.60)); return mix(g,b,max(k,o*.70)); }
 if(f==25){ vec2 c=q/vec2(.046,.042); c.x+=.5*mod(floor(c.y),2.); vec2 z=vec2(fract(c.x)-.5,(fract(c.y)-.5)*.91); w=fwidth(c.y)+.008; float d=min(abs(rbx(z,vec2(.36,.20),.20))-.060,rbx(vec2(abs(z.x)-.5,z.y),vec2(.24,.055),.05)); return mix(g,b,bor(d,w)); }
 if(f==26){ vec2 c=q/vec2(.0165,.0215); float x=floor(c.x),y=c.y+uT*(.35+.9*hsh(vec2(x,2.))),i=floor(y); vec2 z=vec2(fract(c.x),fract(y))*vec2(3.8,5.8),j=floor(z); w=fwidth(c.y); float on=j.x<3.&&j.y<5.?step(.46,hsh(vec2(x*13.+j.x,i*7.+j.y))):0.,tr=fract(-i/11.+hsh(vec2(x,8.)));  k=on*tr*tr*(1.-smoothstep(.22,.55,w))+.10*tr*tr*smoothstep(.22,.55,w)*4.; luce=max(luce,k*.9); return mix(g,mix(b,vec3(1.),step(.90,tr)*.6),min(k,1.)); }
 return g; }
/** inclina la normale secondo il rilievo della fantasia */
vec3 rilievo(vec3 N){ vec3 a=dFdx(vW),b=dFdy(vW),r=cross(b,N),s=cross(N,a); float d=dot(a,r); return normalize(mix(N,normalize(abs(d)*N-sign(d)*(dFdx(gH)*r+dFdy(gH)*s)),gW)); }`;
