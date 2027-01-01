// The phone says the next turn while it follows you. Off until somebody presses "Stemme"; then remembered. The browser's own voices are used, and nothing is sent by this page.
import { en } from './lang.js?v=1798805519';
const cap = s => s[0].toUpperCase()+s.slice(1), SS = window.speechSynthesis, L = (d, e, u) => u ? e : d;
const turn = (n, u) => (Math.abs(n.size) < 1.047 ? L('hold ', 'keep ', u) : L('drej ', 'turn ', u))+side(n, u), side = (n, u) => n.right ? L('til højre', 'right', u) : L('til venstre', 'left', u);
// o: get(), set(v) for what is remembered; duck(on) turns music down; no() when the phone has no Danish voice; change()
export function makeSpeak(o) {
  let again = false, waitAt = -1e9, dest = null, goneAt = -1e9, on = false, eng = o.get() === 'en', list = [], aim = null, last = '', lastAt = -1e9, said = {}, back = false, good = 0, busy = false, moved = 0, was = null, pre = false, preAt = 0, backAt = -1e9;
  const load = () => { try { list = SS?.getVoices() || []; } catch { list = []; } }; load(); SS?.addEventListener?.('voiceschanged', load);
  const asEn = () => en || eng, pick = u => { const V = list.filter(v => (u ? /^en/i : /^da/i).test(v.lang)); return V.find(v => v.localService) || V[0] || null; };
  function say(da, e) { if (!on || !SS) return false; const u = asEn(), v = pick(u); if (!v && list.length) return false; const s = (pre ? L('Ny rute. ', 'New route. ', u) : '')+L(da, e, u), q = new SpeechSynthesisUtterance(s); q.lang = v?.lang || (u ? 'en-GB' : 'da-DK'); if (v) q.voice = v; q.rate = 1; pre = false; const end = () => { if (busy === q) { busy = false; o.duck(false); } }; q.onend = q.onerror = end; if (SS.speaking || SS.pending) SS.cancel(); busy = q; o.duck(true); SS.speak(q); last = s; lastAt = performance.now(); return true; }
  const clear = () => { said = {}; back = false; good = 0; pre = false; };
  const go = name => { goneAt = performance.now(); say('Gå mod '+name+'. Jeg siger til, når du skal dreje.', 'Walk towards '+(en ? name : 'the place you chose')+'. I will tell you when to turn.'); };
  const S = { get on() { return on; }, get able() { return !!SS; }, get last() { return last; }, get busy() { return !!busy; }, get english() { return eng; },
    // called in the press itself: iPhone lets a page speak only after that
    start(name) { if (!SS) return; load(); on = true; dest = name; if (list.length && !pick(asEn())) { on = false; o.no(); o.change(); return; } o.set(eng ? 'en' : '1'); clear(); go(name); o.change(); },
    stop(keep) { if (!keep) o.set('0'); on = false; try { SS?.cancel(); } catch {} busy = false; o.duck(false); o.change(); }, useEnglish(name) { eng = true; S.start(name); },
    // the chosen voice comes back by itself on the next route
    resume(name) { if (!on && o.get() && o.get() !== '0') S.start(name); }, prime() { if (!SS || !o.get() || o.get() === '0') return; try { const q = new SpeechSynthesisUtterance(' '); q.volume = 0; SS.speak(q); } catch {} }, hush() { if (on) S.stop(true); },
    here() { if (on) say('Du er fremme.', 'You have arrived.'); }, lost(found) { if (found) say('Din placering er fundet igen.', 'Your position is found again.'); else say('Jeg kan ikke finde din placering. Se på skærmen.', 'I cannot find your position. Look at the screen.'); },
    // a new route is told together with the first thing to do on it, when it has settled
    fresh() { if (on) { clear(); pre = true; preAt = performance.now(); } },
    // s: the route as the screen shows it; T: the turns ahead [{ d, right }]; v: metres a second or null; pos
    tell(s, T, pos) {
      if (!on || !s || !s.track || s.seek) return; const now = performance.now(); if (s.wait) { waitAt = now; again = true; return; } if (now-waitAt < 5000) return; if (aim !== s.aim || dest !== s.name) { const other = dest != null && dest !== s.name; aim = s.aim; dest = s.name; clear(); if (other) { go(dest); return; } } if (busy && now-goneAt < 6000) return;
      if (pre && now-preAt < 1200) return;
      // silent while one stands still
      if (!was || Math.hypot(pos.x-was[0], pos.z-was[1]) > 1.5) { was = [pos.x, pos.z]; moved = now; } if (now-moved > 6000) return;
      if (s.ac > 30) { if (!said.bad) { said.bad = 1; say('Signalet er dårligt. Se på skærmen.', 'The signal is poor. Look at the screen.'); } return; } if (s.ac < 20) said.bad = 0;
      if (s.back) { if (!back && now-backAt > 25000) { back = true; backAt = now; say('Ruten går den anden vej. Vend om.', 'The route goes the other way. Turn around.'); } return; } back = false;
      const u = s.length, n = T[0], k = n ? Math.round((u-n.d)/8) : null, has = (a, k) => said[a] != null && Math.abs(said[a]-k) < 2;
      if (s.steps != null && s.steps < 20 && !said.step) { said.step = 1; if (say('Om lidt kommer der en trappe.', 'Steps ahead.')) return; } if (s.steps == null) said.step = 0;
      if (!n) { if (pre) say('', ''); else if (again) say('Fortsæt ligeud.', 'Continue straight on.'); again = false; return; } const two = T[1] && T[1].d-n.d <= 25 ? T[1] : null;
      // the second of two close turns was told with the first, so it gets only the short one
      if (n.d <= 27 && n.d > 15 && !has('far', k) && !(said.pair != null && Math.abs(said.pair-k) < 2)) { said.far = k; if (two) said.pair = Math.round((u-two.d)/8); const m = Math.round(n.d/5)*5; say('Om '+m+' meter: '+turn(n, 0)+(two ? ', og derefter '+side(two, 0) : '')+'.', 'In '+m+' metres, '+turn(n, 1)+(two ? ', then '+side(two, 1) : '')+'.'); }
      else if (n.d <= 12 && !has('now', k)) { said.now = k; try { navigator.vibrate?.(n.right ? [120] : [120, 90, 120]); } catch {} say(cap(turn(n, 0))+' her.', cap(turn(n, 1))+' here.'); }
      else if (n.d > 75 && now-lastAt > 45000 && said.on !== k || again && n.d > 27) { said.on = k; say('Fortsæt ligeud.', 'Continue straight on.'); }
      again = false; if (pre) say('', ''); } };
  return S;
}
