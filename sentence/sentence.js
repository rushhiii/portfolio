import { fit, set } from "./setter.js";
import { portraits } from "./portrait.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const page = $("#page");
const text = $("#text");
const portrait = $("#portrait");
const { alt, outline, ratio } = portraits[root.dataset.portrait];
for (const [when, words] of [["day", alt], ["night", ""]]) {
  const img = new Image();
  Object.assign(img, { className: when === "day" ? "day" : "dusk", alt: words, draggable: false, src: `/sentence/portraits/${root.dataset.portrait}/${when}.webp` });
  portrait.append(img);
}
const still = matchMedia("(prefers-reduced-motion: reduce)");
const wide = matchMedia("(min-width: 900px) and (min-aspect-ratio: 6/5)");

/* No zoom on touch screens. Safari ignores the viewport tag, so its pinch is cancelled here. */
if (matchMedia("(any-pointer: coarse)").matches) {
  for (const type of ["gesturestart", "gesturechange"]) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  document.addEventListener("touchmove", (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
}

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } },
};

/* ---------- night */
const night = $("#night");
const showNight = () => {
  const on = root.dataset.night === "on";
  night.setAttribute("aria-pressed", on);
  $('meta[name="theme-color"]').content = on ? "#250c13" : "#e2a898";
};
night.addEventListener("click", () => {
  root.dataset.night = root.dataset.night === "on" ? "off" : "on";
  store.set("sentence:night", root.dataset.night);
  showNight();
});
showNight();

/* ---------- break the sentence into loose words */
const words = [];
function loosen(node, group) {
  let word = null;
  const add = (piece) => {
    if (!word) {
      word = document.createElement("span");
      word.className = "word";
      if (group) word.dataset.group = group;
      words.push({ el: word, group, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, em: 0,
        pull: 150 + ((words.length * 37) % 50) }); // each word has its own weight, the same on every visit
    }
    word.append(piece);
  };
  const out = document.createDocumentFragment();
  const end = () => { if (word) out.append(word, " "); word = null; };
  for (const child of [...node.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) {
      child.data.split(/(\s+)/).forEach((bit) => {
        if (/^\s+$/.test(bit)) end();
        else if (bit) add(bit);
      });
    } else if (child.matches?.(".for-mouse, .ending")) {
      end();
      out.append(loosen(child, child.className));
    } else add(child);
  }
  end();
  return out;
}
const loose = loosen(text);
text.replaceChildren(loose);
const links = $$("#text a[data-open]");

/* ---------- what has been opened, remembered between visits */
const seen = new Set((store.get("sentence:seen") || "").split(",").filter((id) => links.some((a) => a.dataset.open === id)));
const markSeen = () => links.forEach((a) => a.classList.toggle("is-seen", seen.has(a.dataset.open)));
markSeen();

/* ---------- state */
let W = 0;
let H = 0;
let size = 0;
let leading;
let zoom = 1; // drawn size over set size, springs back to 1
let vzoom = 0;
let space = 0.22;
let running = false;
let last = 0;
let arrived = false;
let opened = null;
let held = null;
const face = { el: portrait, rows: outline, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, w: 0, h: 0, free: false };
let plate = null;

const shown = (w) => !w.group || (w.group === "for-mouse" ? wide.matches && !seenAll() : seenAll());
const seenAll = () => seen.size === links.length;

function measure() {
  text.style.fontSize = "100px";
  for (const w of words) w.em = w.el.getBoundingClientRect().width / 100;
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;white-space:pre;visibility:hidden";
  text.append(probe);
  probe.textContent = "n n";
  const both = probe.getBoundingClientRect().width;
  probe.textContent = "nn";
  space = (both - probe.getBoundingClientRect().width) / 100;
  probe.remove();
  text.style.fontSize = `${size || 40}px`;
}

/* ---------- setting */
function apply(result, live) {
  leading = result.leading;
  if (Math.abs(result.size - size) > 0.05) {
    zoom = size ? (zoom * size) / result.size : 1;
    size = result.size;
    text.style.fontSize = `${size}px`;
  }
  live.forEach((w, i) => { w.tx = result.places[i].x; w.ty = result.places[i].y; });
}

function shapes() {
  const list = [];
  if (arrived || !wide.matches) list.push({ x: face.x, y: face.y, w: face.w, h: face.h, rows: outline });
  if (plate) list.push(...plate.shapes(plate));
  return list;
}

