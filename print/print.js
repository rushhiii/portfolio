/* Rubbing a print. Each sheet has a mask that fills where the hand has pressed;
   the carved image shows only through that mask. */
import { cheer, tally } from "./menu.js";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } },
};
const INK = "#172544";
const RED = "#c43a26";
const PAPER = "#f2e6cf";
const ENOUGH = 0.66; // of the sheet rubbed, and the rest is finished for you

/* ---------- ink is never flat: speckle for the paper, streaks for the pad */
function random(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
const DAB = 128;
const dabs = [11, 23, 37, 51].map((seed) => {
  const c = canvas(DAB, DAB);
  const pen = c.getContext("2d");
  const data = pen.createImageData(DAB, DAB);
  const r = random(seed);
  const lanes = Array.from({ length: DAB }, () => 0.12 + 0.88 * r());
  for (let y = 0; y < DAB; y++) for (let x = 0; x < DAB; x++) {
    const far = Math.hypot(x - 63.5, y - 63.5) / 63.5;
    const soft = Math.min(1, Math.max(0, (1 - far) * 5));
    const lane = (lanes[y] + lanes[(y + 1) % DAB] + lanes[(y + 2) % DAB]) / 3;
    data.data[(y * DAB + x) * 4 + 3] = 255 * soft * lane * (r() > 0.4 ? 0.62 : 0.14);
  }
  pen.putImageData(data, 0, 0);
  return c;
});
const grain = (() => {
  const c = canvas(256, 256);
  const pen = c.getContext("2d");
  const data = pen.createImageData(256, 256);
  const r = random(7);
  for (let i = 3; i < data.data.length; i += 4) { const v = r(); data.data[i] = v > 0.988 ? 110 : v > 0.93 ? 214 : 255; }
  pen.putImageData(data, 0, 0);
  return c;
})();

/* ---------- the edges */
const NAMES = ["viora", "scriptable", "enso", "bashfolio", "cards", "klyvanta", "marginalia", "portrait", "roller", "star"];
const ROW = ["portrait", "viora", "star", "bashfolio", "enso", "roller", "scriptable", "klyvanta", "cards", "marginalia"];
const edges = $$(".edge > div");
let setHeight = 1;
function dressEdges() {
  const one = innerWidth > 820 ? 54 : 26;
  setHeight = one * ROW.length;
  const sets = Math.ceil(innerHeight / setHeight) + 1;
  for (const [k, edge] of edges.entries()) {
    const row = k ? [...ROW.slice(5), ...ROW.slice(0, 5)] : ROW;
    edge.replaceChildren(...Array.from({ length: sets }, () => row).flat().map((id) => {
      const el = document.createElement("i");
      el.className = "stamp";
      el.dataset.id = id;
      el.style.setProperty("--n", NAMES.indexOf(id));
      return el;
    }));
  }
  inkEdges();
  slide();
}
function inkEdges(now) {
  for (const el of $$(".stamp")) {
    const { id } = el.dataset;
    el.classList.toggle("inked", id === "roller" || (id === "star" ? done.size === prints.size : done.has(id)));
    if (id === now) { el.classList.add("now"); el.addEventListener("animationend", () => el.classList.remove("now"), { once: true }); }
  }
}
function slide() {
  const by = still.matches ? 0 : (scrollY * 0.4) % setHeight;
  edges[0].style.transform = `translateY(${-by}px)`;
  edges[1].style.transform = `translateY(${by - setHeight}px)`;
}

/* ---------- a sheet */
const prints = new Map();
const done = new Set((store.get("print:done") || "").split(",").filter(Boolean));
const COLS = 9;

class Print {
  constructor(el) {
    this.el = el;
    this.id = el.dataset.id;
    this.paper = $(".paper", el);
    this.key = $(".key", el);
    this.red = $(".red", el);
    this.rows = Math.round((COLS * el.style.getPropertyValue("--h")) / el.style.getPropertyValue("--w"));
    this.cells = new Set();
    this.last = null;
    this.sheet = canvas(1, 1);
    this.sheet.setAttribute("aria-hidden", "true");
    this.pen = this.sheet.getContext("2d");
    this.mask = canvas(this.key.width / 2, this.key.height / 2);
    this.maskPen = this.mask.getContext("2d");
    this.paper.append(this.sheet);
    this.size();
    if (done.has(this.id)) { this.fill(); el.classList.add("printed"); }
    el.classList.add("ready");
    this.loaded = this.key.decode().catch(() => {}).then(() => this.draw());
  }

  size() {
    const box = this.paper.clientWidth * 0.936;
    const w = Math.round(box * Math.min(devicePixelRatio || 1, 2));
    if (w === this.sheet.width || !w) return;
    this.sheet.width = w;
    this.sheet.height = Math.round((w * this.key.height) / this.key.width);
    this.draw();
  }

  /* the carved image, seen only where the mask has ink */
  draw(x = 0, y = 0, w = 1, h = 1) {
    if (!this.key.complete || !this.key.naturalWidth) return;
    const { pen, sheet } = this;
    const [W, H] = [sheet.width, sheet.height];
    const [ax, ay] = [Math.max(0, Math.floor(x * W)), Math.max(0, Math.floor(y * H))];
    const [bx, by] = [Math.min(W, Math.ceil((x + w) * W)), Math.min(H, Math.ceil((y + h) * H))];
    if (bx <= ax || by <= ay) return;
    pen.save();
    pen.beginPath();
    pen.rect(ax, ay, bx - ax, by - ay);
    pen.clip();
    pen.clearRect(ax, ay, bx - ax, by - ay);
    pen.drawImage(this.key, 0, 0, W, H);
    pen.globalCompositeOperation = "destination-in";
    pen.drawImage(this.mask, 0, 0, W, H);
    pen.restore();
  }

  /* press at (x, y), both 0 to 1, moving in direction `angle` */
  press(x, y, angle = 0) {
    const { mask, maskPen: pen } = this;
    const across = mask.width * 0.27;
    pen.save();
    pen.translate(x * mask.width, y * mask.height);
    pen.rotate(angle);
    pen.drawImage(dabs[(Math.random() * 4) | 0], -across / 2, -across / 2, across, across);
    pen.restore();
    const reach = 0.105;
    for (let c = 0; c < COLS; c++) for (let r = 0; r < this.rows; r++) {
      const dx = (c + 0.5) / COLS - x;
      const dy = (((r + 0.5) / this.rows - y) * mask.height) / mask.width;
      if (dx * dx + dy * dy < reach * reach) this.cells.add(r * COLS + c);
    }
  }

  rub(x, y) {
    if (this.busy || this.el.classList.contains("printed")) return;
    const from = this.last || { x, y };
    this.last = { x, y };
    const tall = this.mask.height / this.mask.width;
    const length = Math.hypot(x - from.x, (y - from.y) * tall);
    const angle = Math.atan2((y - from.y) * tall, x - from.x);
    const n = Math.min(40, Math.max(1, Math.ceil(length / 0.03)));
    for (let i = 1; i <= n; i++) this.press(from.x + ((x - from.x) * i) / n, from.y + ((y - from.y) * i) / n, angle);
    const pad = 0.15;
    this.draw(Math.min(x, from.x) - pad, Math.min(y, from.y) - pad / tall, Math.abs(x - from.x) + 2 * pad, Math.abs(y - from.y) + (2 * pad) / tall);
    if (this.cells.size / (COLS * this.rows) > ENOUGH) this.finish();
  }

  fill() {
    const { maskPen: pen, mask } = this;
    pen.save();
    pen.fillStyle = pen.createPattern(grain, "repeat");
    pen.fillRect(0, 0, mask.width, mask.height);
    pen.restore();
  }

  /* the rest is rubbed for you, then the sheet lifts and takes its second colour */
  async finish() {
    if (this.busy || this.el.classList.contains("printed")) return;
    this.busy = true;
    const button = $(`.press[data-for="${this.id}"]`);
    if (!still.matches) {
      await this.loaded;
      const left = [];
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < COLS; c++) {
        const col = r % 2 ? COLS - 1 - c : c;
        if (!this.cells.has(r * COLS + col)) left.push([(col + 0.5) / COLS, (r + 0.5) / this.rows]);
      }
      const each = Math.max(1, Math.ceil(left.length / 34));
      while (left.length) {
        for (const [x, y] of left.splice(0, each)) this.press(x, y, (Math.random() - 0.5) * 0.4);
        this.draw();
        await new Promise(requestAnimationFrame);
      }
    }
    this.fill();
    this.draw();
    if (!still.matches) {
      const lift = this.paper.animate(
        [{ transform: "none" }, { transform: "translateY(-2%) rotateX(38deg)" }],
        { duration: 360, easing: "cubic-bezier(.3, 0, .3, 1)", fill: "forwards" });
      await lift.finished;
      this.el.classList.add("second");
      await wait(120);
      const lay = this.paper.animate(
        [{ transform: "translateY(-2%) rotateX(38deg)" }, { transform: "none" }],
        { duration: 240, easing: "cubic-bezier(.6, 0, .9, .5)", fill: "forwards" });
      await lay.finished;
      lift.cancel();
      lay.cancel();
      this.el.animate([{ scale: 0.982 }, { scale: 1.006, offset: 0.5 }, { scale: 1 }], { duration: 380, easing: "ease-out" });
    }
    this.el.classList.add("printed");
    this.el.classList.remove("second");
    this.busy = false;
    done.add(this.id);
    store.set("print:done", [...done].join());
    baren.classList.remove("on");
    button.disabled = true;
    button.textContent = "Printed";
    this.el.classList.add("bang");
    setTimeout(() => this.el.classList.remove("bang"), 700);
    cheer();
    inkEdges(this.id);
    say();
    poster();
  }

  wipe() {
    this.maskPen.clearRect(0, 0, this.mask.width, this.mask.height);
    this.cells.clear();
    this.last = null;
    this.el.classList.remove("printed");
    const button = $(`.press[data-for="${this.id}"]`);
    button.disabled = false;
    button.textContent = "Print it";
    this.draw();
  }
}

