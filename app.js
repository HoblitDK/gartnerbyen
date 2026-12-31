import * as THREE from './three.module.min.js';
import { MeshoptDecoder } from './meshopt_decoder.mjs';
import * as S from './shaders.js';
import { buildStation, binLabels, ENTRY, inside, OUTLINE } from './station.js';
import { makeGrid, field, route } from './nav.js';
import { plantWest } from './west.js';
import { BINS, BIN_EN, bands, groupColor, itemColor, ABOUT, NAMES, STATION, STATION_EN, find, answer, name } from './sort.js';
import { PRIVATE } from './nav.js';
import { makeRoads, driveField, driveRoute } from './drive.js';
import { PARKS, CHARGE, GUEST, live, buildCharge, stand } from './charge.js';
import { t, en, setEn, paint, label, store, EN_PLACE } from './lang.js';
const $ = id => document.getElementById(id), D2R = Math.PI/180, clamp = THREE.MathUtils.clamp, q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
const low = store.get('low') === '1', L2 = (da, e) => en ? e : da;
const Q = low ? { tex: .5, near: 1024, far: 1024, lod: 14, plants: 120, things: 32, grass: 0, dpr: 1 } : phone ? { tex: .5, near: 2048, far: 2048, lod: 22, plants: 170, things: 45, grass: 6, dpr: 1.5 } : { tex: 1, near: 4096, far: 4096, lod: 48, plants: 420, things: 110, grass: 14, dpr: 2 };

// ---------- fetching, with real progress ----------
const SIZE = { 'model.json': 728e3, 'near.bin': 11e6, 'town.bin': 5.9e6, 'near1.webp': 926e3, 'near2.webp': 1.8e6, 'far.webp': 732e3, 'leaves.webp': 182e3, 'ground.png': 203e3, 'ground2.png': 127e3, 'paths.json': 24e3, 'roads.json': 11e3, 'yard.json': 2e3, 'lamps.png': 150e3 };
const total = Object.values(SIZE).reduce((a, b) => a+b); let got = 0;
const step = (t, p) => { $('step').textContent = t; if (p != null) $('bar').style.width = (p*100).toFixed(1)+'%'; };
async function get(n) {
  const r = await fetch('data/'+n); if (!r.ok) throw Error(n+' '+r.status);
  const rd = r.body.getReader(), parts = []; let len = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); len += value.length; got += value.length; step(L2('Henter Gartnerbyen, ', 'Loading Gartnerbyen, ')+Math.min(got/1e6, total/1e6).toFixed(0)+L2(' af ', ' of ')+(total/1e6).toFixed(0)+' MB', Math.min(got/total, 1)*.85); }
  const b = new Uint8Array(len); let o = 0; for (const p of parts) { b.set(p, o); o += p.length; } return b;
}
const bitmap = async (b, t) => createImageBitmap(new Blob([b], { type: t }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });

// ---------- renderer ----------
const canvas = $('view'); let R;
try { R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { step(L2('Din browser kan ikke vise 3D. Prøv Chrome, Edge eller Safari i nyeste version.', 'Your browser can’t show 3D. Try the newest Chrome, Edge or Safari.')); throw e; }
R.toneMapping = THREE.AgXToneMapping; R.shadowMap.enabled = false; R.info.autoReset = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(65, 1, .08, 6000); cam.rotation.order = 'YXZ';
const U = {}; for (const [k, v] of Object.entries({ uSun: new THREE.Vector3(0, 1, 0), uSunCol: new THREE.Vector3(), uZen: new THREE.Vector3(), uHor: new THREE.Vector3(), uDusk: new THREE.Vector3(), uCam: new THREE.Vector3(), uNight: 0, uTime: 0, uClip: -999, uFog: .00042, uSky: null, uShN: null, uShF: null, uMN: new THREE.Matrix4(), uMF: new THREE.Matrix4(), uLamp: null, uLamp2: null, uGround2: null, uNear: null, uFar: null, uLeaf: null, uGround: null, uMirror: null, uMirM: new THREE.Matrix4(), uHasMir: 0, uStep: .085, uReach: Q.grass })) U[k] = { value: v };
const mk = (v, f, d = {}, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: U, defines: d, side: THREE.DoubleSide, ...o });
const MAT = { o: mk(S.solidV, S.solidF), l: mk(S.solidV, S.solidF, { LEAF: 1 }, { alphaToCoverage: true }), g: mk(S.solidV, S.solidF, { GLASS: 1 }, { transparent: true, depthWrite: false }), w: mk(S.solidV, S.waterF) };
// t: the town. h: brick on the old houses west of the square, which are in the same mesh as street furniture. y: the recycling yard, ground only
const townMat = (k = 't') => MAT[k] ||= mk(S.solidV, S.solidF, Object.fromEntries([['TOWN', 1], ['WALLS', k === 'y' ? 'false' : 'true'], ['HERE', k === 'h' ? '(wp.x<-42.&&wp.z>212.&&alb.r>alb.g*1.6)' : 'true'], ...[['LAWN', 'lawn'], ['GRAVEL', 'gravel_path'], ['WHITE', 'brick_white'], ['ORANGE', 'brick_orange']].map(([k, n]) => [k, M.hi.indexOf(n)+'.'])]));
const DEP = { o: mk(S.solidV, S.solidF, { DEPTH: 1 }), l: mk(S.solidV, S.solidF, { LEAF: 1, DEPTH: 1 }) };

// ---------- picture layers ----------
function layers(sheets, s, cols, n, k) {
  const z = Math.round(s*k), data = new Uint8Array(z*z*4*n), c = new OffscreenCanvas(z, z), x = c.getContext('2d', { willReadFrequently: true }); let i = 0;
  for (const im of sheets) for (let j = 0; j < Math.floor(im.height/s)*cols && i < n; j++, i++) { x.clearRect(0, 0, z, z); x.drawImage(im, (j%cols)*s, Math.floor(j/cols)*s, s, s, 0, 0, z, z); data.set(x.getImageData(0, 0, z, z).data, i*z*z*4); }
  const t = new THREE.DataArrayTexture(data, z, z, n); t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; R.initTexture(t); return t;
}
// ---------- meshes ----------
let BUF = {}, M; const flat = new THREE.Matrix4().makeScale(.001, .001, .001);
function geo(e, g, a, b) {
  const V = new Uint8Array(e.nv*32), I = new Uint32Array(e.ni);
  MeshoptDecoder.decodeVertexBuffer(V, e.nv, 32, BUF[g].subarray(e.v[0], e.v[0]+e.v[1])); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(I.buffer), e.ni, 4, BUF[g].subarray(e.i[0], e.i[0]+e.i[1]));
  const G = new THREE.BufferGeometry(), i32 = new THREE.InterleavedBuffer(new Int32Array(V.buffer), 8), i8 = new THREE.InterleavedBuffer(new Int8Array(V.buffer), 32), u8 = new THREE.InterleavedBuffer(V, 32);
  // three.js wants one buffer per number type: split the 32 bytes into two
  const P = new Float32Array(e.nv*5), N = new Uint8Array(e.nv*12), s = new Int32Array(V.buffer); for (let k = 0; k < e.nv; k++) { const j = k*8; P[k*5] = s[j]*.001; P[k*5+1] = s[j+1]*.001; P[k*5+2] = s[j+2]*.001; P[k*5+3] = s[j+4]; P[k*5+4] = s[j+5]; const o = k*32; for (let c = 0; c < 4; c++) { N[k*12+c] = V[o+12+c]; N[k*12+4+c] = V[o+24+c]; N[k*12+8+c] = V[o+28+c]; } }
  const pb = new THREE.InterleavedBuffer(P, 5), nb = new THREE.InterleavedBuffer(new Int8Array(N.buffer), 12), cb = new THREE.InterleavedBuffer(N, 12);
  G.setAttribute('position', new THREE.InterleavedBufferAttribute(pb, 3, 0)); G.setAttribute('t0', new THREE.InterleavedBufferAttribute(pb, 2, 3)); G.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); G.setAttribute('c0', new THREE.InterleavedBufferAttribute(cb, 4, 4, true)); G.setAttribute('m0', new THREE.InterleavedBufferAttribute(cb, 4, 8, true));
  G.setIndex(new THREE.BufferAttribute(e.nv < 65536 ? new Uint16Array(I) : I, 1)); const B = new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b)); G.boundingBox = B; G.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); return G;
}
const statics = [], libs = [], main = new THREE.Group(), water = []; scene.add(main);
// ---------- things that stand in many places: chosen again when you move ----------
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), fr = new THREE.Frustum(), sph = new THREE.Sphere();
function instSet(l, L, cap, parent) { return Object.entries(L).map(([c, G]) => { const m = new THREE.InstancedMesh(G, MAT[c], cap); m.count = 0; m.frustumCulled = false; m.userData.c = c; if (c === 'g') m.renderOrder = 3; parent.add(m); return m; }); }
function buildLib(n, l) {
  const k = l.i.length/10, mats = new Float32Array(k*16), pos = new Float32Array(k*4);
  for (let i = 0; i < k; i++) { const a = l.i, o = i*10; _p.set(a[o], a[o+1], a[o+2]); _q.set(a[o+3], a[o+4], a[o+5], a[o+6]).normalize(); _s.set(a[o+7], a[o+8], a[o+9]); _m.compose(_p, _q, _s); _m.toArray(mats, i*16);
    sph.center.set((l.a[0]+l.b[0])/2, (l.a[1]+l.b[1])/2, (l.a[2]+l.b[2])/2).applyMatrix4(_m); const r = Math.hypot(l.b[0]-l.a[0], l.b[1]-l.a[1], l.b[2]-l.a[2])/2*Math.max(_s.x, _s.y, _s.z); pos.set([sph.center.x, sph.center.y, sph.center.z, r], i*4); }
  const L = l.l.map(x => x && Object.fromEntries(Object.entries(x).map(([c, e]) => [c, geo(e, 'near', l.a, l.b)]))), size = pos.reduce((m, v, i) => i%4 === 3 ? Math.max(m, v) : m, 0);
  const o = { n, k, mats, pos, L, size, plant: l.p === 'plants' }; o.sets = L.map(x => x && instSet(l, x, k, main)); libs.push(o);
}
function choose(sets, l, ok) { const cnt = [0, 0]; for (let i = 0; i < l.k; i++) { const v = ok(l.pos[i*4], l.pos[i*4+1], l.pos[i*4+2], l.pos[i*4+3]); if (v < 0) continue; const t = sets[v] ? v : 0; for (const m of sets[t]) m.instanceMatrix.array.set(l.mats.subarray(i*16, i*16+16), cnt[t]*16); cnt[t]++; }
  sets.forEach((s, t) => s && s.forEach(m => { m.count = cnt[t]; m.visible = cnt[t] > 0; if (cnt[t]) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, cnt[t]*16); m.instanceMatrix.needsUpdate = true; } })); }
