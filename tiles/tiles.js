/* Two states: a heap you can throw about, and a wall where everything fits exactly. */
const { World, Vec2, Box, Edge, MouseJoint } = window.planck;
const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;
const floor = $("#floor");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const M = 60; // pixels to a metre
const LOOSE = 0.64; // tiles are smaller while they are loose, or the heap would fill the room

/* ---------- the wall: x, y, width, height in squares */
const WALLS = {
  wide: { cols: 12, rows: 6, at: {
    l0: [0, 0, 2, 2], l1: [2, 0, 2, 2], l2: [4, 0, 2, 2], l3: [6, 0, 2, 2], l4: [8, 0, 2, 2], face: [10, 0, 2, 2],
    viora: [0, 2, 2, 2], bash: [2, 2, 4, 2], enso: [6, 2, 2, 2], marginalia: [8, 2, 4, 2],
    klyvanta: [0, 4, 3, 2], scriptable: [3, 4, 2, 2], cards: [5, 4, 3, 2], email: [8, 4, 2, 1], resume: [10, 4, 2, 1], github: [8, 5, 2, 1], linkedin: [10, 5, 2, 1] } },
  tall: { cols: 6, rows: 9.7, at: {
    l0: [0, 0, 1.2, 1.3], l1: [1.2, 0, 1.2, 1.3], l2: [2.4, 0, 1.2, 1.3], l3: [3.6, 0, 1.2, 1.3], l4: [4.8, 0, 1.2, 1.3],
    viora: [0, 1.3, 2, 2], face: [2, 1.3, 2, 2], enso: [4, 1.3, 2, 2], bash: [0, 3.3, 4, 1.7], scriptable: [4, 3.3, 2, 1.7],
    cards: [0, 5, 3, 1.9], klyvanta: [3, 5, 3, 1.9], marginalia: [0, 6.9, 3.6, 2.8], email: [3.6, 6.9, 2.4, 0.7], resume: [3.6, 7.6, 2.4, 0.7], github: [3.6, 8.3, 2.4, 0.7], linkedin: [3.6, 9, 2.4, 0.7] } },
};
const tiles = [...document.querySelectorAll(".tile")].map((el) => ({ el, id: el.dataset.tile, x: 0, y: 0, a: 0, k: LOOSE, vx: 0, vy: 0, va: 0, vk: 0, w: 1, h: 1, hx: 0, hy: 0, wait: 0, body: null, drag: null }));
let W = 0;
let H = 0;
let tidy = false;
let world = null;
let ground = null;
let lid = false;

function measure() {
  W = innerWidth;
  H = innerHeight - $("#bar").offsetHeight;
  const wall = WALLS[W / H > 1 ? "wide" : "tall"];
  const pad = W < 700 ? 12 : 20;
  const gap = W < 700 ? 9 : 14;
  // Squares may stretch a little so the wall reaches every edge.
  let ux = (W - pad * 2 + gap) / wall.cols;
  let uy = (H - pad * 2 + gap - 6) / wall.rows;
  if (ux > uy * 1.3) ux = uy * 1.3;
  if (uy > ux * 1.25) uy = ux * 1.25;
  const left = (W - ux * wall.cols + gap) / 2;
  const top = (H - uy * wall.rows + gap - 6) / 2;
  for (const t of tiles) {
    const [x, y, w, h] = wall.at[t.id];
    t.w = w * ux - gap;
    t.h = h * uy - gap;
    t.hx = left + x * ux + t.w / 2;
    t.hy = top + y * uy + t.h / 2;
    t.el.style.width = `${t.w}px`;
    t.el.style.height = `${t.h}px`;
    t.el.style.setProperty("--s", Math.min(t.w, t.h).toFixed(1));
  }
}

