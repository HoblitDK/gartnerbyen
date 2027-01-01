// Finds the way on foot. One map with half-metre squares; the distance to the goal is worked out once for every square,
// so "the nearest container" and "the way from here" are both read straight from it.
const X0 = -310, Z0 = -265, NX = 1320, NZ = 1150, S = .5;
// closed or private yard of Odense Renovation: only used when there is no other way
export const PRIVATE = [[-150, 28], [-222, 128], [-205, 157], [-178, 146], [-135, 159], [-85, 125], [-80, 62], [-100, 45]].map(([x, y]) => [x, -y]);
let cost, H, open;
// kind: what the ground is made of (data/surf.png, made by build/cls.py): 1 pavement or path, 2 carriageway, 3 grass, 4 other paving, 5 shared lane, 6 parking bay.
// A walk keeps to pavements and paths. The carriageway is dear enough that one only crosses it, and grass is used from where you stand to the nearest path, and at the end.
const PRICE = [40, 9, 32, 42, 15, 13, 40];
// ways: the mapped footpaths (data/ways.json, made by build/ways.py from OpenStreetMap), [kind, x, z, x, z ...]: 1 footpath, shared path or crossing, 2 steps, 3 cycle path, 4 quiet lane, 5 service road or lane of a car park.
// A walk follows the middle of these, as in any navigation for walkers. All other ground is dearer: it is for getting to the nearest path, and for the last metres.
const WAY = [0, [6, 7], [8, 9], [7, 8], [7, 8], [8, 9]];
// The mapped line can lie a metre or two beside the path in the model. Then the model's own pavement counts, never the grass next to it.
function onWays(ways, kind) { const paved = k => { for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const g = kind[k+j*NX+i]; if ((g === 1 || g === 5) && i*i+j*j <= 25) return true; } return false; }; const o = new Uint8Array(NX*NZ); for (const w of ways) { const p = WAY[w[0]]; for (let n = 1; n+3 < w.length; n += 2) { const ax = w[n], az = w[n+1], dx = w[n+2]-ax, dz = w[n+3]-az, q = dx*dx+dz*dz || 1, i0 = Math.max(0, Math.floor((Math.min(ax, ax+dx)-2.4-X0)/S)), i1 = Math.min(NX-1, Math.ceil((Math.max(ax, ax+dx)+2.4-X0)/S)), j0 = Math.max(0, Math.floor((Math.min(az, az+dz)-2.4-Z0)/S)), j1 = Math.min(NZ-1, Math.ceil((Math.max(az, az+dz)+2.4-Z0)/S));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0+(i+.5)*S-ax, z = Z0+(j+.5)*S-az, f = Math.max(0, Math.min(1, (x*dx+z*dz)/q)), d = Math.hypot(x-f*dx, z-f*dz), c = d < .5 ? p[0] : d < 1.1 ? p[1] : 0, k = j*NX+i, g = kind[k], v = w[0] < 4 && g === 1 && d < 2.2 ? c || p[1] : w[0] < 4 && c && (g === 3 || !g) && paved(k) ? 0 : c; if (v && (!o[k] || v < o[k])) o[k] = v; } } } return o; }
export function makeGrid(free, ground, slow, inside, kind, ways = []) {
  const on = onWays(ways, kind); cost = new Uint8Array(NX*NZ); H = new Float32Array(NX*NZ); open = free;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0+i*S, z = Z0+j*S; if (!(free(x+.12, z+.12) && free(x+.38, z+.12) && free(x+.12, z+.38) && free(x+.38, z+.38))) continue; const k = j*NX+i, s = slow(x+.25, z+.25), g = kind[k]; H[k] = ground(x+.25, z+.25); cost[k] = on[k] || Math.max(PRICE[g], s === 2 && g !== 1 && g !== 2 && g !== 5 ? 40 : 0); if (g !== 1 && x < -78 && z < -26 && z > -160 && inside(x, z, PRIVATE)) cost[k] = 60; if (g === 3 && !on[k] && x > -240 && x < -118 && z < 262 && z > 190+(x+158)*(x < -158 ? .8 : .94)) cost[k] = 68; if (g === 2 && !on[k] && x > -130 && x < 200 && z > -160 && z < 200) cost[k] = 24; // the quiet streets between the houses: one may cross them. First part: the gardens by Middelfartvej are no short cut
    if (x > -278 && x < -260 && z > 275 && z < 300 && g !== 1 && !(x < -272 && z > 285 && z < 290)) cost[k] = x > -271.6 && x < -269.6 ? 2 : Math.max(cost[k], 30); } // at the tram stop one crosses on the zebra stripes
  // a little dearer along a wall or the edge of the grass, so that the line keeps to the middle of the path
  const c = cost.slice(); for (let j = 2; j < NZ-2; j++) for (let i = 2; i < NX-2; i++) { const k = j*NX+i, v = c[k]; if (!v || on[k]) continue; const n = [c[k-1], c[k+1], c[k-NX], c[k+NX]]; if (n.includes(0)) cost[k] = v+4; else if (v < 12 && n.some(w => w > v+3)) cost[k] = v+1; else if (v < 12 && !(c[k-2] && c[k+2] && c[k-NX*2] && c[k+NX*2])) cost[k] = v+1; }
}
// the steps between Gartnertorvet and the ramp. avoid(true) makes them so dear that one goes by the ramp, unless one stands on them already
// steeper than 9 % over about 2 m: too much for a pram or a wheelchair
const STEEP = .09; function steep(i, j, k) { if (i < 4 || j < 4 || i > NX-5 || j > NZ-5) return false; for (const d of [1, -1, NX, -NX]) { const s = Math.abs(H[k+d]-H[k]); if (cost[k+d] && s > .13 && s < .4) return true; } for (const [d, l] of [[1, 1], [NX, 1], [NX+1, 1.414], [NX-1, 1.414]]) { let a = k, b = k, n = 0; while (n < 4 && cost[a-d] && Math.abs(H[a-d]-H[a]) < .3*l) { a -= d; n++; } while (n < 8 && b < k+4*d && cost[b+d] && Math.abs(H[b+d]-H[b]) < .3*l) { b += d; n++; } const L = n < 4 ? 0 : n*S*l; if (L && Math.abs(H[a]-H[b]) > STEEP*L) return true; } return false; }
export const STEPS = [-6.6, -2, 183, 198.5]; let dear = null;
export function avoid(v) { if (!!dear === v) return; if (!v) { for (const [k, c] of dear) cost[k] = c; dear = null; return; } dear = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0+i*S, z = Z0+j*S, k = j*NX+i; if (cost[k] && x < -6.6 && x > -32 && z > 185 && z < 196.5) { dear.push([k, cost[k]]); cost[k] = 2; } // the ramp itself is narrow, but made for this
    else if (cost[k] && (x >= STEPS[0] && x < STEPS[1] && z >= STEPS[2] && z < STEPS[3] || steep(i, j, k))) { dear.push([k, cost[k]]); cost[k] = 60; } } }
