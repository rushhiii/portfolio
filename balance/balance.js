import { hang, PIECES, TALL, WIDE } from "./hang.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const stage = $("#stage");
const wires = $("#wires");
const pen = wires.getContext("2d");
const name = $("h1");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const small = matchMedia("(max-width: 899px)");
const LAST = "write";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// The faces come first: everything is measured with them, and nothing listens until they are in.
const faces = Promise.all(['400 100px "Boldonse"', '700 20px "Schibsted Grotesk"'].map((f) => document.fonts.load(f)));
let late = true;
await Promise.race([faces.then(() => { late = false; }, () => {}), wait(1500)]);

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } },
};

/* ---------- the pieces and their shadows */
const els = new Map($$(".piece").map((el) => [el.dataset.id, el]));
const shadows = new Map();
for (const [id, el] of els) {
  const shadow = document.createElement("div");
  shadow.className = "shadow";
  shadow.append($("svg", el).cloneNode(true));
  $("#shadows").append(shadow);
  shadows.set(id, shadow);
}
const projects = [...els.keys()].filter((id) => id !== LAST);
const seen = new Set((store.get("balance:seen") || "").split(",").filter((id) => projects.includes(id)));
const done = () => seen.size === projects.length;

/* ---------- state */
let plan;
let mobile;
let spread = 0;
let u = 1; // screen px in one plan unit
let left = 0;
let drop = 0; // how far above its place the mobile still is
let ratio = 1;
let ink = "";
let shade = "";
let running = false;
let last = 0;
let breeze = !still.matches;
let taken = null;

function build() {
  mobile = hang(plan, spread);
  for (const p of mobile.pieces.values()) {
    p.face = p.turn = seen.has(p.id) || (p.id === LAST && done()) ? Math.PI : 0;
    if (p.id === LAST && !done()) mobile.load(LAST, false);
    if (p.id === taken) mobile.load(taken, false);
  }
  mobile.air = breeze ? 1 : 0;
  mobile.rest();
  els.get(LAST).toggleAttribute("data-off", !done());
  shadows.get(LAST).hidden = !done();
}

function fitName() {
  name.style.setProperty("--name-size", "100px");
  const range = document.createRange();
  range.selectNodeContents(name);
  const wide = range.getBoundingClientRect().width;
  const room = $("header").clientWidth - 2 * parseFloat(getComputedStyle($("header")).paddingLeft);
  name.style.setProperty("--name-size", `${(100 * room) / wide}px`);
}

function size(again = true) {
  const was = plan;
  plan = small.matches ? TALL : WIDE;
  fitName();
  const W = root.clientWidth;
  const rest = $("header").offsetHeight + $("footer").offsetHeight;
  if (small.matches) {
    u = Math.min(W / plan.width, Math.max((innerHeight - rest) / plan.height, (0.84 * W) / plan.width), 1.5);
    stage.style.setProperty("--stage", `${plan.height * u}px`);
  } else {
    // The lowest pieces may hang in front of the wall beside the words, never over them.
    u = Math.max(Math.min(W / plan.width, (innerHeight - $("footer").offsetHeight - name.offsetHeight * 0.8) / plan.height), 0.72);
    $("main").style.minHeight = `${plan.height * u + name.offsetHeight * 0.8}px`;
  }
  if (small.matches) $("main").style.minHeight = "";
  if (again && root.clientWidth !== W) { size(false); return; } // a scrollbar came or went
  const wide = Math.min(Math.max(W / (plan.width * u), 1), small.matches ? 1.15 : 1.3);
  if (was !== plan || Math.abs(wide - spread) > 0.01) {
    spread = wide;
    build();
  }
  left = (W - plan.width * spread * u) / 2;
  ratio = Math.min(devicePixelRatio || 1, 2);
  wires.width = Math.round(stage.clientWidth * ratio);
  wires.height = Math.round(stage.clientHeight * ratio);
  for (const [id, el] of els) {
    el.style.width = `${PIECES[id][0] * plan.scale * u}px`;
    shadows.get(id).style.width = el.style.width;
  }
  paint();
}
function paint() {
  const css = getComputedStyle(root);
  ink = css.getPropertyValue("--ink");
  shade = css.getPropertyValue("--shade");
}

/* ---------- drawing */
const X = (p) => left + p.x * u;
const Y = (p) => (p.y - drop) * u;