/* ---------- the heap */
function room() {
  world = new World({ gravity: new Vec2(0, 26), allowSleep: true });
  lid = false;
  ground = world.createBody();
  const w = W / M;
  const h = H / M;
  for (const [a, b] of [[[-9, h], [w + 9, h]], [[0, -60], [0, h + 1]], [[w, -60], [w, h + 1]], [[-9, -60], [w + 9, -60]]]) ground.createFixture(new Edge(new Vec2(...a), new Vec2(...b)), { friction: 0.7, restitution: 0.1 });
}
function loosen(t) {
  t.body = world.createBody({ type: "dynamic", position: new Vec2(t.x / M, t.y / M), angle: t.a, angularDamping: 0.4, linearDamping: 0.05, bullet: true });
  t.body.createFixture(new Box((t.w * LOOSE) / 2 / M, (t.h * LOOSE) / 2 / M), { density: 1, friction: 0.55, restitution: 0.22 });
}
function tip() {
  tidy = false;
  room();
  for (const t of tiles) {
    loosen(t);
    t.body.setLinearVelocity(new Vec2((Math.random() - 0.5) * 9, -3 - Math.random() * 7));
    t.body.setAngularVelocity((Math.random() - 0.5) * 7);
  }
}
function stack() {
  tidy = true;
  drop();
  const order = [...tiles].sort((a, b) => a.hy - b.hy || a.hx - b.hx);
  order.forEach((t, i) => {
    const v = t.body?.getLinearVelocity();
    Object.assign(t, { body: null, wait: i * 0.028, vx: v ? v.x * M : 0, vy: v ? v.y * M : 0, va: 0, a: Math.atan2(Math.sin(t.a), Math.cos(t.a)) });
  });
  world = null;
}

/* ---------- motion */
let running = false;
let last = 0;
function put(t) {
  t.el.style.transform = `translate(${(t.x - t.w / 2).toFixed(2)}px, ${(t.y - t.h / 2).toFixed(2)}px) rotate(${t.a.toFixed(4)}rad) scale(${t.k.toFixed(4)})`;
  // The light stays where it is while the tile turns.
  const deep = 7 / t.k;
  const [x, y] = [deep * 0.55, deep];
  const c = Math.cos(-t.a);
  const s = Math.sin(-t.a);
  t.el.style.setProperty("--sx", (x * c - y * s).toFixed(2));
  t.el.style.setProperty("--sy", (x * s + y * c).toFixed(2));
}
let owed = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  let busy = false;
  if (world) {
    if (!lid && tiles.every((t) => t.y > Math.hypot(t.w, t.h) * LOOSE * 0.5)) { // once everything is in, nothing flies out
      ground.createFixture(new Edge(new Vec2(-9, 0), new Vec2(W / M + 9, 0)), { friction: 0.4, restitution: 0.2 });
      lid = true;
    }
    for (owed += dt; owed >= 1 / 120; owed -= 1 / 120) world.step(1 / 120, 8, 3);
  }
  for (const t of tiles) {
    if (t.body) {
      if (t.body.isAwake()) busy = true;
      const p = t.body.getPosition();
      t.x = p.x * M;
      t.y = p.y * M;
      t.a = t.body.getAngle();
    }
    const kGoal = tidy ? 1 : LOOSE;
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      if (t.wait > 0) { t.wait -= h; continue; }
      t.vk += ((kGoal - t.k) * 190 - t.vk * 20) * h;
      t.k += t.vk * h;
      if (t.body) continue;
      const [gx, gy] = t.drag ? [t.drag.x, t.drag.y] : [t.hx, t.hy];
      t.vx += ((gx - t.x) * 190 - t.vx * 21) * h;
      t.vy += ((gy - t.y) * 190 - t.vy * 21) * h;
      t.va += ((t.drag ? Math.max(-0.2, Math.min(0.2, t.vx * 0.0003)) : 0) - t.a) * 210 * h - t.va * 19 * h;
      t.x += t.vx * h;
      t.y += t.vy * h;
      t.a += t.va * h;
    }
    const off = Math.abs(kGoal - t.k) * 200 + (t.body ? 0 : Math.abs(t.hx - t.x) + Math.abs(t.hy - t.y) + Math.abs(t.a) * 100 + (Math.abs(t.vx) + Math.abs(t.vy)) * 0.05);
    if (off > 0.3 || t.wait > 0) busy = true;
    else if (!t.body) Object.assign(t, { x: t.hx, y: t.hy, a: 0, k: 1, vx: 0, vy: 0, va: 0, vk: 0 });
    put(t);
  }
  running = busy || Boolean(held);
  if (running) requestAnimationFrame(frame);
}
function wake() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