let lastC = new THREE.Vector3(1e9), lastA = [9, 9];
function chooseMain(force) {
  if (!force && lastC.distanceTo(cam.position) < 1.5 && Math.abs(lastA[0]-yaw) < .12 && Math.abs(lastA[1]-pitch) < .12) return; lastC.copy(cam.position); lastA = [yaw, pitch];
  const w = cam.clone(); w.fov = Math.min(130, cam.fov+22); w.aspect = cam.aspect*1.05; w.updateProjectionMatrix(); w.updateMatrixWorld(); fr.setFromProjectionMatrix(_m.multiplyMatrices(w.projectionMatrix, w.matrixWorldInverse)); const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, up = Math.max(0, cy-6), lod = Q.lod;
  for (const l of libs) { const far = l.size > 2.2 ? (l.plant ? 1600 : Q.plants) : l.plant ? 40+l.size*150 : Q.things*(.5+l.size); const near2 = l.plant ? lod*(.35+Math.min(l.size, 4)*.25) : lod*.6;
    choose(l.sets, l, (x, y, z, r) => { const d = Math.hypot(x-cx, y-cy, z-cz); if (d-r > far+up) return -1; sph.center.set(x, y, z); sph.radius = r; if (d > r+4 && !fr.intersectsSphere(sph)) return -1; return d-r*.6 < near2 ? 0 : 1; }); }
}
let station = null, posts = null;
// ---------- sun shadows ----------
function target(n) { const t = new THREE.WebGLRenderTarget(n, n, { colorBuffer: true, generateMipmaps: false }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); t.depthTexture.compareFunction = THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter; return t; }
const shN = target(Q.near), shF = target(Q.far), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1500), depthScene = new THREE.Scene(), dg = new THREE.Group(); depthScene.add(dg);
function buildDepth() { for (const s of statics) if (s.userData.c === 'o' && s.userData.g === 'near') { const m = new THREE.Mesh(s.geometry, DEP.o); m.matrixAutoUpdate = false; dg.add(m); }
  for (const l of libs) { l.dep = l.L.map(x => x && Object.entries(x).filter(([c]) => c !== 'g').map(([c, G]) => { const m = new THREE.InstancedMesh(G, DEP[c], l.k); m.count = 0; m.frustumCulled = false; dg.add(m); return m; })); } }
const shC = new THREE.Vector3(1e9);
function shadow(t, c, half, mat, near) {
  oc.left = oc.bottom = -half; oc.right = oc.top = half; const up = Math.abs(U.uSun.value.y) > .99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); oc.up.copy(up); oc.position.copy(c).addScaledVector(U.uSun.value, 700); oc.lookAt(c); oc.updateProjectionMatrix(); oc.updateMatrixWorld();
  if (near) { const v = new THREE.Vector3().copy(c).applyMatrix4(oc.matrixWorldInverse), px = 2*half/t.width; void v; oc.position.addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(oc.quaternion), -(c.dot(new THREE.Vector3(1, 0, 0).applyQuaternion(oc.quaternion))%px)); oc.updateMatrixWorld(); }
  oc.matrixWorldInverse.copy(oc.matrixWorld).invert(); mat.multiplyMatrices(oc.projectionMatrix, oc.matrixWorldInverse);
  const reach = near ? half*1.5 : 1e9, sx = U.uSun.value.x, sz = U.uSun.value.z, sy = Math.max(U.uSun.value.y, .08);
  for (const l of libs) choose(l.dep, l, (x, y, z, r) => { if (!near && r < .5) return -1; if (!near && (x < -300 || x > 420 || z < -190 || z > 360)) return -1; const h = (c.y-y)/sy, X = x+sx*h-c.x, Z = z+sz*h-c.z; if (Math.hypot(X, Z)-r*2 > reach) return -1; return near && Math.hypot(x-c.x, z-c.z) < Q.lod*1.2 && l.size < 9 ? 0 : 1; });
  const old = R.getRenderTarget(); R.setRenderTarget(t); R.clear(); R.render(depthScene, oc); R.setRenderTarget(old);
}
let shFdirty = true, shReady = false; // both maps are drawn once even at night: an empty shadow map stops every surface from being drawn
function shadows() {
  if (U.uSun.value.y < -.02 && shReady) return; shReady = true;
  if (shFdirty) { shadow(shF, new THREE.Vector3(55, 0, 80), 330, U.uMF.value, false); shC.set(1e9, 0, 0); shFdirty = false; }
  const fx = cam.position.x-Math.sin(yaw)*22, fz = cam.position.z-Math.cos(yaw)*22; if (Math.hypot(fx-shC.x, fz-shC.z) > 16) { shC.set(fx, 0, fz); shadow(shN, shC, 62, U.uMN.value, true); }
}
// ---------- time of day: the sun over Odense on today's date ----------
const odense = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Copenhagen', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, +x.value])), n = new Date(), day = (Date.UTC(p.year, p.month-1, p.day)-Date.UTC(p.year, 0, 0))/864e5; return { hour: p.hour+p.minute/60, day, off: Math.round((Date.UTC(p.year, p.month-1, p.day, p.hour, p.minute)-n)/36e5) }; };
const NOW = odense(), SUN = (() => { const g = 2*Math.PI*(NOW.day-1)/365, eq = 229.18*(75e-6+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)); return { dec: .006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g), noon: 12+NOW.off-10.358/15-eq/60 }; })();
let hour = NOW.hour, ownTime = false; setInterval(() => { if (!ownTime && !document.hidden && window.__t) setHour(odense().hour); }, 60e3);
function setHour(h) {
  hour = h; const lat = 55.4*D2R, dec = SUN.dec, H = (h-SUN.noon)*15*D2R, el = Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat)); // from south, west is plus
  U.uSun.value.set(-Math.sin(az)*Math.cos(el), Math.sin(el), Math.cos(az)*Math.cos(el)).normalize(); const e = el/D2R, ss = THREE.MathUtils.smoothstep, day = ss(e, -5, 14), up = ss(e, -1.2, 5), warm = 1-ss(e, 1, 24);
  U.uSunCol.value.set(1, .92-.36*warm, .8-.6*warm).multiplyScalar(3.9*up); const dusk = ss(e, -9, 0)*(1-ss(e, 3, 16));
  U.uZen.value.set(.03, .052, .12).lerp(_p.set(.2, .42, .95), day); U.uHor.value.set(.055, .08, .15).lerp(_p.set(.78, .93, 1.12), day); U.uDusk.value.set(1.0, .36, .07).multiplyScalar(dusk);
  U.uNight.value = 1-ss(e, -3, 5); R.toneMappingExposure = .92+1.25*(1-day)+.6*day*(1-ss(e, 6, 34)); shFdirty = true; $('hour').value = h; $('clock').textContent = String(Math.floor(h+1e-6)).padStart(2, '0')+'.'+String(Math.floor((h+1e-6)%1*60)).padStart(2, '0'); station?.night(U.uNight.value); posts?.night(U.uNight.value); labels?.night(U.uNight.value);
}
// ---------- walking ----------
let G, yaw = 0, pitch = 0, fly = false, vy = 0, eye = 1.7, goal = null; const GX = 2360, GZ = 1680, pos = new THREE.Vector3(), vel = new THREE.Vector2();
const cell = (x, z) => { const i = Math.floor((x+240)*4), j = Math.floor((z+130)*4); return i < 0 || j < 0 || i >= GX || j >= GZ ? -1 : (j*GX+i)*4; };
// the second map covers the north-west corner, out to the recycling station
let G2; const cell2 = (x, z) => { const i = Math.floor((x+310)*4), j = Math.floor((z+265)*4); return i < 0 || j < 0 || i >= 720 || j >= 1220 ? -1 : (j*720+i)*4; };
const free = (x, z) => { let c = cell(x, z); if (c >= 0 && (G[c+2]&1) === 1) return true; c = cell2(x, z); return c >= 0 && (G2[c+2]&1) === 1 && !(x > -234 && z > -124); };
const ground = (x, z) => { let c = cell(x, z); if (c >= 0) return (G[c]*256+G[c+1])/1000-10; c = cell2(x, z); return c < 0 ? -.07 : (G2[c]*256+G2[c+1])/1000-10; };
// 0: easy ground. 1: grass. 2: off the mapped paths in the west, where there are fences and closed yards
const slowGround = (x, z) => { let c = cell2(x, z); if (c >= 0 && x < -140 && (x < -234 || z < -14) && !inside(x, z, YARD)) return G2[c+2]&2 ? 2 : 0; c = cell(x, z); return c >= 0 && G[c+2]&2 ? 1 : 0; };
const YARD = [[-164, -160], [-235, -211], [-202, -248], [-150, -195]];
// closes a turned rectangle on both maps
const block = (x, z, w, d, a) => { const c = Math.cos(a), s = Math.sin(a); w = w/2+.25; d = d/2+.25; for (let u = -w; u <= w; u += .12) for (let v = -d; v <= d; v += .12) { const X = x+c*u+s*v, Z = z-s*u+c*v; for (const [M2, k] of [[G, cell(X, Z)], [G2, cell2(X, Z)]]) if (k >= 0) M2[k+2] &= 254; } };
const near = (x, z) => { for (let r = 0; r < 12; r += .25) for (let a = 0; a < 6.28; a += .4) { const X = x+r*Math.cos(a), Z = z+r*Math.sin(a); if (free(X, Z)) return [X, Z]; } return [x, z]; };
const PLACES = [['torv', 'Gartnertorvet', -21, 256, -24, 205], ['blok', 'Boligblokken', -3, 11, 13, -7], ['park', 'Parken', -21, 77, -12, 101], ['soe', 'Søen', -66, -122, -44, -70], ['rampe', 'Rampen', -3, 170, -22, 194], ['leg', 'Legepladsen', 90, 72, 76, 45], ['raekke', 'Rækkehusene', 177.5, -52, 177, 5], ['gaard', 'Gården', 50, 232, 40, 195], ['traepiller', 'Træpillerne', -13, 47, 30, 43], ['taarne', 'Tårnene', -137, 122, -172, 113]];
function go(p) { const [x, z] = near(p[2], p[3]); pos.set(x, ground(x, z)+(fly ? 25 : eye), z); yaw = Math.atan2(-(p[4]-x), -(p[5]-z)); pitch = fly ? -.35 : .05; goal = null; vel.set(0, 0); cam.position.copy(pos); cam.rotation.set(pitch, yaw, 0); }
const keys = {}, stick = { x: 0, y: 0 }; let run = true, lift = 0;
const MAPK = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', KeyQ: 'dn', KeyE: 'up', Space: 'up', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.target.matches?.('input')) e.target.blur(); if (e.code === 'KeyF') return swapFly(); if (e.code === 'KeyM') return toggleMap(); if (e.code === 'KeyH' || e.key === '?') return toggleKeys(); if (e.code === 'KeyG') { e.preventDefault(); return openMenu($('menu').hidden); } if (e.code === 'Escape') { if (!$('menu').hidden) return openMenu(false); if ($('map').classList.contains('big')) return toggleMap(); if (!$('sort').hidden) return closeSort(); } const k = MAPK[e.code]; if (k && !e.ctrlKey && !e.metaKey) { if (e.target.tagName !== 'BUTTON' || k !== 'up') e.preventDefault(); keys[k] = 1; goal = null; if (k !== 'run') setAuto(false); $('hint').hidden = true; } });
addEventListener('keyup', e => { const k = MAPK[e.code]; if (k) keys[k] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
function walk(dt) {
  if (auto && car?.on) return driveOn(dt); if (auto) follow(dt); if (round) roundTick(dt); if ((keys.f|keys.b|keys.l|keys.r) && (steps += dt) > 5 && steps < 1e3) { steps = 1e3; if (store.get('keys') == null) foldKeys(true); }
  const v = round && auto ? 3.6 : (run !== !!keys.run ? 8 : 2.6)*(fly ? auto ? 1.9 : 3.2 : 1); yaw += ((keys.tl|0)-(keys.tr|0))*1.7*dt; let f = (keys.f|0)-(keys.b|0)-stick.y, s = (keys.r|0)-(keys.l|0)+stick.x; const m = Math.hypot(f, s); if (m > 1) { f /= m; s /= m; }
  let wx = (-Math.sin(yaw)*f+Math.cos(yaw)*s)*v, wz = (-Math.cos(yaw)*f-Math.sin(yaw)*s)*v;
  if (goal) { const dx = goal.x-pos.x, dz = goal.z-pos.z, d = Math.hypot(dx, dz); if (d < .25) goal = null; else { const g = v*Math.min(1, d/.8); wx = dx/d*g; wz = dz/d*g; } }
  const k = 1-Math.exp(-dt*10); vel.x += (wx-vel.x)*k; vel.y += (wz-vel.y)*k; const n = Math.max(1, Math.ceil(vel.length()*dt/.1));
  if (fly) { pos.x = clamp(pos.x+vel.x*dt, -420, 520); pos.z = clamp(pos.z+vel.y*dt, -330, 480); const l = (keys.up|0)-(keys.dn|0)+lift-(f > 0 && !goal ? 0 : 0); if (auto && way) { flyH = clamp(flyH+l*12*dt, 8, 120); const T = ground(pos.x, pos.z)+(way.length < 50 ? 13+(flyH-13)*way.length/50 : flyH); vy += (clamp((T-pos.y)*1.2, -10, 10)-vy)*k; } else vy += (l*v*.7-vy)*k; pos.y = clamp(pos.y+vy*dt, ground(pos.x, pos.z)+1.5, 260); }
  else { let hit = false; for (let i = 0; i < n; i++) { const x = pos.x+vel.x*dt/n, z = pos.z+vel.y*dt/n; if (free(x, z)) { pos.x = x; pos.z = z; } else if (free(x, pos.z)) { pos.x = x; hit = true; } else if (free(pos.x, z)) { pos.z = z; hit = true; } else { hit = true; vel.set(0, 0); } } if (hit && goal && ++stuck > 25) goal = null; if (!hit) stuck = 0; const y = ground(pos.x, pos.z)+eye; pos.y += (y-pos.y)*(1-Math.exp(-dt*12)); }
  cam.position.copy(pos); cam.rotation.set(pitch, yaw, 0);
}
let stuck = 0, steps = 0;
// Mouse: one click locks it to the view and it turns the head, Esc frees it. A click while locked walks to the dot in the middle.
// Without the lock (refused, or before the first click) a drag turns the head the same way. Touch: drag the picture, tap the ground.
let locked = false, noLock = false, freed = 0;
const turn = (dx, dy, k) => { k *= Math.tan(cam.fov*Math.PI/360)/Math.tan(65*Math.PI/360); yaw -= dx*k; pitch = clamp(pitch-dy*k, -1.45, 1.45); };
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; if (!locked) freed = performance.now(); $('dot').hidden = !locked; $('clickt').textContent = t(locked ? 'k3b' : 'k3'); $('hint').hidden = true; });
document.addEventListener('mousemove', e => { if (locked) looked = performance.now(); if (locked && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) turn(e.movementX, e.movementY, .0022); });
function lock(e) { const no = () => { if (performance.now()-freed > 2000) noLock = true; walkTo(e.clientX, e.clientY); }; if (noLock || !canvas.requestPointerLock) return no(); try { canvas.requestPointerLock()?.catch?.(no); } catch { no(); } }
const touch = new Map();
canvas.addEventListener('pointerdown', e => { if (locked || document.pointerLockElement) { if (e.button === 0) { const b = canvas.getBoundingClientRect(); walkTo(b.left+b.width/2, b.top+b.height/2); } return; } try { canvas.setPointerCapture(e.pointerId); } catch {} looked = performance.now(); touch.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp }); canvas.classList.add('drag'); $('hint').hidden = true; openMenu(false); });
canvas.addEventListener('pointermove', e => { const t = touch.get(e.pointerId); if (!t) return; if (e.pointerType === 'touch') { yaw += (e.clientX-t.x)*.0052; pitch = clamp(pitch+(e.clientY-t.y)*.0052, -1.45, 1.45); } else turn(e.clientX-t.x, e.clientY-t.y, .0036); t.x = e.clientX; t.y = e.clientY; });
const end = e => { const t = touch.get(e.pointerId); touch.delete(e.pointerId); if (!touch.size) canvas.classList.remove('drag'); if (!t || e.type === 'pointercancel' || Math.hypot(e.clientX-t.sx, e.clientY-t.sy) > 6 || e.timeStamp-t.t > 400) return; if (e.pointerType === 'touch') walkTo(e.clientX, e.clientY); else if (e.button === 0) lock(e); };
function walkTo(cx, cy) { if (fly) return; setAuto(false);
  const b = canvas.getBoundingClientRect(), d = new THREE.Vector3((cx-b.left)/b.width*2-1, -(cy-b.top)/b.height*2+1, .5).unproject(cam).sub(cam.position).normalize(); for (let s = .5; s < 90; s += .15) { const x = cam.position.x+d.x*s, y = cam.position.y+d.y*s, z = cam.position.z+d.z*s; if (y <= ground(x, z)+.03) { if (free(x, z)) { goal = { x, z }; stuck = 0; } return; } } }
canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.fov = clamp(cam.fov+e.deltaY*.02, 25, 80); cam.updateProjectionMatrix(); lastA = [9, 9]; }, { passive: false });
const pad = $('pad'), knob = $('knob'); let pid = null; const padMove = e => { const b = pad.getBoundingClientRect(), r = b.width/2; let x = (e.clientX-b.left-r)/r, y = (e.clientY-b.top-r)/r; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } stick.x = x; stick.y = y; goal = null; setAuto(false); knob.style.transform = `translate(${x*r*.6}px,${y*r*.6}px)`; };
pad.addEventListener('pointerdown', e => { pid = e.pointerId; pad.setPointerCapture(pid); padMove(e); $('hint').hidden = true; }); pad.addEventListener('pointermove', e => e.pointerId === pid && padMove(e)); for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { pid = null; stick.x = stick.y = 0; knob.style.transform = ''; });
// ---------- buttons ----------
let flyH = 34;
// up or down in the middle of a route: go on the new way
function swapFly() { const a = auto; setFly(!fly); if (a && aim) { findWay(); if (way && way.length >= AIM[aim].near) setAuto(true); } }
function setFly(v) { if (v) { if (round) setAim(aim); setAuto(false); closeSort(); } else wayAt.set(1e9, 0, 0); fly = v; $('fly').setAttribute('aria-pressed', v); label($('fly'), v ? 'land' : 'fly', v ? 'walk' : 'fly'); $('lift').hidden = !v; if (v) { pos.y += 18; pitch = -.3; } else { const [x, z] = near(pos.x, pos.z); pos.x = x; pos.z = z; pitch = 0; } goal = null; }
$('fly').onclick = () => swapFly(); $('run').onclick = () => { run = !run; $('run').setAttribute('aria-pressed', run); };
for (const [id, v] of [['up', 1], ['down', -1]]) { $(id).addEventListener('pointerdown', e => { lift = v; $(id).setPointerCapture(e.pointerId); }); for (const n of ['pointerup', 'pointercancel']) $(id).addEventListener(n, () => lift = 0); }
// the time: the slider, or now, noon, or a little after sunset
const evening = () => { let h = SUN.noon; const el = h => { const l = 55.4*D2R; return Math.asin(Math.sin(l)*Math.sin(SUN.dec)+Math.cos(l)*Math.cos(SUN.dec)*Math.cos((h-SUN.noon)*15*D2R))/D2R; }; while (h < 23.5 && el(h) > -5) h += .05; return h; };
const dayBtn = k => { for (const b of $('day').children) b.setAttribute('aria-pressed', b.dataset.h === k); };
$('hour').oninput = e => { ownTime = true; dayBtn(''); setHour(+e.target.value); };
$('day').onclick = e => { const B = e.target.closest('button'), k = B?.dataset.h; if (!k) return; ownTime = k !== 'now'; dayBtn(k); setHour(k === 'now' ? odense().hour : k === 'day' ? SUN.noon : evening()); B.blur(); };
// the list of controls folds away after the first steps. H or ? opens and closes it, and the browser remembers the choice
function foldKeys(m) { $('keys').classList.toggle('min', m); $('keysb').lastElementChild.textContent = t(m ? 'keys' : 'hide'); $('keysb').setAttribute('aria-expanded', !m); }
function toggleKeys() { const m = !$('keys').classList.contains('min'); foldKeys(m); store.set('keys', m ? 'min' : 'open'); }
$('keysb').onclick = () => { toggleKeys(); $('keysb').blur(); };
// ---------- the menu "Hvor hen?" ----------
const placeName = p => en ? EN_PLACE[p[0]] : p[1];
function openMenu(v) { if (v === !$('menu').hidden) return; if (v) { if (locked) document.exitPointerLock(); if (showing) endShow(false); if ($('map').classList.contains('big')) toggleMap(); closeSort(); $('nq').value = ''; filter(); } $('menu').hidden = !v; $('nopen').setAttribute('aria-expanded', v); if (v) { $('menu').scrollTop = 0; if (!matchMedia('(pointer:coarse)').matches) $('nq').focus(); } else if ($('menu').contains(document.activeElement)) document.activeElement.blur(); }
const row = (label, sub) => { const d = document.createElement('div'), b = document.createElement('button'); d.className = 'row'; b.textContent = label; if (sub) { const s = document.createElement('span'); s.textContent = sub; b.append(s); } d.append(b); return [d, b]; };
function listPlaces() { const o = $('places'); o.textContent = ''; for (const p of PLACES) { const n = placeName(p), [d, b] = row(n), j = document.createElement('button'); d.dataset.n = (p[1]+' '+n).toLowerCase(); b.setAttribute('aria-label', t('walkto', n)); b.onclick = () => wayTo(n, p[2], p[3]); j.textContent = t('jump'); j.setAttribute('aria-label', t('jumpto', n)); j.onclick = () => { openMenu(false); setAuto(false); go(p); lastA = [9, 9]; if (aim) findWay(); }; d.append(j); o.append(d); } }
function filter() { const q = $('nq').value.trim().toLowerCase(), has = s => s.toLowerCase().includes(q); let n = 0, m = 0; for (const d of $('places').children) { d.hidden = q && !has(d.dataset.n); if (!d.hidden) n++; } for (const [id, w] of [['nwaste', ' affald container skrald waste trash'], ['nyard', ' genbrug recycling affald waste'], ['ncharge', ' elbil el lade ladestander ev charger'], ['nstat', ' elbil el lade ladestander optaget ev charger free'], ['nprule', ' parkering gæst parkeringsplads p-plads regler pris fyldt apcoa bil parking rules visitor'], ['nguest', ' parkering gæst parkeringsplads p-plads apcoa bil car parking visitor']]) { $(id).hidden = q && !has($(id).textContent+w); if (!$(id).hidden) m++; } $('nr').hidden = !m; $('np').hidden = !n; $('nset').hidden = !!q;
  const W = q.length > 2 ? find(q).slice(0, 4) : [], L = $('nwl'); L.textContent = ''; for (const r of W) { const [d, b] = row(name(r, en), answer(r, en)); b.onclick = () => { openMenu(false); openSort('waste'); $('sortq').value = name(r, en); $('sortq').oninput(); }; L.append(d); } $('nw').hidden = !W.length; $('nn').hidden = !!(n || m || W.length); }
