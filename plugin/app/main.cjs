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
var import_electron3 = require("electron");
var import_node_fs4 = require("node:fs");
var import_node_path5 = __toESM(require("node:path"), 1);
var import_node_url = require("node:url");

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

// src/shared/layout.ts
var COL = 244;
var ROW = 176;
var PLATE = 176;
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
function settle(cells, fixed) {
  const taken = /* @__PURE__ */ new Map();
  const key = (c) => `${Math.round(c.col * 2)}:${Math.round(c.row * 2)}`;
  for (const id of fixed) taken.set(key(cells.get(id)), id);
  for (const [id, cell] of cells) {
    if (fixed.has(id)) continue;
    for (let i = 0; i < 40; i++) {
      const step = Math.ceil(i / 2) * (i % 2 ? 1 : -1);
      const next = { col: cell.col, row: cell.row + step };
      if (!taken.has(key(next))) {
        cells.set(id, next);
        taken.set(key(next), id);
        break;
      }
    }
  }
}
function layoutNodes(board) {
  const rank = ranks(board.nodes.map((n2) => n2.id), board.edges);
  const rowOf2 = new Map(board.tracks.map((t, i) => [t.id, i]));
  const cells = /* @__PURE__ */ new Map();
  const fixed = /* @__PURE__ */ new Set();
  const rows = board.nodes.flatMap((n2) => n2.at ? [n2.at.row] : []), top = rows.length ? Math.floor(Math.min(...rows)) : 0;
  board.nodes.forEach((n2) => {
    if (n2.at) fixed.add(n2.id);
    cells.set(n2.id, n2.at ?? { col: rank.get(n2.id) ?? 0, row: top + (rowOf2.get(n2.track ?? "") ?? 0) });
  });
  settle(cells, fixed);
  return cells;
}
function layoutParts(scene) {
  const rank = ranks(scene.parts.map((p) => p.id), scene.links);
  const seen = /* @__PURE__ */ new Map();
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
    const i = seen.get(col) ?? 0;
    seen.set(col, i + 1);
    cells.set(p.id, { col, row: i - ((size.get(col) ?? 1) - 1) / 2 });
  });
  settle(cells, fixed);
  return cells;
}
var rowOf = (b) => !b.look.ground && b.nodes.some((n2) => n2.picture) ? 216 : ROW;
function overlaps(cells, w = PLATE + 8, h = 118, row = ROW) {
  const all = [...cells];
  const out = [];
  all.forEach(([a, p], i) => all.slice(i + 1).forEach(([b, q]) => {
    if (Math.abs(p.col - q.col) * COL < w && Math.abs(p.row - q.row) * row < h) out.push([a, b]);
  }));
  return out;
}

// src/shared/journeys.ts
function groups(b) {
  const next = new Map(b.nodes.map((n2) => [n2.id, []]));
  for (const e of b.edges) {
    next.get(e.from)?.push(e.to);
    next.get(e.to)?.push(e.from);
  }
  const seen = /* @__PURE__ */ new Set();
  return b.nodes.flatMap((n2) => {
    if (seen.has(n2.id)) return [];
    const group = [n2.id];
    seen.add(n2.id);
    for (let i = 0; i < group.length; i++) for (const x of next.get(group[i])) if (!seen.has(x)) {
      seen.add(x);
      group.push(x);
    }
    return [group];
  });
}
var SMALL = 4;
function found(b) {
  const all = groups(b), big = all.filter((g) => g.length >= SMALL);
  if (b.look.ground || big.length < 2) return new Map(b.nodes.map((n2) => [n2.id, "journey-1"]));
  const cells = layoutNodes(b);
  const far = (a, c) => {
    const [p, q] = [cells.get(a), cells.get(c)];
    return Math.hypot(p.col - q.col, p.row - q.row);
  };
  const home = (g) => big.map((h, i) => ({ i, d: Math.min(...g.flatMap((a) => h.map((c) => far(a, c)))) })).sort((x, y) => x.d - y.d)[0].i;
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
  const sure = story.map((s) => (s.journey && journeys.some((j) => j.id === s.journey) ? s.journey : void 0) ?? of.get(s.node ?? "") ?? of.get(s.frame?.[0] ?? "") ?? inside.get(s.scene ?? ""));
  return sure.map((j, i) => j ?? sure.slice(i).find(Boolean) ?? sure.slice(0, i).findLast(Boolean) ?? journeys[0]?.id ?? "");
}
function pagesOf(b) {
  const { journeys, of } = homes(b);
  if (journeys.length < 2) return [{ id: journeys[0]?.id ?? "journey-1", title: journeys[0]?.title, board: journeys[0]?.ground ? { ...b, look: { ...b.look, ground: journeys[0].ground } } : b }];
  const stops = stopsBy(b);
  return journeys.map((j, i) => {
    const nodes = b.nodes.filter((n2) => of.get(n2.id) === j.id), ids = new Set(nodes.map((n2) => n2.id)), used = new Set(nodes.map((n2) => n2.track));
    const { ground: ground2, ...look2 } = b.look, land = j.ground ?? (i === 0 ? ground2 : void 0);
    return {
      id: j.id,
      title: j.title,
      board: { ...b, look: land ? { ...look2, ground: land } : look2, nodes, edges: b.edges.filter((e) => ids.has(e.from) && ids.has(e.to)), tracks: b.tracks.filter((t) => used.has(t.id)), story: b.story.filter((_, k) => stops[k] === j.id) }
    };
  });
}

