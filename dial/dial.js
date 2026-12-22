/* One scroll position drives everything; one ring of 120 ticks is drawn from it. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
root.classList.add("js");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

const hero = $(".hero");
const hi = $(".hi");
const work = $(".work");
const build = $(".build");
const stage = $(".stage");
const far = $(".far");
const talk = $(".talk-to");
const run = $(".run span");
const name = $("h1");
const say = $(".say");
const items = $$(".item");
const LAST = items.length - 1;
const NOTCH = 8; // ticks between two projects on the dial
const N = 120;

say.innerHTML = say.textContent.split(" ").map((w) => `<span>${w}</span>`).join(" ");
const words = $$("span", say);

/* ---------- Toronto time */
const zone = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
const clocks = $$(".clock");
let second = 0;
function tell() {
  const now = new Date();
  const text = zone.format(now).replace(/\./g, "").toLowerCase();
  clocks.forEach((c) => { c.textContent = c.closest(".bar") ? text.toUpperCase() : text.replace(/:\d\d (?=[ap]m)/, " "); });
  second = now.getSeconds();
  wake();
  setTimeout(tell, 1005 - (Date.now() % 1000));
}

/* ---------- layout */
const canvas = $("#rings");
const ctx = canvas.getContext("2d");
let W = 0;
let H = 0;
let small = false;
let keys = [];
let dial = { y: 0, r: 0, top: 0, len: 1 };
let sayBox = [0, 1];
const topOf = (el) => el.getBoundingClientRect().top + scrollY;
function lay() {
  W = root.clientWidth;
  H = canvas.clientHeight;
  const h = stage.clientHeight; // the visible height, which on a phone is shorter than the canvas
  small = matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)").matches;
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * d);
  canvas.height = Math.round(H * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
  const tight = h < 621;
  dial.r = small ? Math.min(W * 0.41, h * (tight ? 0.23 : 0.24)) : Math.min(h * (tight ? 0.42 : 0.345), W * 0.21);
  dial.y = small ? h * (tight ? 0.2 : 0.24) + dial.r : h * (tight ? 0.5 : 0.53);
  root.style.setProperty("--row", `${tight ? 38 : clamp(W * 0.036, 46, 68)}px`);
  root.style.setProperty("--dy", `${dial.y}px`);
  root.style.setProperty("--dr", `${dial.r}px`);
  root.style.setProperty("--dw", `${dial.r * (small ? 1.36 : 1.3)}px`);
  dial.top = topOf(build);
  dial.len = build.offsetHeight - h;
  sayBox = [topOf(say) - h * 0.78, topOf(say) + say.offsetHeight - h * 0.5];
  // Where the ring is: [scroll, gap between the pair, centre y, radius, ink]
  const side = small ? 0.5 : 0.31 * W;
  const R = small ? W * 0.62 : W * 0.3;
  const inAt = (x) => W / 2 + R - x * W; // how far each centre moves for its edge to show by x
  const end = topOf(talk) + talk.offsetHeight - h;
  keys = [
    [0, 0, small ? h * 0.52 : h * 0.5, small ? Math.min(W * 0.47, h * 0.36) : h * 0.4, 1],
    [h * 0.12, 0, small ? h * 0.52 : h * 0.5, small ? Math.min(W * 0.47, h * 0.36) : h * 0.4, 1],
    [topOf(hi) + (hi.offsetHeight - h) / 2, inAt(small ? 0.035 : 0.115), h * 0.5, R, 1],
    [topOf(work), inAt(-0.06), h * 0.5, R, 1],
    [dial.top - h * 0.85, inAt(-0.06), h * 0.5, R, 1],
    [dial.top, 0, dial.y, dial.r, 1],
    [dial.top + dial.len, 0, dial.y, dial.r, 1],
    [dial.top + dial.len + h * 0.8, inAt(-0.06), h * 0.5, R, 1],
    [end - h * 0.6, inAt(-0.06), h * 0.36, R, 1],
    [end, inAt(small ? 0.02 : 0.09), h * 0.36, R, 1],
  ];
}
function ringAt(y) {
  let i = keys.findIndex((k) => k[0] > y);
  if (i < 0) return keys.at(-1).slice(1);
  if (i === 0) return keys[0].slice(1);
  const [a, b] = [keys[i - 1], keys[i]];
  const t = ease(clamp((y - a[0]) / (b[0] - a[0] || 1)));
  return a.slice(1).map((v, n) => mix(v, b[n + 1], t));
}

