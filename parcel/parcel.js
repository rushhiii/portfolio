/* A parcel. The string is a real chain of points: cut it anywhere, it lets go, and the paper opens. */
const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
root.classList.add("js");
const book = $("#book");
const entries = [...document.querySelectorAll(".entry")].map((el, i) => ({ el, photo: $(".photo", el), note: $(".note", el), kind: [...el.classList].filter((c) => c !== "entry").join(" "), i }));
entries.forEach((e) => {
  $("img", e.photo).loading = "eager";
  e.photo.querySelectorAll("path").forEach((p, i) => p.style.setProperty("--i", i));
});
const canvas = $("#string");
const ctx = canvas.getContext("2d");
const shears = $("#scissors");
const blades = shears.querySelectorAll("img");
let W = 0;
let H = 0;
let tall = false;
let P = { x: 0, y: 0, w: 0, h: 0 };
let untied = false;

/* ---------- sizes */
function lay() {
  W = innerWidth;
  H = innerHeight;
  tall = W / H < 0.95;
  root.classList.toggle("tall", tall);
  root.classList.toggle("short", tall ? H < 660 : H < 560);
  const room = H - 62;
  const shape = !tall && H < 560 ? 2.3 : 1.62;
  let w = tall ? Math.min(W - 36, 620) : Math.min(W * 0.86, (room - 22) * shape);
  let h = tall ? Math.min(room - 26, w * 1.75) : w / shape;
  P = { x: (W - w) / 2, y: 12 + (room - 12 - h) / 2, w, h };
  const set = (k, v) => root.style.setProperty(k, `${v}px`);
  set("--px", P.x); set("--py", P.y); set("--pw", w); set("--ph", h);
  set("--bw", w * (tall ? 0.94 : 0.95)); set("--bh", h * 0.95);
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * d);
  canvas.height = Math.round(H * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

/* ---------- the string: four runs from the knot to the edges, two loops, two tails */
let ropes = [];
let knot = null;
let thick = 7;
function tie() {
  const cx = P.x + P.w / 2;
  const cy = P.y + P.h * (tall ? 0.5 : 0.47);
  const k = clamp(P.w / 960, 0.56, 1.7);
  thick = 8.5 * clamp(k * 1.1, 0.75, 1.6);
  const point = (x, y) => ({ x, y, px: x, py: y, rx: x - cx, ry: y - cy, hx: x, hy: y });
  knot = point(cx, cy);
  const line = (f, n, kind) => {
    const pts = [knot];
    for (let i = 1; i <= n; i++) { const [x, y] = f(i / n); pts.push(point(cx + x, cy + y)); }
    const gaps = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
    return { pts, gaps, kind, from: 0 };
  };
  const run = (dx, dy) => line((t) => [dx * t + Math.sin(t * 9) * (dy ? 1.2 : 0), dy * t + Math.sin(t * 7) * (dx ? 1.2 : 0)], Math.max(8, Math.round(Math.hypot(dx, dy) / 15)), "run");
  const loop = (s) => line((t) => {
    const r = 104 * k * Math.sin(Math.PI * t) ** 0.8;
    const a = -0.42 + (t - 0.5) * 1.15;
    return [s * r * Math.cos(a), r * Math.sin(a)];
  }, 18, "loop");
  const tail = (s) => line((t) => [s * (70 * t + 14 * Math.sin(t * 4)) * k, (88 * t * t + 22 * t) * k], 9, "tail");
  ropes = [run(P.x - cx, 0), run(P.x + P.w - cx, 0), run(0, P.y - cy), run(0, P.y + P.h - cy), tail(-1), tail(1), loop(-1), loop(1)];
}
const free = { on: false, t: 0, away: null };
function step(h) {
  const every = new Set(ropes.flatMap((r) => r.pts));
  if (free.on) free.t += h;
  const pull = free.on ? clamp((free.t - 0.42) / 0.5, 0, 1) : 0;
  for (const p of every) {
    let vx = (p.x - p.px) * (free.on ? 0.975 : 0.93);
    let vy = (p.y - p.py) * (free.on ? 0.975 : 0.93);
    if (!free.on) { vx += (p.hx - p.x) * 90 * h * h; vy += (p.hy - p.y) * 90 * h * h; }
    p.px = p.x;
    p.py = p.y;
    p.x += vx;
    p.y += vy;
  }
  if (free.on) {
    for (const r of ropes) {
      if (r.loose) for (const p of r.pts) { p.x += r.loose[0] * pull * 1500 * h * h; p.y += r.loose[1] * pull * 1500 * h * h; }
      else if (r.kind !== "run") for (const p of r.pts) { p.x += (knot.x + p.rx - p.x) * 14 * h; p.y += (knot.y + p.ry - p.y) * 14 * h; }
    }
    knot.x += pull * W * 2.1 * h * pull; // someone draws it off the desk
    knot.y += pull * H * 1.5 * h * pull;
  }
  for (let n = 0; n < 6; n++) for (const r of ropes) {
    for (let i = 0; i < r.gaps.length; i++) {
      const a = r.pts[i];
      const b = r.pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = (d - r.gaps[i]) / d;
      if (free.on && f < 0) continue; // string pulls, it does not push
      const wa = a === knot ? 0 : b.pin ? 1 : 0.5;
      a.x += dx * f * wa; a.y += dy * f * wa;
      b.x -= dx * f * (b.pin ? 0 : 1 - wa); b.y -= dy * f * (b.pin ? 0 : 1 - wa);
    }
  }
}
function twine(pts) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    ctx.lineTo(pts.at(-1).x, pts.at(-1).y);
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.save();
  ctx.translate(2.5, 5);
  for (const [w, a] of [[1.7, 0.1], [1.25, 0.14], [0.8, 0.18]]) { path(); ctx.lineWidth = thick * w; ctx.strokeStyle = `rgba(40,22,8,${a})`; ctx.stroke(); }
  ctx.restore();
  path(); ctx.lineWidth = thick; ctx.strokeStyle = "#8d7f69"; ctx.stroke();
  path(); ctx.lineWidth = thick * 0.82; ctx.strokeStyle = "#f3ebda"; ctx.stroke();
  // the red strand comes round again and again
  ctx.beginPath();
  const each = thick * 1.25;
  let left = each / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
    let s = left;
    for (; s < d; s += each) {
      const x = a.x + ux * s;
      const y = a.y + uy * s;
      const q = thick * 0.36;
      ctx.moveTo(x - ux * q - uy * q, y - uy * q + ux * q);
      ctx.lineTo(x + ux * q + uy * q, y + uy * q - ux * q);
    }
    left = s - d;
  }
  ctx.lineCap = "butt";
  ctx.lineWidth = thick * 0.42;
  ctx.strokeStyle = "#b3261e";
  ctx.stroke();
}
function show() {
  ctx.clearRect(0, 0, W, H);
  if (!ropes.length) return;
  for (const r of ropes) twine(r.pts);
  const s = thick * 1.15;
  ctx.save();
  ctx.translate(knot.x, knot.y);
  const wrap = [-0.5, 0.45].map((o) => [{ x: -s + o * s, y: -s * 0.85 }, { x: o * s * 1.1, y: 0 }, { x: s + o * s, y: s * 0.85 }]);
  wrap.forEach(twine);
  ctx.restore();
}

