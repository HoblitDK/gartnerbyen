// The view while you are on the way somewhere, like a navigation system: the next turn at the top, time and metres left at the bottom, and a round map that turns with you.
import { t, en } from './lang.js?v=1798762450';
const A = { up: 'M17 30V6M8 15l9-9 9 9', right: 'M9 30V17a5 5 0 0 1 5-5h13M20 5l7 7-7 7', left: 'M25 30V17a5 5 0 0 0-5-5H7M14 5l-7 7 7 7', back: 'M10 30V13a7 7 0 0 1 14 0v11M17 18l7 7 7-7', flag: 'M9 30V5M9 6h16l-4 6 4 6H9' };
const svg = k => '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="'+A[k]+'"/></svg>';
const len = l => { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0]-l[i-1][0], l[i][1]-l[i-1][1]); return s; };
const after = (l, d) => { for (let i = 1; i < l.length; i++) { const s = Math.hypot(l[i][0]-l[i-1][0], l[i][1]-l[i-1][1]); if (d < s) return [[l[i-1][0]+(l[i][0]-l[i-1][0])*d/s, l[i-1][1]+(l[i][1]-l[i-1][1])*d/s], ...l.slice(i)]; d -= s; } return []; };
const near = d => (d < 30 ? Math.max(5, Math.round(d/5)*5) : Math.round(d/10)*10)+' m', far = d => d >= 950 ? (d/1000).toFixed(1).replace('.', en ? '.' : ',')+' km' : Math.max(5, d < 30 ? Math.round(d/5)*5 : Math.round(d/10)*10)+' m';
export function makeNavi($, nextTurn, act) {
  const root = document.documentElement.classList, calm = matchMedia('(prefers-reduced-motion:reduce)'), put = (e, s) => { if (e.textContent !== s) e.textContent = s; }; let on = false, aim = null, total = 0, arrow = '', then = '', play = null, said = '', saidAt = 0, turn = 0, ours = false;
  const open = v => { $('nsheet').classList.toggle('open', v); $('nM').setAttribute('aria-expanded', v); };
  $('nX').onclick = () => { $('nX').blur(); act.end(); }; $('nG').onclick = () => { $('nG').blur(); act.go(); }; $('nM').onclick = () => { $('nM').blur(); open(!$('nsheet').classList.contains('open')); };
  for (const [i, f] of [['nwhole', act.whole], ['nabout', act.about], ['nsend2', act.send], ['nfly2', act.fly]]) $(i).onclick = () => { $(i).blur(); open(false); f(); };
  const flat = () => { $('mapz').style.height = ''; ours = false; act.flat(); };
  return { get on() { return on; },
    // s: what is going on, or null when no route is running
    show(s) {
      const was = on; on = !!s; if (on !== was) { root.toggle('nav', on); open(false); if (!on && ours) flat(); if (!on) { aim = null; said = ''; } else turn = s.yaw; } root.toggle('going', on && s.auto); root.toggle('air', on && s.fly); if (!on) return;
      const d = s.length; if (aim !== s.aim) { aim = s.aim; total = d; } total = Math.max(total, d); $('nbar').hidden = s.fly;
      if (!s.fly) { const l = s.line, n = s.back ? null : nextTurn(l), m = n ? after(l, n.d+4) : [], n2 = m.length > 1 ? nextTurn(m) : null, k = s.back ? 'back' : n ? n.right ? 'right' : 'left' : d < 60 ? 'flag' : 'up', two = n2 && n2.d+4 <= 40 ? n2.right ? 'right' : 'left' : '', words = t(s.back ? 'nvback' : n ? k : d < 60 ? 'nvend' : s.car ? 'nvdrive' : 'ahead');
        if (arrow !== k) { arrow = k; $('nA').innerHTML = svg(k); } put($('nD'), s.back ? t('back') : n && n.d < 6 ? t('nvnow') : near(n ? n.d : d)); put($('nS'), words);
        if (then !== two+en) { then = two+en; $('nthen').hidden = !two; $('nthen').innerHTML = two ? '<span></span>'+svg(two) : ''; if (two) { $('nthen').firstChild.textContent = t('nvthen'); $('nthen').setAttribute('aria-label', t('nvthen')+' '+t(two)); } }
        // spoken only when the instruction is a new one
        const at = n ? d-n.d : 0, key = k+en; if (said !== key || Math.abs(at-saidAt) > 9) { said = key; put($('nsay'), words+(n && n.d > 6 ? ', '+near(n.d) : '')); } saidAt = at; }
      put($('nT'), t('nvmin', Math.max(1, Math.round(d/(s.fly ? 800 : s.car ? 400 : 80))), far(d))); put($('nN'), s.name); $('nprog').firstChild.style.width = Math.round(100*(1-d/total))+'%';
      if (play !== s.auto+''+en) { play = s.auto+''+en; $('nG').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(s.auto ? 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z' : 'M8 5v14l11-7Z')+'"/></svg>'; $('nG').setAttribute('aria-label', t(s.auto ? 'pause' : 'resume')); }
      $('nabout').hidden = !s.card; put($('nfly2').lastElementChild, t(s.fly ? s.car ? 'drive' : 'go' : 'gofly')); },
    // the round map: called for every picture
    map(pos, yaw, x0, z0, w, h, dt) {
      const m = $('map').classList; if (!on || m.contains('big')) { if (ours) { ours = false; $('mapz').style.height = ''; } return false; }
      const b = $('mapi'), W = b.clientWidth, Hh = b.clientHeight; if (!W) return true; const k = 5*w/650, H = W*h/w, x = (pos.x-x0)/w*W, y = (pos.z-z0)/h*H; if (calm.matches) turn = 0; else { const o = Math.atan2(Math.sin(yaw-turn), Math.cos(yaw-turn)); turn += o*(1-Math.exp(-Math.min(dt, .2)*6)); }
      if (!ours) { ours = true; $('mapz').style.height = H+'px'; } $('mapl').setAttribute('stroke-width', 7*w/W/k); $('mapg').setAttribute('r', 9*w/W/k); $('mapg').setAttribute('stroke-width', 3*w/W/k); $('mapz').style.height = H+'px'; $('mapz').style.transform = `translate(${W/2}px,${Hh*.62}px) rotate(${turn}rad) scale(${k}) translate(${-x}px,${-y}px)`; $('me').style.cssText = `left:${x/W*100}%;top:${y/H*100}%;transform:translate(-50%,-50%) rotate(${-yaw}rad) scale(${1.1/k})`; return true; } };
}
