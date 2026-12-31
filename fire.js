// Fireworks. Every star is worked out in the shader from where and when it burst, so the browser only does work when a rocket is sent up.
const V = `precision highp float; in vec3 o, v, c; in vec4 k; uniform float uTime, uPx; out vec3 col; out float a;
void main(){ float t=uTime-k.x-k.y, L=k.z; float d=k.w<0.?.9:1.35; float g=k.w<0.?0.:k.w;
  if(t<0.||t>L||L<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; a=0.; col=vec3(0); return; }
  vec3 p=o+v*(1.-exp(-d*t))/d; p.y-=g*t*t*.5; float u=t/L; vec4 e=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*e;
  float tail=exp(-k.y*(k.w<0.?5.:k.w>5.5?1.6:5.)), tw=k.w>4.5&&k.w<5.5?step(.45,fract(sin(dot(v.xy,vec2(12.9,78.2))+floor(uTime*14.))*437.5))*1.6:1.;
  a=tail*(k.w<0.?.4-.3*u:1.-u*u)*tw*smoothstep(1.,.75,u); col=mix(c,vec3(1.,.96,.85),exp(-t*11.)); gl_PointSize=clamp(uPx*(k.w<0.?1.2:3.4)*(.45+.55*tail)/max(-e.z,1.),1.6,60.); }`;