/* ---------- cutting */
function near(x, y) {
  let best = null;
  for (const r of ropes) for (let i = 2; i < r.pts.length - 1; i++) {
    const d = Math.hypot(r.pts[i].x - x, r.pts[i].y - y);
    if (r.kind === "run" && (!best || d < best.d)) best = { r, i, d };
  }
  return best;
}
function crossed(a, b) {
  const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  for (const r of ropes) if (r.kind === "run") for (let i = 1; i < r.pts.length - 1; i++) {
    const [c, d] = [r.pts[i], r.pts[i + 1]];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return { r, i: Math.max(2, i), d: 0 };
  }
  return null;
}
function snip({ r, i }) {
  if (free.on || untied) return;
  shut();
  free.on = true;
  free.t = 0;
  const end = r.pts.at(-1);
  const out = [end.x - knot.x, end.y - knot.y];
  const far = Math.hypot(...out) || 1;
  const u = [out[0] / far, out[1] / far];
  ropes.push({ pts: r.pts.slice(i + 1), gaps: r.gaps.slice(i + 1), kind: "bit", loose: u });
  const kept = r.pts.slice(0, i + 1);
  Object.assign(r, { pts: kept, gaps: r.gaps.slice(0, i) });
  // The tension goes out of it: both ends jump back and curl.
  kept.forEach((p, n) => { const f = n / kept.length; p.px = p.x + u[0] * 9 * f - u[1] * 6 * f; p.py = p.y + u[1] * 9 * f + u[0] * 6 * f; });
  ropes.at(-1).pts.forEach((p, n, all) => { const f = 1 - n / all.length; p.px = p.x - u[0] * 8 * f - u[1] * 5 * f; p.py = p.y - u[1] * 8 * f + u[0] * 5 * f; });
  wake();
}

