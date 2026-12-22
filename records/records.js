/* A stack of discs. Pull one out, open the case, flick the disc. */
const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const upright = matchMedia("(max-aspect-ratio: 1/1)");
const box = $("#case");
const spines = [...document.querySelectorAll("#stack button")];
const notes = Object.fromEntries([...document.querySelectorAll("#notes article")].map((a) => [a.id.slice(2), a]));
const NAMES = Object.fromEntries(spines.map((b) => [b.dataset.id, $("b", b).textContent]));
root.classList.add("js");

/* ---------- sizes: the case is as big as the table allows, open or shut */
let c = 0;
let z = 1; // a shut case is shown nearer than an open one, if there is room
function lay() {
  const W = innerWidth;
  const H = innerHeight;
  const set = (k, v) => root.style.setProperty(k, `${v}px`);
  if (upright.matches) {
    const mark = Math.min(W * 0.2, H * 0.115);
    const spine = Math.max(30, Math.min(44, (H * 0.4) / 8));
    const top = mark + 46;
    const room = H - top - spine * 8 - 24;
    c = Math.min(W - 24, (H - 66) / 2);
    z = Math.min(W - 60, room - 24) / c;
    const middle = top + room / 2 + 4;
    set("--left", W - 32); set("--markh", mark); set("--spine", spine); set("--c", c);
    set("--x", (W - c) / 2); set("--y", middle - c / 2);
    set("--ox", 0); set("--oy", 10 + (H - 66) / 2 + c / 2 - middle);
    root.style.setProperty("--z", z);
    return;
  }
  const left = Math.min(400, W * 0.29);
  const free = W - left - 26 - 26 - 40;
  c = Math.min(free / 2, H - (H < 480 ? 64 : 100), 620);
  const x0 = left + 26 + 40;
  set("--left", left); set("--markh", Math.min(left * 0.36, H * 0.2)); set("--spine", Math.max(26, Math.min(46, (H * 0.62) / 8))); set("--c", c);
  set("--x", x0 + free / 2 - c / 2); set("--y", (H - c) / 2);
  set("--ox", c / 2); set("--oy", 0);
  z = Math.min(1.4, (H - 110) / c, (free - 40) / c);
  root.style.setProperty("--z", z);
}

/* ---------- the name, still on the scanner glass: drag it and it smears */
const mark = $("#mark");
const pen = mark.getContext("2d");
let stamp = null;
let rows = null;
const smear = { live: false, busy: false };
function engrave() {
  const d = Math.min(devicePixelRatio || 1, 2);
  const w = parseFloat(root.style.getPropertyValue("--left")) + 60;
  const h = parseFloat(root.style.getPropertyValue("--markh"));
  mark.style.width = `${w}px`;
  mark.style.height = `${h}px`;
  mark.width = Math.round(w * d);
  mark.height = Math.round(h * d);
  stamp = document.createElement("canvas");
  stamp.width = mark.width;
  stamp.height = mark.height;
  const s = stamp.getContext("2d");
  s.font = '400 200px "Dela Gothic One"';
  const m = s.measureText("RUSHI");
  const tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  s.setTransform(((w - 60) * d * (upright.matches ? 0.78 : 1)) / wide, 0, 0, (h * d * 0.94) / tall, 30 * d + (m.actualBoundingBoxLeft * (w - 60) * d) / wide, h * d * 0.02 + (m.actualBoundingBoxAscent * h * d * 0.94) / tall);
  s.fillStyle = "#111";
  s.fillText("RUSHI", 0, 0);
  rows = Array.from({ length: Math.ceil(h / 2) }, (_, i) => ({ x: 0, v: 0, home: Math.sin(i / 5.2) * 2.4 + (i % 17 > 12 ? 5 : 0) - (i % 23 > 19 ? 8 : 0) }));
  rows.forEach((r) => { r.x = r.home; });
  etch();
}
function etch() {
  pen.clearRect(0, 0, mark.width, mark.height);
  const n = rows.length;
  const h = mark.height / n;
  const d = mark.width / parseFloat(mark.style.width);
  rows.forEach((r, i) => pen.drawImage(stamp, 0, Math.floor(i * h), mark.width, Math.ceil(h), r.x * d, Math.floor(i * h), mark.width, Math.ceil(h)));
}
function settle() {
  let busy = false;
  for (const r of rows) {
    r.v += (r.home - r.x) * 0.055;
    r.v *= 0.86;
    r.x += r.v;
    if (Math.abs(r.v) + Math.abs(r.home - r.x) > 0.05) busy = true;
  }
  etch();
  smear.busy = busy;
  if (busy) requestAnimationFrame(settle);
}
let lastX = null;
mark.addEventListener("pointermove", (e) => {
  if (still.matches) return;
  const r = mark.getBoundingClientRect();
  const at = ((e.clientY - r.top) / r.height) * rows.length;
  if (lastX !== null) rows.forEach((row, i) => { row.v += Math.max(-26, Math.min(26, e.clientX - lastX)) * 0.34 * Math.exp(-(((i - at) / 5) ** 2)); });
  lastX = e.clientX;
  if (!smear.busy) { smear.busy = true; requestAnimationFrame(settle); }
});
mark.addEventListener("pointerleave", () => { lastX = null; });

