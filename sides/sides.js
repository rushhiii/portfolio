import { load, room } from "./room.js";

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const html = document.documentElement, main = $("main"), words = $("header"), still = matchMedia("(prefers-reduced-motion: reduce)");
const items = $$("#rows li"), buttons = items.map((li) => $("button", li)), panels = $$(".panel"), LAST = items.length - 1;
const LOOK = { paint: ["#fff3e2", "#47162a", "#a8341a", "#c8431f"], ground: "#ee5a2b", shade: "#d3461d" };

let art, shape, shapes = {}, V = {}, E = {}, open = -1, held = null, ended = false, frame = 0, last = 0, lean = { x: 0, y: 0, tx: 0, ty: 0 };
// turn: 0 reads the name, 1 reads the other side. y: top of the storey, in window pixels.
const rows = items.map((_, i) => ({ on: i < LAST, turn: 0, to: 0, v: 0, y: 0, ty: 0, vy: 0, wait: 0, glow: 0, tg: 0, extra: 0 }));

const spring = (o, x, v, to, k, c, dt) => { o[v] += ((to - o[x]) * k - o[v] * c) * dt; o[x] += o[v] * dt; };
const high = (i) => (shape.rows[i].h + shape.plate) * V.stretch;

function place(jump) {
  const w = innerWidth, h = innerHeight, tall = w < 820 || w / h < 1.15;
  html.classList.toggle("tall", tall);
  const next = shapes[tall ? "tall" : "wide"];
  if (!next) return false;
  if (shape !== next) { shape = next; art.use(shape); }
  const rem = 32, n = ended ? LAST + 1 : LAST, design = shape.rows.slice(0, n).reduce((s, r) => s + r.h + shape.plate, 0);
  let top, bottom, width, x;
  if (tall) {
    const edge = w < 500 ? 16 : 28; html.style.setProperty("--edge", edge + "px");
    top = edge + $("header").offsetHeight + 14; bottom = 66; width = Math.min(w - edge * 2, (h - top - bottom) * shape.width / design / .72); x = (w - width) / 2;
  } else {
    html.style.setProperty("--edge", rem + "px"); top = 34; bottom = 34;
    width = Math.min((h - top - bottom) * shape.width / design, w - 32 * 2 - 270); x = w - rem - width;
  }
  const room = h - top - bottom, scale = width / shape.width;
  const stretch = Math.max(scale * .72, Math.min(room / design, scale * 1.24));
  const used = design * stretch; let y = tall ? top : Math.max(top, (h - used) / 2);
  V = { w, h, tall, x, width, scale, stretch, top: y, room };
  html.style.setProperty("--x", x + "px"); html.style.setProperty("--w", width + "px");
  html.style.setProperty("--top", (tall ? parseFloat(html.style.getPropertyValue("--edge")) : y - 4) + "px"); html.style.setProperty("--col", Math.min(w * .258, x - rem - 28) + "px");
  V.rest = shape.rows.map((r) => { const at = y; y += (r.h + shape.plate) * stretch; return at; });
  html.style.setProperty("--shut", all.offsetTop + words.offsetTop + "px");
  V.wordsEnd = words.offsetTop + words.offsetHeight;
  part();
  if (jump) { for (const r of rows) { r.y = r.ty; r.vy = 0; } E = { ...V }; }
  wake(); return true;
}

function part() { // storeys slide along the pole to make room for what is open
  if (open < 0) { rows.forEach((r, i) => { r.ty = r.on ? V.rest[i] : V.h + 40; }); return; }
  const top = V.tall ? 18 : V.top, gap = V.tall ? 16 : 24, p = panels[open], at = top + high(open) + gap;
  html.style.setProperty("--pt", at + "px"); html.style.setProperty("--ph", "auto");
  const most = V.h - at - (V.tall ? 66 : 28), tall = Math.min(p.scrollHeight, most);
  html.style.setProperty("--ph", tall + "px");
  let up = top, down = V.tall ? V.h + 30 : at + tall + gap;
  rows[open].ty = top;
  for (let i = open - 1; i >= 0; i--) { up -= high(i); rows[i].ty = up; }
  for (let i = open + 1; i < rows.length; i++) { rows[i].ty = rows[i].on ? down : V.h + 40; down += high(i); }
}

function mark(i) { buttons[i].setAttribute("aria-label", `${$(".a", items[i]).textContent}, ${$(".b", items[i]).textContent}`); }
function turn(i, to, wait = 0) {
  rows[i].to = to; rows[i].wait = still.matches ? 0 : wait;
  if (!ended && rows.slice(0, LAST).every((r) => r.to === 1)) finish(wait);
  wake();
}
function finish(wait) { // everything has been turned: one more storey comes up from below
  ended = true;
  setTimeout(() => { rows[LAST].on = true; items[LAST].classList.add("up"); place(); }, still.matches ? 0 : wait + 1100);
}
function show(i) {
  if (open === i) return hide();
  if (open >= 0) { panels[open].classList.remove("on"); buttons[open].setAttribute("aria-expanded", "false"); }
  open = i; turn(i, 1); main.classList.add("open"); panels[i].scrollTop = 0;
  $$("img", panels[i]).forEach((m) => { m.loading = "eager"; });
  buttons[i].setAttribute("aria-expanded", "true"); panels[i].classList.add("on"); part(); wake();
}
function hide() {
  if (open < 0) return;
  const i = open; open = -1; panels[i].classList.remove("on"); buttons[i].setAttribute("aria-expanded", "false"); main.classList.remove("open");
  if (panels[i].contains(document.activeElement) || document.activeElement === shut) buttons[i].focus({ preventScroll: true });
  part(); wake();
}

