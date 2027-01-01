// The turns of a route that are worth telling. A small bend, or a step to the side that ends in the same direction, is not one.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), W = 12;
// one point for every metre, counted from the goal, so that the points stay put while you walk
export function metres(L) { const P = [], R = [...L].reverse(); let rest = 0; for (let i = 1; i < R.length; i++) { const a = R[i-1], b = R[i], d = Math.hypot(b[0]-a[0], b[1]-a[1]); for (; rest < d; rest++) P.push([a[0]+(b[0]-a[0])*rest/d, a[1]+(b[1]-a[1])*rest/d]); rest -= d; } return P; }
// [{ left: metres from the turn to the goal, right, size }], first turn first
export function turns(L) {
  const P = metres(L).reverse(), n = P.length-1, T = []; if (n < 12) return T;
  const h = (a, b) => Math.atan2(P[b][0]-P[a][0], P[a][1]-P[b][1]), bend = i => wrap(h(i, Math.min(n, i+W))-h(Math.max(0, i-W), i));
  for (let i = 4; i <= n-4; i++) { const b = bend(i); if (Math.abs(b) < .7) continue; let at = i, top = b, j = i+1; for (; j <= n-4; j++) { const c = bend(j); if (c*b < 0 || Math.abs(c) < .7) break; if (Math.abs(c) > Math.abs(top)) { top = c; at = j; } } T.push({ at, size: top }); i = j-1; }
  // a step to the side: a few metres on, the way goes on as it did before, less than nine metres over
  const over = (a, b, u) => Math.abs((P[b][0]-P[a][0])*Math.cos(u)+(P[b][1]-P[a][1])*Math.sin(u));
  const step = i => { const u = h(Math.max(0, i-W), i); for (let s = 4; s <= 14; s++) if (i >= 8 && i+s+12 <= n && Math.abs(wrap(h(i+s, Math.min(n, i+s+15))-u)) < .65 && over(i, i+s, u) < 9) return true; return false; };
  for (let i = T.length-1; i >= 0; i--) if (!(T[i+1]?.at-T[i].at <= 22) && step(T[i].at)) T.splice(i, 1);
  for (let i = 0; i < T.length-1; i++) { const a = T[i], b = T[i+1], gap = b.at-a.at; if (gap > 22) continue;
    if (a.size*b.size > 0) { if (gap <= 14) { a.size += b.size; T.splice(i+1, 1); i--; } continue; }
    // to one side and back again: how far over, and is the way the same afterwards?
    const p = Math.max(0, a.at-W), q = Math.min(n, b.at+W), u = h(p, a.at), net = Math.abs(wrap(h(b.at, q)-u)), far = over(a.at, b.at, u);
    if (net < .6 && far < 12) { T.splice(i, 2); i = Math.max(-1, i-2); } else if (net >= .6) { const keep = Math.abs(a.size) > Math.abs(b.size) ? a : b; if (far < 12) { T.splice(i, 2, { at: keep.at, size: wrap(h(b.at, q)-u) }); i = Math.max(-1, i-2); } } }
  return T.map(t => ({ left: n-t.at, right: t.size > 0, size: t.size }));
}
// keeps the turns of a route while you follow it, so that what is said stands until the turn is passed. A new plan is made only when the route ends elsewhere, when you are more than six metres
// from the old one, or when the new route has gone another way for eight metres of walking. A step beside the line is not a new route
export function makeTurns() {
  let plan = null, last = null, memo = [], off = null; const gone = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  // the point of the plan nearest to p, looked for from a to b metres from the goal: [metres from the goal, distance]
  const close = (p, a, b) => { let best = [0, 1e9]; for (let i = Math.max(0, Math.floor(a)); i <= Math.min(plan.P.length-1, b); i++) { const d = gone(plan.P[i], p); if (d < best[1]) best = [i, d]; } return best; };
  return L => { if (L === last) return memo; last = L; memo = []; const P = metres(L), n = P.length-1; if (n < 1) return memo; let at = n;
    const keep = () => { if (!plan || gone(P[0], plan.P[0]) > 3) return false; const [i, d] = close(L[0], plan.at-45, plan.at+45); if (d > 6) return false; at = i;
      const like = Math.abs(n-i) < 12 && [12, 30, 60, 100].every(k => n < k || close(P[n-k], i-k-14, i-k+14)[1] < 4); if (like) { off = null; return true; } off ||= L[0]; return gone(off, L[0]) < 8; };
    if (!keep()) { plan = { P, T: turns(L), low: n }; at = n; off = null; } plan.at = at;
    // a turn that is passed does not come back at the corner
    if (at > plan.low && at-plan.low < 5) at = plan.low; else plan.low = at;
    const R = plan.T.filter(t => at-t.left > .5).map(t => ({ d: at-t.left, right: t.right, size: t.size })); R.past = Math.min(99, ...plan.T.filter(t => at-t.left <= .5).map(t => t.left-at)); return memo = R; };
}
