// Planting and lights along the way to the recycling station. The woods and single trees follow an aerial photo; every single trunk, the bushes, lamps and benches are placed by the computer.
import { inside, OUTLINE } from './station.js?v=1798811676';
const WOOD = [ // outline, trees per 100 m2, height from and to
  [[[-240, -92], [-222, -78], [-212, -60], [-203, -36], [-215, -20], [-236, -28], [-250, -40], [-252, -56], [-246, -74]], 2.1, 10, 15],
  [[[-254, -120], [-234, -120], [-230, -92], [-240, -86], [-250, -96]], 1.7, 8, 12],
  [[[-206, -36], [-226, -26], [-250, -8], [-262, 14], [-250, 34], [-232, 14], [-212, -14]], 1.8, 9, 14],
  [[[-310, -70], [-300, -100], [-278, -122], [-266, -132], [-262, -122], [-282, -98], [-296, -64], [-310, -40]], 1.0, 9, 13],
  [[[-310, 10], [-286, 14], [-270, 24], [-274, 38], [-310, 38]], 1.1, 8, 12],
  [[[-250, -222], [-238, -214], [-236, -200], [-226, -192], [-232, -190], [-248, -206]], .9, 5, 8]];
export function plantWest(lib, ground, grass, free, block, paths, yard) {
  let s = 11; const rnd = (a = 0, b = 1) => { s = s*16807%2147483647; return a+(b-a)*s/2147483647; }, seg = []; for (const P of paths) for (let i = 2; i < P.length; i += 2) if (P[i] < -120 && P[i] > -320 && P[i+1] < 50) seg.push([P[i-2], P[i-1], P[i], P[i+1]]);
  const path = (x, z) => { let m = 1e9; for (const [a, b, c, d] of seg) { const X = c-a, Z = d-b, t = Math.max(0, Math.min(1, ((x-a)*X+(z-b)*Z)/(X*X+Z*Z || 1))); m = Math.min(m, Math.hypot(x-a-X*t, z-b-Z*t)); } return m; };
  const add = (n, x, z, k, h = k, a = rnd(0, 6.28), dy = 0) => { const l = lib[n]; if (l) l.i.push(x, ground(x, z)+dy, z, 0, Math.sin(a/2), 0, Math.cos(a/2), k, h, k); };
  const lawn = (x, z, r) => grass(x, z) && grass(x+r, z) && grass(x-r, z) && grass(x, z+r) && grass(x, z-r) && free(x, z) && free(x+r, z) && free(x-r, z) && free(x, z+r) && free(x, z-r);
  const T = ['Town_tree_A', 'Town_tree_B', 'Town_tree_C'], N = ['Tree_A_round_light', 'Tree_B_high_light', 'Tree_C_loose_light'], old = []; for (const n of T) { const I = lib[n].i; for (let i = 0; i < I.length; i += 10) if (I[i] < -120 && I[i] > -320 && I[i+2] < 50) old.push([I[i], I[i+2]]); } const all = old.slice();
  for (const n of T) { const I = lib[n].i, o = []; for (let i = 0; i < I.length; i += 10) if (!inside(I[i], I[i+2], OUTLINE)) o.push(...I.slice(i, i+10)); lib[n].i = o; } // trees the photo does not show in the yard
  const tree = (x, z, h) => { const near = path(x, z) < 11; add((near ? N : T)[Math.floor(rnd(0, 3))], x, z, h*rnd(.62, .78), h*(near ? .92 : .9)); all.push([x, z]); block(x, z, .35, .35, 0); };
  for (const [P, per, lo, hi] of WOOD) { const X = P.map(p => p[0]), Z = P.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), n = (x1-x0)*(z1-z0)*per/100;
    for (let i = 0; i < n*3; i++) { const x = rnd(x0, x1), z = rnd(z0, z1); if (i >= n && i%3) continue; if (!inside(x, z, P) || !lawn(x, z, 1) || path(x, z) < 3.4 || all.some(o => Math.hypot(o[0]-x, o[1]-z) < 3.9)) continue; tree(x, z, rnd(lo, hi)); }
    for (let i = 0; i < n*3; i++) { const x = rnd(x0, x1), z = rnd(z0, z1), d = path(x, z); if (!inside(x, z, P) || !lawn(x, z, .8) || d < 2.6) continue; const k = rnd(.7, 1.35); if (rnd() < .5) { add('Bush', x, z, k); if (k > 1) block(x, z, .5, .5, 0); } else add('Low_shrub', x, z, k*1.2); }
    for (let i = 0; i < n*2; i++) { const x = rnd(x0, x1), z = rnd(z0, z1); if (inside(x, z, P) && lawn(x, z, .5) && path(x, z) > 3) add('Lake_low_grass_A', x, z, rnd(.7, 1.2), rnd(.9, 1.8)); } }
  for (const [x, z] of yard.trees) tree(x, z, rnd(5.5, 7.5));
  // the crossing west of the towers: a lamp stood on the path, and the hedges end neatly beside the opening
  { const I = lib.Town_lamp.i; for (let i = 0; i < I.length; i += 10) if (Math.hypot(I[i]+195.8, I[i+2]-51.7) < .5) { I[i] += 1.6; I[i+2] -= 2.1; } }
  // lamps, benches and bins
  const lamps = [], lamp = (n, x, z, a = 0) => { add(n, x, z, 1, 1, a); lamps.push([x, z, n === 'Town_lamp' ? 21 : 13]); block(x, z, .3, .3, 0); };
  let last = [1e9, 0]; for (const P of paths) for (let i = 2; i < P.length; i += 2) { const L = Math.hypot(P[i]-P[i-2], P[i+1]-P[i-1]); for (let t = 0; t < L; t += 2) { const ux = (P[i]-P[i-2])/L, uz = (P[i+1]-P[i-1])/L, x = P[i-2]+ux*t-uz*2.2, z = P[i-1]+uz*t+ux*2.2; if (x < -268 || x > -212 || z < -172 || z > 24 || lamps.some(l => Math.hypot(l[0]-x, l[1]-z) < 27) || !lawn(x, z, .4) || path(x, z) < 1.7) continue; lamp('Park_lamp', x, z); } }
  for (const [x, z] of yard.masts) lamp('Town_lamp', x, z, Math.atan2(-191-x, -207-z));
  for (const [x, z] of [[-259.5, -104], [-250.6, -62], [-262, -24]]) for (let r = 0; r < 4; r += .5) if (lawn(x+r, z, .7) && path(x+r, z) > 1.8) { add('Bench', x+r, z, 1, 1, Math.PI/2*(x < -256 ? 1 : -1)); add('Can_Park', x+r, z+1.7, 1); block(x+r, z, .6, 1.8, 0); block(x+r, z+1.7, .5, .5, 0); break; }
  yard.cars.forEach(([x, z], i) => { add(['Car_hatchback', 'Car_estate', 'Car_van'][i], x, z, 1, 1, [.9, 2.8, -.3][i]); block(x, z, 2.4, 4.4, [.9, 2.8, -.3][i]); });
  for (const n of ['Town_lamp', 'Street_lamp']) { const I = lib[n].i; for (let i = 0; i < I.length; i += 10) if (I[i] > -308 && I[i] < -132 && I[i+2] > -263 && I[i+2] < 38) if (!lamps.some(l => l[0] === I[i] && l[1] === I[i+2])) lamps.push([I[i], I[i+2], 13]); }
  return { lamps, trees: all.length-old.length };
}
