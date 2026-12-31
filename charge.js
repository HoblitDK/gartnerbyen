// Charging points and guest parking. Places, numbers and outlets come from Base2Charge's own public map (December 2026).
// The posts stand at the back edge of the marked bays closest to those map points; the exact spot of each post is a guess.
export const CHARGE = [
  { n: ['Duftrankevej', 'Duftrankevej'], at: [-.3, 22.8], ids: ['09279', '09435', '36619'], posts: [[-5.3, 24.9], [-.3, 24.9], [4.7, 24.9]], face: [0, -1], sign: 2 },
  { n: ['Nord for Gartnertorvet', 'North of Gartnertorvet'], at: [-52, 162.8], ids: ['19833', '19933', '20083'], posts: [[-57, 163.6], [-52, 163.6], [-47, 163.6]], face: [0, 1] },
  { n: ['Ved Tårnene', 'By the towers'], at: [-173.1, 146.8], ids: ['16167', '16250', '16378'], posts: [33, 38, 43].map(s => [-204.8+.785*s+.19, 125.9+.62*s-.24]), face: [-.62, .785] }];
export const GUEST = [72, 251];
export const live = id => 'https://base2charge.com/webpay/'+id;
export function buildCharge(THREE, ground) {
  const g = new THREE.Group(), mats = [], P = [], C = [], I = [];
  const box = (x, y, z, w, h, d, a, c) => { const s = Math.sin(a), k = Math.cos(a), F = [[[1, 0, 0], .8], [[-1, 0, 0], .62], [[0, 1, 0], 1], [[0, 0, 1], .92], [[0, 0, -1], .55]]; for (const [n, l] of F) { const o = P.length/3, u = n[1] ? [1, 0, 0] : [-n[2], 0, n[0]], v = n[1] ? [0, 0, -1] : [0, 1, 0]; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = (n[0]+u[0]*p+v[0]*q)*w/2, Y = (n[1]+u[1]*p+v[1]*q)*h/2, Z = (n[2]+u[2]*p+v[2]*q)*d/2; P.push(x+X*k+Z*s, y+h/2+Y, z-X*s+Z*k); C.push(c[0]*l, c[1]*l, c[2]*l); } I.push(o, o+1, o+2, o, o+2, o+3); } };
  const sign = (x, z, a, big, small, col) => { const y = ground(x, z), c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d'); q.fillStyle = col; q.fillRect(0, 0, 512, 256); q.strokeStyle = '#fff'; q.lineWidth = 8; q.strokeRect(12, 12, 488, 232); q.fillStyle = '#fff'; q.textAlign = 'center'; q.font = '600 104px "Instrument Sans",sans-serif'; q.fillText(big, 256, 132); q.font = '600 54px "Instrument Sans",sans-serif'; q.fillText(small, 256, 208); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }), s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .75), m); mats.push(m); s.position.set(x+Math.sin(a)*.06, y+2.45, z+Math.cos(a)*.06); s.rotation.y = a; g.add(s); box(x, y, z, .07, 2.85, .07, a, [.3, .32, .33]); };
  for (const p of CHARGE) { const a = Math.atan2(p.face[0], p.face[1]); for (const [x, z] of p.posts) { const y = ground(x, z); box(x, y, z, .3, 1.35, .2, a, [.075, .09, .1]); box(x+Math.sin(a)*.1, y+.95, z+Math.cos(a)*.1, .2, .26, .02, a, [.12, .75, .6]); } const [x, z] = p.posts[p.sign ?? 1], k = Math.cos(a)*1.1, s = -Math.sin(a)*1.1; sign(x+k, z+s, a, 'EL', p.ids.length*2+' udtag', '#0b6b5a'); }
  sign(GUEST[0], GUEST[1]-8.6, 0, 'P', 'Gæster', '#14508c');
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); mats.push(m); g.add(new THREE.Mesh(G, m));
  return { group: g, night: k => mats.forEach(m => m.color.setScalar(1-.6*k)) };
}
// where one stands at each place: on the lane in front of the bays, never between the cars
export const stand = c => [c.posts[1][0]+c.face[0]*7.5, c.posts[1][1]+c.face[1]*7.5];
// APCOA's public car parks, from apcoa.dk (December 2026): spaces, price per started hour and per day, straight distance from the first one.
// at: in the model. The other two are outside the part one can walk or drive in.
export const PARKS = [{ n: 'Gartnerbyen', spaces: 80, at: GUEST, ll: '55.39453056,10.35973318' }, { n: 'Lavsensvænget 1', spaces: 1000, kr: [12, 180], far: '333 m', at: [-226.4, 119.3], ll: '55.395554,10.354776' }, { n: 'Middelfartvej 9-11', spaces: 231, kr: [15, 360], far: '369 m', ll: '55.39538256,10.36538217' }, { n: 'Asgårdsvej 1', spaces: 265, kr: [10, 50], far: '1,7 km', ll: '55.39989378,10.33521312' }];