/* grow: choose the best size again. Otherwise keep the size and only give way. */
function reset({ grow = true } = {}) {
  const live = words.filter(shown);
  const ems = live.map((w) => w.em);
  if (wide.matches) {
    const around = shapes();
    const kept = !grow && (set(ems, space, size, around, W, H, leading) || set(ems, space, size, around, W, H));
    const result = kept || fit(ems, space, around, W, H, 14, grow ? Math.min(W / 11, 150) : size);
    if (result) apply(result, live);
    return;
  }
  const me = shapes().slice(0, 1);
  const least = Math.min(Math.max(W / 11.2, 26), 62);
  const fixed = Math.max(least, fit(ems, space, me, W, H, 14, least * 1.22)?.size || 0); // fill a tall phone
  let result = set(ems, space, fixed, me, W, 1e5);
  if (plate) {
    const at = live.findIndex((w) => w.el.contains(plate.link));
    plate.x = (W - plate.w) / 2;
    plate.y = Math.max(result.places[at].y + result.lead * 1.25, face.y + face.h + 12);
    result = set(ems, space, fixed, [...me, { x: -1, y: plate.y, w: W + 2, h: plate.h + 14 }], W, 1e5);
  }
  apply(result, live);
  page.style.height = `${Math.max(result.bottom, face.y + face.h, plate ? plate.y + plate.h : 0) + 28}px`;
}

/* ---------- motion: every word is a small weight on a spring */
function settle() { // jump to the end
  for (const w of words) Object.assign(w, { x: w.tx, y: w.ty, vx: 0, vy: 0 });
  zoom = 1;
  vzoom = 0;
  if (!face.free) Object.assign(face, { x: face.tx, y: face.ty, vx: 0, vy: 0 });
}
function draw() {
  for (const w of words) w.el.style.transform = `translate(${w.x.toFixed(2)}px, ${w.y.toFixed(2)}px) scale(${zoom.toFixed(4)})`;
  portrait.style.transform = `translate(${face.x.toFixed(2)}px, ${face.y.toFixed(2)}px)`;
  if (plate) plate.el.style.transform = `translate(${plate.x.toFixed(2)}px, ${plate.y.toFixed(2)}px)`;
}
function spring(o, k, damp, dt) {
  o.vx += ((o.tx - o.x) * k - o.vx * damp) * dt;
  o.vy += ((o.ty - o.y) * k - o.vy * damp) * dt;
  o.x += o.vx * dt;
  o.y += o.vy * dt;
}
const busy = (o) => Math.abs(o.tx - o.x) + Math.abs(o.ty - o.y) > 0.12 || Math.abs(o.vx) + Math.abs(o.vy) > 3;

function frame(now) {
  const passed = Math.min((now - last) / 1000, 0.05);
  last = now;
  let moving = false;

  for (const o of [face, plate]) {
    if (!o || o === held?.thing) continue;
    if (o.free) { // thrown: slides, slows, stops at the edge
      const slow = Math.exp(-4.2 * passed);
      o.x += o.vx * passed;
      o.y += o.vy * passed;
      o.vx *= slow;
      o.vy *= slow;
      const kept = within(o, o.x, o.y);
      if (kept.x !== o.x) o.vx *= -0.25;
      if (kept.y !== o.y) o.vy *= -0.25;
      Object.assign(o, kept);
      if (Math.hypot(o.vx, o.vy) < 14) {
        Object.assign(o, { free: false, vx: 0, vy: 0, tx: o.x, ty: o.y });
        reset();
      } else reset({ grow: false });
      moving = true;
    } else if (o === face && busy(o)) {
      for (let t = passed; t > 0; t -= 1 / 120) spring(o, 60, 14, Math.min(t, 1 / 120));
      if (!busy(o)) Object.assign(o, { x: o.tx, y: o.ty, vx: 0, vy: 0 });
      reset({ grow: false });
      moving = true;
    }
  }

  for (let t = passed; t > 0; t -= 1 / 120) {
    const dt = Math.min(t, 1 / 120);
    for (const w of words) spring(w, w.pull, 21, dt);
    vzoom += ((1 - zoom) * 170 - vzoom * 25) * dt;
    zoom += vzoom * dt;
  }
  const loosely = words.some(busy) || Math.abs(1 - zoom) > 0.0008 || Math.abs(vzoom) > 0.01;
  if (!loosely) {
    for (const w of words) Object.assign(w, { x: w.tx, y: w.ty, vx: 0, vy: 0 });
    zoom = 1;
    vzoom = 0;
  }
  draw();
  running = moving || loosely || Boolean(held);
  if (running) requestAnimationFrame(frame);
  else root.classList.remove("is-moving");
}
function go() {
  if (still.matches) {
    if (!face.free && !held) { face.x = face.tx; face.y = face.ty; reset(); }
    settle();
    draw();
    return;
  }
  if (running) return;
  running = true;
  last = performance.now();
  root.classList.add("is-moving");
  requestAnimationFrame(frame);
}

