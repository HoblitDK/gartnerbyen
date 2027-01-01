// Where is there sun? Worked out from the houses in the model and the real path of the sun over Odense on today's date.
// data/height.png is the model seen from straight above, one point per metre, made by ideas/height.mjs: value/8-4 is the height in metres. Trees are not in it.
// The heights are good to about 1 m. So every answer is worked out three times, 1 m lower and higher too, times are rounded inwards to a quarter, and a place that depends on that metre is called uncertain.
import { en } from './lang.js?v=1798771460';
const X0 = -420, Z0 = -260, W = 900, H = 740, D2R = Math.PI/180, L = (d, e) => en ? e : d;
// what it is called, how it reads in a sentence, and the points that count
const ring = (x, z, r) => [[x, z], ...[0, 1, 2, 3, 4, 5, 6, 7].map(k => [x+r*Math.cos(k*Math.PI/4), z+r*Math.sin(k*Math.PI/4)])];
const park = () => { const o = []; for (let x = -40; x <= 6; x += 6) for (let z = 30; z <= 158; z += 8) o.push([x, z]); return o; };
export const SPOTS = [
  { id: 'park', n: ['Parken', 'The park'], s: ['i parken', 'in the park'], to: 'park', part: .35, pts: park() },
  { id: 'torv', n: ['Gartnertorvet', 'Gartnertorvet'], s: ['på torvet', 'on the square'], to: 'torv', pts: ring(-22, 212, 7) },
  { id: 'frame', n: ['Bordene under klatreplanterne', 'Tables under the climbing plants'], s: ['ved bordene', 'at the tables'], to: 'frame', pts: [[-9.6, 101.7], [-10.6, 99.2], [-11.5, 96.8], [-12.5, 94.3], [-13.5, 91.8], [-14.4, 89.4]] },
  { id: 'sport', n: ['Træningspladsen i parken', 'Outdoor gym in the park'], s: ['på træningspladsen', 'at the outdoor gym'], to: 'sport', pts: ring(-17.8, 138.8, 3) },
  { id: 'leg', n: ['Legepladsen', 'The playground'], s: ['på legepladsen', 'at the playground'], to: 'leg', pts: ring(78, 50, 5) },
  { id: 'gaard', n: ['Gården', 'The courtyard'], s: ['i gården', 'in the courtyard'], to: 'gaard', pts: ring(49, 218, 8) },
  { id: 'soe', n: ['Bænkene ved søen', 'The benches by the lake'], s: ['ved søen', 'by the lake'], to: [-58.5, -40], pts: [[-57.5, -41.4], [-62, -31], [-58, -39], [-61, -34]] },
  { id: 'taarne', n: ['Bænkene ved tårnene', 'The benches by the towers'], s: ['ved tårnene', 'by the towers'], to: [-178.7, 129.8], pts: [[-175.8, 129.6], [-178.7, 129.8], [-181.6, 128.7], [-178.7, 131]] },
  { id: 'cirkus', n: ['Cirkuspladsen', 'Cirkuspladsen park'], s: ['på Cirkuspladsen', 'at Cirkuspladsen'], to: 'cirkus', pts: ring(-266, -24, 6) }];
