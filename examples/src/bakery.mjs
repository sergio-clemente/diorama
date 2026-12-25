/** The fourth example: work that goes round. A bakery bakes the same bread again until people like it. All of it is invented. */
export const id = 'example-bakery'
export const order = 4
const INK = '#17324A', ROSE = '#C93A5E', TEAL = '#5BA7A3', GOLD = '#F2A93B', CRUST = '#B5682C', WHITE = '#FFFFFF'
/** A step's drawing, standing on the bottom edge. */
const draw = body => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 138 100"><ellipse cx="69" cy="94" rx="42" ry="5" fill="${INK}" opacity=".14"/>${body}</svg>`
const pen = (d, w = 4, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const art = {
  recipe: draw(`<rect x="40" y="16" width="58" height="76" rx="5" fill="${TEAL}"/><rect x="50" y="16" width="48" height="76" rx="4" fill="${WHITE}"/>${pen('M60 34H88M60 47H88M60 60H78')}<path d="M94 72l18-26 8 6-18 26-10 4z" fill="${ROSE}"/>`),
  oven: draw(`<rect x="28" y="20" width="82" height="73" rx="9" fill="${INK}"/><rect x="38" y="42" width="62" height="40" rx="6" fill="${GOLD}"/><path d="M47 74c0-26 44-26 44 0z" fill="${CRUST}"/>${pen('M59 62l5-7M71 60l5-7', 3.4, '#F7DDB4')}<circle cx="44" cy="31" r="4" fill="${WHITE}"/><circle cx="57" cy="31" r="4" fill="${WHITE}"/><rect x="70" y="28" width="30" height="6" rx="3" fill="${TEAL}"/>`),
  taste: draw(`<circle cx="46" cy="42" r="17" fill="#E3A57A"/><path d="M20 93c0-34 52-34 52 0z" fill="${TEAL}"/><circle cx="92" cy="42" r="17" fill="#8E5B3C"/><path d="M66 93c0-34 52-34 52 0z" fill="${ROSE}"/>${pen('M39 47c3 6 11 6 14 0M85 47c3 6 11 6 14 0', 3.2)}<path d="M58 74c0-15 22-15 22 0z" fill="${CRUST}"/><rect x="54" y="73" width="30" height="5" rx="2.5" fill="${WHITE}"/>`),
  notes: draw(`<rect x="36" y="14" width="66" height="79" rx="6" fill="${CRUST}"/><rect x="43" y="22" width="52" height="64" rx="3" fill="${WHITE}"/><rect x="55" y="8" width="28" height="13" rx="4" fill="${INK}"/>${pen('M52 39l4 4 7-9M52 57l4 4 7-9', 3.4, ROSE)}${pen('M71 40H87M71 58H87M52 75H80', 3.4)}`),
  bowl: draw(`<path d="M26 50H112C112 82 90 93 69 93S26 82 26 50z" fill="${TEAL}"/><path d="M33 50c8-24 64-24 72 0z" fill="#F7E7C6"/><path d="M84 42L104 8" stroke="${CRUST}" stroke-width="8" stroke-linecap="round"/><path d="M26 50H112" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`),
  shop: draw(`<rect x="28" y="42" width="82" height="51" fill="${WHITE}"/>${pen('M28 42V93H110V42', 3.6)}<path d="M22 42l9-26h76l9 26c0 10-16 10-16 0 0 10-15 10-15 0 0 10-16 10-16 0 0 10-16 10-16 0 0 10-15 10-15 0 0 10-16 10-16 0z" fill="${ROSE}"/><path d="M44 16h12l-4 26H37zM69 16h13l3 26H69z" fill="${WHITE}" opacity=".5"/><rect x="60" y="62" width="19" height="31" fill="${INK}"/><rect x="86" y="62" width="16" height="14" fill="${GOLD}"/><rect x="36" y="62" width="16" height="14" fill="${GOLD}"/>`),
}
/** Roofs of a small town, low on the horizon. */
const town = (() => {
  let s = '', x = 0
  const wide = [74, 58, 90, 66, 48, 82, 70, 96, 56, 78, 62, 88, 52, 72, 84, 60], high = [54, 78, 46, 88, 62, 50, 96, 58, 74, 52, 84, 60, 70, 48, 80, 56], hue = ['#8DB6BB', '#9CC3C4', '#83ADB4']
  wide.forEach((w, i) => { const h = high[i], y = 170 - h; s += `<path d="M${x} 170V${y}l${w / 2}-${18 + (i % 3) * 8}l${w / 2} ${18 + (i % 3) * 8}V170z" fill="${hue[i % 3]}"/><rect x="${x + w / 2 - 6}" y="${y + 14}" width="12" height="15" rx="2" fill="#EAF3F1"/>`; x += w })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} 170">${s}</svg>`
})()
export const board = {
  title: 'A bread worth the walk',
  goal: 'Bake one loaf that people cross the town for, and open the shop with it.',
  look: {
    name: 'First batch of the morning',
    palette: { surface: '#FFFFFF', ink: INK, muted: '#52687A', onSky: INK, accent: '#B4304F', part: TEAL },
    type: { display: 'bricolage', body: 'hanken' }, node: 'card', edge: 'curve', traveller: 'dot', corner: 14,
    backdrop: [{ kind: 'sky', colors: ['#C9E2EC', '#DFEDEE', '#F3EFE4'] }, { kind: 'sun', color: '#F9DFA6', x: 0.82, y: 0.6, size: 0.16, depth: 0.04 }, { kind: 'svg', svg: town, x: -0.03, y: 0.1, width: 1.06, foot: true, depth: 0.1 }, { kind: 'hills', color: '#A3C8C5', height: 0.2, seed: 4, depth: 0.18 }, { kind: 'hills', color: '#80AFB0', height: 0.11, seed: 9, depth: 0.3 }],
  },
  tracks: [{ id: 'bread', title: 'The bread', color: ROSE }, { id: 'shop', title: 'The shop', color: '#2B7A86' }],
  nodes: [
    { id: 'recipe', title: 'Pick a recipe', track: 'bread', state: 'done', picture: art.recipe, text: 'A sourdough with a little rye. It keeps for four days, so nobody has to come every morning.' },
    { id: 'bake', title: 'Bake a batch', track: 'bread', state: 'done', picture: art.oven, by: 'Ines', text: 'Twelve loaves, always in the same oven, so only the recipe changes.' },
    { id: 'taste', title: 'Let ten people taste', track: 'bread', state: 'working', progress: 0.6, by: 'Tom', now: 'Six of ten have tasted', picture: art.taste, text: 'Ten neighbours, who do not know which batch they get.' },
    { id: 'notes', title: 'Write down what they say', track: 'bread', state: 'planned', picture: art.notes, text: 'In their own words. “Dry” and “plain” ask for different changes.' },
    { id: 'change', title: 'Change one thing', track: 'bread', state: 'planned', picture: art.bowl, text: 'Only one at a time, so we know what made the difference.' },
    { id: 'open', title: 'Open the shop', type: 'milestone', track: 'shop', state: 'planned', picture: art.shop, text: 'One bread, baked twice a day. The rest can come later.' },
  ],
  edges: [{ from: 'recipe', to: 'bake', track: 'bread' }, { from: 'taste', to: 'open', track: 'shop' }],
  loops: [{ id: 'batches', title: 'Bake, taste, change', steps: ['bake', 'taste', 'notes', 'change'], until: '9 of 10 come back for it', past: [
    { at: '2026-12-21T17:00', score: '5 of 10', ok: false, result: 'Half of them found it dry.', why: 'More water in the dough.' },
    { at: '2026-12-22T17:00', score: '7 of 10', result: 'Soft inside, but the crust was pale.', why: 'A hotter oven for the first ten minutes.' },
  ] }],
  notes: [
    { id: 'n-loop', on: 'batches', kind: 'why', text: 'Nobody can say how many rounds this takes, so the plan says what ends it instead: nine of ten people who would come back.' },
    { id: 'n-change', on: 'change', kind: 'tip', text: 'Changing two things at once saves a day now and costs three later.' },
  ],
  story: [
    { title: 'One good loaf', chapter: 'The idea', node: 'recipe', say: 'We could open with twenty breads. We would rather open with one that people talk about.' },
    { title: 'Round after round', chapter: 'Getting there', loop: 'batches', say: 'Each round changes one thing and asks ten people. The way out opens when nine of them would come back.' },
    { title: 'Closer every time', chapter: 'Getting there', node: 'taste', scene: 'closer', say: 'Two rounds in, the crust is what is left to fix.' },
    { title: 'Then we open', chapter: 'The shop', node: 'open', say: 'The day is not set. The bread decides it.' },
  ],
}
export const scenes = [
  { node: 'taste', scene: { id: 'closer', kind: 'chart', chart: 'bar', title: 'Closer every time', text: 'What ten people said about each round. The third is still being tasted.', unit: 'people of ten', labels: ['Would come back', 'Liked the crust', 'Liked the inside'], series: [{ name: 'Round 1', values: [5, 6, 4], color: '#8DB6BB' }, { name: 'Round 2', values: [7, 5, 9], color: '#B4304F' }] } },
]
export const people = [{ id: 'main', name: 'Claude', state: 'finished', tools: 9, from: 90 }, { id: 'ines', name: 'Ines', node: 'bake', state: 'finished', tools: 14, from: 80, to: 30 }, { id: 'tom', name: 'Tom', node: 'taste', state: 'finished', tools: 6, from: 28 }]
export const times = { recipe: [2900, 2800], bake: [80, 30], taste: [28] }
