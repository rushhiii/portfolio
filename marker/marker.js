/* The visitor holds a chisel marker. A loop drawn round a word opens it. */
const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;
root.classList.add("js");
const sheet = $("#sheet");
const canvas = $("#ink");
const ctx = canvas.getContext("2d");
const print = $("#print");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const words = [...document.querySelectorAll("#sheet .word")];
const INKS = { red: "#f0381a", blue: "#1d55dd", green: "#0f8f48" };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
};
let W = innerWidth;
let H = innerHeight;
let ink = "red";

/* ---------- ink. Points are kept as fractions of the sheet, so marks survive a resize */
let marks = []; // { ink, size, pts: [[x, y], ...], mine }
const dry = document.createElement("canvas"); // everything already on the paper
const wet = dry.getContext("2d");
let dpr = 1;
const nib = () => (W < 760 ? 7 : 10);
function stroke(c, mark, upTo = 1) {
  const n = Math.max(1, Math.round(mark.pts.length * upTo));
  const p = mark.pts.slice(0, n).map(([x, y]) => [x * W, y * H]);
  const size = mark.size || nib();
  c.strokeStyle = INKS[mark.ink];
  c.globalAlpha = 0.93;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.lineWidth = size * 0.62;
  c.beginPath();
  // A chisel tip: the same line drawn side by side along a slanted edge, inked in one go.
  for (const o of [-0.5, -0.25, 0, 0.25, 0.5]) {
    const dx = o * size * 0.78;
    const dy = -o * size * 0.72;
    c.moveTo(p[0][0] + dx, p[0][1] + dy);
    if (p.length === 1) c.lineTo(p[0][0] + dx + 0.1, p[0][1] + dy);
    for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0] + dx, p[i][1] + dy, (p[i][0] + p[i + 1][0]) / 2 + dx, (p[i][1] + p[i + 1][1]) / 2 + dy);
    if (p.length > 1) c.lineTo(p.at(-1)[0] + dx, p.at(-1)[1] + dy);
  }
  c.stroke();
  c.globalAlpha = 1;
}
function redry() {
  wet.setTransform(dpr, 0, 0, dpr, 0, 0);
  wet.clearRect(0, 0, W, H);
  marks.forEach((m) => stroke(wet, m));
}
let live = null;
const drawing = []; // marks that draw themselves: { mark, start, time, done }
function show() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(dry, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (live) stroke(ctx, live);
  for (const d of drawing) if (d.f > 0) stroke(ctx, d.mark, d.f);
}
let running = false;
function frame(now) {
  for (const d of [...drawing]) {
    d.f = Math.max(0, Math.min(1, (now - d.start) / d.time));
    d.f = 1 - (1 - d.f) ** 1.6;
    if (d.f >= 1) {
      drawing.splice(drawing.indexOf(d), 1);
      if (!d.gone) { marks.push(d.mark); stroke(wet, d.mark); }
      d.done?.();
    }
  }
  show();
  running = drawing.length > 0;
  if (running) requestAnimationFrame(frame);
}
function draw(mark, { wait = 0, time = 400, done } = {}) {
  if (still.matches) { marks.push(mark); stroke(wet, mark); show(); done?.(); return; }
  drawing.push({ mark, start: performance.now() + wait, time, done, f: 0 });
  if (!running) { running = true; requestAnimationFrame(frame); }
}
const save = () => store.set("marker:ink", JSON.stringify(marks.filter((m) => m.mine).slice(-60).map((m) => ({ ink: m.ink, pts: m.pts.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]) }))));