/* ---------- the scissors: in the hand on a laptop, on the paper on a phone */
const hand = { x: 0, y: 0, a: -38, gx: 0, gy: 0, ga: -38, open: 15, go: 15 };
function shut() { hand.go = 0; setTimeout(() => { hand.go = 15; wake(); }, 170); }
function park() {
  hand.gx = P.x + P.w * (tall ? 0.77 : 0.2);
  hand.gy = P.y + P.h * (tall ? 0.62 : 0.24);
  hand.ga = tall ? -24 : 104;
}
function cutHere(at) { // bring the scissors to the string, then close them
  if (free.on || untied) return;
  if (still.matches) { finish(); return; }
  const p = at.r.pts[at.i];
  hand.gx = p.x;
  hand.gy = p.y;
  wake();
  setTimeout(() => snip(at), 330);
}
let last = null;
addEventListener("pointermove", (e) => {
  if (untied || free.on) return;
  const now = { x: e.clientX, y: e.clientY };
  if (e.pointerType === "mouse" || last) { hand.gx = now.x; hand.gy = now.y; hand.ga = tall ? -30 : -38; }
  for (const p of ropes.flatMap((r) => r.pts)) { // brushing past makes it hum
    const d = Math.hypot(p.x - now.x, p.y - now.y);
    if (d < 34 && p !== knot) { p.px -= clamp(e.movementX || 0, -12, 12) * 0.05 * (1 - d / 34); p.py -= clamp(e.movementY || 0, -12, 12) * 0.05 * (1 - d / 34); }
  }
  if (last) { const c = crossed(last, now); if (c) { hand.x = hand.gx; hand.y = hand.gy; snip(c); last = null; } else last = now; }
  wake();
});
const desk = $("#desk");
desk.addEventListener("pointerdown", (e) => {
  if (untied || e.button || e.target.closest("#bar")) return;
  last = { x: e.clientX, y: e.clientY };
  const n = near(last.x, last.y);
  if (n && n.d < 26) { last = null; cutHere(n); } else { shut(); wake(); }
});
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => { last = null; });
$("#parcel").addEventListener("touchmove", (e) => { if (!untied) e.preventDefault(); }, { passive: false });
$("#cut").addEventListener("click", () => cutHere({ r: ropes[1], i: Math.round(ropes[1].pts.length * 0.42) }));