// the finished grid, for the light guest page, which gets it ready made as a picture (data/walk.png, made by ideas/tests/grid.mjs)
export const peek = () => ({ cost, H }), useGrid = (c, h) => { cost = c; H = h; open = (x, z) => { const k = at(x, z); return k >= 0 && cost[k] > 0; }; };
const line = (x, z, X, Z) => { const n = Math.ceil(Math.hypot(X-x, Z-z)/.1); for (let i = 1; i <= n; i++) if (!open(x+(X-x)*i/n, z+(Z-z)*i/n)) return false; return true; };
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1], W = [5, 5, 5, 5, 7, 7, 7, 7];
const at = (x, z) => { const i = Math.floor((x-X0)/S), j = Math.floor((z-Z0)/S); return i < 1 || j < 1 || i >= NX-1 || j >= NZ-1 ? -1 : j*NX+i; };
const close = (x, z, r, ok) => { let b = -1, bd = 1e9; const R = Math.ceil(r/S), c = at(x, z); if (c < 0) return -1; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const k = c+j*NX+i, d = i*i+j*j; if (k >= 0 && k < cost.length && d < bd && d <= R*R && ok(k)) { b = k; bd = d; } } return b; };
// goals: [[x, z], ...]. Gives back the field for route().
// far: stop there, for short ways inside one place
export function field(goals, far = 1e9) {
  const D = new Int32Array(NX*NZ).fill(-1), G = new Uint8Array(NX*NZ), B = Array.from({ length: 512 }, () => []); let left = 0;
  goals.forEach((g, n) => { const k = close(g[0], g[1], 3, k => cost[k] > 0); if (k >= 0) { D[k] = 0; G[k] = n+1; B[0].push(k); left++; } });
  for (let d = 0; left > 0 && d < far; d++) { const q = B[d&511]; if (!q.length) continue; B[d&511] = []; for (const k of q) { left--; if (D[k] !== d) continue; for (let e = 0; e < 8; e++) { const m = k+DI[e]+DJ[e]*NX, c = cost[m]; if (!c || Math.abs(H[m]-H[k]) > .4) continue; if (e > 3 && !(cost[k+DI[e]] && cost[k+DJ[e]*NX])) continue; const nd = d+W[e]*Math.max(c, cost[k]); if (D[m] < 0 || nd < D[m]) { const i = m%NX; if (i < 1 || i >= NX-1 || m < NX || m >= NX*(NZ-1)) continue; D[m] = nd; G[m] = G[k]; B[nd&511].push(m); left++; } } } }
  return { D, G };
}
export function route(F, x, z) {
  let k = close(x, z, 4, k => F.D[k] >= 0 && line(x, z, X0+(k%NX+.5)*S, Z0+(Math.floor(k/NX)+.5)*S)); if (k < 0) k = close(x, z, 6, k => F.D[k] >= 0); if (k < 0) return null; const goal = F.G[k]-1, P = [[x, z]];
  for (let n = 0; n < 6000 && F.D[k] > 0; n++) { let b = -1, bd = F.D[k]; for (let e = 0; e < 8; e++) { const m = k+DI[e]+DJ[e]*NX; if (F.D[m] < 0 || F.D[m] >= bd || Math.abs(H[m]-H[k]) > .4 || (e > 3 && !(cost[k+DI[e]] && cost[k+DJ[e]*NX]))) continue; b = m; bd = F.D[m]; } if (b < 0) break; k = b; P.push([X0+(k%NX+.5)*S, Z0+(Math.floor(k/NX)+.5)*S]); }
  // pull the staircase line straight where one can walk straight, without taking a dearer way
  const price = (x, z) => { const c = at(x, z); return c < 0 ? 0 : cost[c]; }, sum = [0]; for (let i = 1; i < P.length; i++) sum.push(sum[i-1]+Math.hypot(P[i][0]-P[i-1][0], P[i][1]-P[i-1][1])*(price(...P[i-1])+price(...P[i]))/2);
  const see = (i, j) => { const a = P[i], b = P[j], L = Math.hypot(b[0]-a[0], b[1]-a[1]), n = Math.ceil(L/.2); let h = null, p = 0; for (let k = 0; k <= n; k++) { const c = at(a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n); if (c < 0 || !cost[c] || (h != null && Math.abs(H[c]-h) > .4)) return false; h = H[c]; p += cost[c]*L/(n+1); } return p <= (sum[j]-sum[i])*1.03+.5; };
  const Q = [P[0]]; for (let i = 0; i < P.length-1;) { let j = Math.min(P.length-1, i+40); while (j > i+1 && !see(i, j)) j--; Q.push(P[j]); i = j; }
  let L = 0; for (let i = 1; i < Q.length; i++) L += Math.hypot(Q[i][0]-Q[i-1][0], Q[i][1]-Q[i-1][1]); return { goal, line: Q, length: L };
}
