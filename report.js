// "Fuld container eller affald": a ready text with the place, and the landlords' own ways to report. The page sends and keeps nothing itself.
import { en, t } from './lang.js?v=1798779133';
// found by the data hunter on the companies' own pages, January 2027. One chooses one's own landlord, because a container's owner is not known. n name, tel, mail, url [address, text da, text en], h [hours]
export const WHO = [
  { n: 'KD Selskaberne', tel: '76 10 99 90', mail: 'Gartnerbyen@kdselskaberne.dk' },
  { n: 'VG Bolig', tel: '59 59 59 45', h: ['Hverdage kl. 10 til 12', 'Weekdays 10 to 12'], url: ['https://vgbolig.dk/hjaelp-og-kontakt', 'Hjælp og kontakt', 'Help and contact'] },
  { n: 'Lejeboligmægleren', tel: '33 33 03 33', mail: 'odense@lejeboligmaegleren.dk' },
  { n: 'Green-House', tel: '22 70 77 06', mail: 'info@green-house.dk' },
  { n: 'Fyns Almennyttige Boligselskab', tel: '63 12 56 00', mail: 'kundeservice@fabbo.dk' },
  { n: 'Odense Boligselskab', tel: '66 12 43 44', mail: 'mail@odenseboligselskab.dk' }];
const RENO = { n: 'Odense Renovation', d: ['Hvis viceværten eller udlejeren ikke kan hjælpe', 'If the caretaker or landlord cannot help'], tel: '63 13 82 00', mail: 'kundeservice@odenserenovation.dk' };
const CITY = { n: 'Giv et tip, Odense Kommune', d: ['Affald og fyldte skraldespande på offentlige veje og i parker', 'Litter and full bins on public roads and in parks'], url: ['https://www.odense.dk/givettip', 'Giv et tip', 'Send a tip'] };
const E = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x) e.textContent = x; return e; };
export const message = (kind, place, note) => t('rptext', t('rpk'+kind), place.trim() || t('rpnoplace'))+(note.trim() ? '\n'+note.trim() : '')+'\n\n'+t('rpbye');
// o: { place, next: metres to the next container or null, go(), copy(text) }
export function reportCard(B, o) {
  B.textContent = ''; let kind = 0;
  if (o.next) { B.append(E('p', '', t('rphelp'))); const b = E('button', 'y rpgo', t('rpnext', o.next)); b.onclick = o.go; B.append(b); }
  B.append(E('h3', '', t('rpwhat'))); const K = E('div', 'tabs tr rpkinds'); for (let i = 0; i < 3; i++) { const b = E('button', 'g', t('rpk'+i)); b.setAttribute('aria-pressed', !i); b.onclick = () => { kind = i; [...K.children].forEach((c, j) => c.setAttribute('aria-pressed', j === i)); who(); fill(); }; K.append(b); } B.append(K);
  const field = (id, label, value, max) => { const l = E('label', '', label), q = E('input'); l.htmlFor = q.id = id; q.type = 'text'; q.autocomplete = 'off'; q.maxLength = max; q.value = value; q.oninput = () => fill(); q.onkeydown = e => e.stopPropagation(); B.append(l, q); return q; };
  const P = field('rpplace', t('rpplace'), o.place ? t('rpat', o.place) : '', 90), N = field('rpnote', t('rpnote'), '', 200);
  const M = E('p', 'rpmsg'); B.append(E('h3', '', t('rpmsg')), M); const c = E('button', 'g wide', t('rpcopy')); c.onclick = () => o.copy(M.textContent); B.append(c);
  let L = []; const one = w => { const d = E('div', 'rpw'), r = E('div', 'rpr'); d.append(E('b', '', w.n)); const x = w.d || w.h; if (x) d.append(E('small', '', x[en ? 1 : 0])); const A = (x, u, out) => { const a = E('a', 'btn', x); a.href = u; if (out) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } r.append(a); return a; };
    if (w.url) A(w.url[en ? 2 : 1], w.url[0], true); if (w.mail) L.push([A(t('rpmail'), '#'), w.mail]); if (w.tel) A(t('rpcall', w.tel), 'tel:+45'+w.tel.replace(/ /g, '')); d.append(r); return d; };
  B.append(E('h3', '', t('rpwho'))); const C = E('div'); B.append(C); let mine = '';
  // waste in the street is for the city first, a container by the house is for the landlord first
  const who = () => { C.textContent = ''; L = []; const S = E('select'); S.setAttribute('aria-label', t('rppick')); S.append(new Option(t('rppick'), ''), ...WHO.map((w, i) => new Option(w.n, i)), new Option(t('rpother'), 'x')); S.value = mine; S.onkeydown = e => e.stopPropagation(); S.onchange = () => { mine = S.value; who(); fill(); C.querySelector('select').focus(); }; const D = E('div'); D.append(S); if (mine === 'x') D.append(E('p', 'd', t('rpask'))); else if (mine) D.append(one(WHO[+mine])); if (kind === 2) C.append(one(CITY), D, one(RENO)); else C.append(D, one(RENO), one(CITY)); };
  B.append(E('p', 'd', t('rpfoot')));
  function fill() { M.textContent = message(kind, P.value, N.value); for (const [a, m] of L) a.href = 'mailto:'+m+'?subject='+encodeURIComponent(t('rpsub', t('rpk'+kind)))+'&body='+encodeURIComponent(M.textContent); } who(); fill();
}