function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
function tick(now) {
  frame = 0;
  const dt = Math.max(0, Math.min(.04, (now - last) / 1000)), steps = Math.max(1, Math.ceil(dt / .008)); last = now;
  let busy = held != null, sway = 0, over = 0;
  for (const k of ["x", "width", "scale", "stretch"]) { E[k] += (V[k] - E[k]) * (still.matches ? 1 : 1 - Math.exp(-dt * 8)); if (Math.abs(V[k] - E[k]) > .002 * V[k]) busy = true; else E[k] = V[k]; }
  for (const r of rows) {
    if (r.wait > 0) { r.wait -= dt * 1000; busy = true; } else if (still.matches) { r.turn = r.to; r.y = r.ty; r.v = r.vy = 0; }
    else for (let s = 0; s < steps; s++) { if (held?.r !== r) spring(r, "turn", "v", r.to + r.extra, 62, 11.5, dt / steps); spring(r, "y", "vy", r.ty, 90, 17, dt / steps); }
    r.glow += (r.tg - r.glow) * (1 - Math.exp(-dt * 14));
    const off = Math.abs(r.to + r.extra - r.turn) + Math.abs(r.v) * .2 + (Math.abs(r.ty - r.y) + Math.abs(r.vy) * .1) / 300 + Math.abs(r.tg - r.glow) * .2;
    if (off > .0008) busy = true; else if (held?.r !== r) { r.turn = r.to + r.extra; r.y = r.ty; r.v = r.vy = 0; r.glow = r.tg; }
    const round = r.on ? Math.max(0, Math.sin(Math.max(0, Math.min(1, r.turn)) * Math.PI)) : 0;
    sway += round; if (r.y < V.wordsEnd) over = Math.max(over, round);
  }
  lean.x += (lean.tx - lean.x) * (1 - Math.exp(-dt * 7)); lean.y += (lean.ty - lean.y) * (1 - Math.exp(-dt * 7));
  if (Math.abs(lean.tx - lean.x) + Math.abs(lean.ty - lean.y) > .0004) busy = true; else { lean.x = lean.tx; lean.y = lean.ty; }
  // a row swinging round is half as wide again: step back from it, and let it pass over the words
  const back = 1 - .16 * Math.min(1, sway / 4); words.style.opacity = V.tall ? "" : 1 - Math.min(1, over * 1.6);
  const pitch = lean.y + (still.matches ? 0 : Math.min(1, sway * .6) * .15);
  art.draw({ ...LOOK, w: V.w, h: V.h, dpr: Math.min(2, devicePixelRatio || 1), x: E.x + E.width / 2 - V.w / 2, width: E.width, scale: E.scale * back, stretch: E.stretch * back, yaw: lean.x, pitch, soft: 5 * V.scale + 2,
    rows: rows.map((r, i) => ({ on: r.on, turn: r.turn + drag(i), glow: r.glow, y: (V.h / 2 - r.y - high(i)) * back })) });
  rows.forEach((r, i) => { items[i].style.transform = `translateY(${r.y}px)`; items[i].style.height = high(i) + "px"; });
  if (busy) wake();
}
// a storey rubs on the ones it stands between, so they give a little as it goes round
const drag = (i) => still.matches ? 0 : [-1, 1].reduce((s, d) => { const r = rows[i + d]; return s + (r?.on && open < 0 ? Math.sin(Math.max(0, Math.min(1, r.turn)) * Math.PI) * .045 : 0); }, 0) * (rows[i].turn > .5 ? -1 : 1);

