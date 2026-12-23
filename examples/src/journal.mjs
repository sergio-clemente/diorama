/** The second example: a research study, kept as a naturalist's journal. The study, its people and its numbers are invented. */
import { cards, meadow, page, parts, sunprint } from '../art/ink.mjs'
export const id = 'example-journal'
export const order = 2
export const board = {
  title: 'Moths and street lamps',
  goal: 'Find out whether white street lamps keep moths away from the flowers they pollinate, and what the town could change.',
  look: {
    name: 'Meadow journal',
    palette: { surface: '#FBFCF7', ink: '#22352B', muted: '#55645A', onSky: '#22352B', accent: '#A8325A', part: '#93AE77', states: { working: '#2F62B0', done: '#4B7434', waiting: '#A4600A', blocked: '#8A3F66', planned: '#7C8A80' } },
    type: { display: 'fell', body: 'alegreya' },
    node: 'note', edge: 'thread', traveller: 'none', corner: 8, pace: 1.3,
    backdrop: [
      { kind: 'sky', colors: ['#DDE5D7', '#E7ECDF', '#CFDBC9'] },
      { kind: 'svg', svg: page(), x: -0.08, y: -0.06, width: 1.18, depth: 0.08 },
      { kind: 'svg', svg: sunprint(), x: 0.83, y: 0.57, width: 0.15, depth: 0.16 },
      { kind: 'svg', svg: meadow(9, false), x: -0.05, y: -0.03, width: 1.1, foot: true, depth: 0.28 },
      { kind: 'svg', svg: meadow(4, true), x: -0.08, y: -0.06, width: 1.16, foot: true, depth: 0.5 },
    ],
  },
  tracks: [{ id: 'field', title: 'From the field', color: '#5B8A3C' }, { id: 'count', title: 'Counting', color: '#3B62B5' }, { id: 'mean', title: 'What it means', color: '#B03A63' }, { id: 'share', title: 'Sharing it', color: '#B9801B' }],
  nodes: [
    { id: 'question', title: 'Where did the moths go?', type: 'milestone', track: 'field', state: 'done', at: { col: 0, row: 1 }, picture: cards.question, text: 'The town changed its lamps to bright white ones. Two summers later, people noticed fewer moths and fewer seeds in the meadows nearby.' },
    { id: 'notebooks', title: 'Read twelve field notebooks', track: 'field', state: 'done', at: { col: 1, row: -0.1 }, picture: cards.notebooks, text: 'Twelve meadows, one notebook each. Every count is copied into one table, with the page it came from.', items: [{ text: 'Meadows 1 to 6, near lamps', done: true }, { text: 'Meadows 7 to 12, dark', done: true }, { text: 'A photo of each page kept beside its numbers', done: true }] },
    { id: 'names', title: 'Check every moth’s name', track: 'field', state: 'done', at: { col: 1, row: 0.9 }, picture: cards.names, text: 'Old names, nicknames and spelling mistakes are matched to one list, so the same moth is never counted twice.' },
    { id: 'reading', title: 'See what others found', track: 'mean', state: 'done', at: { col: 1, row: 1.9 }, picture: cards.reading, text: 'Earlier studies, read for how they counted as well as what they concluded.' },
    { id: 'counts', title: 'Count moths by distance', track: 'count', state: 'done', at: { col: 2, row: 0.1 }, picture: cards.moths, text: 'How many moths there were beside a lamp, and 25, 50 and 100 metres away from it.', scene: 'by-distance' },
    { id: 'fair', title: 'What counts as a visit?', type: 'decision', track: 'count', state: 'done', at: { col: 2, row: 1.1 }, picture: cards.visit, text: 'A moth must touch the middle of the flower. Hovering near it does not count.', scene: 'fair-count' },
    { id: 'half', title: 'Half as many near lamps', type: 'finding', track: 'count', state: 'done', at: { col: 3, row: -0.05 }, picture: cards.half, text: 'Beside a white lamp there were 21 moths a night on average. A hundred metres away there were 44.' },
    { id: 'pollen', title: 'Trace pollen, wing to seed', track: 'count', state: 'working', progress: 0.55, by: 'Noor', now: 'Matching pollen photos from meadow 5', at: { col: 3, row: 0.95 }, picture: cards.pollen, text: 'Fewer moths matter most if less pollen travels. Each pollen grain is matched to the plant it came from.', scene: 'wing-to-table' },
    { id: 'seven', title: 'Do we keep meadow seven?', type: 'question', track: 'mean', state: 'waiting', at: { col: 3, row: 1.95 }, picture: cards.seven, text: 'Meadow seven should be dark, but a farm lamp was switched on halfway through the summer.' },
    { id: 'web', title: 'Who else needs the moths', track: 'mean', state: 'done', at: { col: 4, row: 0.05 }, picture: cards.web, text: 'Moths carry pollen, and they are food. When they leave, others notice.', scene: 'moth-web' },
    { id: 'light', title: 'Is it the light itself?', type: 'milestone', track: 'mean', state: 'planned', at: { col: 4, row: 1.1 }, picture: cards.light, text: 'The main question, answered with the lamp on, off, and amber.', scene: 'three-lamps' },
    { id: 'doubt', title: 'Try to prove us wrong', track: 'mean', state: 'planned', at: { col: 4, row: 2.1 }, picture: cards.doubt, text: 'Rain, traffic and mowing could explain the same numbers. Each one gets a fair chance.', items: [{ text: 'Rainy nights' }, { text: 'Busy roads' }, { text: 'Mowing dates' }] },
    { id: 'paper', title: 'Write the paper', type: 'output', track: 'share', state: 'planned', at: { col: 5, row: 0.45 }, picture: cards.paper, text: 'With the table, the photos and every step, so that anyone can repeat it.', scene: 'paper-parts' },
    { id: 'town', title: 'One page for the town', type: 'output', track: 'share', state: 'planned', at: { col: 5, row: 1.6 }, picture: cards.town, text: 'What we found, in words a council meeting can use.', scene: 'town-page' },
    { id: 'answer', title: 'An answer the town can use', type: 'milestone', track: 'share', state: 'planned', at: { col: 6, row: 1 }, picture: cards.answer, text: 'Which lamps to change first, what it costs, and what should return.' },
  ],
  edges: [
    ['question', 'notebooks', 'field'], ['question', 'names', 'field'], ['question', 'reading', 'mean'], ['notebooks', 'counts', 'count'], ['names', 'counts', 'count'], ['names', 'fair', 'count'], ['reading', 'fair', 'mean'],
    ['counts', 'half', 'count'], ['fair', 'pollen', 'count'], ['fair', 'seven', 'mean'], ['half', 'web', 'mean'], ['half', 'light', 'mean'], ['pollen', 'light', 'mean'], ['seven', 'light', 'mean'], ['seven', 'doubt', 'mean'],
    ['web', 'paper', 'share'], ['light', 'paper', 'share'], ['light', 'town', 'share'], ['doubt', 'town', 'share'], ['paper', 'answer', 'share'], ['town', 'answer', 'share'],
  ].map(([from, to, track]) => ({ from, to, track })),
  notes: [
    { id: 'n-names', on: 'names', kind: 'tip', text: 'Three notebooks used a local nickname for the same moth. Without this step it would have looked like three rare species.' },
    { id: 'n-half', on: 'half', kind: 'warning', text: 'Fewer moths near lamps does not yet prove that the light is the cause. That is what the next steps are for.' },
    { id: 'n-seven', on: 'seven', kind: 'why', text: 'Leaving it out makes the result look cleaner. Keeping it, with a note, is more honest. The choice should be yours, and made before we see what it does to the result.', more: 'A third way is to split its nights: count those before the farm lamp as dark, and those after it as lit. That gives us eleven nights on one side and nine on the other.' },
    { id: 'n-fair', on: 'fair', kind: 'why', text: 'Two people watched the same film and counted 31 and 52 visits. With this rule they counted 34 and 35.' },
    { id: 'n-bat', on: 'moth-web:bat', kind: 'explain', text: 'Some bats gather at lamps, because the moths there are easy to catch. It helps them for one night, not for a summer.' },
  ],
  story: [
    { title: 'A quiet summer', chapter: 'The question', node: 'question', say: 'The town changed its lamps. Two summers later the meadows were quieter. We want to know if the two are connected.' },
    { title: 'Twelve notebooks, one table', chapter: 'The evidence', frame: ['notebooks', 'names', 'reading'], say: 'Everything starts with what people wrote down at night, in the rain, by torchlight. We checked every page and every name.' },
    { title: 'Agree how to count', chapter: 'The evidence', node: 'fair', scene: 'fair-count', say: 'Before counting anything, we settled what a visit is. Drag the line to see what the rule changed.' },
    { title: 'Fewer moths near the lamps', chapter: 'The evidence', node: 'counts', scene: 'by-distance', say: 'This is the first clear result. The closer to a white lamp, the fewer moths.' },
    { title: 'We need you here', chapter: 'The meaning', node: 'seven', say: 'One meadow does not fit, and we know why. Whether to keep it is a judgement, so we are asking you.' },
    { title: 'It is not only about moths', chapter: 'The meaning', node: 'web', scene: 'moth-web', say: 'Follow the lines to see who depends on them.' },
    { title: 'Three lamps, one meadow', chapter: 'The meaning', node: 'light', scene: 'three-lamps', say: 'Change the lamp and watch what the moths do. This is the idea we still have to test.' },
    { title: 'Something the town can use', chapter: 'Sharing it', frame: ['paper', 'town', 'answer'], say: 'A paper so others can check us, and one plain page so the council can act.' },
  ],
  views: ['timeline'],
}

