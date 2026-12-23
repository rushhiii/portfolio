import { metal, shape } from "./metal.js";

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const html = document.documentElement, letter = $("#letter"), sheet = $("#sheet"), reply = $("#reply"), rail = $("#rail"), post = $("#rail i"), canvas = $("#ball"), send = $("#send");
const still = matchMedia("(prefers-reduced-motion: reduce)"), TURN = Math.PI * 2 / 22, OPENING = "Dear Rushi, ";
const css = (k, v) => html.style.setProperty(k, v);

/* the letter, one struck character at a time */
const chars = [];
(function cut(node, owner) {
  for (const n of [...node.childNodes]) {
    if (n.nodeType === 1) { cut(n, n.dataset.open ? n : owner); continue; }
    const out = document.createDocumentFragment();
    for (const bit of n.data.split(/(\s+)/)) {
      if (!bit) continue;
      if (/^\s/.test(bit)) { out.append(" "); chars.push({ c: " " }); continue; }
      const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
      for (const c of bit) { const i = document.createElement("i"), h = Math.sin(chars.length * 127.1) * 43758.5; i.textContent = c; i.style.setProperty("--jx", ((h - Math.floor(h)) - .5) * .024 + "em"); i.style.setProperty("--jy", ((h * 7 - Math.floor(h * 7)) - .5) * .022 + "em"); w.append(i); chars.push({ c, i, owner }); }
      out.append(w);
    }
    n.replaceWith(out);
  }
})(letter, null);
const said = document.createElement("p"); // the whole letter for a screen reader, not letter by letter
$$("h1, a", letter).forEach((el) => el.setAttribute("aria-label", el.textContent));
const total = chars.length; letter.dataset.total = total;

let M = {}, typed = 0, debt = 0, mode = "wait", auto = true, holding = false, held = 0, lastHand = 0, struck = 0, frame = 0, last = 0, feed = 0, feedTo = 0, clock = 0, slip = null, face = "plex", faces = {}, art, landing = 0;
const pos = { x: 0, y: 0, tx: 0, ty: 0, yaw: Math.PI, tilt: 0, tyaw: Math.PI, ttilt: 0, lift: 1, big: 1 };

function count(cols) { let line = 1, at = 0; for (const w of plain.split(" ")) { if (at && at + 1 + w.length > cols) { line++; at = w.length; } else at += (at ? 1 : 0) + w.length; } return line; }
const plain = chars.map((c) => c.c).join("");