$('nq').oninput = filter; $('nopen').onclick = () => openMenu(true); $('menux').onclick = () => openMenu(false);
$('menu').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') openMenu(false); if (e.key === 'Enter' && e.target === $('nq')) [...$('menu').querySelectorAll('#nmain button, #places .row > button:first-child, #nwl button')].find(b => b.offsetParent)?.click(); });
// ---------- the map: drag, pinch or turn the wheel, and tap a spot to walk or jump there ----------
const MX = 650, MZ = 540, MO = [-300, -250], mv = { k: 1, x: 0, y: 0 }, mp = new Map(); let picked = null, showEnd = 0, moved = 0, tapT = 0, pinch = 0;
function setMap(k, x, y) { const b = $('mapi').getBoundingClientRect(); k = clamp(k, 1, 7); mv.k = k; mv.x = clamp(x, b.width*(1-k), 0); mv.y = clamp(y, b.height*(1-k), 0); $('mapz').style.transform = `translate(${mv.x}px,${mv.y}px) scale(${k})`; const u = MX/Math.max(b.width, 1)/k; $('mapl').setAttribute('stroke-width', 3.5*u); $('mapg').setAttribute('r', 6.5*u); $('mapg').setAttribute('stroke-width', 2.2*u); }
function zoomMap(f, cx, cy) { const b = $('mapi').getBoundingClientRect(), k = clamp(mv.k*f, 1, 7); cx = cx == null ? b.width/2 : cx-b.left; cy = cy == null ? b.height/2 : cy-b.top; setMap(k, cx-(cx-mv.x)*k/mv.k, cy-(cy-mv.y)*k/mv.k); }
// shows a piece of the map in metres
function fitMap(x0, z0, x1, z1) { const b = $('mapi').getBoundingClientRect(), k = clamp(Math.min(MX/(x1-x0+60), MZ/(z1-z0+60)), 1, 5), cx = ((x0+x1)/2-MO[0])/MX*b.width, cy = ((z0+z1)/2-MO[1])/MZ*b.height; setMap(k, b.width/2-cx*k, b.height/2-cy*k); }
const markGoal = p => { const o = $('mapg'); if (p) { o.setAttribute('cx', p[0]); o.setAttribute('cy', p[1]); } o.setAttribute('visibility', p ? 'visible' : 'hidden'); };
function pick(p) { picked = p; $('pickw').hidden = $('pickj').hidden = !p; $('pickt').textContent = p ? t('away', Math.round(Math.hypot(p[0]-pos.x, p[1]-pos.z)/5)*5) : t(aim ? 'mapclose' : 'maphelp'); markGoal(p || (aim && way ? AIM[aim].goals[way.goal] : null)); }
function bigMap(v) { $('map').classList.toggle('big', v); $('nopen').hidden = false; if (v) { if (locked) document.exitPointerLock(); openMenu(false); closeSort(); const i = $('mapp'); if (!i.dataset.big) { i.dataset.big = 1; const n = new Image(); n.src = 'data/map2.webp'; n.decode().then(() => i.src = n.src).catch(() => {}); } } setMap(1, 0, 0); pick(null); }
function toggleMap() { if (showing) return endShow(true); bigMap(!$('map').classList.contains('big')); }
$('mapopen').onclick = () => bigMap(true); $('mapx').onclick = () => bigMap(false); $('mapin').onclick = () => zoomMap(1.6); $('mapout').onclick = () => zoomMap(1/1.6);
$('mapme').onclick = () => fitMap(pos.x-40, pos.z-40, pos.x+40, pos.z+40);
const mi = $('mapi'), two = () => { const [a, b] = [...mp.values()]; return [Math.hypot(a.x-b.x, a.y-b.y), (a.x+b.x)/2, (a.y+b.y)/2]; };
mi.addEventListener('pointerdown', e => { if (!$('map').classList.contains('big')) return; e.preventDefault(); try { mi.setPointerCapture(e.pointerId); } catch {} mp.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (mp.size === 1) { moved = 0; tapT = e.timeStamp; } else moved = 99; });
mi.addEventListener('pointermove', e => { const o = mp.get(e.pointerId); if (!o || showing) return; const was = mp.size === 2 ? two() : null, dx = e.clientX-o.x, dy = e.clientY-o.y; o.x = e.clientX; o.y = e.clientY; if (was) { const n = two(); setMap(mv.k, mv.x+n[1]-was[1], mv.y+n[2]-was[2]); zoomMap(n[0]/Math.max(was[0], 1), n[1], n[2]); } else { moved += Math.hypot(dx, dy); if (moved > 6) setMap(mv.k, mv.x+dx, mv.y+dy); } });
for (const n of ['pointerup', 'pointercancel']) mi.addEventListener(n, e => { if (!mp.delete(e.pointerId) || mp.size || n !== 'pointerup' || moved > 6 || e.timeStamp-tapT > 700) return; if (showing) return endShow(true); if (performance.now()-showEnd < 700) return; if (aim) return bigMap(false); const b = $('mapz').getBoundingClientRect(), [x, z] = near(MO[0]+(e.clientX-b.left)/b.width*MX, MO[1]+(e.clientY-b.top)/b.height*MZ); if (!free(x, z)) { pick(null); $('pickt').textContent = t('nogo'); return; } pick([x, z]); });
mi.addEventListener('wheel', e => { if (!$('map').classList.contains('big') || showing) return; e.preventDefault(); zoomMap(Math.exp(-e.deltaY*.0015), e.clientX, e.clientY); }, { passive: false });
$('pickw').onclick = () => { const p = picked; bigMap(false); wayTo(null, ...p); }; $('pickj').onclick = () => { const p = picked; bigMap(false); setAuto(false); pos.set(p[0], ground(...p)+(fly ? 25 : eye), p[1]); vel.set(0, 0); goal = null; lastA = [9, 9]; if (aim) findWay(); };
// a route to any place: the name of a place, or null for a spot on the map
function wayTo(n, x, z) { openMenu(false); if (aim === 'spot') setAim('spot'); AIM.spot = { name: n, goals: [near(x, z)], near: 3 }; if (aim) setAim(aim); setAim('spot'); }
// ---------- find the way: nothing is shown until a place is chosen, then only that one ----------
const AIM = { waste: { id: 'nwaste', near: 3 }, yard: { id: 'nyard', near: 7 }, charge: { id: 'ncharge', near: 4, car: true }, guest: { id: 'nguest', near: 4, car: true } }, aimName = () => aim === 'charge' && AIM.charge.at != null ? t('charge1', CHARGE[AIM.charge.at].n[en ? 1 : 0]) : aim === 'guest' && AIM.guest.at ? t('parkat', PARKS[AIM.guest.at].n) : aim === 'round' ? '' : aim === 'spot' ? AIM.spot.name || t('spot') : t(aim);
let aim = null, way = null, auto = false, looked = 0, wayAt = new THREE.Vector3(1e9), wayT = 0;
const YEL = new THREE.MeshBasicMaterial({ color: 0xffb71f, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const arrows = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.42, .42, 0, .12, .42, 0, .4, 0, 0, -.14, -.42, 0, .4, -.42, 0, .12], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]); const m = new THREE.InstancedMesh(g, YEL, 160); m.frustumCulled = false; m.visible = false; scene.add(m); return m; })();
const pin = (() => { const c = Object.assign(document.createElement('canvas'), { width: 128, height: 160 }), g = c.getContext('2d'); g.fillStyle = '#ffb71f'; g.strokeStyle = '#1c1606'; g.lineWidth = 7; g.beginPath(); g.moveTo(64, 154); g.bezierCurveTo(20, 96, 8, 84, 8, 60); g.arc(64, 60, 56, Math.PI, 0); g.bezierCurveTo(120, 84, 108, 96, 64, 154); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#1c1606'; g.beginPath(); g.arc(64, 60, 20, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, toneMapped: false })); s.center.set(.5, 0); s.renderOrder = 9; s.visible = false; scene.add(s); return s; })();
function goals(k) { if (k === 'yard') return [ENTRY]; if (k === 'guest') return [near(...GUEST)]; if (k === 'charge') return CHARGE.map(c => near(...stand(c))); const o = []; for (const [n, l] of Object.entries(M.lib)) if (/^Container_(Own_|Rest|Paper|Plastic)/.test(n)) for (let i = 0; i < l.i.length; i += 10) o.push([l.i[i], l.i[i+2]]); return o; }
function setAim(k) { round = null; if (carM) carM.visible = false; $('nrow').hidden = true; if (showing) endShow(false); aim = aim === k ? null : k; arrived = null; closeSort(); setAuto(false); way = null; wayAt.set(1e9, 0, 0); for (const [n, a] of Object.entries(AIM)) if (a.id) $(a.id).setAttribute('aria-pressed', n === aim); arrows.visible = pin.visible = false; $('tour').hidden = !aim; document.documentElement.classList.toggle('touring', !!aim); $('mapl').setAttribute('points', ''); markGoal(null); if (aim) { $('hint').hidden = true; openMenu(false); if ($('map').classList.contains('big')) bigMap(false); $('nname').textContent = aimName(); const a = AIM[aim]; a.goals ||= goals(aim); a.field ||= a.car ? driveField(a.goals) : field(a.goals); goLabels(); findWay(); if (way && way.length >= a.near) showWay(); } }
// a chosen route is first shown on the big map, long enough to read it, and then the walk begins. A tap on the map starts at once, walking oneself calls it off.
let showing = 0;
function showWay() {
  const L = way.line, all = way.length, ms = all < 300 ? 4000 : 6000, t0 = performance.now(), me = showing = t0, draw = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : ms*.45; if (locked) document.exitPointerLock();
  $('mcap').innerHTML = '<b></b><span></span>'; $('mcap').firstChild.textContent = aimName(); $('mcap').lastChild.textContent = t('soon', $('ntext').textContent); $('map').classList.add('big', 'show'); { const X = L.map(p => p[0]), Z = L.map(p => p[1]); fitMap(Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)); }
  const f = () => { if (showing !== me) return; const t = performance.now()-t0; if (t > ms) return endShow(true); let left = all*Math.min(1, t/draw), P = [L[0]]; for (let i = 1; i < L.length && left > 0; i++) { const d = Math.hypot(L[i][0]-L[i-1][0], L[i][1]-L[i-1][1]), s = Math.min(1, left/Math.max(d, 1e-6)); P.push([L[i-1][0]+(L[i][0]-L[i-1][0])*s, L[i-1][1]+(L[i][1]-L[i-1][1])*s]); left -= d; } if (t < draw+200) mapLine(P); requestAnimationFrame(f); }; f();
}
function endShow(start) { showing = 0; showEnd = performance.now(); $('map').classList.remove('big', 'show'); setMap(1, 0, 0); if (way) mapLine(way.line); if (start && aim) { findWay(); setAuto(true); } }
const mapLine = L => $('mapl').setAttribute('points', L.map(p => p[0].toFixed(1)+','+p[1].toFixed(1)).join(' '));
const goLabels = () => { $('nauto').textContent = t(auto ? 'stop' : aim && AIM[aim].car ? 'drive' : 'go'); $('nfly').textContent = t('gofly'); $('ngo').classList.toggle('on', auto); };
function setAuto(v) { if (!v && showing) endShow(false); if (auto === v) return; auto = v; if (v) { if (AIM[aim]?.car && !fly) getIn(); } else getOut(); goLabels(); if (!v) goal = null; tell(); }
function findWay() {
  const a = AIM[aim]; way = a.car ? carWay(a.field) : route(a.field, pos.x, pos.z); wayAt.copy(pos); if (!way) { $('ntext').textContent = ''; $('nturn').textContent = t('noway'); $('tarr').style.display = 'none'; markGoal(null); $('mapl').setAttribute('points', ''); arrows.visible = pin.visible = false; $('ngo').hidden = true; return; }
  const L = way.line, there = way.length < nearNow(), g = a.goals[way.goal]; if (there) setAuto(false); $('ngo').hidden = there; if (there && !fly && arrived !== aim) { arrived = aim; if (aim === 'yard') { say(t('roundin'), 3500); setTimeout(() => { if (aim !== 'yard' || arrived !== 'yard') return; if (fly) arrived = null; else startRound(); }, window.__quick ? 0 : 1800); } else if (aim === 'waste') openSort(aim); else if (aim === 'charge') openCharge(AIM.charge.at ?? way.goal); else if (aim === 'guest') openPark(); } else if (way.length > a.near+12) arrived = null;
  $('ntext').textContent = there ? aim === 'yard' ? t('check') : aim === 'guest' ? t('guestpay') : '' : t(fly ? 'minsfly' : a.car ? 'minscar' : 'mins', way.length < 1000 ? Math.round(way.length/5)*5+' m' : (way.length/1000).toFixed(1).replace('.', en ? '.' : ',')+' km', Math.max(1, Math.round(way.length/(fly ? 800 : a.car ? 400 : 80)))); tell();
  // arrows sit at fixed distances from the goal, so they stay still while you walk
  let n = 0, rest = way.length; const e = new THREE.Euler(), o = _m; for (let i = 1; i < L.length && n < 160; i++) { const A = L[i-1], B = L[i], d = Math.hypot(B[0]-A[0], B[1]-A[1]); for (let r = Math.floor(rest/1.5)*1.5; r > rest-d && n < 160; r -= 1.5) { const s = (rest-r)/d; if (way.length-r < 1.2 || r < .8) continue; const x = A[0]+(B[0]-A[0])*s, z = A[1]+(B[1]-A[1])*s, dx = (B[0]-A[0])/d, dz = (B[1]-A[1])/d, y = Math.max(ground(x, z), ground(x+dx*.4, z+dz*.4), ground(x-dx*.4, z-dz*.4))+.07; o.compose(_p.set(x, y, z), _q.setFromEuler(e.set(0, Math.atan2(-dx, -dz), 0)), _s.set(1, 1, 1)); arrows.setMatrixAt(n++, o); } rest -= d; }
  arrows.count = n; arrows.instanceMatrix.needsUpdate = true; arrows.visible = n > 0 && !there; pin.position.set(g[0], ground(g[0], g[1])+(aim === 'yard' ? 3 : 1.7), g[1]); pin.visible = true; if (!showing) mapLine(L); if (!picked) markGoal(g); if (round) roundCard();
}
// the next turn on the route: where the direction over five metres changes by more than 38 degrees
function nextTurn(L) {
  const P = []; let rest = 0; for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i][0]-L[i-1][0], L[i][1]-L[i-1][1]); for (; rest < d; rest++) P.push([L[i-1][0]+(L[i][0]-L[i-1][0])*rest/d, L[i-1][1]+(L[i][1]-L[i-1][1])*rest/d]); rest -= d; }
  const n = P.length-1, h = (a, b) => Math.atan2(P[b][0]-P[a][0], P[a][1]-P[b][1]), bend = i => { const d = h(i, Math.min(n, i+5))-h(Math.max(0, i-5), i); return Math.atan2(Math.sin(d), Math.cos(d)); };
  for (let i = 2; i < n-3; i++) { let b = bend(i); if (Math.abs(b) < .66) continue; let at = i; for (let j = i+1; j < Math.min(n-3, i+6); j++) { const c = bend(j); if (c*b > 0 && Math.abs(c) > Math.abs(b)) { b = c; at = j; } } return { d: at, right: b > 0 }; }
  return null;
}
function tell() {
  if (!aim || !way) return; if (round) return roundCard(); const L = way.line, A = $('tarr'), N = $('nturn'), set = (k, a, d) => { A.style.display = ''; A.style.transform = `rotate(${a}deg)`; const s = d > 7 ? t('inm', t(k), Math.round(d/5)*5) : t(k); if (N.textContent !== s) N.textContent = s; };
  if (way.length < nearNow()) { set('arrived', 0, 0); A.style.display = 'none'; return; }
  let k = 1; while (k < L.length-1 && Math.hypot(L[k][0]-pos.x, L[k][1]-pos.z) < 3) k++; const o = Math.atan2(-(L[k][0]-pos.x), -(L[k][1]-pos.z))-yaw; if (!auto && Math.cos(o) < -.35) return set('back', 180, 0);
  const n = nextTurn(L); if (n) set(n.right ? 'right' : 'left', n.right ? 90 : -90, n.d); else set('ahead', 0, 0);
}
// ---------- the tour of the recycling station: stops at every container and tells what it is for ----------
let round = null;
function startRound() {
  const S = station.stops.slice(), o = []; let p = ENTRY; while (S.length) { let b = 0, bd = 1e9; S.forEach((s, i) => { const d = Math.hypot(s.at[0]-p[0], s.at[1]-p[1]); if (d < bd) { bd = d; b = i; } }); p = S[b].at; o.push(S.splice(b, 1)[0]); }
  // take out crossings, so that nobody walks back and forth
  const D = (a, b) => Math.hypot(a.at[0]-b.at[0], a.at[1]-b.at[1]); for (let n = 0; n < 30; n++) { let ok = true; for (let i = 0; i < o.length-2; i++) for (let j = i+1; j < o.length; j++) { const A = i ? D(o[i-1], o[i]) : 0, B = j+1 < o.length ? D(o[j], o[j+1]) : 0, C = i ? D(o[i-1], o[j]) : 0, E = j+1 < o.length ? D(o[i], o[j+1]) : 0; if (C+E < A+B-.01) { o.splice(i, j-i+1, ...o.slice(i, j+1).reverse()); ok = false; } } if (ok) break; }
  if (Math.hypot(o[0].at[0]-pos.x, o[0].at[1]-pos.z) > Math.hypot(o.at(-1).at[0]-pos.x, o.at(-1).at[1]-pos.z)) o.reverse();
  if (aim) setAim(aim); if (fly) setFly(false); closeSort(); openMenu(false); $('hint').hidden = true; round = { S: o, i: -1, wait: 0, pause: false }; aim = 'round'; $('tour').hidden = false; $('nrow').hidden = false; document.documentElement.classList.add('touring'); stopAt(0);
}
function stopAt(i) { const r = round; if (!r) return; if (i >= r.S.length) { setAim(aim); say(t('roundend'), 9000); return openSort('yard'); } r.i = Math.max(0, i); const s = r.S[r.i], at = near(...s.at); r.wait = 0; AIM.round = { near: .9, goals: [at], field: field([at], 9000) }; arrived = null; findWay(); if (way) { if (way.length >= .9) setAuto(true); } else { pos.set(at[0], ground(...at)+eye, at[1]); findWay(); } roundCard(); }
function roundCard() { const r = round, s = r.S[r.i], N = $('nturn'), k = r.i+' '+en; $('tarr').style.display = 'none'; if (N.dataset.k !== k || !N.firstElementChild) { N.dataset.k = k; N.textContent = ''; const q = document.createElement('i'); q.className = 'sw'; q.style.background = groupColor(s.name); N.append(q, en ? s.name+' ('+STATION_EN[STATION.indexOf(s.name)].toLowerCase()+')' : s.name); } $('ntext').textContent = ABOUT[s.name][en ? 1 : 0]; $('nname').textContent = t('nof', r.i+1, r.S.length); $('ngo').hidden = true; arrows.visible = pin.visible = false; $('npause').textContent = t(r.pause ? 'resume' : 'pause'); }
// at a stop: turn to the board, wait long enough to read, go on. Walking oneself puts the tour on hold
function roundTick(dt) { const r = round, s = r.S[r.i]; if (keys.f|keys.b|keys.l|keys.r || stick.x || stick.y) { if (!r.pause) { r.pause = true; roundCard(); } return; } if (auto) return; if (performance.now()-looked > 1500 && !r.pause) { const dx = s.look[0]-pos.x, dz = s.look[1]-pos.z; let d = Math.atan2(-dx, -dz)-yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d*(1-Math.exp(-dt*3.5)); pitch += (Math.atan2(s.y-eye, Math.hypot(dx, dz))-pitch)*(1-Math.exp(-dt*3)); } if (r.pause) return; r.wait += dt; if (r.wait > 2.6+ABOUT[s.name][en ? 1 : 0].length*.045) stopAt(r.i+1); }
$('nprev').onclick = () => { round.pause = false; setAuto(false); stopAt(round.i-1); }; $('nnext').onclick = () => { round.pause = false; setAuto(false); stopAt(round.i+1); };
$('npause').onclick = () => { const r = round; r.pause = !r.pause; if (r.pause) { setAuto(false); roundCard(); } else stopAt(r.i); }; $('nround').onclick = () => { openMenu(false); const [x, z] = near(...ENTRY); if (Math.hypot(pos.x-x, pos.z-z) > 45) { pos.set(x, ground(x, z)+eye, z); lastA = [9, 9]; } startRound(); };
function guide(t) { if (!aim) return; if (t-wayT > 300) { wayT = t; if (Math.hypot(pos.x-wayAt.x, pos.z-wayAt.z) > .7) findWay(); else tell(); } if (way && !round) { const d = pin.position.distanceTo(cam.position), h = Math.max(.6, d*.055); pin.visible = d > 3.5; pin.scale.set(h*.8, h, 1); } }
// ---------- driving: the car follows the line, the picture is seen from behind it ----------
let car = null, carM = null, carBeam = null;
const nearNow = () => car?.on ? .6 : AIM[aim].near;
function carWay(F) { if (car?.on) { const P = car.r.path; return { goal: car.r.goal, line: [[pos.x, pos.z], ...P.slice(Math.min(P.length-1, car.i+1))], length: car.r.len-car.s }; } const r = driveRoute(F, pos.x, pos.z); if (!r) return null; return { goal: r.goal, line: [[pos.x, pos.z], ...r.path], length: Math.hypot(r.path[0][0]-pos.x, r.path[0][1]-pos.z)+r.len, r }; }
function carMesh() { if (carM) return; carM = new THREE.Group(); const l = libs.find(l => l.n === 'Car_suv'); if (l?.sets[0]) for (const m of l.sets[0]) { const c = new THREE.InstancedMesh(m.geometry, m.material, 1); c.frustumCulled = false; c.renderOrder = m.renderOrder; c.setMatrixAt(0, new THREE.Matrix4()); carM.add(c); }
  const spot = (w, d, stops) => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([a, b]) => g.addColorStop(a, b)); q.fillStyle = g; q.fillRect(0, 0, 64, 64); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); carM.add(m); return m; };
  const s = spot(5.6, 3, [[0, 'rgba(0,0,0,.75)'], [.6, 'rgba(0,0,0,.5)'], [1, 'rgba(0,0,0,0)']]); s.position.y = .05; s.renderOrder = 1; carBeam = spot(15, 7, [[0, 'rgba(255,236,200,.5)'], [.5, 'rgba(255,236,200,.2)'], [1, 'rgba(255,236,200,0)']]); carBeam.material.blending = THREE.AdditiveBlending; carBeam.position.set(9.5, .09, 0); carBeam.renderOrder = 1; scene.add(carM); }
