/* One sentence that opens from the inside. The words are set by hand here, always
   at the largest size that fits, and each one travels to its new place. */
const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;
const main = $("main");
const text = $("#text");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } },
};
const LEAD = 1.12;
const SMALLEST = 21;

/* ---------- take the sentence apart into words, each knowing what must be open for it to show */
const words = [];
const parts = new Map(); // id: { button, parent }
(function read(node, needs) {
  let word = null;
  const put = (piece, attach) => {
    if (!word || !attach) {
      if (word && !word.closed) { word.el.append(piece); return; }
      const el = document.createElement("span");
      el.className = "word";
      word = { el, needs, em: 0, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, on: false, size: 1, pull: 120 + ((words.length * 41) % 60), glue: false };
      words.push(word);
    }
    word.el.append(piece);
  };
  const close = () => { if (word) word.closed = true; };
  for (const child of [...node.childNodes]) {
    if (child.nodeType === Node.TEXT_NODE) {
      child.data.split(/(\s+)/).forEach((bit, i) => {
        if (/^\s+$/.test(bit)) close();
        else if (bit) {
          const fresh = !word || word.closed;
          put(bit);
          if (fresh && i === 0) word.glue = true; // punctuation that belongs to what came before
        }
      });
    } else if (child.matches("[data-of]")) {
      close();
      read(child, [...needs, child.dataset.of]);
      word = null;
    } else if (child.matches("b")) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = child.textContent;
      button.setAttribute("aria-expanded", "false");
      const { id } = child.dataset;
      parts.set(id, { button, needs });
      button.addEventListener("click", () => toggle(id));
      put(button);
      parts.get(id).word = word;
    } else put(child);
  }
})(text, []);
text.replaceChildren(...words.flatMap((w) => [w.el, " "]));

const open = new Set();
const ids = [...parts.keys()];
const complete = () => ids.every((id) => open.has(id));
const shows = (w) => w.needs.every((id) => (id === "end" ? complete() : open.has(id)));

/* ---------- measuring and setting */
let space = 0.2;
let W = 0;
let H = 0;
let size = 0;
function measure() {
  text.style.fontSize = "100px";
  for (const w of words) w.em = w.el.getBoundingClientRect().width / 100;
  text.style.fontSize = "";
}
function lay(live, at, place) {
  const lead = at * LEAD;
  let x = 0;
  let line = 0;
  for (let i = 0; i < live.length; i++) {
    const w = live[i];
    // A word and the punctuation stuck to it move to the next line together.
    let unit = w.em;
    for (let j = i + 1; j < live.length && live[j].glue; j++) unit += live[j].em;
    const gap = i && !w.glue ? space : 0;
    if (!w.glue && x > 0 && (x + gap + unit) * at > W) { x = 0; line++; } else x += gap;
    if ((x + w.em) * at > W + 0.5) return Infinity;
    if (place) { w.tx = x * at; w.ty = line * lead; }
    x += w.em;
  }
  return (line + 1) * lead;
}
function set() {
  const live = words.filter(shows);
  let low = 12;
  let high = Math.min(W, H) * 1.1;
  for (let i = 0; i < 22; i++) {
    const mid = (low + high) / 2;
    if (lay(live, mid) <= H) low = mid;
    else high = mid;
  }
  const next = Math.max(low, SMALLEST);
  const tall = lay(live, next, true);
  root.classList.toggle("tall", tall > H + 1);
  main.style.setProperty("--height", `${tall}px`);
  // Short sentences sit in the middle of the page, long ones fill it.
  const down = Math.max(0, (H - tall) / 2);
  for (const w of live) w.ty += down;
  if (size) for (const w of words) w.size *= size / next;
  size = next;
  text.style.fontSize = `${size}px`;
}

/* ---------- motion */
let running = false;
let last = 0;
function draw() {
  for (const w of words) {
    w.el.style.transform = `translate(${w.x.toFixed(2)}px, ${w.y.toFixed(2)}px) scale(${Math.max(w.size, 0).toFixed(4)})`;
    w.el.style.opacity = w.on ? 1 : Math.max(0, Math.min(1, w.size * 1.4 - 0.2)).toFixed(3);
  }
}
function finish(w) {
  Object.assign(w, { x: w.tx, y: w.ty, vx: 0, vy: 0, size: w.on ? 1 : 0, vs: 0 });
  if (!w.on) w.el.hidden = true;
}
function frame(now) {
  let t = Math.min((now - last) / 1000, 0.05);
  last = now;
  let busy = false;
  for (; t > 0; t -= 1 / 120) {
    const dt = Math.min(t, 1 / 120);
    for (const w of words) {
      if (w.el.hidden) continue;
      if (w.wait > 0) { w.wait -= dt; continue; }
      w.vx += ((w.tx - w.x) * w.pull - w.vx * 19) * dt;
      w.vy += ((w.ty - w.y) * w.pull - w.vy * 19) * dt;
      w.vs = (w.vs || 0) + (((w.on ? 1 : 0) - w.size) * 190 - (w.vs || 0) * (w.on ? 20 : 27)) * dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.size += w.vs * dt;
    }
  }
  for (const w of words) {
    if (w.el.hidden) continue;
    const far = Math.abs(w.tx - w.x) + Math.abs(w.ty - w.y) + Math.abs((w.on ? 1 : 0) - w.size) * 100 + (Math.abs(w.vx) + Math.abs(w.vy)) * 0.05;
    if (w.wait > 0 || far > 0.3) busy = true;
    else finish(w);
  }
  draw();
  running = busy;
  if (busy) requestAnimationFrame(frame);
  else root.classList.remove("moving");
}
function go() {
  if (still.matches) { words.forEach(finish); draw(); return; }
  if (running) return;
  running = true;
  last = performance.now();
  root.classList.add("moving");
  requestAnimationFrame(frame);
}

