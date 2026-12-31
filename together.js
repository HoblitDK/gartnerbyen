// Walking together. Two to eight browsers that open the same secret link talk straight to each other (WebRTC). Public relays only pass on the first, encrypted hello.
// Nothing is loaded or sent before someone says yes, and all that is sent is where the figure stands: x, y, z, direction, and on foot, in the car or flying.
const COL = [[.75, .1, .06], [.05, .3, .75], [.85, .5, .03], [.1, .5, .16], [.5, .12, .6], [.03, .5, .55], [.8, .22, .42]];
export const newRoom = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b&31]).join('');
export const okRoom = s => typeof s === 'string' && /^[a-z0-9]{12,24}$/.test(s);
export function personGeo(THREE, jacket) {
  const p = [], n = [], c = [], ix = []; const add = (g, col, x, y, z) => { const P = g.attributes.position, N = g.attributes.normal, o = p.length/3; for (let i = 0; i < P.count; i++) { p.push(P.getX(i)+x, P.getY(i)+y, P.getZ(i)+z); n.push(N.getX(i), N.getY(i), N.getZ(i)); c.push(...col.map(Math.sqrt), .75); } for (let i = 0; i < g.index.count; i++) ix.push(g.index.getX(i)+o); };
  const cap = (r, h, s = 1) => { const g = new THREE.CapsuleGeometry(r, h, 5, 14); g.scale(s, 1, 1); g.computeVertexNormals(); return g; }, skin = [.62, .36, .24], jeans = [.03, .045, .09];
  for (const s of [-1, 1]) { add(cap(.085, .68), jeans, s*.1, .47, s*.05); add(cap(.055, .12), [.04, .04, .045], s*.1, .055, s*.05-.05); const a = cap(.06, .5); a.rotateZ(s*.12); add(a, jacket, s*.29, 1.14, 0); add(new THREE.SphereGeometry(.055, 10, 8), skin, s*.33, .83, 0); }
  add(cap(.17, .4, 1.3), jacket, 0, 1.17, 0); add(new THREE.SphereGeometry(.125, 16, 12), skin, 0, 1.63, 0); const h = new THREE.SphereGeometry(.136, 16, 10, 0, 6.3, 0, 1.75); add(h, [.05, .03, .018], 0, 1.65, .02);
  const G = new THREE.BufferGeometry(), F = (k, a, s) => G.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); F('position', p, 3); F('normal', n, 3); F('c0', c, 4); F('t0', new Array(p.length/3*2).fill(0), 2); const m = new Uint8Array(p.length/3*4); for (let i = 0; i < m.length; i += 4) m[i] = 255; G.setAttribute('m0', new THREE.BufferAttribute(m, 4, true)); G.setIndex(ix); return G;
}
// me(): what to send. changed(): the number of friends has changed
export async function together(id, { THREE, scene, mat, carGroup, me, changed, first }) {
  const { joinRoom } = await import('./trystero.min.js?v=1798750890'), test = window.__relay, room = joinRoom({ appId: 'hoblitdk.github.io/gartnerbyen', password: id.slice(6), identity: 'none', maxUsers: 8, ...(test ? { relayConfig: { urls: test } } : {}) }, 'gang-'+id.slice(0, 6)), act = room.makeAction('p'), who = new Map(); let sent = 0, was = '', seen = 0;
  const drop = k => { const f = who.get(k); if (!f) return; who.delete(k); scene.remove(f.g); f.g.children[0].geometry.dispose(); changed(who.size); };
  act.onMessage((d, { peerId }) => { if (!Array.isArray(d) || d.length !== 5 || !d.every(Number.isFinite) || Math.abs(d[0]) > 600 || Math.abs(d[2]) > 600 || d[1] < -20 || d[1] > 300) return; let f = who.get(peerId);
    if (!f) { if (who.size > 7) return; const g = new THREE.Group(), b = new THREE.Mesh(personGeo(THREE, COL[seen++%COL.length]), mat); g.add(b); scene.add(g); g.position.set(d[0], d[1], d[2]); f = { g, b, car: null, to: d, at: 0 }; who.set(peerId, f); changed(who.size, true); if (seen === 1) first?.(d); } f.to = d; f.at = performance.now(); });
  const un = room.onPeerLeave(({ peerId }) => drop(peerId)); void un;
  return { who, get size() { return who.size; }, leave() { for (const k of [...who.keys()]) drop(k); room.leave(); },
    tick(dt, now) { if (who.size || now-sent > 1500) { if (now-sent > 160) { const m = me(), s = m.join(); if (s !== was || now-sent > 1500) { sent = now; was = s; act.send(m).catch?.(() => {}); } } }
      const k = 1-Math.exp(-dt*7); for (const [id2, f] of who) { if (now-f.at > 25000) { drop(id2); continue; } const [x, y, z, a, m] = f.to, p = f.g.position; if (Math.hypot(p.x-x, p.z-z) > 25) p.set(x, y, z); const v = Math.hypot(x-p.x, z-p.z); p.x += (x-p.x)*k; p.y += (y-p.y)*k; p.z += (z-p.z)*k; let d = a-f.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); f.g.rotation.y += d*k; const car = m === 1; if (car && !f.car) { f.car = carGroup(); f.g.add(f.car); } if (f.car) f.car.visible = car; f.b.visible = !car; f.b.position.y = m === 0 && v > .08 ? Math.abs(Math.sin(now*.011))*.05 : 0; } } };
}