function trace(dx, dy, thin) {
  pen.beginPath();
  for (const { a, b, slack } of mobile.links) {
    if (!slack) continue;
    pen.moveTo(X(a) + dx, Y(a) + dy);
    pen.lineTo(X(b) + dx, Y(b) + dy);
  }
  if (drop > 0) { pen.moveTo(X(mobile.ceiling) + dx, 0); pen.lineTo(X(mobile.ceiling) + dx, Y(mobile.ceiling) + dy); }
  pen.lineWidth = thin * 0.6;
  pen.stroke();
  pen.beginPath();
  for (const { a, top, b } of mobile.arms) { // each arm is one bent wire through its fulcrum
    const [ax, ay, tx, ty, bx, by] = [X(a), Y(a), X(top), Y(top), X(b), Y(b)];
    const run = Math.hypot(bx - ax, by - ay) || 1;
    const [sx, sy] = [(bx - ax) / run, (by - ay) / run];
    const one = Math.hypot(tx - ax, ty - ay) * 0.45;
    const two = Math.hypot(bx - tx, by - ty) * 0.45;
    pen.moveTo(ax + dx, ay + dy);
    pen.quadraticCurveTo(tx - sx * one + dx, ty - sy * one + dy, tx + dx, ty + dy);
    pen.quadraticCurveTo(tx + sx * two + dx, ty + sy * two + dy, bx + dx, by + dy);
  }
  pen.lineWidth = thin;
  pen.stroke();
}

function draw() {
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, stage.clientWidth, stage.clientHeight);
  pen.lineCap = pen.lineJoin = "round";
  const far = 20 * u;
  pen.strokeStyle = shade;
  trace(far * 1.1, far * 1.5, 2.6 * Math.max(u, 0.8));
  pen.strokeStyle = ink;
  trace(0, 0, 2.6 * Math.max(u, 0.8));

  for (const p of mobile.pieces.values()) {
    const s = plan.scale * u;
    const angle = Math.atan2(p.top.x - p.mid.x, p.mid.y - p.top.y);
    const cos = Math.cos(p.turn);
    const flat = Math.sign(cos || 1) * Math.max(Math.abs(cos), 0.035); // edge on, a sheet is still a line
    const inner = `rotate(${angle.toFixed(4)}rad) scaleX(${flat.toFixed(4)}) translate(${((-p.w * s) / 2).toFixed(2)}px, ${(-PIECES[p.id][2] * s).toFixed(2)}px)`;
    const el = els.get(p.id);
    el.style.transform = `translate(${X(p.top).toFixed(2)}px, ${Y(p.top).toFixed(2)}px) ${inner}`;
    shadows.get(p.id).style.transform = `translate(${(X(p.top) + far * 1.1).toFixed(2)}px, ${(Y(p.top) + far * 1.5).toFixed(2)}px) ${inner}`;
    const back = cos < 0;
    if (p.back !== back) {
      p.back = back;
      el.classList.toggle("back", back);
      $("g", el).setAttribute("transform", back ? `translate(${p.w} 0) scale(-1 1)` : "");
    }
    // the hook: bare when nothing hangs on it
    pen.beginPath();
    pen.arc(X(p.top), Y(p.top) + (p.on ? 0 : 5 * u), (p.on ? 3.2 : 5) * Math.max(u, 0.8), 0, 7);
    pen.lineWidth = 2;
    pen.stroke();
  }
}

/* ---------- time */
function frame(now) {
  const passed = Math.min((now - last) / 1000, 0.05);
  last = now;
  mobile.step(passed);
  draw();
  running = !document.hidden && (breeze || mobile.held || drop > 0 || mobile.energy > 3);
  if (running) requestAnimationFrame(frame);
}
function go() {
  if (still.matches && !breeze && !mobile.held) { mobile.rest(); draw(); return; }
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) go(); });

/* ---------- the hand: push past a piece, pull it, or tap it */
const at = (e) => {
  const box = stage.getBoundingClientRect();
  return { x: (e.clientX - box.left - left) / u, y: (e.clientY - box.top) / u + drop };
};
let before = null;
addEventListener("pointermove", (e) => {
  const now = at(e);
  const { held } = mobile;
  if (held?.id === e.pointerId) {
    Object.assign(held, { x: now.x - held.dx, y: now.y - held.dy });
    held.far = Math.max(held.far, Math.hypot(e.clientX - held.sx, e.clientY - held.sy));
    held.piece.spin += (now.x - held.lx) * 0.02;
    held.lx = now.x;
  } else if (before && e.pointerType === "mouse" && !taken && !still.matches) {
    // A hand moving past stirs the air near it.
    const dx = Math.max(-60, Math.min(60, now.x - before.x));
    if (Math.abs(dx) > 1) {
      for (const p of mobile.pieces.values()) {
        const close = 1 - Math.hypot(p.mid.x - now.x, p.mid.y - now.y) / 130;
        if (close <= 0) continue;
        p.mid.vx += dx * close * 1.6;
        p.spin += dx * close * 0.035 * (now.y > p.mid.y ? 1 : -1);
        go();
      }
    }
  }
  before = now;
}, { passive: true });

