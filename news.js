// One line of local headlines at the very bottom: it rolls through once per visit and folds away. Headlines only, a click opens the article at odense.dk.
// The titles come from outside, so they are only ever set as text, and only links to www.odense.dk are kept. data/news.json is fetched every hour by a job at GitHub.
import { t, store } from './lang.js?v=1798758327';
export function makeNews($, busy) {
  const root = document.documentElement, bar = $('news'), run = $('newsrun'); let list = null, live = false, spent = false, wait = 0, last = 0, on = store.get('news') !== '0', stop = false;
  const load = async () => { if (list) return list; try { const r = await fetch('https://raw.githubusercontent.com/hoblitdk/gartnerbyen/main/data/news.json', { cache: 'no-cache' }).catch(() => null), q = r?.ok ? r : await fetch('data/news.json', { cache: 'no-cache' }); const d = await q.json(), now = Date.now(); list = d.filter(x => { try { const u = new URL(x[1]); return typeof x[0] === 'string' && u.protocol === 'https:' && u.hostname === 'www.odense.dk' && now-Date.parse(x[2]) < 14*864e5; } catch { return false; } }).slice(0, 5); } catch { list = []; } return list; };
  const pause = v => { stop = v; bar.classList.toggle('stop', v); $('newsp').setAttribute('aria-pressed', v); $('newsp').setAttribute('aria-label', t(v ? 'newsgo' : 'newsstop')); };
  const hide = () => { live = false; spent = true; bar.hidden = true; root.classList.remove('news'); };
  const show = async () => { const L = await load(); if (!L.length || live) return L.length; run.textContent = ''; for (const [n, u] of L) { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = n; run.append(a); } pause(false); live = true; run.style.animation = 'none'; bar.hidden = false; root.classList.add('news'); void run.offsetWidth; run.style.animation = ''; run.style.animationDuration = Math.max(20, (run.scrollWidth+innerWidth*.2)/62)+'s'; return L.length; };
  run.addEventListener('animationend', hide); $('newsx').onclick = hide; $('newsp').onclick = () => { $('newsp').blur(); pause(!stop); }; bar.addEventListener('touchstart', e => { if (e.target.closest('#newsr')) pause(true); }, { passive: true });
  return { get live() { return live; }, get on() { return on; }, show, hide,
    // called about three times a second; twenty quiet seconds before it starts
    tick() { const now = performance.now(), dt = Math.min(2, (now-last)/1e3), b = busy(); last = now; if (live) { bar.classList.toggle('away', b); root.classList.toggle('news', !b); return; } if (!on || spent || b) return; wait += dt; if (wait > 20) { spent = true; show(); } },
    async toggle() { on = !on; store.set('news', on ? '1' : '0'); if (!on) return hide(); const n = await show(); if (!n) return 'none'; } };
}