/* ---------- opening and closing */
function change(from) {
  const was = new Set(words.filter((w) => w.on));
  for (const w of words) w.on = shows(w);
  const source = from ? parts.get(from).word : words[0];
  const before = { x: source.x, y: source.y };
  set();
  let n = 0;
  for (const w of words) {
    w.el.classList.toggle("gone", !w.on);
    w.el.toggleAttribute("inert", !w.on);
    if (w.on && !was.has(w)) { // new words come out of the one that was pressed
      if (w.el.hidden || w.size < 0.05) Object.assign(w, { x: before.x + source.em * size * 0.5, y: before.y, vx: 0, vy: 0, vs: 0, size: 0 });
      w.el.hidden = false;
      w.wait = Math.min(n++ * 0.012, 0.4);
    } else if (!w.on && was.has(w)) { // and go back into it
      w.tx = source.tx + source.em * size * 0.5;
      w.ty = source.ty;
      w.wait = 0;
    }
  }
  for (const [id, part] of parts) part.button.setAttribute("aria-expanded", open.has(id));
  text.classList.toggle("start", open.size === 0);
  say();
  go();
}
function toggle(id) {
  if (open.has(id)) {
    open.delete(id);
    for (const [other, part] of parts) if (part.needs.includes(id)) open.delete(other);
  } else open.add(id);
  hidePeek();
  change(id);
}
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !open.size) return;
  const id = [...open].at(-1);
  toggle(id);
  parts.get(id).button.focus({ preventScroll: true });
});

const all = $("#all");
all.addEventListener("click", () => {
  if (complete()) open.clear();
  else ids.forEach((id) => open.add(id));
  change("me");
});
function say() {
  const n = words.filter((w) => w.on && !$(".pic", w.el) && /[\p{L}\d]/u.test(w.el.textContent)).reduce((sum, w) => sum + w.el.textContent.trim().split(/\s+/).length, 0);
  $("#count").textContent = `${n} words so far`;
  if (complete()) $("#count").textContent = `${n} words, all of them`;
  if (!open.size) $("#count").textContent = "two words so far";
  all.textContent = complete() ? "Say less" : "Read it all";
}

/* ---------- a closer look at a picture */
const peek = document.createElement("div");
peek.id = "peek";
peek.setAttribute("aria-hidden", "true");
document.body.append(peek);
const hidePeek = () => peek.classList.remove("on");
if (matchMedia("(hover: hover)").matches) {
  for (const w of words) {
    const link = $("a", w.el);
    if (!link) continue;
    const img = $("img", document.querySelector(`.pic[href="${link.getAttribute("href")}"]`) || link);
    if (!img) continue;
    link.addEventListener("pointerenter", () => {
      if (running) return;
      peek.replaceChildren(img.cloneNode());
      const r = link.getBoundingClientRect();
      const wide = Math.min(img.width === img.height ? 240 : 400, innerWidth * 0.5);
      const tall = (wide * img.getAttribute("height")) / img.getAttribute("width");
      peek.style.width = `${wide}px`;
      const x = Math.min(Math.max(r.left + r.width / 2 - wide / 2, 12), innerWidth - wide - 12);
      const y = r.top > tall + 24 ? r.top - tall - 10 : r.bottom + 10;
      peek.style.transform = `translate(${x}px, ${y}px)`;
      peek.classList.add("on");
    });
    link.addEventListener("pointerleave", hidePeek);
  }
}

/* ---------- night */
const night = $("#night");
function showNight() {
  const on = root.dataset.night === "on";
  night.setAttribute("aria-pressed", on);
  night.textContent = on ? "Day" : "Night";
  $('meta[name="theme-color"]').content = on ? "#251807" : "#eab43c";
}
night.addEventListener("click", () => {
  root.dataset.night = root.dataset.night === "on" ? "off" : "on";
  store.set("grows:night", root.dataset.night);
  showNight();
});
showNight();

/* ---------- start */
function stage() {
  W = main.clientWidth;
  H = innerHeight - main.offsetTop - $("footer").offsetHeight - 6;
}
const face = document.fonts.load('500 100px "Newsreader"');
let late = true;
await Promise.race([face.then(() => { late = false; }, () => {}), new Promise((r) => setTimeout(r, 1500))]);
root.classList.add("set");
function begin() {
  for (const w of words) w.el.hidden = false;
  measure();
  stage();
  for (const w of words) w.on = shows(w);
  size = 0;
  set();
  words.forEach(finish);
  words.forEach((w) => w.el.toggleAttribute("inert", !w.on));
  draw();
}
begin();
text.classList.add("start");
say();
if (late) face.then(() => requestAnimationFrame(begin), () => {});
let was = [innerWidth, innerHeight];
addEventListener("resize", () => {
  if (innerWidth === was[0] && (innerHeight === was[1] || matchMedia("(pointer: coarse)").matches)) return;
  was = [innerWidth, innerHeight];
  begin();
});
