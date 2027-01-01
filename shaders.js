// Light: sun with two shadow pictures, sky light from a 3D grid, lamps from a map seen from above.
export const common = /* glsl */`
precision highp float; precision highp sampler2DArray; precision highp sampler3D; precision highp sampler2DShadow;
uniform vec3 uSun, uSunCol, uZen, uHor, uCam, uDusk; uniform float uNight, uTime, uClip, uFog, uHaze;
uniform vec3 uFire, uFireP; uniform vec4 uSeason; uniform float uSnow, uWet, uCloud; uniform sampler3D uSky; uniform sampler2DShadow uShN, uShF; uniform mat4 uMN, uMF; uniform sampler2D uLamp, uLamp2;
vec3 look(vec3 c){ c=pow(max(c,0.),vec3(1.22))*1.12; float l=dot(c,vec3(.2126,.7152,.0722)); return clamp(mix(vec3(l),c,1.22),0.,1.); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
vec3 skyCol(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-h*3.2)); float s=max(dot(d,uSun),0.); vec2 sh=normalize(uSun.xz+1e-4); float az=max(dot(d.xz,sh),0.); c+=uDusk*exp(-h*5.)*(.12+.88*az*az);
  c+=uSunCol*(.012*pow(s,6.)+.05*pow(s,60.))*step(-.12,uSun.y); return mix(c,uHor*.45,smoothstep(0.,-.25,d.y)); }
float shadowOf(vec3 p, vec3 n, float ndl){
  float k=clamp(1.-ndl,0.,1.); vec4 a=uMN*vec4(p+n*(.03+.07*k),1.); vec3 q=a.xyz*.5+.5; float r=max(abs(a.x),abs(a.y));
  float s=1.; vec4 b=uMF*vec4(p+n*(.12+.3*k),1.); vec3 u=b.xyz*.5+.5;
  if(max(abs(b.x),abs(b.y))<.99&&u.z<1.){ float t=1./float(textureSize(uShF,0).x); s=0.; for(int i=0;i<4;i++) s+=texture(uShF,vec3(u.xy+t*(vec2(i&1,i>>1)*1.4-.7),u.z-.0004)); s*=.25; }
  if(r<.98){ float t=1./float(textureSize(uShN,0).x), m=0.; for(int i=0;i<9;i++) m+=texture(uShN,vec3(q.xy+t*1.1*(vec2(i%3,i/3)-1.),q.z-.0002)); s=mix(m/9.,s,smoothstep(.85,.98,r)); }
  return s; }
vec4 skyGrid(vec3 p){ vec3 g=(p-vec3(-240.,-5.,-130.))/vec3(590.,30.,420.); vec3 e=abs(g-.5); vec4 o=vec4(.5,0.,.5,0.);
  if(max(e.x,e.z)>.5) return o; vec4 t=texture(uSky,clamp(g,vec3(.002,.025,.003),vec3(.998,.975,.997))); vec4 v=vec4(t.x*.5,t.yzw-.5); return mix(v,o,smoothstep(.94,1.,g.y)); }
vec3 lampAt(vec3 p, vec3 n){ vec2 g=(p.xz-vec2(-240.,-130.))/vec2(590.,420.); vec2 g2=(p.xz-vec2(-310.,-265.))/vec2(180.,305.); float l=0.; if(max(abs(g.x-.5),abs(g.y-.5))<.5) l=texture(uLamp,g).r; if(max(abs(g2.x-.5),abs(g2.y-.5))<.5) l=max(l,texture(uLamp2,g2).r); if(l<.004) return vec3(0); return vec3(1.,.72,.42)*l*l*2.4*(.45+.55*max(n.y,0.))*smoothstep(7.5,1.,p.y)*2.6; }
vec3 lit(vec3 alb, vec3 p, vec3 n, float sh, float wrap){
  float nl=dot(n,uSun); float d=mix(max(nl,0.),max(nl*.5+.5,0.)*.8,wrap); vec4 g=skyGrid(p+n*1.3);
  float vis=clamp(g.x+dot(g.yzw,n),0.,1.); vec3 amb=mix(uHor,uZen,.45)*vis*1.05;
  vec3 bounce=(uSunCol*max(uSun.y,0.)*.16+uHor*.12)*(1.-vis)*(.35+.65*g.x*2.);
  return alb*(uSunCol*d*sh+amb+bounce+uNight*lampAt(p,n)+uFire*vis*max(dot(n,normalize(uFireP-p))*.75+.25,0.)); }
// snow lies where the surface points up and the sky is open above it
float snowAt(vec3 p, vec3 n){ if(uSnow<.01) return 0.; vec4 g=skyGrid(p+vec3(0.,.8,0.)); float open=smoothstep(.5,.82,g.x+g.z); return smoothstep(1.02-uSnow*.75,1.25-uSnow*.75,n.y*.62+.42*noise(p.xz*.8)+.16*noise(p.xz*4.))*open; }
vec3 fogged(vec3 c, vec3 p){ vec3 d=p-uCam; float l=length(d); float f=1.-exp(-l*uFog*uHaze); return mix(c,skyCol(normalize(vec3(d.x,max(d.y,.0),d.z)))*.96,f*f*.55+f*.45); }
`;
const vHead = /* glsl */`
in vec4 c0, m0; in vec2 t0; out vec3 wp, wn, wq; out vec2 vuv; out vec4 vc; flat out vec4 vm; uniform float uTime;
vec3 place(inout vec3 n){ mat4 M=modelMatrix;
  #ifdef USE_INSTANCING
  M=M*instanceMatrix;
  #endif
  vec3 sc=vec3(dot(M[0].xyz,M[0].xyz),dot(M[1].xyz,M[1].xyz),dot(M[2].xyz,M[2].xyz)); n=normalize(mat3(M)*(normal/sc)); return (M*vec4(position,1.)).xyz; }
`;
export const solidV = vHead + `void main(){ vec3 n; wp=place(n); wq=wp; wn=n; vuv=t0/4096.; vc=c0; vm=m0*255.;
  #ifdef LEAF
  float w=.012*(1.+position.y*.0006); wp.xz+=w*vec2(sin(uTime*1.7+wp.x*2.1+wp.y),cos(uTime*1.3+wp.z*2.3+wp.y));
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`;
export const solidF = common + /* glsl */`
in vec3 wp, wn, wq; in vec2 vuv; in vec4 vc; flat in vec4 vm; uniform sampler2DArray uNear, uFar, uLeaf; uniform sampler2D uCity; uniform float uHasCity; out vec4 o;
// small yellow-brown pavers, half a stone apart
  vec3 pavers(vec2 q,vec2 dx,vec2 dy,float w1,float w2){ vec2 b=q/vec2(.21,.105); b.x+=.5*mod(floor(b.y),2.); float w=max(length(dx),length(dy)), f=1.-smoothstep(.012,.06,w); vec2 e=min(fract(b),1.-fract(b))*vec2(.21,.105); float j=smoothstep(.002,.007+w*.5,min(e.x,e.y)); return vec3(mix(.94,(.55+.45*j)*(.82+.34*noise(floor(b)*.73+7.)),f)*(.88+.16*w2+.1*w1)); }
  void main(){
  if(wp.y<uClip) discard;
  #if !defined(CAR)&&!defined(FREE)
  if(wp.x<-180.&&wp.x>-206.&&wp.y>-.045&&wp.y<2.4&&abs(dot(wp.xz-vec2(-192.6,56.2),vec2(.616,-.788)))<1.9) discard; // an opening in the hedges and the fence where the mapped path crosses
  #endif
  vec3 V=normalize(uCam-wp), gn=normalize(cross(dFdx(wp),dFdy(wp))); if(dot(gn,V)<0.) gn=-gn;
  vec3 n=normalize(wn), alb=vc.rgb*vc.rgb; float ro=vc.a, me=vm.z/255., a=1.; vec3 em=vec3(0);
  #ifdef LEAF
    vec3 cl=floor(wq*vec3(3.1,2.7,3.1)); float lh=hash(cl.xz+cl.y*17.3); if(uSeason.z>.01&&lh<uSeason.z*mix(.35,1.,smoothstep(1.2,2.6,wq.y))) discard;
    vec4 t=texture(uLeaf,vec3(vuv,vm.x)); float lod=max(0.,log2(max(length(dFdx(vuv)),length(dFdy(vuv)))*512.)); a=t.a*(1.+lod*.22);
    #ifdef DEPTH
      if(a<.5) discard; o=vec4(1); return;
    #endif
    a=clamp((a-.5)/max(fwidth(a),1e-4)+.5,0.,1.); if(a<.05) discard;
    alb=t.rgb*vec3(.72,.7,.6); { float L=dot(alb,vec3(.3,.6,.1)), q=noise(wq.xz*.09+wq.y*.05)*.7+hash(cl.zx+cl.y*3.1)*.4; vec3 au=L*mix(vec3(2.6,.62,.12),vec3(2.3,1.45,.16),smoothstep(.3,.75,q)); alb=mix(alb,au,uSeason.x*(.72+.28*q)); alb=mix(alb,L*vec3(1.75,1.02,.5),uSeason.y*.85); alb*=mix(vec3(1.),vec3(1.25,1.3,.8),uSeason.w); } if(dot(n,V)<-.3) n=normalize(n+V*.6);
    float nl=dot(n,uSun), sh=shadowOf(wp,n,.3); if(uSnow>.01) alb=mix(alb,vec3(.8,.84,.9),.62*uSnow*smoothstep(.45,.8,noise(wq.xz*7.+wq.y*5.)*.6+.4*max(n.y,0.))); vec3 c=lit(alb,wp,n,sh,.55);
    c+=alb*vec3(1.1,1.25,.45)*uSunCol*sh*.5*pow(max(dot(-V,uSun),0.),3.); o=vec4(fogged(c,wp),a);
  #else
    #ifdef DEPTH
      o=vec4(1); return;
    #endif
    if(dot(n,gn)<0.) n=-n;
    if(vm.x<63.5) alb=texture(uNear,vec3(vuv,vm.x)).rgb; else if(vm.x<200.) alb=texture(uFar,vec3(vuv,vm.x-64.)).rgb;
    if(vm.x>27.5&&vm.x<28.5) alb=min(alb*vec3(2.05,1.9,1.62)+.03,1.); // the main path in the park is light, warm gravel on photos
    /*CAR*/
    float dist=length(uCam-wp);
    #ifndef TOWN
    if(vm.x>200.&&vm.w<.5&&n.y>.96&&alb.r>.1&&alb.r<.25&&alb.r>alb.b*1.7&&alb.r<alb.g*1.6&&wp.x<-42.&&wp.z>260.&&wp.z<311.) alb*=pavers(wp.xz,dFdx(wp).xz,dFdy(wp).xz,noise(wp.xz*.045),noise(wp.xz*.31+4.));
    #endif
    #ifdef TOWN
    // the town has plain colours: grass, gravel, asphalt, brick and roof tiles are laid over them here, from the pictures the rest of the model uses
    if(vm.x>200.&&vm.w<.5&&HERE){ vec3 px=dFdx(wp), py=dFdy(wp), k=vec3(1.); float fa=1.-smoothstep(70.,260.,dist); vec2 q=wp.xz; float up=n.y, w1=noise(q*.045), w2=noise(q*.31+4.);
      bool green=alb.g>alb.r*1.12&&alb.g>alb.b*1.6, red=alb.r>alb.g*1.6, pav=!red&&alb.r>.1&&alb.r>alb.b*1.7&&up>.96&&wp.y<9.&&wp.z>260.&&wp.z<311.;
      if(green){ if(up>.6){ k=textureGrad(uNear,vec3(q*.13,LAWN),px.xz*.13,py.xz*.13).rgb/vec3(.065,.093,.023); vec3 t2=textureGrad(uNear,vec3(q.yx*.031+.3,LAWN),px.zx*.031,py.zx*.031).rgb/vec3(.065,.093,.023); k=mix(vec3(1.),k,.75*fa+.2)*mix(vec3(1.),t2,.55)*(.74+.34*w1+.2*w2)*mix(vec3(1.),vec3(1.18,1.04,.72),smoothstep(.55,.9,w1*.6+w2*.4)); } else k=vec3(.75+.5*noise(q*3.+wp.y*2.)); }
      else if(up>.96&&(wp.y<2.||!WALLS||pav)){ float d=max(alb.r,.02); vec3 t; if(pav) k=pavers(q,px.xz,py.xz,w1,w2); else if(alb.r>alb.b*1.12){ t=textureGrad(uNear,vec3(q*.42,GRAVEL),px.xz*.42,py.xz*.42).rgb/vec3(.212,.169,.101); k=mix(vec3(1.),vec3(dot(t,vec3(.4,.4,.2))),.8*fa)*(.86+.2*w2+.1*w1); } else { t=textureGrad(uNear,vec3(q*.25,0.),px.xz*.25,py.xz*.25).rgb/vec3(.044,.047,.05); k=mix(vec3(1.),t,.8*fa)*(.86+.18*w1+.1*w2); } }
      else if(up<.3&&abs(n.y)<.3&&WALLS){ vec2 h=normalize(vec2(-n.z,n.x)+1e-5); float u=dot(q,h); vec2 g1=vec2(dot(px.xz,h),px.y), g2=vec2(dot(py.xz,h),py.y); if(dist<260.&&max(alb.r,alb.g)>.03){ float c=.3; vec3 t=textureGrad(uNear,vec3(vec2(u,wp.y)*c,red||alb.r>alb.b*1.35?ORANGE:WHITE),g1*c,g2*c).rgb; float m=red||alb.r>alb.b*1.35?dot(t/vec3(.288,.091,.049),vec3(.4,.4,.2)):dot(t/vec3(.398,.372,.314),vec3(.34)); k=vec3(mix(1.,m,fa*(red?1.:.8))); } k*=(.9+.14*noise(vec2(u*.35,wp.y*.5)))*(.82+.18*smoothstep(-.1,.7,wp.y)); }
      else if(!WALLS){ k=vec3((.7+.5*noise(vec2((wp.x+wp.z)*5.,wp.y*.7)))*(.82+.3*noise(wp.xz*.9+wp.y))); k=mix(k,k*vec3(1.05,.85,.7),smoothstep(.55,.85,noise(vec2((wp.x-wp.z)*2.3,wp.y*1.3)))*.7); }
      else if(up>=.3&&up<.985&&WALLS){ vec2 h=normalize(n.xz+1e-5); float dn=dot(q,h)/max(up,.3), ac=dot(q,vec2(-h.y,h.x)); float f2=1.-smoothstep(18.,75.,dist), row=fract(dn*2.9), col=fract(ac*4.2); k=vec3(mix(1.,(.72+.36*smoothstep(0.,.35,row))*(.84+.22*sin(col*6.283)),f2*(red?1.:.55))*(.86+.24*noise(vec2(floor(ac*4.2),floor(dn*2.9))*.7)*mix(.6,1.,f2)+.08*w2)); }
      if(uHasCity>.5&&WALLS&&up>.9&&wp.y<4.&&(green||alb.r>alb.b*1.15&&alb.r<.05)){ vec2 e=max(abs(wp.xz-vec2(55.,80.))-vec2(295.,210.),0.); float m=smoothstep(40.,260.,length(e)); vec3 s=texture(uCity,wp.xz/15600.+.5).rgb; s*=s*1.12; alb=mix(alb,green?s:mix(s,vec3(.03,.035,.016),.35),m*.9); k=mix(k,vec3(clamp(dot(k,vec3(.33)),.6,1.3)),m*.8); }
      // rows of windows on the houses that have none in the model
      if(uHasCity>.5&&WALLS&&up<.3&&length(wp.xz)>560.&&wp.y>.6&&wp.y<45.){ vec2 h=normalize(vec2(-n.z,n.x)+1e-5); float u=dot(wp.xz,h), v=wp.y-.9, x=fract(u/2.5), y=fract(v/2.9), w=max(length(vec2(dot(px.xz,h),dot(py.xz,h)))/2.5,length(vec2(px.y,py.y))/2.9), f=1.-smoothstep(.22,.6,w), id=hash(vec2(floor(u/2.5),floor(v/2.9))+floor(wp.xz*.02)); float pane=mix(.15,step(.25,x)*step(x,.7)*step(.2,y)*step(y,.66)*step(.15,id),f); alb*=1.-pane*.66; em+=uNight*pane*vec3(1.,.66,.34)*mix(.2,step(.62,fract(id*7.13))*.75,f); }
      alb*=k; }
    #endif
    if(vm.x<200.&&n.y>.7) alb*=.93+.14*noise(wp.xz*.35)*noise(wp.xz*1.7+9.);
    bool win=vm.y>.5&&vm.y<3.6;
    if(uSeason.x>.01&&n.y>.8&&wp.y<3.&&dist<70.&&!win){ vec2 c=floor(wp.xz*8.); float h=hash(c), w=noise(wp.xz*.22); if(h>1.-.16*uSeason.x*smoothstep(.25,.8,w)) alb=mix(alb,mix(vec3(.36,.1,.02),vec3(.42,.25,.03),hash(c+9.)),(1.-smoothstep(25.,70.,dist))*step(length(fract(wp.xz*8.)-.5),.42)); }
    if(uWet>.01&&n.y>.6&&!win){ float pd=smoothstep(.52,.66,noise(wp.xz*.42)+.12*noise(wp.xz*3.))*step(.97,n.y); alb*=1.-.42*uWet; ro=mix(ro,mix(.38,.05,pd),uWet); }
    if(!win){ float s=snowAt(wp,n); alb=mix(alb,vec3(.8,.84,.9),s*.94); ro=mix(ro,.9,s); me*=1.-s; }
    vec3 R=reflect(-V,n); float fr=pow(1.-max(dot(n,V),0.),5.);
    float ndl=dot(n,uSun), sh=ndl>0.?shadowOf(wp,n,ndl):0.;
    vec4 g=skyGrid(wp+n*1.3+R*2.); float open=clamp((g.x+dot(g.yzw,R))*1.15,0.,1.);
    vec3 env=mix(uHor*.22+uSunCol*.02,skyCol(R),R.y>0.?open:0.);
    if(vm.y>3.5){ vec3 an=abs(gn); vec2 q=an.y>max(an.x,an.z)?wp.xz:(an.x>an.z?wp.zy:wp.xy); vec4 a1=texture(uLeaf,vec3(q*1.9,7.)), a2=texture(uLeaf,vec3(q.yx*2.3+.37,7.)); vec3 lf0=mix(vec3(.014,.03,.008),a2.rgb*.42,step(.4,a2.a)); vec3 lf=mix(lf0,a1.rgb*.66,step(.4,a1.a)); { float L=dot(lf,vec3(.3,.6,.1)); lf=mix(lf,L*vec3(2.3,.95,.14),uSeason.x*.8); lf=mix(lf,L*vec3(1.5,.95,.5),uSeason.y*.85); lf=mix(lf,vec3(.8,.84,.9),.45*snowAt(wp,n)); } float s2=shadowOf(wp,n,.4); o=vec4(fogged(lit(lf,wp,n,s2,.4),wp),1.); }
    else if(vm.y>.5){
      float id=vm.w, pick=fract(id*.6180339+.37); float dayGlass=mix(.17,.8,fr);
      if(vm.y>1.5){ float s=abs(n.x)>.5?wp.z:wp.x; float f=vm.y<2.5?.86+.14*sin(s*34.+2.*sin(s*9.)):.9+.1*step(.12,fract(wp.y*18.)); alb*=f*.55; } else alb*=.55;
      vec3 c=lit(alb,wp,n,sh*.8,0.)+env*dayGlass+uSunCol*sh*pow(max(dot(R,uSun),0.),900.)*3.;
      float on=step(pick,.46)*uNight; vec3 warm=mix(vec3(1.,.62,.3),vec3(1.,.82,.6),fract(id*.317));
      float grad=.65+.35*noise(vec2(wp.x+wp.z,wp.y)*1.3+id); c+=on*warm*(vm.y>1.5?1.1:.62)*grad*(vm.y>1.5?alb/.3:vec3(1.)); o=vec4(fogged(c,wp),1.); }
    else {
    vec3 f0=mix(vec3(.04),alb,me); vec3 c=lit(alb*(1.-me),wp,n,sh,0.);
    vec3 H=normalize(V+uSun); float a2=max(ro*ro,.02); a2*=a2; float nh=max(dot(n,H),0.), dd=nh*nh*(a2-1.)+1.; float D=a2/(3.1416*dd*dd);
    vec3 F=f0+(1.-f0)*fr*(1.-ro); c+=uSunCol*sh*max(ndl,0.)*min(D,12.)*F*.25;
    vec3 blur=mix(env,(mix(uHor,uZen,.4))*open,ro); c+=blur*F*(1.-ro*.75);
    #ifdef CAR
      { vec3 cr=mix(vec3(.055,.06,.065)*(.3+uZen+uSunCol*.12*max(uSun.y,0.)),skyCol(vec3(R.x,max(R.y,.02),R.z)),smoothstep(-.03,.03,R.y)*(.25+.75*open)); cr*=mix(.55,1.,smoothstep(.0,.35,abs(R.y))); c*=1.-.25*coat*fr; c+=coat*(.045+.8*fr)*cr*(1.-uSnow*.4); float cd=pow(max(dot(R,uSun),0.),420.); c+=coat*uSunCol*sh*cd*1.6; if(glow>0.) c+=glow*(.15+uNight)*vec3(2.2,2.1,1.9); else c+=-glow*(.1+uNight)*vec3(1.6,.05,.03); }
    #endif
    #ifdef GLASS
      a=mix(clamp(vm.w/255.,.12,.8),.85,fr); c=lit(alb,wp,n,sh,.5)*.6+env*mix(.1,.8,fr);
    #endif
    c+=em; if(vm.w>.5&&vm.y<.5&&vm.x>200.) c+=uNight*vec3(1.,.75,.45)*1.6*step(.3,dot(alb,vec3(.33)));
    if(uNight>.01&&wp.y>2.&&wp.y<9.&&vm.w<.5&&length(wp.xz-vec2(-138.,287.))<19.&&alb.r>.08&&alb.g<.01&&abs(n.y)<.2) c+=uNight*vec3(.95,.025,.01); // the red lamps of the traffic lights
    o=vec4(fogged(c,wp),a); }
  #endif
  #ifdef TONE_MAPPING
  o.rgb=look(toneMapping(o.rgb));
  #endif
  o=linearToOutputTexel(o);
}`;
export const waterF = common + /* glsl */`
in vec3 wp, wn; in vec4 vc; uniform sampler2D uMirror; uniform mat4 uMirM; uniform float uHasMir; out vec4 o;
void main(){ if(wn.y<.5||wp.y<uClip) discard; vec3 V=normalize(uCam-wp); float d=length(uCam-wp); vec2 p=wp.xz; float t=uTime;
  vec2 g=vec2(noise(p*1.6+t*.35)-noise(p*1.6+vec2(3.1,-t*.3)),noise(p*1.9+vec2(7.,t*.33))-noise(p*1.7-t*.27))*.5+vec2(noise(p*5.+t*.8)-.5,noise(p*5.+vec2(9.,-t*.8))-.5)*.25;
  vec3 n=normalize(vec3(g.x*.07,1.,g.y*.07)); float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y); vec3 c=skyCol(R);
  if(uHasMir>.5){ vec4 q=uMirM*vec4(wp,1.); vec2 u=q.xy/q.w*.5+.5+n.xz*.22*min(1.,6./d+.25); c=texture(uMirror,clamp(u,.002,.998)).rgb; }
  float sh=shadowOf(wp,vec3(0,1,0),1.); vec3 deep=vec3(.035,.055,.04)*(uSunCol*max(uSun.y,0.)*sh+uZen*.8+uNight*lampAt(wp,vec3(0,1,0)));
  c=mix(deep,c,clamp(fr*1.15+.04,0.,1.))+uSunCol*sh*pow(max(dot(normalize(reflect(-V,n)),uSun),0.),400.)*2.; o=vec4(fogged(c,wp),1.);
  #ifdef TONE_MAPPING
  o.rgb=look(toneMapping(o.rgb));
  #endif
  o=linearToOutputTexel(o);
}`;
export const skyV = `out vec3 vd; void main(){ vd=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
export const skyF = common + /* glsl */`
in vec3 vd; out vec4 o; float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
void main(){ vec3 d=normalize(vd); vec3 c=skyCol(d);
  if(d.y>.01){ vec2 p=d.xz/(d.y+.12)*1.1+uTime*.002; float f=fbm(p*vec2(1.,1.7)), e=fbm(p*vec2(1.,1.7)+uSun.xz*.12); float m=smoothstep(.5-.5*uCloud,.78-.4*uCloud,f)*smoothstep(.01,.16,d.y);
    vec3 cl=uHor*.75+uSunCol*(.17+.35*clamp((f-e)*4.+.35,0.,1.))*max(smoothstep(-.1,.15,uSun.y),0.); c=mix(c,mix(cl,uHor*(.62+.42*f),uCloud),m*mix(.8,.95,uCloud)); }
  float s=dot(d,uSun); c+=uSunCol*8.*(1.-uCloud)*smoothstep(.99993,.99997,s);
  if(uNight>.01&&d.y>0.&&uCloud<.75){ vec2 q=d.xz/(1.+d.y)*260.; float h=hash(floor(q)); c+=uNight*.5*step(.9965,h)*smoothstep(.45,.0,length(fract(q)-.5))*d.y; }
  o=vec4(c,1.);
  #ifdef TONE_MAPPING
  o.rgb=look(toneMapping(o.rgb));
  #endif
  o=linearToOutputTexel(o);
}`;
// Grass: one small tuft per grid place round the walker, moved in the shader, only where the ground is lawn.
export const grassV = /* glsl */`
precision highp float; precision highp sampler2D;
in vec2 cell; uniform sampler2D uGround, uGround2; uniform vec3 uCam; uniform float uTime, uStep, uReach; out vec3 wp; out float hh; out float tone; out float ry;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 c=floor(uCam.xz/uStep)+cell; float r=h1(c),r2=h1(c+71.3),r3=h1(c-37.7); vec2 p=(c+vec2(r,r2))*uStep; ivec2 g=ivec2((p-vec2(-240.,-130.))*4.);
  vec4 t; float lawn; if(p.x>-309.&&p.x<-131.&&p.y>-264.&&p.y<39.){ t=texelFetch(uGround2,ivec2((p+vec2(310.,265.))*4.),0)*255.; lawn=step(3.5,t.b); } else { t=texelFetch(uGround,g,0)*255.; lawn=step(1.5,t.b); } float y=(floor(t.r+.5)*256.+floor(t.g+.5))/1000.-10.;
  float d=length(p-uCam.xz); float k=lawn*(1.-smoothstep(uReach*.55,uReach,d)); float a=r3*6.283; vec2 dir=vec2(cos(a),sin(a));
  float H=(.03+.045*r2)*k; vec3 v=vec3(p.x,y-.012,p.y); v.xz+=dir*position.x*(.7+.6*r); v.y+=position.y*H; float bend=position.y*position.y; v.xz+=bend*H*(vec2(r-.5,r3-.5)*1.3+.25*vec2(sin(uTime*1.6+p.x*.8),cos(uTime*1.2+p.y*.9)));
  if(k<.02) v=vec3(0,-99,0); wp=v; hh=position.y; tone=r3; gl_Position=projectionMatrix*viewMatrix*vec4(v,1.); }`;
export const grassF = common + /* glsl */`
in vec3 wp; in float hh, tone; out vec4 o; void main(){ if(tone<uSnow*.85) discard; vec3 alb=mix(vec3(.055,.085,.018),vec3(.12,.165,.04),hh)*(.75+.5*tone); alb=mix(alb,vec3(.2,.18,.07),step(.93,tone)*.6); alb=mix(alb,vec3(.13,.115,.045),uSeason.y*.45+uSeason.x*.25); alb=mix(alb,vec3(.8,.84,.9),uSnow*.6*hh);
  float sh=shadowOf(wp,vec3(0,1,0),.7); vec3 c=lit(alb,wp,vec3(0,1,0),sh,.3); o=vec4(fogged(c,wp),1.);
  #ifdef TONE_MAPPING
  o.rgb=look(toneMapping(o.rgb));
  #endif
  o=linearToOutputTexel(o);
}`;
