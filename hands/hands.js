/* Every word is held in two hands. A pen that passes over it leaves the other one behind. */
const still = matchMedia("(prefers-reduced-motion: reduce)");
const SLANT = 0.62; // copperplate leans; so does the edge of the change
const words = [];
const byEl = new WeakMap();

/* ---------- split the statements into words */
function split(node, script) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) {
      const bits = child.data.split(/(\s+)/).filter(Boolean).map((bit) => {
        if (/^\s+$/.test(bit)) return " ";
        const el = document.createElement("span");
        el.className = "w";
        const a = document.createElement("span");
        a.className = "a";
        a.textContent = bit;
        const b = document.createElement("span");
        b.className = "b";
        b.dataset.t = bit;
        b.setAttribute("aria-hidden", "true");
        el.append(a, b);
        const word = { el, a, b, script, edge: 0, busy: false, from: 1, speed: 1, goal: 1, wait: 0, wide: 1 };
        words.push(word);
        byEl.set(el, word);
        return el;
      });
      child.replaceWith(...bits);
    } else if (child.matches?.("em")) {
      split(child, true);
      child.replaceWith(...child.childNodes);
    } else if (!child.matches?.(".pic")) split(child, script);
  }
}
const lines = [...document.querySelectorAll(".say")];

/* ---------- fit the flowing hand to the plain one, word by word */
function fit() {
  for (const w of words) w.el.style.setProperty("--k", 1);
  const sizes = words.map((w) => [w.a.offsetWidth, w.b.offsetWidth]);
  words.forEach((w, i) => {
    const [a, b] = sizes[i];
    w.wide = a;
    w.el.style.setProperty("--k", Math.min(1.36, Math.max(0.98, (a * 0.93) / b)).toFixed(3));
  });
}

/* ---------- the edge between the hands */
function paint(w) {
  const [now, next] = w.script ? [w.b, w.a] : [w.a, w.b];
  if (!w.busy) {
    now.classList.remove("off");
    next.classList.add("off");
    now.style.clipPath = next.style.clipPath = "";
    return;
  }
  const high = w.el.offsetHeight;
  const lean = high * SLANT;
  const reach = lean + high * 0.5; // room for swashes either side
  const span = w.wide + reach * 2;
  const x = -reach + span * (w.from > 0 ? w.edge : 1 - w.edge);
  for (const el of [now, next]) {
    el.classList.remove("off");
    const shift = el === w.b ? (w.b.offsetWidth - w.wide) / 2 : 0;
    const at = x + shift;
    const far = 4000;
    const left = (el === next) === w.from > 0;
    const top = at + lean;
    const low = at - lean;
    const side = left ? -far : far;
    el.style.clipPath = `polygon(${side}px ${-high / 2}px, ${top}px ${-high / 2}px, ${low}px ${high * 1.5}px, ${side}px ${high * 1.5}px)`;
  }
}
const active = new Set();
let running = false;
let last = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  for (const w of active) {
    if (w.wait > 0) { w.wait -= dt; continue; }
    if (!w.held) w.edge += (dt * w.speed) / Math.max(0.16, w.wide / 900);
    if (w.edge >= 1) {
      w.script = !w.script;
      w.busy = false;
      w.held = false;
      w.edge = 0;
      active.delete(w);
    }
    paint(w);
  }
  running = active.size > 0;
  if (running) requestAnimationFrame(frame);
}
function change(w, { from = 1, wait = 0, held = false, speed = 1 } = {}) {
  if (w.busy) return;
  if (still.matches) { w.script = !w.script; paint(w); return; }
  Object.assign(w, { busy: true, from, wait, held, speed, edge: 0 });
  active.add(w);
  paint(w);
  if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
}