const F = `precision highp float; in vec3 col; in float a; out vec4 f; void main(){ float r=length(gl_PointCoord-.5)*2.; float s=smoothstep(1.,0.,r); f=vec4((col*s*s*1.1+mix(col,vec3(1.),.5)*pow(s,5.)*.7)*a,1.); }`;
const HUES = [[1, .1, .06], [.08, 1, .22], [.2, .38, 1], [1, .7, .16], [.85, .25, 1], [1, .3, .62], [.2, .95, 1], [1, .95, .8]];
export function makeFire(THREE, scene, U, small) {
  const SLOTS = small ? 26 : 44, STARS = small ? 64 : 110, TAIL = small ? 4 : 6, UPN = 26, N = UPN+STARS*TAIL, tot = SLOTS*N;
  const A = Object.fromEntries([['o', 3], ['v', 3], ['c', 3], ['k', 4]].map(([n, s]) => [n, new THREE.BufferAttribute(new Float32Array(tot*s), s)])), g = new THREE.BufferGeometry();
  for (const n in A) { A[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, A[n]); } g.setDrawRange(0, tot); const px = { value: 600 };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: F, uniforms: { uTime: U.uTime, uPx: px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; scene.add(m);
  let rate = 1, slot = 0, next = 0, until = 0, far = false, idle = 0; const live = [], R = Math.random, rnd = (a, b) => a+R()*(b-a);
  // one rocket: 26 points for the way up, the rest for the burst
  function send(x, y, z, H) {
    const at = slot*N, now = U.uTime.value, T = 1.75, kind = R(), c1 = HUES[R()*8|0], c2 = R() < .45 ? HUES[R()*8|0] : c1, sp = rnd(36, 58)*(H/110), dx = rnd(-7, 7), dz = rnd(-7, 7), top = [x+dx*.88, y+H, z+dz*.88], O = A.o.array, W = A.v.array, C = A.c.array, K = A.k.array; slot = (slot+1)%SLOTS;
    const put = (i, o, v, c, k) => { i += at; O.set(o, i*3); W.set(v, i*3); C.set(c, i*3); K.set(k, i*4); };
    for (let i = 0; i < UPN; i++) put(i, [x, y, z], [dx, H/.881, dz], [1, .72, .35], [now, i*.022, T, -1]);
    // 0: round. 1: ring. 2: golden willow. 3: glitter
    const type = kind < .45 ? 0 : kind < .6 ? 1 : kind < .82 ? 2 : 3, tilt = new THREE.Euler(rnd(-1, 1), rnd(0, 6), rnd(-1, 1)), q = new THREE.Vector3(), life = type === 2 ? 3.6 : type === 3 ? 2.9 : 2.2;
    for (let i = 0; i < STARS; i++) { const f = (i+.5)/STARS, a = i*2.39996; if (type === 1) q.set(Math.cos(f*6.2832), 0, Math.sin(f*6.2832)).applyEuler(tilt); else { const h = 1-2*f, r = Math.sqrt(1-h*h); q.set(r*Math.cos(a), h, r*Math.sin(a)); } const s = sp*(type === 2 ? rnd(.45, .8) : rnd(.92, 1.06)), v = [q.x*s, q.y*s+(type === 2 ? 5 : 2), q.z*s], c = type === 2 ? [1, .62, .2] : i%2 ? c2 : c1, L = life*rnd(.82, 1.05);
      for (let j = 0; j < TAIL; j++) put(UPN+i*TAIL+j, top, v, c, [now+T, j*(type === 2 ? .13 : .055), L, type === 2 ? 6.5 : type === 3 ? 5 : 4]); }
    for (const n in A) { const s = A[n].itemSize; A[n].addUpdateRange(at*s, N*s); A[n].needsUpdate = true; }
    live.push({ t: now+T, p: top, c: type === 2 ? [1, .62, .25] : c1, H, said: false });
  }
  // sound, made here: a deep thump and some crackle, late by the way it has to travel
  let ac = null, noise = null; function sound(v) { if (!v) { ac?.close(); ac = null; return; } ac = new (window.AudioContext || window.webkitAudioContext)(); noise = ac.createBuffer(1, ac.sampleRate*2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R()*2-1; }
  function bang(d) { if (!ac || ac.state !== 'running') return; const t = ac.currentTime+Math.min(d/343, 2.5), vol = Math.min(.5, 45/d); const part = (type, f, dur, g0, late) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t+late); b.frequency.exponentialRampToValueAtTime(f*.3, t+late+dur); g.gain.setValueAtTime(.0001, t); g.gain.setValueAtTime(g0*vol, t+late); g.gain.exponentialRampToValueAtTime(.0001, t+late+dur); s.connect(b).connect(g).connect(ac.destination); s.start(t+late, R()*.5, dur); }; part('lowpass', 210, 1.1, 1.5, 0); part('bandpass', 900, .16, .5, 0); if (R() < .5) for (let i = 0; i < 9; i++) part('highpass', 3200, .03, .28, .5+R()*.9); }
  return { mesh: m, get on() { return until > performance.now(); }, get count() { return live.length; }, sound, get loud() { return !!ac; },
    start(ms, grand) { until = performance.now()+ms; next = 0; rate = grand ? .5 : 1; }, stop() { until = 0; }, distant(v) { far = v; }, send,
    tick(cam, yaw, ground, H, fov) {
      const n = performance.now(), now = U.uTime.value; px.value = H/(2*Math.tan(fov*Math.PI/360)); const big = until > n;
      if ((big || far) && n > next) { const near = big, a = yaw+(big ? rnd(-.75, .75) : rnd(-2.6, 2.6)), d = near ? rnd(120, 230) : rnd(420, 900), x = cam.position.x-Math.sin(a)*d, z = cam.position.z-Math.cos(a)*d; send(x, near ? ground(x, z) : 0, z, near ? rnd(85, 135) : rnd(90, 150)); next = n+(near ? (R() < .18 ? 90 : rnd(260, 850)*rate) : rnd(2500, 9000)); }
      let e = 0; const F = U.uFire.value.set(0, 0, 0), P = U.uFireP.value; for (let i = live.length-1; i >= 0; i--) { const b = live[i], t = now-b.t; if (t > 5 || t < -9) { live.splice(i, 1); continue; } if (t < 0) continue; const d = Math.hypot(b.p[0]-cam.position.x, b.p[1]-cam.position.y, b.p[2]-cam.position.z); if (!b.said) { b.said = true; bang(d); } const w = Math.min(1, t*9)*Math.exp(-t*1.7)*Math.min(1, 200/d)*.34; F.x += b.c[0]*w; F.y += b.c[1]*w; F.z += b.c[2]*w; if (w > e) { e = w; P.set(...b.p); } }
      const s = Math.max(F.x, F.y, F.z); if (s > .5) F.multiplyScalar(.5/s); m.visible = live.length > 0; } };
}