// src/shared/types.ts
var STATES = ["planned", "working", "waiting", "blocked", "done", "failed", "skipped"];
var NODE_TYPES = ["step", "milestone", "decision", "question", "finding", "output"];
var VIEWS = ["overview", "presentation", "timeline", "agents"];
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
function progressOf(b) {
  const all = b.nodes.filter((n2) => n2.state !== "skipped" && n2.type !== "finding");
  if (!all.length) return 0;
  return all.reduce((sum, n2) => sum + (n2.state === "done" ? 1 : n2.state === "working" ? Math.min(0.95, n2.progress ?? 0) : 0), 0) / all.length;
}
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
  if (land && col !== void 0 && row !== void 0 && cols !== void 0 && rows !== void 0) return { svg: land, at: { col, row }, size: { cols, rows } };
  if (raw) issues.push({ level: "fix", where, text: 'Write it as { svg: "<svg \u2026>", at: { col, row }, size: { cols, rows } }.' });
  return was;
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
    node: one(raw.node, ["station", "card", "note"], was.node),
    edge: one(raw.edge, ["transit", "curve", "thread", "trail"], was.edge),
    traveller: one(raw.traveller, ["train", "dot", "none"], was.traveller),
    corner: Math.min(28, Math.max(0, num(raw.corner) ?? was.corner)),
    pace: Math.min(3, Math.max(0.5, num(raw.pace) ?? was.pace ?? 1)),
    backdrop,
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
  const pages = pagesOf(b);
  for (const { board: p } of pages) for (const [a, c] of overlaps(layoutNodes(p), PLATE + 8, p.look.node === "note" ? 156 : p.nodes.some((n2) => n2.picture) ? 184 : 148, rowOf(p))) out.push({ level: "fix", where: `${a}, ${c}`, text: "The title of one covers the picture or title of the other. Give one another `at`: a whole column or a whole row away." });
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
  next.title = str(raw.title, 90) ?? b.title;
  next.goal = str(raw.goal, 500) ?? b.goal;
  if (raw.look !== void 0) next.look = look(obj(raw.look), b.look, issues);
  if (Array.isArray(raw.views)) next.views = raw.views.filter((v) => VIEWS.includes(v) && v !== "overview" && v !== "presentation").slice(0, 2);
  const about = slug(raw.journey), gone = new Set(list(raw.journeys).filter((j) => j.remove === true).map((j) => slug(j.id)));
  const named = list(raw.journeys);
  next.journeys = merge(b.journeys ?? [], about && ![...b.journeys ?? [], ...named].some((j) => slug(j.id) === about) ? [...named, { id: about }] : named, (r, was) => {
    const id = r.id ?? slug(r.title);
    return id ? clean({ id, title: str(r.title, 40) ?? was?.title, ground: ground(r.ground, was?.ground, `journey ${id}`, issues) }) : null;
  }).slice(0, 12);
  next.tracks = merge(b.tracks, list(raw.tracks), (r, was) => {
    const id = r.id;
    if (!id) return null;
    return { id, title: str(r.title, 50) ?? was?.title ?? id, color: isHex(r.color) ? r.color : was?.color ?? next.look.palette.accent };
  });
  next.nodes = merge(b.nodes, list(raw.nodes), (r, was) => {
    const title = str(r.title, 90) ?? was?.title;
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
      journey: slug(r.journey) ?? was?.journey ?? (was ? void 0 : about),
      track: slug(r.track) ?? was?.track,
      picture: r.picture === null ? void 0 : picture ?? was?.picture,
      progress: num(r.progress) !== void 0 ? Math.min(1, Math.max(0, num(r.progress))) : was?.progress,
      now: str(r.now, 140) ?? was?.now,
      by: str(r.by, 50) ?? was?.by,
      at: num(at.col) !== void 0 && num(at.row) !== void 0 ? { col: num(at.col), row: num(at.row) } : was?.at,
      items: Array.isArray(r.items) ? r.items.slice(0, 20).flatMap((i) => {
        const text = str(typeof i === "string" ? i : obj(i).text, 200);
        return text ? [{ text, ...obj(i).done === true ? { done: true } : {} }] : [];
      }) : was?.items,
      scene: slug(r.scene) ?? was?.scene
    }), was?.state, now);
  }).filter((n2) => !n2.journey || !gone.has(n2.journey)).slice(0, 200);
  const ids = new Set(next.nodes.map((n2) => n2.id));
  next.edges = merge(b.edges, list(raw.edges).map((e) => ({ ...e, id: e.id ?? `${slug(e.from)}--${slug(e.to)}` })), (r, was) => {
    const [from, to] = [slug(r.from) ?? was?.from, slug(r.to) ?? was?.to];
    if (!from || !to || !ids.has(from) || !ids.has(to)) {
      issues.push({ level: "fix", where: `edge ${String(r.from)} to ${String(r.to)}`, text: "One end is not a node of this board." });
      return null;
    }
    return clean({ id: r.id, from, to, track: slug(r.track) ?? was?.track, label: str(r.label, 40) ?? was?.label });
  }).filter((e) => ids.has(e.from) && ids.has(e.to));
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
      return [clean({ id: slug(s.id) ?? `stop-${i + 1}`, journey: slug(s.journey) ?? (slug(s.node) || slug(s.scene) || s.frame ? void 0 : about), title, say: str(s.say, 600), chapter: str(s.chapter, 40), node: slug(s.node), scene: slug(s.scene), step: num(s.step), frame: Array.isArray(s.frame) ? s.frame.map(slug).filter((x) => !!x) : void 0 })];
    });
    next.story = told;
    if (told.length && next.journeys.length > 1) {
      const of = stopsBy(next, told), was = stopsBy(next, b.story), kept = b.story.filter((_, i) => !of.includes(was[i])), taken = new Set(kept.map((s) => s.id));
      next.story = [...kept, ...told.map((s, i) => ({ ...s, journey: of[i], id: taken.has(s.id) ? `${of[i]}-${s.id}` : s.id }))];
    }
    for (const s of told) if (s.node && !ids.has(s.node)) issues.push({ level: "fix", where: `story ${s.id}`, text: `There is no node "${s.node}".` });
  }
  return { board: next, issues: [...issues, ...checkBoard(next)] };
}
function applyUpdate(b, updates, by, now) {
  const issues = [];
  let next = { ...b, nodes: [...b.nodes], notes: [...b.notes], log: [...b.log], updatedAt: now };
  for (const u of updates.slice(0, 30)) {
    const id = slug(u.node);
    const i = next.nodes.findIndex((n2) => n2.id === id);
    if (i < 0) {
      issues.push({ level: "fix", where: String(u.node), text: `No such node. There are: ${b.nodes.map((n2) => n2.id).join(", ")}.` });
      continue;
    }
    const was = next.nodes[i];
    const state = one(u.state, STATES, was.state);
    const node = stamp(clean({
      ...was,
      state,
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
      const groups2 = list(raw.groups).flatMap((g) => slug(g.id) ? [{ id: slug(g.id), title: str(g.title, 50) ?? slug(g.id) }] : []);
      return { scene: { ...base, kind: raw.kind, parts, links, groups: groups2 }, issues };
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
function depthFrom(scenes, id, seen = []) {
  const s = scenes[id];
  if (!s || seen.includes(id)) return seen.includes(id) ? 99 : 0;
  if (s.kind !== "map" && s.kind !== "flow") return 1;
  return 1 + Math.max(0, ...s.parts.map((p) => p.scene ? depthFrom(scenes, p.scene, [...seen, id]) : 0));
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
    const n2 = b.nodes.find((x) => x.id === id), a = b.asks.find((x) => x.id === id), note = b.notes.find((x) => x.id === id);
    return n2 ? ` on "${n2.title}" (node ${n2.id})` : a ? ` to your question "${a.text}"` : note ? ` on your note "${note.text}"` : ` on ${id}`;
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
      case "pause":
        return "Please pause: finish what you are in the middle of, then wait for me.";
      case "resume":
        return "Please continue.";
    }
  };
  return items.map((f) => `- [${f.id}] ${line(f)}`).join("\n");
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
function writeJson(file, data) {
  const tmp = `${file}.tmp`;
  (0, import_node_fs.writeFileSync)(tmp, JSON.stringify(data), { encoding: "utf8", mode: 384 });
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
}
function shelf() {
  return [...boards.values()].sort((a, b) => Number(b.live) - Number(a.live) || Number(a.isExample ?? false) - Number(b.isExample ?? false) || b.updatedAt - a.updatedAt).map((b) => {
    const sky = b.look.backdrop.find((l) => l.kind === "sky");
    return { id: b.id, title: b.title, live: b.live, progress: progressOf(b), updatedAt: b.updatedAt, ...b.isExample ? { isExample: true } : {}, colors: [...(sky?.kind === "sky" ? sky.colors : [b.look.palette.surface]).slice(0, 3), ...b.tracks.slice(0, 4).map((t) => t.color)] };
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

// src/main/server.ts
var import_node_crypto = require("node:crypto");
var import_node_fs3 = require("node:fs");
var import_node_http = require("node:http");
var import_node_path3 = __toESM(require("node:path"), 1);
var PROTOCOL = 1;
var LINK = import_node_path3.default.join(HOME, "link.json");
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
  const token = (0, import_node_crypto.randomBytes)(32).toString("base64url");
  const want = Buffer.from(`Bearer ${token}`);
  const send = (res, status, body) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const server = (0, import_node_http.createServer)((req, res) => {
    void (async () => {
      const got = Buffer.from(req.headers.authorization ?? "");
      const local = /^127\.0\.0\.1(:\d+)?$/.test(req.headers.host ?? "");
      if (!local || req.headers.origin || got.length !== want.length || !(0, import_node_crypto.timingSafeEqual)(got, want)) return send(res, 403, { text: "no" });
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      if (req.method === "GET" && url.pathname === "/v1/hello") return send(res, 200, { version: PROTOCOL, board: h.knows(url.searchParams.get("session") ?? "") });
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
        h.events(body);
        return send(res, 200, {});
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
    if (readJson(LINK)?.token === token) (0, import_node_fs3.rmSync)(LINK, { force: true });
    server.close();
    server.closeAllConnections();
  };
}

// src/main/window.ts
var import_electron2 = require("electron");
var import_node_path4 = __toESM(require("node:path"), 1);
var ORIGIN = "diorama://app";
var BOUNDS = import_node_path4.default.join(HOME, "window.json");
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
  const s = import_electron2.session.defaultSession;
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
  preload: import_node_path4.default.join(__dirname, "preload.cjs"),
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
  const area = import_electron2.screen.getPrimaryDisplay().workArea;
  const saved = readJson(BOUNDS);
  const seen = saved && import_electron2.screen.getAllDisplays().some((d) => saved.x < d.workArea.x + d.workArea.width - 80 && saved.x + saved.width > d.workArea.x + 80 && saved.y >= d.workArea.y - 10 && saved.y < d.workArea.y + d.workArea.height - 80);
  const width = Math.min(1440, Math.round(area.width * 0.86)), height = Math.min(920, Math.round(area.height * 0.88));
  win = new import_electron2.BrowserWindow({
    ...seen ? saved : { width, height },
    minWidth: 360,
    minHeight: 240,
    show: false,
    title: "Diorama",
    icon: ICON,
    backgroundColor: "#26315F",
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#00000000", symbolColor: "#FFFFFF", height: BAR },
    webPreferences: prefs(process.env.DIORAMA_HIDDEN === "1" ? { backgroundThrottling: false } : {})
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
    } else if (mod && input.shift && input.code === "KeyI" && !import_electron2.app.isPackaged) win?.webContents.toggleDevTools();
  });
  let saving;
  const save2 = () => {
    clearTimeout(saving);
    saving = setTimeout(() => {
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
    const a = import_electron2.screen.getDisplayMatching(before).workArea;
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
  const displays = import_electron2.screen.getAllDisplays();
  const target = displays[(n(c.screen) ?? 0) - 1] ?? import_electron2.screen.getDisplayMatching(w.getBounds());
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
  if (!w || w.isFocused() || isTest || !import_electron2.Notification.isSupported()) return;
  const note = new import_electron2.Notification({ title, body, silent: true, ...process.platform === "darwin" ? {} : { icon: PICTURE } });
  note.on("click", () => {
    w.show();
    w.focus();
  });
  note.show();
}

// src/main/index.ts
import_electron3.app.setPath("userData", import_node_path5.default.join(HOME, "app"));
introduce();
import_electron3.protocol.registerSchemesAsPrivileged([{ scheme: "diorama", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
var SETTINGS = import_node_path5.default.join(HOME, "settings.json");
var settings = readJson(SETTINGS) ?? {};
var current;
var stage = emptyStage();
var bySession = /* @__PURE__ */ new Map();
var undo = [];
var strings = () => settings.language ?? (import_electron3.app.getLocale().toLowerCase().startsWith("pt") ? "pt" : "en");
var snapshot = (id = current) => ({ board: getBoard(id) ?? null, stage, shelf: shelf(), strings: strings() });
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
  putBoard(b);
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
  const wasMini = stage.mini;
  stage = { ...u.stage, hold: stage.hold };
  if (wasMini !== stage.mini) setMini(stage.mini);
  if (u.window) restoreWindow(u.window);
  const b = getBoard(u.look?.id);
  if (b && u.look) {
    putBoard({ ...b, look: u.look.look });
    paint(b.id === current ? { ...b, look: u.look.look } : null);
  }
  push();
}
function deliver(b, items, now) {
  if (!items.length) return b;
  const ok = tell(b.session, { text: `From the Diorama board "${b.title}":
${wordsFor(b, items)}`, now });
  const ids = new Set(items.map((f) => f.id));
  return ok ? { ...b, feedback: b.feedback.map((f) => ids.has(f.id) ? { ...f, state: "sent" } : f) } : b;
}
function act(a) {
  noteActive();
  const b = getBoard(current);
  switch (a.type) {
    case "active":
      return;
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
      if (b) save(deliver(b, b.feedback.filter((f) => f.state === "queued"), true));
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
function pickUp(id) {
  const b = getBoard(id);
  const waiting = b?.feedback.filter((f) => f.state === "queued") ?? [];
  if (!b || !waiting.length) return "";
  const ids = new Set(waiting.map((f) => f.id));
  putBoard({ ...b, feedback: b.feedback.map((f) => ids.has(f.id) ? { ...f, state: "seen" } : f) });
  push();
  return `

The user wrote on the board:
${wordsFor(b, waiting)}
Act on it, then report each with \`update\` (\`feedback: [{ id, reply }]\`).`;
}
var checker;
var checking = Promise.resolve();
function check(id, what) {
  const run = async () => {
    if (!checker || checker.isDestroyed()) {
      checker = new import_electron3.BrowserWindow({ show: false, width: 1440, height: 900, webPreferences: prefs({ offscreen: true, backgroundThrottling: false }) });
      guard(checker);
      await checker.loadURL(`${ORIGIN}/index.html?check=1`);
    }
    const w = checker;
    const issues = await new Promise((done) => {
      const t = setTimeout(() => {
        import_electron3.ipcMain.removeAllListeners("checked");
        done([{ level: "hint", where: "check", text: "The drawing took too long to check." }]);
      }, 9e3);
      import_electron3.ipcMain.removeAllListeners("checked");
      import_electron3.ipcMain.once("checked", (_e, r) => {
        clearTimeout(t);
        done(r);
      });
      w.webContents.send("check", { snapshot: { ...snapshot(id), stage: { ...stage, mini: false } }, ...what });
    });
    return { issues, ...what.shot ? { image: (await w.webContents.capturePage()).resize({ width: 1200 }).toPNG().toString("base64") } : {} };
  };
  const next = checking.then(run, run);
  checking = next.catch(() => void 0);
  return next;
}
async function checkPages(id, pages, shot = false) {
  const all = [];
  for (const p of pages) all.push(await check(id, { journey: p.id, shot: shot && !all.length }));
  const seen = /* @__PURE__ */ new Set();
  return { issues: all.flatMap((r) => r.issues).filter((i) => {
    const k = `${i.where}|${i.text}`;
    return !seen.has(k) && !!seen.add(k);
  }), ...all[0]?.image ? { image: all[0].image } : {} };
}
var drawnOn = (p) => JSON.stringify([p.board.look.ground, p.board.nodes.map((n2) => [n2.id, n2.title, n2.type, n2.track, n2.picture, n2.at]), p.board.edges]);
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
    did.push(go.journey ? `journey ${String(go.journey)}` : "camera");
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
    return { text: "open" };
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
        const r = applyBoard(b, input, now);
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
        const r = applyUpdate(b, Array.isArray(input.updates) ? input.updates : [], by, now);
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
        const own = input.picture === true && typeof input.journey !== "string" && typeof input.scene !== "string" && typeof input.view !== "string" && current === b.id ? theWindow() : void 0;
        const r = !inside && pages.length ? await checkPages(b.id, pages, input.picture === true && !own) : await check(b.id, { ...typeof input.journey === "string" ? { journey: input.journey } : {}, ...typeof input.scene === "string" ? { scene: input.scene } : {}, ...typeof input.view === "string" ? { view: input.view } : {}, shot: input.picture === true && !own });
        if (own) r.image = (await own.webContents.capturePage()).resize({ width: 1200 }).toPNG().toString("base64");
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
    if (!b) return;
    const now = Date.now();
    for (const e of Array.isArray(body.events) ? body.events : []) {
      b = applyEvent(b, e, now);
      if (e.kind === "busy" && e.on) b = { ...b, feedback: b.feedback.map((f) => f.state === "sent" ? { ...f, state: "seen" } : f) };
      if (e.kind === "busy" && !e.on) b = deliver(b, b.feedback.filter((f) => f.state === "queued"), false);
    }
    save(b);
  },
  knows: (session2) => !!boardFor(session2),
  listening(session2) {
    const b = boardFor(session2);
    if (b && !b.live) save({ ...b, live: true });
  }
};
var MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png" };
var APP_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; frame-src diorama:; connect-src 'none'; base-uri 'none'; form-action 'none'";
var SCENE_CSP = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
var SCENE_HEAD = `<meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;color:var(--ink);font-family:var(--body,system-ui,sans-serif)}h1,h2,h3{font-family:var(--display,inherit)}</style><script>addEventListener('error',e=>parent.postMessage({diorama:'error',text:String(e.message)},'*'));addEventListener('unhandledrejection',e=>parent.postMessage({diorama:'error',text:String(e.reason)},'*'));addEventListener('message',e=>{const d=e.data||{};if(d.diorama==='look')for(const k in d.vars)document.documentElement.style.setProperty(k,d.vars[k]);if(d.diorama==='step')dispatchEvent(new CustomEvent('step',{detail:d.step}))});addEventListener('load',()=>parent.postMessage({diorama:'ready'},'*'))</script>`;
var FONT_FILES = { overpass: "overpass", hanken: "hanken-grotesk", bricolage: "bricolage-grotesque", newsreader: "newsreader", alegreya: "alegreya-sans", youngserif: "young-serif", fell: "im-fell-english", gaegu: "gaegu", fredoka: "fredoka" };
var fontCss = /* @__PURE__ */ new Map();
function fontsFor(look2) {
  return [.../* @__PURE__ */ new Set([look2.type.display, look2.type.body])].map((key) => {
    const known = fontCss.get(key);
    if (known !== void 0) return known;
    const dir = import_node_path5.default.join(__dirname, "renderer", "assets"), name = FONT_FILES[key];
    const css = !name || !(0, import_node_fs4.existsSync)(dir) ? "" : (0, import_node_fs4.readdirSync)(dir).filter((f) => f.startsWith(`${name}-latin-`) && /-latin-(wght|\d+)-normal-[^.]+\.woff2$/.test(f)).map((f) => `@font-face{font-family:${FONTS[key]};font-weight:${/-latin-(\d+)-/.exec(f)?.[1] ?? "100 900"};src:url(data:font/woff2;base64,${(0, import_node_fs4.readFileSync)(import_node_path5.default.join(dir, f)).toString("base64")}) format('woff2')}`).join("");
    fontCss.set(key, css);
    return css;
  }).join("");
}
function serve() {
  const root = import_node_path5.default.join(__dirname, "renderer");
  import_electron3.protocol.handle("diorama", async (req) => {
    const url = new URL(req.url);
    if (url.host === "scene") {
      const [, board, kind, id] = url.pathname.split("/").map(decodeURIComponent);
      const of = getBoard(board), scene = kind === "s" ? of?.scenes[id ?? ""] : void 0;
      const html = scene?.kind === "handmade" ? scene.html : kind === "p" ? stage.panels.find((p) => p.id === id)?.html : void 0;
      return html === void 0 ? new Response("", { status: 404 }) : new Response(`<!doctype html>${SCENE_HEAD}<style>${of ? fontsFor(of.look) : ""}</style>${html}`, { headers: { "content-type": "text/html", "content-security-policy": SCENE_CSP } });
    }
    const file = import_node_path5.default.normalize(import_node_path5.default.join(root, url.pathname));
    if (url.host !== "app" || !file.startsWith(root + import_node_path5.default.sep) || !(0, import_node_fs4.existsSync)(file)) return new Response("", { status: 404 });
    const res = await import_electron3.net.fetch((0, import_node_url.pathToFileURL)(file).toString());
    return new Response(res.body, { headers: { "content-type": MIME[import_node_path5.default.extname(file)] ?? "application/octet-stream", "content-security-policy": APP_CSP } });
  });
}
if (!import_electron3.app.requestSingleInstanceLock()) import_electron3.app.quit();
else {
  import_electron3.app.on("second-instance", () => open(true));
  void import_electron3.app.whenReady().then(async () => {
    register();
    sealSession();
    serve();
    loadBoards(import_node_path5.default.join(__dirname, "examples"));
    import_electron3.ipcMain.handle("snapshot", () => snapshot());
    import_electron3.ipcMain.on("act", (e, a) => {
      if (e.sender === theWindow()?.webContents) act(a);
    });
    const stop = await startServer(handlers);
    import_electron3.app.on("will-quit", () => {
      flushBoards();
      stop();
    });
    const first = process.env.DIORAMA_BOARD ?? shelf()[0]?.id;
    if (first) current = first;
    if (!process.argv.includes("--quiet")) open(true);
  });
  import_electron3.app.on("window-all-closed", () => import_electron3.app.quit());
  import_electron3.app.on("browser-window-created", (_e, w) => w.on("closed", () => {
    if (!theWindow() && checker && !checker.isDestroyed() && w !== checker) checker.destroy();
  }));
}