/* hands */
buttons.forEach((b, i) => {
  const r = rows[i]; mark(i);
  b.addEventListener("pointerdown", (e) => { if (e.button || held) return; held = { r, i, x: e.clientX, from: r.turn, id: e.pointerId, moved: false, at: e.timeStamp, px: e.clientX, speed: 0 }; b.setPointerCapture(e.pointerId); r.extra = 0; wake(); });
  b.addEventListener("pointermove", (e) => {
    if (held?.r !== r || e.pointerId !== held.id) return;
    const dx = e.clientX - held.x; if (!held.moved && Math.abs(dx) < 6) return;
    held.moved = true; const dt = Math.max(1, e.timeStamp - held.at);
    held.speed = held.speed * .5 + (e.clientX - held.px) / dt * .5; held.at = e.timeStamp; held.px = e.clientX;
    let t = held.from - dx / (V.width * .62); if (t < 0) t = -.22 * (1 - Math.exp(t * 3)); if (t > 1) t = 1 + .22 * (1 - Math.exp((1 - t) * 3));
    r.turn = t; r.v = 0; wake();
  });
  const drop = (e) => {
    if (held?.r !== r || e.pointerId !== held.id) return;
    const h = held; held = null; if (!h.moved) { r.turn = h.from; return wake(); }
    b.dataset.dragged = "1"; setTimeout(() => delete b.dataset.dragged, 60);
    const v = -h.speed * 1000 / (V.width * .62), side = Math.round(h.from), pull = r.turn - h.from;
    // past halfway, thrown, or pulled against the stop: any of them takes it round
    const go = Math.abs(pull) > .38 || Math.abs(v) > .9 || (pull * (side ? -1 : 1) < -.1);
    r.v = Math.max(-6, Math.min(6, v)); turn(i, go ? 1 - side : side);
  };
  b.addEventListener("pointerup", drop); b.addEventListener("pointercancel", drop);
  b.addEventListener("click", (e) => { if (b.dataset.dragged) return e.preventDefault(); show(i); });
  b.addEventListener("pointerenter", (e) => { if (e.pointerType !== "mouse") return; r.tg = 1; if (open !== i && !still.matches) r.extra = r.to ? -.055 : .055; wake(); });
  b.addEventListener("pointerleave", () => { r.tg = 0; r.extra = 0; wake(); });
  b.addEventListener("dragstart", (e) => e.preventDefault());
});
const all = $("#all");
all.addEventListener("click", () => { const some = rows.slice(0, LAST).some((r) => !r.to); rows.forEach((r, i) => { if (i < LAST) turn(i, some ? 1 : 0, i * 70); }); });

const shut = Object.assign(document.createElement("button"), { type: "button", className: "shut", textContent: "Put it back" });
main.append(shut); shut.addEventListener("click", hide);
addEventListener("click", (e) => { if (open >= 0 && !e.target.closest("button, a, .panel")) hide(); });
const step = (d) => { let i = open + d; if (i >= 0 && i < rows.length && rows[i].on) show(i); };
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === "Escape") return hide();
  const i = buttons.indexOf(document.activeElement);
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") { if (i >= 0) { turn(i, rows[i].to ? 0 : 1); e.preventDefault(); } }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const d = e.key === "ArrowDown" ? 1 : -1; e.preventDefault();
    if (open >= 0) { step(d); buttons[open].focus({ preventScroll: true }); } else { const n = Math.max(0, Math.min(ended ? LAST : LAST - 1, i + d)); buttons[n].focus({ preventScroll: true }); }
  }
});
let spun = 0, rest = 0, calm = 0;
const flat = () => { lean.tx = lean.ty = 0; wake(); }; // square-on again, so the words read as type
addEventListener("wheel", (e) => { // the wheel goes down the tower a storey at a time
  if (e.ctrlKey) return; e.preventDefault();
  const p = panels[open]; if (p && p.scrollHeight > p.clientHeight + 2 && e.target.closest(".panel")) { p.scrollTop += e.deltaY; return; }
  if (e.timeStamp - rest > 260) spun = 0; rest = e.timeStamp; spun += e.deltaY * (e.deltaMode ? 24 : 1);
  if (Math.abs(spun) < (open >= 0 ? 160 : 70)) return;
  const d = Math.sign(spun); spun = 0; if (open >= 0) return step(d);
  const n = d > 0 ? rows.findIndex((r, i) => r.on && !r.to && i < LAST) : rows.findLastIndex((r, i) => r.on && r.to && i < LAST); if (n >= 0) turn(n, d > 0 ? 1 : 0);
}, { passive: false });
addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || still.matches || held) return; const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; lean.tx = -x * .045; lean.ty = (y + .2) * .03; wake(); clearTimeout(calm); calm = setTimeout(flat, 1400); });
html.addEventListener("pointerleave", flat);
addEventListener("resize", () => { if (shape) { const want = place(true); if (!want) fetchShape().then(() => place(true)); } });

const fetchShape = async () => { const k = innerWidth < 820 || innerWidth / innerHeight < 1.15 ? "tall" : "wide"; shapes[k] ??= await load(k); };
async function start() {
  art = room($("#room")); if (!art) return;
  await Promise.all([fetchShape(), Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))])]);
  html.classList.add("live"); place(true);
  if (!still.matches) rows.forEach((r, i) => { r.turn = .5 - i * .012; r.wait = 350 + i * 75; });
  tick(performance.now()); main.classList.add("ready"); html.classList.add("ready"); document.fonts.ready.then(() => place(true));
  $("#room").addEventListener("webglcontextlost", (e) => { e.preventDefault(); }); $("#room").addEventListener("webglcontextrestored", () => location.reload());
}
start().catch((e) => { html.className = ""; console.error(e); });
