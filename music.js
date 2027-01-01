// Music on the way to Tinderbox: free tracks with a named artist, never the festival artists' own songs.
// It sounds far away at first and opens up as you come closer. It starts only after a tap, and stops when the way is dropped.
import { t, label } from './lang.js?v=1798774202';
export const TRACKS = [
  { f: 'electricdreams', n: 'Electric Dreams', a: 'Scott Buckley', y: 2020, k: ['Synthwave', 'Synthwave'], u: 'electric-dreams', c: ['#ff4f8b', '#5b2bd6'] },
  { f: 'supernova', n: 'Supernova', a: 'Scott Buckley', k: ['Elektronisk pop', 'Electronic pop'], u: 'supernova', c: ['#ffb02e', '#d6296f'] },
  { f: 'rainbows', n: 'Rainbows', a: 'Scott Buckley', y: 2014, k: ['Pop og rock', 'Pop and rock'], u: 'rainbows', c: ['#3ad0b0', '#2f6df0'] },
  { f: 'neon', n: 'Neon', a: 'Scott Buckley', y: 2019, k: ['Elektronisk', 'Electronic'], u: 'neon', c: ['#29d3ff', '#7a2cf0'] }];
export function makeMusic($, en) {
  const box = $('music'), art = $('mart'), el = new Audio(); el.preload = 'none'; el.loop = false; let ctx, low, gain, i = 0, live = false, near = 0, duck = false, want = true, bad = 0; try { want = localStorage.getItem('music') !== '0'; } catch {}
  const wire = () => { if (ctx) return; try { ctx = new (window.AudioContext || window.webkitAudioContext)(); const s = ctx.createMediaElementSource(el); low = ctx.createBiquadFilter(); low.type = 'lowpass'; gain = ctx.createGain(); gain.gain.value = 0; s.connect(low).connect(gain).connect(ctx.destination); } catch { ctx = low = gain = null; } set(); };
  const set = () => { const v = (.32+.5*near)*(duck ? .22 : 1); if (gain) { gain.gain.setTargetAtTime(v, ctx.currentTime, .5); low.frequency.setTargetAtTime(1500*Math.pow(13, Math.min(1, near*1.15)), ctx.currentTime, .5); } else el.volume = v; };
  const src = () => { const s = 'data/music/'+TRACKS[i].f+'.mp3'; if (el.dataset.s !== s) { el.dataset.s = s; el.src = s; } };
  const play = () => { src(); wire(); ctx?.resume(); return el.play().catch(e => { if (e.name === 'NotAllowedError') arm(); paint(); }); };
  // a browser starts sound only after a tap or a key: wait for the next one
  let armed = false; const go = () => { armed = false; for (const k of ['pointerup', 'keydown']) removeEventListener(k, go, true); if (live && want && el.paused) play(); }, arm = () => { if (armed) return; armed = true; for (const k of ['pointerup', 'keydown']) addEventListener(k, go, true); };
  const paint = () => { const T = TRACKS[i], on = live && !el.paused; art.style.background = `linear-gradient(135deg,${T.c[0]},${T.c[1]})`; box.classList.toggle('on', on); $('mname').textContent = T.n; $('mby').textContent = T.a; art.setAttribute('aria-label', t(on ? 'muoff' : 'muon')); art.setAttribute('aria-pressed', on); $('mabout').textContent = T.k[en() ? 1 : 0]+(T.y ? ', '+T.y : ''); $('mlink').href = 'https://www.scottbuckley.com.au/library/'+T.u+'/'; for (const f of subs) f(T, on); }, subs = new Set();
  const next = () => { i = (i+1)%TRACKS.length; if (want && live) play(); else src(); paint(); }, toggle = () => { want = live ? el.paused : !want; try { localStorage.setItem('music', want ? '1' : '0'); } catch {} if (!live) return paint(); want ? play() : el.pause(); };
  el.addEventListener('ended', next); el.addEventListener('playing', () => { bad = 0; paint(); }); el.addEventListener('pause', paint); el.addEventListener('error', () => { if (live && want && ++bad < TRACKS.length) next(); });
  el.addEventListener('timeupdate', () => { $('mbar').style.transform = `scaleX(${el.duration ? el.currentTime/el.duration : 0})`; });
  document.addEventListener('visibilitychange', () => { if (!live || !want) return; if (document.hidden) el.pause(); else play(); });
  art.onclick = () => { art.blur(); toggle(); }; $('mnext').onclick = () => { $('mnext').blur(); want = true; next(); }; $('mtext').onclick = () => { const v = !box.classList.contains('open'); box.classList.toggle('open', v); $('mtext').setAttribute('aria-expanded', v); $('mmore').hidden = !v; };
  return { el, get want() { return want; }, paint, next, toggle, subs, get on() { return live && !el.paused; }, get track() { return TRACKS[i]; },
    // called straight from the tap that chooses the way, so that the phone lets the sound start
    start() { if (live) return; live = true; box.hidden = false; paint(); if (want) play(); }, stop() { if (!live) return; live = false; el.pause(); box.hidden = true; }, near(v) { if (Math.abs(v-near) > .01) { near = v; set(); } }, duck(v) { if (v !== duck) { duck = v; set(); } } };
}