/* ---------- picking up and throwing */
let held = null;
let moved = false;
let top = 1;
floor.addEventListener("pointerdown", (e) => {
  const el = e.target.closest(".tile");
  if (!el || e.button || held) return;
  const t = tiles.find((v) => v.el === el);
  held = { t, id: e.pointerId, x0: e.clientX, y0: e.clientY, joint: null, trail: [[e.clientX, e.clientY, performance.now()]] };
  moved = false;
  if (t.body) {
    const p = new Vec2(e.clientX / M, e.clientY / M);
    held.joint = world.createJoint(new MouseJoint({ maxForce: 900 * t.body.getMass(), frequencyHz: 7, dampingRatio: 0.8 }, ground, t.body, p));
    t.body.setAwake(true);
  } else held.off = [t.x - e.clientX, t.y - e.clientY];
  wake();
});
addEventListener("pointermove", (e) => {
  if (!held || e.pointerId !== held.id) return;
  held.trail.push([e.clientX, e.clientY, performance.now()]);
  if (held.trail.length > 40) held.trail.shift();
  if (!moved && Math.hypot(e.clientX - held.x0, e.clientY - held.y0) > 7) {
    moved = true;
    held.t.el.style.zIndex = ++top;
    held.t.el.classList.add("held");
  }
  const x = Math.max(4, Math.min(W - 4, e.clientX));
  const y = Math.max(4, Math.min(H - 4, e.clientY));
  if (held.joint) held.joint.setTarget(new Vec2(x / M, y / M));
  else if (moved) held.t.drag = { x: x + held.off[0], y: y + held.off[1] };
  wake();
});
function drop() {
  if (!held) return;
  const { t, joint, trail } = held;
  if (joint && world) {
    world.destroyJoint(joint);
    const now = performance.now();
    const [x1, y1] = trail.at(-1);
    const [x0, y0, t0] = trail.find((p) => now - p[2] < 90) || trail.at(-1);
    const time = Math.max(now - t0, 16) / 1000;
    const v = new Vec2((x1 - x0) / time / M, (y1 - y0) / time / M);
    const most = 34; // a hard throw, but not through the wall
    if (moved && v.length() > 3) { t.body.setLinearVelocity(v.length() > most ? Vec2.mul(most / v.length(), v) : v); t.body.setAwake(true); }
  }
  t.drag = null;
  t.el.classList.remove("held");
  held = null;
}
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => { if (held && e.pointerId === held.id) { drop(); wake(); } });
floor.addEventListener("dragstart", (e) => e.preventDefault());
floor.addEventListener("click", (e) => {
  const el = e.target.closest(".tile");
  if (moved && e.detail) { e.preventDefault(); moved = false; return; }
  if (!el?.dataset.open || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  open(tiles.find((v) => v.el === el));
});

/* ---------- a tile turns over and becomes its card */
const card = $("#card");
let out = null;
function pose(t) { // the card, shrunk onto its tile
  const r = card.getBoundingClientRect();
  const s = Math.min(t.w, t.h) * t.k;
  return `translate(${t.x - (r.left + r.width / 2)}px, ${t.y - (r.top + r.height / 2)}px) perspective(1400px) rotate(${t.a}rad) rotateY(-180deg) scale(${s / r.width}, ${s / r.height})`;
}
function open(t) {
  const article = $(`#c-${t.el.dataset.open}`);
  $("#inside").replaceChildren(article.cloneNode(true));
  $("#inside img").loading = "eager";
  for (const v of ["--bg", "--fg"]) card.style.setProperty(v, article.style.getPropertyValue(v));
  card.style.background = article.style.getPropertyValue("--bg");
  card.showModal();
  card.scrollTop = 0;
  out = t;
  if (still.matches) return;
  t.el.classList.add("away");
  card.animate([{ transform: pose(t) }, { transform: "perspective(1400px) rotateY(0deg)" }], { duration: 520, easing: "cubic-bezier(.2, .9, .25, 1)" });
}
let closing = false;
function shut() {
  if (!card.open || closing) return;
  const t = out;
  const end = () => { card.close(); t.el.classList.remove("away"); closing = false; };
  if (still.matches) { end(); return; }
  closing = true;
  card.animate([{ transform: "perspective(1400px) rotateY(0deg)" }, { transform: pose(t) }], { duration: 300, easing: "cubic-bezier(.5, 0, .8, .4)" }).finished.then(end, end);
}
$("#shut").addEventListener("click", shut);
card.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
card.addEventListener("click", (e) => { if (e.target === card) shut(); });

/* ---------- tidy, tip */
const button = $("#tidy");
button.addEventListener("click", () => {
  if (tidy) tip();
  else stack();
  button.textContent = tidy ? "Tip them out" : "Tidy up";
  wake();
});

/* ---------- the clock keeps time */
const hands = ["#hh", "#mm", "#ss"].map((s) => $(s));
function tick() {
  const d = new Date();
  const m = d.getMinutes() + d.getSeconds() / 60;
  [((d.getHours() % 12) + m / 60) * 30, m * 6, d.getSeconds() * 6].forEach((a, i) => hands[i].setAttribute("transform", `rotate(${a} 100 100)`));
}
tick();
setInterval(() => { if (!document.hidden) tick(); }, 1000);

/* ---------- start: poured in from above, letters last so they land on top */
root.classList.add("js");
measure();
if (still.matches) {
  tidy = true;
  button.textContent = "Tip them out";
  for (const t of tiles) { Object.assign(t, { x: t.hx, y: t.hy, k: 1 }); put(t); }
} else {
  room();
  const pour = [...tiles.filter((t) => !t.el.matches(".letter")), ...tiles.filter((t) => t.el.matches(".letter"))];
  const across = W < 700 ? 2 : 4;
  let row = -H * 0.1;
  pour.forEach((t, i) => {
    const letter = t.el.matches(".letter");
    const n = letter ? i - (pour.length - 5) : i % across;
    const of = letter ? 5 : across;
    if (!letter && i && n === 0) row -= WALL();
    if (letter && n === 0) row -= WALL() * 1.6;
    t.x = Math.max(60, Math.min(W - 60, ((n + 0.5) / of) * W * (letter ? 0.8 : 1) + (letter ? W * 0.1 : (Math.random() - 0.5) * W * 0.08)));
    t.y = row;
    t.a = letter ? (Math.random() - 0.5) * 0.25 : (Math.random() - 0.5) * 1.6;
    loosen(t);
    t.body.setLinearVelocity(new Vec2(0, 6));
    put(t);
  });
}
function WALL() { return Math.max(...tiles.map((t) => Math.min(t.w, t.h))) * LOOSE * 1.7; }
wake();

let was = [innerWidth, innerHeight];
addEventListener("resize", () => {
  if (innerWidth === was[0] && innerHeight === was[1]) return;
  was = [innerWidth, innerHeight];
  drop();
  measure();
  if (!tidy) {
    room();
    for (const t of tiles) { t.x = Math.max(t.w / 2, Math.min(W - t.w / 2, t.x)); t.y = Math.min(H - t.h / 2, t.y); loosen(t); }
  }
  wake();
});