export const scenes = [
  { node: 'counts', scene: {
    id: 'by-distance', kind: 'chart', chart: 'bar', title: 'The closer, the fewer', text: 'Moths counted in one night, on average, by distance from the nearest lamp.', unit: 'moths a night',
    labels: ['At the lamp', '25 m', '50 m', '100 m'], series: [{ name: 'White lamps', values: [21, 29, 38, 44], color: '#3B62B5' }, { name: 'The old amber lamps', values: [36, 40, 43, 45], color: '#B9801B' }],
  } },
  { node: 'fair', scene: {
    id: 'fair-count', kind: 'compare', title: 'What counts as a visit?', text: 'Two people watched the same two hours of film.',
    before: { title: 'Without a rule', items: ['Noor counted 31 visits', 'Felix counted 52 visits', 'Hovering was a visit for one of them'] },
    after: { title: 'With the rule', items: ['Noor counted 34 visits', 'Felix counted 35 visits', 'The moth must touch the middle of the flower'] },
  } },
  { node: 'pollen', scene: {
    id: 'wing-to-table', kind: 'flow', title: 'From a wing to a number', text: 'How a few grains of dust become evidence.',
    parts: [{ id: 'swab', title: 'Brush the wing', kind: 'function', picture: parts.swab, text: 'A soft brush. The moth flies off unharmed.' }, { id: 'slide', title: 'Glass slide', kind: 'file', picture: parts.slide, text: 'Labelled with the meadow, the night and the moth.' }, { id: 'scope', title: 'Microscope photo', kind: 'function', picture: parts.microscope, text: 'Four photos for each slide.' }, { id: 'key', title: 'Pollen guide', kind: 'page', picture: parts.key, text: 'Pictures of the pollen of 40 local plants.' }, { id: 'table', title: 'The big table', kind: 'database', picture: parts.table, text: 'One row for each grain.' }],
    links: [{ from: 'swab', to: 'slide' }, { from: 'slide', to: 'scope' }, { from: 'scope', to: 'key', label: '1,140 photos' }, { from: 'key', to: 'table', kind: 'data' }],
    steps: [{ title: 'A soft brush', text: 'Pollen sticks to a moth’s face and wings. A brush collects it without harm.', focus: ['swab', 'slide'], send: ['swab--slide'] }, { title: 'A closer look', text: 'Every slide is photographed, so anyone can check our work later.', focus: ['slide', 'scope'], send: ['slide--scope'] }, { title: 'Whose pollen is it?', text: 'Each shape is compared with the guide. Unclear ones are marked as unknown, never guessed.', focus: ['scope', 'key'], send: ['scope--key'] }, { title: 'Into the table', text: 'Now we can ask which flowers the moths still reach.', focus: ['key', 'table'], send: ['key--table'] }],
  } },
  { node: 'web', scene: {
    id: 'moth-web', kind: 'map', title: 'Who else needs the moths', text: 'One small animal, and everything tied to it.',
    parts: [
      { id: 'lamp', title: 'Street lamp', kind: 'external', at: { col: 0, row: 1 }, picture: parts.lamp, text: 'Draws moths in and keeps them circling.' },
      { id: 'moth', title: 'Moths', kind: 'service', at: { col: 1.15, row: 1 }, picture: parts.moth, text: 'They fly between flowers all night, long after the bees are asleep.' },
      { id: 'flower', title: 'Night flowers', kind: 'service', at: { col: 2.3, row: 0 }, picture: parts.flower, text: 'Evening primrose and campion open at dusk.' },
      { id: 'seed', title: 'Seeds', kind: 'service', at: { col: 3.4, row: 0 }, picture: parts.seed, text: 'No pollen, no seeds. No seeds, fewer flowers next year.' },
      { id: 'caterpillar', title: 'Caterpillars', kind: 'service', at: { col: 2.3, row: 1 }, picture: parts.caterpillar, text: 'Next year’s moths, if they are not eaten first.' },
      { id: 'bird', title: 'Nesting birds', kind: 'service', at: { col: 3.4, row: 1 }, picture: parts.bird, text: 'Young birds are fed on caterpillars.' },
      { id: 'bat', title: 'Bats', kind: 'service', at: { col: 2.3, row: 2 }, picture: parts.bat, text: 'They hunt moths on the wing.' },
    ],
    links: [{ from: 'lamp', to: 'moth', kind: 'event', label: 'Draws them in' }, { from: 'moth', to: 'flower', kind: 'data', label: 'Pollen' }, { from: 'flower', to: 'seed' }, { from: 'moth', to: 'caterpillar', label: 'Eggs' }, { from: 'caterpillar', to: 'bird', label: 'Food' }, { from: 'moth', to: 'bat', label: 'Food' }],
    steps: [
      { title: 'Start with the moth', text: 'It looks like a small thing to lose.', focus: ['moth'] },
      { title: 'Pollen in the dark', text: 'Moths carry pollen between flowers that open at dusk. Those flowers then make seeds.', focus: ['moth', 'flower', 'seed'], send: ['moth--flower', 'flower--seed'] },
      { title: 'Food for others', text: 'Caterpillars feed young birds, and grown moths feed bats.', focus: ['caterpillar', 'bird', 'bat', 'moth'], send: ['moth--caterpillar', 'caterpillar--bird', 'moth--bat'] },
      { title: 'Now add a lamp', text: 'A moth that circles a lamp all night does none of this.', focus: ['lamp', 'moth'], send: ['lamp--moth'] },
    ],
  } },
  { node: 'paper', scene: {
    id: 'paper-parts', kind: 'tree', title: 'What goes in the paper', text: 'Each claim points to the evidence under it.',
    root: { name: 'Moths and street lamps', children: [
      { name: 'What we asked', state: 'done' },
      { name: 'What we counted', children: [{ name: 'Moths by distance', state: 'done', text: '12 meadows, 20 nights' }, { name: 'Visits to flowers', state: 'done', text: '480 hours of film' }, { name: 'Pollen on wings', state: 'working', text: '1,140 photos, 627 matched' }] },
      { name: 'What could fool us', text: 'Rain, roads and mowing', children: [{ name: 'Meadow seven', state: 'waiting', text: 'Waiting for your choice' }] },
      { name: 'What we think it means', state: 'planned' },
    ] },
  } },
  { node: 'town', scene: {
    id: 'town-page', kind: 'mockup', frame: 'browser', title: 'One page for the town', text: 'A draft. The numbers stay empty until the study is finished.',
    blocks: [{ id: 'head', kind: 'title', label: 'Better lamps, busier meadows' }, { id: 'lead', kind: 'text', label: 'What twelve meadows told us about our street lights, and three things we can do.' }, { id: 'map', kind: 'map', note: 'The 40 lamps that matter most' }, { id: 'list', kind: 'list', items: ['Change these lamps to amber', 'Dim them after midnight', 'Mow the banks in September'] }, { id: 'go', kind: 'button', label: 'See the evidence' }],
    steps: [{ title: 'Say it in one line', text: 'A reader should know the answer before they scroll.', focus: ['head', 'lead'] }, { title: 'Show where', text: 'People look for their own street first.', focus: ['map'] }, { title: 'End with what to do', text: 'Three actions, each with a cost beside it.', focus: ['list', 'go'] }],
  } },
  { node: 'light', scene: {
    id: 'three-lamps', kind: 'handmade', title: 'Three lamps, one meadow', text: 'Choose a lamp and watch the moths. A simple model of the idea, not our data.',
    steps: [{ title: 'No lamp', text: 'In the dark, moths wander from flower to flower.' }, { title: 'A white lamp', text: 'Many are drawn in and circle. The flowers wait.' }, { title: 'An amber lamp', text: 'Most moths pass by, and the visits come back.' }],
    html: `<style>
.wrap{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr);gap:12px;align-content:center;max-height:640px;margin:auto 0}
.bar{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:var(--surface);border-radius:var(--corner);padding:12px 16px}
.set{display:flex;gap:6px}button{font:600 17px var(--body);color:var(--ink);background:#e3e9db;border:0;border-radius:6px;padding:9px 16px;cursor:pointer;transition:transform .14s ease-out,background-color .2s}
button:active{transform:scale(.97)}button[aria-pressed=true]{background:var(--ink);color:var(--surface)}button:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.count{font:600 18px var(--body);color:var(--ink)}.count b{font-size:26px;font-variant-numeric:tabular-nums}
svg{width:100%;height:100%;border-radius:var(--corner);background:#1c2f3d;display:block}
#glow{transition:opacity .6s}
</style>
<div class="wrap"><div class="bar"><div class="set" id="set"><button data-l="0">No lamp</button><button data-l="1">White lamp</button><button data-l="2">Amber lamp</button></div><div class="count"><b id="n">0</b> flower visits in <span id="t">0</span> s</div></div>
<svg viewBox="0 0 900 480" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Moths flying in a meadow at night"><defs><radialGradient id="g"><stop offset="0" stop-color="var(--c)" stop-opacity=".95"/><stop offset=".25" stop-color="var(--c)" stop-opacity=".42"/><stop offset="1" stop-color="var(--c)" stop-opacity="0"/></radialGradient></defs>
<path d="M0 330 Q220 270 460 318 T900 300 V480 H0Z" fill="#23404a"/><path d="M0 390 Q260 340 520 384 T900 370 V480 H0Z" fill="#2c5250"/>
<circle id="glow" cx="452" cy="120" r="250" fill="url(#g)"/><path d="M400 400 V124 C400 96 428 92 446 100" fill="none" stroke="#0f1d26" stroke-width="9" stroke-linecap="round"/><path d="M430 98 h44 l-9 22 h-26Z" fill="#0f1d26"/><ellipse id="bulb" cx="452" cy="121" rx="14" ry="5"/>
<g id="f"></g><g id="m"></g></svg></div>
<script>
const F=[[80,392],[190,360],[300,398],[560,392],[660,364],[760,396],[850,366]],still=matchMedia('(prefers-reduced-motion:reduce)').matches;
f.innerHTML=F.map(([x,y])=>'<path d="M'+x+' '+(y+90)+' Q'+(x+6)+' '+(y+40)+' '+x+' '+y+'" stroke="#7fa06a" stroke-width="4" fill="none"/><g transform="translate('+x+' '+y+')">'+[0,90,180,270].map(a=>'<path transform="rotate('+a+')" d="M0 -2C-13 -8 -13 -20 -5 -20Q0 -18 5 -20C13 -20 13 -8 0 -2Z" fill="#f3dc6c"/>').join('')+'<circle r="4" fill="#8fa24a"/></g>').join('');
let kind=0,visits=0,since=0,last=0;const pull=[0,.86,.2],col=['#000','#f3f8ff','#ffb347'];
const M=Array.from({length:15},(_,i)=>({x:60+i*57,y:120+(i*83)%220,vx:0,vy:0,a:i*2.4,goal:F[i%7],to:'f',rest:0}));
m.innerHTML=M.map(()=>'<g><path class="w" d="M0 0C-5 -13 -17 -15 -20 -10C-18 -2 -8 5 0 3C8 5 18 -2 20 -10C17 -15 5 -13 0 0Z" fill="#e9dcc0" stroke="#5a4a33" stroke-width="1.2"/><ellipse rx="2.4" ry="7" cy="1" fill="#6d5a3d"/></g>').join('');const E=[...m.children];
const pick=q=>{q.to=Math.random()<pull[kind]?'l':'f';q.goal=F[Math.random()*7|0]};
function move(dt){for(const q of M){if(q.rest>0){q.rest-=dt;if(q.rest<=0)pick(q);continue}
 let gx=q.goal[0],gy=q.goal[1]-8;if(q.to==='l'){q.a+=dt*2.3;gx=452+Math.cos(q.a)*(56+q.goal[0]%50);gy=128+Math.sin(q.a)*(38+q.goal[1]%30);if(Math.random()<dt*.06)pick(q)}
 const dx=gx-q.x,dy=gy-q.y,d=Math.hypot(dx,dy)||1;q.vx+=(dx/d*150-q.vx)*dt*2.2+(Math.random()-.5)*26;q.vy+=(dy/d*150-q.vy)*dt*2.2+(Math.random()-.5)*26;q.x+=q.vx*dt;q.y+=q.vy*dt;
 if(q.to==='f'&&d<15){visits++;q.rest=.9+Math.random();q.x=gx;q.y=gy}}}
function draw(t){M.forEach((q,i)=>{const r=Math.atan2(q.vy,q.vx)*57.3+90,s=q.rest>0?.55:.35+.65*Math.abs(Math.sin(t*.013+i));E[i].setAttribute('transform','translate('+q.x.toFixed(1)+' '+q.y.toFixed(1)+') rotate('+(q.rest>0?0:r).toFixed(0)+') scale('+s.toFixed(2)+' 1)')});n.textContent=visits;document.getElementById('t').textContent=Math.floor(since)}
function choose(k){kind=k;visits=0;since=0;M.forEach(pick);if(k)document.documentElement.style.setProperty('--c',col[k]);glow.style.opacity=k?1:0;bulb.setAttribute('fill',k?col[k]:'#33444d');for(const b of set.children)b.setAttribute('aria-pressed',+b.dataset.l===k);if(still){for(let i=0;i<600;i++){move(1/30);since+=1/30}draw(0)}}
set.onclick=e=>{const b=e.target.closest('button');if(b)choose(+b.dataset.l)};addEventListener('step',e=>choose(Math.max(0,Math.min(2,e.detail))));
function loop(t){const dt=Math.min(.05,(t-last)/1000||0);last=t;since+=dt;move(dt);draw(t);requestAnimationFrame(loop)}
choose(0);if(!still)requestAnimationFrame(loop);
</script>`,
  } },
]
export const people = [
  { id: 'main', name: 'Claude', state: 'running', now: 'Waiting for your choice on meadow seven', tools: 148, from: 74 },
  { id: 'noor', name: 'Noor', kind: 'general-purpose', node: 'pollen', state: 'running', now: 'Matching photo 627', tools: 63, from: 19 },
  { id: 'felix', name: 'Felix', kind: 'general-purpose', node: 'names', state: 'finished', tools: 40, from: 60, to: 44 },
]
export const times = { question: [74, 70], notebooks: [70, 52], names: [60, 44], reading: [66, 49], counts: [44, 31], fair: [43, 36], half: [31, 27], pollen: [19], seven: [12], web: [27, 18] }
