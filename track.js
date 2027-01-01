// Following the phone, as in other map apps: one press on the position button, and the page walks along with you until you press again or steer yourself.
// Nothing leaves the phone. All angles are the page's yaw: 0 looks north, left is plus.
const angle = d => Math.atan2(Math.sin(d), Math.cos(d));
// a compass course in degrees to the page's yaw (the model is turned a little against north)
export const yawOf = deg => { const h = deg*Math.PI/180, e = Math.sin(h)/6.333, n = Math.cos(h)/11.132, x = e*6.3161616305+n*.8367266889, z = e*.4761600582-n*11.0982291734; return Math.atan2(-x, -z); };
// where a phone points, from its angles: its top when it lies flat, its back when it is held up
export function courseOf(e, turned = 0) {
  if (e.webkitCompassHeading != null && e.webkitCompassHeading >= 0) return (e.webkitCompassHeading+turned+360)%360;
  if (e.alpha == null || !(e.absolute || e.type === 'deviceorientationabsolute')) return null;
  const r = Math.PI/180, a = e.alpha*r, b = (e.beta || 0)*r, g = (e.gamma || 0)*r; if (Math.hypot(Math.sin(b), Math.sin(g)) < .6) return (360-e.alpha+turned+360)%360;
  const x = -Math.cos(a)*Math.sin(g)-Math.sin(a)*Math.sin(b)*Math.cos(g), y = -Math.sin(a)*Math.sin(g)+Math.cos(a)*Math.sin(b)*Math.cos(g); return (Math.atan2(x, y)/r+360)%360;
}
// o: toModel(lon, lat), place(x, z, accuracy) -> where the figure may stand or null (may be a promise), first(x, z, accuracy, ok), lost(error), change()
export function makeTrack(o) {
  let w = null, on = false, loose = false, to = null, ref = null, raw = null, ac = 0, move = null, moveAt = -1e9, comp = null, compAt = -1e9, lock = null, jump = false, n = 0, est = null, estAt = 0, P = 0, odd = null, held = null, lastAt = 0, gone = false, speed = 0;
  const now = () => performance.now(), awake = async () => { try { if (on && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} };
  const feel = e => { const c = courseOf(e, screen.orientation?.angle || 0); if (c == null) return; const y = yawOf(c); comp = comp == null ? y : comp+angle(y-comp)*.2; compAt = now(); };
  const seen = () => { if (on) awake(); }; const T = { get on() { return on; }, get live() { return on && !loose; }, get loose() { return on && loose; }, get raw() { return raw; }, get ac() { return ac; }, get to() { return to; }, get v() { return speed || 0; }, get gone() { return on && gone; }, get known() { return speed != null; }, get sure() { return speed > .6 && performance.now()-moveAt < 5000; }, get comp() { return performance.now()-compAt < 3000 ? comp : null; }, get going() { return performance.now()-moveAt < 5000; },
    start() { if (on) return; on = true; loose = false; to = ref = raw = move = comp = est = odd = held = null; gone = false; lastAt = now(); n++; try { const D = window.DeviceOrientationEvent; if (D?.requestPermission) D.requestPermission().catch(() => {}); } catch {} addEventListener('deviceorientationabsolute', feel); addEventListener('deviceorientation', feel); document.addEventListener('visibilitychange', seen); awake();
      w = navigator.geolocation.watchPosition(T.fix, e => { if (e.code === 1 || !raw) { T.stop(); o.lost(e); } }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 1000 }); o.change(); },
    stop() { if (!on) return; on = false; n++; if (w != null) navigator.geolocation.clearWatch(w); w = null; removeEventListener('deviceorientationabsolute', feel); removeEventListener('deviceorientation', feel); document.removeEventListener('visibilitychange', seen); lock?.release?.().catch?.(() => {}); lock = null; o.change(); },
    loosen() { if (on && !loose) { loose = true; o.change(); } }, again() { if (on && loose) { loose = false; jump = true; o.change(); } },
    async fix(p) { if (!on) return; const c = p.coords, was = raw, me = n, at = now(), [x, z] = o.toModel(c.longitude, c.latitude), v = c.speed >= 0 && c.speed != null ? c.speed : null; lastAt = at; speed = v; if (gone) { gone = false; o.signal?.(true); } if (was && c.accuracy > 120 && c.accuracy > ac*2) return;
      // a single far jump is not believed before the next one says the same
      const dt = Math.min(10, (at-estAt)/1000); if (was && Math.hypot(x-est[0], z-est[1]) > 25+Math.min(c.accuracy, 30)+9*dt) { if (!odd || Math.hypot(x-odd[0], z-odd[1]) > 40) { odd = [x, z]; return; } est = null; move = null; } odd = null; raw = [x, z]; ac = c.accuracy; estAt = at;
      // the signal shakes: a better one counts more, and a phone that stands still counts less
      if (!est) { est = [x, z]; P = ac*ac; ref = est.slice(); } else { const s2 = Math.max(3, Math.min(ac, 15))**2; P = Math.min(P, 400)+dt*(v == null ? 6 : .3+v*v*3); const K = P/(P+s2); P *= 1-K; est[0] += (x-est[0])*K; est[1] += (z-est[1])*K; }
      if (v > .6 && c.heading != null && !isNaN(c.heading)) { const h = yawOf(c.heading), o1 = move == null || at-moveAt > 5000 ? 9 : Math.abs(angle(h-move)); move = o1 > 1 ? h : move+angle(h-move)*.3; moveAt = at; ref = est.slice(); } else if (v == null || v > .5) { const d = Math.hypot(est[0]-ref[0], est[1]-ref[1]); if (d > Math.max(4, Math.min(ac, 20)*.4)) { const h = Math.atan2(ref[0]-est[0], ref[1]-est[1]); move = move == null || at-moveAt > 8000 || Math.abs(angle(h-move)) > 1 ? h : move+angle(h-move)*.5; moveAt = at; ref = est.slice(); } }
      if (was && to && !(v > .5) && !o.unsure?.() && Math.hypot(est[0]-held[0], est[1]-held[1]) < Math.max(1.5, Math.min(ac, 30)*.15)) return; held = est.slice();
      const q = await o.place(est[0], est[1], ac); if (!on || me !== n) return; if (!was) { jump = true; if (o.first(x, z, ac, !!q) === false) return; } if (q) to = { x: q[0], z: q[1] }; },
    // pos moves towards the phone. Returns the yaw to turn to, or null
    tick(dt, pos) { T.moving = false; if (!to) return null; if (!gone && now()-lastAt > (lastAt-moveAt < 8000 ? 15000 : 60000)) { gone = true; o.signal?.(false); } const dx = to.x-pos.x, dz = to.z-pos.z, d = Math.hypot(dx, dz); if (jump || d > 60) { pos.x = to.x; pos.z = to.z; jump = false; T.moving = true; } else if (d > .05) { const k = Math.min(1, Math.min(Math.max(8, T.v*1.3), Math.max(.5, d*1.1))*dt/d); pos.x += dx*k; pos.z += dz*k; T.moving = true; } return now()-moveAt < 5000 ? move : now()-compAt < 3000 ? comp : null; }, moving: false };
  return T;
}