function carAt(s) { const { path: P, S } = car.r; let i = car.i || 0; while (i < P.length-2 && S[i+1] < s) i++; while (i > 0 && S[i] > s) i--; const u = clamp((s-S[i])/Math.max(1e-6, S[i+1]-S[i]), 0, 1), B = P[i+1] || P[i]; return [P[i][0]+(B[0]-P[i][0])*u, P[i][1]+(B[1]-P[i][1])*u, i]; }
function getIn() { const r = way?.r; if (!r || r.path.length < 2) return; carMesh(); if (Math.hypot(r.path[0][0]-pos.x, r.path[0][1]-pos.z) > 12) say(t('incar'), 4000); car = { on: true, r, s: 0, v: 0, i: 0 }; goal = null; vel.set(0, 0); placeCar(); yaw = car.h; carM.visible = true; driveOn(0); }
function placeCar() { const [x, z, i] = carAt(car.s), a = carAt(Math.max(0, car.s-1.5)), b = carAt(Math.min(car.r.len, car.s+1.5)); car.i = i; car.x = x; car.z = z; car.h = Math.atan2(-(b[0]-a[0]), -(b[1]-a[1])); const fx = -Math.sin(car.h), fz = -Math.cos(car.h), y0 = ground(x-fx*1.35, z-fz*1.35), y1 = ground(x+fx*1.35, z+fz*1.35), y = (y0+y1)/2; car.y = car.y == null ? y : car.y+(y-car.y)*.35; carM.position.set(x, car.y, z); carM.rotation.set(0, car.h+Math.PI/2, Math.atan2(y1-y0, 2.7), 'YXZ'); carBeam.visible = U.uNight.value > .3; }
function driveOn(dt) { const r = car.r; const want = r.v[car.i]; car.v = Math.max(.5, car.v+clamp(want-car.v, -4*dt, 2.2*dt)); car.s = Math.min(r.len, car.s+car.v*dt); placeCar(); pos.set(car.x, car.y+eye, car.z);
  if (performance.now()-looked > 1500) { let d = car.h-yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d*(1-Math.exp(-dt*2.4)); pitch += (-.14-pitch)*(1-Math.exp(-dt*2)); }
  cam.position.set(car.x+Math.sin(yaw)*6.6, car.y+2.7-Math.min(0, pitch+.14)*5, car.z+Math.cos(yaw)*6.6); cam.rotation.set(pitch, yaw, 0); if (car.s >= r.len-.4) findWay(); }