let swallow = false;
for (const [id, el] of els) {
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const p = mobile.pieces.get(id);
    const now = at(e);
    el.setPointerCapture(e.pointerId);
    mobile.held = { id: e.pointerId, piece: p, point: p.mid, x: p.mid.x, y: p.mid.y, dx: now.x - p.mid.x, dy: now.y - p.mid.y, lx: now.x, sx: e.clientX, sy: e.clientY, far: 0 };
    root.classList.add("holding");
    go();
  });
  const letGo = (e) => {
    if (mobile.held?.id !== e.pointerId) return;
    swallow = mobile.held.far > 7;
    mobile.held = null;
    root.classList.remove("holding");
    go();
  };
  el.addEventListener("pointerup", letGo);
  el.addEventListener("pointercancel", letGo);
  el.addEventListener("dragstart", (e) => e.preventDefault());
  el.addEventListener("click", (e) => {
    if (swallow) { swallow = false; e.preventDefault(); return; }
    if (id === LAST || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    take(id);
  });
  el.addEventListener("focus", () => { if (el.matches(":focus-visible")) { mobile.pieces.get(id).spin += 1.2; go(); } });
}

/* ---------- taking one down */
const line = document.createElement("i");
line.id = "line";

function place(sheet, id) {
  const p = mobile.pieces.get(id);
  const W = root.clientWidth;
  const w = sheet.offsetWidth;
  const h = sheet.offsetHeight;
  const home = left + p.top.x * u;
  // It is read on the far side, so the lean it leaves behind stays in view.
  const x = small.matches ? (W - w) / 2 : home < W / 2 ? W - w - Math.max(28, W * 0.06) : Math.max(28, W * 0.06);
  const y = small.matches ? Math.max(innerHeight - h - 16, 16) : Math.max((innerHeight - h) * 0.45, 16);
  sheet.style.left = `${x}px`;
  sheet.style.top = `${y}px`;
  line.style.left = `${x + w / 2 - 1}px`;
  line.style.height = `${y + 18}px`;
}

/* From where the piece hangs to where the sheet will: it turns over on the way. */
function flight(sheet, id) {
  const from = els.get(id).getBoundingClientRect();
  const p = mobile.pieces.get(id);
  const to = { x: sheet.offsetLeft, y: sheet.offsetTop, w: sheet.offsetWidth };
  const box = stage.getBoundingClientRect();
  const dx = box.left + X(p.top) - (to.x + to.w / 2);
  const dy = box.top + Y(p.top) - to.y;
  const scale = Math.max(from.height / sheet.offsetHeight, 0.12);
  return [
    { transform: `perspective(1400px) translate(${dx}px, ${dy}px) scale(${scale}) rotateY(-88deg)`, opacity: 1 },
    { transform: "perspective(1400px) translate(0, 0) scale(1) rotateY(0deg)", opacity: 1 },
  ];
}

function take(id, { quiet = false } = {}) {
  if (taken) return;
  taken = id;
  const sheet = document.getElementById(id);
  const p = mobile.pieces.get(id);
  sheet.showModal();
  sheet.scrollTop = 0;
  place(sheet, id);
  sheet.append(line);
  history.replaceState(null, "", `#${id}`);
  const frames = flight(sheet, id);
  els.get(id).setAttribute("data-off", "");
  shadows.get(id).hidden = true;
  mobile.load(id, false);
  p.top.vy -= 260; // the hook springs up as the weight leaves it
  seen.add(id);
  store.set("balance:seen", [...seen].join());
  p.face = Math.PI;
  if (!still.matches && !quiet) {
    sheet.animate(frames, { duration: 620, easing: "cubic-bezier(.25, .9, .25, 1)" });
    sheet.animate([{ rotate: "0deg" }, { rotate: "1.1deg", offset: 0.25 }, { rotate: "-.7deg", offset: 0.5 }, { rotate: "0.3deg", offset: 0.75 }, { rotate: "0deg" }], { duration: 2400, delay: 380, easing: "ease-in-out" });
  }
  go();
}