/* ---------- the disc: only your flick and a little friction */
const print = $("#print");
const disc = $("#disc");
const spin = { a: 0, v: 0, held: null, run: false, last: 0 };
function turn(now) {
  const dt = Math.min((now - spin.last) / 1000, 0.05);
  spin.last = now;
  if (!spin.held) {
    spin.a += spin.v * dt;
    spin.v *= Math.exp(-dt * 0.42);
    if (Math.abs(spin.v) < 0.04) spin.v = 0;
  }
  print.style.transform = `rotate(${spin.a}rad)`;
  spin.run = spin.v !== 0 || Boolean(spin.held);
  if (spin.run) requestAnimationFrame(turn);
}
function whirl() {
  if (spin.run) return;
  spin.run = true;
  spin.last = performance.now();
  requestAnimationFrame(turn);
}
const angle = (e) => { const r = disc.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
disc.addEventListener("pointerdown", (e) => {
  disc.setPointerCapture(e.pointerId);
  spin.held = { a: angle(e), t: performance.now() };
  spin.v = 0;
  whirl();
});
disc.addEventListener("pointermove", (e) => {
  if (!spin.held) return;
  const a = angle(e);
  const now = performance.now();
  const d = Math.atan2(Math.sin(a - spin.held.a), Math.cos(a - spin.held.a));
  spin.a += d;
  const dt = Math.max(now - spin.held.t, 4) / 1000;
  spin.v += (Math.max(-40, Math.min(40, d / dt)) - spin.v) * 0.4;
  spin.held = { a, t: now };
});
for (const t of ["pointerup", "pointercancel"]) disc.addEventListener(t, () => {
  if (!spin.held) return;
  if (performance.now() - spin.held.t > 90) spin.v = 0;
  spin.held = null;
  if (still.matches) spin.v = 0;
  whirl();
});

/* ---------- light on plastic follows the pointer */
addEventListener("pointermove", (e) => {
  root.style.setProperty("--glare", `${(e.clientX / innerWidth) * 90 + 5}%`);
  root.style.setProperty("--sun", `${(e.clientX / innerWidth) * 70 + (e.clientY / innerHeight) * 40}deg`);
}, { passive: true });

/* ---------- cases */
let now = "me";
let opened = false;
let pulling = null;
let eager = false; // asked to open while still sliding out
function fill(id) {
  now = id;
  $("#cover").src = `/records/img/c-${id}.webp`;
  print.style.setProperty("--art", `url(/records/img/c-${id}.webp)`);
  const old = $("#inside").firstElementChild;
  if (old) $("#notes").append(old);
  $("#inside").append(notes[id]);
  $("img", notes[id]).loading = "eager";
  $("#inside").scrollTop = 0;
  $("#open").setAttribute("aria-label", `Open the case: ${NAMES[id]}`);
  spines.forEach((b) => b.setAttribute("aria-current", b.dataset.id === id));
}
function set(open, focus = true) {
  if (open === opened) return;
  opened = open;
  box.classList.toggle("on", open);
  root.classList.toggle("opened", open);
  $("#open").setAttribute("aria-expanded", open);
  $("#inside").inert = !open;
  if (open) {
    if (!still.matches) { spin.v = 9; whirl(); }
    if (focus) notes[now].focus({ preventScroll: true });
  } else if (focus) $("#open").focus({ preventScroll: true });
}
function from(id) { // where a case is when it is still in the stack
  const s = spines.find((b) => b.dataset.id === id).getBoundingClientRect();
  const x = parseFloat(root.style.getPropertyValue("--x"));
  const y = parseFloat(root.style.getPropertyValue("--y"));
  return `translate(${(s.left + s.width / 2 - x - c / 2) / z}px, ${(s.top + s.height / 2 - y - c / 2) / z}px) scale(${s.width / c / z}, ${s.height / c / z})`;
}
const wait = (ms) => new Promise((r) => setTimeout(r, still.matches ? 0 : ms));
async function pull(id) {
  if (pulling) { pulling = id; return; }
  if (id === now) { set(!opened); return; }
  pulling = id;
  while (pulling !== now) {
    if (opened) { set(false, false); await wait(430); }
    if (!still.matches) await box.animate([{ transform: "none", opacity: 1 }, { transform: from(now), opacity: 1, offset: 0.9 }, { transform: from(now), opacity: 0 }], { duration: 250, easing: "cubic-bezier(.5, 0, .8, .5)", fill: "forwards" }).finished;
    const next = pulling;
    const art = new Image();
    art.src = `/records/img/c-${next}.webp`;
    await art.decode().catch(() => {});
    fill(next);
    box.getAnimations().forEach((a) => { if (!(a instanceof CSSTransition)) a.cancel(); });
    if (!still.matches) await box.animate([{ transform: from(next) }, { transform: "none" }], { duration: 430, easing: "cubic-bezier(.2, .9, .25, 1)" }).finished;
  }
  pulling = null;
  if (eager) set(true);
  eager = false;
}
spines.forEach((b) => b.addEventListener("click", () => pull(b.dataset.id)));
$("#open").addEventListener("click", () => { if (pulling) eager = true; else set(true); });
$("#shut").addEventListener("click", () => set(false));
addEventListener("keydown", (e) => {
  if (e.key === "Escape") set(false);
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (d && !opened) {
    e.preventDefault();
    const i = spines.findIndex((b) => b.dataset.id === (pulling || now));
    const b = spines[(i + d + spines.length) % spines.length];
    b.focus();
    pull(b.dataset.id);
  }
});

lay();
fill("me");
$("#inside").inert = true;
const face = document.fonts.load('400 200px "Dela Gothic One"', "RUSHI");
await Promise.race([face, new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
engrave();
face.then(engrave, () => {});
addEventListener("resize", () => { lay(); engrave(); });
if (!still.matches) box.animate([{ transform: from("me") }, { transform: "none" }], { duration: 620, delay: 120, easing: "cubic-bezier(.2, .9, .25, 1)", fill: "backwards" });