/* ---------- the file */
let leaves = [];
let sides = []; // which faces belong to which spread
let at = 0;
function bind() {
  leaves.forEach((l) => l.el.remove());
  document.querySelectorAll("#book > .page").forEach((p) => p.remove());
  leaves = [];
  sides = entries.map(() => []);
  const page = (cls, e, parts) => {
    const el = document.createElement("div");
    el.className = `page ${cls}`;
    if (e) {
      const kind = document.createElement("div");
      kind.className = `${e.kind} ${e.i % 2 ? "tape" : "clip"}`;
      kind.style.setProperty("--tilt", `${[-1.6, 1.2, -0.8, 1.9][e.i % 4]}deg`);
      parts.forEach((p) => kind.append(e[p]));
      el.append(kind);
      sides[e.i].push(el);
    }
    return el;
  };
  const end = entries.length - 1;
  if (tall) book.append(page("r", entries[end], ["photo", "note"]));
  else book.append(page("l", entries[0], ["photo"]), page("r", entries[end], ["note"]));
  for (let j = end - 1; j >= 0; j--) {
    const el = document.createElement("div");
    el.className = "leaf";
    el.append(page("front", entries[j], tall ? ["photo", "note"] : ["note"]), page("back", tall ? null : entries[j + 1], ["photo"]));
    book.append(el);
    leaves[j] = { el, front: el.firstChild, back: el.lastChild, t: 0, v: 0, goal: 0 };
  }
  leaves.forEach((l, j) => { l.t = l.goal = j < at ? 1 : 0; });
  mark();
}
function mark() {
  sides.forEach((faces, i) => faces.forEach((f) => { f.inert = i !== at || !untied; f.classList.toggle("seen", i === at && untied); }));
  $("#where").textContent = `${at + 1} of ${entries.length}`;
  $("#prev").disabled = at === 0;
  $("#next").disabled = at === entries.length - 1;
}
function turn(to) {
  to = clamp(to, 0, entries.length - 1);
  at = to;
  leaves.forEach((l, j) => { l.goal = j < at ? 1 : 0; if (still.matches) l.t = l.goal; });
  mark();
  wake();
}
function pose() {
  leaves.forEach((l, j) => {
    const t = clamp(l.t, 0, 1);
    l.el.style.transform = tall ? `rotateX(${t * 180}deg)` : `rotateY(${t * -180}deg)`;
    l.el.style.zIndex = t > 0.5 ? 10 + j : 40 - j;
    // Only the open pages and whatever is turning are drawn. Sides are swapped by hand: Safari can show a page's back through its front.
    const under = (t === 1 && leaves[j + 1]?.t === 1) || (t === 0 && leaves[j - 1]?.t === 0) || (tall && t > 0.98);
    l.front.style.visibility = !under && t <= 0.5 ? "visible" : "hidden";
    l.back.style.visibility = !under && t > 0.5 ? "visible" : "hidden";
    l.el.style.setProperty("--dim", (Math.sin(t * Math.PI) * 0.26).toFixed(3));
  });
}
const grab = { on: false };
book.addEventListener("pointerdown", (e) => {
  if (!untied || e.button || e.target.closest("a")) return;
  const r = book.getBoundingClientRect();
  const fwd = tall ? true : e.clientX > r.left + r.width / 2;
  Object.assign(grab, { on: true, x: e.clientX, y: e.clientY, r, leaf: null, dir: fwd ? 1 : -1, id: e.pointerId, far: 0 });
});
addEventListener("pointermove", (e) => {
  if (!grab.on || e.pointerId !== grab.id) return;
  const dx = e.clientX - grab.x;
  grab.far = Math.max(grab.far, Math.abs(dx));
  if (!grab.leaf && Math.abs(dx) > 9) {
    grab.dir = tall ? (dx < 0 ? 1 : -1) : grab.dir;
    grab.leaf = leaves[grab.dir > 0 ? at : at - 1] || null;
    if (!grab.leaf) { grab.on = false; return; }
  }
  if (!grab.leaf) return;
  const way = clamp((-dx * grab.dir) / (grab.r.width * (tall ? 0.8 : 0.92)), 0, 1);
  grab.way = way;
  grab.leaf.goal = grab.dir > 0 ? way : 1 - way;
  wake();
});
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, (e) => {
  if (!grab.on || e.pointerId !== grab.id) return;
  grab.on = false;
  if (grab.leaf) turn(at + (grab.way > 0.18 && t === "pointerup" ? grab.dir : 0));
});
$("#next").addEventListener("click", () => turn(at + 1));
$("#prev").addEventListener("click", () => turn(at - 1));
addEventListener("keydown", (e) => {
  if (!untied) return;
  if (e.key === "ArrowRight") turn(at + 1);
  if (e.key === "ArrowLeft") turn(at - 1);
});