// out on the side of the pavement, or on the other side if there is no room
function getOut() { if (!car?.on) return; car.on = false; const rx = Math.cos(car.h), rz = -Math.sin(car.h); const k = [2, -2, 2.6, -2.6].find(k => free(car.x+rx*k, car.z+rz*k)), [x, z] = k ? [car.x+rx*k, car.z+rz*k] : near(car.x, car.z); pos.set(x, ground(x, z)+eye, z); pitch = -.05; wayAt.set(1e9, 0, 0); lastA = [9, 9]; }
function follow(dt) {
  if (!way) return setAuto(false); const L = way.line; let i = 1, q = [pos.x, pos.z], best = 1e9;
  for (let k = 1; k < Math.min(L.length, 8); k++) { const A = L[k-1], B = L[k], l = Math.max(1e-6, (B[0]-A[0])**2+(B[1]-A[1])**2), s = clamp(((pos.x-A[0])*(B[0]-A[0])+(pos.z-A[1])*(B[1]-A[1]))/l, 0, 1), x = A[0]+(B[0]-A[0])*s, z = A[1]+(B[1]-A[1])*s, d = Math.hypot(x-pos.x, z-pos.z); if (d < best-.01) { best = d; i = k; q = [x, z]; } }
  const ahead = need => { let a = q; for (let k = i; k < L.length; k++) { const d = Math.hypot(L[k][0]-a[0], L[k][1]-a[1]); if (d >= need) return [a[0]+(L[k][0]-a[0])*need/d, a[1]+(L[k][1]-a[1])*need/d]; need -= d; a = L[k]; } return a; };
  // aim as far ahead as one can walk in a straight line, so that corners are not cut
  const clear = p => { const d = Math.hypot(p[0]-pos.x, p[1]-pos.z), n = Math.ceil(d/.1); for (let k = 1; k <= n; k++) if (!free(pos.x+(p[0]-pos.x)*k/n, pos.z+(p[1]-pos.z)*k/n)) return false; return true; };
  let p; if (fly) p = ahead(9); else for (const n of [2.4, 1.6, 1, .6, .35]) { p = ahead(n); if (clear(p)) break; }
  goal = { x: p[0], z: p[1] }; const far = ahead(fly ? 22 : 3);
  if (performance.now()-looked > 1500) { let d = Math.atan2(-(far[0]-pos.x), -(far[1]-pos.z))-yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d*(1-Math.exp(-dt*(fly ? 1.6 : 2.5))); pitch += ((fly ? -.42 : -.08)-pitch)*(1-Math.exp(-dt*1.5)); }
}
for (const k in AIM) $(AIM[k].id).onclick = e => { setAim(k); e.currentTarget.blur(); }; $('ncharge').onclick = () => { if (aim === 'charge') setAim('charge'); else chargeTo(null); }; $('nstat').onclick = () => openCharge(); $('nprule').onclick = openPark; $('nguest').onclick = () => { if (aim === 'guest') setAim('guest'); else guestTo(0); }; $('nauto').onclick = () => { $('nauto').blur(); if (auto) return setAuto(false); if (fly) setFly(false); findWay(); setAuto(true); }; $('nfly').onclick = () => { $('nfly').blur(); if (!fly) setFly(true); findWay(); setAuto(true); };
$('nend').onclick = () => { if (aim) setAim(aim); };
const small = matchMedia('(max-width:720px),(max-height:560px),(pointer:coarse)'), layout = () => { document.documentElement.classList.toggle('m', small.matches); if (!$('map').classList.contains('show')) setMap(mv.k, mv.x, mv.y); }; small.addEventListener('change', layout); addEventListener('resize', layout); layout();
// phone: no pull to refresh, page bounce, pinch zoom or swipe back that starts on the picture or the joystick. The list and the time slider still move.
document.addEventListener('touchmove', e => { if (small.matches && e.cancelable && !e.target.closest?.('#menu, input, #src, #sort, #charge')) e.preventDefault(); }, { passive: false });
for (const el of [pad, canvas]) el.addEventListener('touchstart', e => { if (small.matches && e.cancelable) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());

// ---------- start where the person stands. The position stays in the browser ----------
const canPlace = 'geolocation' in navigator && window.top === window.self && isSecureContext; $('nhere').hidden = !canPlace;
const say = (s, ms = 7000) => { $('say').textContent = s; $('say').hidden = false; clearTimeout(say.t); say.t = setTimeout(() => $('say').hidden = true, ms); };
function toModel(lon, lat) { const a = (lon-10.35819809966586)*1e4, b = (lat-55.396776039565765)*1e4; return [a*6.3161616305+b*.8367266889, -(-a*.4761600582+b*11.0982291734)]; }
// first: asked for when the page opens. Someone who is somewhere else then starts in the park.
function here(first = false) { openMenu(false); say(t('finding')); navigator.geolocation.getCurrentPosition(p => { const [x, z] = toModel(p.coords.longitude, p.coords.latitude), [X, Z] = near(x, z), a = Math.round(p.coords.accuracy);
    if (!free(X, Z)) { const d = Math.hypot(x-50, z-80); const far = t('faraway', d < 1000 ? Math.round(d/50)*50+' m' : (d/1000).toFixed(d < 1e4 ? 1 : 0).replace('.', en ? '.' : ',')+' km'); if (first === true) { setAuto(false); go(PLACES.find(p => p[0] === 'park')); lastA = [9, 9]; if (aim) findWay(); return say(t('outpark', far), 11000); } return say(t('outside', far)); }
    if (fly) setFly(false); setAuto(false); goal = null; vel.set(0, 0); pos.set(X, ground(X, Z)+eye, Z); lastA = [9, 9]; if (aim) findWay(); say(t('youhere', a)); },
  e => say(t(e.code === 1 ? 'denied' : 'notfound')), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); }
$('nhere').onclick = () => { $('nhere').blur(); here(); }; $('askyes').onclick = () => { $('ask').hidden = true; here(true); }; $('askno').onclick = () => { $('ask').hidden = true; };
// ---------- help with sorting, opens by itself on arrival ----------
let arrived = null;
let sorting = null; function openSort(k) { if (locked) document.exitPointerLock(); openMenu(false); if ($('map').classList.contains('big')) bigMap(false); sorting = k; const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }, yard = k === 'yard', L = $('sortb'); L.textContent = ''; $('sortq').value = ''; $('sorta').textContent = '';
  if (yard) { L.append(el('b', '', t('yardlist'))); const u = el('ul'); STATION.forEach((n, i) => { const l = el('li'), w = el('span', '', n), q = el('i', 'sw'); q.style.background = groupColor(n); if (en) w.append(el('small', '', STATION_EN[i])); l.append(q, w); u.append(l); }); L.append(u); }
  else for (const [id, c, yes, no] of BINS) { const d = el('div', 'bin'); d.style.setProperty('--c', bands(c)); d.append(el('b', '', en ? NAMES[id]+' ('+BIN_EN[id][0].toLowerCase()+')' : NAMES[id]), el('span', '', en ? BIN_EN[id][1] : yes), el('i', '', t('notin', en ? BIN_EN[id][2] : no))); L.append(d); }
  $('sorts').innerHTML = t(yard ? 'signs' : 'label')+t('source')+'<a href="https://www.odenserenovation.dk/sorteringsguide/" target="_blank" rel="noopener">'+t('guide')+'</a>.'; $('sort').hidden = false; $('sort').scrollTop = 0; }