/* ---------- shapes the page draws by itself */
function curve(keys, per = 9) { // a smooth line through the given points
  const out = [];
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, b, c, d] = [keys[i - 1] || keys[i], keys[i], keys[i + 1], keys[i + 2] || keys[i + 1]];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)));
    }
  }
  out.push(keys.at(-1));
  return out;
}
const toSheet = (pts) => pts.map(([x, y]) => [x / W, y / H]);
const RUSHI = [
  [[0.05, -1.68], [0.03, -0.9], [0, 0.04]],
  [[-0.12, -1.6], [0.5, -1.78], [0.95, -1.38], [0.62, -0.95], [0.08, -0.8], [0.5, -0.45], [1.08, 0.05]],
  [[1.32, -0.92], [1.27, -0.3], [1.5, 0.02], [1.85, -0.3], [1.98, -0.92], [1.97, -0.25], [2.16, 0.02]],
  [[2.95, -0.82], [2.66, -0.98], [2.42, -0.74], [2.66, -0.5], [2.92, -0.24], [2.64, 0.04], [2.3, -0.1]],
  [[3.32, -1.82], [3.27, -0.9], [3.24, 0.03], [3.3, -0.5], [3.58, -0.92], [3.88, -0.66], [3.9, 0.02]],
  [[4.3, -0.88], [4.27, -0.4], [4.29, 0.02]],
  [[4.36, -1.36], [4.4, -1.33]],
];
function correct(animate) {
  const [first, second] = $("h1").querySelectorAll("span");
  const a = first.getBoundingClientRect();
  const b = second.getBoundingClientRect();
  const y = (r) => r.top + r.height * 0.56;
  const size = nib() * (W < 760 ? 1.2 : 1.5);
  const lines = [];
  const strike = (x0, x1, yy) => lines.push(curve([[x0, yy + 5], [x0 + (x1 - x0) * 0.35, yy - 5], [x0 + (x1 - x0) * 0.7, yy + 3], [x1, yy - 8]]));
  if (Math.abs(a.top - b.top) < 4) strike(a.left - 8, b.right + 12, y(a));
  else { strike(a.left - 6, a.right + 8, y(a)); strike(b.left - 6, b.right + 8, y(b)); }
  const left = (Math.abs(a.top - b.top) < 4 ? b.right : a.right) + W * 0.035;
  const room = W - left - (W < 760 ? 18 : 30);
  const k = Math.min(room / 4.55, (a.height * 0.86) / 1.9);
  const base = a.top + a.height * 0.5 + k * 0.92;
  const x0 = left + (room - k * 4.5) / 2;
  for (const s of RUSHI) lines.push(curve(s.map(([x, yy]) => [x0 + (x + yy * -0.06) * k, base + (yy - x * 0.035) * k])));
  let wait = 500;
  for (const pts of lines) {
    const mark = { ink: "red", size, pts: toSheet(pts), page: true };
    const long = pts.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
    const time = Math.max(70, Math.min(420, long * 1.1));
    if (animate) { draw(mark, { wait, time }); wait += time + 70; } else marks.push(mark);
  }
}
function loop(el) { // one confident lap and a bit, never the same twice
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height * 0.54;
  const a = Math.min(r.width / 2 + 16, cx - 6, W - cx - 6);
  const b = Math.max(18, Math.min(r.height * 0.54, H * 0.17));
  const from = -2.2 + Math.random() * 0.5;
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const g = from + t * (Math.PI * 2 + 0.55);
    const grow = 1 + (t - 0.5) * 0.09;
    pts.push([cx + Math.cos(g) * a * grow, cy + Math.sin(g) * b * grow * (1 + 0.05 * Math.sin(g * 2 + from))]);
  }
  return toSheet(pts);
}

/* ---------- did they circle something? */
function circled(pts) {
  if (pts.length < 8) return null;
  let long = 0;
  let turn = 0;
  for (let i = 1; i < pts.length; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  for (let i = 1; i < pts.length; i++) {
    let d = Math.atan2(pts[i][1] - cy, pts[i][0] - cx) - Math.atan2(pts[i - 1][1] - cy, pts[i - 1][0] - cx);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    turn += d;
  }
  if (Math.abs(turn) < 4.7 || long < 90 || box.y1 - box.y0 < 18) return null;
  let best = null;
  for (const el of words) {
    const r = el.getBoundingClientRect();
    const w = Math.min(r.right, box.x1) - Math.max(r.left, box.x0);
    const h = Math.min(r.bottom, box.y1) - Math.max(r.top, box.y0);
    if (w <= 0 || h <= 0) continue;
    const of = (w * h) / (r.width * r.height); // how much of the word is inside
    const fit = (w * h) / ((box.x1 - box.x0) * (box.y1 - box.y0)); // and how much of the loop is the word
    const score = of * 0.7 + fit;
    if (of > 0.42 && (!best || score > best.score)) best = { el, score };
  }
  return best?.el || null;
}

/* ---------- the hand */
let start = null;
let caught = false;
const here = (e) => [e.clientX / W, e.clientY / H];
sheet.addEventListener("pointerdown", (e) => {
  if (e.button || e.target.closest("#tray")) return;
  shut();
  start = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 };
  live = { ink, pts: [here(e)], mine: true };
  caught = false;
});
addEventListener("pointermove", (e) => {
  if (!live || e.pointerId !== start.id) return;
  for (const p of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const [x, y] = here(p);
    const [lx, ly] = live.pts.at(-1);
    if (Math.hypot((x - lx) * W, (y - ly) * H) > 2.5) live.pts.push([x, y]);
  }
  start.far = Math.max(start.far, Math.hypot(e.clientX - start.x, e.clientY - start.y));
  if (start.far > 8) caught = true;
  if (!running) show();
});
function lift(e) {
  if (!live || e.pointerId !== start.id) return;
  const mark = live;
  live = null;
  if (start.far <= 8) { show(); return; } // a tap: the click handler takes it
  marks.push(mark);
  stroke(wet, mark);
  show();
  save();
  const el = circled(mark.pts.map(([x, y]) => [x * W, y * H]));
  if (el) open(el, false);
}
addEventListener("pointerup", lift);
addEventListener("pointercancel", lift);
sheet.addEventListener("dragstart", (e) => e.preventDefault());
sheet.addEventListener("click", (e) => {
  const el = e.target.closest(".word");
  if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  if (caught && e.detail) { caught = false; return; }
  open(el, true);
});

