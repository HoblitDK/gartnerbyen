// The card "Bus, letbane og taxi": the next departures by the timetable, from data/transit.json (Rejseplanen, CC BY 4.0; made by build/make_transit.py).
// It always goes by the real time in Odense, never by the slider for the time of day. Delays are not known here, so there is a link to the live board.
import { en, t } from './lang.js?v=1798805519';
const live = n => 'https://www.rejseplan.dk/bin/stboard.exe/mn?L=vs_rp4&boardType=dep&input='+n+'&ml=m&productsFilter=1111111111111111&protocol=https%3A&selectDate=today&start=yes&time=now';
// id: the place in poi.js that has the route. at: which stop in the file, side: its number there
export const STOPS = { tram: { n: 'Bolbro', at: 'tram', sides: [[8608704, ['mod centrum og SDU', 'towards the city and SDU']], [8608754, ['mod Tarup', 'towards Tarup']]], live: 8608704, each: 2 },
  buss: { n: 'Hauges Plads', d: ['mod centrum', 'towards the city'], at: 'hauges', sides: [[461014900]], live: 461014900, each: 3 }, busn: { n: 'Hauges Plads', d: ['væk fra centrum', 'away from the city'], at: 'hauges', sides: [[461123700]], live: 461123700, each: 3 },
  pma: { n: 'Prinsesse Maries Allé', at: 'pma', sides: [[461092700], [461096500]], live: 461092700, each: 2, out: true } };
const TAXI = [['Dantaxi', '48 48 48 48', 'https://dantaxi.dk/bestil-taxa-nu/'], ['Odense Taxa', '66 15 44 15', 'https://taxasyd.dk/beregn-din-pris/'], ['Odense Mini Taxi', '66 12 27 12', 'https://odenseminitaxi.dk/']];
let data = null, asked = null; const L = a => a[en ? 1 : 0];
export const getTransit = () => asked ||= fetch('data/transit.json?v=1.3').then(r => r.ok ? r.json() : Promise.reject(r.status)).then(d => data = d).catch(e => { asked = null; throw e; });
const clock = m => String(Math.floor(m/60)).padStart(2, '0')+(en ? ':' : '.')+String(m%60).padStart(2, '0');
// day number in the file and minutes after midnight, in Odense
export function odenseDay(ms) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Copenhagen', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(ms)).map(x => [x.type, +x.value])), f = data.from.split('-').map(Number); return { day: Math.round((Date.UTC(p.year, p.month-1, p.day)-Date.UTC(f[0], f[1]-1, f[2]))/864e5), min: p.hour*60+p.minute+p.second/60 }; }
// the next n departures: [line, direction, minutes from now, clock time, days ahead]. null when the timetable has run out
export function next(stop, side, n, ms) {
  const { day, min } = odenseDay(ms), R = data.stops[STOPS[stop].at].filter(r => +r.stop_id === side), o = []; if (day < 0 || !R.length || day >= R[0].days.length) return null;
  for (let a = 0; a < 7 && o.length < n; a++) { const d = []; for (const r of R) { if (day+a >= r.days.length) continue; for (const m of r.times[r.days[day+a]]) if (a || m >= Math.floor(min)) d.push([r.line, r.to, a*1440+m-min, m, a]); } d.sort((x, y) => x[2]-y[2]); o.push(...d.slice(0, n-o.length)); }
  return o;
}
const when = ([, , w, m, a]) => a > 1 || a && w > 180 ? [a > 1 ? L([['søn.', 'man.', 'tirs.', 'ons.', 'tors.', 'fre.', 'lør.'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']])[(4+dayNow+a)%7] : t('trtom'), clock(m)] : w < 1 ? [t('trnow'), clock(m)] : w > 60 ? [clock(m), ''] : [Math.floor(w)+' min.', clock(m)]; let dayNow = 0;
const El = (n, c, x) => { const e = document.createElement(n); if (c) e.className = c; if (x) e.textContent = x; return e; }, Out = (x, u, c) => { const a = El('a', c, x); a.href = u; if (!u.startsWith('tel:')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; };
// the rows for one stop
export function board(id, ms) {
  const B = El('div', 'deps'), s = STOPS[id]; if (!data) { B.append(El('p', 'd', t('trget'))); return B; } dayNow = odenseDay(ms).day; let n = 0, old = false;
  for (const [side, name] of s.sides) { const R = next(id, side, s.each, ms); if (!R) { old = true; continue; } if (name && R.length) B.append(El('b', 'side', L(name))); for (const r of R) { const d = El('div', 'dep'), [a, b] = when(r), w = El('span', 'w', a); if (b) w.append(El('small', '', b)); d.append(El('i', '', r[0] === 'L' ? t('trl') : r[0]), El('span', '', t('trto', r[1])), w); B.append(d); n++; } }
  if (old) B.append(El('p', '', t('trold'))); else if (!n) B.append(El('p', '', t('trnone'))); return B;
}
// the next departures one can reach on foot: at least the walk and two minutes more. [[direction, ['14.37', '14.45']]], or null when there is nothing sure to say
export function reach(id, walk, ms) {
  if (!data || !STOPS[id]) return null; const o = []; for (const [side, name] of STOPS[id].sides) { const R = next(id, side, 40, ms); if (!R) return null; const A = R.filter(r => r[2] >= walk+2 && r[2] < 180).slice(0, innerHeight < 620 ? 1 : 2); if (A.length) o.push([name ? L(name).replace(/ (og|and) SDU$/, '') : STOPS[id].d ? L(STOPS[id].d) : L([STOPS[id].n, STOPS[id].n]), A.map(r => clock(r[3]))]); } return o.length ? o : null;
}
export const liveLink = id => Out(t('trlive'), live(STOPS[id].live), 'btn');
// the whole card. o: { tab, ms, minutes(id), go(id), house, show(tab) }
export function transitCard(B, o) {
  B.textContent = ''; const T = El('div', 'tabs tr'); [t('trt0'), t('trt1'), t('trt2')].forEach((n, i) => { const b = El('button', 'g', n); b.setAttribute('aria-pressed', i === o.tab); b.onclick = () => o.show(i); T.append(b); }); B.append(T);
  if (o.tab < 2) B.append(El('p', 'd trc', t('trclock', new Date(o.ms).toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Copenhagen' }).replace(':', '.'))));
  if (o.tab === 2) { B.append(El('p', '', o.house ? t('txat', o.house) : t('txat0'))); for (const [n, tel, u] of TAXI) { B.append(El('b', 'txn', n)); const r = El('div', 'txr'); r.append(Out(t('txcall', tel), 'tel:+45'+tel.replace(/ /g, ''), 'btn y'), Out(t('txweb'), u, 'btn')); B.append(r); } B.append(El('p', 'd', t('txnote'))); return; }
  for (const id of o.tab ? ['buss', 'busn', 'pma'] : ['tram']) { const s = STOPS[id], h = El('div', 'stop'), l = El('div'), m = s.out ? null : o.minutes(id); l.append(El('b', '', s.n+(s.d ? ', '+L(s.d) : '')), El('small', '', s.out ? t('trout') : m ? t('trwalk', m) : t('trhere'))); h.append(l); if (!s.out && m) { const b = El('button', 'y', t('trshow')); b.onclick = () => o.go(id); h.append(b); } B.append(h, board(id, o.ms)); }
  B.append(liveLink(o.tab ? 'busn' : 'tram'));
}