/* ---------- picking pictures up */
function within(o, x, y) {
  const floor = o === face ? H + foot() - o.h : H - o.h;
  return { x: Math.min(Math.max(x, 0), W - o.w), y: Math.min(Math.max(y, 0), Math.max(floor, 0)) };
}
const foot = () => $("footer").offsetHeight;

function handle(el, thingOf) {
  el.addEventListener("pointerdown", (e) => {
    if (!wide.matches || e.button !== 0 || e.target.closest("a")) return;
    const thing = thingOf();
    if (!thing) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add("is-held");
    held = { thing, id: e.pointerId, dx: e.clientX - thing.x, dy: e.clientY - thing.y, trail: [] };
    Object.assign(thing, { free: false, vx: 0, vy: 0 });
    go();
  });
  el.addEventListener("pointermove", (e) => {
    if (held?.id !== e.pointerId) return;
    const { thing, trail } = held;
    Object.assign(thing, within(thing, e.clientX - held.dx, e.clientY - held.dy));
    thing.tx = thing.x;
    thing.ty = thing.y;
    trail.push([e.timeStamp, e.clientX, e.clientY]);
    while (trail.length > 2 && e.timeStamp - trail[0][0] > 90) trail.shift();
    reset({ grow: false });
    if (still.matches) go();
  });
  const drop = (e) => {
    if (held?.id !== e.pointerId) return;
    const { thing, trail } = held;
    held = null;
    el.classList.remove("is-held");
    const [a, b] = [trail[0], trail.at(-1)];
    const t = a && b ? (b[0] - a[0]) / 1000 : 0;
    const fresh = b && e.timeStamp - b[0] < 60;
    const cap = (v) => Math.max(-2600, Math.min(2600, v));
    if (t > 0.01 && fresh && !still.matches) Object.assign(thing, { vx: cap((b[1] - a[1]) / t), vy: cap((b[2] - a[2]) / t), free: true });
    else reset();
    go();
  };
  el.addEventListener("pointerup", drop);
  el.addEventListener("pointercancel", drop);
}
handle(portrait, () => face);

/* ---------- opening a project: the sentence makes room */
const boxes = (p) => (p.round
  ? [{ x: p.x, y: p.y, w: p.w, h: p.w, rows: circle }, { x: p.x, y: p.y + p.w, w: p.w, h: p.h - p.w }]
  : [{ x: p.x, y: p.y, w: p.w, h: p.h }]);
const circle = Array.from({ length: 60 }, (_, i) => {
  const half = Math.sqrt(1 - ((i + 0.5) / 30 - 1) ** 2) / 2;
  return [0.5 - half, 0.5 + half];
});

function size_(p) {
  const share = wide.matches ? Math.min(Math.max(W * (p.round ? 0.24 : 0.35), 260), H * (p.round ? 0.5 : 0.82)) : Math.min(W, p.round ? 320 : 560);
  p.w = Math.round(share);
  p.el.style.setProperty("--w", `${p.w}px`);
  p.h = p.el.offsetHeight;
}

/* Try a grid of spots; keep the one that leaves the type largest, near the word if it can. */
function findRoom(p) {
  if (!wide.matches) return;
  const live = words.filter(shown);
  const ems = live.map((w) => w.em);
  const word = live.find((w) => w.el.contains(p.link));
  const me = { x: face.tx, y: face.ty, w: face.w, h: face.h, rows: outline };
  let best = null;
  for (const fx of [0, 0.25, 0.5, 0.75, 1]) for (const fy of [0, 0.5, 1]) {
    const x = fx * (W - p.w);
    const y = fy * Math.max(H - p.h, 0);
    const over = Math.max(0, Math.min(x + p.w, me.x + me.w * 0.95) - Math.max(x, me.x + me.w * 0.05))
      * Math.max(0, Math.min(y + p.h, me.y + me.h) - Math.max(y, me.y));
    if (over > 0) continue;
    const result = fit(ems, space, [me, ...boxes({ ...p, x, y })], W, H, 14, 150);
    if (!result) continue;
    const far = Math.hypot(x + p.w / 2 - word.x, y + p.h / 2 - word.y) / Math.hypot(W, H);
    const score = result.size * (1 - 0.18 * far);
    if (!best || score > best.score) best = { x, y, score };
  }
  Object.assign(p, best || { x: 0, y: 0 });
}