const closeSort = () => { $('charge').hidden = true; $('chargeb').textContent = ''; $('sort').hidden = true; $('sortq').blur(); };
$('sortx').onclick = $('chargex').onclick = closeSort;
// ---------- charging points: the three places, and the operator's own page for each post, shown live ----------
let chargeAt = 0, panel = '';
function chargeTo(i) { if (aim === 'charge') setAim('charge'); const c = AIM.charge; c.at = i; c.goals = i == null ? null : [near(...stand(CHARGE[i]))]; c.field = null; setAim('charge'); }
function guestTo(i) { if (aim === 'guest') setAim('guest'); const c = AIM.guest; c.at = i; c.goals = i ? [PARKS[i].at] : null; c.field = null; setAim('guest'); }
function openPark() { if (locked) document.exitPointerLock(); openMenu(false); closeSort(); if ($('map').classList.contains('big')) bigMap(false); panel = 'park'; const E = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x) e.textContent = x; return e; }, B = $('chargeb'), u = E('ul', 'rules');
  $('charget').textContent = t('guest'); for (const k of ['pr1', 'pr2', 'pr3', 'pr4', 'pr5']) u.append(E('li', '', t(k))); B.append(u);
  PARKS.forEach((p, i) => { if (i === 1) B.append(E('h3', '', t('pfull')), E('p', 'd', t('pfulld'))); const d = E('div', 'post'), h = E('div', 'ph'), w = E('div', 'pb'), a = E('a', '', t('gmaps')); a.href = 'https://www.google.com/maps/dir/?api=1&destination='+p.ll; a.target = '_blank'; a.rel = 'noopener noreferrer'; h.append(E('b', '', p.n), E('span', '', i ? t('pfar', p.far) : '')); d.append(h, E('p', 'd', t('pfact', p.spaces)+' '+(p.kr ? t('pprice', ...p.kr) : t('pnoprice')))); if (p.at && Math.hypot(pos.x-p.at[0], pos.z-p.at[1]) > 15) { const b = E('button', 'y', t('drive')); b.onclick = () => guestTo(i); w.append(b); } w.append(a); d.append(w); B.append(d); });
  $('charges').innerHTML = t('psource'); $('charge').hidden = false; $('charge').scrollTop = 0; }
function openCharge(i) { if (locked) document.exitPointerLock(); openMenu(false); closeSort(); if ($('map').classList.contains('big')) bigMap(false); const E = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x) e.textContent = x; return e; }, far = c => Math.hypot(pos.x-c.at[0], pos.z-c.at[1]), own = window.top === window.self;
  const order = CHARGE.map((c, k) => k).sort((a, b) => far(CHARGE[a])-far(CHARGE[b])); chargeAt = i ?? order[0]; panel = 'charge'; $('charget').textContent = t('charget'); const B = $('chargeb'), tabs = E('div', 'tabs'); B.textContent = '';
  for (const k of order) { const b = E('button', 'g', CHARGE[k].n[en ? 1 : 0]); b.append(E('small', '', Math.round(far(CHARGE[k])/10)*10+' m')); b.setAttribute('aria-pressed', k === chargeAt); b.onclick = () => openCharge(k); tabs.append(b); }
  const c = CHARGE[chargeAt], go = E('button', 'y wide', t('drive')); go.onclick = () => chargeTo(chargeAt); B.append(tabs, E('p', 'd', t('outlets', c.ids.length*2))); if (far(c) > 12) B.append(go);
  for (const id of c.ids) { const d = E('div', 'post'), h = E('div', 'ph'), a = E('a', '', t('openpost')); a.href = live(id); a.target = '_blank'; a.rel = 'noopener noreferrer'; h.append(E('b', '', t('post', id)), a); d.append(h); if (own) { const w = E('div', 'crop'), f = E('iframe'); f.title = t('post', id); f.tabIndex = -1; f.referrerPolicy = 'no-referrer'; f.setAttribute('sandbox', 'allow-scripts allow-same-origin'); f.scrolling = 'no'; f.src = live(id); w.append(f); d.append(w); } B.append(d); }
  $('charges').textContent = t(own ? 'chargenote' : 'chargelink'); $('charge').hidden = false; $('charge').scrollTop = 0; }