/* ---------- the pen */
const nib = document.createElement("div");
nib.id = "nib";
nib.setAttribute("aria-hidden", "true");
nib.innerHTML = '<svg viewBox="0 0 34 34"><path d="M1 33 9.500 15.500 23 6l5 5-9.500 13.500z" fill="#c9735a"/><path d="M1 33 13.500 20.500" stroke="#123d2e" stroke-width="1.300"/><circle cx="14.600" cy="19.400" r="1.900" fill="#123d2e"/><path d="M23 6 28 1l5 5-5 5z" fill="#f6d3c4"/></svg>';
document.body.append(nib);
let pen = null; // the word under the pen
let was = null;
function release() {
  if (pen) pen.held = false;
  pen = null;
}
function move(x, y, mouse) {
  const under = document.elementFromPoint(x, y);
  const el = under?.closest?.(".w");
  const w = el ? byEl.get(el) : null;
  if (mouse) {
    nib.classList.toggle("on", Boolean(under?.closest?.(".say")));
    nib.style.transform = `translate(${x + 1}px, ${y - 35}px)`;
  }
  const dx = was ? x - was.x : 0;
  if (w !== pen) {
    release();
    if (w && !w.busy && was && Math.abs(dx) + Math.abs(y - was.y) > 0) {
      const r = w.el.getBoundingClientRect();
      change(w, { from: x < r.left + r.width / 2 ? 1 : -1, held: true });
      pen = w.busy ? w : null;
    }
  }
  if (pen) { // the edge follows the pen, never backwards
    const r = pen.el.getBoundingClientRect();
    const reach = r.height * (SLANT + 0.5);
    const away = pen.from > 0 ? x - r.left : r.right - x;
    pen.edge = Math.max(pen.edge, Math.min(0.999, (away + reach) / (r.width + reach * 2)));
    pen.since = performance.now();
  }
  was = { x, y };
}
addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse" || e.pointerType === "pen" || touching) move(e.clientX, e.clientY, e.pointerType === "mouse");
}, { passive: true });
document.documentElement.addEventListener("pointerleave", () => { release(); was = null; nib.classList.remove("on"); });
let touching = false;
addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch" || !e.target.closest(".say")) return;
  touching = true;
  was = { x: e.clientX, y: e.clientY };
});
for (const type of ["pointerup", "pointercancel"]) addEventListener(type, (e) => {
  if (e.pointerType !== "touch") return;
  if (touching && type === "pointerup" && !pen && !e.target.closest("a")) {
    const el = e.target.closest(".w");
    if (el) change(byEl.get(el));
  }
  touching = false;
  release();
  was = null;
});
// A pen that rests on a word still finishes it.
setInterval(() => { if (pen && performance.now() - pen.since > 260) release(); }, 120);

/* ---------- every word at once */
document.querySelector("#swap").addEventListener("click", () => {
  let n = 0;
  for (const w of words) {
    const r = w.el.getBoundingClientRect();
    const seen = r.bottom > 0 && r.top < innerHeight;
    if (seen) change(w, { wait: n++ * 0.05, speed: 1.3 });
    else if (!w.busy) { w.script = !w.script; paint(w); }
  }
});

/* ---------- start: the flowing words are written as they come into view */
lines.forEach((line) => split(line, false));
const starts = words.filter((w) => w.script);
await Promise.race([
  Promise.all([document.fonts.load('400 100px "Pinyon Script"'), document.fonts.load('400 100px "Sofia Sans Semi Condensed"')]).catch(() => {}),
  new Promise((r) => setTimeout(r, 2000)),
]);
fit();
document.fonts.addEventListener?.("loadingdone", fit);
addEventListener("resize", fit);
if (!still.matches) for (const w of starts) w.script = false;
words.forEach(paint);
document.documentElement.classList.add("set");
if (!still.matches) {
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      watch.unobserve(target);
      starts.filter((w) => target.contains(w.el) && !w.script).forEach((w, i) => change(w, { wait: 0.35 + i * 0.24, speed: 0.75 }));
    }
  }, { rootMargin: "0px 0px -22% 0px" });
  lines.forEach((line) => watch.observe(line));
}
