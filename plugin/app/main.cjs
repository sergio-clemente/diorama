"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/main/index.ts
var import_electron5 = require("electron");
var import_node_fs6 = require("node:fs");
var import_node_path8 = __toESM(require("node:path"), 1);
var import_node_url = require("node:url");

// src/shared/layout.ts
var COL = 244;
var ROW = 176;
var PLATE = 176;
var isTilted = (b) => b.look?.node === "block" || !!b.look?.tilt;
var lay = (p) => ({ x: p.x - p.y, y: (p.x + p.y) / 2 });
function ranks(ids, edges) {
  const rank = new Map(ids.map((id) => [id, 0]));
  for (let pass = 0; pass < ids.length; pass++) {
    let moved = false;
    for (const e of edges) {
      const [a, b] = [rank.get(e.from), rank.get(e.to)];
      if (a === void 0 || b === void 0 || e.from === e.to) continue;
      if (b < a + 1 && a + 1 < ids.length) {
        rank.set(e.to, a + 1);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return rank;
}
function settle(cells, fixed, shut = () => false) {
  const taken = /* @__PURE__ */ new Map();
  const key = (c) => `${Math.round(c.col * 2)}:${Math.round(c.row * 2)}`;
  for (const id of fixed) taken.set(key(cells.get(id)), id);
  for (const [id, cell] of cells) {
    if (fixed.has(id)) continue;
    for (let i = 0; i < 40; i++) {
      const step = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
      const next = { col: cell.col, row: cell.row + step };
      if (!taken.has(key(next)) && !shut(next)) {
        cells.set(id, next);
        taken.set(key(next), id);
        break;
      }
    }
  }
}
function groupsOf(b) {
  const next = new Map(b.nodes.map((n2) => [n2.id, []]));
  for (const e of b.edges) {
    next.get(e.from)?.push(e.to);
    next.get(e.to)?.push(e.from);
  }
  const seen2 = /* @__PURE__ */ new Set();
  return b.nodes.flatMap((n2) => {
    if (seen2.has(n2.id)) return [];
    const group = [n2.id];
    seen2.add(n2.id);
    for (let i = 0; i < group.length; i++) for (const x of next.get(group[i])) if (!seen2.has(x)) {
      seen2.add(x);
      group.push(x);
    }
    return [group];
  });
}
var SMALL = 4;
function looseOf(b) {
  const placed = new Set(b.nodes.filter((n2) => n2.at || b.loops?.some((l) => l.steps.includes(n2.id))).map((n2) => n2.id)), all = groupsOf(b);
  return all.some((g) => g.length >= SMALL) ? new Set(all.filter((g) => g.length < SMALL && !g.some((id) => placed.has(id))).flat()) : /* @__PURE__ */ new Set();
}
function anglesOf(n2) {
  if (n2 < 2) return [];
  const above = Math.ceil(n2 / 2), below = n2 - above;
  const spread = (k) => k === 1 ? [90] : k === 2 ? [45, 135] : k === 3 ? [30, 90, 150] : [22, 67, 113, 158];
  return [...spread(above).map((a) => 180 + a), ...spread(below)];
}
var MOST = 8;
var radiusOf = (n2, pictured, tilted = false) => (n2 < 2 ? 180 : n2 <= 4 ? 214 : n2 <= 6 ? 256 : 348) + (tilted ? 86 : pictured ? 26 : 0);
var meet = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
function ringRect(g, row, pictured) {
  const x = g.col * COL, y = g.row * row, all = anglesOf(g.loop.steps.length).map((a) => ({ x: Math.cos(a * Math.PI / 180) * g.r, y: Math.sin(a * Math.PI / 180) * g.r })), up = pictured ? 74 : 44;
  const r = g.r + (all.length ? 16 : 44);
  return { x0: x - Math.max(r, ...all.map((p) => PLATE / 2 - p.x)), x1: x + Math.max(r, ...all.map((p) => PLATE / 2 + p.x)), y0: y - Math.max(r, ...all.map((p) => up - p.y)), y1: y + Math.max(r, ...all.map((p) => 112 + p.y)) };
}
var stepRect = (c, row, pictured) => ({ x0: c.col * COL - PLATE / 2, x1: c.col * COL + PLATE / 2, y0: c.row * row - (pictured ? 70 : 40), y1: c.row * row + 104 });
function ringClashes(cells, rings, row, pictured) {
  return rings.flatMap((g, i) => {
    const area = ringRect(g, row, pictured);
    return [...[...cells].filter(([id, c]) => !rings.some((o) => o.loop.steps.includes(id)) && meet(area, stepRect(c, row, pictured))).map(([id]) => [g.loop.id, id]), ...rings.slice(i + 1).filter((o) => meet(area, ringRect(o, row, pictured))).map((o) => [g.loop.id, o.loop.id])];
  });
}
var layoutNodes = (board) => layoutPlan(board).cells;
function layoutPlan(board) {
  const loose = looseOf(board);
  if (loose.size) {
    const { cells: cells2, rings } = layoutPlan({ ...board, nodes: board.nodes.filter((n2) => !loose.has(n2.id)) });
    const all = [...cells2.values()], left = Math.floor(Math.min(...all.map((c) => c.col))), wide = Math.max(5, Math.ceil(Math.max(...all.map((c) => c.col))) - left + 1), land = board.look?.ground;
    const top2 = Math.max(Math.ceil(Math.max(...all.map((c) => c.row))), land ? Math.ceil(land.at.row + land.size.rows) - 1 : -Infinity) + 1.5;
    const order = groupsOf({ nodes: board.nodes.filter((n2) => loose.has(n2.id)), edges: board.edges }).flatMap((g) => {
      const r = ranks(g, board.edges);
      return g.sort((a, b) => r.get(a) - r.get(b));
    });
    if (rings.length) {
      const h = rowOf(board), deep = Math.max(...rings.map((g) => ringRect(g, h, board.nodes.some((n2) => n2.picture)).y1 / h));
      order.forEach((id, i) => cells2.set(id, { col: left + i % wide, row: Math.max(top2, Math.ceil(deep) + 0.5) + Math.floor(i / wide) }));
    } else order.forEach((id, i) => cells2.set(id, { col: left + i % wide, row: top2 + Math.floor(i / wide) }));
    return { cells: cells2, rings };
  }
  const has = new Set(board.nodes.map((n2) => n2.id)), loops2 = (board.loops ?? []).filter((l) => l.steps.some((id) => has.has(id)));
  if (loops2.length) return withRings(board, loops2);
  const rank = ranks(board.nodes.map((n2) => n2.id), board.edges);
  const lane = new Map(board.tracks.map((t, i) => [t.id, i]));
  const cells = /* @__PURE__ */ new Map();
  const fixed = /* @__PURE__ */ new Set();
  const rows = board.nodes.flatMap((n2) => n2.at ? [n2.at.row] : []), top = rows.length > board.nodes.length / 2 ? Math.floor(Math.min(...rows)) : 0;
  board.nodes.forEach((n2) => {
    if (n2.at) fixed.add(n2.id);
    cells.set(n2.id, n2.at ?? { col: rank.get(n2.id) ?? 0, row: top + (lane.get(n2.track ?? "") ?? 0) });
  });
  settle(cells, fixed);
  return { cells, rings: [] };
}
function withRings(board, loops2) {
  const pictured = board.nodes.some((n2) => n2.picture), high = rowOf(board), byId = new Map(board.nodes.map((n2) => [n2.id, n2]));
  const key = (id) => {
    const l = loops2.find((x) => x.steps.includes(id));
    return l ? `loop ${l.id}` : id;
  };
  const ids = [...new Set(board.nodes.map((n2) => key(n2.id)))], rank = ranks(ids, board.edges.map((e) => ({ from: key(e.from), to: key(e.to) })));
  const lane = new Map(board.tracks.map((t, i) => [t.id, i])), laneOf = (track) => lane.get(track ?? "") ?? 0;
  const rings = loops2.map((loop) => {
    const own2 = loop.steps.flatMap((id) => byId.get(id) ?? []), r = radiusOf(loop.steps.length, pictured, isTilted(board)), put = own2.flatMap((n2) => n2.at ?? []);
    const by = loop.at ?? (put.length === own2.length ? { col: put.reduce((s, c) => s + c.col, 0) / put.length, row: put.reduce((s, c) => s + c.row, 0) / put.length } : void 0);
    const box = ringRect({ loop, col: 0, row: 0, r }, high, pictured);
    const wide = Math.max(0, Math.ceil((box.x1 + PLATE / 2 + 40) / COL * 2) / 2 - 1);
    return { loop, r, by, wide, rank: rank.get(`loop ${loop.id}`), lane: laneOf(own2[0]?.track) };
  });
  const auto = rings.filter((g) => !g.by), rows = board.nodes.flatMap((n2) => n2.at && key(n2.id) === n2.id ? [n2.at.row] : []), top = rows.length > board.nodes.length / 2 ? Math.floor(Math.min(...rows)) : 0;
  const across = (i) => {
    const at = (k) => Math.max(0, ...auto.filter((g) => g.rank === k).map((g) => g.wide));
    let s = i + at(i);
    for (let k = 0; k < i; k++) s += 2 * at(k);
    return s;
  };
  const placed = [];
  for (const g of [...rings.filter((x) => x.by), ...auto]) {
    const ring = { loop: g.loop, r: g.r, ...g.by ?? { col: across(g.rank), row: top + g.lane } };
    if (!g.by) for (let i = 0; i < 40 && placed.some((o) => meet(ringRect(o, high, pictured), ringRect(ring, high, pictured))); i++) ring.row += 0.5;
    placed.push(ring);
  }
  const cells = /* @__PURE__ */ new Map(), fixed = /* @__PURE__ */ new Set();
  for (const n2 of board.nodes) {
    if (key(n2.id) !== n2.id) continue;
    if (n2.at) fixed.add(n2.id);
    const i = rank.get(n2.id) ?? 0, level = [...rank].filter(([, k]) => k === i).length === 1 ? placed.find((g) => board.edges.some((e) => e.from === n2.id && g.loop.steps.includes(e.to) || e.to === n2.id && g.loop.steps.includes(e.from))) : void 0;
    cells.set(n2.id, n2.at ?? { col: across(i), row: level?.row ?? top + laneOf(n2.track) });
  }
  settle(cells, fixed, (c) => placed.some((g) => meet(ringRect(g, high, pictured), stepRect(c, high, pictured))));
  for (const g of placed) {
    const angles = anglesOf(g.loop.steps.length);
    g.loop.steps.forEach((id, i) => {
      const a = (angles[i] ?? 0) * Math.PI / 180;
      if (byId.has(id)) cells.set(id, angles.length ? { col: g.col + Math.cos(a) * g.r / COL, row: g.row + Math.sin(a) * g.r / high } : isTilted(board) ? { col: g.col - 52 / COL, row: g.row - 52 / high } : { col: g.col, row: g.row - 44 / high });
    });
  }
  return { cells: new Map(board.nodes.map((n2) => [n2.id, cells.get(n2.id)])), rings: loops2.map((l) => placed.find((g) => g.loop === l)) };
}
function layoutParts(scene) {
  const rank = ranks(scene.parts.map((p) => p.id), scene.links);
  const seen2 = /* @__PURE__ */ new Map();
  const cells = /* @__PURE__ */ new Map();
  const fixed = /* @__PURE__ */ new Set();
  const size = /* @__PURE__ */ new Map();
  for (const p of scene.parts) if (!p.at) size.set(rank.get(p.id), (size.get(rank.get(p.id)) ?? 0) + 1);
  scene.parts.forEach((p) => {
    if (p.at) {
      fixed.add(p.id);
      cells.set(p.id, p.at);
      return;
    }
    const col = rank.get(p.id) ?? 0;
    const i = seen2.get(col) ?? 0;
    seen2.set(col, i + 1);
    cells.set(p.id, { col, row: i - ((size.get(col) ?? 1) - 1) / 2 });
  });
  settle(cells, fixed);
  return cells;
}
var rowOf = (b) => b.look?.tilt && b.look.node !== "block" ? COL : isTilted(b) || !b.look?.ground && b.nodes.some((n2) => n2.picture) ? 216 : ROW;
var deepOf = (b) => b.look.node === "block" ? 178 : b.look.tilt && b.nodes.some((n2) => n2.picture) ? 200 : b.look.node === "note" ? 156 : b.nodes.some((n2) => n2.picture) ? 184 : 148;
function overlaps(cells, w = PLATE + 8, h = 118, row = ROW) {
  const all = [...cells];
  const out = [];
  all.forEach(([a, p], i) => all.slice(i + 1).forEach(([b, q]) => {
    if (Math.abs(p.col - q.col) * COL < w && Math.abs(p.row - q.row) * row < h) out.push([a, b]);
  }));
  return out;
}
function crowded(b, cells) {
  const row = rowOf(b);
  if (b.look.node === "block" || !b.look.tilt) return overlaps(cells, PLATE + 8, deepOf(b), row);
  return overlaps(new Map([...cells].map(([id, c]) => {
    const p = lay({ x: c.col * COL, y: c.row * row });
    return [id, { col: p.x / COL, row: p.y / row }];
  })), PLATE + 8, deepOf(b), row);
}

// src/shared/color.ts
var isHex = (c) => typeof c === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c);
function rgb(hex) {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function luminance(hex) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
function mix(a, b, t) {
  const [p, q] = [rgb(a), rgb(b)];
  return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

// src/shared/loops.ts
var ENDED = ["done", "failed", "skipped"];
var loopOf = (b, node) => b.loops?.find((l) => node !== void 0 && l.steps.includes(node));
var roundOf = (l) => (l.past.at(-1)?.n ?? 0) + (l.done ? 0 : 1);
var isEndless = (l) => !!l.every && !l.until && !l.times && !l.last;
var stepsOf = (b, l) => l.steps.flatMap((id) => b.nodes.find((n2) => n2.id === id) ?? []);
var part = (n2) => n2.state === "done" ? 1 : n2.state === "working" ? Math.min(0.95, n2.progress ?? 0) : 0;
function countOf(b) {
  const alone = b.nodes.filter((n2) => n2.state !== "skipped" && n2.type !== "finding" && !loopOf(b, n2.id));
  const loops2 = (b.loops ?? []).filter((l) => l.done || stepsOf(b, l).some((n2) => n2.state !== "skipped")), ending = loops2.filter((l) => !isEndless(l) || l.done);
  const all = alone.length + ending.length;
  const share = ending.reduce((s, l) => s + (l.done ? 1 : l.times && !l.until ? Math.min(0.97, (l.past.length + stepsOf(b, l).reduce((x, n2) => x + part(n2), 0) / l.steps.length) / l.times) : 0), 0);
  return { done: alone.filter((n2) => n2.state === "done").length + ending.filter((l) => l.done).length, all, going: loops2.length - ending.length, share: all ? (alone.reduce((s, n2) => s + part(n2), 0) + share) / all : 0 };
}
function readTime(v) {
  if (typeof v === "number" && Number.isFinite(v) && v > 1e11) return v;
  if (typeof v !== "string") return void 0;
  const s = v.trim(), at = new Date(/^\d{4}-\d\d-\d\d$/.test(s) ? `${s}T00:00` : s.replace(/^(\d{4}-\d\d-\d\d) /, "$1T")).getTime();
  return Number.isFinite(at) ? at : void 0;
}
var GAP = /^(\d{1,3})\s*(min|h|d|w|mo)$/;
var isGap = (v) => typeof v === "string" && GAP.test(v) && parseInt(v) > 0;
function later(at, gap) {
  const m = GAP.exec(gap), n2 = Number(m[1]), d = new Date(at);
  if (m[2] === "min") d.setTime(at + n2 * 6e4);
  else if (m[2] === "h") d.setTime(at + n2 * 36e5);
  else if (m[2] === "mo") d.setMonth(d.getMonth() + n2);
  else d.setDate(d.getDate() + n2 * (m[2] === "w" ? 7 : 1));
  return d.getTime();
}
function endRound(b, id, w, now) {
  const l = b.loops.find((x) => x.id === id), steps2 = stepsOf(b, l), n2 = roundOf(l), from = Math.min(...steps2.map((s) => s.startedAt ?? Infinity));
  const done = w.done === true || !!l.times && !l.until && n2 >= l.times;
  let next = w.next;
  if (next === void 0 && l.next !== void 0 && l.gap) {
    next = l.next;
    for (let i = 0; next <= now && i < 1e5; i++) next = later(next, l.gap);
  }
  const over = done || !!l.last && next !== void 0 && next > l.last, ok = w.ok ?? (over || l.every ? true : void 0);
  const round = {
    n: n2,
    at: w.at ?? now,
    ...from < Infinity ? { from } : {},
    ...w.score ? { score: w.score } : {},
    ...w.result ? { result: w.result } : {},
    ...w.why ? { why: w.why } : {},
    ...ok === void 0 ? {} : { ok },
    steps: Object.fromEntries(steps2.map((s) => [s.id, { state: s.state, ...s.startedAt !== void 0 ? { from: s.startedAt } : {}, ...s.endedAt !== void 0 ? { to: s.endedAt } : {} }]))
  };
  const { next: _next, ...rest } = l;
  const loop = { ...rest, past: [...l.past, round].slice(-200), ...over ? { done: true } : next !== void 0 ? { next } : {} };
  const nodes = b.nodes.map((s) => {
    if (!l.steps.includes(s.id)) return s;
    if (over) return s.state === "planned" ? { ...s, state: "skipped", saidAt: now } : s;
    const { startedAt: _a, endedAt: _z, now: _n, progress: _p, ...fresh } = s;
    return { ...fresh, state: "planned", saidAt: now, ...s.items ? { items: s.items.map(({ done: _d, ...i }) => i) } : {} };
  });
  return { ...b, nodes, loops: b.loops.map((x) => x.id === id ? loop : x), updatedAt: now };
}
var hasEnded = (n2) => ENDED.includes(n2.state);
function circles(b) {
  const key = (id) => {
    const l = loopOf(b, id);
    return l ? `loop ${l.id}` : id;
  };
  let edges = b.edges.map((e) => [key(e.from), key(e.to)]).filter(([x, y]) => x !== y);
  for (let n2 = -1; n2 !== edges.length; ) {
    n2 = edges.length;
    edges = edges.filter(([x, y]) => edges.some((e) => e[1] === x) && edges.some((e) => e[0] === y));
  }
  const left = new Set(edges.flat());
  return b.nodes.filter((n2) => left.has(key(n2.id))).map((n2) => n2.id);
}

// src/shared/journeys.ts
function found(b) {
  const all = groupsOf(b), big = all.filter((g) => g.length >= SMALL);
  if (b.look.ground || big.length < 2) return new Map(b.nodes.map((n2) => [n2.id, "journey-1"]));
  const cells = layoutNodes(b);
  const far = (a, c) => {
    const [p, q] = [cells.get(a), cells.get(c)];
    return Math.hypot(p.col - q.col, p.row - q.row);
  };
  const placed = new Set(b.nodes.filter((n2) => n2.at).map((n2) => n2.id));
  const home = (g) => !g.some((id) => placed.has(id)) ? 0 : big.map((h, i) => ({ i, d: Math.min(...g.flatMap((a) => h.map((c) => far(a, c)))) })).sort((x, y) => x.d - y.d)[0].i;
  return new Map(all.flatMap((g) => {
    const i = big.includes(g) ? big.indexOf(g) : home(g);
    return g.map((id) => [id, `journey-${i + 1}`]);
  }));
}
function homes(b) {
  if (b.journeys?.length) {
    const known = new Set(b.journeys.map((j) => j.id));
    return { journeys: b.journeys, of: new Map(b.nodes.map((n2) => [n2.id, n2.journey && known.has(n2.journey) ? n2.journey : b.journeys[0].id])) };
  }
  const of = found(b);
  return { journeys: [...new Set(of.values())].sort((a, c) => Number(a.slice(8)) - Number(c.slice(8))).map((id) => ({ id })), of };
}
function settleJourneys(b, before2) {
  if (!b.journeys?.length) return { board: b, lost: [] };
  let journeys = b.journeys;
  const known = new Set(journeys.map((j) => j.id)), of = new Map(b.nodes.flatMap((n2) => n2.journey && known.has(n2.journey) ? [[n2.id, n2.journey]] : []));
  const follow = (may) => {
    for (let moved = true; moved; ) {
      moved = false;
      for (const e of b.edges) for (const [x, y] of [[e.from, e.to], [e.to, e.from]]) if (of.has(x) && !of.has(y) && may(x) && may(y)) {
        of.set(y, of.get(x));
        moved = true;
      }
    }
  };
  if (!before2.journeys?.length) {
    const old = found(before2);
    follow((id) => old.has(id));
    const went = new Map([...of].flatMap(([id, j]) => old.has(id) ? [[old.get(id), j]] : []));
    for (const n2 of b.nodes) {
      const j = went.get(old.get(n2.id) ?? "");
      if (j && !of.has(n2.id)) of.set(n2.id, j);
    }
    const left = b.nodes.filter((n2) => !of.has(n2.id) && old.has(n2.id));
    left.forEach((n2) => of.set(n2.id, old.get(n2.id)));
    journeys = [...[...new Set(left.map((n2) => old.get(n2.id)))].filter((id) => !known.has(id)).sort().map((id) => ({ id })), ...journeys];
  }
  follow(() => true);
  const lost = b.nodes.filter((n2) => !of.has(n2.id)).map((n2) => n2.id), last = journeys.at(-1).id;
  return { board: { ...b, journeys, nodes: b.nodes.map((n2) => {
    const journey = of.get(n2.id) ?? last;
    return n2.journey === journey ? n2 : { ...n2, journey };
  }) }, lost };
}
function stopsBy(b, story = b.story) {
  const { journeys, of } = homes(b);
  const inside = new Map(b.nodes.flatMap((n2) => n2.scene ? [[n2.scene, of.get(n2.id)]] : []));
  const ring = (id) => b.loops?.find((l) => l.id === id)?.steps[0];
  const sure = story.map((s) => (s.journey && journeys.some((j) => j.id === s.journey) ? s.journey : void 0) ?? of.get(s.node ?? ring(s.loop) ?? "") ?? of.get(s.frame?.[0] ?? "") ?? inside.get(s.scene ?? ""));
  return sure.map((j, i) => j ?? sure.slice(i).find(Boolean) ?? sure.slice(0, i).findLast(Boolean) ?? journeys[0]?.id ?? "");
}
function pagesOf(b) {
  const { journeys, of } = homes(b);
  if (journeys.length < 2) return [{ id: journeys[0]?.id ?? "journey-1", title: journeys[0]?.title, board: journeys[0]?.ground ? { ...b, look: { ...b.look, ground: journeys[0].ground } } : b }];
  const stops = stopsBy(b);
  return journeys.map((j, i) => {
    const nodes = b.nodes.filter((n2) => of.get(n2.id) === j.id), ids = new Set(nodes.map((n2) => n2.id)), used = new Set(nodes.map((n2) => n2.track));
    const { ground: ground2, ...look3 } = b.look, land = j.ground ?? (i === 0 ? ground2 : void 0);
    return {
      id: j.id,
      title: j.title,
      board: { ...b, look: land ? { ...look3, ground: land } : look3, nodes, ...b.loops ? { loops: b.loops.filter((l) => l.steps.some((s) => ids.has(s))) } : {}, edges: b.edges.filter((e) => ids.has(e.from) && ids.has(e.to)), tracks: b.tracks.filter((t) => used.has(t.id)), story: b.story.filter((_, k) => stops[k] === j.id) }
    };
  });
}
function walk(b, first) {
  const wait = new Map(b.nodes.map((n2) => [n2.id, new Set(b.edges.filter((e) => e.to === n2.id && e.from !== n2.id).map((e) => e.from))])), byId = new Map(b.nodes.map((n2) => [n2.id, n2]));
  const out = [], next = [];
  while (wait.size) {
    const ready = [...wait].filter(([, s]) => !s.size).map(([id2]) => id2).sort(first);
    const id = next.findLast((x) => ready.includes(x)) ?? ready[0] ?? [...wait.keys()].sort(first)[0];
    out.push(byId.get(id));
    wait.delete(id);
    for (const s of wait.values()) s.delete(id);
    next.push(...b.edges.filter((e) => e.from === id && wait.has(e.to)).map((e) => e.to).sort(first).reverse());
  }
  return out;
}
function storyOf(b, many) {
  if (b.story.length >= (many ? Math.min(3, b.nodes.length) : 1)) return b.story;
  const at = layoutNodes(b), from = (x, y) => at.get(x).col - at.get(y).col || at.get(x).row - at.get(y).row;
  const told = /* @__PURE__ */ new Set();
  return walk(b, from).flatMap((n2) => {
    const l = loopOf(b, n2.id), own2 = { id: n2.id, title: n2.title, node: n2.id, ...n2.text ? { say: n2.text } : {}, ...b.story.find((s) => s.node === n2.id), ...b.tracks.some((t) => t.id === n2.track) ? { chapter: b.tracks.find((t) => t.id === n2.track).title } : {} };
    if (!l || told.has(l.id) || l.steps.length < 2) return [own2];
    told.add(l.id);
    return [{ id: `loop-${l.id}`, title: l.title ?? `${l.word ?? "Round"} ${roundOf(l)}`, loop: l.id, ...own2.chapter ? { chapter: own2.chapter } : {} }, own2];
  });
}
function notesAt(b, on) {
  const scene = on.scene ? b.scenes[on.scene] : void 0;
  const about = on.node ?? on.loop;
  if (!scene) return about ? b.notes.filter((n2) => n2.on === about).slice(-3) : [];
  const step = scene.steps?.[on.step ?? 0], part2 = (n2) => n2.on.slice(scene.id.length + 1);
  return b.notes.filter((n2) => n2.on.startsWith(`${scene.id}:`) && (!scene.steps?.length || step?.focus?.includes(part2(n2)) || on.picked === part2(n2))).slice(0, 3);
}

// src/shared/types.ts
var STATES = ["planned", "working", "waiting", "blocked", "done", "failed", "skipped"];
var NODE_TYPES = ["step", "milestone", "decision", "question", "finding", "output"];
var FONTS = {
  overpass: "'Overpass Variable'",
  hanken: "'Hanken Grotesk Variable'",
  bricolage: "'Bricolage Grotesque Variable'",
  newsreader: "'Newsreader Variable'",
  alegreya: "'Alegreya Sans'",
  youngserif: "'Young Serif'",
  fell: "'IM Fell English'",
  gaegu: "'Gaegu'",
  fredoka: "'Fredoka Variable'"
};
var NOTE_KINDS = ["explain", "tip", "warning", "why"];
var PART_KINDS = ["client", "gateway", "service", "queue", "database", "file", "external", "page", "person", "function"];
var SCENE_KINDS = ["map", "flow", "sequence", "tree", "compare", "timeline", "mockup", "chart", "handmade"];

// src/shared/model.ts
var obj = (v) => typeof v === "object" && v !== null && !Array.isArray(v) ? v : {};
var list = (v) => Array.isArray(v) ? v.map(obj) : [];
var str = (v, max = 400) => typeof v === "string" && v.trim() ? v.trim().slice(0, max) : void 0;
var num = (v) => typeof v === "number" && Number.isFinite(v) ? v : void 0;
var one = (v, from, or) => from.includes(v) ? v : or;
var slug = (v) => str(v, 60)?.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || void 0;
var drawing = (v, max) => {
  if (typeof v !== "string" || v.length > max || !/^\s*<svg[\s>]/.test(v) || !v.includes("</svg>")) return void 0;
  return /^\s*<svg[^>]*\sxmlns=/.test(v) ? v.trim() : v.trim().replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
};
var newId = (p) => `${p}-${Math.random().toString(36).slice(2, 8)}`;
var DEFAULT_LOOK = {
  name: "Harbour morning",
  palette: { surface: "#FFFFFF", ink: "#17324A", muted: "#52687A", onSky: "#17324A", accent: "#C2452D" },
  type: { display: "hanken", body: "hanken" },
  node: "card",
  edge: "curve",
  traveller: "dot",
  corner: 14,
  backdrop: [
    { kind: "sky", colors: ["#CFE6EE", "#EAF1EC"] },
    { kind: "hills", color: "#A9CBC9", height: 0.3, seed: 4, depth: 0.12 },
    { kind: "hills", color: "#86B3B4", height: 0.2, seed: 9, depth: 0.24 }
  ]
};
function newBoard(title, now, id = `${slug(title) ?? "board"}-${now.toString(36).slice(-5)}`) {
  return {
    id,
    title,
    look: DEFAULT_LOOK,
    journeys: [],
    tracks: [],
    nodes: [],
    edges: [],
    notes: [],
    story: [],
    scenes: {},
    views: [],
    agents: [],
    asks: [],
    feedback: [],
    log: [],
    live: true,
    busy: true,
    createdAt: now,
    updatedAt: now
  };
}
var progressOf = (b) => countOf(b).share;
function merge(old, changes, build) {
  const out = [...old];
  for (const raw of changes) {
    const id = slug(raw.id);
    const i = id ? out.findIndex((x) => x.id === id) : -1;
    if (raw.remove === true) {
      if (i >= 0) out.splice(i, 1);
      continue;
    }
    const made = build({ ...raw, id }, i >= 0 ? out[i] : void 0);
    if (!made) continue;
    if (i >= 0) out[i] = made;
    else out.push(made);
  }
  return out;
}
var clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== void 0 && v !== null));
function stamp(node, was, now) {
  if (node.state === was) return node;
  if (node.state === "working" && !node.startedAt) node.startedAt = now;
  if (["done", "failed", "skipped"].includes(node.state)) node.endedAt = now;
  else delete node.endedAt;
  if (node.state !== "working") {
    delete node.now;
    if (node.state === "done") delete node.progress;
  }
  return node;
}
function ground(raw, was, where, issues) {
  if (raw === null) return void 0;
  const g = obj(raw), at = obj(g.at), size = obj(g.size), land = drawing(g.svg, 2e5);
  const [col, row, cols, rows] = [at.col, at.row, size.cols, size.rows].map(num);
  if (land && col !== void 0 && row !== void 0 && cols !== void 0 && rows !== void 0) return { svg: land, at: { col, row }, size: { cols, rows }, ...typeof g.fade === "boolean" ? { fade: g.fade } : {} };
  if (raw) issues.push({ level: "fix", where, text: 'Write it as { svg: "<svg \u2026>", at: { col, row }, size: { cols, rows } }.' });
  return was;
}
function floor(raw, was, issues) {
  if (raw === void 0) return was;
  if (raw === null) return void 0;
  const f = obj(raw), kinds = ["grid", "tiles", "dots", "waves", "plain"], pattern = kinds.find((k) => k === f.pattern);
  if (f.pattern !== void 0 && !pattern || [f.color, f.line].some((c) => c !== void 0 && !isHex(c))) issues.push({ level: "fix", where: "look.floor", text: `Write it as { pattern, color, line }: the pattern is one of ${kinds.join(", ")}, the colours are hex.` });
  return clean({ pattern: pattern ?? was?.pattern, color: isHex(f.color) ? f.color : was?.color, line: isHex(f.line) ? f.line : was?.line });
}
function look(raw, was, issues) {
  const p = obj(raw.palette), t = obj(raw.type);
  const hex = (k) => {
    if (p[k] === void 0) return was.palette[k];
    if (isHex(p[k])) return p[k];
    issues.push({ level: "fix", where: `look.palette.${k}`, text: "Use a hex colour such as #26315F." });
    return was.palette[k];
  };
  const states = Object.fromEntries(Object.entries(obj(p.states)).filter(([k, v]) => STATES.includes(k) && isHex(v)));
  const font = (k) => {
    const v = t[k];
    if (v === void 0) return was.type[k];
    if (typeof v === "string" && v in FONTS) return v;
    issues.push({ level: "fix", where: `look.type.${k}`, text: `Pick one of: ${Object.keys(FONTS).join(", ")}.` });
    return was.type[k];
  };
  const r = obj(raw.ring), colour = (k) => r[k] === void 0 ? was.ring?.[k] : isHex(r[k]) ? r[k] : void 0;
  const pick = (k, from) => from.includes(r[k]) ? r[k] : void 0;
  const ring = raw.ring === null ? void 0 : raw.ring === void 0 ? was.ring : clean({
    line: pick("line", ["road", "rails", "path", "thread", "none"]) ?? was.ring?.line,
    marks: pick("marks", ["arrows", "footprints", "none"]) ?? was.ring?.marks,
    tags: pick("tags", ["cards", "stones", "papers"]) ?? was.ring?.tags,
    gate: pick("gate", ["barrier", "signal", "gate", "none"]) ?? was.ring?.gate,
    fill: colour("fill"),
    ink: colour("ink")
  });
  const kinds = ["sky", "stars", "sun", "clouds", "skyline", "hills", "water", "svg"];
  const backdrop = Array.isArray(raw.backdrop) ? list(raw.backdrop).filter((l) => {
    const ok = kinds.includes(l.kind) && (l.kind !== "sky" || Array.isArray(l.colors) && l.colors.length > 0 && l.colors.every(isHex)) && (l.kind !== "svg" || !!drawing(l.svg, 2e5));
    if (!ok) issues.push({ level: "fix", where: "look.backdrop", text: `A "${String(l.kind)}" layer was left out. Write each as { "kind": "sky", "colors": [...] } with hex colours.` });
    return ok;
  }).map((l) => l.kind === "svg" ? { ...l, svg: drawing(l.svg, 2e5) } : l).slice(0, 10) : was.backdrop;
  return clean({
    name: str(raw.name, 60) ?? was.name,
    palette: clean({ surface: hex("surface"), ink: hex("ink"), muted: hex("muted"), onSky: hex("onSky"), accent: hex("accent"), part: isHex(p.part) ? p.part : was.palette.part, states: { ...was.palette.states, ...states } }),
    type: { display: font("display"), body: font("body") },
    node: one(raw.node, ["station", "card", "note", "block"], was.node),
    edge: one(raw.edge, ["transit", "curve", "thread", "trail"], was.edge),
    traveller: one(raw.traveller, ["train", "dot", "none"], was.traveller),
    turn: one(raw.turn, ["slide", "fade", "zoom", "none"], was.turn ?? "slide"),
    tilt: raw.tilt === void 0 ? was.tilt : raw.tilt === true || void 0,
    corner: Math.min(28, Math.max(0, num(raw.corner) ?? was.corner)),
    pace: Math.min(3, Math.max(0.5, num(raw.pace) ?? was.pace ?? 1)),
    floor: floor(raw.floor, was.floor, issues),
    backdrop,
    ring,
    ground: ground(raw.ground, was.ground, "look.ground", issues)
  });
}
function checkBoard(b) {
  const out = [];
  const { surface, ink, muted, onSky } = b.look.palette;
  const need = (a, c, min, where, what) => {
    const r = contrast(a, c);
    if (r < min) out.push({ level: "fix", where, text: `${what} has contrast ${r.toFixed(1)}:1; it needs ${min}:1.` });
  };
  need(ink, surface, 4.5, "look.palette.ink", "Text on panels");
  need(muted, surface, 4.5, "look.palette.muted", "Quiet text on panels");
  const sky = b.look.backdrop.find((l) => l.kind === "sky");
  if (sky?.kind === "sky") for (const c of sky.colors.slice(0, -1)) need(onSky, c, 3, "look.palette.onSky", `Text on the sky colour ${c}`);
  if (b.look.floor?.color && (b.look.tilt || b.look.node === "block")) need(onSky, b.look.floor.color, 3, "look.palette.onSky", "Words written on the floor");
  if (b.look.ring?.fill) need(b.look.ring.ink ?? ink, b.look.ring.fill, 4.5, "look.ring.ink", "Text inside a ring");
  const pages = pagesOf(b);
  for (const { board: p } of pages) if (p.loops?.length) for (const [g, id] of ringClashes(layoutPlan(p).cells, layoutPlan(p).rings, rowOf(p), p.nodes.some((n2) => n2.picture))) out.push({ level: "fix", where: `loop ${g}, ${id}`, text: "They stand in the same place. A ring needs about three columns and three rows: move one with `at`, or leave `at` out of both." });
  const round = circles(b);
  if (round.length) out.push({ level: "fix", where: round.join(", "), text: `These steps lead back to each other, which a line cannot show. Make them a loop: \`loops: [{ id, title, steps: ${JSON.stringify(round)}, until: "what ends it" }]\`, in the order they come round, without the ones only visited once.` });
  for (const l of b.loops ?? []) {
    if (!l.until && !l.times && !l.every) out.push({ level: "fix", where: `loop ${l.id}`, text: "Say what ends it, or how often it runs: `until`, `times` or `every`." });
    if ((l.until?.length ?? 0) > 34) out.push({ level: "fix", where: `loop ${l.id}`, text: "Keep `until` under 34 characters, so it fits inside the ring. The detail goes in a note." });
  }
  for (const { board: p } of pages) for (const [a, c] of crowded(p, layoutPlan(p).cells)) out.push({ level: "fix", where: `${a}, ${c}`, text: "The title of one covers the picture or title of the other. Give one another `at`: a whole column or a whole row away." });
  for (const n2 of b.nodes) {
    if (n2.title.length > 44) out.push({ level: "fix", where: n2.id, text: "The title is long for its plate. Keep it under 44 characters and move the rest to `text`." });
    if (n2.scene && !b.scenes[n2.scene]) out.push({ level: "hint", where: n2.id, text: `Its scene "${n2.scene}" has not arrived yet.` });
  }
  for (const p of pages) if (p.board.nodes.length > 40) out.push({ level: "hint", where: pages.length > 1 ? `journey ${p.id}` : "nodes", text: "More than 40 nodes is hard to read. Fold small steps into `items`, or give work with an end of its own another journey." });
  if (pages.length > 1) {
    if (!b.journeys?.length) out.push({ level: "hint", where: "journeys", text: `These steps form ${pages.length} journeys without a name, each on its own page. Name them: send \`journeys\` as { id, title }, and put \`journey\` on ${pages.map((p) => `"${p.board.nodes[0].id}"`).join(" and ")}. The steps joined to these follow.` });
    else for (const p of pages) if (!p.title) out.push({ level: "fix", where: `journey ${p.id}`, text: `It has no name yet. It begins with "${p.board.nodes[0]?.title ?? "nothing"}". Send \`journeys: [{ id: "${p.id}", title }]\`.` });
    const home = new Map(pages.flatMap((p) => p.board.nodes.map((n2) => [n2.id, p.id])));
    for (const e of b.edges) if (home.get(e.from) !== home.get(e.to)) out.push({ level: "fix", where: `edge ${e.from} to ${e.to}`, text: "It joins two journeys, so it is not drawn. Remove it, or put both steps on one journey." });
    if (b.story.length) {
      for (const p of pages) if (p.board.nodes.length >= 3 && !p.board.story.length) out.push({ level: "hint", where: `journey ${p.id}`, text: "It has no presentation of its own. Send its `story`; the other journeys keep theirs." });
    }
  }
  return out;
}
function checkScene(s) {
  const out = [];
  if (s.kind === "map" || s.kind === "flow") {
    for (const [a, c] of overlaps(layoutParts(s), 190, 120)) out.push({ level: "fix", where: `${a}, ${c}`, text: "These parts overlap. Give one another `at`." });
    if (s.parts.length > 14) out.push({ level: "hint", where: s.id, text: "More than 14 parts. Put some inside a part with its own `scene`." });
  }
  if (!s.steps?.length && !["handmade", "chart", "compare", "tree", "timeline"].includes(s.kind)) out.push({ level: "hint", where: s.id, text: "No `steps`: the scene cannot be played step by step." });
  for (const [i, step] of (s.steps ?? []).entries()) if ((step.text?.length ?? 0) > 260) out.push({ level: "hint", where: `${s.id} step ${i + 1}`, text: "Two sentences at most." });
  return out;
}
function applyBoard(b, raw, now) {
  const issues = [];
  const next = { ...b, updatedAt: now };
  next.title = (b.held ? void 0 : str(raw.title, 90)) ?? b.title;
  next.goal = str(raw.goal, 500) ?? b.goal;
  if (raw.look !== void 0) next.look = look(obj(raw.look), b.look, issues);
  if (Array.isArray(raw.views)) next.views = raw.views.filter((v) => v === "timeline" || v === "agents").slice(0, 2);
  const about = slug(raw.journey), gone = new Set(list(raw.journeys).filter((j) => j.remove === true).map((j) => slug(j.id)));
  const named = list(raw.journeys);
  next.journeys = merge(b.journeys ?? [], about && ![...b.journeys ?? [], ...named].some((j) => slug(j.id) === about) ? [...named, { id: about }] : named, (r, was) => {
    const id = r.id ?? slug(r.title);
    return id ? clean({ id, title: (was?.held ? void 0 : str(r.title, 40)) ?? was?.title, held: was?.held, ground: ground(r.ground, was?.ground, `journey ${id}`, issues) }) : null;
  }).slice(0, 12);
  next.tracks = merge(b.tracks, list(raw.tracks), (r, was) => {
    const id = r.id;
    if (!id) return null;
    return { id, title: str(r.title, 50) ?? was?.title ?? id, color: isHex(r.color) ? r.color : was?.color ?? next.look.palette.accent };
  });
  next.nodes = merge(b.nodes, list(raw.nodes), (r, was) => {
    const title = (was?.held?.title ? void 0 : str(r.title, 90)) ?? was?.title;
    const kept2 = was?.held && [r.title !== void 0 && r.title !== was.title && was.held.title && "name", r.at !== void 0 && was.held.at && "place", r.journey !== void 0 && slug(r.journey) !== was.journey && was.held.journey && "journey"].filter(Boolean);
    if (kept2?.length) issues.push({ level: "hint", where: was.id, text: `The user chose its ${kept2.join(" and ")}, so that stays.` });
    if (!title) {
      issues.push({ level: "fix", where: String(r.id ?? "node"), text: "A node needs a title." });
      return null;
    }
    const at = obj(r.at), picture = drawing(r.picture, 4e4);
    if (r.picture && !picture) issues.push({ level: "fix", where: String(r.id ?? title), text: "A picture is one `<svg \u2026>\u2026</svg>` under 40 KB." });
    return stamp(clean({
      ...was,
      id: r.id ?? was?.id ?? slug(title) ?? newId("step"),
      title,
      type: one(r.type, NODE_TYPES, was?.type ?? "step"),
      state: one(r.state, STATES, was?.state ?? "planned"),
      text: str(r.text, 700) ?? was?.text,
      saidAt: now,
      journey: (was?.held?.journey ? void 0 : slug(r.journey)) ?? was?.journey ?? (was ? void 0 : about),
      track: slug(r.track) ?? was?.track,
      picture: r.picture === null ? void 0 : picture ?? was?.picture,
      progress: num(r.progress) !== void 0 ? Math.min(1, Math.max(0, num(r.progress))) : was?.progress,
      now: str(r.now, 140) ?? was?.now,
      by: str(r.by, 50) ?? was?.by,
      at: !was?.held?.at && num(at.col) !== void 0 && num(at.row) !== void 0 ? { col: num(at.col), row: num(at.row) } : was?.at,
      items: Array.isArray(r.items) ? r.items.slice(0, 20).flatMap((i) => {
        const text = str(typeof i === "string" ? i : obj(i).text, 200);
        return text ? [{ text, ...obj(i).done === true ? { done: true } : {} }] : [];
      }) : was?.items,
      scene: slug(r.scene) ?? was?.scene,
      due: r.due === null ? void 0 : readTime(r.due) ?? was?.due,
      rejected: Array.isArray(r.rejected) ? r.rejected.slice(0, 8).flatMap((x) => {
        const t = str(typeof x === "string" ? x : obj(x).title, 90);
        return t ? [clean({ title: t, why: str(obj(x).why, 300) })] : [];
      }) : was?.rejected
    }), was?.state, now);
  }).filter((n2) => !n2.journey || !gone.has(n2.journey)).slice(0, 200);
  const ids = new Set(next.nodes.map((n2) => n2.id));
  next.loops = loops(b.loops ?? [], list(raw.loops), ids, issues);
  if (!next.loops.length) delete next.loops;
  next.edges = merge(b.edges, list(raw.edges).map((e) => ({ ...e, id: e.id ?? `${slug(e.from)}--${slug(e.to)}` })), (r, was) => {
    const [from, to] = [slug(r.from) ?? was?.from, slug(r.to) ?? was?.to];
    if (!from || !to || !ids.has(from) || !ids.has(to)) {
      issues.push({ level: "fix", where: `edge ${String(r.from)} to ${String(r.to)}`, text: "One end is not a node of this board." });
      return null;
    }
    return clean({ id: r.id, from, to, track: slug(r.track) ?? was?.track, label: str(r.label, 40) ?? was?.label });
  }).filter((e) => ids.has(e.from) && ids.has(e.to));
  for (const l of next.loops ?? []) {
    const back = (e) => l.steps.includes(e.from) && l.steps.includes(e.to) && l.steps.indexOf(e.to) <= l.steps.indexOf(e.from);
    next.edges = next.edges.filter((e) => !back(e));
    l.steps.slice(1).forEach((to, i) => {
      const from = l.steps[i];
      if (!next.edges.some((e) => e.from === from && e.to === to)) next.edges.push({ id: `${from}--${to}`, from, to });
    });
  }
  const settled = settleJourneys(next, b);
  next.journeys = settled.board.journeys ?? [];
  next.nodes = settled.board.nodes;
  if (next.journeys.length > 1) for (const id of settled.lost) issues.push({ level: "fix", where: id, text: `Which journey is it on? Send its \`journey\`: ${next.journeys.map((j) => j.id).join(", ")}.` });
  next.notes = merge(b.notes, list(raw.notes), (r, was) => {
    const text = str(r.text, 320) ?? was?.text, on = str(r.on, 130) ?? was?.on;
    if (!text || !on) return null;
    return clean({ id: r.id ?? newId("note"), on, kind: one(r.kind, NOTE_KINDS, was?.kind ?? "explain"), text, more: str(r.more, 1500) ?? was?.more, by: str(r.by, 50) ?? was?.by });
  });
  if (gone.size) next.story = b.story.filter((s) => !s.journey || !gone.has(s.journey));
  if (Array.isArray(raw.story)) {
    const told = list(raw.story).slice(0, 40).flatMap((s, i) => {
      const title = str(s.title, 90);
      if (!title) return [];
      return [clean({ id: slug(s.id) ?? `stop-${i + 1}`, journey: slug(s.journey) ?? (slug(s.node) || slug(s.scene) || slug(s.loop) || s.frame ? void 0 : about), title, say: str(s.say, 600), chapter: str(s.chapter, 40), node: slug(s.node), scene: slug(s.scene), step: num(s.step), loop: slug(s.loop), frame: Array.isArray(s.frame) ? s.frame.map(slug).filter((x) => !!x) : void 0 })];
    });
    next.story = told;
    if (told.length && next.journeys.length > 1) {
      const of = stopsBy(next, told), was = stopsBy(next, b.story), kept2 = b.story.filter((_, i) => !of.includes(was[i])), taken = new Set(kept2.map((s) => s.id));
      next.story = [...kept2, ...told.map((s, i) => ({ ...s, journey: of[i], id: taken.has(s.id) ? `${of[i]}-${s.id}` : s.id }))];
    }
    for (const s of told) if (s.node && !ids.has(s.node)) issues.push({ level: "fix", where: `story ${s.id}`, text: `There is no node "${s.node}".` });
    for (const s of told) if (s.loop && !next.loops?.some((l) => l.id === s.loop)) issues.push({ level: "fix", where: `story ${s.id}`, text: `There is no loop "${s.loop}".` });
  }
  return { board: next, issues: [...issues, ...checkBoard(next)] };
}
function loops(old, changes, ids, issues) {
  const made = merge(old, changes, (r, was) => {
    const id = r.id ?? slug(r.title), at = obj(r.at), where = `loop ${id ?? "?"}`;
    if (!id) {
      issues.push({ level: "fix", where: "loops", text: "A loop needs an `id` and its `steps`, in the order they come round." });
      return null;
    }
    const asked = Array.isArray(r.steps) ? [...new Set(r.steps.flatMap((s) => slug(s) ?? []))] : was?.steps ?? [];
    const lost = asked.filter((s) => !ids.has(s)), other = asked.filter((s) => ids.has(s) && old.some((l) => l.id !== id && l.steps.includes(s) && !changes.some((c) => slug(c.id) === l.id)));
    if (lost.length) issues.push({ level: "fix", where, text: `There is no node ${lost.map((s) => `"${s}"`).join(", ")}. Send it in \`nodes\` first, or in the same call.` });
    if (other.length) issues.push({ level: "fix", where, text: `${other.join(", ")} is on another loop already. A step goes round in one.` });
    const steps2 = asked.filter((s) => !lost.includes(s) && !other.includes(s));
    if (steps2.length > MOST) issues.push({ level: "fix", where, text: `A ring holds ${MOST} steps. Fold small ones into \`items\`.` });
    if (!steps2.length) return null;
    const time = (k) => {
      if (r[k] === void 0) return was?.[k];
      const t = readTime(r[k]);
      if (t === void 0 && r[k] !== null) issues.push({ level: "fix", where, text: `Write \`${k}\` as "2027-01-15" or "2027-01-15T09:00".` });
      return t;
    };
    if (r.gap !== void 0 && r.gap !== null && !isGap(r.gap)) issues.push({ level: "fix", where, text: 'Write `gap` as a number and min, h, d, w or mo: "1d", "2w".' });
    const art = drawing(r.art, 8e4);
    if (r.art && !art) issues.push({ level: "fix", where, text: "Its `art` is one `<svg \u2026>\u2026</svg>` under 80 KB." });
    const past = was?.past.length || !Array.isArray(r.past) ? was?.past ?? [] : list(r.past).slice(-100).flatMap((p, i) => {
      const end = readTime(p.at);
      return [clean({ n: i + 1, at: end ?? 0, ...wordsOf(p) })];
    });
    return clean({
      id,
      title: str(r.title, 60) ?? was?.title,
      steps: steps2.slice(0, MOST),
      until: r.until === null ? void 0 : str(r.until, 60)?.replace(/^(until|até)\s+/i, "") ?? was?.until,
      times: r.times === null ? void 0 : num(r.times) !== void 0 ? Math.min(999, Math.max(1, Math.round(num(r.times)))) : was?.times,
      every: r.every === null ? void 0 : str(r.every, 40) ?? was?.every,
      gap: r.gap === null ? void 0 : isGap(r.gap) ? r.gap : was?.gap,
      next: time("next"),
      last: time("last"),
      word: str(r.word, 14) ?? was?.word,
      past,
      done: was?.done,
      held: was?.held,
      at: r.at === null ? void 0 : !was?.held && num(at.col) !== void 0 && num(at.row) !== void 0 ? { col: num(at.col), row: num(at.row) } : was?.at,
      art: r.art === null ? void 0 : art ?? was?.art,
      spin: typeof r.spin === "boolean" ? r.spin : was?.spin
    });
  });
  const taken = /* @__PURE__ */ new Set();
  return made.map((l) => ({ ...l, steps: l.steps.filter((s) => ids.has(s) && !taken.has(s) && !!taken.add(s)) })).filter((l) => l.steps.length).slice(0, 12);
}
var wordsOf = (r) => clean({ score: str(r.score, 14), result: str(r.result, 160), why: str(r.why, 240), ok: typeof r.ok === "boolean" ? r.ok : void 0 });
function addResults(b, node, changes) {
  if (!changes.length) return b;
  return { ...b, nodes: b.nodes.map((n2) => {
    if (n2.id !== node) return n2;
    let results = n2.results ?? [];
    for (const c of changes) results = "remove" in c ? results.filter((r) => r.id !== c.id) : results.some((r) => r.id === c.id) ? results.map((r) => r.id === c.id ? c : r) : [...results, c];
    return { ...n2, results: results.slice(-12) };
  }) };
}
function applyUpdate(b, updates, by, now, rounds = []) {
  const issues = [];
  let next = { ...b, nodes: [...b.nodes], notes: [...b.notes], log: [...b.log], updatedAt: now };
  const begun = /* @__PURE__ */ new Set();
  for (const u of updates.slice(0, 30)) {
    const id = slug(u.node);
    const i = next.nodes.findIndex((n2) => n2.id === id);
    if (i < 0) {
      issues.push({ level: "fix", where: String(u.node), text: `No such node. There are: ${b.nodes.map((n2) => n2.id).join(", ")}.` });
      continue;
    }
    const loop = loopOf(next, id), state = one(u.state, STATES, next.nodes[i].state);
    if (loop && !loop.done && loop.steps[0] === id && state === "working" && hasEnded(next.nodes[i])) {
      next = endRound(next, loop.id, {}, now);
      begun.add(loop.id);
    }
    const was = next.nodes[i];
    const node = stamp(clean({
      ...was,
      state,
      saidAt: now,
      progress: num(u.progress) !== void 0 ? Math.min(1, Math.max(0, num(u.progress))) : was.progress,
      now: str(u.now, 140) ?? was.now,
      by: str(u.by, 50) ?? was.by ?? by,
      items: Array.isArray(u.done) ? was.items?.map((it) => u.done.includes(it.text) ? { ...it, done: true } : it) : was.items
    }), was.state, now);
    next.nodes[i] = node;
    if (state !== was.state) next.log.push(clean({ at: now, text: `${node.title}: ${state}`, node: node.id, by }));
    const note = str(u.note, 320);
    if (note) next.notes.push(clean({ id: newId("note"), on: node.id, kind: one(u.kind, NOTE_KINDS, "explain"), text: note, by }));
    const finding = str(u.finding, 90);
    if (finding) next.notes.push(clean({ id: newId("note"), on: node.id, kind: "tip", text: finding, by }));
  }
  for (const r of rounds.slice(0, 12)) {
    const id = slug(r.loop), loop = next.loops?.find((l) => l.id === id), about = num(r.round), words2 = wordsOf(r);
    if (!loop) {
      issues.push({ level: "fix", where: `loop ${String(r.loop)}`, text: `No such loop. ${next.loops?.length ? `There are: ${next.loops.map((l) => l.id).join(", ")}.` : "Make one with `board` and `loops`."}` });
      continue;
    }
    const change = (f) => {
      next = { ...next, loops: next.loops.map((l) => l.id === loop.id ? f(l) : l) };
    };
    const later2 = readTime(r.next);
    if (r.next !== void 0 && later2 === void 0) issues.push({ level: "fix", where: `loop ${loop.id}`, text: 'Write `next` as "2027-01-15" or "2027-01-15T09:00".' });
    if (about !== void 0 || begun.has(loop.id)) {
      const n3 = about ?? loop.past.at(-1).n;
      if (!loop.past.some((p) => p.n === n3)) {
        issues.push({ level: "fix", where: `loop ${loop.id}`, text: `Round ${n3} is not over yet. To end it, leave \`round\` out.` });
        continue;
      }
      begun.delete(loop.id);
      change((l) => ({ ...l, past: l.past.map((p) => p.n === n3 ? { ...p, ...words2 } : p), ...later2 !== void 0 ? { next: later2 } : {} }));
      continue;
    }
    if (loop.done) {
      issues.push({ level: "fix", where: `loop ${loop.id}`, text: "It has ended. For more rounds, make a new loop." });
      continue;
    }
    const n2 = roundOf(loop);
    if (r.done !== true && Object.keys(words2).length === 0 && later2 !== void 0) {
      change((l) => ({ ...l, next: later2 }));
      continue;
    }
    next = endRound(next, loop.id, { ...words2, done: r.done === true, at: readTime(r.at), next: later2 }, now);
    const after = next.loops.find((l) => l.id === loop.id);
    next.log = [...next.log, clean({ at: now, text: `${loop.title ?? loop.id}: round ${n2} ended${words2.score ? `, ${words2.score}` : ""}`, node: loop.steps[0], by })];
    if (!words2.score && !words2.result) issues.push({ level: "hint", where: `loop ${loop.id}`, text: `Say how round ${n2} went: \`rounds: [{ loop: "${loop.id}", round: ${n2}, score, result }]\`.` });
    if (!after.done && loop.until && n2 % 4 === 0) issues.push({ level: "hint", where: `loop ${loop.id}`, text: `${n2} rounds, and the goal is not met. If they no longer bring it closer, ask the user how to go on.` });
  }
  for (const id of begun) {
    const l = next.loops.find((x) => x.id === id);
    issues.push({ level: "hint", where: `loop ${id}`, text: `Round ${roundOf(l)} has begun. Say how the last one went: \`rounds: [{ loop: "${id}", round: ${roundOf(l) - 1}, score, result, why }]\`.` });
  }
  next = { ...next, log: next.log.slice(-400), notes: next.notes.slice(-200) };
  return { board: next, issues };
}
var steps = (v) => Array.isArray(v) ? list(v).slice(0, 24).flatMap((s) => {
  const title = str(s.title, 90);
  const ids = (x) => Array.isArray(x) ? x.map(slug).filter((y) => !!y) : void 0;
  return title ? [clean({ title, text: str(s.text, 500), focus: ids(s.focus), send: ids(s.send) })] : [];
}) : void 0;
function readScene(raw) {
  const issues = [];
  const bad = (text, where = String(raw.id ?? "scene")) => {
    issues.push({ level: "fix", where, text });
    return { scene: null, issues };
  };
  const id = slug(raw.id), title = str(raw.title, 90);
  if (!id || !title) return bad("A scene needs an `id` and a `title`.");
  if (!SCENE_KINDS.includes(raw.kind)) return bad(`\`kind\` is one of: ${SCENE_KINDS.join(", ")}.`);
  const base = clean({ id, title, text: str(raw.text, 500), steps: steps(raw.steps) });
  switch (raw.kind) {
    case "map":
    case "flow": {
      const parts = list(raw.parts).slice(0, 40).flatMap((p) => {
        const pid = slug(p.id), t = str(p.title, 50), at = obj(p.at);
        return pid && t ? [clean({ id: pid, title: t, kind: one(p.kind, PART_KINDS, "service"), text: str(p.text, 500), group: slug(p.group), scene: slug(p.scene), picture: drawing(p.picture, 4e4), state: STATES.includes(p.state) ? p.state : void 0, at: num(at.col) !== void 0 && num(at.row) !== void 0 ? { col: num(at.col), row: num(at.row) } : void 0 })] : [];
      });
      if (!parts.length) return bad("A map needs `parts`, each with an `id` and a `title`.");
      const has = new Set(parts.map((p) => p.id));
      const links = list(raw.links).flatMap((l) => {
        const [from, to] = [slug(l.from), slug(l.to)];
        if (!from || !to || !has.has(from) || !has.has(to)) {
          issues.push({ level: "fix", where: `link ${String(l.from)} to ${String(l.to)}`, text: "One end is not a part." });
          return [];
        }
        return [clean({ id: slug(l.id) ?? `${from}--${to}`, from, to, label: str(l.label, 40), kind: one(l.kind, ["call", "event", "data"], "call") })];
      });
      const names = /* @__PURE__ */ new Set([...has, ...links.map((l) => l.id)]);
      base.steps?.forEach((s) => [...s.focus ?? [], ...s.send ?? []].forEach((x) => {
        if (!names.has(x)) issues.push({ level: "fix", where: `step "${s.title}"`, text: `"${x}" is not a part or link. A link's id is "from--to" unless you set one.` });
      }));
      const groups = list(raw.groups).flatMap((g) => slug(g.id) ? [{ id: slug(g.id), title: str(g.title, 50) ?? slug(g.id) }] : []);
      return { scene: { ...base, kind: raw.kind, parts, links, groups }, issues };
    }
    case "sequence": {
      const actors = list(raw.actors).slice(0, 8).flatMap((a) => slug(a.id) ? [clean({ id: slug(a.id), title: str(a.title, 40) ?? slug(a.id), kind: PART_KINDS.find((k) => k === a.kind) })] : []);
      const has = new Set(actors.map((a) => a.id));
      const messages = list(raw.messages).slice(0, 40).flatMap((m, i) => has.has(slug(m.from) ?? "") && has.has(slug(m.to) ?? "") && str(m.label) ? [clean({ id: slug(m.id) ?? `m${i + 1}`, from: slug(m.from), to: slug(m.to), label: str(m.label, 60), kind: one(m.kind, ["call", "event", "reply"], "call"), text: str(m.text, 400) })] : []);
      if (actors.length < 2 || !messages.length) return bad("A sequence needs two `actors` and `messages` between them.");
      return { scene: { ...base, kind: "sequence", actors, messages }, issues };
    }
    case "tree": {
      const item = (r, depth) => clean({ name: str(r.name, 80) ?? "?", text: str(r.text, 240), state: STATES.find((s) => s === r.state), children: depth < 6 && Array.isArray(r.children) ? list(r.children).slice(0, 40).map((c) => item(c, depth + 1)) : void 0 });
      if (!str(obj(raw.root).name)) return bad("A tree needs a `root` with a `name`.");
      return { scene: { ...base, kind: "tree", root: item(obj(raw.root), 0) }, issues };
    }
    case "compare": {
      const side = (r, or) => ({ title: str(r.title, 50) ?? or, items: Array.isArray(r.items) ? r.items.flatMap((i) => str(i, 200) ?? []).slice(0, 10) : [] });
      return { scene: { ...base, kind: "compare", before: side(obj(raw.before), "Before"), after: side(obj(raw.after), "After") }, issues };
    }
    case "timeline": {
      const bars = list(raw.bars).slice(0, 24).flatMap((x, i) => str(x.title) && num(x.start) !== void 0 && num(x.end) !== void 0 ? [clean({ id: slug(x.id) ?? `b${i + 1}`, title: str(x.title, 60), start: num(x.start), end: Math.max(num(x.start), num(x.end)), track: slug(x.track), text: str(x.text, 300) })] : []);
      return bars.length ? { scene: { ...base, kind: "timeline", unit: str(raw.unit, 20), ...raw.clock === true ? { clock: true } : {}, bars }, issues } : bad("A timeline needs `bars` with `title`, `start` and `end`.");
    }
    case "mockup": {
      const kinds = ["bar", "title", "text", "button", "image", "input", "list", "map", "tabs", "row"];
      const blocks = list(raw.blocks).slice(0, 24).map((x, i) => clean({ id: slug(x.id) ?? `k${i + 1}`, kind: one(x.kind, kinds, "text"), label: str(x.label, 120), note: str(x.note, 300), items: Array.isArray(x.items) ? x.items.flatMap((y) => str(y, 80) ?? []).slice(0, 8) : void 0 }));
      return blocks.length ? { scene: { ...base, kind: "mockup", frame: one(raw.frame, ["phone", "browser"], "browser"), blocks }, issues } : bad("A mock-up needs `blocks`.");
    }
    case "chart": {
      const labels = Array.isArray(raw.labels) ? raw.labels.map(String).slice(0, 40) : [];
      const series = list(raw.series).slice(0, 5).flatMap((s) => Array.isArray(s.values) ? [clean({ name: str(s.name, 40) ?? "Series", values: s.values.map((v) => num(v) ?? 0).slice(0, labels.length), color: isHex(s.color) ? s.color : void 0 })] : []);
      return labels.length && series.length ? { scene: { ...base, kind: "chart", chart: one(raw.chart, ["bar", "line"], "bar"), unit: str(raw.unit, 20), labels, series }, issues } : bad("A chart needs `labels` and `series` with `values`.");
    }
    case "handmade": {
      const html = typeof raw.html === "string" ? raw.html : "";
      if (!html.trim()) return bad("A handmade scene needs `html`.");
      if (html.length > 4e5) return bad("Keep a handmade scene under 400 KB.");
      return { scene: { ...base, kind: "handmade", html }, issues };
    }
  }
}
var MAX_DEPTH = 3;
function depthFrom(scenes, id, seen2 = []) {
  const s = scenes[id];
  if (!s || seen2.includes(id)) return seen2.includes(id) ? 99 : 0;
  if (s.kind !== "map" && s.kind !== "flow") return 1;
  return 1 + Math.max(0, ...s.parts.map((p) => p.scene ? depthFrom(scenes, p.scene, [...seen2, id]) : 0));
}
function applyScene(b, raw, now) {
  const read2 = readScene(obj(raw.scene));
  if (!read2.scene) return { board: b, ...read2 };
  const scenes = { ...b.scenes, [read2.scene.id]: read2.scene };
  if (Object.keys(scenes).some((id) => depthFrom(scenes, id) > MAX_DEPTH)) return { board: b, scene: null, issues: [{ level: "fix", where: read2.scene.id, text: `Scenes may sit at most ${MAX_DEPTH} deep, and never inside themselves.` }] };
  const on = slug(raw.node);
  const nodes = on ? b.nodes.map((n2) => n2.id === on ? clean({ ...n2, scene: read2.scene.id, sceneWanted: void 0 }) : n2) : b.nodes;
  const issues = [...read2.issues, ...checkScene(read2.scene)];
  if (on && !b.nodes.some((n2) => n2.id === on)) issues.push({ level: "fix", where: on, text: "There is no such node, so nothing opens this scene yet." });
  return { board: { ...b, scenes, nodes, updatedAt: now }, scene: read2.scene, issues };
}
function applyEvent(b, e, now) {
  const agents = (fn, id) => b.agents.map((a) => a.id === id ? fn(a) : a);
  switch (e.kind) {
    case "busy":
      return b.busy === e.on ? b : { ...b, busy: e.on, live: true };
    case "main.now":
      return { ...b, agents: b.agents.some((a) => a.id === "main") ? agents((a) => ({ ...a, now: e.now, tools: a.tools + 1, state: "running" }), "main") : [{ id: "main", name: "Claude", state: "running", now: e.now, tools: 1, startedAt: now }, ...b.agents] };
    case "agent.start": {
      const node = b.nodes.find((n2) => n2.id === e.node);
      return {
        ...b,
        updatedAt: now,
        agents: [...b.agents.filter((a) => a.id !== e.id), clean({ id: e.id, name: e.name, kind: e.type, node: node?.id, state: "running", tools: 0, startedAt: now })].slice(-60),
        nodes: node && node.state === "planned" ? b.nodes.map((n2) => n2.id === node.id ? stamp({ ...n2, state: "working", by: n2.by ?? e.name }, n2.state, now) : n2) : b.nodes,
        log: [...b.log, clean({ at: now, text: `${e.name} started`, node: node?.id, by: e.name })].slice(-400)
      };
    }
    case "agent.now":
      return { ...b, agents: agents((a) => ({ ...a, now: e.now, tools: a.tools + 1 }), e.id) };
    case "agent.end": {
      const a = b.agents.find((x) => x.id === e.id);
      return { ...b, updatedAt: now, agents: agents((x) => clean({ ...x, state: e.ok ? "finished" : "failed", now: void 0, endedAt: now }), e.id), log: a ? [...b.log, clean({ at: now, text: `${a.name} ${e.ok ? "finished" : "stopped early"}`, node: a.node, by: a.name })].slice(-400) : b.log };
    }
    case "ended":
      return { ...b, live: false, busy: false, agents: b.agents.map((a) => a.state === "running" ? clean({ ...a, state: "finished", now: void 0, endedAt: now }) : a) };
  }
}
var URGENT = ["answer", "pause", "resume"];
var isUrgent = (f) => URGENT.includes(f.kind);
function wordsFor(b, items) {
  const name = (id) => {
    if (!id) return "";
    const n2 = b.nodes.find((x) => x.id === id), a = b.asks.find((x) => x.id === id), note = b.notes.find((x) => x.id === id), l = b.loops?.find((x) => x.id === id && !n2);
    return l ? ` on the loop "${l.title ?? l.id}" (loop ${l.id})` : n2 ? ` on "${n2.title}" (node ${n2.id})` : a ? ` to your question "${a.text}"` : note ? ` on your note "${note.text}"` : ` on ${id}`;
  };
  const line = (f) => {
    switch (f.kind) {
      case "answer":
        return `Answer${name(f.on)}: ${f.text}`;
      case "comment":
        return `Comment${name(f.on)}: ${f.text}`;
      case "change":
        return `Please change${name(f.on)}: ${f.text}`;
      case "explain":
        return `Please explain${name(f.on)} with a scene.${f.text ? ` ${f.text}` : ""}`;
      case "skip":
        return `Please skip the step${name(f.on)}.${f.text ? ` ${f.text}` : ""}`;
      case "add":
        return `Please add a step${name(f.on)}: ${f.text}`;
      case "move":
        return `Please reorder${name(f.on)}: ${f.text}`;
      case "edit":
        return f.text;
      case "pause":
        return "Please pause: finish what you are in the middle of, then wait for me.";
      case "resume":
        return "Please continue.";
    }
  };
  return items.map((f) => `- [${f.id}] ${line(f)}`).join("\n");
}

// src/shared/doubts.ts
var QUIET = 10 * 6e4;
function doubtsOf(b, now) {
  if (b.isExample) return [];
  const running = b.agents.filter((a) => a.state === "running" && a.id !== "main");
  return b.nodes.flatMap((n2) => {
    const said = Math.max(n2.saidAt ?? 0, n2.startedAt ?? 0);
    if (n2.state === "waiting") {
      const asks = b.asks.filter((a) => a.node === n2.id);
      const heard = b.feedback.filter((f) => asks.some((a) => a.id === f.on) && f.kind === "answer" && f.state !== "queued").at(-1);
      return asks.length && asks.every((a) => a.answer !== void 0) && heard && said < heard.at ? [{ node: n2.id, why: "answered", since: heard.at }] : [];
    }
    if (n2.state !== "working" || running.some((a) => a.node === n2.id)) return [];
    if (!b.live) return [{ node: n2.id, why: "stopped", since: said }];
    const left = Math.max(0, ...b.agents.filter((a) => a.node === n2.id).map((a) => a.endedAt ?? 0));
    if (left > said) return [{ node: n2.id, why: "left", since: left }];
    if (n2.items?.length && n2.items.every((i) => i.done)) return [{ node: n2.id, why: "parts", since: said }];
    if (!b.busy && !running.length) return [{ node: n2.id, why: "idle", since: said }];
    return now - said > QUIET ? [{ node: n2.id, why: "quiet", since: said }] : [];
  });
}
function wordsForDoubts(b, doubts, now) {
  if (!doubts.length) return "";
  const line = (d) => {
    const n2 = b.nodes.find((x) => x.id === d.node), name = `"${n2.title}" (${n2.id})`;
    switch (d.why) {
      case "left":
        return `${name} says "working", but its agent has ended. Look at its work, then say how it stands.`;
      case "parts":
        return `${name} says "working", but all its items are done.`;
      case "answered":
        return `${name} says "waiting", but the user has answered.`;
      case "quiet":
        return `${name} says "working", with no word for ${Math.round((now - d.since) / 6e4)} minutes.`;
      default:
        return `${name} still says "working" from before.`;
    }
  };
  return `The Diorama board may be out of date:
${doubts.map((d) => `- ${line(d)}`).join("\n")}
Report how each stands now with \`mcp__diorama__update\`, in the same message as your next step. Say \`done\` only for what you checked.`;
}

// src/shared/edit.ts
function fits(page, id, at) {
  const plan = layoutPlan(page), was = plan.cells.get(id), ring = loopOf(page, id), mine = ring?.steps ?? [id], pictured = page.nodes.some((n2) => n2.picture);
  const shift = (c) => ({ col: c.col + at.col - was.col, row: c.row + at.row - was.row });
  const cells = new Map([...plan.cells].map(([k, c]) => [k, mine.includes(k) ? shift(c) : c])), rings = plan.rings.map((g) => g.loop.id === ring?.id ? { ...g, ...shift(g) } : g);
  if (ringClashes(cells, rings, rowOf(page), pictured).some(([g, k]) => k === id || g === ring?.id || k === ring?.id)) return false;
  return !crowded(page, cells).some(([x, y]) => mine.includes(x) !== mine.includes(y));
}
function own(b) {
  if (b.journeys?.length) return b;
  const pages = pagesOf(b), of = new Map(pages.flatMap((p) => p.board.nodes.map((n2) => [n2.id, p.id])));
  return { ...b, journeys: pages.map((p) => ({ id: p.id })), nodes: b.nodes.map((n2) => ({ ...n2, journey: of.get(n2.id) })) };
}
function applyEdit(was, e, now) {
  if (e.do === "board-title") {
    const title = e.title.trim().slice(0, 90);
    return title && title !== was.title ? { board: { ...was, title, held: true, updatedAt: now }, said: `The user named this board "${title}". Keep that name.`, on: "board", undo: (b2) => ({ ...b2, title: was.title, held: was.held }) } : null;
  }
  if (e.do === "journey-title") {
    const b2 = own(was), j = b2.journeys.find((x) => x.id === e.journey), title = e.title.trim().slice(0, 40);
    if (!j || !title || title === j.title) return null;
    const set = (x, t, held) => ({ ...x, journeys: own(x).journeys.map((y) => y.id === j.id ? { ...y, title: t, held } : y) });
    return { board: { ...set(b2, title, true), updatedAt: now }, said: `The user named the journey ${j.id} "${title}". Keep that name.`, on: j.id, undo: (x) => set(own(x), j.title, j.held) };
  }
  const node = was.nodes.find((n2) => n2.id === e.node);
  if (!node) return null;
  const one2 = (b2, f) => ({ ...b2, nodes: b2.nodes.map((n2) => n2.id === node.id ? f(n2) : n2) });
  if (e.do === "title") {
    const title = e.title.trim().slice(0, 90);
    if (!title || title === node.title) return null;
    return { board: { ...one2(was, (n2) => ({ ...n2, title, held: { ...n2.held, title: true } })), updatedAt: now }, said: `The user renamed the step ${node.id} from "${node.title}" to "${title}". Keep that name.`, on: `${node.id}:title`, undo: (b2) => one2(b2, (n2) => ({ ...n2, title: node.title, held: { ...n2.held, title: node.held?.title } })) };
  }
  const page = pagesOf(was).find((p) => p.board.nodes.some((n2) => n2.id === node.id));
  if (e.do === "place") {
    if (![e.at.col, e.at.row].every(Number.isFinite) || !fits(page.board, node.id, e.at)) return null;
    const { cells, rings } = layoutPlan(page.board), loop = loopOf(page.board, node.id), loose = looseOf(page.board), before2 = new Map(page.board.nodes.map((n2) => [n2.id, n2.at]));
    const nodes = was.nodes.map((n2) => n2.id === node.id && !loop ? { ...n2, at: e.at, held: { ...n2.held, at: true } } : cells.has(n2.id) && !n2.at && !loose.has(n2.id) && !loopOf(page.board, n2.id) ? { ...n2, at: cells.get(n2.id) } : n2);
    const c = cells.get(node.id), wasAt = new Map(rings.map((g) => [g.loop.id, { at: g.loop.at, held: g.loop.held }]));
    const loops3 = was.loops?.map((l) => {
      const g = rings.find((x) => x.loop.id === l.id);
      return !g ? l : l.id === loop?.id ? { ...l, at: { col: g.col + e.at.col - c.col, row: g.row + e.at.row - c.row }, held: true } : { ...l, at: { col: g.col, row: g.row } };
    });
    const undoLoops = (b2) => b2.loops ? { loops: b2.loops.map((l) => wasAt.has(l.id) ? { ...l, ...wasAt.get(l.id) } : l) } : {};
    if (loop) return { board: { ...was, nodes, loops: loops3, updatedAt: now }, said: `The user moved the loop "${loop.title ?? loop.id}" (${loop.id}) on the map. Leave it there.`, on: `${loop.id}:at`, undo: (b2) => ({ ...b2, ...undoLoops(b2), nodes: b2.nodes.map((n2) => before2.has(n2.id) && !before2.get(n2.id) ? { ...n2, at: void 0 } : n2) }) };
    return { board: { ...was, nodes, ...loops3 ? { loops: loops3 } : {}, updatedAt: now }, said: `The user moved "${node.title}" (${node.id}) on the map. Leave it there.`, on: `${node.id}:at`, undo: (b2) => ({ ...b2, ...undoLoops(b2), nodes: b2.nodes.map((n2) => n2.id === node.id ? { ...n2, at: before2.get(n2.id), held: { ...n2.held, at: node.held?.at } } : before2.has(n2.id) && !before2.get(n2.id) ? { ...n2, at: void 0 } : n2) }) };
  }
  const b = own(was), isNew = e.to === "";
  let to = e.to;
  if (isNew) for (let i = b.journeys.length + 1; !to || b.journeys.some((j) => j.id === to); i++) to = `journey-${i}`;
  if (!isNew && !b.journeys.some((j) => j.id === to)) return null;
  if (page.id === to || isNew && page.board.nodes.length < 2) return null;
  const there = [...layoutNodes(pagesOf(b).find((p) => p.id === to)?.board ?? { ...b, nodes: [], edges: [] }).values()];
  const end = there.length ? there.reduce((x, y) => y.col > x.col ? y : x) : void 0;
  const cut = b.edges.filter((x) => x.from === node.id || x.to === node.id), name = b.journeys.find((j) => j.id === to)?.title;
  const loops2 = b.loops?.map((l) => ({ ...l, steps: l.steps.filter((s) => s !== node.id) })).filter((l) => l.steps.length);
  const board = { ...one2(b, (n2) => ({ ...n2, journey: to, at: end ? { col: end.col + 1, row: end.row } : { col: 0, row: 0 }, held: { ...n2.held, at: void 0, journey: true } })), journeys: isNew ? [...b.journeys, { id: to }] : b.journeys, ...loops2 ? { loops: loops2 } : {}, edges: b.edges.filter((x) => !cut.includes(x)), updatedAt: now };
  return {
    board,
    on: `${node.id}:journey`,
    said: `The user moved "${node.title}" (${node.id}) to ${isNew ? `a new journey, ${to}. Give it a name` : `the journey ${name ? `"${name}" (${to})` : to}`}.${cut.length ? " Its old lines are gone: join it to the steps there if one leads to it." : ""}`,
    undo: (x) => ({ ...loopOf(b, node.id) ? { loops: b.loops } : {}, ...one2(b.loops && loopOf(b, node.id) ? { ...x, loops: b.loops } : x, (n2) => ({ ...n2, journey: page.id, at: node.at, held: node.held })), journeys: isNew && !x.nodes.some((n2) => n2.id !== node.id && n2.journey === to) ? x.journeys.filter((j) => j.id !== to) : x.journeys, edges: [...x.edges, ...cut.filter((c) => !x.edges.some((y) => y.id === c.id) && [c.from, c.to].every((i) => x.nodes.some((n2) => n2.id === i)))] })
  };
}

// src/shared/history.ts
var KEEP = 3e3;
function momentsBetween(a, b, now) {
  if (a === b) return [];
  const was = new Map(a?.nodes.map((n2) => [n2.id, n2])), out = [];
  for (const l of b.loops ?? []) {
    const old = a?.loops?.find((x) => x.id === l.id), last = old?.past.at(-1)?.n ?? 0;
    if (!old) continue;
    for (const r of l.past) if (r.n > last) {
      for (const [id, s] of Object.entries(r.steps ?? {})) if (was.get(id)?.state !== s.state) out.push({ at: now - 1, node: id, kind: "state", was: was.get(id)?.state ?? "planned", state: s.state });
      out.push({ at: now, node: l.steps[0], kind: "round", n: r.n });
    }
  }
  for (const n2 of b.nodes) {
    const o = was.get(n2.id);
    if (!o) out.push({ at: now, node: n2.id, kind: "added", state: n2.state });
    else if (o !== n2) {
      if (o.state !== n2.state) out.push({ at: now, node: n2.id, kind: "state", was: o.state, state: n2.state });
      if (n2.scene && n2.scene !== o.scene) out.push({ at: now, node: n2.id, kind: "scene" });
      if ((n2.results?.length ?? 0) > (o.results?.length ?? 0)) out.push({ at: now, node: n2.id, kind: "result" });
    }
  }
  return out;
}
function remembering(a, b, now) {
  const more = momentsBetween(a, b, now);
  return more.length ? { ...b, history: [...b.history ?? [], ...more].slice(-KEEP) } : b;
}
function stateAt(n2, own2, t) {
  const added = own2.find((m) => m.kind === "added");
  if (added && t < added.at) return void 0;
  const told = own2.filter((m) => m.state), last = told.findLast((m) => m.at <= t);
  if (last) return last.state;
  const later2 = told[0]?.was ?? n2.state;
  if (n2.startedAt !== void 0 && t < n2.startedAt) return "planned";
  if (n2.endedAt !== void 0 && t < n2.endedAt) return n2.startedAt === void 0 ? "planned" : "working";
  return later2;
}
var ownOf = (b) => {
  const m = /* @__PURE__ */ new Map();
  for (const x of b.history ?? []) m.set(x.node, [...m.get(x.node) ?? [], x]);
  return m;
};
var RANK = ["waiting", "failed", "blocked", "done", "working", "skipped", "planned"];
function newsSince(b, since) {
  const own2 = ownOf(b);
  const out = b.nodes.flatMap((node) => {
    const all = own2.get(node.id) ?? [], fresh = all.filter((m) => m.at > since);
    if (!fresh.length) return [];
    const before2 = stateAt(node, all, since);
    if (before2 === void 0) return [{ node, kind: "added" }];
    const round = fresh.some((m) => m.kind === "round");
    if (node.state === "planned" && loopOf(b, node.id)) return round ? [{ node, kind: "round" }] : [];
    if (before2 !== node.state) return [{ node, kind: "state" }];
    const other = fresh.findLast((m) => m.kind === "scene" || m.kind === "result");
    return other ? [{ node, kind: other.kind }] : round ? [{ node, kind: "round" }] : [];
  });
  return out.sort((x, y) => RANK.indexOf(x.node.state) - RANK.indexOf(y.node.state));
}

// src/main/identity.ts
var import_electron = require("electron");
var import_node_fs2 = require("node:fs");
var import_node_path2 = __toESM(require("node:path"), 1);

// src/main/store.ts
var import_node_fs = require("node:fs");
var import_node_os = require("node:os");
var import_node_path = __toESM(require("node:path"), 1);
var HOME = process.env.DIORAMA_HOME || import_node_path.default.join((0, import_node_os.homedir)(), ".diorama");
var BOARDS = import_node_path.default.join(HOME, "boards");
(0, import_node_fs.mkdirSync)(BOARDS, { recursive: true });
function writeJson(file, data2) {
  const tmp = `${file}.tmp`;
  (0, import_node_fs.writeFileSync)(tmp, JSON.stringify(data2), { encoding: "utf8", mode: 384 });
  (0, import_node_fs.renameSync)(tmp, file);
}
function readJson(file) {
  try {
    return JSON.parse((0, import_node_fs.readFileSync)(file, "utf8"));
  } catch {
    return null;
  }
}
var boards = /* @__PURE__ */ new Map();
var dirty = /* @__PURE__ */ new Set();
var timer;
var safe = (id) => /^[a-z0-9_-]{1,80}$/.test(id);
function loadBoards(examplesDir) {
  for (const [dir, isExample] of [[examplesDir, true], [BOARDS, false]]) {
    let files = [];
    try {
      files = (0, import_node_fs.readdirSync)(dir).filter((f) => f.endsWith(".json"));
    } catch {
    }
    for (const f of files) {
      const b = readJson(import_node_path.default.join(dir, f));
      if (b && safe(b.id) && Array.isArray(b.nodes)) boards.set(b.id, { ...b, live: false, busy: false, ...isExample ? { isExample } : {} });
    }
  }
}
var SEEN = import_node_path.default.join(HOME, "seen.json");
var seen = new Map(Object.entries(readJson(SEEN) ?? {}));
var seenAt = (id) => seen.get(id);
function look2(id, now) {
  seen.set(id, now);
  seenDirty = true;
  timer ??= setTimeout(flushBoards, 400);
}
var seenDirty = false;
var getBoard = (id) => id ? boards.get(id) : void 0;
function putBoard(b) {
  boards.set(b.id, b);
  if (b.isExample || !safe(b.id)) return;
  dirty.add(b.id);
  timer ??= setTimeout(flushBoards, 400);
}
function flushBoards() {
  clearTimeout(timer);
  timer = void 0;
  for (const id of dirty) {
    const b = boards.get(id);
    if (b) writeJson(import_node_path.default.join(BOARDS, `${id}.json`), b);
  }
  dirty.clear();
  if (seenDirty) {
    seenDirty = false;
    writeJson(SEEN, Object.fromEntries([...seen].filter(([id]) => boards.has(id))));
  }
}
async function dropBoard(id, bin) {
  if (!safe(id) || boards.get(id)?.isExample) return;
  flushBoards();
  const file = import_node_path.default.join(BOARDS, `${id}.json`);
  if ((0, import_node_fs.existsSync)(file)) await bin(file);
  const pictures = import_node_path.default.join(HOME, "results", id);
  if ((0, import_node_fs.existsSync)(pictures)) await bin(pictures);
  boards.delete(id);
  dirty.delete(id);
}
function shelf() {
  return [...boards.values()].sort((a, b) => Number(b.live) - Number(a.live) || Number(a.isExample ?? false) - Number(b.isExample ?? false) || b.updatedAt - a.updatedAt).map((b) => {
    const sky = b.look.backdrop.find((l) => l.kind === "sky");
    return { id: b.id, title: b.title, live: b.live, progress: progressOf(b), updatedAt: b.updatedAt, ...b.isExample ? { isExample: true } : {}, ...b.archived ? { archived: true } : {}, ...!b.isExample && (b.nodes.some((n2) => n2.state === "waiting" && !b.asks.some((a) => a.node === n2.id && a.answer !== void 0)) || b.asks.some((a) => a.answer === void 0)) ? { needsYou: true } : {}, colors: [...(sky?.kind === "sky" ? sky.colors : [b.look.palette.surface]).slice(0, 3), ...b.tracks.slice(0, 4).map((t) => t.color)] };
  });
}

// src/main/identity.ts
var isTest = process.env.DIORAMA_HIDDEN === "1" || !!process.env.DIORAMA_HOME;
var isInstalled = import_node_path2.default.resolve(process.execPath).toLowerCase().startsWith(import_node_path2.default.join(HOME, "runtime").toLowerCase() + import_node_path2.default.sep);
var NAME = isInstalled ? "Diorama" : "Diorama (source)";
var APP_ID = isInstalled ? "dev.diorama.window" : "dev.diorama.source";
var TOAST = isInstalled ? "{6F1B9C52-3D0E-4C7A-9B58-0A7E4D21C8F3}" : "{6F1B9C52-3D0E-4C7A-9B58-0A7E4D21C8F4}";
var PICTURE = import_node_path2.default.join(__dirname, "diorama.png");
var ICO = import_node_path2.default.join(HOME, "diorama.ico");
var START = import_node_path2.default.join(HOME, "start.cjs");
var ICON = process.platform === "win32" ? import_node_path2.default.join(__dirname, "diorama.ico") : PICTURE;
function introduce() {
  import_electron.app.setName(NAME);
  if (process.platform !== "win32") return;
  import_electron.app.setAppUserModelId(APP_ID);
  import_electron.app.setToastActivatorCLSID(TOAST);
}
function wakeNotifications(programs) {
  const theirs = import_node_path2.default.join(programs, `${import_node_path2.default.parse(process.execPath).name.replace(/^./, (c) => c.toUpperCase())}.lnk`);
  const isOurs = () => {
    try {
      return /^dev\.diorama/.test(import_electron.shell.readShortcutLink(theirs).appUserModelId ?? "");
    } catch {
      return false;
    }
  };
  const before2 = (0, import_node_fs2.existsSync)(theirs) && !isOurs() ? (0, import_node_fs2.readFileSync)(theirs) : void 0;
  if (!before2) (0, import_node_fs2.rmSync)(theirs, { force: true });
  import_electron.Notification.isSupported();
  let tries = 0;
  const timer2 = setInterval(() => {
    if (!isOurs()) {
      if (++tries > 100) clearInterval(timer2);
      return;
    }
    clearInterval(timer2);
    try {
      if (before2) (0, import_node_fs2.writeFileSync)(theirs, before2);
      else (0, import_node_fs2.rmSync)(theirs, { force: true });
    } catch {
    }
  }, 100);
  timer2.unref();
}
function register() {
  if (process.platform === "darwin") return import_electron.app.dock?.setIcon(PICTURE);
  if (process.platform !== "win32" || isTest) return;
  try {
    (0, import_node_fs2.mkdirSync)(HOME, { recursive: true });
    (0, import_node_fs2.copyFileSync)(import_node_path2.default.join(__dirname, "diorama.ico"), ICO);
    (0, import_node_fs2.writeFileSync)(START, `// Written by Diorama at each start: opens the version used last.
require(${JSON.stringify(import_node_path2.default.join(__dirname, "main.cjs"))})
`);
    const link = import_node_path2.default.join(import_electron.app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs", `${NAME}.lnk`);
    wakeNotifications(import_node_path2.default.dirname(link));
    import_electron.shell.writeShortcutLink(link, (0, import_node_fs2.existsSync)(link) ? "replace" : "create", {
      target: process.execPath,
      args: `"${START}"`,
      cwd: HOME,
      description: "The picture of what Claude is doing",
      icon: ICO,
      iconIndex: 0,
      appUserModelId: APP_ID,
      toastActivatorClsid: TOAST
    });
  } catch {
  }
}
function describe(w) {
  if (process.platform !== "win32") return;
  w.setAppDetails({ appId: APP_ID, ...isTest ? {} : { appIconPath: ICO, appIconIndex: 0, relaunchCommand: `"${process.execPath}" "${START}"`, relaunchDisplayName: NAME } });
}

// src/main/looks.ts
var import_node_path3 = __toESM(require("node:path"), 1);
var FILE = import_node_path3.default.join(HOME, "looks.json");
var kept = (readJson(FILE) ?? []).filter((k) => typeof k?.name === "string" && k.look?.palette && Array.isArray(k.look.backdrop));
var same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
var coloursOf = (look3) => {
  const sky = look3.backdrop.find((l) => l.kind === "sky");
  return [...(sky?.kind === "sky" ? sky.colors : [look3.palette.surface]).slice(0, 3), look3.palette.surface, look3.palette.accent, look3.palette.ink];
};
var savedLooks = () => kept.map((k) => ({ name: k.name, colors: coloursOf(k.look) }));
var findLook = (name) => kept.find((k) => same(k.name, name))?.look;
function keepLook(name, look3) {
  const { ground: _own, ...rest } = look3, called = name.trim().slice(0, 40);
  if (!called) return;
  kept = [{ name: called, look: { ...rest, name: called } }, ...kept.filter((k) => !same(k.name, called))].slice(0, 40);
  writeJson(FILE, kept);
}
function dropLook(name) {
  kept = kept.filter((k) => !same(k.name, name));
  writeJson(FILE, kept);
}

// src/main/results.ts
var import_electron2 = require("electron");
var import_node_crypto = require("node:crypto");
var import_node_fs3 = require("node:fs");
var import_node_path4 = __toESM(require("node:path"), 1);
var DIR = import_node_path4.default.join(HOME, "results");
var MAX_BYTES = 30 * 1024 * 1024;
var MAX_SIDE = 2e3;
var isLocal = (p) => import_node_path4.default.isAbsolute(p) && !/^[\\/]{2}/.test(p);
var resultsDir = (board) => import_node_path4.default.join(DIR, board);
function resultFile(pathname) {
  const m = /^\/results\/([a-z0-9_-]{1,80})\/([a-f0-9]{16}\.(?:png|jpg))$/.exec(pathname);
  return m ? import_node_path4.default.join(DIR, m[1], m[2]) : null;
}
function copyIn(board, file) {
  if (!isLocal(file)) return { problem: `"${file.slice(0, 120)}" is not a full path on this computer.` };
  let bytes;
  try {
    const s = (0, import_node_fs3.statSync)(file);
    if (!s.isFile() || s.size > MAX_BYTES) return { problem: `"${import_node_path4.default.basename(file)}" is not a picture under 30 MB.` };
    bytes = (0, import_node_fs3.readFileSync)(file);
  } catch {
    return { problem: `There is no file "${file.slice(0, 200)}".` };
  }
  const isPng = bytes.subarray(0, 4).toString("hex") === "89504e47", isJpg = bytes.subarray(0, 3).toString("hex") === "ffd8ff";
  let image = isPng || isJpg ? import_electron2.nativeImage.createFromBuffer(bytes) : import_electron2.nativeImage.createEmpty();
  if (image.isEmpty()) return { problem: `"${import_node_path4.default.basename(file)}" is not a PNG or JPEG picture.` };
  const { width, height } = image.getSize(), k = MAX_SIDE / Math.max(width, height);
  if (k < 1) image = image.resize(width > height ? { width: MAX_SIDE, quality: "best" } : { height: MAX_SIDE, quality: "best" });
  const name = `${(0, import_node_crypto.createHash)("sha256").update(bytes).digest("hex").slice(0, 16)}.${isPng ? "png" : "jpg"}`, to = import_node_path4.default.join(resultsDir(board), name);
  if (!(0, import_node_fs3.existsSync)(to)) {
    (0, import_node_fs3.mkdirSync)(resultsDir(board), { recursive: true });
    (0, import_node_fs3.writeFileSync)(to, k < 1 ? isPng ? image.toPNG() : image.toJPEG(88) : bytes, { mode: 384 });
  }
  return { src: `/results/${board}/${name}` };
}
function takeResults(board, where, raw, issues) {
  const bad = (text) => {
    issues.push({ level: "fix", where: `results of ${where}`, text });
    return [];
  };
  return raw.slice(0, 12).flatMap((x) => {
    const r = typeof x === "object" && x ? x : {}, s = (k) => typeof r[k] === "string" && r[k].trim() ? r[k].trim() : void 0;
    const title = s("title")?.slice(0, 90), id = (s("id") ?? title ?? "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 60);
    if (!id) return bad("A result needs a `title`.");
    if (r.remove === true) return [{ id, remove: true }];
    if (!title) return bad("A result needs a `title`.");
    const picture = s("picture"), before2 = s("before"), after = s("after"), file = s("file");
    if (picture) {
      const p = copyIn(board, picture);
      return "problem" in p ? bad(p.problem) : [{ id, title, kind: "picture", src: p.src }];
    }
    if (before2 && after) {
      const a = copyIn(board, before2), b = copyIn(board, after);
      return "problem" in a ? bad(a.problem) : "problem" in b ? bad(b.problem) : [{ id, title, kind: "compare", before: a.src, after: b.src }];
    }
    if (file) return !isLocal(file) || !(0, import_node_fs3.existsSync)(file) ? bad(`There is no file "${file.slice(0, 200)}". Give its full path.`) : [{ id, title, kind: "file", path: import_node_path4.default.normalize(file) }];
    return bad("Give a `picture`, a `before` and an `after`, or a `file`, each as a full path.");
  });
}
function sweepResults(b) {
  const used = new Set(b.nodes.flatMap((n2) => (n2.results ?? []).flatMap((r) => r.kind === "picture" ? [r.src] : r.kind === "compare" ? [r.before, r.after] : [])).map((s) => import_node_path4.default.posix.basename(s)));
  let names = [];
  try {
    names = (0, import_node_fs3.readdirSync)(resultsDir(b.id));
  } catch {
    return;
  }
  for (const n2 of names) if (/^[a-f0-9]{16}\.(png|jpg)$/.test(n2) && !used.has(n2)) (0, import_node_fs3.rmSync)(import_node_path4.default.join(resultsDir(b.id), n2), { force: true });
}

// src/main/server.ts
var import_node_crypto2 = require("node:crypto");
var import_node_fs4 = require("node:fs");
var import_node_http = require("node:http");
var import_node_path5 = __toESM(require("node:path"), 1);
var PROTOCOL = 1;
var LINK = import_node_path5.default.join(HOME, "link.json");
var MAX = 2 * 1024 * 1024;
var listeners = /* @__PURE__ */ new Map();
function tell(session2, message) {
  const res = session2 ? listeners.get(session2) : void 0;
  return res && !res.destroyed ? (res.write(`${JSON.stringify(message)}
`), true) : false;
}
async function read(req) {
  const parts = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX) throw new Error("too large");
    parts.push(c);
  }
  const v = JSON.parse(Buffer.concat(parts).toString("utf8"));
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error("not an object");
  return v;
}
async function startServer(h) {
  const token = (0, import_node_crypto2.randomBytes)(32).toString("base64url");
  const want = Buffer.from(`Bearer ${token}`);
  const send = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const server = (0, import_node_http.createServer)((req, res) => {
    void (async () => {
      const got = Buffer.from(req.headers.authorization ?? "");
      const local = /^127\.0\.0\.1(:\d+)?$/.test(req.headers.host ?? "");
      if (!local || req.headers.origin || got.length !== want.length || !(0, import_node_crypto2.timingSafeEqual)(got, want)) return send(res, 403, { text: "no" });
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (req.method === "GET" && url.pathname === "/v1/hello") return send(res, 200, { version: PROTOCOL, ...h.knows(url.searchParams.get("session") ?? "") });
      if (req.method === "GET" && url.pathname === "/v1/listen") {
        const s = url.searchParams.get("session") ?? "";
        listeners.get(s)?.end();
        res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
        res.write("\n");
        listeners.set(s, res);
        res.on("close", () => {
          if (listeners.get(s) === res) listeners.delete(s);
        });
        return h.listening(s);
      }
      if (req.method !== "POST") return send(res, 404, { text: "no such thing" });
      const body = await read(req);
      if (url.pathname === "/v1/open") return send(res, 200, await h.open(body));
      if (url.pathname === "/v1/call") return send(res, 200, await h.call(body));
      if (url.pathname === "/v1/events") {
        const remind = h.events(body);
        return send(res, 200, remind ? { remind } : {});
      }
      send(res, 404, { text: "no such thing" });
    })().catch((err) => {
      if (!res.headersSent) send(res, 400, { text: `Diorama could not do that: ${String(err).slice(0, 200)}`, isError: true });
    });
  });
  server.requestTimeout = 0;
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  writeJson(LINK, { version: PROTOCOL, port: server.address().port, token });
  return () => {
    if (readJson(LINK)?.token === token) (0, import_node_fs4.rmSync)(LINK, { force: true });
    server.close();
    server.closeAllConnections();
  };
}

// src/main/share.ts
var import_electron4 = require("electron");
var import_node_fs5 = require("node:fs");
var import_node_path7 = __toESM(require("node:path"), 1);

// src/shared/share.ts
function forSharing(b) {
  const { session: _session, archived: _archived, held: _held, ...rest } = b;
  return {
    ...rest,
    isExample: true,
    live: false,
    busy: false,
    agents: [],
    feedback: [],
    log: [],
    views: b.views.filter((v) => v !== "agents"),
    asks: b.asks.filter((a) => a.kind === "question" && a.answer !== void 0),
    nodes: b.nodes.map(({ now: _now, sceneWanted: _wanted, saidAt: _said, held: _own, ...n2 }) => ({ ...n2, ...n2.results ? { results: n2.results.filter((r) => r.kind !== "file") } : {} }))
  };
}
function covers(range, text) {
  if (!range) return true;
  const spans = range.split(",").map((r) => /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(r.trim())).filter((m) => !!m).map((m) => [parseInt(m[1].replace(/\?/g, "0"), 16), parseInt(m[2] ?? m[1].replace(/\?/g, "f"), 16)]);
  for (const c of new Set(text)) {
    const p = c.codePointAt(0);
    if (spans.some(([a, z]) => p >= a && p <= z)) return true;
  }
  return false;
}

// src/main/window.ts
var import_electron3 = require("electron");
var import_node_path6 = __toESM(require("node:path"), 1);
var ORIGIN = "diorama://app";
var BOUNDS = import_node_path6.default.join(HOME, "window.json");
var BAR = 44;
var emptyStage = () => ({ css: "", panels: [], hidden: [], hold: false, mini: false });
var win = null;
var before;
var lastActive = 0;
var theWindow = () => win && !win.isDestroyed() ? win : null;
var noteActive = () => {
  lastActive = Date.now();
};
var isInUse = () => !!theWindow()?.isFocused() && Date.now() - lastActive < 5e3;
function sealSession() {
  const s = import_electron3.session.defaultSession;
  s.webRequest.onBeforeRequest((d, done) => done({ cancel: !/^(diorama|data|blob|devtools):/.test(d.url) && !(d.url.startsWith("file:") && d.webContentsId === void 0) }));
  s.setPermissionRequestHandler((_w, _p, done) => done(false));
  s.setPermissionCheckHandler(() => false);
  s.on("will-download", (e) => e.preventDefault());
}
function guard(w) {
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.webContents.on("will-navigate", (e) => e.preventDefault());
  w.webContents.on("will-frame-navigate", (e) => {
    if (!e.url.startsWith("diorama://scene/")) e.preventDefault();
  });
  w.webContents.on("will-attach-webview", (e) => e.preventDefault());
}
var prefs = (extra = {}) => ({
  preload: import_node_path6.default.join(__dirname, "preload.cjs"),
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  webSecurity: true,
  spellcheck: false,
  ...extra
});
function openWindow(onKey, onReady) {
  const now = theWindow();
  if (now) return now;
  const area = import_electron3.screen.getPrimaryDisplay().workArea;
  const saved = readJson(BOUNDS);
  const seen2 = saved && import_electron3.screen.getAllDisplays().some((d) => saved.x < d.workArea.x + d.workArea.width - 80 && saved.x + saved.width > d.workArea.x + 80 && saved.y >= d.workArea.y - 10 && saved.y < d.workArea.y + d.workArea.height - 80);
  const width = Math.min(1440, Math.round(area.width * 0.86)), height = Math.min(920, Math.round(area.height * 0.88));
  win = new import_electron3.BrowserWindow({
    ...seen2 ? saved : { width, height },
    minWidth: 360,
    minHeight: 240,
    show: false,
    title: "Diorama",
    icon: ICON,
    backgroundColor: "#26315F",
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#00000000", symbolColor: "#FFFFFF", height: BAR },
    webPreferences: prefs({ autoplayPolicy: "no-user-gesture-required", ...process.env.DIORAMA_HIDDEN === "1" ? { backgroundThrottling: false } : {} })
  });
  win.setMenu(null);
  describe(win);
  guard(win);
  win.webContents.on("before-input-event", (e, input) => {
    noteActive();
    if (input.type !== "keyDown") return;
    const mod = input.control || input.meta;
    if (mod && input.shift && input.code === "KeyR") {
      e.preventDefault();
      onKey("reset");
    } else if (mod && input.shift && input.code === "KeyM") {
      e.preventDefault();
      onKey("mini");
    } else if (input.key === "F11") {
      e.preventDefault();
      onKey("fullscreen");
    } else if (mod && input.shift && input.code === "KeyI" && !import_electron3.app.isPackaged) win?.webContents.toggleDevTools();
  });
  let saving2;
  const save2 = () => {
    clearTimeout(saving2);
    saving2 = setTimeout(() => {
      if (theWindow() && !before && !win.isFullScreen() && !win.isMaximized() && !win.isMinimized()) writeJson(BOUNDS, win.getBounds());
    }, 500);
  };
  win.on("resize", save2);
  win.on("move", save2);
  win.on("closed", () => {
    win = null;
  });
  win.once("ready-to-show", onReady);
  void win.loadURL(`${ORIGIN}/index.html`);
  return win;
}
function paint(board) {
  const w = theWindow();
  if (!w || !board) return;
  const sky = board.look.backdrop.find((l) => l.kind === "sky");
  const top = sky?.kind === "sky" ? sky.colors[0] : board.look.palette.surface;
  w.setBackgroundColor(top);
  if (process.platform !== "darwin") w.setTitleBarOverlay({ color: mix(top, top, 0), symbolColor: board.look.palette.onSky, height: BAR });
  w.setTitle(`${board.title} - Diorama`);
}
function setMini(on) {
  const w = theWindow();
  if (!w) return;
  if (on && !before) {
    if (w.isFullScreen()) w.setFullScreen(false);
    before = w.getBounds();
    const a = import_electron3.screen.getDisplayMatching(before).workArea;
    w.setAlwaysOnTop(true, "floating");
    w.setBounds({ width: 380, height: 260, x: a.x + a.width - 396, y: a.y + a.height - 276 });
  } else if (!on && before) {
    w.setAlwaysOnTop(false);
    w.setBounds(before);
    before = void 0;
  }
}
var windowState = () => {
  const w = theWindow();
  return w ? { bounds: w.getBounds(), opacity: w.getOpacity(), onTop: w.isAlwaysOnTop(), full: w.isFullScreen() } : null;
};
function restoreWindow(s) {
  const w = theWindow();
  if (!w) return;
  w.setFullScreen(s.full);
  w.setOpacity(s.opacity);
  w.setAlwaysOnTop(s.onTop);
  if (!s.full) w.setBounds(s.bounds);
}
var n = (v) => typeof v === "number" && Number.isFinite(v) ? Math.round(v) : void 0;
function shapeWindow(c) {
  const w = theWindow();
  if (!w) return [];
  const did = [];
  const displays = import_electron3.screen.getAllDisplays();
  const target = displays[(n(c.screen) ?? 0) - 1] ?? import_electron3.screen.getDisplayMatching(w.getBounds());
  const a = target.workArea;
  if (c.fullscreen !== void 0) {
    w.setFullScreen(c.fullscreen === true);
    did.push(c.fullscreen === true ? "full screen" : "left full screen");
  }
  const size = c.size ?? {};
  if (c.size !== void 0 || c.place !== void 0 || c.screen !== void 0) {
    if (w.isMaximized()) w.unmaximize();
    const b = w.getBounds();
    let width = Math.min(a.width, Math.max(360, n(size.width) ?? b.width)), height = Math.min(a.height, Math.max(240, n(size.height) ?? b.height));
    let x = b.x, y = b.y;
    const p = c.place;
    if (p === "left" || p === "right") {
      width = n(size.width) ?? Math.round(a.width / 2);
      height = a.height;
      x = p === "left" ? a.x : a.x + a.width - width;
      y = a.y;
    } else if (typeof p === "object" && p !== null) {
      x = a.x + (n(p.x) ?? 0);
      y = a.y + (n(p.y) ?? 0);
    } else if (p === "center" || c.screen !== void 0) {
      x = a.x + Math.round((a.width - width) / 2);
      y = a.y + Math.round((a.height - height) / 2);
    }
    x = Math.min(Math.max(x, a.x), a.x + a.width - width);
    y = Math.min(Math.max(y, a.y), a.y + a.height - height);
    w.setBounds({ x, y, width, height }, true);
    did.push(`window at ${x - a.x},${y - a.y}, ${width}x${height}`);
  }
  if (typeof c.onTop === "boolean") {
    w.setAlwaysOnTop(c.onTop, "floating");
    did.push(c.onTop ? "always on top" : "not on top");
  }
  if (typeof c.opacity === "number") {
    const o = Math.min(1, Math.max(0.4, c.opacity));
    w.setOpacity(o);
    did.push(`opacity ${o}`);
  }
  return did;
}
function notify(title, body) {
  const w = theWindow();
  if (!w || w.isFocused() || isTest || !import_electron3.Notification.isSupported()) return;
  const note = new import_electron3.Notification({ title, body, silent: true, ...process.platform === "darwin" ? {} : { icon: PICTURE } });
  note.on("click", () => {
    w.show();
    w.focus();
  });
  note.show();
}

// src/main/share.ts
var RENDERER = import_node_path7.default.join(__dirname, "renderer");
var data = (file, type) => `data:${type};base64,${(0, import_node_fs5.readFileSync)(file).toString("base64")}`;
var CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
function pageOf(b, snap, scene) {
  const board = forSharing(b);
  board.scenes = Object.fromEntries(Object.entries(board.scenes).map(([id, s]) => [id, s.kind === "handmade" ? { ...s, html: scene(s.html, b) } : s]));
  const picture = (src) => {
    const f = resultFile(src);
    try {
      return f ? data(f, f.endsWith(".png") ? "image/png" : "image/jpeg") : "";
    } catch {
      return "";
    }
  };
  board.nodes = board.nodes.map((n2) => n2.results ? { ...n2, results: n2.results.map((r) => r.kind === "picture" ? { ...r, src: picture(r.src) } : r.kind === "compare" ? { ...r, before: picture(r.before), after: picture(r.after) } : r) } : n2);
  const assets = import_node_path7.default.join(RENDERER, "assets"), names = (0, import_node_fs5.readdirSync)(assets), read2 = (end) => names.filter((f) => f.endsWith(end)).map((f) => (0, import_node_fs5.readFileSync)(import_node_path7.default.join(assets, f), "utf8")).join("\n");
  const fonts = [board.look.type.display, board.look.type.body].map((k) => FONTS[k].replace(/'/g, "")), text = JSON.stringify(board);
  const css = read2(".css").replace(/@font-face\s*\{[^}]*\}/g, (face) => {
    const family = /font-family:\s*["']?([^;"']+)/.exec(face)?.[1]?.trim(), file = /url\(["']?\.?\/?([^"')]+\.woff2)["']?\)/.exec(face)?.[1];
    if (!family || !file || !fonts.includes(family) || !covers(/unicode-range:\s*([^;}]+)/.exec(face)?.[1], text)) return "";
    return face.replace(/src:[^;}]+/, `src:url(${data(import_node_path7.default.join(assets, import_node_path7.default.basename(file)), "font/woff2")}) format("woff2")`);
  });
  const shared = { board, stage: { css: "", panels: [], hidden: [], hold: false, mini: false }, shelf: [], strings: snap.strings, looks: [], settings: { voice: false, sounds: false }, shared: true };
  const safe2 = (s) => s.replace(/<\/(script|style)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
  const title = board.title.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<!doctype html>
<html lang="${snap.strings}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${CSP}"><title>${title}</title><style>${safe2(css)}</style></head>
<body><div id="root"></div><script type="application/json" id="board">${JSON.stringify(shared).replace(/</g, "\\u003c")}</script>
<script>window.diorama=(()=>{let s=JSON.parse(document.getElementById('board').textContent);const f=[],no=()=>{};return{snapshot:async()=>s,onState:x=>f.push(x),onCommand:no,onCheck:no,onPrint:no,checked:no,printed:no,act:a=>{if(a.type==='setting'){s={...s,settings:{...s.settings,...a.set}};f.forEach(x=>x(s))}if(a.type==='fullscreen'){if(a.on)document.documentElement.requestFullscreen().catch(no);else document.exitFullscreen().catch(no)}}}})()</script>
<script type="module">${safe2(read2(".js"))}</script></body></html>
`;
}
async function printSheets(board, strings2, sheets, done) {
  const w = new import_electron4.BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: prefs({ backgroundThrottling: false }) });
  try {
    guard(w);
    await w.loadURL(`${ORIGIN}/index.html?check=1&print=1`);
    await done(() => w.webContents.send("print", { look: board.look, strings: strings2, sheets }));
    return await w.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { top: 0, bottom: 0, left: 0, right: 0 }, generateTaggedPDF: true });
  } finally {
    w.destroy();
  }
}

// src/main/index.ts
import_electron5.app.setPath("userData", import_node_path8.default.join(HOME, "app"));
introduce();
import_electron5.protocol.registerSchemesAsPrivileged([{ scheme: "diorama", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
var SETTINGS = import_node_path8.default.join(HOME, "settings.json");
var settings = readJson(SETTINGS) ?? {};
var say = (en, pt) => strings() === "pt" ? pt : en;
var current;
var stage = emptyStage();
var bySession = /* @__PURE__ */ new Map();
var undo = [];
var strings = () => settings.language ?? (import_electron5.app.getLocale().toLowerCase().startsWith("pt") ? "pt" : "en");
var snapshot = (id = current) => ({ board: getBoard(id) ?? null, stage, shelf: shelf(), strings: strings(), looks: savedLooks(), settings: { voice: settings.voice === true, sounds: settings.sounds === true } });
var queued = false;
function push() {
  if (queued) return;
  queued = true;
  setTimeout(() => {
    queued = false;
    theWindow()?.webContents.send("state", snapshot());
  }, 30);
}
var command = (c) => theWindow()?.webContents.send("command", c);
function save(b) {
  putBoard(remembering(getBoard(b.id), b, Date.now()));
  push();
}
function show(id) {
  current = id;
  paint(getBoard(id) ?? null);
  push();
}
function open(focus) {
  const had = theWindow();
  const w = openWindow((key) => {
    if (key === "reset") resetLook();
    else if (key === "mini") mini(!stage.mini);
    else w.setFullScreen(!w.isFullScreen());
  }, () => {
    paint(getBoard(current) ?? null);
    if (process.env.DIORAMA_HIDDEN !== "1") {
      if (focus) w.show();
      else w.showInactive();
    }
  });
  if (had && process.env.DIORAMA_HIDDEN !== "1") {
    if (w.isMinimized()) w.restore();
    if (focus) {
      w.show();
      w.focus();
    } else w.showInactive();
  }
}
function mini(on) {
  stage = { ...stage, mini: on };
  setMini(on);
  push();
}
function resetLook() {
  remember();
  stage = { ...emptyStage(), hold: stage.hold };
  setMini(false);
  const w = theWindow();
  if (w) {
    w.setOpacity(1);
    w.setAlwaysOnTop(false);
    w.setFullScreen(false);
  }
  push();
  command({ do: "toast", text: strings() === "pt" ? "Apar\xEAncia reposta" : "Look reset", undo: true });
}
function remember() {
  const b = getBoard(current);
  undo.push({ stage, ...b ? { look: { id: b.id, look: b.look } } : {}, window: windowState() });
  if (undo.length > 20) undo.shift();
}
function undoOne() {
  const u = undo.pop();
  if (!u) return;
  if ("edited" in u) {
    const b2 = getBoard(u.edited.board.id);
    if (!b2) return;
    const back = u.edited.undo(b2), untold = b2.feedback.some((f) => f.kind === "edit" && f.state === "queued" && f.on === u.edited.on);
    return save({ ...back, feedback: untold ? b2.feedback.filter((f) => !(f.kind === "edit" && f.state === "queued" && f.on === u.edited.on)) : tellEdit(b2.feedback, u.edited.on, `The user took this change back: ${u.edited.said}`) });
  }
  const wasMini = stage.mini;
  stage = { ...u.stage, hold: stage.hold };
  if (wasMini !== stage.mini) setMini(stage.mini);
  if (u.window) restoreWindow(u.window);
  const b = getBoard(u.look?.id);
  if (b && u.look) {
    putBoard({ ...b, look: u.look.look, feedback: b.look === u.look.look ? b.feedback : b.feedback.filter((f) => !(f.kind === "edit" && f.on === "look" && f.state === "queued")) });
    paint(b.id === current ? { ...b, look: u.look.look } : null);
  }
  push();
}
var AWAY = Number(process.env.DIORAMA_AWAY) || 9e4;
function backAt(b) {
  if (!b || b.isExample) return;
  const now = Date.now(), last = seenAt(b.id);
  if (last !== void 0 && now - last > AWAY && newsSince(b, last).length) command({ do: "news", since: last });
  look2(b.id, now);
}
setInterval(() => {
  const b = getBoard(current);
  if (b && !b.isExample && theWindow()?.isFocused() && import_electron5.powerMonitor.getSystemIdleTime() < 60) look2(b.id, Date.now());
}, 2e4).unref();
var tellEdit = (all, on, text) => [...all.filter((f) => !(f.kind === "edit" && f.state === "queued" && f.on === on)), { id: newId("f"), kind: "edit", on, text, state: "queued", at: Date.now() }].slice(-200);
var isWord = (f) => f.state === "queued" && f.kind !== "edit";
function deliver(b, items, now) {
  if (!items.length) return b;
  const ok = tell(b.session, { text: `From the Diorama board "${b.title}":
${wordsFor(b, items)}`, now });
  const ids = new Set(items.map((f) => f.id));
  return ok ? { ...b, feedback: b.feedback.map((f) => ids.has(f.id) ? { ...f, state: "sent" } : f) } : b;
}
function editBoard(b, e) {
  const r = b && !b.isExample ? applyEdit(b, e, Date.now()) : null;
  if (!r) return push();
  undo.push({ edited: r });
  save({ ...r.board, feedback: tellEdit(r.board.feedback, r.on, r.said) });
  if (e.do === "board-title" && b.id === current) paint(r.board);
  command({ do: "toast", text: strings() === "pt" ? "Alterado" : "Changed", undo: true });
}
function leave(id) {
  if (current === id) {
    const next = shelf().find((s) => !s.archived)?.id;
    if (next) return show(next);
    current = void 0;
  }
  push();
}
function act(a) {
  noteActive();
  const b = getBoard(current);
  switch (a.type) {
    case "active":
      return backAt(b);
    case "edit":
      return editBoard(b, a.edit);
    case "shelf": {
      const it = getBoard(a.id);
      if (!it || it.isExample) return;
      if (a.do === "rename") return editBoard(it, { do: "board-title", title: a.title ?? "" });
      if (a.do === "restore") {
        const { archived: _gone, ...rest } = it;
        return save(rest);
      }
      if (a.do === "archive") {
        save({ ...it, archived: true });
        return leave(a.id);
      }
      if (it.live) return command({ do: "toast", text: strings() === "pt" ? "Este quadro est\xE1 em uso; arquive-o" : "This board is in use. Put it away instead" });
      void dropBoard(a.id, isTest ? async (f) => (0, import_node_fs6.rmSync)(f, { recursive: true }) : (f) => import_electron5.shell.trashItem(f)).then(() => leave(a.id), () => command({ do: "toast", text: strings() === "pt" ? "N\xE3o foi poss\xEDvel excluir" : "It could not be deleted" }));
      return;
    }
    case "look": {
      if (a.do === "drop") {
        dropLook(a.name);
        return push();
      }
      if (a.do === "save") {
        if (b) {
          keepLook(a.name, b.look);
          command({ do: "toast", text: say("Look saved", "Apar\xEAncia guardada") });
        }
        return push();
      }
      const look3 = findLook(a.name);
      if (!b || b.isExample || !look3) return;
      remember();
      const next = { ...b, look: { ...look3, ...b.look.ground ? { ground: b.look.ground } : {} }, feedback: tellEdit(b.feedback, "look", `The user gave the board their saved look "${look3.name}". Keep it unless they ask for another.`) };
      save(next);
      paint(next);
      return command({ do: "toast", text: say("New look", "Apar\xEAncia nova"), undo: true });
    }
    case "setting":
      settings = { ...settings, ...a.set };
      writeJson(SETTINGS, settings);
      return push();
    case "export":
      if (b?.nodes.length) void saveAs(b, a.as, a.journey).catch((err) => command({ do: "toast", text: `${say("It could not be saved", "N\xE3o foi poss\xEDvel salvar")}: ${String(err instanceof Error ? err.message : err).slice(0, 120)}` }));
      return;
    case "reveal": {
      if (a.node === void 0) {
        if (lastSaved && (0, import_node_fs6.existsSync)(lastSaved) && !isTest) import_electron5.shell.showItemInFolder(lastSaved);
        return;
      }
      const r = b?.nodes.find((n2) => n2.id === a.node)?.results?.find((x) => x.id === a.result);
      if (r?.kind !== "file") return;
      if (!(0, import_node_fs6.existsSync)(r.path)) return command({ do: "toast", text: say("The file is no longer there", "O arquivo n\xE3o est\xE1 mais l\xE1") });
      if (!isTest) import_electron5.shell.showItemInFolder(r.path);
      return;
    }
    case "open-board":
      if (getBoard(a.id)) show(a.id);
      return;
    case "hold":
      stage = { ...stage, hold: a.on };
      return push();
    case "mini":
      return mini(a.on);
    case "fullscreen":
      theWindow()?.setFullScreen(a.on);
      return;
    case "undo":
      return undoOne();
    case "reset-look":
      return resetLook();
    case "language":
      settings = { ...settings, language: a.to };
      writeJson(SETTINGS, settings);
      return push();
    case "send-queued":
      if (b) save(deliver(b, b.feedback.filter(isWord), true));
      return;
    case "feedback": {
      if (!b || b.isExample) return;
      const f = { id: newId("f"), kind: a.kind, text: a.text.slice(0, 4e3), state: "queued", at: Date.now(), ...a.ask ?? a.on ? { on: a.ask ?? a.on } : {} };
      let next = { ...b, feedback: [...b.feedback, f].slice(-200), updatedAt: f.at };
      if (a.ask) next.asks = b.asks.map((q) => q.id === a.ask ? { ...q, answer: f.text } : q);
      if (a.kind === "explain") next.nodes = b.nodes.map((n2) => n2.id === a.on ? { ...n2, sceneWanted: true } : n2);
      if (isUrgent(f)) next = deliver(next, [f], true);
      return save(next);
    }
  }
}
var words = (issues) => {
  const fix = issues.filter((i) => i.level === "fix"), hint = issues.filter((i) => i.level === "hint");
  return [fix.length ? `To fix:
${fix.map((i) => `- ${i.where}: ${i.text}`).join("\n")}` : "", hint.length ? `Worth knowing:
${hint.map((i) => `- ${i.where}: ${i.text}`).join("\n")}` : ""].filter(Boolean).join("\n");
};
var reminded = /* @__PURE__ */ new Map();
function reminder(id) {
  const b = getBoard(id), now = Date.now();
  if (!b || b.isExample) return "";
  const edits = b.feedback.filter((f) => f.kind === "edit" && f.state === "queued");
  if (edits.length) putBoard({ ...b, feedback: b.feedback.map((f) => edits.includes(f) ? { ...f, state: "done" } : f) });
  const doubts = doubtsOf(b, now).filter((d) => now - (reminded.get(`${id} ${d.node} ${d.why}`) ?? 0) > QUIET);
  for (const d of doubts) reminded.set(`${id} ${d.node} ${d.why}`, now);
  return [edits.length ? `On the Diorama board:
${edits.map((f) => `- ${f.text}`).join("\n")}` : "", wordsForDoubts(b, doubts, now)].filter(Boolean).join("\n\n");
}
function pickUp(id) {
  const b = getBoard(id);
  const waiting = b?.feedback.filter(isWord) ?? [], more = reminder(id);
  if (!b || !waiting.length) return more && `

${more}`;
  const ids = new Set(waiting.map((f) => f.id));
  const fresh = getBoard(id);
  putBoard({ ...fresh, feedback: fresh.feedback.map((f) => ids.has(f.id) ? { ...f, state: "seen" } : f) });
  push();
  return `

The user wrote on the board:
${wordsFor(b, waiting)}
Act on it, then report each with \`update\` (\`feedback: [{ id, reply }]\`).${more && `

${more}`}`;
}
function withResults(b, rows, idOf, issues) {
  let next = b;
  for (const r of Array.isArray(rows) ? rows : []) {
    const id = Array.isArray(r?.results) ? idOf(r) : void 0;
    if (id && b.nodes.some((n2) => n2.id === id)) next = addResults(next, id, takeResults(b.id, id, r.results, issues));
  }
  if (next !== b) sweepResults(next);
  return next;
}
var checker;
var checking = Promise.resolve();
function check(id, { shot, sharp, ...what }) {
  const run = async () => {
    if (!checker || checker.isDestroyed()) {
      checker = new import_electron5.BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: prefs({ offscreen: true, backgroundThrottling: false }) });
      guard(checker);
      await checker.loadURL(`${ORIGIN}/index.html?check=1`);
    }
    const w = checker;
    const issues = await new Promise((done) => {
      const t = setTimeout(() => {
        import_electron5.ipcMain.removeAllListeners("checked");
        done([{ level: "hint", where: "check", text: "The drawing took too long to check." }]);
      }, 9e3);
      import_electron5.ipcMain.removeAllListeners("checked");
      import_electron5.ipcMain.once("checked", (_e, r) => {
        clearTimeout(t);
        done(r);
      });
      w.webContents.send("check", { snapshot: { ...snapshot(id), stage: { ...stage, mini: false } }, ...what });
    });
    if (sharp) {
      const d = w.webContents.debugger;
      if (!d.isAttached()) d.attach("1.3");
      const { data: data2 } = await d.sendCommand("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1440, height: 900, scale: 2 } });
      return { issues, image: data2 };
    }
    return { issues, ...shot ? { image: (await w.webContents.capturePage()).resize({ width: 1200 }).toPNG().toString("base64") } : {} };
  };
  const next = checking.then(run, run);
  checking = next.catch(() => void 0);
  return next;
}
var lastSaved;
var saving = false;
async function saveAs(b, as, journey) {
  if (saving) return;
  const w = theWindow(), pages = pagesOf(b).filter((p) => p.board.nodes.length), page = pages.find((p) => p.id === journey) ?? pages[0];
  const title = [b.title, ...as === "png" && pages.length > 1 && page.title ? [page.title] : []].join(", ").replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "Diorama";
  const kind = { png: say("Picture", "Imagem"), pdf: "PDF", html: say("Web page", "P\xE1gina web") }[as];
  saving = true;
  try {
    const picked = isTest ? { filePath: import_node_path8.default.join(HOME, `${title}.${as}`) } : w ? await import_electron5.dialog.showSaveDialog(w, { defaultPath: import_node_path8.default.join(import_electron5.app.getPath("documents"), `${title}.${as}`), filters: [{ name: kind, extensions: [as] }] }) : void 0;
    if (!picked?.filePath) return;
    if (as === "pdf") command({ do: "toast", text: say("Making the PDF\u2026", "Criando o PDF\u2026") });
    const made = as === "html" ? pageOf(b, snapshot(b.id), (html, of) => sceneDoc(html, of)) : as === "png" ? Buffer.from((await check(b.id, { journey: page.id, bare: "titled", wait: 500, sharp: true })).image, "base64") : await pdfOf(b, pages);
    (0, import_node_fs6.writeFileSync)(picked.filePath, made);
    lastSaved = picked.filePath;
    command({ do: "toast", text: say("Saved", "Salvo"), show: true });
  } finally {
    saving = false;
  }
}
async function pdfOf(b, pages) {
  const sheets = [], many = pages.length > 1;
  const shot = async (journey, stop, wait = 260) => `data:image/png;base64,${(await check(b.id, { journey, view: "presentation", stop, bare: "plain", wait, sharp: true })).image}`;
  for (const [i, p] of pages.entries()) {
    sheets.push({ image: await shot(p.id, -1), title: many && i > 0 ? p.title ?? `${say("Journey", "Jornada")} ${i + 1}` : b.title, say: i === 0 ? [many ? p.title : "", b.goal].filter(Boolean).join(". ") || void 0 : void 0, notes: [] });
    for (const [k, s] of storyOf(p.board, many).entries()) sheets.push({ image: await shot(p.id, k, b.scenes[s.scene ?? ""]?.kind === "handmade" ? 1500 : void 0), title: s.title, say: s.say, notes: notesAt(p.board, s).map((n2) => ({ kind: n2.kind, text: n2.text })) });
  }
  return printSheets(b, strings(), sheets, (send) => new Promise((done, fail) => {
    const t = setTimeout(() => {
      import_electron5.ipcMain.removeAllListeners("printed");
      fail(new Error("the pages took too long"));
    }, 2e4);
    import_electron5.ipcMain.once("printed", () => {
      clearTimeout(t);
      done();
    });
    send();
  }));
}
async function checkPages(id, pages, shot = false) {
  const all = [];
  for (const p of pages) all.push(await check(id, { journey: p.id, shot: shot && !all.length }));
  const seen2 = /* @__PURE__ */ new Set();
  return { issues: all.flatMap((r) => r.issues).filter((i) => {
    const k = `${i.where}|${i.text}`;
    return !seen2.has(k) && !!seen2.add(k);
  }), ...all[0]?.image ? { image: all[0].image } : {} };
}
var drawnOn = (p) => JSON.stringify([p.board.look.ground, p.board.nodes.map((n2) => [n2.id, n2.title, n2.type, n2.track, n2.picture, n2.at]), p.board.edges, p.board.loops?.map((l) => [l.id, l.steps, l.until, l.times, l.every, l.word, l.at, l.art])]);
async function control(id, input) {
  const asked = input.asked === true;
  if (!asked && stage.hold) return { text: 'Nothing changed: the user pressed "Hold still". Change the window only when they ask for it, with `asked: true`.' };
  const moves = ["size", "place", "screen", "fullscreen", "onTop", "opacity", "mini", "view", "go", "stop", "play"].filter((k) => input[k] !== void 0);
  if (!asked && moves.length && isInUse()) return { text: `Nothing changed: the user is using the window right now, so ${moves.join(", ")} waits. Try again at your next report.` };
  const go = typeof input.go === "object" && input.go ? input.go : {}, pages = pagesOf(getBoard(id));
  if (go.journey !== void 0 && !pages.some((p) => p.id === go.journey)) return { text: `Nothing changed: there is no journey "${String(go.journey)}". There are: ${pages.map((p) => p.id).join(", ")}.`, isError: true };
  if (current !== id) show(id);
  remember();
  const did = [];
  if (input.reset === true) {
    stage = { ...emptyStage(), hold: stage.hold };
    did.push("interface back to normal");
  }
  if (typeof input.css === "string") {
    stage = { ...stage, css: input.css.slice(0, 1e5) };
    did.push("styles");
  }
  if (Array.isArray(input.panels)) {
    stage = { ...stage, panels: input.panels.slice(0, 4).flatMap((p, i) => typeof p?.html === "string" ? [{ id: `panel-${i + 1}`, title: String(p.title ?? "Panel").slice(0, 60), html: p.html.slice(0, 2e5), side: ["left", "right", "bottom"].find((s) => s === p.side) ?? "right", ...typeof p.size === "number" ? { size: Math.min(900, Math.max(160, p.size)) } : {} }] : []) };
    did.push(`${stage.panels.length} panel(s)`);
  }
  if (Array.isArray(input.hide)) {
    stage = { ...stage, hidden: ["progress", "minimap", "legend"].filter((k) => input.hide.includes(k)) };
    did.push("hidden parts");
  }
  if (typeof input.mini === "boolean") {
    mini(input.mini);
    did.push(input.mini ? "mini window" : "full window");
  }
  did.push(...shapeWindow(input));
  push();
  await new Promise((r) => setTimeout(r, 60));
  if (typeof input.view === "string") {
    command({ do: "view", view: input.view });
    did.push(`view ${input.view}`);
  }
  if (typeof input.go === "object" && input.go) {
    command({ do: "go", ...go });
    did.push(go.loop ? `loop ${String(go.loop)}` : go.journey ? `journey ${String(go.journey)}` : "camera");
  }
  if (typeof input.stop === "string") {
    command({ do: "stop", stop: input.stop });
    did.push(`stop ${input.stop}`);
  }
  if (typeof input.play === "boolean") {
    command({ do: "play", on: input.play });
    did.push(input.play ? "playing" : "paused");
  }
  if (Array.isArray(input.highlight)) {
    command({ do: "highlight", nodes: input.highlight.map(String) });
    did.push("highlight");
  }
  const big = ["css", "panels", "hide", "size", "place", "fullscreen", "mini", "opacity"].some((k) => input[k] !== void 0);
  if (big || typeof input.say === "string") command({ do: "toast", text: typeof input.say === "string" ? input.say.slice(0, 140) : strings() === "pt" ? "O Claude mudou a janela" : "Claude changed the window", undo: big });
  return { text: did.length ? `Done: ${did.join("; ")}.` : "Nothing to change was given." };
}
function boardFor(session2) {
  const id = bySession.get(session2) ?? (session2 ? shelf().find((s) => getBoard(s.id)?.session === session2)?.id : void 0);
  if (id) bySession.set(session2, id);
  return getBoard(id);
}
function boardOf(session2, title) {
  const known = boardFor(session2);
  if (known?.archived) {
    const { archived: _gone, ...rest } = known;
    putBoard(rest);
    return rest;
  }
  if (known) return known;
  const b = { ...newBoard(title || "New board", Date.now()), session: session2 };
  bySession.set(session2, b.id);
  putBoard(b);
  return b;
}
var handlers = {
  async open(body) {
    const session2 = String(body.session ?? "");
    const task = typeof body.title === "string" ? body.title.slice(0, 90) : "";
    const old = body.fresh === true ? boardFor(session2) : void 0;
    if (old) {
      const { session: _gone, ...rest } = old;
      putBoard({ ...rest, live: false, busy: false });
      bySession.delete(session2);
    }
    if (session2) show(boardOf(session2, task).id);
    open(true);
    return { text: "open", looks: savedLooks().map((l) => l.name) };
  },
  async call(body) {
    const session2 = String(body.session ?? ""), tool = String(body.tool ?? "");
    const input = typeof body.input === "object" && body.input ? body.input : {};
    const agent = typeof body.agent === "string" ? body.agent : void 0;
    const b = boardOf(session2, typeof input.title === "string" ? input.title : void 0);
    const by = agent ? b.agents.find((a) => a.id === agent)?.name : "Claude";
    const now = Date.now();
    if (agent && ["board", "ask", "window"].includes(tool)) return { text: "Only the main agent changes the plan, asks the user or moves the window. Report your own part with `update`, or add a drawing with `scene`.", isError: true };
    let reply;
    switch (tool) {
      case "board": {
        const wanted = typeof input.look === "object" && input.look ? input.look : {}, base = typeof wanted.use === "string" ? findLook(wanted.use) : void 0;
        const r = applyBoard(b, base ? { ...input, look: { ...base, ...wanted } } : input, now);
        if (wanted.use !== void 0 && !base) r.issues.push({ level: "fix", where: "look.use", text: savedLooks().length ? `There is no saved look "${String(wanted.use).slice(0, 40)}". There are: ${savedLooks().map((l) => `"${l.name}"`).join(", ")}.` : "The user has saved no looks. Make one for this task." });
        r.board = withResults(r.board, input.nodes, (x) => slug(x.id) ?? slug(x.title), r.issues);
        const lookChanged = r.board.look !== b.look;
        if (lookChanged && b.look !== DEFAULT_LOOK) remember();
        save(r.board);
        if (!theWindow()) open(false);
        if (current !== b.id) show(b.id);
        if (lookChanged) paint(r.board);
        const pages = pagesOf(r.board).filter((p) => p.board.nodes.length), was = new Set(pagesOf(b).map(drawnOn));
        const drawn = await checkPages(b.id, pages.length > 1 && !lookChanged ? pages.filter((p) => !was.has(drawnOn(p))) : pages);
        reply = { text: [`The board has ${pages.length > 1 ? `${pages.length} journeys, ` : ""}${r.board.nodes.length} nodes, ${r.board.story.length} stops and ${Object.keys(r.board.scenes).length} scenes.`, words([...r.issues, ...drawn.issues]) || "Checks passed.", ...r.board.nodes.length > 3 && !Object.keys(r.board.scenes).length ? ["Next: about three scenes, for the steps the user is least likely to picture alone. Draw them before you ask for approval."] : []].join("\n") };
        break;
      }
      case "update": {
        const r = applyUpdate(b, Array.isArray(input.updates) ? input.updates : [], by, now, Array.isArray(input.rounds) ? input.rounds : []);
        r.board = withResults(r.board, input.updates, (x) => slug(x.node), r.issues);
        const replies = new Map((Array.isArray(input.feedback) ? input.feedback : []).map((f) => [String(f.id), typeof f.reply === "string" ? f.reply.slice(0, 400) : ""]));
        const next = { ...r.board, feedback: r.board.feedback.map((f) => replies.has(f.id) ? { ...f, state: "done", ...replies.get(f.id) ? { reply: replies.get(f.id) } : {} } : f) };
        save(next);
        for (const n2 of next.nodes) if (n2.type === "milestone" && n2.state === "done" && b.nodes.find((o) => o.id === n2.id)?.state !== "done") notify(n2.title, b.title);
        reply = { text: words(r.issues) || "Noted." };
        break;
      }
      case "scene": {
        const r = applyScene(b, input, now);
        if (!r.scene) {
          reply = { text: `The scene was not added.
${words(r.issues)}`, isError: true };
          break;
        }
        save(r.board);
        const drawn = await check(b.id, { scene: r.scene.id });
        reply = { text: `Scene "${r.scene.id}" is on the board.
${words([...r.issues, ...drawn.issues]) || "Checks passed."}` };
        break;
      }
      case "ask": {
        const text = typeof input.question === "string" ? input.question.trim().slice(0, 600) : "";
        if (!text) {
          reply = { text: "Say what to ask in `question`.", isError: true };
          break;
        }
        const kind = input.kind === "approval" ? "approval" : "question";
        const options = Array.isArray(input.options) ? input.options.map((o) => String(o).slice(0, 80)).slice(0, 4) : [];
        const ask = { id: newId("ask"), kind, text, options, at: now, ...typeof input.node === "string" ? { node: input.node } : {} };
        save({ ...b, asks: [...b.asks, ask].slice(-40), nodes: b.nodes.map((n2) => n2.id === ask.node && n2.state !== "done" ? { ...n2, state: "waiting" } : n2) });
        notify(kind === "approval" ? strings() === "pt" ? "O plano espera por ti" : "The plan is ready for you" : text, b.title);
        reply = { text: "Shown to the user. Their answer arrives as a message from them. End your turn now, unless you have other work that does not depend on it." };
        break;
      }
      case "window":
        reply = await control(b.id, input);
        break;
      case "look": {
        const inside = typeof input.scene === "string" || typeof input.view === "string", pages = pagesOf(b).filter((p) => typeof input.journey === "string" ? p.id === input.journey : p.board.nodes.length);
        if (!pages.length && typeof input.journey === "string") {
          reply = { text: `There is no journey "${input.journey}". There are: ${pagesOf(b).map((p) => p.id).join(", ")}.`, isError: true };
          break;
        }
        const own2 = input.picture === true && typeof input.journey !== "string" && typeof input.scene !== "string" && typeof input.view !== "string" && current === b.id ? theWindow() : void 0;
        const r = !inside && pages.length ? await checkPages(b.id, pages, input.picture === true && !own2) : await check(b.id, { ...typeof input.journey === "string" ? { journey: input.journey } : {}, ...typeof input.scene === "string" ? { scene: input.scene } : {}, ...typeof input.view === "string" ? { view: input.view } : {}, shot: input.picture === true && !own2 });
        if (own2) r.image = (await own2.webContents.capturePage()).resize({ width: 1200 }).toPNG().toString("base64");
        reply = { text: words(r.issues) || "Checks passed.", ...r.image ? { image: r.image } : {} };
        break;
      }
      default:
        reply = { text: `No such tool: ${tool}`, isError: true };
    }
    return agent ? reply : { ...reply, text: reply.text + pickUp(b.id) };
  },
  events(body) {
    const session2 = String(body.session ?? "");
    let b = boardFor(session2);
    if (!b) return "";
    const now = Date.now();
    for (const e of Array.isArray(body.events) ? body.events : []) {
      b = applyEvent(b, e, now);
      if (e.kind === "busy" && e.on) b = { ...b, feedback: b.feedback.map((f) => f.state === "sent" ? { ...f, state: "seen" } : f) };
      if (e.kind === "busy" && !e.on) b = deliver(b, b.feedback.filter(isWord), false);
    }
    save(b);
    return reminder(b.id);
  },
  knows: (session2) => {
    const b = boardFor(session2);
    return { board: !!b, deep: !!b && isTilted(b) };
  },
  listening(session2) {
    const b = boardFor(session2);
    if (b && !b.live) save({ ...b, live: true });
  }
};
var MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
var APP_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-src diorama:; connect-src 'none'; base-uri 'none'; form-action 'none'";
var SCENE_CSP = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
var SCENE_HEAD = `<meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;color:var(--ink);font-family:var(--body,system-ui,sans-serif)}h1,h2,h3{font-family:var(--display,inherit)}</style><script>addEventListener('error',e=>parent.postMessage({diorama:'error',text:String(e.message)},'*'));addEventListener('unhandledrejection',e=>parent.postMessage({diorama:'error',text:String(e.reason)},'*'));addEventListener('message',e=>{const d=e.data||{};if(d.diorama==='look')for(const k in d.vars)document.documentElement.style.setProperty(k,d.vars[k]);if(d.diorama==='step')dispatchEvent(new CustomEvent('step',{detail:d.step}))});addEventListener('load',()=>parent.postMessage({diorama:'ready'},'*'))</script>`;
var FONT_FILES = { overpass: "overpass", hanken: "hanken-grotesk", bricolage: "bricolage-grotesque", newsreader: "newsreader", alegreya: "alegreya-sans", youngserif: "young-serif", fell: "im-fell-english", gaegu: "gaegu", fredoka: "fredoka" };
var fontCss = /* @__PURE__ */ new Map();
function fontsFor(look3) {
  return [.../* @__PURE__ */ new Set([look3.type.display, look3.type.body])].map((key) => {
    const known = fontCss.get(key);
    if (known !== void 0) return known;
    const dir = import_node_path8.default.join(__dirname, "renderer", "assets"), name = FONT_FILES[key];
    const css = !name || !(0, import_node_fs6.existsSync)(dir) ? "" : (0, import_node_fs6.readdirSync)(dir).filter((f) => f.startsWith(`${name}-latin-`) && /-latin-(wght|\d+)-normal-[^.]+\.woff2$/.test(f)).map((f) => `@font-face{font-family:${FONTS[key]};font-weight:${/-latin-(\d+)-/.exec(f)?.[1] ?? "100 900"};src:url(data:font/woff2;base64,${(0, import_node_fs6.readFileSync)(import_node_path8.default.join(dir, f)).toString("base64")}) format('woff2')}`).join("");
    fontCss.set(key, css);
    return css;
  }).join("");
}
var sceneDoc = (html, of) => `<!doctype html>${SCENE_HEAD}<style>${of ? fontsFor(of.look) : ""}</style>${html}`;
function serve() {
  const root = import_node_path8.default.join(__dirname, "renderer");
  import_electron5.protocol.handle("diorama", async (req) => {
    const url = new URL(req.url);
    if (url.host === "scene") {
      const [, board, kind, id] = url.pathname.split("/").map(decodeURIComponent);
      const of = getBoard(board), scene = kind === "s" ? of?.scenes[id ?? ""] : void 0;
      const html = scene?.kind === "handmade" ? scene.html : kind === "p" ? stage.panels.find((p) => p.id === id)?.html : void 0;
      return html === void 0 ? new Response("", { status: 404 }) : new Response(sceneDoc(html, of), { headers: { "content-type": "text/html", "content-security-policy": SCENE_CSP } });
    }
    const result = resultFile(url.pathname), file = result ?? import_node_path8.default.normalize(import_node_path8.default.join(root, url.pathname));
    if (url.host !== "app" || !result && !file.startsWith(root + import_node_path8.default.sep) || !(0, import_node_fs6.existsSync)(file)) return new Response("", { status: 404 });
    const res = await import_electron5.net.fetch((0, import_node_url.pathToFileURL)(file).toString());
    return new Response(res.body, { headers: { "content-type": MIME[import_node_path8.default.extname(file)] ?? "application/octet-stream", "content-security-policy": APP_CSP } });
  });
}
if (!import_electron5.app.requestSingleInstanceLock()) import_electron5.app.quit();
else {
  import_electron5.app.on("second-instance", () => open(true));
  void import_electron5.app.whenReady().then(async () => {
    register();
    sealSession();
    serve();
    loadBoards(import_node_path8.default.join(__dirname, "examples"));
    import_electron5.ipcMain.handle("snapshot", () => snapshot());
    import_electron5.ipcMain.on("act", (e, a) => {
      if (e.sender === theWindow()?.webContents) act(a);
    });
    const stop = await startServer(handlers);
    import_electron5.app.on("will-quit", () => {
      flushBoards();
      stop();
    });
    const first = process.env.DIORAMA_BOARD ?? shelf().find((s) => !s.archived)?.id;
    if (first) current = first;
    if (!process.argv.includes("--quiet")) open(true);
  });
  import_electron5.app.on("window-all-closed", () => import_electron5.app.quit());
  import_electron5.app.on("browser-window-created", (_e, w) => w.on("closed", () => {
    if (!theWindow() && checker && !checker.isDestroyed() && w !== checker) checker.destroy();
  }));
}
