// The view while you are on the way somewhere, like a navigation system: the next turn at the top, time and metres left at the bottom, and a round map that turns with you.
import { t, en } from './lang.js?v=1798769434';
const A = { up: 'M17 30V6M8 15l9-9 9 9', right: 'M9 30V17a5 5 0 0 1 5-5h13M20 5l7 7-7 7', left: 'M25 30V17a5 5 0 0 0-5-5H7M14 5l-7 7 7 7', back: 'M10 30V13a7 7 0 0 1 14 0v11M17 18l7 7 7-7', flag: 'M9 30V5M9 6h16l-4 6 4 6H9' };
// the arrow of a turn is soft, square or sharp, as on a navigation system
const bent = d => d === 90 ? 'M9 30V17a5 5 0 0 1 5-5h13M20 5l7 7-7 7' : d === -90 ? 'M25 30V17a5 5 0 0 0-5-5H7M14 5l-7 7 7 7' : (d => Math.abs(d) > 90 ? d > 0 ? 'M9 30V10q0-4 3-1l14 14M26 13v10H16' : 'M25 30V10q0-4-3-1L8 23M8 13v10h10' : d > 0 ? 'M12 31V22q0-3 2-5L26 6M16 6h10v10' : 'M22 31V22q0-3-2-5L8 6M18 6H8v10')(d);
const deg = n => { const a = Math.abs(n.size)*57.3; return (n.right ? 1 : -1)*(a < 60 ? 45 : a > 118 ? 135 : 90); }, kind = n => { const a = Math.abs(n.size)*57.3; return (a < 60 ? 'soft' : a > 118 ? 'hard' : '')+(n.right ? 'right' : 'left'); };
const svg = k => '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="'+(A[k] || bent(+k))+'"/></svg>';
const near = d => (d < 30 ? Math.max(5, Math.round(d/5)*5) : Math.round(d/10)*10)+' m', far = d => d >= 950 ? (d/1000).toFixed(1).replace('.', en ? '.' : ',')+' km' : Math.max(5, d < 30 ? Math.round(d/5)*5 : Math.round(d/10)*10)+' m';
export function makeNavi($, ahead, act) {
  const root = document.documentElement.classList, calm = matchMedia('(prefers-reduced-motion:reduce)'), put = (e, s) => { if (e.textContent !== s) e.textContent = s; }; let on = false, aim = null, total = 0, arrow = '', then = '', play = null, said = '', saidAt = 0, turn = 0, ours = false, dim = false, acc = 0, zoom = 5;
  const open = v => { $('nsheet').classList.toggle('open', v); $('nM').setAttribute('aria-expanded', v); };
  $('nX').onclick = () => { $('nX').blur(); act.end(); }; $('nG').onclick = () => { $('nG').blur(); act.go(); }; $('nM').onclick = () => { $('nM').blur(); open(!$('nsheet').classList.contains('open')); };
  for (const [i, f] of [['nwhole', act.whole], ['nabout', act.about], ['nsend2', act.send], ['nfly2', act.fly]]) $(i).onclick = () => { $(i).blur(); open(false); f(); };
  // on the round map the red arrow stands still in the middle, on top of the map, and the map moves under it
  const pinned = v => { if (!v) $('mapu').hidden = $('mea').hidden = true; const m = $('me'), to = v ? $('mapi') : $('mapz'); if (m.parentNode !== to) to.append(m); }, flat = () => { $('mapz').style.height = ''; ours = false; pinned(false); act.flat(); };
  return { get on() { return on; },
    // s: what is going on, or null when no route is running
    show(s) {
      const was = on; on = !!s; if (on !== was) { root.toggle('nav', on); open(false); if (!on && ours) flat(); if (!on) { aim = null; said = ''; } else turn = s.yaw; } root.toggle('going', on && s.auto); root.toggle('air', on && s.fly); if (!on) return;
      // a poor signal: say so by 'about', show more of the map and how far off the place may be
      dim = s.ac > (dim ? 22 : 30); acc = s.ac; const d = s.length; if (aim !== s.aim) { aim = s.aim; total = d; } total = Math.max(total, d); $('nbar').hidden = s.fly;
      if (!s.fly) { const l = s.line, T = s.back ? [] : ahead(l), n = T[0], n2 = T[1], k = s.back ? 'back' : n ? deg(n)+'' : d < 60 ? 'flag' : 'up', two = n2 && n2.d-n.d <= 40 ? deg(n2)+'' : '', words = t(s.back ? 'nvback' : n ? kind(n) : d < 60 ? 'nvend' : s.car ? 'nvdrive' : 'ahead');
        if (arrow !== k) { arrow = k; $('nA').innerHTML = svg(k); } put($('nD'), s.back ? t('back') : n && n.d < 6 && !dim ? t('nvnow') : (dim ? t('nvca')+' ' : '')+near(n ? Math.max(n.d, dim ? 10 : 0) : d)); put($('nS'), words);
        if (then !== two+en) { then = two+en; $('nthen').hidden = !two; $('nthen').innerHTML = two ? '<span></span>'+svg(two) : ''; if (two) { $('nthen').firstChild.textContent = t('nvthen'); $('nthen').setAttribute('aria-label', t('nvthen')+' '+t(kind(n2))); } }
        // spoken only when the instruction is a new one
        const at = n ? d-n.d : 0, key = words+en; if (said !== key || Math.abs(at-saidAt) > 9) { said = key; put($('nsay'), words+(n && n.d > 6 ? ', '+near(n.d) : '')); } saidAt = at; }
      put($('nT'), t('nvmin', Math.max(1, Math.round(d/(s.fly ? 800 : s.car ? 400 : 80))), far(d))); put($('nN'), (s.fly ? t('nvair')+' · ' : s.auto ? '' : s.track ? t('nvtrack')+' · ' : t('nvpause')+' · ')+s.name); $('nprog').firstChild.style.width = Math.round(100*(1-d/total))+'%';
      if (play !== s.auto+''+en) { play = s.auto+''+en; $('nG').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(s.auto ? 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z' : 'M8 5v14l11-7Z')+'"/></svg>'; $('nG').setAttribute('aria-label', t(s.auto ? 'pause' : 'resume')); }
      $('nabout').hidden = !s.card; put($('nfly2').lastElementChild, t(s.fly ? s.car ? 'drive' : 'go' : 'gofly')); },
    // the round map: called for every picture
    map(pos, yaw, x0, z0, w, h, dt) {
      const m = $('map').classList; if (!on || m.contains('big')) { if (ours) { ours = false; $('mapz').style.height = ''; pinned(false); } return false; }
      // near the edge of the air photo the map of the town lies under it, so that one never looks into black
      const U = $('mapu'), far = w < 1000 && Math.min(pos.x-x0, pos.z-z0, x0+w-pos.x, z0+h-pos.z) < 75; if (far && !U.src) U.src = 'data/mapf.webp'; U.hidden = !far; if (far) U.style.cssText = `left:${(-1640-x0)/w*100}%;top:${(-240-z0)/h*100}%;width:${2408/w*100}%;height:${2000/h*100}%`;
      const b = $('mapi'), W = b.clientWidth, Hh = b.clientHeight; if (!W) return true; zoom += ((dim ? 2.2 : 5)-zoom)*(1-Math.exp(-Math.min(dt, .2)*4)); const k = zoom*w/650, H = W*h/w, x = (pos.x-x0)/w*W, y = (pos.z-z0)/h*H; if (calm.matches) turn = 0; else { const o = Math.atan2(Math.sin(yaw-turn), Math.cos(yaw-turn)); turn += o*(1-Math.exp(-Math.min(dt, .2)*7)); }
      if (!ours) { ours = true; $('mapz').style.height = H+'px'; pinned(true); } $('mapl').setAttribute('stroke-width', 7*w/W/k); $('mapg').setAttribute('r', 9*w/W/k); $('mapg').setAttribute('stroke-width', 3*w/W/k); $('mapz').style.height = H+'px'; $('mapz').style.transform = `translate(${W/2}px,${Hh/2}px) rotate(${turn}rad) scale(${k}) translate(${-x}px,${-y}px)`; $('me').style.cssText = `left:50%;top:50%;transform:translate(-50%,-50%) rotate(${calm.matches ? -yaw : 0}rad) scale(1.1)`; const A = $('mea'); A.hidden = !dim; if (dim) A.style.width = A.style.height = 2*acc*W/w*k+'px'; return true; } };
}