$('charge').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') closeSort(); }); $('nsort').onclick = e => { e.currentTarget.blur(); openSort(aim === 'yard' ? 'yard' : 'waste'); };
$('sortq').oninput = () => { const v = $('sortq').value, r = find(v), A = $('sorta'); A.textContent = ''; for (const x of r) { const p = document.createElement('p'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = name(x, en); s.textContent = answer(x, en); const c = itemColor(x); if (c) { const q = document.createElement('i'); q.className = 'sw'; q.style.background = c; s.prepend(q); } p.append(b, s); A.append(p); } if (!r.length && v.trim().length > 1) { const p = document.createElement('p'); p.textContent = t('unknown'); A.append(p); } };
$('sort').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') closeSort(); });
// ---------- a link to exactly this spot, larger text, language, low graphics ----------
const spotHash = () => '#x='+pos.x.toFixed(1)+'&z='+pos.z.toFixed(1)+'&v='+Math.round(yaw/D2R)+'&p='+Math.round(pitch/D2R)+(fly ? '&h='+pos.y.toFixed(0) : '')+(ownTime ? '&t='+hour.toFixed(2) : '');
function goHash(H) { const h = new URLSearchParams(H.slice(1)), n = (k, a, b, d) => { const v = parseFloat(h.get(k)); return Number.isFinite(v) ? clamp(v, a, b) : d; }, X = n('x', -420, 520, null), Z = n('z', -330, 480, null); if (X == null || Z == null) return false; const up = n('h', 2, 260, null), [x, z] = up == null ? near(X, Z) : [X, Z]; if (up == null && !free(x, z)) return false; if (fly !== (up != null)) setFly(up != null); pos.set(x, up ?? ground(x, z)+eye, z); yaw = n('v', -1e5, 1e5, 0)*D2R; pitch = n('p', -80, 80, 0)*D2R; vel.set(0, 0); goal = null; const T = n('t', 0, 23.99, null); if (T != null) { ownTime = true; dayBtn(''); setHour(T); } lastA = [9, 9]; cam.position.copy(pos); cam.rotation.set(pitch, yaw, 0); return true; }
addEventListener('hashchange', () => { setAuto(false); if (goHash(location.hash) && aim) findWay(); });
$('nshare').onclick = async () => { const own = window.top === window.self && location.protocol === 'https:', url = (own ? location.origin+location.pathname : 'https://hoblitdk.github.io/gartnerbyen/')+spotHash(); openMenu(false); if (phone && navigator.share) { try { return await navigator.share({ title: t('title'), url }); } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(url); say(t('copied')); } catch { say(t('copyself'), 3e4); const i = document.createElement('input'); i.readOnly = true; i.value = url; $('say').append(i); i.select(); } };
$('nbig').onclick = () => { const v = !document.documentElement.classList.contains('bigtext'); bigText(v); store.set('big', v ? '1' : '0'); }; const bigText = v => { document.documentElement.classList.toggle('bigtext', v); $('nbig').setAttribute('aria-pressed', v); };
$('nlow').setAttribute('aria-pressed', low); $('nlow').onclick = () => { store.set('low', low ? '0' : '1'); try { sessionStorage.setItem('spot', spotHash()); } catch {} location.reload(); };
function words() { paint(); listPlaces(); document.title = t('title'); label($('fly'), fly ? 'land' : 'fly', fly ? 'walk' : 'fly'); goLabels(); foldKeys($('keys').classList.contains('min')); pick(picked); if (aim) { if (aim === 'spot') { const p = PLACES.find(p => p[1] === AIM.spot.name || EN_PLACE[p[0]] === AIM.spot.name); if (p) AIM.spot.name = placeName(p); } $('nname').textContent = aimName(); findWay(); } if (!$('charge').hidden) panel === 'park' ? openPark() : openCharge(chargeAt); if (!$('sort').hidden) openSort(sorting); }
$('nlang').onclick = () => { setEn(!en); words(); filter(); };
bigText(store.get('big') === '1'); words(); foldKeys(store.get('keys') === 'min'); $('hint').hidden = false;
async function askPlace() { if (!canPlace || !matchMedia('(pointer:coarse)').matches || location.hash || back) return; let st = 'prompt'; try { st = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch {} if (st === 'granted') here(true); else if (st === 'prompt') { $('ask').hidden = false; $('hint').hidden = true; } }
// ---------- lake mirror ----------
let mir, wl = -.42; const mc = new THREE.PerspectiveCamera(), refl = new THREE.Matrix4();
function mirror(w, h) {
  const d = Math.hypot(cam.position.x+52, cam.position.z+118); U.uHasMir.value = 0; if (low || d > 190 || cam.position.y < wl) return; if (!water.some(m => fr2.intersectsObject(m))) return;
  const s = phone ? .4 : .6; if (!mir) { mir = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); U.uMirror.value = mir.texture; } mir.setSize(Math.round(w*s), Math.round(h*s));
  refl.set(1, 0, 0, 0, 0, -1, 0, 2*wl, 0, 0, 1, 0, 0, 0, 0, 1); mc.projectionMatrix.copy(cam.projectionMatrix); mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mc.matrixAutoUpdate = false; mc.matrixWorldAutoUpdate = false; mc.matrixWorld.multiplyMatrices(refl, cam.matrixWorld); mc.matrixWorldInverse.copy(mc.matrixWorld).invert(); U.uMirM.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse);
  for (const m of water) m.visible = false; if (grass) grass.visible = false; U.uClip.value = wl+.02; const cy = U.uCam.value.y; U.uCam.value.y = 2*wl-cy; R.setRenderTarget(mir); R.clear(); R.render(scene, mc); R.setRenderTarget(null); U.uCam.value.y = cy; U.uClip.value = -999; for (const m of water) m.visible = true; if (grass) grass.visible = true; U.uHasMir.value = 1;
}
const fr2 = new THREE.Frustum(); let grass;
function buildGrass() { const n = Math.ceil(Q.grass/.085), a = []; for (let z = -n; z < n; z++) for (let x = -n; x < n; x++) if (x*x+z*z < n*n) a.push(x, z); const g = new THREE.InstancedBufferGeometry(), v = []; for (const [x, l] of [[-.03, .8], [.0, 1], [.028, .7]]) v.push(x-.006, 0, 0, x+.006, 0, 0, x*1.5, l, 0); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(a), 2)); g.instanceCount = a.length/2; grass = new THREE.Mesh(g, mk(S.grassV, S.grassF)); grass.frustumCulled = false; scene.add(grass); }
// ---------- picture loop ----------
let scale = 1, slow = 0, fast = 0, last = 0, W = 0, HH = 0, frames = 0;
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, Q.dpr)*scale; if (W === w && HH === h && size.d === d) return; W = w; HH = h; size.d = d; R.setPixelRatio(d); R.setSize(w, h, false); cam.aspect = w/h; cam.updateProjectionMatrix(); lastA = [9, 9]; }
function draw() {
  size(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); chooseMain(); shadows(); fr2.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); if (grass) grass.visible = cam.position.y < 12; R.info.reset(); mirror(W*size.d, HH*size.d); R.setRenderTarget(null); R.render(scene, cam);
}
function loop(t) {
  requestAnimationFrame(loop); const ms = t-last, dt = Math.min(ms/1000, .1); last = t; if (document.hidden) return; U.uTime.value = t/1000; walk(dt); draw(); frames++;
  if (frames > 40 && ms < 400) { if (ms > 27) { slow++; fast = 0; } else { fast++; slow = Math.max(0, slow-1); } if (slow > 30 && scale <= .55 && Q.lod > 16) { Q.lod *= .6; Q.plants *= .7; Q.things *= .7; if (grass) grass.geometry.instanceCount >>= 1; lastA = [9, 9]; slow = 0; } if (slow > 30 && scale > .5) { scale = Math.max(.5, scale*.84); slow = 0; } if (fast > 600 && scale < 1) { scale = Math.min(1, scale*1.1); fast = 0; } }
  guide(t); const px = (pos.x-MO[0])/MX*100, py = (pos.z-MO[1])/MZ*100; $('me').style.cssText = `left:${px}%;top:${py}%;transform:translate(-50%,-50%) rotate(${-yaw}rad) scale(${1/mv.k})`;
}
const rest = () => new Promise(r => setTimeout(r, 0));
// light from the lamps in the west, drawn from above, 2 points per metre
function lampMap(L) { const c = new OffscreenCanvas(360, 610), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 360, 610); x.globalCompositeOperation = 'lighter'; for (const [X, Z, r] of L) { const u = (X+310)*2, v = (Z+265)*2, w = r*2, g = x.createRadialGradient(u, v, 0, u, v, w); g.addColorStop(0, 'rgb(190,190,190)'); g.addColorStop(.3, 'rgb(120,120,120)'); g.addColorStop(.65, 'rgb(40,40,40)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(u-w, v-w, 2*w, 2*w); }
  const t = new THREE.DataTexture(new Uint8Array(x.getImageData(0, 0, 360, 610).data.buffer), 360, 610); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
// the map data has old buildings in the recycling yard that the aerial photo does not show
function clearYard(g) { const p = g.attributes.position, I = g.index.array, o = []; for (let i = 0; i < I.length; i += 3) { let all = true, high = false; for (let k = 0; k < 3; k++) { const v = I[i+k], x = p.getX(v), z = p.getZ(v); if (!inside(x, z, OUTLINE)) { all = false; break; } if (p.getY(v) > ground(x, z)+.3) high = true; } if (!(all && high)) o.push(I[i], I[i+1], I[i+2]); } g.setIndex(new THREE.BufferAttribute(new I.constructor(o), 1)); }
let back = '', labels = null;
async function start() {
  const names = Object.keys(SIZE), F = Object.fromEntries(await Promise.all(names.map(async n => [n, await get(n)]))); await MeshoptDecoder.ready;
  step(L2('Bygger husene', 'Building the houses'), .87); await rest(); M = JSON.parse(new TextDecoder().decode(F['model.json'])); BUF = { near: F['near.bin'], town: F['town.bin'] };
  const [a, b, c, l, g, la, g2] = await Promise.all([bitmap(F['near1.webp'], 'image/webp'), bitmap(F['near2.webp'], 'image/webp'), bitmap(F['far.webp'], 'image/webp'), bitmap(F['leaves.webp'], 'image/webp'), bitmap(F['ground.png'], 'image/png'), bitmap(F['lamps.png'], 'image/png'), bitmap(F['ground2.png'], 'image/png')]);
  U.uNear.value = layers([a, b], 1024, 4, M.hi.length, Q.tex); await rest(); U.uFar.value = layers([c], 512, 8, M.lo.length, Q.tex); U.uLeaf.value = layers([l], 512, 4, M.leaf.length, Q.tex); step(L2('Bygger husene', 'Building the houses'), .91); await rest();
  const x = new OffscreenCanvas(GX, GZ).getContext('2d', { willReadFrequently: true }); x.drawImage(g, 0, 0); G = x.getImageData(0, 0, GX, GZ).data; const x2 = new OffscreenCanvas(720, 1220).getContext('2d', { willReadFrequently: true }); x2.drawImage(g2, 0, 0); G2 = x2.getImageData(0, 0, 720, 1220).data;
  const gt = new THREE.DataTexture(new Uint8Array(G.buffer), GX, GZ); gt.minFilter = gt.magFilter = THREE.NearestFilter; gt.needsUpdate = true; U.uGround.value = gt; const gt2 = new THREE.DataTexture(new Uint8Array(G2.buffer), 720, 1220); gt2.minFilter = gt2.magFilter = THREE.NearestFilter; gt2.needsUpdate = true; U.uGround2.value = gt2;
  const lt = new THREE.Texture(la); lt.flipY = false; lt.colorSpace = THREE.NoColorSpace; lt.generateMipmaps = false; lt.minFilter = THREE.LinearFilter; lt.needsUpdate = true; U.uLamp.value = lt;
  const [nx, ny, nz] = M.sky.n, sk = new Uint8Array(nx*ny*nz*4); MeshoptDecoder.decodeVertexBuffer(sk, nx*ny*nz, 4, BUF.near.subarray(M.sky.at[0], M.sky.at[0]+M.sky.at[1])); const zz = new Uint8Array(sk.length); for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) zz.set(sk.subarray((y*nz+z)*nx*4, (y*nz+z+1)*nx*4), (z*ny+y)*nx*4);
  const t3 = new THREE.Data3DTexture(zz, nx, ny, nz); t3.format = THREE.RGBAFormat; t3.minFilter = t3.magFilter = THREE.LinearFilter; t3.unpackAlignment = 1; t3.needsUpdate = true; U.uSky.value = t3;
  let k = 0; for (const s of M.static) { const m = new THREE.Mesh(geo(s, s.g, s.a, s.b), s.g === 'town' && s.c === 'o' ? townMat() : /^street-[12]_1$/.test(s.n) && s.c === 'o' ? townMat('h') : MAT[s.c]); if (s.g === 'town' && s.c === 'o' && s.a[0] < -150 && s.b[0] > -236 && s.a[2] < -160 && s.b[2] > -249) clearYard(m.geometry); m.matrixAutoUpdate = false; m.userData = { c: s.c, g: s.g }; if (s.c === 'g') m.renderOrder = 3; main.add(m); statics.push(m); if (s.c === 'w') { water.push(m); } if (++k%60 === 0) await rest(); }
  step(L2('Planter træerne', 'Planting the trees'), .95); await rest(); const J = n => JSON.parse(new TextDecoder().decode(F[n])), yard = J('yard.json'), paths = J('paths.json'), west = plantWest(M.lib, ground, (x, z) => { const k = cell2(x, z); return k >= 0 && (G2[k+2]&4) > 0; }, free, block, paths, yard); U.uLamp2.value = lampMap(west.lamps); for (const [n, v] of Object.entries(M.lib)) buildLib(n, v); BUF = {}; const wayAt2 = (x, z, r) => paths.some(P => { for (let i = 2; i < P.length; i += 2) { const X = P[i]-P[i-2], Z = P[i+1]-P[i-1], t = clamp(((x-P[i-2])*X+(z-P[i-1])*Z)/(X*X+Z*Z || 1), 0, 1); if (Math.hypot(x-P[i-2]-X*t, z-P[i-1]-Z*t) < r) return true; } return false; }); posts = buildCharge(THREE, ground); scene.add(posts.group); station = buildStation(ground, block, townMat('y'), yard, (x, z, w) => free(x, z) && !wayAt2(x, z, w/2+1) && Math.hypot(x+160, z-2.8) > 3); scene.add(station.boards); labels = binLabels(M.lib); scene.add(labels.mesh); main.add(station.mesh); statics.push(station.mesh); scene.add(station.sign); makeGrid(free, ground, slowGround, inside, paths); makeRoads(J('roads.json'), (x, z) => (cell(x, z) >= 0 || cell2(x, z) >= 0) && !inside(x, z, PRIVATE)); buildDepth(); if (Q.grass) buildGrass();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), mk(S.skyV, S.skyF, {}, { depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = 1; scene.add(sky); U.uShN.value = shN.depthTexture; U.uShF.value = shF.depthTexture;
  setHour(hour); const h = PLACES.find(p => '#'+p[0] === location.hash) || PLACES[0]; go(h); try { back = sessionStorage.getItem('spot') || ''; sessionStorage.removeItem('spot'); } catch {} goHash(back || location.hash); step(L2('Tænder solen', 'Lighting the sun'), .98); await rest(); draw(); $('load').classList.add('done'); $('note').hidden = false; $('noteok').onclick = () => { $('note').hidden = true; askPlace(); }; if (!matchMedia('(pointer:coarse)').matches) $('noteok').focus({ preventScroll: true }); setTimeout(() => $('load')?.remove(), 700); document.body.classList.add('ready');
  window.__t = { openPark, guestTo, get car() { return car; }, openCharge, chargeTo, startRound, get round() { return round; }, wayTo, openMenu, bigMap, setMap, mv, nextTurn, spotHash, setAim, findWay, here, toModel, setAuto, get way() { return way; }, get aim() { return aim; }, get auto() { return auto; }, SUN, get hour() { return hour; }, THREE, R, U, cam, pos, scene, draw, setHour, go, PLACES, setFly, walk, free, ground, keys, main, libs, statics, look: (y, p) => { yaw = y; pitch = p; lastA = [9, 9]; cam.position.copy(pos); cam.rotation.set(pitch, yaw, 0); }, get scale() { return scale; }, set scale(v) { scale = v; } }; if (!q.has('still')) requestAnimationFrame(loop);
}
start().catch(e => { console.error(e); step(L2('Siden kunne ikke starte: ', 'The page could not start: ')+e.message+L2('. Prøv at genindlæse.', '. Try to reload.')); });
