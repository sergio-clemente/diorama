/** The third example: opening a small festival, planned as a walk across an island. The island, its people and its numbers are invented. */
import { boats, island, land, landmarks, sea, spots } from '../art/island.mjs'
export const id = 'example-island'
export const order = 3
export const board = {
  title: 'Lantern Isle opening weekend',
  goal: 'Open a two-day island festival for 600 guests, with everyone home safe and the beach as clean as we found it.',
  look: {
    name: 'Island at noon',
    palette: { surface: '#FFFDF6', ink: '#123B47', muted: '#4A6670', onSky: '#FFFFFF', accent: '#FFC93C', part: '#2FA58E', states: { working: '#1C6FC4', done: '#1F7F5C', waiting: '#B5500F', blocked: '#9A3D63', planned: '#6C858D' } },
    type: { display: 'fredoka', body: 'hanken' },
    node: 'card', edge: 'trail', traveller: 'dot', corner: 20, pace: 1.1,
    ground: { svg: island(), ...land },
    backdrop: [{ kind: 'sky', colors: ['#1B7482', '#217F8C', '#2F959B'] }, { kind: 'svg', svg: sea(), x: -0.08, y: -0.06, width: 1.18, depth: 0.35 }, { kind: 'svg', svg: boats(), x: -0.06, y: -0.05, width: 1.14, depth: 0.6 }],
  },
  tracks: [{ id: 'arrive', title: 'Getting there', color: '#FFF3CF' }, { id: 'place', title: 'The place', color: '#E8643F' }, { id: 'people', title: 'The people', color: '#1F6E8C' }, { id: 'night', title: 'The weekend', color: '#C98A00' }],
  nodes: [
    { id: 'permit', title: 'The island says yes', track: 'arrive', state: 'done', at: { col: 0.15, row: 0.4 }, picture: landmarks.hall, text: 'The council agreed to two days, with music until eleven and nothing left behind.', items: [{ text: 'Council vote', done: true }, { text: 'Letter to every house', done: true }] },
    { id: 'date', title: 'Pick a gentle tide', type: 'decision', track: 'arrive', state: 'done', at: { col: 0.2, row: 1.75 }, picture: landmarks.tide, text: 'The 12th and 13th of June. High water comes at noon and midnight, when most people cross.' },
    { id: 'ferry', title: 'Ferries, there and back', track: 'arrive', state: 'done', at: { col: 1.32, row: 2.35 }, picture: landmarks.ferry, text: 'Two boats, 120 seats each. A ticket always includes a seat home.', scene: 'ferry-day' },
    { id: 'harbour', title: 'The harbour is ready', type: 'milestone', track: 'arrive', state: 'done', at: { col: 1.5, row: 1 }, picture: landmarks.harbour, text: 'Everything heavy arrives here first. From now on, building can start all over the island.' },
    { id: 'stage', title: 'Build the stage', track: 'place', state: 'working', progress: 0.7, by: 'Bea', now: 'Testing how fast the roof comes down', at: { col: 2.6, row: 0.3 }, picture: landmarks.stage, text: 'It faces the sea, so the sound carries away from the houses. The roof comes down in ten minutes.' },
    { id: 'food', title: 'Twelve food stalls', track: 'place', state: 'working', progress: 0.45, by: 'Ravi', now: 'Waiting for two more cooks to confirm', at: { col: 2.75, row: 1.4 }, picture: landmarks.food, text: 'Eight island kitchens and four guests. Everyone uses the same washable plates.', scene: 'dinner-rush' },
    { id: 'power', title: 'Power without the noise', track: 'place', state: 'done', at: { col: 2.7, row: 2.5 }, picture: landmarks.power, text: 'Batteries charged by sun and wind, with one quiet generator kept for safety.', scene: 'power-choice' },
    { id: 'acts', title: 'Who closes Saturday?', type: 'question', track: 'people', state: 'waiting', at: { col: 3.75, row: 0.55 }, picture: landmarks.acts, text: 'Two choices. A well-known band, or the island’s own choir with guests.' },
    { id: 'water', title: 'Shade and free water', track: 'people', state: 'planned', at: { col: 3.9, row: 1.65 }, picture: landmarks.water, text: 'Six water points and twenty sails for shade, never more than two minutes away.' },
    { id: 'weather', title: 'If the wind picks up', track: 'place', state: 'planned', at: { col: 3.9, row: 2.75 }, picture: landmarks.weather, text: 'We decide now what closes at which wind speed, so nobody has to argue about it on the night.', scene: 'wind-plan' },
    { id: 'tickets', title: 'Tickets go on sale', type: 'milestone', track: 'people', state: 'planned', at: { col: 4.9, row: 0.95 }, picture: landmarks.tickets, text: '600 for each day. Islanders come in free.', scene: 'ticket-screen' },
    { id: 'bell', title: 'A full rehearsal', track: 'night', state: 'planned', at: { col: 5.05, row: 2.2 }, picture: landmarks.bell, text: 'Fifty friends spend an evening as guests. We time everything, then switch off the power.', scene: 'one-guest' },
    { id: 'lights', title: 'Light the lanterns', type: 'milestone', track: 'night', state: 'planned', at: { col: 6.45, row: 1.3 }, picture: landmarks.lighthouse, text: 'Friday at nine. Six hundred lanterns, one switch.' },
    { id: 'clean', title: 'Leave only footprints', track: 'night', state: 'planned', at: { col: 6.3, row: 2.8 }, picture: landmarks.clean, text: 'Forty people, one morning, and a photo of the beach from before to compare with.' },
  ],
  edges: [
    ['permit', 'harbour', 'arrive'], ['date', 'harbour', 'arrive'], ['date', 'ferry', 'arrive'], ['ferry', 'harbour', 'arrive'], ['harbour', 'stage', 'place'], ['harbour', 'food', 'place'], ['harbour', 'power', 'place'],
    ['stage', 'acts', 'people'], ['food', 'water', 'people'], ['power', 'weather', 'place'], ['acts', 'tickets', 'people'], ['water', 'tickets', 'people'], ['weather', 'bell', 'night'], ['water', 'bell', 'night'], ['tickets', 'lights', 'night'], ['bell', 'lights', 'night'], ['lights', 'clean', 'night'],
  ].map(([from, to, track]) => ({ from, to, track })),
  notes: [
    { id: 'n-date', on: 'date', kind: 'why', text: 'At low tide the big ferry cannot reach the harbour. Two weekends in June avoid that, and one has a school holiday.' },
    { id: 'n-ferry', on: 'ferry', kind: 'tip', text: 'The seat home is sold with the ticket. That one rule answers our largest safety question.' },
    { id: 'n-acts', on: 'acts', kind: 'warning', text: 'Tickets cannot go on sale without this name. The band needs an answer in nine days.', more: 'The band costs about 4,000 more, and would probably sell the last hundred tickets. The choir is loved here, and brings islanders who might otherwise stay at home.' },
    { id: 'n-power', on: 'power', kind: 'explain', text: 'The batteries hold one full evening. The sun and wind fill them again by the next afternoon.' },
    { id: 'n-stage', on: 'stage', kind: 'tip', text: 'The roof is the slowest thing to make safe. Everything in the wind plan starts from those ten minutes.' },
  ],
  story: [
    { title: 'One small island, two days', chapter: 'The idea', say: 'We are opening a festival for 600 people on an island where 900 live. Every step is a place on this walk.' },
    { title: 'First, everyone gets home', chapter: 'The idea', node: 'ferry', scene: 'ferry-day', say: 'We planned the way back before the way in. See how two boats carry a whole day.' },
    { title: 'The harbour opens the way', chapter: 'Building', frame: ['permit', 'date', 'ferry', 'harbour'], say: 'This part is finished. Stages, stalls and batteries can now land.' },
    { title: 'Three things grow at once', chapter: 'Building', frame: ['stage', 'food', 'power'], say: 'The stage and the food are being built today. The power is ready.' },
    { title: 'Quiet power', chapter: 'Building', node: 'power', scene: 'power-choice', say: 'The islanders asked for one thing above all: no engines through the night.' },
    { title: 'We need you here', chapter: 'Your choice', node: 'acts', say: 'One name is missing from the poster, and tickets wait for it.' },
    { title: 'If the wind picks up', chapter: 'The weekend', node: 'weather', scene: 'wind-plan', say: 'Move the wind and watch what closes, and in which order.' },
    { title: 'One guest, one evening', chapter: 'The weekend', node: 'bell', scene: 'one-guest', say: 'We walk it as a guest before anyone else does.' },
    { title: 'Then we light the lanterns', chapter: 'The weekend', frame: ['lights', 'clean'], say: 'Friday at nine. And on Monday, only footprints.' },
  ],
  views: ['timeline', 'agents'],
}
export const scenes = [
  { node: 'ferry', scene: {
    id: 'ferry-day', kind: 'timeline', title: 'Two boats, one Saturday', text: 'The late boat waits until the last guest is counted.', unit: 'Time of day', clock: true,
    bars: [{ id: 'in', title: 'Guests arrive', start: 11, end: 17 }, { id: 'music', title: 'Music', start: 14, end: 23 }, { id: 'families', title: 'Early boat home', start: 19, end: 21 }, { id: 'late', title: 'Late boats home', start: 22.5, end: 25 }, { id: 'crew', title: 'Crew boat', start: 25, end: 26 }],
    steps: [{ title: 'Arrive when you like', text: 'A boat every forty minutes keeps the queue short.', focus: ['in'] }, { title: 'Families first', text: 'An early boat leaves before the music is loud and the children are tired.', focus: ['music', 'families'] }, { title: 'Nobody is left behind', text: 'Every seat home has a name. The last boat leaves when the count is right.', focus: ['late', 'crew'] }],
  } },
  { node: 'food', scene: {
    id: 'dinner-rush', kind: 'chart', chart: 'line', title: 'Everyone is hungry at seven', text: 'Meals we expect, and what twelve stalls can cook. These are estimates.', unit: 'meals an hour',
    labels: ['16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00'], series: [{ name: 'Meals expected', values: [40, 90, 210, 290, 220, 110, 50], color: '#D9553B' }, { name: 'Twelve stalls can cook', values: [300, 300, 300, 300, 300, 300, 300], color: '#1F7F5C' }, { name: 'Ten stalls can cook', values: [250, 250, 250, 250, 250, 250, 250], color: '#A87400' }],
  } },
  { node: 'power', scene: {
    id: 'power-choice', kind: 'compare', title: 'How we keep the lights on', text: 'The same evening, powered two ways.',
    before: { title: 'Three diesel generators', items: ['Heard from every house', '340 litres of fuel by boat', 'One spare part stops the show'] },
    after: { title: 'Batteries, sun and wind', items: ['Quieter than the waves', '40 litres, only for emergencies', 'Two batteries, so one can fail'] },
  } },
  { node: 'tickets', scene: {
    id: 'ticket-screen', kind: 'mockup', frame: 'phone', title: 'Buying a ticket', text: 'Three choices, and the last one is how you get home.',
    blocks: [{ id: 'head', kind: 'bar', label: 'Lantern Isle' }, { id: 'title', kind: 'title', label: 'Saturday 13 June' }, { id: 'pic', kind: 'image', label: 'The stage by the sea' }, { id: 'boat', kind: 'list', items: ['Boat out: 14:20', 'Boat home: 22:50'] }, { id: 'note', kind: 'text', label: 'Your seat home is included.' }, { id: 'buy', kind: 'button', label: 'Get my ticket' }],
    steps: [{ title: 'Pick a day', text: 'One day on each screen, with nothing else to compare.', focus: ['title', 'pic'] }, { title: 'Pick your boats', text: 'You cannot buy a ticket without a way home.', focus: ['boat', 'note'] }, { title: 'And that is all', text: 'No account needed. The ticket works without a signal on the island.', focus: ['buy'] }],
  } },
  { node: 'bell', scene: {
    id: 'one-guest', kind: 'map', title: 'One guest, one evening', text: 'The walk we rehearse, with the longest wait we accept.',
    groups: [{ id: 'isle', title: 'On the island' }],
    parts: [
      { id: 'phone', title: 'Ticket at home', kind: 'client', at: { col: 0, row: 1 }, picture: spots.phone, text: 'Bought the week before, with both boats chosen.' },
      { id: 'boat', title: 'Ferry', kind: 'external', at: { col: 1.1, row: 1 }, picture: landmarks.ferry, text: 'Tickets are checked before boarding, not after landing.' },
      { id: 'gate', title: 'Welcome gate', kind: 'gateway', group: 'isle', at: { col: 2.3, row: 1 }, picture: spots.gate, text: 'A wristband, a lantern and a map.' },
      { id: 'food', title: 'Food stalls', kind: 'service', group: 'isle', at: { col: 3.4, row: 0 }, picture: landmarks.food, text: 'Plates come back to any stall.' },
      { id: 'stage', title: 'Stage', kind: 'service', group: 'isle', at: { col: 4.5, row: 0 }, picture: landmarks.stage },
      { id: 'water', title: 'Shade and water', kind: 'service', group: 'isle', at: { col: 3.4, row: 2 }, picture: landmarks.water },
      { id: 'light', title: 'The lanterns', kind: 'service', group: 'isle', at: { col: 4.5, row: 2 }, picture: landmarks.lighthouse, text: 'Everyone lights their own at nine.' },
    ],
    links: [{ from: 'phone', to: 'boat', label: '2 min' }, { from: 'boat', to: 'gate', label: '25 min' }, { from: 'gate', to: 'food', kind: 'event', label: '10 min' }, { from: 'gate', to: 'water', kind: 'event', label: '2 min' }, { from: 'food', to: 'stage' }, { from: 'water', to: 'light' }, { from: 'stage', to: 'light', label: 'At nine' }],
    steps: [
      { title: 'The whole evening', text: 'Each label is the longest we want anyone to wait or walk.' },
      { title: 'Over the water', text: 'The crossing is part of the show. Tickets are checked on land, where there is room.', focus: ['phone', 'boat', 'gate'], send: ['phone--boat', 'boat--gate'] },
      { title: 'Eat, drink, wander', text: 'From the gate, people spread in two directions. That keeps both queues short.', focus: ['gate', 'food', 'water'], send: ['gate--food', 'gate--water'] },
      { title: 'All together at nine', text: 'The music stops for one minute, and everyone lights a lantern.', focus: ['stage', 'light', 'water'], send: ['stage--light', 'water--light'] },
    ],
  } },
  { node: 'weather', scene: {
    id: 'wind-plan', kind: 'handmade', title: 'If the wind picks up', text: 'Drag the wind, or press an arrow key. Each limit is agreed in advance.',
    steps: [{ title: 'A light breeze', text: 'Everything is open.' }, { title: 'A fresh wind', text: 'The stage roof comes down first. It needs ten minutes.' }, { title: 'A strong wind', text: 'Music moves into the hall, and boats home leave early.' }, { title: 'A gale', text: 'Boats stop. Everyone still here sleeps in the school.' }],
    html: `<style>
.wrap{height:100%;max-height:660px;margin:auto 0;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:14px}
svg{width:100%;height:100%;display:block;border-radius:var(--corner)}
.panel{background:var(--surface);color:var(--ink);border-radius:var(--corner);padding:16px 22px;display:grid;gap:12px;font:500 16px var(--body)}
.top{display:flex;gap:18px;align-items:center}.top b{font:600 24px var(--display);min-width:250px}input{flex:1;height:32px;accent-color:#1F7F5C;cursor:pointer}
input:focus-visible{outline:3px solid var(--accent);outline-offset:3px;border-radius:8px}
ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}li{background:#eef3ee;border-radius:12px;padding:10px 14px;line-height:1.35;transition:background-color .25s}li strong{display:block;font-weight:700}
li[data-s="1"]{background:#ffeab3}li[data-s="2"]{background:#ffd3c4}
#roof,#sky,#dark{transition:all .9s cubic-bezier(.22,1,.36,1)}#band{transition:opacity .4s}
</style>
<div class="wrap"><svg viewBox="0 0 900 400" preserveAspectRatio="xMidYMax slice" role="img" aria-label="The stage, the wind and the ferry"><rect id="sky" width="900" height="400" fill="#BFE6E8"/>
<g fill="#fff" opacity=".85" id="cl"><rect x="120" y="60" width="150" height="20" rx="10"/><rect x="160" y="44" width="80" height="22" rx="11"/><rect x="560" y="90" width="170" height="20" rx="10"/><rect x="600" y="74" width="80" height="22" rx="11"/></g>
<path d="M0 322 Q140 268 330 286 T600 322 V400 H0Z" fill="#A9D68F"/><path d="M430 300 Q540 306 640 330 V400 H380Z" fill="#F6E3B4"/>
<g id="stage"><path d="M110 290V280H330V290Z" fill="#B9814F"/><path d="M118 304V290H322V304Z" fill="#8A5A36"/><path d="M124 280V160M316 280V160" stroke="#123B47" stroke-width="7"/><g id="roof"><path d="M100 172 Q220 96 340 172 L328 186 Q220 124 112 186Z" fill="#FF7A59"/><path d="M160 146 Q220 118 280 146 L274 160 Q220 136 166 160Z" fill="#FFFDF6" opacity=".7"/></g>
<g id="band"><circle cx="190" cy="240" r="9" fill="#123B47"/><path d="M176 280q0-32 14-32t14 32Z" fill="#D9553B"/><circle cx="250" cy="236" r="9" fill="#123B47"/><path d="M236 280q0-36 14-36t14 36Z" fill="#1F7F5C"/></g></g>
<path d="M392 306V120" stroke="#123B47" stroke-width="6"/><path id="flag" fill="#FFC93C" stroke="#123B47" stroke-width="2.5"/>
<path id="w1" fill="#4FB0B0"/><g id="boat"><path d="M-70 0H66L50 26H-54Z" fill="#FFFDF6"/><path d="M-70 0H66L61 9H-65Z" fill="#FF7A59"/><path d="M-46 0V-22H34V0Z" fill="#FFFDF6"/><path d="M-34-16h10v9h-10ZM-16-16h10v9h-10ZM2-16h10v9h-10Z" fill="#8FD3DB"/><path d="M12-22V-44H25V-22Z" fill="#FFC93C"/></g><path id="w2" fill="#217F8C"/><g id="streak" stroke="#fff" stroke-width="4" stroke-linecap="round"></g><rect id="dark" width="900" height="400" fill="#123B47" opacity="0"/></svg>
<div class="panel"><div class="top"><b id="name"></b><input id="v" type="range" min="0" max="26" step="1" value="4" aria-label="Wind speed in metres a second"></div><ul><li id="a"></li><li id="b"></li><li id="c"></li></ul></div></div>
<script>
const $=i=>document.getElementById(i),still=matchMedia('(prefers-reduced-motion:reduce)').matches;let wind=4,shown=4;
const L=w=>w<9?0:w<14?1:w<20?2:3,names=['Light breeze','Fresh wind','Strong wind','Gale'];
const T={a:[['Stage','Open, with the roof up',0],['Stage','Roof comes down, music plays on',1],['Stage','Closed, music moves to the hall',2],['Stage','Closed and tied down',2]],b:[['Boats','Every forty minutes',0],['Boats','Every forty minutes',0],['Boats','Last boat leaves two hours early',1],['Boats','Stopped until the wind drops',2]],c:[['Guests','Free to wander',0],['Guests','Asked to leave the pier',1],['Guests','Hall or early boat',1],['Guests','Beds ready in the school',2]]};
function set(w){wind=w;$('v').value=w;const l=L(w);$('name').textContent=names[l]+', '+w+' m/s';$('v').setAttribute('aria-valuetext',$('name').textContent);for(const k in T){const [h,t,s]=T[k][l];$(k).innerHTML='<strong>'+h+'</strong>'+t;$(k).dataset.s=s}
 $('roof').style.transform=l?'translateY(94px) scaleY(.35)':'';$('roof').style.transformOrigin='220px 180px';$('band').style.opacity=l>1?0:1;$('sky').setAttribute('fill',['#BFE6E8','#A9D3DA','#86AEBB','#5E8494'][l]);$('dark').style.opacity=[0,0,.08,.2][l];if(still){shown=w;draw(900)}}
let S=[];for(let i=0;i<9;i++)S.push([i*110,40+i*47%210]);
function draw(ms){const t=ms/1000,w=shown,a=2+w*.95;
 const sea=(y,k,p)=>{const x0=p?556:520;let d='M'+x0+' 400';for(let x=x0;x<=920;x+=12){const e=Math.sin(Math.min(1,(x-x0)/150)*1.5708);d+='L'+x+' '+(y+(1-e)*(402-y)+Math.sin(x*k+t*(1+w*.07)+p)*a*e).toFixed(1)}return d+'V400Z'};
 $('w1').setAttribute('d',sea(318,.019,0));$('w2').setAttribute('d',sea(344,.023,2));
 const bx=740,by=316+Math.sin(bx*.021+t*(1+w*.07)+1)*a*.8;$('boat').setAttribute('transform','translate('+bx+' '+by.toFixed(1)+') rotate('+(Math.cos(bx*.021+t*(1+w*.07)+1)*w*.55).toFixed(1)+')');
 const f=Math.min(1,.12+w/15),g=122,len=84;let u='M395 '+g,v='';for(let i=1;i<=8;i++){const x=395+len*i/8*(.35+.65*f),y=g+(1-f)*len*.75*i/8+Math.sin(t*(3+w*.35)-i*.8)*i*(.5+f*.6);u+='L'+x.toFixed(1)+' '+y.toFixed(1);v='L'+x.toFixed(1)+' '+(y+30-i*1.2).toFixed(1)+v}$('flag').setAttribute('d',u+v+'L395 '+(g+32)+'Z');
 $('streak').style.opacity=Math.max(0,(w-6)/20);$('streak').innerHTML=S.map(([x,y])=>{const q=(x+t*(90+w*26))%1100-120;return '<path d="M'+q.toFixed(0)+' '+y+'h'+(30+w*3)+'"/>'}).join('');$('cl').setAttribute('transform','translate('+((t*(4+w*1.2))%60).toFixed(1)+' 0)')}
$('v').oninput=e=>set(+e.target.value);addEventListener('step',e=>set([4,11,16,23][Math.max(0,Math.min(3,e.detail))]));
function loop(t){shown+=(wind-shown)*.05;draw(t);requestAnimationFrame(loop)}set(4);if(!still)requestAnimationFrame(loop);
</script>`,
  } },
]
export const people = [
  { id: 'main', name: 'Claude', state: 'running', now: 'Preparing the question about Saturday', tools: 96, from: 52 },
  { id: 'bea', name: 'Bea', kind: 'general-purpose', node: 'stage', state: 'running', now: 'Comparing two roof designs', tools: 34, from: 18 },
  { id: 'ravi', name: 'Ravi', kind: 'general-purpose', node: 'food', state: 'running', now: 'Checking what each stall needs', tools: 22, from: 15 },
  { id: 'lin', name: 'Lin', kind: 'general-purpose', node: 'power', state: 'finished', tools: 41, from: 30, to: 12 },
]
export const times = { permit: [52, 46], date: [50, 43], ferry: [43, 34], harbour: [34, 30], stage: [18], food: [15], power: [30, 12], acts: [9] }