/* ---------- the hand */
const baren = document.createElement("div");
baren.id = "baren";
document.body.append(baren);
let over = null;

function where(print, e) { // undo the sheet's small tilt
  const box = print.el.getBoundingClientRect();
  const tilt = (-parseFloat(getComputedStyle(print.el).rotate) || 0) * (Math.PI / 180);
  const dx = e.clientX - (box.left + box.width / 2);
  const dy = e.clientY - (box.top + box.height / 2);
  const W = print.paper.clientWidth * 0.936;
  const H = print.paper.clientHeight * 0.936;
  return [(dx * Math.cos(tilt) - dy * Math.sin(tilt)) / W + 0.5, (dx * Math.sin(tilt) + dy * Math.cos(tilt)) / H + 0.5];
}
function watch(print) {
  const { paper, el } = print;
  const move = (e) => {
    if (el.classList.contains("printed")) return;
    if (e.pointerType === "mouse") {
      baren.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(${(e.clientX + e.clientY) * 0.12}deg)`;
      baren.classList.toggle("on", !print.busy);
    }
    for (const step of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) print.rub(...where(print, step));
    over = print;
  };
  paper.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") print.last = null; move(e); });
  paper.addEventListener("pointermove", move);
  for (const type of ["pointerleave", "pointercancel", "pointerup"]) {
    paper.addEventListener(type, (e) => {
      if (type === "pointerup" && e.pointerType === "mouse") return;
      print.last = null;
      over = null;
      baren.classList.remove("on");
    });
  }
  paper.addEventListener("dragstart", (e) => e.preventDefault());
}

/* ---------- the poster: every sheet, as you rubbed it */
const wall = $("#poster");
const ROWS = [["portrait", "viora", "scriptable"], ["enso", "cards", "marginalia"], ["bashfolio", "klyvanta"]];
const today = new Date();
function poster() {
  const pen = wall.getContext("2d");
  const [W, edge, gap] = [wall.width, 96, 34];
  const ratios = new Map([...prints].map(([id, p]) => [id, p.key.width / p.key.height]));
  const tall = ROWS.reduce((sum, row) => sum + gap + (W - 2 * edge - gap * (row.length - 1)) / row.reduce((all, id) => all + ratios.get(id), 0), edge) + 300;
  if (Math.abs(wall.height - tall) > 1) wall.height = tall;
  pen.fillStyle = PAPER;
  pen.fillRect(0, 0, W, wall.height);
  let y = edge;
  for (const row of ROWS) {
    const h = (W - 2 * edge - gap * (row.length - 1)) / row.reduce((sum, id) => sum + ratios.get(id), 0);
    let x = edge;
    for (const id of row) {
      const p = prints.get(id);
      const w = h * ratios.get(id);
      const ok = (img) => img.complete && img.naturalWidth;
      if (!done.has(id) && ok(p.key)) {
        pen.globalAlpha = 0.09;
        pen.drawImage(p.key, x, y, w, h);
        pen.globalAlpha = 1;
      }
      if (done.has(id) && ok(p.red)) {
        pen.globalCompositeOperation = "multiply";
        pen.drawImage(p.red, x + 2, y + 1, w, h);
        pen.globalCompositeOperation = "source-over";
      }
      if (p.sheet.width > 1) pen.drawImage(p.sheet, x, y, w, h);
      x += w + gap;
    }
    y += h + gap;
  }
  pen.fillStyle = INK;
  pen.textBaseline = "alphabetic";
  pen.font = '400 236px "Rakkas", serif';
  const name = pen.measureText("Tirth Patel").width;
  pen.fillText("Tirth Patel", edge - 6, y + 196);
  pen.font = '500 45px "Grenze", serif';
  pen.fillStyle = RED;
  const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "long" }).format(today);
  const x = edge + name + 44;
  pen.fillText(`${done.size} of ${prints.size} blocks, printed`, x, y + 104);
  pen.fillText(`by hand on ${date}.`, x, y + 162);
}

/* ---------- words that follow what you have done */
const how = $("#how");
function say() {
  const touch = matchMedia("(pointer: coarse)").matches;
  how.textContent = done.has("portrait") ? "That is one. Seven more below." : touch ? "You do the printing: rub the paper side to side." : "You do the printing: rub the paper.";
  if (done.size === prints.size) how.textContent = "All printed. Your poster is at the end.";
  $("#count").textContent = done.size === 0 ? "Everything you print is hung together on this sheet, with your own rubbing in the ink."
    : done.size === prints.size ? "All eight, rubbed by you. No one else’s will have quite the same ink. Take it with you."
      : `${done.size} of ${prints.size} so far, with your own rubbing in the ink. The faint ones are still waiting for paper.`;
  tally(done.size, prints.size);
  $("#rest").hidden = done.size === prints.size;
  $("#clean").hidden = done.size === 0;
}

/* ---------- start */
await Promise.race([Promise.all(['400 100px "Rakkas"', '500 20px "Grenze"'].map((f) => document.fonts.load(f))).catch(() => {}), wait(1500)]);
for (const el of $$(".print")) {
  const print = new Print(el);
  prints.set(print.id, print);
  watch(print);
}
for (const id of [...done]) if (!prints.has(id)) done.delete(id);
for (const button of $$(".press")) {
  const print = prints.get(button.dataset.for);
  button.addEventListener("click", () => print.finish());
  if (done.has(print.id)) { button.disabled = true; button.textContent = "Printed"; }
}
dressEdges();
say();
poster();
document.fonts.ready.then(poster);
for (const p of prints.values()) p.loaded.then(poster);

let ticking = false;
addEventListener("scroll", () => {
  over = null;
  baren.classList.remove("on");
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => { ticking = false; slide(); });
}, { passive: true });
new ResizeObserver(() => { for (const p of prints.values()) p.size(); }).observe($("main"));
let [wasWide, wasTall] = [innerWidth, innerHeight];
addEventListener("resize", () => {
  if (innerWidth === wasWide && Math.abs(innerHeight - wasTall) < 120) return;
  [wasWide, wasTall] = [innerWidth, innerHeight];
  dressEdges();
});

$("#keep").addEventListener("click", () => {
  poster();
  wall.toBlob((blob) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "tirth-patel-poster.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/png");
});
$("#rest").addEventListener("click", async () => {
  for (const p of prints.values()) if (!done.has(p.id)) { p.key.loading = p.red.loading = "eager"; await p.key.decode().catch(() => {}); p.finish(); await wait(still.matches ? 0 : 160); }
});
$("#clean").addEventListener("click", () => {
  done.clear();
  store.set("print:done", "");
  for (const p of prints.values()) p.wipe();
  inkEdges();
  say();
  poster();
});

/* The first strokes are made for you, so it is clear what the paper does. */
const first = prints.get("portrait");
if (!done.has("portrait")) {
  await first.loaded;
  const path = Array.from({ length: 46 }, (_, i) => { const t = i / 45; return [0.24 + 0.5 * (0.5 - 0.5 * Math.cos(t * Math.PI * 3)), 0.2 + 0.26 * t]; });
  if (!still.matches) await wait(500);
  for (const [x, y] of path) {
    if (over === first || first.busy) break;
    first.rub(x, y);
    if (!still.matches) await new Promise(requestAnimationFrame);
  }
  if (over !== first) first.last = null;
  first.el.classList.add("hint");
}