export const sunVec = (S, h) => { const a = 55.4*D2R, T = (h-S.noon)*15*D2R, el = Math.asin(Math.sin(a)*Math.sin(S.dec)+Math.cos(a)*Math.cos(S.dec)*Math.cos(T)), az = Math.atan2(Math.sin(T), Math.cos(T)*Math.sin(a)-Math.tan(S.dec)*Math.cos(a)); return [-Math.sin(az), Math.tan(el), Math.cos(az), el/D2R]; };
const quarter = (h, up) => (up ? Math.ceil(h*4-.01) : Math.floor(h*4+.01))/4;
export const clock = h => { const m = Math.round(h*60); return String(Math.floor(m/60)%24).padStart(2, '0')+'.'+String(m%60).padStart(2, '0'); };
// O: SUN from the page, ground(x, z), the trees as [x, y, z, size] and whether they have leaves
export async function makeSun(O) {
  const r = await fetch(O.url || 'data/height.png'); if (!r.ok) throw Error(r.status); const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = W; c.height = H; const x2 = c.getContext('2d', { willReadFrequently: true }); x2.drawImage(b, 0, 0); b.close(); const px = x2.getImageData(0, 0, W, H).data, A = new Uint8Array(W*H); for (let i = 0; i < A.length; i++) A[i] = px[i*4];
  const at = (x, z) => { const i = Math.floor(x-X0), j = Math.floor(z-Z0); return i < 0 || j < 0 || i >= W || j >= H ? -9 : A[j*W+i]/8-4; };
  // one step per metre towards the sun, from the height of someone who sits down
  const lit = (x, z, v, d = 0, y) => { if (v[3] < 1.5) return false; y ??= O.ground(x, z)+1.1; const end = Math.min(460, (28-y)/v[1]); for (let s = 1.5; s < end; s++) { const h = at(x+v[0]*s, z+v[2]*s); if (h > y+.6 && h+d > y+v[1]*s) return false; } return true; };
  const share = (P, v, d, y) => { let n = 0; for (const p of P) if (lit(p[0], p[1], v, d, y)) n++; return n/P.length; };
  // the times with sun, in steps of five minutes: [[from, to], ...]
  const spans = (P, part = .5, d = 0, y) => { const o = []; let on = null; for (let h = 3; h <= 23; h += 1/12) { const s = share(P, sunVec(O.SUN, h), d, y) >= part; if (s && on == null) on = h; if (!s && on != null) { if (h-on > .3) o.push([on, h-1/12]); on = null; } } return o; };
  const sure = (P, part, h, y) => { const v = sunVec(O.SUN, h), a = [-1, 0, 1].map(d => share(P, v, d, y) >= part); return a[0] === a[2] ? a[1] ? 'sun' : 'shade' : 'maybe'; };
  const leaf = (P, h) => { if (!O.leaves) return false; const v = sunVec(O.SUN, h); if (v[3] < 1.5) return false; const l = Math.hypot(1, v[1]), d = [v[0]/l, v[1]/l, v[2]/l]; let n = 0; for (const [x, z] of P) { const y = O.ground(x, z)+1.1; if (O.trees().some(t => { const a = t[0]-x, b = t[1]-y, c = t[2]-z, s = a*d[0]+b*d[1]+c*d[2]; return s > 0 && a*a+b*b+c*c-s*s < (t[3]*.42)**2; })) n++; } return n > P.length*.4; };
  const KEEP = new Map(), day = (id, P, part, y) => { let k = KEEP.get(id); if (!k) KEEP.set(id, k = [-1, 0, 1].map(d => spans(P, part, d, y))); return k; };
  // now: sun, shade or maybe. to: when it ends. from: when it comes. shaky: 1 m in the heights moves the time by more than half an hour
  function look(P, part, h, id, y) { const [lo, mid, hi] = id ? day(id, P, part, y) : [-1, 0, 1].map(d => spans(P, part, d, y)), now = sure(P, part, h, y), cur = mid.find(s => h >= s[0]-.01 && h <= s[1]+.01), next = mid.find(s => s[0] > h), pick = cur || next, near = (S, i) => S.length ? Math.min(...S.map(s => Math.abs(s[i]-pick[i]))) : 9, i = cur ? 1 : 0; return { now, all: mid, to: cur && now !== 'shade' && quarter(cur[1]) > h+.05 ? quarter(cur[1]) : null, from: next ? quarter(next[0], true) : null, end: next ? quarter(next[1]) : null, shaky: !!pick && Math.max(near(lo, i), near(hi, i)) > .5, leaf: now === 'sun' && leaf(P, h) }; }
  const spot = (s, h) => look(s.pts, s.part || .5, h, s.id);
  return { at, lit, look, spot, sunVec: h => sunVec(O.SUN, h),
    // one short line for the clock, or nothing at all. cloud: 0 to 100, or null when it is not known
    line(h, cloud) { if (cloud == null || cloud > 65) return ''; const v = sunVec(O.SUN, h); const P = SPOTS[0], p = spot(P, h); if (v[3] > 1.5) { if (p.now === 'sun' && p.to-h > .15) return L('Sol i parken til ca. ', 'Sun in the park until about ')+clock(p.to); for (const s of SPOTS.slice(1)) { const q = spot(s, h); if (q.now === 'sun' && !q.shaky && !q.leaf && q.to-h > .4) return L('Sol '+s.s[0]+' til ca. ', 'Sun '+s.s[1]+' until about ')+clock(q.to); } } return p.from && p.from-h < 6 && v[3] > -8 ? L('Sol i parken fra ca. ', 'Sun in the park from about ')+clock(p.from) : ''; } };
}
// the answer in words
export function words(q) { const c = L('ca. ', 'about '), u = q.shaky || q.now === 'maybe' ? L(' Usikkert.', ' Uncertain.') : ''; if (q.now === 'maybe') return [L('Måske sol lige nu', 'Maybe sun right now')+(q.to ? L(', til ', ', until ')+c+clock(q.to) : '')+'.', 'maybe']; if (q.now === 'sun' && !q.to) return [L('Sol lige nu, men måske ikke længe.', 'Sun right now, but maybe not for long.'), 'sun']; if (q.to) return [L('Sol til ', 'Sun until ')+c+clock(q.to)+'.'+(q.leaf ? L(' Træer kan give skygge.', ' Trees may give shade.') : '')+u, 'sun']; if (q.from) return [L('Sol fra ', 'Sun from ')+c+clock(q.from)+L(' til ', ' to ')+clock(q.end)+'.'+u, 'later']; return [L(q.all.length ? 'Ikke mere sol i dag.' : 'Ingen sol i dag.', q.all.length ? 'No more sun today.' : 'No sun today.'), 'none']; }
// the card. o: box, h the hour, here [x, z] or null, sky (words about the clouds), go(spot), show(hour)
export function sunCard(box, S, o) {
  const E = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x) e.textContent = x; return e; }, R = { sun: 0, maybe: 1, later: 2, none: 3 }; box.textContent = '';
  if (o.sky) box.append(E('p', 'sunsky', o.sky)); if (o.here) { const [w, k] = words(S.look([o.here, ...ring(...o.here, 1.2).slice(1)], .5, o.h)); const d = E('p', 'sunhere '+k); d.append(E('b', '', L('Hvor du står: ', 'Where you stand: ')), w); box.append(d); }
  const Q = SPOTS.map(s => { const q = S.spot(s, o.h); return [s, q, ...words(q)]; }).sort((a, b) => R[a[3]]-R[b[3]] || (b[1].to || 0)-(a[1].to || 0) || (a[1].from || 0)-(b[1].from || 0)), G = E('div', 'pgo sunl');
  for (const [s, , w, k] of Q) { const b = E('button', k); b.append(E('b', '', s.n[en ? 1 : 0]), E('span', '', w)); b.onclick = () => o.go(s); G.append(b); } box.append(G);
  return L('Regnet ud fra husene i modellen og solens bane i dag. Det gælder, når himlen er klar. Højderne kan være 1 m forkerte'+(o.leaves ? ', og træerne er delvis gættet' : '')+', så tiderne er cirka.', 'Worked out from the houses in the model and the path of the sun today. It holds when the sky is clear. Heights may be 1 m wrong'+(o.leaves ? ', and the trees are partly guesses' : '')+', so the times are approximate.'); }