async function putBack(sheet) {
  const id = taken;
  if (!id || sheet.dataset.leaving) return;
  const p = mobile.pieces.get(id);
  if (!still.matches) {
    sheet.dataset.leaving = "";
    sheet.getAnimations().forEach((a) => a.cancel());
    await sheet.animate(flight(sheet, id).reverse(), { duration: 300, easing: "cubic-bezier(.5, 0, .8, .6)" }).finished.catch(() => {});
    delete sheet.dataset.leaving;
  }
  sheet.close();
  line.remove();
  taken = null;
  history.replaceState(null, "", location.pathname);
  p.turn = still.matches ? Math.PI : Math.PI / 2 + 0.1;
  p.spin = still.matches ? 0 : 5;
  mobile.load(id, true);
  p.mid.vy += 420; // and dips as it comes back
  els.get(id).removeAttribute("data-off");
  shadows.get(id).hidden = false;
  els.get(id).focus({ preventScroll: true });
  words();
  go();
  if (done() && !mobile.pieces.get(LAST).on) finish();
}

/* All seven seen: the empty hook gets its piece and the arms come level. */
async function finish() {
  if (!still.matches) await wait(900);
  const el = els.get(LAST);
  const p = mobile.pieces.get(LAST);
  el.removeAttribute("data-off");
  shadows.get(LAST).hidden = false;
  if (!still.matches) {
    await $("svg", el).animate([{ transform: `translateY(${-innerHeight * 0.7}px)` }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.55, 0, .9, .7)" }).finished.catch(() => {});
    p.mid.vy += 420;
    p.spin += 7;
  }
  p.face = Math.PI;
  if (still.matches) p.turn = Math.PI;
  mobile.load(LAST, true);
  go();
}

for (const sheet of $$(".sheet")) {
  sheet.addEventListener("cancel", (e) => { e.preventDefault(); putBack(sheet); });
  $("button", sheet).addEventListener("click", () => putBack(sheet));
  sheet.addEventListener("click", (e) => { // outside it
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) putBack(sheet);
  });
}

/* ---------- what the line under the name says */
function words() {
  const left = projects.length - seen.size;
  $("#hint").textContent = done() ? "That was all seven. The last piece is yours."
    : seen.size === 0 ? "Take one down and the rest will shift."
      : left === 1 ? "One more, and the empty hook gets its piece." : `${["", "", "Two", "Three", "Four", "Five", "Six"][left]} more, and the empty hook gets its piece.`;
}

/* ---------- switches */
const breezeButton = $("#breeze");
const night = $("#night");
function switches() {
  breezeButton.setAttribute("aria-pressed", breeze);
  const on = root.dataset.night === "on";
  night.setAttribute("aria-pressed", on);
  $('meta[name="theme-color"]').content = on ? "#16302d" : "#a9c9c2";
}
breezeButton.addEventListener("click", () => {
  breeze = !breeze;
  mobile.air = breeze ? 1 : 0;
  switches();
  go();
});
night.addEventListener("click", () => {
  root.dataset.night = root.dataset.night === "on" ? "off" : "on";
  store.set("balance:night", root.dataset.night);
  switches();
  paint();
  if (!running) draw();
});

/* ---------- start */
root.classList.add("set");
root.classList.toggle("coarse", matchMedia("(pointer: coarse)").matches);
words();
switches();
size();

let wasWide = innerWidth;
let wasTall = innerHeight;
addEventListener("resize", () => {
  // A phone's address bar changes the height while scrolling; that is not a new wall.
  if (innerWidth === wasWide && (small.matches || innerHeight === wasTall)) return;
  [wasWide, wasTall] = [innerWidth, innerHeight];
  size();
  if (taken) place(document.getElementById(taken), taken);
  draw();
});

// On a slow line the faces can land after all; the name is then fitted again.
if (late) faces.then(() => requestAnimationFrame(() => { size(); draw(); }), () => {});

const start = projects.find((id) => location.hash === `#${id}`);
if (still.matches || start) {
  draw();
  if (start) take(start, { quiet: true });
} else {
  // It is lowered into place, and arrives still swinging.
  for (const p of mobile.points) if (p.w) p.vx += 60;
  for (const p of mobile.pieces.values()) p.spin = 2.2 * Math.sin(p.seed * 3);
  const begun = performance.now();
  const from = plan.height + 40;
  drop = from;
  (function lower(now) {
    const t = Math.min(Math.max(now - begun, 0) / 1500, 1);
    drop = from * (1 - t) ** 3;
    if (t < 1) requestAnimationFrame(lower);
    else drop = 0;
  })(begun);
}
go();
