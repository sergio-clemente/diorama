/** The first example, written as an agent sends it: one `board` call, then a `scene` for each step worth opening. */
export const id = 'example-microservices'
export const order = 1
export const board = {
  title: 'Fernway grocery delivery',
  goal: 'Split one large shop application into small services, without a shopper ever noticing.',
  look: {
    name: 'Night network',
    palette: { surface: '#F6F8FF', ink: '#1B2350', muted: '#525B82', onSky: '#FFF4E4', accent: '#FFC247', part: '#35B8A8', states: { working: '#1F6FD0', done: '#12806C', waiting: '#B45A00' } },
    type: { display: 'overpass', body: 'overpass' },
    node: 'station', edge: 'transit', traveller: 'train', corner: 14, pace: 1.1,
    backdrop: [
      { kind: 'sky', colors: ['#232C5C', '#3B4381', '#74639B', '#DB9A8E'] },
      { kind: 'stars', color: '#FFF4E4', count: 70, depth: 0.05 },
      { kind: 'clouds', color: '#8F7BAE', y: 0.52, count: 5, depth: 0.12, opacity: 0.35 },
      { kind: 'skyline', color: '#665A93', height: 0.44, seed: 3, depth: 0.16, lit: '#FFD98A' },
      { kind: 'skyline', color: '#414480', height: 0.33, seed: 11, depth: 0.3, lit: '#FFD98A' },
      { kind: 'skyline', color: '#262D5E', height: 0.2, seed: 23, depth: 0.52, lit: '#FFC247' },
    ],
  },
  tracks: [
    { id: 'ground', title: 'Groundwork', color: '#4FD0BE' }, { id: 'services', title: 'Services', color: '#FFC247' },
    { id: 'apps', title: 'Apps', color: '#FF929B' }, { id: 'launch', title: 'Launch', color: '#86C5FF' },
  ],
  nodes: [
    { id: 'contracts', title: 'Agree every API first', track: 'ground', state: 'done', at: { col: 0, row: 0 }, text: 'Each service publishes what it accepts and what it answers before anyone writes code. Teams can then build side by side.', items: [{ text: 'Orders API', done: true }, { text: 'Payments API', done: true }, { text: 'Stock API', done: true }, { text: 'Courier API', done: true }] },
    { id: 'events-first', title: 'Events or direct calls?', type: 'decision', track: 'ground', state: 'done', at: { col: 0, row: 1 }, text: 'Services announce what happened and others react. Only the payment itself is a direct call.', scene: 'calls-or-events' },
    { id: 'local', title: 'Run it all on one laptop', track: 'ground', state: 'done', at: { col: 0, row: 2 }, text: 'One command starts every service with sample groceries, so a new developer can place an order on their first day.' },
    { id: 'skeleton', title: 'First order, end to end', type: 'milestone', track: 'ground', state: 'done', at: { col: 1, row: 1 }, text: 'A single tin of tomatoes goes from basket to delivered. Nothing is pretty yet, but every connection is real.' },
    { id: 'orders', title: 'Orders service', track: 'services', state: 'done', at: { col: 2, row: 0 }, text: 'Owns the life of an order, from basket to delivered.', scene: 'orders-inside' },
    { id: 'talk', title: 'How the services talk', track: 'services', state: 'working', progress: 0.6, by: 'Ines', now: 'Testing what happens when Couriers is offline', at: { col: 2, row: 1 }, text: 'The routes between the apps, the services and the event bus, and what each message carries.', scene: 'talk-map' },
    { id: 'couriers', title: 'Match a courier', track: 'apps', state: 'planned', at: { col: 2, row: 2 }, text: 'Offer each order to the nearest free courier, then the next, until someone accepts.' },
    { id: 'provider', title: 'Which card provider?', type: 'question', track: 'services', state: 'waiting', at: { col: 2, row: 3 }, text: 'Two providers fit. One is quicker to add; the other costs less for each order.' },
    { id: 'stock', title: 'Never sell the last egg twice', track: 'services', state: 'working', progress: 0.35, by: 'Tomas', now: 'Holding stock for ten minutes at checkout', at: { col: 3, row: 0 }, text: 'Two shoppers can want the same last box. Stock is held while one of them pays.', scene: 'stock-change' },
    { id: 'shopper', title: 'Shopper app', track: 'apps', state: 'planned', at: { col: 3, row: 1 }, text: 'Browse, fill a basket, pay, and watch it arrive.', scene: 'shopper-screen' },
    { id: 'tracking', title: 'Follow the bike live', track: 'apps', state: 'planned', at: { col: 3, row: 2 }, text: 'The courier position reaches the shopper within two seconds.', scene: 'tracking-flow' },
    { id: 'payments', title: 'Take a payment safely', track: 'services', state: 'blocked', at: { col: 3, row: 3 }, text: 'Reserve the money at checkout and take it only when the groceries are packed. It waits for the choice of provider.', scene: 'pay-sequence' },
    { id: 'doorstep', title: 'Basket to doorstep', type: 'milestone', track: 'apps', state: 'planned', at: { col: 4, row: 1 }, text: 'A real order, paid with a real card, carried by a real courier to our own office.' },
    { id: 'load', title: 'Survive a busy Friday', track: 'launch', state: 'planned', at: { col: 5, row: 0 }, text: 'Ten times the usual evening, for two hours, with room to spare.', scene: 'load-chart' },
    { id: 'drills', title: 'Break things on purpose', track: 'launch', state: 'planned', at: { col: 5, row: 2 }, text: 'Switch services off one at a time and check that shoppers can still order.', scene: 'drill-hour' },
    { id: 'open', title: 'Open in the first city', type: 'milestone', track: 'launch', state: 'planned', at: { col: 6, row: 1 }, text: 'One neighbourhood for two weeks, then the rest of the city.' },
  ],
  edges: [
    ['contracts', 'skeleton', 'ground'], ['events-first', 'skeleton', 'ground'], ['local', 'skeleton', 'ground'],
    ['skeleton', 'orders', 'services'], ['skeleton', 'talk', 'services'], ['skeleton', 'couriers', 'apps'], ['skeleton', 'provider', 'services'],
    ['orders', 'stock', 'services'], ['talk', 'shopper', 'apps'], ['couriers', 'tracking', 'apps'], ['provider', 'payments', 'services'],
    ['stock', 'doorstep', 'services'], ['shopper', 'doorstep', 'apps'], ['tracking', 'doorstep', 'apps'], ['payments', 'doorstep', 'services'],
    ['doorstep', 'load', 'launch'], ['doorstep', 'drills', 'launch'], ['load', 'open', 'launch'], ['drills', 'open', 'launch'],
  ].map(([from, to, track]) => ({ from, to, track })),
  notes: [
    { id: 'n-events', on: 'events-first', kind: 'why', text: 'With direct calls, one slow service slows the whole checkout. With events, the others carry on and catch up later.', more: 'The price is that data is briefly out of step: the stock count can lag an order by about a second. For groceries that is fine, because stock is also held at checkout.' },
    { id: 'n-skeleton', on: 'skeleton', kind: 'tip', text: 'A thin path through everything finds the hard problems early, while they are still cheap.' },
    { id: 'n-provider', on: 'provider', kind: 'warning', text: 'Payments cannot start until you choose. Everything else can carry on for now.' },
    { id: 'n-bus', on: 'talk-map:bus', kind: 'why', text: 'The bus keeps every message until its reader confirms it. A service that was offline picks up where it stopped.' },
    { id: 'n-gate', on: 'talk-map:gateway', kind: 'tip', text: 'Apps only ever know this one address, so services can move behind it without an app update.' },
    { id: 'n-bank', on: 'talk-map:bank', kind: 'warning', text: 'This is the only call that leaves our network. It gets a five second limit and one retry.' },
  ],
  story: [
    { title: 'One shop, taken apart carefully', chapter: 'The idea', say: 'Fernway runs as a single large application today. We are splitting it into small services, one at a time, while people keep buying groceries.' },
    { title: 'Tell, don’t ask', chapter: 'The idea', node: 'events-first', scene: 'calls-or-events', say: 'We compared two ways for services to work together. Switch one off and see which design keeps selling.' },
    { title: 'One real order first', chapter: 'The idea', node: 'skeleton', frame: ['contracts', 'local', 'skeleton'], say: 'Before building anything fully, we sent one order through every part. That proved the connections.' },
    { title: 'How the services talk', chapter: 'Services', node: 'talk', say: 'This is the heart of the plan, and it is being built now. Look inside to follow one order through the network.' },
    { title: 'The last box of eggs', chapter: 'Services', node: 'stock', scene: 'stock-change', say: 'Two people can want the same last item. Drag the line to compare checkout today with checkout after the change.' },
    { title: 'We need you here', chapter: 'Services', node: 'provider', frame: ['provider', 'payments'], say: 'Payments waits for one choice: which card provider to add first.' },
    { title: 'What the shopper sees', chapter: 'Next', node: 'shopper', scene: 'shopper-screen', say: 'All of this work should feel like one calm screen.' },
    { title: 'Then we make it hurt', chapter: 'Next', node: 'load', scene: 'load-chart', say: 'We rehearse the busiest Friday we can imagine before we invite the city.' },
    { title: 'Open the doors', chapter: 'Next', node: 'open', frame: ['load', 'drills', 'open'], say: 'One neighbourhood for two weeks. If the numbers hold, the rest of the city follows.' },
  ],
  views: ['timeline', 'agents'],
}