/* ---------- drawing */
const bright = new Float32Array(N); // each second lights two ticks, and they stay lit until the minute is out
function ring(cx, cy, r, turn, lit, notches) {
  if (cx + r < -40 || cx - r > W + 40) return;
  const len = clamp(r * 0.045, 8, 26);
  const thin = clamp(r * 0.0052, 1.2, 3);
  for (let i = 0; i < N; i++) {
    const a = -Math.PI / 2 + ((i + turn) / N) * Math.PI * 2;
    const notch = notches && i % NOTCH === 0 && i / NOTCH <= LAST ? notches : 0;
    const b = Math.max(bright[i] * lit, notch * 0.55);
    const l = len * (1 + bright[i] * lit * 0.25 + notch * 0.7);
    const g = Math.round(mix(62, 235, b));
    const c = Math.cos(a);
    const s = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(cx + c * (r - l), cy + s * (r - l));
    ctx.lineTo(cx + c * r, cy + s * r);
    ctx.lineWidth = thin * (1 + b * 0.5);
    ctx.strokeStyle = `rgb(${g} ${g} ${g})`;
    ctx.stroke();
  }
}

/* ---------- the dial has detents: it rests on a project and slips past the gaps */
const detent = (p) => { const f = Math.floor(p); return f + ease(ease(clamp((p - f - 0.15) / 0.7))); };
let on = -1;
function choose(p) {
  const n = clamp(Math.round(p), 0, LAST);
  items.forEach((it, i) => {
    const d = i - p;
    it.style.setProperty("--at", d.toFixed(3));
    it.style.setProperty("--see", clamp(1 - Math.abs(d) * (small ? 1.3 : 0.62), small ? 0 : 0.5).toFixed(3));
  });
  if (n === on) return;
  on = n;
  items.forEach((it, i) => { it.classList.toggle("on", i === n); it.classList.toggle("past", i < n); $("button", it).setAttribute("aria-current", i === n); });
  $(".count b").textContent = `0${n + 1}/`;
}

