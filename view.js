// The view from a floor: choose an address, a floor and a side of the house, and stand there looking out. One can only look outwards, never in at anyone.
// data/houses.json: [floors, addresses, outline x, z ...] for the 48 houses in Gartnerbyen. Which flat lies where is not known, so the visitor chooses the side.
import { en } from './lang.js?v=1798811676';
const L = (d, e) => en ? e : d; let H = null; const load = async () => H ||= fetch('data/houses.json').then(r => r.ok ? r.json() : Promise.reject(r.status)).catch(e => { H = null; throw e; });
const inside = (x, z, P) => { let r = false; for (let i = 0, n = P.length, j = n-2; i < n; j = i, i += 2) if ((P[i+1] > z) !== (P[j+1] > z) && x < (P[j]-P[i])*(z-P[i+1])/(P[j+1]-P[i+1])+P[i]) r = !r; return r; };
export const homes = async () => new Set((await load()).flatMap(h => h[1])); // the addresses that have a view
export const WORLD = (x, z) => { const k = Math.round(Math.atan2(x, -z)/(Math.PI/4)+8)%8; return L(['nord', 'nordøst', 'øst', 'sydøst', 'syd', 'sydvest', 'vest', 'nordvest'], ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'])[k]; };
export const floorName = f => f ? L(f+'. sal', 'Floor '+f) : L('Stuen', 'Ground floor');
// what one can choose at an address: { floors, sides: [{ x, z, nx, nz }], base }. top(x, z): the height of the roof there, ground(x, z)
export async function house(a, top, ground) {
  const h = (await load()).find(h => h[1].includes(a[0])); if (!h) return null; const P = h[2], n = P.length; let b = null, bd = 1e9;
  for (let i = 0; i < n; i += 2) { const j = (i+2)%n, ax = P[i], az = P[i+1], dx = P[j]-ax, dz = P[j+1]-az, l = Math.hypot(dx, dz); if (l < 3) continue; const t = Math.max(2/l, Math.min(1-2/l, ((a[1]-ax)*dx+(a[2]-az)*dz)/l/l)), x = ax+dx*t, z = az+dz*t, d = Math.hypot(a[1]-x, a[2]-z); if (d < bd) { bd = d; let nx = -dz/l, nz = dx/l; if (inside(x+nx*.6, z+nz*.6, P)) { nx = -nx; nz = -nz; } b = { x, z, nx, nz }; } }
  const S = [], ix = b.x-b.nx*3.5, iz = b.z-b.nz*3.5, base = ground(a[1], a[2]); // a point inside the house, by the stairs
  for (const [dx, dz, far] of [[b.nx, b.nz, 30], [-b.nx, -b.nz, 30], [b.nz, -b.nx, 13], [-b.nz, b.nx, 13]]) { let s = 0; while (s < far && inside(ix+dx*s, iz+dz*s, P)) s += .25; if (s >= far) continue; s += 2.1; for (let k = 0; k < 6 && top(ix+dx*s, iz+dz*s) > base+2.5; k++) s += .5; S.push({ x: ix+dx*s, z: iz+dz*s, nx: dx, nz: dz }); } // 2 m out, and a little more where the roof or a balcony reaches further
  const roof = top(ix, iz)-base, floors = Math.max(1, Math.min(h[0], Math.round(roof/3.05))); return { name: a[0], floors, base, sides: S.filter(s => [0, 1, 2, 3, 4].every(k => top(s.x+s.nx*k, s.z+s.nz*k) < base+3.5)) }; // not a side where the next house begins
}
export const eyeAt = (h, f) => h.base+f*3.05+.45+1.55;