export const scenes = [
  { node: 'talk', scene: {
    id: 'talk-map', kind: 'map', title: 'How the services talk', text: 'One order, followed through the network.',
    groups: [{ id: 'cloud', title: 'Fernway' }],
    parts: [
      { id: 'app', title: 'Shopper app', kind: 'client', at: { col: 0, row: 1 }, text: 'Sends one request and shows what comes back. It knows nothing about the services.' },
      { id: 'gateway', title: 'Gateway', kind: 'gateway', group: 'cloud', at: { col: 1, row: 1 }, text: 'Checks who is asking, then passes the request to the right service.' },
      { id: 'orders', title: 'Orders', kind: 'service', group: 'cloud', at: { col: 2, row: 0 }, scene: 'orders-inside', text: 'Owns every order.' },
      { id: 'store', title: 'Orders data', kind: 'database', group: 'cloud', at: { col: 3, row: 0 }, text: 'Only the Orders service may read or write here.' },
      { id: 'bus', title: 'Event bus', kind: 'queue', group: 'cloud', at: { col: 3, row: 1 }, text: 'Holds each message until every service that wants it has read it.' },
      { id: 'pay', title: 'Payments', kind: 'service', group: 'cloud', at: { col: 2, row: 2 }, text: 'Reserves the money, then takes it when the bag is packed.' },
      { id: 'stock', title: 'Stock', kind: 'service', group: 'cloud', at: { col: 4, row: 0 }, text: 'Counts what is on the shelves and holds items for ten minutes.' },
      { id: 'couriers', title: 'Couriers', kind: 'service', group: 'cloud', at: { col: 4, row: 2 }, text: 'Finds the nearest free courier.' },
      { id: 'bank', title: 'Card provider', kind: 'external', at: { col: 3, row: 3 }, text: 'Another company. We cannot fix it when it is down, so we plan for that.' },
    ],
    links: [
      { from: 'app', to: 'gateway', label: 'Place order' }, { from: 'gateway', to: 'orders' }, { from: 'orders', to: 'store', kind: 'data' }, { from: 'orders', to: 'bus', kind: 'event', label: 'Order placed' },
      { from: 'bus', to: 'stock', kind: 'event' }, { from: 'bus', to: 'couriers', kind: 'event' }, { from: 'bus', to: 'pay', kind: 'event' }, { from: 'pay', to: 'bank', label: 'Reserve €42' },
    ],
    steps: [
      { title: 'The whole network', text: 'Solid lines are direct calls. Dotted lines are events that anyone may listen to.' },
      { title: 'A shopper taps Order', text: 'The app makes one request to one address. The gateway checks who is asking and passes it on.', focus: ['app', 'gateway'], send: ['app--gateway', 'gateway--orders'] },
      { title: 'Orders writes it down', text: 'The order is saved before anything else happens. From here on it cannot be lost.', focus: ['orders', 'store'], send: ['orders--store'] },
      { title: 'Then it tells everyone', text: 'Orders announces “Order placed” once. It does not know, or care, who is listening.', focus: ['orders', 'bus'], send: ['orders--bus'] },
      { title: 'Each service reacts', text: 'Stock holds the items, Payments prepares, and Couriers starts looking. All three happen at the same time.', focus: ['bus', 'stock', 'couriers', 'pay'], send: ['bus--stock', 'bus--pay', 'bus--couriers'] },
      { title: 'One call leaves home', text: 'Reserving money must have an answer now, so it is the only direct call to another company.', focus: ['pay', 'bank'], send: ['pay--bank'] },
    ],
  } },
  { node: 'orders', scene: {
    id: 'orders-inside', kind: 'map', title: 'Inside the Orders service', text: 'The trick that means no order is ever announced but not saved, or saved but not announced.',
    parts: [
      { id: 'door', title: 'Request comes in', kind: 'function', at: { col: 0, row: 0.5 }, text: 'Checks the basket and the address.' },
      { id: 'rules', title: 'Order rules', kind: 'function', at: { col: 1, row: 0.5 }, scene: 'orders-files', text: 'What may happen to an order, and when.' },
      { id: 'table', title: 'Orders table', kind: 'database', at: { col: 2, row: 0 }, text: 'The order itself.' },
      { id: 'outbox', title: 'Outbox table', kind: 'database', at: { col: 2, row: 1 }, text: 'Messages waiting to be announced.' },
      { id: 'postman', title: 'Postman', kind: 'function', at: { col: 3, row: 1 }, text: 'Reads the outbox and sends each message until the bus confirms it.' },
      { id: 'bus', title: 'Event bus', kind: 'queue', at: { col: 4, row: 1 } },
    ],
    links: [{ from: 'door', to: 'rules' }, { from: 'rules', to: 'table', kind: 'data' }, { from: 'rules', to: 'outbox', kind: 'data' }, { from: 'outbox', to: 'postman', kind: 'data' }, { from: 'postman', to: 'bus', kind: 'event' }],
    steps: [
      { title: 'A request comes in', text: 'The basket is checked first, so nothing impossible goes further.', focus: ['door', 'rules'], send: ['door--rules'] },
      { title: 'Two notes, one moment', text: 'The order and its announcement are saved together. Either both exist or neither does.', focus: ['table', 'outbox', 'rules'], send: ['rules--table', 'rules--outbox'] },
      { title: 'The postman does the rounds', text: 'A small worker sends each announcement. If the bus is down, it simply tries again.', focus: ['outbox', 'postman', 'bus'], send: ['outbox--postman', 'postman--bus'] },
    ],
  } },
  { scene: {
    id: 'orders-files', kind: 'tree', title: 'Where the rules live', text: 'The rules sit alone, so they can be tested without a database or a network.',
    root: { name: 'orders', children: [
      { name: 'rules', text: 'Plain code, no database', children: [{ name: 'place-order.ts', state: 'done', text: 'Checks basket, address and opening hours' }, { name: 'cancel-order.ts', state: 'done', text: 'Allowed until the bag is packed' }, { name: 'refund.ts', state: 'working', text: 'Partial refunds are being added' }] },
      { name: 'outbox', text: 'Saves and sends announcements', children: [{ name: 'postman.ts', state: 'done' }] },
      { name: 'api', text: 'What the gateway calls', children: [{ name: 'routes.ts', state: 'done' }] },
      { name: 'tests', text: '64 tests, two seconds' },
    ] },
  } },
  { node: 'payments', scene: {
    id: 'pay-sequence', kind: 'sequence', title: 'Taking a payment', text: 'Money is reserved first and taken later, so nobody pays for eggs that broke on the way.',
    actors: [{ id: 'app', title: 'Shopper app', kind: 'client' }, { id: 'pay', title: 'Payments', kind: 'service' }, { id: 'bank', title: 'Card provider', kind: 'external' }, { id: 'packer', title: 'Shop floor', kind: 'person' }],
    messages: [
      { id: 'start', from: 'app', to: 'pay', label: 'Pay €42' }, { id: 'hold', from: 'pay', to: 'bank', label: 'Reserve €42' }, { id: 'ok', from: 'bank', to: 'pay', label: 'Reserved', kind: 'reply' }, { id: 'yes', from: 'pay', to: 'app', label: 'Order confirmed', kind: 'reply' },
      { id: 'packed', from: 'packer', to: 'pay', label: 'Bag packed, eggs missing', kind: 'event' }, { id: 'take', from: 'pay', to: 'bank', label: 'Take €39 of it' }, { id: 'bill', from: 'pay', to: 'app', label: 'You paid €39', kind: 'event' },
    ],
    steps: [
      { title: 'Reserve, don’t take', text: 'The bank sets the money aside. The shopper sees a confirmed order in about a second.', send: ['start', 'hold', 'ok', 'yes'] },
      { title: 'The real bag is packed', text: 'Something is often missing. The shop floor reports what actually went in.', send: ['packed'] },
      { title: 'Take the right amount', text: 'Only now is money taken, and only for what is in the bag.', send: ['take', 'bill'] },
    ],
  } },
  { node: 'stock', scene: {
    id: 'stock-change', kind: 'compare', title: 'The last box of eggs', text: 'Drag the line to compare.',
    before: { title: 'Checkout today', items: ['Stock is checked when the basket opens', 'Two shoppers can both pay for the last box', 'Someone gets a refund and an apology'] },
    after: { title: 'Checkout after', items: ['Stock is held for ten minutes at checkout', 'The second shopper is offered another box', 'A hold that runs out returns to the shelf'] },
  } },
  { node: 'shopper', scene: {
    id: 'shopper-screen', kind: 'mockup', frame: 'phone', title: 'What the shopper sees', text: 'The order screen, while groceries are on their way.',
    blocks: [{ id: 'head', kind: 'bar', label: 'Fernway' }, { id: 'title', kind: 'title', label: 'Arriving in 12 minutes' }, { id: 'map', kind: 'map', note: 'Moves every two seconds' }, { id: 'who', kind: 'text', label: 'Rui is on the way with your bag.' }, { id: 'items', kind: 'list', items: ['Tomatoes, 6', 'Sourdough loaf', 'Oat milk, 2'] }, { id: 'help', kind: 'button', label: 'Message Rui' }],
    steps: [{ title: 'One promise, large', text: 'The time of arrival is the only thing most people open the app for.', focus: ['title'] }, { title: 'A map that moves', text: 'It uses the live position from the courier app.', focus: ['map'] }, { title: 'A person, not a ticket', text: 'Shoppers can write to the courier by name.', focus: ['who', 'help'] }],
  } },
  { node: 'tracking', scene: {
    id: 'tracking-flow', kind: 'flow', title: 'Follow the bike live', text: 'A position travels from the courier’s phone to the shopper’s map.',
    parts: [{ id: 'phone', title: 'Courier phone', kind: 'client' }, { id: 'intake', title: 'Position intake', kind: 'service' }, { id: 'latest', title: 'Latest position', kind: 'database', text: 'Only the newest point is kept.' }, { id: 'push', title: 'Live updates', kind: 'service' }, { id: 'map', title: 'Shopper map', kind: 'page' }],
    links: [{ from: 'phone', to: 'intake', kind: 'data', label: 'Every 2 s' }, { from: 'intake', to: 'latest', kind: 'data' }, { from: 'latest', to: 'push', kind: 'data' }, { from: 'push', to: 'map', kind: 'data' }],
    steps: [{ title: 'From phone to map', text: 'The whole trip takes less than two seconds.', send: ['phone--intake', 'intake--latest', 'latest--push', 'push--map'] }, { title: 'Nothing is kept for later', text: 'Only the newest point is stored, and it is deleted on delivery.', focus: ['latest'] }],
  } },
  { node: 'load', scene: {
    id: 'load-chart', kind: 'chart', chart: 'line', title: 'A very busy Friday', text: 'The rehearsal climbs to ten times a normal evening. These are the targets, not results.', unit: 'orders a minute',
    labels: ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30'],
    series: [{ name: 'Normal Friday', values: [12, 20, 34, 42, 40, 31, 20, 12], color: '#12806C' }, { name: 'Rehearsal', values: [60, 150, 300, 410, 420, 330, 170, 60], color: '#C2456B' }],
  } },
  { node: 'drills', scene: {
    id: 'drill-hour', kind: 'timeline', title: 'One hour of breaking things', text: 'Each service is switched off in turn while sample shoppers keep ordering.', unit: 'Minutes',
    bars: [{ id: 'orders', title: 'Orders keep coming', start: 0, end: 60 }, { id: 'couriers', title: 'Couriers off', start: 5, end: 17 }, { id: 'stock', title: 'Stock off', start: 20, end: 32 }, { id: 'bank', title: 'Card provider slow', start: 35, end: 45 }, { id: 'catch', title: 'Everyone catches up', start: 45, end: 60 }],
    steps: [{ title: 'Couriers goes first', text: 'Orders should still be accepted, and matched once it returns.', focus: ['orders', 'couriers'] }, { title: 'Then stock', text: 'Shoppers see “we are checking” instead of an error.', focus: ['orders', 'stock'] }, { title: 'The slow bank', text: 'Slow is harder than off. The five second limit must hold.', focus: ['orders', 'bank'] }, { title: 'And recovery', text: 'Every waiting message is handled within fifteen minutes.', focus: ['catch'] }],
  } },
  { node: 'events-first', scene: {
    id: 'calls-or-events', kind: 'handmade', title: 'Events or direct calls?', text: 'Press a service to switch it off. The top row depends on every link; the bottom row does not.',
    html: `<style>
.wrap{height:100%;display:grid;align-content:center;gap:18px}
.row{background:var(--surface);border-radius:18px;padding:16px 24px 12px;display:grid;gap:14px}
.head{display:flex;justify-content:space-between;gap:16px;font-size:18px;font-weight:700}
.head span{font-weight:600;font-size:16px}
.sells{color:#0f6b5a}.stopped{color:#a92a38}
svg{width:100%;aspect-ratio:760/150;max-height:34vh}
text{font:650 16px var(--body);fill:var(--ink);text-anchor:middle}
.s{cursor:pointer;outline:none}.s:focus-visible .box{stroke:var(--accent);stroke-width:6}
.box{fill:var(--part);stroke:var(--ink);stroke-width:3;transition:fill .3s}
.off .box{fill:#d5d9e8}.off .z{opacity:1}.z{opacity:0;transition:opacity .3s}
.wire{stroke:var(--ink);stroke-width:4;fill:none;transition:opacity .3s}.cut{opacity:.18}
.ball{fill:var(--accent);stroke:var(--ink);stroke-width:2.5}
@media (prefers-reduced-motion:reduce){.ball{display:none}}
</style>
<div class="wrap"><div class="row"><div class="head">Direct calls<span id="t1"></span></div><svg id="a" viewBox="0 0 760 150"></svg></div>
<div class="row"><div class="head">Events<span id="t2"></span></div><svg id="b" viewBox="0 0 760 150"></svg></div></div>
<script>
const names=['Orders','Payments','Stock','Couriers'],off=new Set();
const box=(i,x,y)=>'<g class="s'+(off.has(i)?' off':'')+'" data-i="'+i+'" tabindex="0" role="button" aria-pressed="'+off.has(i)+'" aria-label="'+names[i]+(off.has(i)?', off':', on')+'"><rect class="box" x="'+(x-52)+'" y="'+(y-22)+'" width="104" height="44" rx="10"/><text x="'+x+'" y="'+(y+5)+'">'+names[i]+'</text><text class="z" x="'+x+'" y="'+(y+40)+'">Off</text></g>';
const ball=(d,s,b)=>'<circle class="ball" r="7"><animateMotion path="'+d+'" dur="'+s+'s" begin="'+b+'s" repeatCount="indefinite"/></circle>';
function draw(){
 const x=[90,283,476,670];let s='',reach=0;while(reach<4&&!off.has(reach))reach++;
 for(let i=0;i<3;i++)s+='<path class="wire'+(i+1>reach||off.size&&i>=reach-1?' cut':'')+'" d="M'+(x[i]+52)+' 62H'+(x[i+1]-52)+'"/>';
 if(reach===4)s+=ball('M90 62H670',3.4,0);
 names.forEach((_,i)=>s+=box(i,x[i],62));a.innerHTML=s;
 let e='<path class="wire" d="M150 30H730" style="stroke-width:9;stroke:var(--accent)"/><path class="wire'+(off.has(0)?' cut':'')+'" d="M90 74V30H150"/>';
 const y=96,ex=[90,300,490,680];
 for(let i=1;i<4;i++){e+='<path class="wire'+(off.has(i)?' cut':'')+'" d="M'+ex[i]+' 30V'+(y-22)+'"/>';if(!off.has(0)&&!off.has(i))e+=ball('M90 74V30H'+ex[i]+'V'+(y-22),2.6,i*.35)}
 names.forEach((_,i)=>e+=box(i,ex[i],y));b.innerHTML=e;
 t1.textContent=off.size?'Checkout has stopped':'Selling';t1.className=off.size?'stopped':'sells';
 t2.textContent=off.has(0)?'Checkout has stopped':off.size?'Still selling, catches up later':'Selling';t2.className=off.has(0)?'stopped':'sells';
}
const flip=e=>{const g=e.target.closest('.s');if(!g||(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' '))return;const i=+g.dataset.i,p=g.closest('svg').id;off.has(i)?off.delete(i):off.add(i);draw();document.querySelector('#'+p+' [data-i="'+i+'"]').focus()};
addEventListener('click',flip);addEventListener('keydown',flip);draw();
</script>`,
  } },
]

/** What the plugin would have noticed: who worked, and when (minutes before now). */
export const people = [
  { id: 'main', name: 'Claude', state: 'running', now: 'Reviewing the contract for Couriers', tools: 212, from: 96 },
  { id: 'ines', name: 'Ines', kind: 'general-purpose', node: 'talk', state: 'running', now: 'Running the offline test', tools: 48, from: 31 },
  { id: 'tomas', name: 'Tomas', kind: 'general-purpose', node: 'stock', state: 'running', now: 'Editing hold-stock.ts', tools: 27, from: 22 },
  { id: 'mara', name: 'Mara', kind: 'general-purpose', node: 'orders', state: 'finished', tools: 91, from: 66, to: 33 },
]
export const times = { contracts: [96, 84], 'events-first': [90, 80], local: [84, 70], skeleton: [70, 66], orders: [66, 33], talk: [31], stock: [22], provider: [14] }