function measure() {
  const w = innerWidth, h = innerHeight, small = w <= 760, edge = small ? 16 : 34, wide = w - edge * 2, foot = small ? 62 : 70, top = small ? 14 : 24, spare = 3, lead = small ? 1.28 : 1.24;
  let cols = small ? 16 : 24, size, row;
  for (; cols < 90; cols++) { size = wide / cols / .6; row = Math.round(size * lead); if ((count(cols) + .6) * row + Math.max(row * (spare - .6), Math.max(88, Math.min(230, size * .6 * (small ? 5 : 5.8))) * 1.14) <= h - foot - top) break; }
  size = Math.min(size, 104); row = Math.round(size * lead);
  M = { w, h, small, edge, foot, top, cols, size, row, adv: size * .6 }; M.D = Math.max(88, Math.min(230, M.adv * (small ? 5 : 5.8))); M.box = Math.round(M.D / .5);
  css("--size", size + "px"); css("--row", row + "px"); css("--wide", cols * M.adv + 1 + "px"); css("--post", M.D * .62 + "px");
  canvas.style.width = canvas.style.height = M.box + "px"; fit(); spots();
}
function fit() { // every ball prints on the same grid
  const g = document.createElement("canvas").getContext("2d"); g.font = `1000px ${face}`; const a = g.measureText("n").width / 1000;
  const k = face === "cutive" ? 1.04 : 1; css("--fit", k); css("--track", (.6 - a * k) * M.size + "px"); css("--face", face); html.dataset.face = face;
}
function spots() {
  const o = sheet.getBoundingClientRect(); let l = null;
  chars.forEach((c) => { if (c.i) { const r = c.i.getBoundingClientRect(); l = { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; c.x = l.x; c.y = l.y; } else { c.x = l.x + M.adv; c.y = l.y; } });
  M.end = letter.offsetHeight; grow();
}
function caret() {
  ghost.style.cssText = `top:${reply.offsetTop}px;width:${reply.clientWidth}px`; ghost.textContent = reply.value.slice(0, reply.selectionEnd); const m = document.createElement("b"); m.textContent = "\u200b"; ghost.append(m);
  return { x: m.offsetLeft, y: reply.offsetTop + m.offsetTop + M.row / 2 };
}
const ghost = Object.assign(document.createElement("div"), { id: "ghost" }); ghost.setAttribute("aria-hidden", "true");
function grow() { if (reply.hidden) return; reply.style.height = "auto"; reply.style.height = Math.max(reply.scrollHeight, M.row * 2) + "px"; send.hidden = reply.value.trim().length < OPENING.length + 3; }

const spin = (ch) => { // which way the ball must face for this character to meet the paper
  const s = faces[face]?.data; if (!s) return; const t = ({ "’": "'", "ō": "o" })[ch] || ch;
  for (let r = 0; r < 4; r++) { const i = s.set[r].indexOf(t); if (i < 0) continue; const want = Math.PI - i * TURN; pos.tyaw = want + Math.round((pos.yaw - want) / (Math.PI * 2)) * Math.PI * 2; pos.ttilt = -s.lat[r] * Math.PI / 180; return; }
};

function strike(n) { // print up to n characters
  while (n-- > 0 && typed < total) {
    const c = chars[typed++]; if (c.i) { c.i.classList.add("on"); if (c.owner && (typed === total || chars[typed].owner !== c.owner)) { c.owner.classList.add("on"); c.owner.tabIndex = 0; } }
    pos.tx = c.x; pos.ty = c.y; if (c.c !== " ") spin(c.c); hit();
  }
  if (typed >= total && mode === "type") handOver(); else follow();
}
function lift(n) { // the correcting ribbon takes them off again
  while (n-- > 0 && typed > 0) { const c = chars[--typed]; c.i?.classList.remove("on"); if (c.owner) { c.owner.classList.remove("on"); c.owner.tabIndex = -1; } pos.tx = c.x; pos.ty = c.y; if (c.c !== " ") spin(c.c); hit(); }
  follow(); if (mode === "yours") { mode = "type"; reply.hidden = true; send.hidden = true; }
}
function hit() { struck = performance.now(); pos.lift = 0; tick_(); }
function handOver() {
  mode = "yours"; reply.hidden = false; if (!reply.value) reply.value = OPENING; grow(); reply.setSelectionRange(reply.value.length, reply.value.length);
  const c = caret(); pos.tx = c.x; pos.ty = c.y; follow(); wake();
}
function follow() { // roll the paper up when the line being typed nears the bottom
  const bottom = (visualViewport?.height || M.h) - (visualViewport && visualViewport.height < M.h - 120 ? 24 : M.foot), low = M.top + pos.ty + Math.max(M.row * 1.6, M.D * 1.12 - M.row * .42 + (send.hidden || M.w > 980 ? 0 : 50));
  feedTo = Math.max(0, Math.ceil((low - bottom) / M.row) * M.row);
}

function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
function tick(now) {
  frame = 0; const gap = now - last, dt = Math.max(0, Math.min(.05, gap / 1000)); last = now; if (landing && gap > 200 && !M.held) { M.held = true; landing += Math.min(gap, 800); } // one stalled frame, while the picture warms up, does not use up the entrance
  let busy = false;
  if (mode === "type" && !slip) {
    if (holding && now - held > 260) debt += dt * 60;
    const idle = now - lastHand > 700; let rate = debt > 0 ? Math.min(420, 46 + debt * 4) : auto && idle ? 26 : 0;
    if (retype) rate = total / 2.2;
    clock += rate * dt; let n = Math.floor(clock); clock -= n; if (n) { strike(n); debt = Math.max(0, debt - n); }
    if (typed < total && (auto || debt > 0 || holding)) busy = true;
  } else if (mode === "back") {
    clock += total / 1.1 * dt; const n = Math.floor(clock); clock -= n; if (n) lift(n); busy = true; if (!typed) { mode = "type"; swapNow(); }
  }
  const k = (r) => still.matches ? 1 : 1 - Math.exp(-dt * r), resting = now - struck > 300;
  // at rest it waits just past the last letter, or under it where the line has no room left
  const beside = pos.tx + M.adv * 1.4 + M.D * .5, room = M.edge + beside + M.D * .5 < M.w;
  const lx = resting && room ? beside : pos.tx, ly = pos.ty + (resting ? (room ? M.D * .5 - M.row * .42 : M.row * .55 + M.D * .5) : 0);
  if (landing) {
    const t = Math.min(1, Math.max(0, (now - landing) / 1000 - .95) / .75), e = 1 - (1 - t) ** 3;
    M.drift = 1 - e; pos.big = 1 + (M.grand - 1) * M.drift; busy = true;
    if (t === 1) { landing = 0; html.classList.remove("landing"); mode = "type"; lastHand = 0; }
  }
  feed += (feedTo - feed) * k(12); pos.x += (lx - pos.x) * k(resting ? 12 : 34); pos.y += (ly - pos.y) * k(resting ? 12 : 26);
  pos.yaw += (pos.tyaw - pos.yaw) * k(38); pos.tilt += (pos.ttilt - pos.tilt) * k(38); pos.lift += ((resting ? 1 : .35) - pos.lift) * k(14);
  const off = Math.abs(lx - pos.x) + Math.abs(ly - pos.y) + Math.abs(feedTo - feed) + (Math.abs(pos.tyaw - pos.yaw) + Math.abs(pos.ttilt - pos.tilt)) * 20 + Math.abs((resting ? 1 : .35) - pos.lift) * 10;
  if (off > .15 || !resting) busy = true;
  const away = landing ? M.drift : 0, X = (M.edge + pos.x) * (1 - away) + M.w * .5 * away, Y = (M.top + pos.y - feed) * (1 - away) + M.h * .47 * away;
  sheet.style.transform = `translateY(${M.top - feed}px)`;
  canvas.style.transform = `translate(${X - M.box / 2}px, ${Y - M.box / 2}px) scale(${pos.big})`; rail.style.transform = `translateY(${Y + M.D * .62 * pos.big}px)`; post.style.transform = `translateX(${X}px)`;
  M.away = away; drawBall();
  if (busy) wake();
}

function drawBall() {
  if (art && faces[face]) art.draw(faces[face].mesh, { yaw: pos.yaw + (M.away || 0) * 2.6, tilt: pos.tilt + .16 * pos.lift, lift: pos.lift, size: .5 * (1 + pos.lift * .035) }, Math.min(1500, Math.round(M.box * Math.ceil(pos.big * 2) / 2 * Math.min(2, devicePixelRatio || 1))));
}

/* changing the ball changes the type */
let retype = false, next = null;
async function change(name) {
  if (landing) return;
  if (name === face && !next) return;
  $$("#balls button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.face === name)); next = name;
  await Promise.all([fetchBall(name), document.fonts.load(`40px ${name}`)]).catch(() => {}); if (next !== name) return;
  put(null); if (still.matches) { swapNow(); strike(total); return wake(); }
  if (mode === "yours") reply.style.opacity = 0; mode = "back"; debt = 0; clock = 0; wake();
}
function swapNow() { face = next || face; next = null; fit(); reply.hidden = send.hidden = true; mode = "type"; retype = true; reply.style.opacity = ""; requestAnimationFrame(() => { spots(); }); }
async function fetchBall(name) { if (faces[name]) return faces[name]; const data = await shape(name); return faces[name] = { data, mesh: art?.mesh(data) }; }
$$("#balls button").forEach((b) => { b.addEventListener("click", () => change(b.dataset.face)); b.addEventListener("pointerenter", () => { if (!landing) fetchBall(b.dataset.face).catch(() => {}); }); });

/* hands */
const push = (n) => { if (slip) return; if (landing) landing -= 400; lastHand = performance.now(); if (mode === "type") { debt = Math.min(debt + n, total); wake(); } };
addEventListener("keydown", (e) => {
  if (e.key === "Escape") return slip ? put(null) : e.target === reply && reply.blur();
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("textarea, a, footer button")) return;
  if (e.target.closest("button") && (e.key === "Enter" || e.key === " ")) return;
  if (mode === "yours") { if (e.key.length === 1) { reply.focus({ preventScroll: true }); } return; }
  if (e.key === "Backspace") { e.preventDefault(); lastHand = performance.now() + 900; debt = 0; return lift(1); }
  if (e.key === "End") return push(total);
  if (e.key.length === 1 || e.key === "Enter") { e.preventDefault(); push(3); }
});
addEventListener("wheel", (e) => {
  if (e.ctrlKey) return; e.preventDefault(); if (slip) return;
  const d = e.deltaY * (e.deltaMode ? 30 : 1); if (mode === "type") { if (d > 0) push(d / 9); else { debt = 0; lastHand = performance.now() + 900; lift(Math.ceil(-d / 9)); wake(); } }
  else if (mode === "yours") { const most = Math.max(0, sheet.offsetHeight - (M.h - M.foot - M.top)); feedTo = Math.max(0, Math.min(most, feedTo + d)); wake(); }
}, { passive: false });
const paper = $("#paper");
paper.addEventListener("pointerdown", (e) => { if (e.button || e.target.closest("a, textarea")) return; if (slip) return put(null); if (mode === "type") { holding = true; held = performance.now(); wake(); } });
const letGo = () => { if (!holding) return; holding = false; if (performance.now() - held < 260) push(9); };
addEventListener("pointerup", letGo); addEventListener("pointercancel", letGo);
paper.addEventListener("click", (e) => { if (mode === "yours" && !slip && !e.target.closest("a, textarea")) reply.focus({ preventScroll: true }); });

reply.addEventListener("input", (e) => { const c = caret(); pos.tx = c.x - M.adv / 2; pos.ty = c.y; const ch = reply.value[reply.selectionEnd - 1]; if (ch && /\S/.test(ch)) spin(ch); grow(); follow(); hit(); wake(); });
const track = () => { if (mode !== "yours" || document.activeElement !== reply || performance.now() - struck < 80) return; const c = caret(); pos.tx = c.x; pos.ty = c.y; follow(); wake(); };
document.addEventListener("selectionchange", track); reply.addEventListener("keyup", track); reply.addEventListener("focus", () => setTimeout(track, 90));
visualViewport?.addEventListener("resize", () => { if (mode === "yours") { follow(); wake(); } });
send.addEventListener("click", () => { location.href = `mailto:rushiofficial1205@gmail.com?subject=${encodeURIComponent("A letter from your portfolio")}&body=${encodeURIComponent(reply.value.trim())}`; });

/* the red words */
function put(id, from) {
  const now = id && $("#" + id); if (slip) { slip.classList.remove("on"); const b = $(`[data-open="${slip.id}"]`); b.setAttribute("aria-expanded", "false"); if (slip.contains(document.activeElement)) b.focus({ preventScroll: true }); }
  if (!now || now === slip) { slip = null; lastHand = performance.now(); return wake(); }
  slip = now; $("img", now).loading = "eager"; const r = from.getBoundingClientRect(); now.classList.toggle("left", r.left > M.w * .5); void now.offsetWidth; now.classList.add("on"); from.setAttribute("aria-expanded", "true");
}
$$("[data-open]").forEach((b) => { b.tabIndex = -1; b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-controls", b.dataset.open); b.addEventListener("click", (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); put(b.dataset.open, b); }); });
$$(".slip").forEach((s) => { const b = Object.assign(document.createElement("button"), { type: "button", className: "away", textContent: "Put away" }); s.append(b); b.addEventListener("click", () => put(null)); });

/* the sound of it, if you want it */
let ear = null; const sound = $("#sound");
sound.addEventListener("click", () => {
  const on = sound.getAttribute("aria-pressed") !== "true"; sound.setAttribute("aria-pressed", on);
  if (on && !ear) { ear = new AudioContext(); const b = ear.createBuffer(1, ear.sampleRate * .06, ear.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 9); ear.hiss = b; }
  on ? ear.resume() : ear.suspend(); if (on) tick_();
});
let heard = 0;
function tick_() {
  if (!ear || ear.state === "suspended" && sound.getAttribute("aria-pressed") !== "true") return; const t = ear.currentTime; if (t - heard < .028) return; heard = t;
  const s = ear.createBufferSource(), f = ear.createBiquadFilter(), g = ear.createGain(); s.buffer = ear.hiss; s.playbackRate.value = .85 + Math.random() * .3; f.type = "bandpass"; f.frequency.value = 2300; f.Q.value = .8; g.gain.value = .32; s.connect(f).connect(g).connect(ear.destination); s.start();
  const o = ear.createOscillator(), h = ear.createGain(); o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(70, t + .05); h.gain.setValueAtTime(.22, t); h.gain.exponentialRampToValueAtTime(.001, t + .07); o.connect(h).connect(ear.destination); o.start(); o.stop(t + .08);
}

async function start() {
  sheet.append(ghost); html.classList.add("live");
  await Promise.race([document.fonts.load("40px plex"), new Promise((r) => setTimeout(r, 1500))]); measure();
  art = metal(canvas); if (art) await fetchBall("plex").catch(() => { art = null; });
  pos.tx = pos.x = chars[0].x - M.adv; pos.ty = chars[0].y; pos.y = pos.ty + M.row * .5 + M.D * .5; spin("R");
  M.grand = Math.min(M.w * .8, M.h * .74) / M.D;
  if (still.matches || !art) { mode = "type"; if (still.matches) strike(total); } else { // draw it once at full size before anyone is looking, so the entrance never stutters
    pos.big = M.grand; M.away = 1; drawBall(); art.ready(); html.classList.add("landing"); landing = performance.now();
  }
  tick(performance.now()); html.classList.add("ready"); wake();
  document.fonts.load("40px plex").then(() => { fit(); spots(); });
}
addEventListener("resize", () => { if (!M.w) return; if (M.small && innerWidth === M.w && document.activeElement === reply) return; measure(); const c = mode === "yours" ? caret() : chars[Math.max(0, typed - 1)]; pos.tx = c.x; pos.ty = c.y; follow(); wake(); });
start().catch((e) => { html.className = ""; console.error(e); });
