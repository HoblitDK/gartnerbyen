// The way by car: along the mapped roads, in the right-hand lane, and never against a one-way road.
let V, E, OUT, IN;
// roads: [lane offset, speed, one-way, x, z, x, z ...]
export function makeRoads(roads, inside) {
  V = []; E = []; const id = new Map(), node = (x, z) => { const k = x.toFixed(1)+','+z.toFixed(1); if (!id.has(k)) { id.set(k, V.length); V.push([x, z]); } return id.get(k); };
  for (const [off, speed, one, ...P] of roads) for (let i = 2; i < P.length; i += 2) { const a = node(P[i-2], P[i-1]), b = node(P[i], P[i+1]), d = Math.hypot(P[i]-P[i-2], P[i+1]-P[i-1]); if (a === b || !inside((P[i]+P[i-2])/2, (P[i+1]+P[i-1])/2)) continue; E.push({ a, b, d, off, speed }); if (!one) E.push({ a: b, b: a, d, off, speed }); }
  OUT = V.map(() => []); IN = V.map(() => []); E.forEach((e, i) => { OUT[e.a].push(i); IN[e.b].push(i); });
}
const foot = (e, x, z) => { const [ax, az] = V[e.a], [bx, bz] = V[e.b], t = Math.max(0, Math.min(1, ((x-ax)*(bx-ax)+(z-az)*(bz-az))/(e.d*e.d))), X = ax+(bx-ax)*t, Z = az+(bz-az)*t; return { t, X, Z, r: Math.hypot(x-X, z-Z) }; };
// for every corner of the road net: seconds left to the nearest goal, and which road to take
export function driveField(goals) {
  const T = V.map(() => 1e9), next = V.map(() => -1), last = new Map(), Q = [];
  goals.forEach((g, n) => { let best = 1e9; const c = E.map((e, i) => { const f = foot(e, g[0], g[1]); best = Math.min(best, f.r); return [i, f]; }); for (const [i, f] of c) if (f.r < best+.05) { const l = last.get(i) || []; l.push({ n, t: f.t, p: [f.X, f.Z] }); last.set(i, l); const s = f.t*E[i].d/E[i].speed; if (s < T[E[i].a]) { T[E[i].a] = s; next[E[i].a] = i; Q.push(E[i].a); } } });
  while (Q.length) { let b = 0; for (let i = 1; i < Q.length; i++) if (T[Q[i]] < T[Q[b]]) b = i; const v = Q.splice(b, 1)[0]; for (const i of IN[v]) { const e = E[i], s = T[v]+e.d/e.speed; if (s < T[e.a]-1e-6) { T[e.a] = s; next[e.a] = i; Q.push(e.a); } } }
  return { T, next, last, car: true };
}
// from the road closest to where one stands. Gives a smooth line in the right-hand lane, a point for every metre, with the speed there
export function driveRoute(F, x, z) {
  let best = null; const c = []; E.forEach((e, i) => { const f = foot(e, x, z); if (f.r < 160) c.push([i, f]); }); c.sort((a, b) => a[1].r-b[1].r); if (!c.length) return null; const r0 = c[0][1].r;
  for (const [i, f] of c) { if (f.r > r0+(best ? .3 : 60)) break; const e = E[i], l = F.last.get(i)?.find(l => l.t >= f.t), s = l ? (l.t-f.t)*e.d/e.speed : F.T[e.b]+(1-f.t)*e.d/e.speed; if (s < 1e8 && (!best || s < best.s)) best = { i, f, s, l }; }
  if (!best) return null; const R = [[best.f.X, best.f.Z, E[best.i].off, E[best.i].speed]], push = (p, e) => R.push([p[0], p[1], e.off, e.speed]); let goal, e = E[best.i], end = best.l;
  for (let n = 0; n < 2000; n++) { if (end) { push(end.p, e); goal = end.n; break; } push(V[e.b], e); const i = F.next[e.b]; if (i < 0) return null; const at = e.b; e = E[i]; const l = F.last.get(i); if (l) { const m = l.reduce((a, b) => b.t < a.t ? b : a); if (Math.abs(m.t*e.d/e.speed-F.T[at]) < 1e-4) end = m; } }
  // a point for every metre
  const P = [R[0]]; let left = 1; for (let i = 1; i < R.length; i++) { const A = R[i-1], B = R[i], d = Math.hypot(B[0]-A[0], B[1]-A[1]); let s = left; for (; s <= d; s++) P.push([A[0]+(B[0]-A[0])*s/d, A[1]+(B[1]-A[1])*s/d, B[2], B[3]]); left = s-d; } P.push(R.at(-1));
  // out to the right, then rounded, so that the car turns like a car
  const N = P.length, side = P.map((p, i) => { const a = P[Math.max(0, i-2)], b = P[Math.min(N-1, i+2)], d = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1; return [p[0]-(b[1]-a[1])/d*p[2], p[1]+(b[0]-a[0])/d*p[2]]; });
  let L = side; for (let k = 0; k < 2; k++) L = L.map((p, i) => { const w = Math.min(3, i, N-1-i); let X = 0, Z = 0; for (let j = -w; j <= w; j++) { X += L[i+j][0]; Z += L[i+j][1]; } return [X/(2*w+1), Z/(2*w+1)]; });
  const line = [[x, z]], S = [0]; let len = 0; const v = [];
  L.forEach((p, i) => { if (i) len += Math.hypot(p[0]-L[i-1][0], p[1]-L[i-1][1]); S[i] = len; const a = L[Math.max(0, i-3)], b = L[Math.min(N-1, i+3)], t = Math.atan2(p[0]-a[0], p[1]-a[1])-Math.atan2(b[0]-p[0], b[1]-p[1]), bend = Math.abs(Math.atan2(Math.sin(t), Math.cos(t)))/3; v[i] = Math.min(P[i][3], Math.sqrt(2/Math.max(bend, .01))); });
  v[N-1] = .6; for (let i = N-2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i+1]**2+2*2.2*(S[i+1]-S[i])));
  return { goal, path: L, S, v, len };
}
