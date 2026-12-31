// Genbrugsstation Snapindvej, built on the page itself: yard, fence, gates and sign.
// Known from the map (OpenStreetMap through Overture): the outline and the three gates. Guessed: skips, fence and sign.
import * as THREE from './three.module.min.js';
export const OUTLINE = [[-202, 248], [-210, 247], [-217, 244], [-232, 228], [-234, 219], [-235, 211], [-231, 203], [-220, 192], [-208, 185], [-197, 179], [-190, 175], [-169, 163], [-164, 160], [-151, 186], [-150, 195], [-151, 202], [-153, 208], [-187, 243], [-193, 246]].map(([x, y]) => [x, -y]);
const GATES = [[-208, -185], [-190, -175], [-169, -163]];
export const ENTRY = [-172, -157];
export const inside = (x, z, P) => { let c = false; for (let i = 0, j = P.length-1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < (P[j][0]-P[i][0])*(z-P[i][1])/(P[j][1]-P[i][1])+P[i][0]) c = !c; return c; };
export function buildStation(ground, block, material) {
  const p = [], n = [], t = [], c = [], m = [], ix = [];
  const quad = (a, b, C, d, N, col, layer, uv) => { const o = p.length/3; [a, b, C, d].forEach((v, k) => { p.push(...v); n.push(...N); const u = uv ? uv[k] : [0, 0]; t.push(u[0]*4096, u[1]*4096); c.push(...col); m.push(layer, 0, 0, 0); }); ix.push(o, o+1, o+2, o, o+2, o+3); };
  const PLAIN = 255, rgb = (r, g, b, ro = .75) => [Math.sqrt(r), Math.sqrt(g), Math.sqrt(b), ro];
  // a box turned by angle a about its own foot; tilt lifts its far end (for the gate arms)
  const box = (x, y, z, w, h, d, a, col, tilt = 0) => { const ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    const f = (X, Y, Z) => { const q = X*ct-Y*st, r = X*st+Y*ct; return [x+q*ca+Z*sa, y+r, z-q*sa+Z*ca]; }, N = (X, Y, Z) => { const o = f(0, 0, 0), e = f(X, Y, Z); return e.map((v, k) => v-o[k]); };
    const l = tilt ? 0 : -w/2, r = l+w, B = -d/2, F = d/2;
    quad(f(l, 0, F), f(r, 0, F), f(r, h, F), f(l, h, F), N(0, 0, 1), col, PLAIN); quad(f(r, 0, B), f(l, 0, B), f(l, h, B), f(r, h, B), N(0, 0, -1), col, PLAIN); quad(f(r, 0, F), f(r, 0, B), f(r, h, B), f(r, h, F), N(1, 0, 0), col, PLAIN); quad(f(l, 0, B), f(l, 0, F), f(l, h, F), f(l, h, B), N(-1, 0, 0), col, PLAIN); quad(f(l, h, F), f(r, h, F), f(r, h, B), f(l, h, B), N(0, 1, 0), col, PLAIN); };
  // asphalt over the whole yard, one metre squares that follow the ground
  for (let x = -236; x < -149; x++) for (let z = -249; z < -159; z++) if (inside(x+.5, z+.5, OUTLINE)) { const v = [[x, z+1], [x+1, z+1], [x+1, z], [x, z]].map(([X, Z]) => [X, ground(X, Z)+.035, Z]); quad(...v, [0, 1, 0], [1, 1, 1, .92], 0, v.map(q => [q[0]*.25, q[2]*.25])); }
  // fence
  const steel = rgb(.05, .09, .06, .5), post = rgb(.12, .13, .13, .5);
  OUTLINE.forEach((A, i) => { const B = OUTLINE[(i+1)%OUTLINE.length], L = Math.hypot(B[0]-A[0], B[1]-A[1]), k = Math.max(1, Math.round(L/2.5)), a = Math.atan2(-(B[1]-A[1]), B[0]-A[0]);
    for (let j = 0; j < k; j++) { const s = (j+.5)/k, x = A[0]+(B[0]-A[0])*s, z = A[1]+(B[1]-A[1])*s; if (GATES.some(g => Math.hypot(g[0]-x, g[1]-z) < 4.4)) continue; const y = ground(x, z), w = L/k;
      box(x-Math.cos(a)*w/2, y, z+Math.sin(a)*w/2, .06, 1.9, .06, a, post); for (const h of [.12, .55, .98, 1.41, 1.8]) box(x, y+h, z, w, .025, .025, a, steel); for (let e = 1; e < 8; e++) { const o = (e/8-.5)*w; box(x+Math.cos(a)*o, y+.12, z-Math.sin(a)*o, .014, 1.7, .014, a, steel); } block(x, z, w, .3, a); } });
  // lift gates, standing open
  for (const [i, [x, z]] of GATES.entries()) { const a = Math.atan2(12, 21), X = x-Math.cos(a)*2.6, Z = z-Math.sin(a)*2.6, y = ground(X, Z); box(X, y, Z, .34, 1.05, .34, -a, rgb(.75, .5, .03, .5)); for (let k = 0; k < 7; k++) { const T = 1.25, o = k*.6; box(X+Math.cos(a)*o*Math.cos(T), y+.95+o*Math.sin(T), Z+Math.sin(a)*o*Math.cos(T), .6, .1, .05, -a, k%2 ? rgb(.6, .03, .02, .5) : rgb(.8, .8, .8, .5), T); } block(X, Z, .5, .5, 0); }
  // open skips in a row along the long side of the one-way road
  const D = [-35/51, -37/51], cols = [rgb(.02, .1, .25), rgb(.03, .16, .07), rgb(.24, .25, .25), rgb(.3, .1, .03)], a = Math.atan2(-D[1], D[0]);
  for (let k = 0; k < 6; k++) { const s = 5+k*7.4, x = -156+D[0]*s-6.4*.73, z = -204+D[1]*s+6.4*.69, y = ground(x, z)+.035, C = cols[[0, 1, 0, 2, 1, 3][k]], Cx = Math.cos(a), Sx = Math.sin(a);
    const at = (u, v) => [x+Cx*u+Sx*v, z-Sx*u+Cx*v]; for (const v of [-1.2, 1.2]) { const [X, Z] = at(0, v); box(X, y+.18, Z, 6, 1.75, .07, a, C); for (let r = -2.6; r < 2.8; r += .65) { const [e, g] = at(r, v*1.05); box(e, y+.18, g, .09, 1.7, .09, a, C); } } for (const u of [-3, 3]) { const [X, Z] = at(u, 0); box(X, y+.18, Z, .07, 1.75, 2.4, a, C); } box(x, y+.05, z, 5.9, .2, 2.3, a, rgb(.05, .05, .05)); box(x, y+.25, z, 5.8, .35+.12*(k%3), 2.2, a, k%2 ? rgb(.09, .08, .05) : rgb(.12, .09, .06)); block(x, z, 6.4, 2.9, a); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('t0', new THREE.Float32BufferAttribute(t, 2)); G.setAttribute('c0', new THREE.Float32BufferAttribute(c, 4)); G.setAttribute('m0', new THREE.BufferAttribute(new Uint8Array(m), 4, true)); G.setIndex(ix); G.computeBoundingBox(); G.computeBoundingSphere();
  const mesh = new THREE.Mesh(G, material); mesh.matrixAutoUpdate = false; mesh.userData = { c: 'o', g: 'near' };
  // sign by the entrance
  const cv = Object.assign(document.createElement('canvas'), { width: 768, height: 256 }), g = cv.getContext('2d'); g.fillStyle = '#0d5a3c'; g.fillRect(0, 0, 768, 256); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(14, 14, 740, 228); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '600 82px "Instrument Sans",system-ui,sans-serif'; g.fillText('Genbrugsstation', 384, 118); g.font = '500 60px "Instrument Sans",system-ui,sans-serif'; g.fillText('Snapindvej', 384, 198);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const sm = new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide, toneMapped: false }), sign = new THREE.Group(), pl = new THREE.Mesh(new THREE.PlaneGeometry(3, 1), sm), sx = -177.5, sz = -156.5; pl.position.y = 2.2; const bk = pl.clone(); bk.rotation.y = Math.PI; bk.position.z = -.03; pl.position.z = .03; const pm = new THREE.MeshBasicMaterial({ color: 0x555b5b }); sign.add(pl, bk); for (const u of [-1.3, 1.3]) { const q = new THREE.Mesh(new THREE.BoxGeometry(.08, 2.7, .05), pm); q.position.set(u, 1.35, 0); sign.add(q); } sign.position.set(sx, ground(sx, sz), sz); sign.rotation.y = -.55; block(sx, sz, 3, .3, -.55);
  return { mesh, sign, night: k => { sm.color.setScalar(1-.62*k); pm.color.set(0x555b5b).multiplyScalar(1-.85*k); } };
}