function shut(el) {
  el.getAnimations().forEach((a) => a.cancel());
  el.hidden = true;
}
function open(id, { quiet = false } = {}) {
  if (opened) {
    links.find((a) => a.dataset.open === opened).setAttribute("aria-expanded", "false");
    shut(plate.el);
    plate = null;
  }
  opened = id;
  history.replaceState(null, "", id ? `#${id}` : location.pathname);
  if (id) {
    const link = links.find((a) => a.dataset.open === id);
    const el = document.getElementById(id);
    link.setAttribute("aria-expanded", "true");
    el.hidden = false;
    plate = { el, link, round: el.classList.contains("round"), x: 0, y: 0, vx: 0, vy: 0, shapes: boxes };
    size_(plate);
    const first = seen.size;
    seen.add(id);
    if (seen.size !== first) store.set("sentence:seen", [...seen].join());
    markSeen();
    showWords();
    findRoom(plate);
    reset();
    if (!still.matches) {
      const from = link.getBoundingClientRect();
      const base = page.getBoundingClientRect();
      const x = from.left - base.left;
      const y = from.top - base.top;
      el.animate([
        { transform: `translate(${x}px, ${y}px) scale(${from.width / plate.w})`, opacity: 0 },
        { opacity: 1, offset: 0.4 },
        { transform: `translate(${plate.x}px, ${plate.y}px) scale(1)`, opacity: 1 },
      ], { duration: quiet ? 1 : 520, easing: "cubic-bezier(0.2, 0.85, 0.25, 1)" });
    }
  } else {
    showWords();
    reset();
  }
  go();
}
for (const a of links) {
  a.setAttribute("aria-expanded", "false");
  a.setAttribute("aria-controls", a.dataset.open);
  a.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    open(opened === a.dataset.open ? null : a.dataset.open);
  });
}
$$(".plate").forEach((el) => handle(el, () => plate));
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !opened) return;
  const link = links.find((a) => a.dataset.open === opened);
  open(null);
  link.focus({ preventScroll: true });
});

/* ---------- words that only belong sometimes */
function showWords() {
  for (const w of words) {
    const off = !shown(w);
    if (off === w.off) continue;
    w.off = off;
    w.el.toggleAttribute("data-off", off);
    if (!off && size) Object.assign(w, { x: W * 0.5, y: H + 60, vx: 0, vy: 0 }); // new words come up from below
  }
}

/* ---------- the page's own size */
function stage() {
  root.classList.toggle("can-drag", wide.matches);
  W = page.clientWidth;
  H = innerHeight - page.offsetTop - foot();
  if (wide.matches) page.style.height = "";
  const w = wide.matches ? Math.min(W * 0.34, (H * 0.62) / ratio) : Math.min(W * 0.5, 300);
  face.w = w;
  face.h = w * ratio;
  portrait.style.setProperty("--pw", `${w}px`);
  if (wide.matches) { face.tx = W * 0.518; face.ty = H + foot() - face.h; }
  else { face.tx = W - w; face.ty = 0; }
  if (arrived || !wide.matches) { face.x = face.tx; face.y = face.ty; }
  showWords();
  if (plate) { size_(plate); findRoom(plate); }
  reset();
}

let seenWidth = 0;
let seenHeight = 0;
addEventListener("resize", () => {
  // A phone's address bar changes the height while scrolling; that is not a new layout.
  if (!wide.matches && innerWidth === seenWidth) return;
  if (innerWidth === seenWidth && innerHeight === seenHeight) return;
  seenWidth = innerWidth;
  seenHeight = innerHeight;
  stage();
  settle();
  draw();
});

/* ---------- arrival: the sentence is set, then I walk in and it makes way */
await Promise.race([
  Promise.all([document.fonts.load('500 100px "Libre Caslon Condensed"'), document.fonts.load('400 16px "Instrument Sans"')]),
  new Promise((r) => setTimeout(r, 1500)),
]);
await document.fonts.ready;
root.classList.add("is-set");
seenWidth = innerWidth;
seenHeight = innerHeight;
measure();
const start = links.some((a) => a.dataset.open === location.hash.slice(1)) ? location.hash.slice(1) : null;
if (still.matches || start || !wide.matches) {
  arrived = true;
  stage();
  settle();
  if (start) open(start, { quiet: true });
  settle();
  draw();
  root.classList.add("is-shown");
} else {
  // Choose the size with me in place, then set the words as if I weren't there.
  arrived = true;
  stage();
  arrived = false;
  face.x = W + 60;
  face.y = face.ty;
  reset({ grow: false });
  for (const w of words) { w.x = w.tx; w.y = w.ty; }
  zoom = 1;
  draw();
  root.classList.add("is-shown");
  setTimeout(() => { arrived = true; if (!held) go(); }, 650);
}