let y = scrollY;
let then = 0;
let running = false;
const eye = { x: 0, y: 0, gx: 0, gy: 0 };
function frame(now) {
  const dt = Math.min((now - then) / 1000, 0.05);
  then = now;
  const k = still.matches ? 1 : 1 - Math.exp(-dt * 13);
  const goal = scrollY;
  y += (goal - y) * k;
  if (Math.abs(goal - y) < 0.3) y = goal;
  let busy = y !== goal;

  for (let i = 0; i < N; i++) {
    const want = i / 2 <= second ? 1 : 0;
    bright[i] += (want - bright[i]) * (still.matches ? 1 : 1 - Math.exp(-dt * (want ? 14 : 5 + (i % 17))));
    if (Math.abs(want - bright[i]) > 0.01) busy = true; else bright[i] = want;
  }

  const p = detent(clamp((y - dial.top) / dial.len) * LAST);
  choose(p);
  const [gap, cy, r] = ringAt(y);
  ctx.clearRect(0, 0, W, H);
  const near = clamp(1 - Math.abs(y - clamp(y, dial.top, dial.top + dial.len)) / (H * 0.5));
  const lit = clamp(1 - y / (H * 0.7));
  const roll = (gap / (Math.PI * 2 * Math.max(r, 1))) * N; // they roll, they do not slide
  const zero = small ? N / 2 : N / 4; // the chosen notch faces its name
  const turn = near > 0 ? zero - p * NOTCH : 0;
  ring(W / 2 - gap, cy, r, turn - roll, lit, near);
  if (gap > 0.5) ring(W / 2 + gap, cy, r, turn + roll, lit, near);

  if (y < H * 1.2) {
    eye.x += (eye.gx - eye.x) * k * 0.6;
    eye.y += (eye.gy - eye.y) * k * 0.6;
    if (Math.abs(eye.gx - eye.x) + Math.abs(eye.gy - eye.y) > 0.002) busy = true;
    hero.style.setProperty("--mx", `${(eye.x * 9).toFixed(2)}px`);
    hero.style.setProperty("--my", `${(eye.y * 6).toFixed(2)}px`);
    name.style.setProperty("--part", `${(still.matches ? 0 : ease(clamp(y / H)) * W * 0.16).toFixed(1)}px`);
  }
  if (!still.matches) {
    const read = clamp((y - sayBox[0]) / (sayBox[1] - sayBox[0])) * (words.length + 6);
    words.forEach((w, i) => w.style.setProperty("--o", clamp((read - i) / 6, 0.16).toFixed(2)));
  }
  const pass = (y - topOfFar + H) / (far.offsetHeight + H);
  if (pass > 0 && pass < 1) run.style.setProperty("--run", `${(-pass * (run.offsetWidth - W)).toFixed(1)}px`);
  running = busy;
  if (busy) requestAnimationFrame(frame);
}
let topOfFar = 0;
function wake() {
  if (running) return;
  running = true;
  then = performance.now();
  requestAnimationFrame(frame);
}
addEventListener("scroll", wake, { passive: true });
if (matchMedia("(hover: hover)").matches) hero.addEventListener("pointermove", (e) => {
  if (still.matches) return;
  eye.gx = (e.clientX / W - 0.5) * -2;
  eye.gy = (e.clientY / H - 0.5) * -2;
  wake();
});

/* ---------- turning it by hand */
const goto = (i, how = "smooth") => scrollTo({ top: dial.top + (dial.len * i) / LAST, behavior: still.matches ? "instant" : how });
items.forEach((it, i) => $("button", it).addEventListener("click", () => goto(i)));
let held = null;
stage.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" || e.button || e.target.closest("button, .go")) return;
  e.preventDefault();
  held = { x: e.clientX, y: e.clientY, a: angle(e), from: scrollY, sum: 0, far: 0 };
});
const angle = (e) => Math.atan2(e.clientY - dial.y, e.clientX - W / 2);
addEventListener("pointermove", (e) => {
  if (!held) return;
  const a = angle(e);
  let d = a - held.a;
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  held.a = a;
  held.sum += d;
  held.far = Math.max(held.far, Math.hypot(e.clientX - held.x, e.clientY - held.y));
  if (held.far < 5) return;
  stage.classList.add("held");
  const steps = (-held.sum / (Math.PI * 2)) * (N / NOTCH);
  scrollTo({ top: clamp(held.from + (steps * dial.len) / LAST, dial.top, dial.top + dial.len), behavior: "instant" });
});
let dragged = false;
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => {
  if (!held) return;
  dragged = held.far >= 5;
  held = null;
  stage.classList.remove("held");
  if (dragged) goto(clamp(Math.round(((scrollY - dial.top) / dial.len) * LAST), 0, LAST));
  setTimeout(() => { dragged = false; });
});
stage.addEventListener("click", (e) => { if (dragged) e.preventDefault(); }, true);
stage.addEventListener("dragstart", (e) => e.preventDefault());

function set() { lay(); topOfFar = topOf(far); wake(); }
set();
tell();
let was = W;
new ResizeObserver(() => { if (root.clientWidth !== was || canvas.clientHeight !== H || Math.abs(topOf(far) - topOfFar) > 1) { was = root.clientWidth; set(); } }).observe(document.body);
addEventListener("resize", set);
document.fonts.ready.then(set);