/* ---------- one loop, asleep when nothing moves */
let running = false;
let then = 0;
let owed = 0;
function frame(now) {
  const dt = Math.min((now - then) / 1000, 0.05);
  then = now;
  let busy = false;
  if (!untied) {
    owed += dt;
    for (; owed >= 1 / 120; owed -= 1 / 120) step(1 / 120);
    show();
    const e = 1 - Math.exp(-dt * 16);
    hand.x += (hand.gx - hand.x) * e;
    hand.y += (hand.gy - hand.y) * e;
    hand.a += (hand.ga - hand.a) * e;
    hand.open += (hand.go - hand.open) * (1 - Math.exp(-dt * 34));
    shears.style.transform = `translate(${hand.x}px, ${hand.y}px) rotate(${hand.a}deg) scale(${tall ? 1 : clamp(P.w / 1015, 1, 1.6)})`;
    blades[0].style.transform = `rotate(${hand.open}deg)`;
    blades[1].style.transform = `rotate(${-hand.open}deg) scaleX(-1)`;
    if (free.on || Math.abs(hand.gx - hand.x) + Math.abs(hand.gy - hand.y) + Math.abs(hand.go - hand.open) > 0.15) busy = true;
    if (ropes.some((r) => r.pts.some((p) => Math.abs(p.x - p.px) + Math.abs(p.y - p.py) > 0.012))) busy = true;
    if (free.on && free.t > 1.12) { finish(); busy = true; }
  }
  for (const l of leaves) {
    for (let t = dt; t > 0; t -= 1 / 240) {
      const h = Math.min(t, 1 / 240);
      l.v += ((l.goal - l.t) * 70 - l.v * 15) * h;
      l.t += l.v * h;
    }
    if (Math.abs(l.goal - l.t) + Math.abs(l.v) * 0.1 > 0.0008) busy = true;
    else { l.t = l.goal; l.v = 0; }
  }
  pose();
  running = busy;
  if (busy) requestAnimationFrame(frame);
}
function wake() {
  if (running) return;
  running = true;
  then = performance.now();
  requestAnimationFrame(frame);
}
function finish() {
  untied = true;
  free.on = false;
  ropes = [];
  show();
  root.classList.add("untied");
  setTimeout(() => { mark(); if (document.activeElement === document.body || document.activeElement === $("#cut")) $("#next").focus({ preventScroll: true, focusVisible: false }); }, still.matches ? 0 : 700);
  mark();
  wake();
}
$("#wrap").addEventListener("click", () => {
  untied = false;
  root.classList.remove("untied");
  turn(0);
  setTimeout(() => { if (!untied) { tie(); park(); wake(); } }, still.matches ? 0 : 1050);
  $("#cut").focus({ preventScroll: true, focusVisible: false });
});

function begin() {
  lay();
  if (!untied) { free.on = false; tie(); park(); }
  bind();
  pose();
  wake();
}
begin();
hand.x = W * 0.9;
hand.y = H + 160;
let was = [innerWidth, innerHeight];
addEventListener("resize", () => { if (innerWidth !== was[0] || innerHeight !== was[1]) { was = [innerWidth, innerHeight]; begin(); } });