/* ---------- opening */
let from = null;
function open(el, byPage) {
  const go = () => {
    if (!el.dataset.open) { location.href = el.href; return; }
    from = el;
    document.querySelectorAll("article").forEach((a) => a.classList.toggle("on", a.id === `p-${el.dataset.open}`));
    print.scrollTop = 0;
    const r = el.getBoundingClientRect();
    const w = print.offsetWidth;
    const h = print.offsetHeight;
    // beside the word if there is room, so the loop stays in sight
    let x = r.right + 34 + w < W ? r.right + 34 : r.left - 34 - w > 0 ? r.left - 34 - w : (W - w) / 2;
    let y = r.top + r.height / 2 - h / 2;
    if (x === (W - w) / 2) y = r.top > H - r.bottom ? r.top - h - 22 : r.bottom + 22;
    x = Math.max(12, Math.min(W - w - 12, x));
    y = Math.max(12, Math.min(H - h - 12, y));
    print.style.left = `${x}px`;
    print.style.top = `${y}px`;
    print.style.setProperty("--turn", `${(x > W / 2 ? 1 : -1) * 1.5}deg`);
    print.classList.add("on");
    $("article.on").focus({ preventScroll: true });
  };
  if (byPage) draw({ ink, pts: loop(el), mine: true }, { time: 380, done: () => { save(); go(); } });
  else setTimeout(go, 90);
}
function shut(back) {
  if (!print.classList.contains("on")) return;
  print.classList.remove("on");
  if (back) from?.focus({ preventScroll: true });
}
$("#shut").addEventListener("click", () => shut(true));
addEventListener("keydown", (e) => { if (e.key === "Escape") shut(true); });

/* ---------- the tray */
function take(name) {
  ink = name;
  document.body.dataset.ink = name;
  document.querySelectorAll("#tray [data-ink]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.ink === name));
}
$("#tray").addEventListener("click", (e) => { const b = e.target.closest("[data-ink]"); if (b) take(b.dataset.ink); });
$("#wipe").addEventListener("click", () => {
  shut();
  drawing.forEach((d) => { if (d.mark.mine) d.gone = true; });
  marks = marks.filter((m) => m.page);
  save();
  if (still.matches) { redry(); show(); return; }
  // the cloth goes across once
  const t0 = performance.now();
  const old = document.createElement("canvas");
  old.width = dry.width;
  old.height = dry.height;
  old.getContext("2d").drawImage(dry, 0, 0);
  redry();
  running = true;
  requestAnimationFrame(function rub(now) {
    const f = Math.min(1, (now - t0) / 420);
    const x = f * (canvas.width + 200) - 100;
    show();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + 60, 0); ctx.lineTo(canvas.width + 400, 0); ctx.lineTo(canvas.width + 400, canvas.height); ctx.lineTo(x - 60, canvas.height);
    ctx.clip();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(old, 0, 0);
    ctx.restore();
    if (f < 1) requestAnimationFrame(rub);
    else if (drawing.length) requestAnimationFrame(frame);
    else { running = false; show(); }
  });
});

/* ---------- filling the sheet */
function fit() {
  W = innerWidth;
  H = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  for (const c of [canvas, dry]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  const phone = W < 760;
  root.style.setProperty("--name", `${phone ? Math.min(W * 0.27, H * 0.155) : Math.min(W * 0.18, H * 0.34)}px`);
  const block = $("#words");
  const list = $("ul", block);
  list.style.alignSelf = "start";
  let low = 20;
  let high = 260;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    root.style.setProperty("--size", `${mid}px`);
    const wide = Math.max(...words.slice(1, 8).map((w) => w.offsetWidth));
    const rows = new Set(words.slice(1, 8).map((w) => w.parentElement.offsetTop)).size;
    if (list.offsetHeight <= block.clientHeight - 14 && (phone || rows <= 3) && wide <= block.clientWidth) low = mid;
    else high = mid;
  }
  root.style.setProperty("--size", `${low}px`);
  list.style.alignSelf = "";
}
let ready = false;
function begin(animate) {
  fit();
  marks = marks.filter((m) => !m.page);
  drawing.length = 0;
  redry();
  correct(animate && !still.matches);
  redry();
  show();
}
const faces = Promise.all(['800 90px "Darker Grotesque"', '500 20px "Darker Grotesque"', '400 90px "Bodoni Moda"'].map((f) => document.fonts.load(f)));
let late = true;
await Promise.race([faces.then(() => { late = false; }, () => {}), new Promise((r) => setTimeout(r, 1800))]);
try { marks = (JSON.parse(store.get("marker:ink")) || []).filter((m) => INKS[m.ink] && Array.isArray(m.pts) && m.pts.length).map((m) => ({ ...m, mine: true })); } catch { marks = []; }
begin(true);
ready = true;
if (late) faces.then(() => begin(false), () => {});
addEventListener("resize", () => { if (ready && (innerWidth !== W || innerHeight !== H)) { shut(); begin(false); } });
