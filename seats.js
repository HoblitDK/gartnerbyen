// Walks with benches: short round walks past the places to sit that a photo or the map confirms (ideas/benches_checked.json). The other benches in the model are guesses, so they are not counted.
// The lengths are measured along the page's own ways (ideas/tests/legs.mjs). None of the walks passes the stairs we know of.
import { en } from './lang.js?v=1798808116';
const L = (d, e) => en ? e : d;
export const SEATS = { lake: [['Søen', 'The lake'], -58.5, -40], table: [['De lange borde i parken', 'The long tables in the park'], -7.5, 98], swing: [['Bænken ved gyngen', 'The bench by the swing'], 19.6, 59.3], yard1: [['Den første bænk i gården', 'The first bench in the yard'], 87.6, 129.8], yard2: [['Den anden bænk i gården', 'The second bench in the yard'], 103.6, 117.4], tower: [['Bænkene ved tårnene', 'The benches by the towers'], -178.7, 129.8], c3: [['Den første bænk ved Cirkuspladsen', 'The first bench at Cirkuspladsen'], -268.6, 46.4], c2: [['Den anden bænk ved Cirkuspladsen', 'The second bench at Cirkuspladsen'], -250.9, 35.4], c1: [['Den tredje bænk ved Cirkuspladsen', 'The third bench at Cirkuspladsen'], -239.4, -74.9], street: [['Bænken ved Middelfartvej', 'The bench by Middelfartvej'], -191.7, 271.4] };
// name, the stops, and the metres from each stop to the next. The walk ends where it began
export const WALKS = [
  [['Den korte tur i Gartnerbyen', 'The short walk in Gartnerbyen'], ['table', 'swing', 'yard1', 'yard2', 'table'], [115, 146, 24, 144]],
  [['Turen til tårnene', 'The walk to the towers'], ['table', 'tower', 'table'], [258, 259]],
  [['Turen om Cirkuspladsen', 'The walk round Cirkuspladsen'], ['tower', 'c3', 'c2', 'c1', 'tower'], [207, 20, 137, 281]]];
// for walks with a dog: the same ways, with no stairs we know of and round the courtyards. The last word says that it is not about sitting
export const DOGS = [
  [['Kort', 'Short'], ['table', 'lake', 'table'], [207, 206], 'dog'],
  [['Mellem', 'Medium'], ['table', 'lake', 'tower', 'table'], [207, 245, 259], 'dog'],
  [['Lang', 'Long'], ['table', 'lake', 'c1', 'c2', 'tower', 'table'], [207, 370, 133, 188, 259], 'dog']];
export const seatName = k => SEATS[k][0][en ? 1 : 0];
export const nearest = (x, z) => Object.keys(SEATS).filter(k => k !== 'lake').sort((a, b) => Math.hypot(SEATS[a][1]-x, SEATS[a][2]-z)-Math.hypot(SEATS[b][1]-x, SEATS[b][2]-z))[0];
const ten = m => Math.round(m/10)*10;
// quietly, about 50 metres a minute
export const about = w => { const s = w[2].reduce((a, b) => a+b, 0); return [L('Ca. ', 'About ')+ten(s)+L(' m, ', ' m, ')+Math.round(s/50)+L(' minutter i roligt tempo.', ' minutes at an easy pace.'), L('Højst ', 'At most ')+Math.ceil(Math.max(...w[2])/10)*10+L(' m mellem to steder at sidde.', ' m between two places to sit.')]; };
