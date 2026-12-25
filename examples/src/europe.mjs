/** The sixth example: drawings standing straight on a tilted map, without blocks. A month around Europe by train. The people, the prices and the hours are invented. */
import { cell, map } from '../art/europe.mjs'
import { landmarks } from '../art/landmarks.mjs'
export const id = 'example-europe'
export const order = 6
const stop = (id, title, more) => ({ id, title, picture: landmarks[id], at: cell(id), ...more })
export const board = {
  title: 'Thirty days around Europe',
  goal: 'See eleven cities in one month, by train wherever a train goes.',
  look: {
    name: 'A relief map on the kitchen table', tilt: true,
    palette: { surface: '#FFFDF6', ink: '#22304A', muted: '#5B6579', onSky: '#FFFFFF', accent: '#C7443A', part: '#5E9DBC', states: { done: '#2C7A55', working: '#2A6FB0', waiting: '#B35C00' } },
    type: { display: 'fredoka', body: 'hanken' }, node: 'card', edge: 'trail', traveller: 'train', corner: 12,
    backdrop: [{ kind: 'sky', colors: ['#2B6289', '#33719A'], angle: 160 }],
    floor: { pattern: 'waves', line: '#5B97BC' },
    ground: map(),
  },
  tracks: [{ id: 'west', title: 'The west', color: '#D9493F' }, { id: 'north', title: 'The north', color: '#2F7D8C' }, { id: 'south', title: 'The south', color: '#A85A9A' }],
  nodes: [
    stop('lisbon', 'Start in Lisbon', { type: 'decision', track: 'west', state: 'done', scene: 'days', text: 'Three nights. The trip begins where May is already warm, and follows the summer.', rejected: [{ title: 'Start in Athens', why: 'It ends in the cool north, with the heavy clothes carried all the way.' }, { title: 'Start in Paris', why: 'Then some track is travelled twice.' }] }),
    stop('barcelona', 'Four nights in Barcelona', { track: 'west', state: 'done', by: 'Mara', text: 'A room near the sea, and the church in the last light of the afternoon.', items: [{ text: 'Room booked', done: true }, { text: 'Church tickets for 17:30', done: true }] }),
    stop('paris', 'Paris by fast train', { track: 'west', state: 'done', by: 'Mara', text: 'Three nights on the left bank. The seats were half the price ten weeks ahead.' }),
    stop('amsterdam', 'A canal house', { track: 'north', state: 'working', progress: 0.5, by: 'Jon', now: 'Two rooms left to compare', text: 'Three nights in Amsterdam, in a narrow house with steep stairs.' }),
    stop('copenhagen', 'Copenhagen by bike', { track: 'north', state: 'planned', due: '2027-05-14', text: 'Two nights, two bikes, and a swim in the harbour if we dare.' }),
    stop('berlin', 'Berlin or Hamburg?', { type: 'question', track: 'north', state: 'waiting', scene: 'choice', text: 'There is time for one of them on the way south.' }),
    stop('prague', 'Prague at sunrise', { track: 'north', state: 'planned', due: '2027-05-19', text: 'On the bridge at five, before anyone else.' }),
    stop('vienna', 'One evening in Vienna', { track: 'south', state: 'working', progress: 0.3, by: 'Ines', now: 'Asking for concert tickets', text: 'Two nights: a concert on the first, the great wheel on the second.' }),
    stop('venice', 'Wake up in Venice', { track: 'south', state: 'done', by: 'Ines', text: 'The night train arrives at half past eight, with the whole day ahead.', items: [{ text: 'Two beds on the night train', done: true }, { text: 'A room for the second night', done: true }] }),
    stop('rome', 'Rome on foot', { track: 'south', state: 'planned', due: '2027-05-26', text: 'Three nights. Everything we want to see is a walk apart.' }),
    stop('athens', 'Last sunset in Athens', { type: 'milestone', track: 'south', state: 'planned', due: '2027-05-30', text: 'A ferry through the islands, and the temple above the city on the last evening.' }),
  ],
  edges: [
    { from: 'lisbon', to: 'barcelona', track: 'west', label: 'one short flight' }, { from: 'barcelona', to: 'paris', track: 'west', label: '7 hours' }, { from: 'paris', to: 'amsterdam', track: 'north', label: '3 hours' },
    { from: 'amsterdam', to: 'copenhagen', track: 'north', label: '11 hours' }, { from: 'copenhagen', to: 'berlin', track: 'north', label: '7 hours' }, { from: 'berlin', to: 'prague', track: 'north', label: '4 hours' },
    { from: 'prague', to: 'vienna', track: 'south', label: '4 hours' }, { from: 'vienna', to: 'venice', track: 'south', label: 'night train' }, { from: 'venice', to: 'rome', track: 'south', label: '4 hours' }, { from: 'rome', to: 'athens', track: 'south', label: 'ferry' },
  ],
  notes: [
    { id: 'n-venice', on: 'venice', kind: 'why', text: 'The night train was booked first. It has few beds, and the rest of the month could move around it.' },
    { id: 'n-amsterdam', on: 'amsterdam', kind: 'tip', text: 'Bags of more than ten kilos are hard on these stairs. Ask for the first floor.' },
    { id: 'n-athens', on: 'athens', kind: 'explain', text: 'The last two days are left empty on purpose.', more: 'If a ferry is cancelled by wind, the trip still ends in time for the flight home.' },
  ],
  story: [
    { title: 'A month, a map and one bag', chapter: 'The idea', say: 'Eleven cities in thirty days. The trip follows the warm weather, and goes by train wherever a train goes.' },
    { title: 'Begin where it is warm', chapter: 'The west', node: 'lisbon', frame: ['lisbon', 'barcelona', 'paris'], say: 'Lisbon, Barcelona and Paris are booked. May is mild there, and not yet full.' },
    { title: 'Up to the north', chapter: 'The north', node: 'amsterdam', frame: ['amsterdam', 'copenhagen'], say: 'A narrow house in Amsterdam, then two bikes in Copenhagen when the evenings are long.' },
    { title: 'One choice left', chapter: 'The north', node: 'berlin', scene: 'choice', say: 'Berlin is bigger, Hamburg is on the water. Which one would you miss more?' },
    { title: 'To sleep in Vienna, to wake in Venice', chapter: 'The south', node: 'venice', frame: ['vienna', 'venice'], say: 'The night train saves a day and a hotel. It was the first thing we booked.' },
    { title: 'The last sunset', chapter: 'The south', node: 'athens', say: 'A ferry to Greece, and two empty days in case the wind has other plans.' },
  ],
}
export const scenes = [
  { node: 'lisbon', scene: { id: 'days', kind: 'timeline', title: 'Thirty days', text: 'How many nights each city gets.', unit: 'May', bars: [
    ['lisbon', 'Lisbon', 1, 4, 'west'], ['barcelona', 'Barcelona', 4, 8, 'west'], ['paris', 'Paris', 8, 11, 'west'], ['amsterdam', 'Amsterdam', 11, 14, 'north'], ['copenhagen', 'Copenhagen', 14, 16, 'north'], ['berlin', 'Berlin or Hamburg', 16, 19, 'north'],
    ['prague', 'Prague', 19, 21, 'north'], ['vienna', 'Vienna', 21, 23, 'south'], ['venice', 'Venice', 24, 26, 'south'], ['rome', 'Rome', 26, 29, 'south'], ['athens', 'Athens', 30, 31, 'south'],
  ].map(([id, title, start, end, track]) => ({ id, title, start, end, track })) } },
  { node: 'berlin', scene: { id: 'choice', kind: 'compare', title: 'Berlin or Hamburg?', text: 'Both lie on the way to Prague.', before: { title: 'Berlin', items: ['Seven hours from Copenhagen', 'Museums for a week of rain', 'Four hours to Prague'] }, after: { title: 'Hamburg', items: ['Five hours from Copenhagen', 'The harbour, and a boat to dinner', 'Seven hours to Prague'] } } },
]
export const people = [{ id: 'main', name: 'Claude', state: 'finished', tools: 17, from: 240 }, { id: 'mara', name: 'Mara', node: 'paris', state: 'finished', tools: 12, from: 220, to: 90 }, { id: 'jon', name: 'Jon', node: 'amsterdam', state: 'finished', tools: 9, from: 85 }, { id: 'ines', name: 'Ines', node: 'vienna', state: 'finished', tools: 11, from: 200 }]
export const times = { lisbon: [240, 225], barcelona: [220, 170], paris: [168, 90], amsterdam: [85], venice: [200, 150], vienna: [60], berlin: [30] }
