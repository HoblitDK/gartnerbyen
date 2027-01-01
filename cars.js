// The cars. The body is one smooth skin for each kind, made here; glass, lights, doors, grille and wheels are drawn by the graphics card from the place on the car, so they stay sharp close by and cost nothing far away.
// Front is +x. L half length, H height, W half width, wb wheels front and back, R wheel, hood height at the nose, cowl [x, y], roof from and to, tail glass foot [x, y], belt height
export const KINDS = {
  Car_hatchback: { L: 2.02, H: 1.46, W: .895, wb: [1.28, -1.27], R: .325, nose: .74, cowl: [.92, 1.0], roof: [.12, -1.12], tail: [-1.8, 1.02], deck: .98, belt: .95, b: -.36, sill: .30, vb: 0 },
  Car_estate: { L: 2.27, H: 1.46, W: .915, wb: [1.42, -1.38], R: .33, nose: .74, cowl: [1.0, .99], roof: [.18, -1.52], tail: [-2.06, 1.0], deck: .97, belt: .94, b: -.36, sill: .29, vb: 0 },
  Car_suv: { L: 2.24, H: 1.64, W: .935, wb: [1.4, -1.36], R: .365, nose: .9, cowl: [.98, 1.13], roof: [.24, -1.42], tail: [-1.98, 1.14], deck: 1.1, belt: 1.08, b: -.34, sill: .42, vb: 0 },
  Car_van: { L: 2.38, H: 1.86, W: .955, wb: [1.5, -1.42], R: .335, nose: .9, cowl: [1.42, 1.18], roof: [.62, -2.16], tail: [-2.33, 1.3], deck: 1.2, belt: 1.08, b: -.02, sill: .34, vb: 1 },
};
const N = Object.keys(KINDS), lerp = (a, b, t) => a+(b-a)*t, cl = t => Math.max(0, Math.min(1, t));
// a smooth curve through points that never swings past them
function curve(P) { const n = P.length, d = [], m = []; for (let i = 0; i < n-1; i++) d.push((P[i+1][1]-P[i][1])/(P[i+1][0]-P[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n-1 ? d[n-2] : d[i-1]*d[i] <= 0 ? 0 : 2/(1/d[i-1]+1/d[i]));
  return x => { let i = 0; while (i < n-2 && x > P[i+1][0]) i++; const h = P[i+1][0]-P[i][0], t = cl((x-P[i][0])/h), a = t*t*t, b = t*t; return (2*a-3*b+1)*P[i][1]+(a-2*b+t)*h*m[i]+(-2*a+3*b)*P[i+1][1]+(a-b)*h*m[i+1]; }; }
export function carGeo(THREE, kind, far) {
  const k = KINDS[kind], ti = N.indexOf(kind), V = [], I = [], add = (p, part) => { V.push([p[0], p[1], p[2], part]); return V.length-1; };
  const top = curve([[-k.L, k.deck-.04], [k.tail[0], k.tail[1]], [k.roof[1], k.H-.05], [lerp(k.roof[1], k.roof[0], .55), k.H], [k.roof[0], k.H-.05], [k.cowl[0], k.cowl[1]], [lerp(k.cowl[0], k.L, .55), lerp(k.cowl[1], k.nose, .38)], [k.L, k.nose]]);
  // stations, close together where the shape turns
  const X = [], n = far ? 20 : 52, near = (x, c, w) => Math.exp(-(((x-c)/w)**2)); { const w = x => 1+7*near(Math.abs(x), k.L, .13)+1.6*near(x, k.roof[0], .22)+1.6*near(x, k.cowl[0], .16)+1.6*near(x, k.roof[1], .2)+1.6*near(x, k.tail[0], .15), s = [0]; const M = 800; for (let i = 1; i <= M; i++) s.push(s[i-1]+w(-k.L+2*k.L*(i-.5)/M)); for (let j = 0; j <= n; j++) { const g = s[M]*j/n; let i = 0; while (i < M && s[i+1] < g) i++; X.push(-k.L+2*k.L*Math.min(1, (i+(g-s[i])/(s[i+1]-s[i] || 1))/M)); } }
  const ring = []; for (const x of X) {
    const e = k.L-Math.abs(x), front = x > 0, rr = k.vb && !front ? .1 : .2, d = cl(e/rr), c = Math.pow(1-Math.pow(1-d, 2.6), 1/2.6), ph = front ? .75 : .62, plan = 1-(front ? .2 : .1)*Math.pow(cl((Math.abs(x)-(k.L-.75))/.75), 2.4), W = k.W*plan*lerp(front ? .84 : .9, 1, c);
    const t0 = top(x), y0 = lerp(.2, .26, Math.pow(cl((Math.abs(x)-1.6)/.6), 2)), mid = lerp(y0, t0, .5), hf = lerp(front ? .52 : .7, 1, c), t = lerp(mid, t0, hf), b = lerp(mid, y0, hf), B = Math.min(k.belt, t-.045), cab = cl((t-B-.05)/(k.H-k.belt-.05)), wr = lerp(W*.9, W*(k.vb ? .89 : .745), Math.pow(cab, .8)), q = lerp(.02, .075, cab), h = B-b;
    const P = [[0, b], [W*.8, b], [W*.93, b+h*.05], [W*.985, b+h*.2], [W, b+h*.48], [W*.995, b+h*.72], [W*.975, B-h*.09], [W*(k.vb ? .985 : .95), B], [lerp(W*.95, wr, .5)+(k.vb ? .03 : .014)*cab, lerp(B, t-q, .5)], [wr, t-q], [wr-q*.42, t-q*.42], [wr-q*1.3, t-q*.06], [wr*.5, t+.014], [0, t+.022]];
    const r = []; P.forEach(p => r.push(add([x, p[1], p[0]], 0))); for (let i = P.length-2; i > 0; i--) r.push(add([x, P[i][1], -P[i][0]], 0)); ring.push(r); }
  const m = ring[0].length; for (let i = 0; i < ring.length-1; i++) for (let j = 0; j < m; j++) { const a = ring[i][j], b = ring[i][(j+1)%m], c = ring[i+1][j], d = ring[i+1][(j+1)%m]; I.push(a, b, c, b, d, c); }
  for (const [r, f] of [[ring[0], 1], [ring[ring.length-1], 0]]) { const h = m/2; for (let i = 0; i < h; i++) { const a = r[i], b = r[i+1], c = r[(m-i)%m], d = r[(m-i-1)%m]; if (f) I.push(a, c, b, b, c, d); else I.push(a, b, c, b, d, c); } }
  I.reverse(); const body = I.length; // the skin faces outwards
  // a tube along a way across the car: [z, r] steps round (x, y)
  const tube = (x, y, steps, seg, part, a0 = 0, a1 = 2*Math.PI) => { const R = steps.map(([z, r]) => Array.from({ length: seg+1 }, (_, i) => { const a = a0+(a1-a0)*i/seg; return add([x+Math.cos(a)*r, y+Math.sin(a)*r, z], part); })); for (let i = 0; i < R.length-1; i++) for (let j = 0; j < seg; j++) I.push(R[i][j], R[i+1][j], R[i][j+1], R[i][j+1], R[i+1][j], R[i+1][j+1]); };
  for (const wx of k.wb) for (const s of [1, -1]) { const w = k.W-.035, r = k.R, q = far ? 12 : 26; tube(wx, r, [[s*(w-.2), r*.9], [s*(w-.17), r], [s*(w-.03), r], [s*w, r*.93]], q, 1); tube(wx, r, [[s*w, r*.93], [s*(w-.012), r*.7], [s*(w-.03), .001]], q, 1); tube(wx, r, [[s*(k.W-.03), r+.055], [s*.5, r+.055]], far ? 6 : 14, 2, -.15, Math.PI+.15); tube(wx, r, [[s*.5, r+.055], [s*.5, .001]], far ? 6 : 14, 2, -.15, Math.PI+.15); }
  // mirrors
  const mx = k.vb ? 1.0 : k.cowl[0]-.32, my = k.belt+.07; for (const s of [1, -1]) { const g = far ? [6, 4] : [12, 7], o = []; for (let i = 0; i <= g[1]; i++) { const a = Math.PI*i/g[1], r = []; for (let j = 0; j < g[0]; j++) { const b = 2*Math.PI*j/g[0], pw = v => Math.sign(v)*Math.pow(Math.abs(v), .7); r.push(add([mx+.075*pw(Math.sin(a)*Math.cos(b)), my+(k.vb ? .13 : .075)*pw(Math.sin(a)*Math.sin(b)), s*(k.W+.075+.115*pw(Math.cos(a)))], 3)); } o.push(r); } for (let i = 0; i < g[1]; i++) for (let j = 0; j < g[0]; j++) { const j2 = (j+1)%g[0]; I.push(o[i][j], o[i][j2], o[i+1][j], o[i][j2], o[i+1][j2], o[i+1][j]); } }
  // rails on the roof
  if (!far && (ti === 1 || ti === 2)) for (const s of [1, -1]) { const z = s*(k.W*.745-.09), a = k.roof[0]-.12, b = k.roof[1]+.12, R = []; for (let i = 0; i <= 10; i++) { const x = lerp(a, b, i/10), y = top(x)+.052*Math.sin(Math.PI*i/10)**.3, r = []; for (let j = 0; j < 6; j++) r.push(add([x, y+.012*Math.sin(j*1.047), z+.016*Math.cos(j*1.047)], 4)); R.push(r); } for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { const j2 = (j+1)%6; I.push(R[i][j], R[i][j2], R[i+1][j], R[i][j2], R[i+1][j2], R[i+1][j]); } }
  for (let i = body; i < I.length; i += 3) if (V[I[i]][2] > 0 === (V[I[i]][3] !== 4)) [I[i], I[i+1]] = [I[i+1], I[i]]; // the left side is a mirror picture
  const G = new THREE.BufferGeometry(), p = new Float32Array(V.length*3), t = new Float32Array(V.length*2); V.forEach((v, i) => { p.set(v.slice(0, 3), i*3); t.set([v[3], ti], i*2); }); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('t0', new THREE.BufferAttribute(t, 2)); G.setIndex(V.length < 65536 ? new THREE.Uint16BufferAttribute(I, 1) : I); G.computeVertexNormals(); G.computeBoundingBox(); G.computeBoundingSphere(); return G;
}
// the dark place under the car
export function shadeGeo(THREE, kind) { const k = KINDS[kind], G = new THREE.PlaneGeometry(2*k.L+1, 2*k.W+1).rotateX(-Math.PI/2); G.translate(0, .025, 0); const n = G.attributes.position.count, t = new Float32Array(n*2); for (let i = 0; i < n; i++) t.set([k.L, k.W], i*2); G.setAttribute('t0', new THREE.BufferAttribute(t, 2)); G.computeBoundingBox(); G.computeBoundingSphere(); return G; }
export const shadeV = /* glsl */`in vec2 t0; out vec2 q; flat out vec2 h; void main(){ mat4 M=modelMatrix;
  #ifdef USE_INSTANCING
  M=M*instanceMatrix;
  #endif
  q=position.xz; h=t0; gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.); }`;
export const shadeF = /* glsl */`precision highp float; in vec2 q; flat in vec2 h; out vec4 o; void main(){ vec2 d=abs(q)-h+vec2(.3); float r=length(max(d,0.))+min(max(d.x,d.y),0.); o=vec4(0.,0.,0.,.8*pow(1.-smoothstep(-.3,.62,r),1.5)); }`;
const f = v => (+v).toFixed(3), arr = (n, g) => `const vec4 ${n}[4]=vec4[4](${N.map(k => 'vec4('+g(KINDS[k]).map(f).join(',')+')').join(',')});`;
export const carHead = arr('K1', k => [k.L, k.H, k.W, k.R])+arr('K2', k => [k.wb[0], k.wb[1], k.nose, k.sill])+arr('K3', k => [k.cowl[0], k.cowl[1], k.roof[0], k.roof[1]])+arr('K4', k => [k.tail[0], k.tail[1], k.belt, k.b])+/* glsl */`
in vec3 lp, ln; flat in vec4 cc; flat in vec2 pt;
float boxd(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float under(vec2 p, vec2 a, vec2 b){ vec2 d=normalize(b-a); return dot(p-a,vec2(-d.y,d.x)); } // above the line a to b (going +x) is positive
float px; float fill(float d){ return clamp(.5-d/px,0.,1.); } float line(float d, float w){ return clamp((w-abs(d))/px+.5,0.,1.)*min(1.,2.*w/px); }
`;
// sets colour (alb), roughness (ro), metal (me), coat (lacquer or glass) and tips the normal
export const carBody = /* glsl */`
  float coat=0., glow=0.; { int k=int(pt.y+.5), part=int(pt.x+.5); float L=K1[k].x, H=K1[k].y, W=K1[k].z, Rw=K1[k].w, belt=K4[k].z; vec3 p=lp; float az=abs(p.z); px=max(length(fwidth(p)),1e-4); bool van=k==3;
  vec2 wc=vec2(p.x>0.?K2[k].x:K2[k].y,Rw); float wd=length(p.xy-wc); vec3 black=vec3(.012); alb=black; ro=.6; me=0.;
  if(part==1){ float r=wd/Rw, a=atan(p.y-wc.y,p.x-wc.x)+cc.w*6.; alb=vec3(.016); ro=.85;
    if(abs(ln.z)>.5&&r<.74){ float s=abs(fract(a/6.2832*5.)-.5), hub=fill((r-.2)*Rw), sp=cc.w<.5?fill((abs(s-.0)-.17-.05*r)*r*Rw*1.25):fill((abs(s-.13)-.06)*r*Rw*1.25); float rim=fill((abs(r-.69)-.045)*Rw), m=max(max(sp,hub),rim); m=mix(.62,m,min(1.,.03/px)); alb=mix(vec3(.01),mix(vec3(.5,.51,.53),vec3(.09),step(.72,cc.w)),m); me=.75*m; ro=.38; n=normalize(n+m*.35*vec3(0.,sin(a*5.),0.)); alb*=1.-.7*fill((r-.055)*Rw); }
    alb*=mix(.45,1.,smoothstep(.0,.5,p.y)); }
  else if(part==2){ alb=vec3(.006); ro=1.; }
  else if(part==4){ alb=vec3(.35); me=.8; ro=.35; }
  else { vec3 paint=cc.rgb; alb=paint; ro=.42; me=.3; coat=1.; float glass=0., trim=0.;
    if(part==3){ if(ln.x<-.6){ alb=vec3(.02); me=0.; } else if(p.y<belt+.03) { alb=black; coat=.2; } }
    else {
      if(wd<Rw+.05&&az>.5) discard;
      float side=smoothstep(.45,.6,abs(ln.z)), fr1=step(0.,p.x);
      // side glass: between belt and roof, slanting with the screens
      vec2 q=p.xy; float yb=belt+.035+(p.x<0.?-.02:.0)*p.x, yt=H-.095, xf=mix(K3[k].x-.13,K3[k].z-.02,clamp((q.y-belt)/(H-belt-.06),0.,1.)), xr=van?-.02:mix(K4[k].x+.3,K3[k].w-.02,clamp((q.y-belt)/(H-belt-.06),0.,1.));
      float sg=max(max(yb-q.y,q.y-yt),max(q.x-xf,xr-q.x)); if(az>W*.6&&abs(ln.z)>.35){ trim=fill(sg-.018); glass=fill(sg)*(1.-line(q.x-K4[k].w,.045))*(van?1.:1.-line(q.x-(K3[k].w+.12),.022)); if(van) glass*=1.; }
      // front and back glass
      float wy=clamp((p.y-K3[k].y)/(H-K3[k].y),0.,1.), wz=mix(W*.86,W*.70,wy); if(p.x>K3[k].z-.05&&p.x<K3[k].x+.05&&ln.x>.12){ float d=max(max(az-wz,p.y-(H-.055)),K3[k].y+.035-p.y); trim=max(trim,fill(d-.02)); glass=max(glass,fill(d)); }
      if(p.x<K3[k].w+.12&&ln.x<-.18){ float ry=clamp((p.y-K4[k].y)/(H-K4[k].y),0.,1.), d=max(max(az-mix(W*.8,W*.66,ry),p.y-(H-.12)),K4[k].y+.05-p.y); d=max(d,-.02+boxd(vec2(az,p.y)-vec2(0.,(H+K4[k].y)*.5-.035),vec2(W*.76,(H-K4[k].y)*.5-.085),.07)); trim=max(trim,fill(d-.02)); glass=max(glass,fill(d)*(van?1.-line(az,.03):1.)); }
      // doors, handles, a crease along the side
      if(side>.0&&p.y<belt+.06){ float g=0., d1=K3[k].x-.2, d2=K4[k].w, d3=van?-1.35:K4[k].x+.72; g=max(line(q.x-d1-.12*(q.y-.6),.005),line(q.x-d2,.005)); g*=step(K2[k].w,p.y); float d3x=d3+(van?0.:max(0.,sqrt(max(0.,pow(Rw+.1,2.)-pow(p.y-Rw,2.)))-(d3-K2[k].y))); g=max(g,line(q.x-d3x,.005)*step(K2[k].w,p.y)); g=max(g,line(p.y-K2[k].w-.01,.005)*step(d3x,q.x)*step(q.x,d1));
        alb*=1.-.85*g*side; coat*=1.-g*side; float cy=belt-.17+.03*p.x; n=normalize(n+vec3(0.,1.,0.)*side*(.26*smoothstep(.07,0.,abs(p.y-cy-.03))-.3*smoothstep(.06,0.,abs(p.y-cy+.035))));
        float hy=belt-.075, h1=boxd(q-vec2(d2+.16,hy),vec2(.085,.013),.012), h2=van?9.:boxd(q-vec2(d3+.17,hy),vec2(.085,.013),.012), h=min(h1,h2); alb*=1.-.6*side*fill(h-.012)*(1.-fill(h)); }
      float cl=K2[k].w-.02+(k==2?.0:.0); trim=max(trim,fill(p.y-cl)*step(.0,1.)); if(k==2) trim=max(trim,fill(wd-Rw-.115)*side); else alb*=1.-.5*fill(wd-Rw-.062)*side;
      // the nose
      if(p.x>L-.55){ float ny=K2[k].z, y=p.y; float hd=boxd(vec2(az-W*.79,y-(ny-.125)-.16*(az-W*.79)),vec2(W*.245,.062-.03*smoothstep(W*.95,W*.5,az)),.03); hd=max(hd,L-.44-p.x);
        float gr=boxd(vec2(az,y-(ny-.135)),vec2(W*.5,.052),.02), lo=boxd(vec2(az,y-.36),vec2(W*(.62+.25*(y-.36)),.085),.05), fog=boxd(vec2(az-W*.79,y-.38),vec2(.07,.05),.02);
        if(ln.x>.25||p.x>L-.3){ float g=max(fill(gr),max(fill(lo),fill(fog))); if(g>0.){ float sl=.5+.5*sin(y*230.); sl=mix(.5,sl,clamp(.012/px-.3,0.,1.)); alb=mix(alb,vec3(.006+.035*sl),g); coat*=1.-.75*g; me*=1.-g; } float ch=line(gr,.008); alb=mix(alb,vec3(.6),ch*.8); me=mix(me,.8,ch); 
          float em=length(vec2(az,y-(ny-.05)))-.042; alb=mix(alb,vec3(.55),fill(em)); me=mix(me,.85,fill(em)); }
        float h=fill(hd); if(h>0.){ vec2 u=vec2(az-W*.79,y-(ny-.125)-.16*(az-W*.79)); float l1=fill(length(u-vec2(-.085,0.))-.036), l2=fill(length(u-vec2(.02,.004))-.036), dl=line(u.y+.042+.0*u.x,.009)*step(u.x,.2); vec3 c=vec3(.05); c=mix(c,vec3(.5,.55,.6),max(l1,l2)*.75); c=mix(c,vec3(.95),dl*.9); alb=mix(alb,c,h); me*=1.-h; coat=1.; trim*=1.-h; glow=LIT*h*max(max(l1,l2),dl); } 
        float pl=boxd(vec2(p.z,y-(k==2?.47:.42)),vec2(.26,.057),.008); if(ln.x>.4){ float P=fill(pl); float ch2=step(.35,hash(floor(vec2(p.z*17.,cc.w*99.))))*fill(boxd(vec2(fract(p.z*17.)-.5,y-(k==2?.47:.42))/vec2(17.,1.),vec2(.017,.034),.004))*step(abs(p.z),.2); vec3 c=mix(vec3(.75),vec3(.03),ch2*min(1.,.012/px)); c=mix(c,vec3(.02,.07,.4),step(.225,p.z)); alb=mix(alb,c,P); coat*=1.-.6*P; me*=1.-P; trim*=1.-P; } 
        if(ln.y>.5&&p.x<L-.2) alb*=1.-.6*line(az-W*.8,.005); }
      // the tail
      if(p.x<-L+.5){ float ty=van?.98:K4[k].y-.1, y=p.y; vec2 u=van?vec2(az-W*.93,y-ty+.1):vec2(az-W*.78,y-ty-.08*(az-W*.78)); float td=max(boxd(u,van?vec2(.085,.2):vec2(W*.27,.066),.03),p.x+L-(van?.16:.3)), T=fill(td); if(T>0.){ float l=van?line(u.x,.02):line(abs(u.y)-.03,.009); vec3 c=mix(vec3(.17,.004,.006),vec3(.75,.02,.02),l); if(!van) c=mix(c,vec3(.5),fill(boxd(u-vec2(-.13,0.),vec2(.05,.016),.01))); alb=mix(alb,c,T); me*=1.-T; coat=1.; trim*=1.-T; glow=-LIT*T*(.3+l); }
        if(ln.x<-.3){ float g=max(line(boxd(vec2(az,y-(van?.95:.78)),vec2(W*.80,van?.56:.3),.08),.005),van?line(az,.004)*step(.4,y):0.); alb*=1.-.8*g*(1.-T); float py=van?.62:K2[k].w+.33, pl=boxd(vec2(p.z,y-py),vec2(.26,.057),.008), P=fill(pl); trim=max(trim*(1.-T),fill(pl-.02)*(1.-P)*.8); float ch2=step(.35,hash(floor(vec2(p.z*17.,cc.w*99.))))*fill(boxd(vec2(fract(p.z*17.)-.5,y-py)/vec2(17.,1.),vec2(.017,.034),.004))*step(abs(p.z),.2); vec3 c=mix(vec3(.75),vec3(.03),ch2*min(1.,.012/px)); c=mix(c,vec3(.02,.07,.4),step(p.z,-.225)); alb=mix(alb,c,P); me*=1.-P; coat*=1.-.6*P;
          float em=length(vec2(az,y-ty-.01))-.04; if(!van){ alb=mix(alb,vec3(.55),fill(em)); me=mix(me,.85,fill(em)); } float rf=fill(boxd(vec2(az-W*.72,y-K2[k].w-.09),vec2(.09,.016),.008)); alb=mix(alb,vec3(.3,.01,.01),rf); } }
      alb=mix(alb,black,trim); me*=1.-trim; ro=mix(ro,.5,trim); coat=mix(coat,.25,trim);
      alb=mix(alb,vec3(.008,.01,.011),glass); coat=max(coat,glass); ro=mix(ro,.3,glass); }
    alb*=mix(.35,1.,smoothstep(.12,.62,p.y)); }
  }
`;
export const carV = /* glsl */`
in vec2 t0; out vec3 wp, wn, wq, lp, ln; out vec2 vuv; out vec4 vc; flat out vec4 vm, cc; flat out vec2 pt; uniform float uTime;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ mat4 M=modelMatrix; vec2 at=vec2(3.,8.);
  #ifdef USE_INSTANCING
  M=M*instanceMatrix; at+=floor(instanceMatrix[3].xz*7.);
  #endif
  wp=(M*vec4(position,1.)).xyz; wq=wp; wn=normalize(mat3(M)*normal); lp=position; ln=normal; pt=t0; vuv=vec2(0.); vc=vec4(0.); vm=vec4(255.,0.,0.,0.); float h=h1(at), s=h1(at.yx+7.7); vec3 c;
  if(t0.y>2.5) h=h<.7?.1:h; // most vans are white
  if(h<.2) c=vec3(.68,.68,.66); else if(h<.36) c=vec3(.011,.012,.014); else if(h<.52) c=vec3(.075,.08,.088); else if(h<.68) c=vec3(.36,.375,.39); else if(h<.78) c=vec3(.17,.18,.19); else if(h<.87) c=vec3(.012,.035,.12); else if(h<.92) c=vec3(.33,.012,.014); else if(h<.96) c=vec3(.09,.2,.32); else c=vec3(.05,.085,.06);
  cc=vec4(c,s); gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`;
