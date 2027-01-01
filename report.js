// "Fuld container eller affald": a ready text with the place, and the landlords' own ways to report. The page sends and keeps nothing itself.
import { en, t } from './lang.js?v=1798769434';
// only contacts that the data hunter has confirmed. n name, d [who it is for], tel, mail, url [address, text da, text en]
export const WHO = [];
const E = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x) e.textContent = x; return e; };
export const message = (kind, place, note) => t('rptext', t('rpk'+kind), place.trim() || t('rpnoplace'))+(note.trim() ? '\n'+note.trim() : '')+'\n\n'+t('rpbye');
// o: { place, next: metres to the next container or null, go(), copy(text) }
export function reportCard(B, o) {
  B.textContent = ''; let kind = 0;
  if (o.next) { B.append(E('p', '', t('rphelp'))); const b = E('button', 'y rpgo', t('rpnext', o.next)); b.onclick = o.go; B.append(b); }
  B.append(E('h3', '', t('rpwhat'))); const K = E('div', 'tabs tr rpkinds'); for (let i = 0; i < 3; i++) { const b = E('button', 'g', t('rpk'+i)); b.setAttribute('aria-pressed', !i); b.onclick = () => { kind = i; [...K.children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); fill(); }; K.append(b); } B.append(K);
  const field = (id, label, value, max) => { const l = E('label', '', label), q = E('input'); l.htmlFor = q.id = id; q.type = 'text'; q.autocomplete = 'off'; q.maxLength = max; q.value = value; q.oninput = () => fill(); q.onkeydown = e => e.stopPropagation(); B.append(l, q); return q; };
  const P = field('rpplace', t('rpplace'), o.place ? t('rpat', o.place) : '', 90), N = field('rpnote', t('rpnote'), '', 200);
  const M = E('p', 'rpmsg'); B.append(E('h3', '', t('rpmsg')), M); const c = E('button', '', t('rpcopy')); c.onclick = () => o.copy(M.textContent); B.append(c);
  B.append(E('h3', '', t('rpwho'))); const L = []; for (const w of WHO) { const d = E('div', 'rpw'), r = E('div', 'rpr'); d.append(E('b', '', w.n)); if (w.d) d.append(E('small', '', w.d[en ? 1 : 0])); const A = (x, u, out) => { const a = E('a', 'btn', x); a.href = u; if (out) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } r.append(a); return a; };
    if (w.url) A(w.url[en ? 2 : 1], w.url[0], true); if (w.mail) L.push([A(t('rpmail'), '#'), w.mail]); if (w.tel) A(t('rpcall', w.tel), 'tel:+45'+w.tel.replace(/ /g, '')); d.append(r); B.append(d); }
  B.append(E('p', 'd', t('rpfoot')));
  function fill() { M.textContent = message(kind, P.value, N.value); for (const [a, m] of L) a.href = 'mailto:'+m+'?subject='+encodeURIComponent(t('rpsub', t('rpk'+kind)))+'&body='+encodeURIComponent(M.textContent); } fill();
}
