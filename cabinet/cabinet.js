/* The cabinet was rendered once for every place a lamp could hang.
   Light adds up, so mixing those pictures moves the lamp for real: shadows, brass and all. */
import { LAYOUTS } from "./layout.js";

const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;
root.classList.add("js");
const stage = $("#stage");
const poster = $("#poster");
const canvas = $("#light");
const tag = $("#tag");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const portrait = matchMedia("(max-aspect-ratio: 1/1)");
const spots = [...document.querySelectorAll("[data-spot]")];
const cards = [...document.querySelectorAll("article")];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const NAMES = Object.fromEntries(spots.map((s) => [s.dataset.spot, s.textContent]));
const TOUR = ["name", "clock", "books", "crt", "specimens", "enso", "binder", "cards", "bell"];

let mode = portrait.matches ? "tall" : "wide";
let L = LAYOUTS[mode];
let open = null;

/* ---------- where the picture sits: x and y are in picture widths, k is pixels per width */
const view = { x: 0, y: 0, k: 1000, vx: 0, vy: 0, vk: 0 };
const goal = { x: 0, y: 0, k: 1000 };
const box = (name) => {
  const [[x0, y0], [x1, y1]] = L.spots[name];
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 / L.aspect, w: x1 - x0, h: (y1 - y0) / L.aspect };
};
function aim() {
  const W = innerWidth;
  const H = innerHeight;
  const [[x0, y0], [x1, y1]] = L.cabinet;
  const w = x1 - x0;
  const h = (y1 - y0) / L.aspect;
  const head = 46;
  const k = Math.min(W / (w * 1.006), (H - head - 4) / h);
  const spare = H - head - h * k;
  Object.assign(goal, { k, x: (x0 + x1) / 2 - W / 2 / k, y: y0 / L.aspect - (head + spare * 0.42) / k });
  if (!open) return;
  const b = box(open);
  const tall = mode === "tall";
  const card = $("#cards");
  const room = tall ? { w: W * 0.86, h: (H - card.offsetHeight) * 0.8 } : { w: (W - card.offsetWidth) * 0.72, h: H * 0.66 };
  const near = clamp(Math.min(room.w / b.w, room.h / b.h), k * 1.02, k * 2.1);
  Object.assign(goal, { k: near, x: b.x - (tall ? W / 2 : (W - card.offsetWidth - Math.max(26, W * 0.04)) / 2) / near, y: b.y - (tall ? (H - card.offsetHeight) / 2 : H / 2) / near });
}

/* ---------- the lamp */
const lamp = { x: 0.5, y: 0.2, tx: 0.5, ty: 0.2, on: 0, room: 0, roomGoal: 0 };
function weights(n) {
  const w = new Float32Array(n + 1);
  const { cols, lights } = L;
  const rows = lights.length / cols;
  const at = (v, list) => { // place between neighbours
    let i = 0;
    while (i < list.length - 2 && v > list[i + 1]) i++;
    const f = clamp((v - list[i]) / (list[i + 1] - list[i]), 0, 1);
    return [i, f * f * (3 - 2 * f)];
  };
  const [c, fx] = at(lamp.x, lights.slice(0, cols).map((l) => l[0]));
  const [r, fy] = at(lamp.y * L.aspect, Array.from({ length: rows }, (_, j) => lights[j * cols][1]));
  const single = lamp.on * (1 - lamp.room);
  for (const [i, a] of [[c, 1 - fx], [c + 1, fx]]) for (const [j, b] of [[r, 1 - fy], [r + 1, fy]]) w[1 + j * cols + i] += a * b * single * (mode === "tall" ? 0.62 : 0.8);
  for (let i = 1; i <= n; i++) w[i] += (lamp.room * 1.45) / n;
  w[0] = 0.55 + 0.75 * lamp.on + lamp.room * 0.9;
  return w;
}

/* ---------- drawing */
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler2DArray;
uniform sampler2DArray lights; uniform sampler2D term;
uniform float w[17]; uniform int n; uniform vec3 view; uniform float high, aspect; uniform vec4 screen; uniform vec3 dial; uniform vec3 hands; uniform vec2 lamp; uniform float glow;
out vec4 o;
float hand(vec2 p,float a,float len,float back,float wide,float soft){ float c=cos(a),s=sin(a); vec2 q=vec2(c*p.x+s*p.y,s*p.x-c*p.y); vec2 d=abs(q-vec2(0.,(len-back)*.5))-vec2(wide,(len+back)*.5); return 1.-smoothstep(-soft,soft,max(d.x,d.y)); }
float clock(vec2 p,float s){ return max(max(hand(p,hands.x,.50,.10,.034,s),hand(p,hands.y,.76,.12,.022,s)),max(hand(p,hands.z,.80,.20,.008,s),1.-smoothstep(.06-s,.06+s,length(p)))); }
void main(){
  vec2 px=vec2(gl_FragCoord.x,high-gl_FragCoord.y); vec2 P=view.xy+px/view.z; vec2 uv=vec2(P.x,P.y*aspect);
  vec3 c=vec3(0.); vec2 q=clamp(uv,.001,.999); vec2 dx=dFdx(uv),dy=dFdy(uv);
  for(int i=0;i<n;i++){ if(w[i]>.0005){ vec3 t=textureGrad(lights,vec3(q,float(i)),dx,dy).rgb; c+=t*t*(4.*w[i]); } }
  vec2 d=(P-dial.xy)/dial.z; float r=length(d);
  if(r<1.){ float s=1.2/(view.z*dial.z); vec2 off=clamp((dial.xy-lamp)*.5,-.09,.09)+vec2(0.,.015); c*=1.-.55*clock(d-off,.05)*step(r,.98); c*=1.-.94*clock(d,s); }
  vec2 u=(uv-screen.xy)/(screen.zw-screen.xy); vec2 e=abs(u-.5)*2.;
  if(max(e.x,e.y)<1.){ vec2 b=u+(u-.5)*.05*dot(u-.5,u-.5); c+=texture(term,b).rgb*glow; }
  c+=vec3(.05,.16,.10)*glow*.22*exp(-4.*length(max(e-1.,0.)))*step(1.,max(e.x,e.y))*.5;
  vec2 out2=max(abs(uv-.5)-.5,0.); c*=exp(-14.*length(out2));
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;
  o=vec4(c,1.);
}`;
let gl = null;
let U = {};
let layers = null;
let ready = false;
function build() {
  gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return false;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  U = Object.fromEntries(["lights", "term", "w", "n", "view", "high", "aspect", "screen", "dial", "hands", "lamp", "glow"].map((k) => [k, gl.getUniformLocation(prog, k)]));
  gl.uniform1i(U.lights, 0);
  gl.uniform1i(U.term, 1);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return true;
}
let loading = 0;
async function load() {
  const turn = ++loading;
  ready = false;
  const names = ["amb", ...L.lights.map((_, i) => i)];
  for (const n of names) { // download together, unpack in turn
    const link = document.createElement("link");
    Object.assign(link, { rel: "preload", as: "image", href: `/cabinet/img/${mode}-${n}.webp` });
    document.head.append(link);
    link.onload = () => link.remove();
  }
  const fetchOne = async (n) => {
    const img = new Image();
    img.src = `/cabinet/img/${mode}-${n}.webp`;
    await img.decode();
    return img;
  };
  // One picture is unpacked at a time and phones get smaller ones: thirteen at once is too much memory.
  const most = matchMedia("(pointer: coarse)").matches ? 1200 : 2200;
  let small = null;
  let w = 0;
  let h = 0;
  for (const [i, n] of names.entries()) {
    const img = await fetchOne(n);
    if (turn !== loading || !gl) return;
    gl.activeTexture(gl.TEXTURE0);
    if (!i) {
      const by = Math.min(1, most / img.naturalWidth);
      w = Math.round(img.naturalWidth * by);
      h = Math.round(img.naturalHeight * by);
      if (by < 1) small = Object.assign(document.createElement("canvas"), { width: w, height: h });
      if (layers) gl.deleteTexture(layers);
      layers = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, layers);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, w, h, names.length);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    }
    small?.getContext("2d").drawImage(img, 0, 0, w, h);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, small || img);
    img.src = "data:,"; // let go of the unpacked picture
  }
  ready = true;
  root.classList.add("lit");
  wake();
}
function paint() {
  if (!ready) return;
  const d = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(innerWidth * d);
  const h = Math.round(innerHeight * d);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  gl.viewport(0, 0, w, h);
  const n = L.lights.length;
  gl.uniform1fv(U.w, weights(n));
  gl.uniform1i(U.n, n + 1);
  gl.uniform3f(U.view, view.x, view.y, view.k * d);
  gl.uniform1f(U.high, h);
  gl.uniform1f(U.aspect, L.aspect);
  gl.uniform4f(U.screen, ...L.spots.screen[0], ...L.spots.screen[1]);
  const [[cx, cy], [ex]] = L.dial;
  gl.uniform3f(U.dial, cx, cy / L.aspect, ex - cx);
  const t = new Date();
  const s = t.getSeconds();
  const m = t.getMinutes() + s / 60;
  const turn = Math.PI * 2;
  gl.uniform3f(U.hands, (((t.getHours() % 12) + m / 60) / 12) * turn, (m / 60) * turn, (s / 60) * turn);
  gl.uniform2f(U.lamp, lamp.x, lamp.y);
  gl.uniform1f(U.glow, 0.25 + 0.75 * lamp.on);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function lay() {
  poster.style.transform = `translate(${-view.x * view.k}px, ${-view.y * view.k}px) scale(${view.k / 2200})`;
  for (const el of spots) {
    const b = box(el.dataset.spot);
    el.style.transform = `translate(${(b.x - b.w / 2 - view.x) * view.k}px, ${(b.y - b.h / 2 - view.y) * view.k}px)`;
    el.style.width = `${b.w * view.k}px`;
    el.style.height = `${b.h * view.k}px`;
  }
}

/* ---------- one loop, asleep when nothing moves */
let running = false;
let last = 0;
let intro = null;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  let busy = false;
  if (intro) { // the lamp comes on and crosses the name once
    const t = (now - intro) / 1000;
    const name = box("name");
    const f = clamp((t - 0.2) / 2.6, 0, 1);
    const e = f * f * (3 - 2 * f);
    lamp.tx = name.x + name.w * (0.95 - 1.15 * e);
    lamp.ty = name.y - name.h * 0.15;
    lamp.on = clamp((t - 0.1) / 0.7, 0, 1) ** 2;
    busy = true;
    if (f >= 1) intro = null;
  }
  const ease = still.matches ? 1 : 1 - Math.exp(-dt * 9);
  lamp.x += (lamp.tx - lamp.x) * ease;
  lamp.y += (lamp.ty - lamp.y) * ease;
  lamp.room += (lamp.roomGoal - lamp.room) * (still.matches ? 1 : 1 - Math.exp(-dt * 7));
  if (Math.abs(lamp.tx - lamp.x) + Math.abs(lamp.ty - lamp.y) > 0.0006 || Math.abs(lamp.roomGoal - lamp.room) > 0.004) busy = true;
  let moved = false;
  if (still.matches) { Object.assign(view, goal, { vx: 0, vy: 0, vk: 0 }); moved = true; } else {
    for (let t = dt; t > 0; t -= 1 / 240) {
      const h = Math.min(t, 1 / 240);
      for (const [k, v] of [["x", "vx"], ["y", "vy"], ["k", "vk"]]) {
        view[v] += ((goal[k] - view[k]) * 70 - view[v] * 16.7) * h;
        view[k] += view[v] * h;
      }
    }
    moved = Math.abs(goal.x - view.x) + Math.abs(goal.y - view.y) > 0.0001 || Math.abs(goal.k - view.k) > 0.2;
    if (!moved) Object.assign(view, goal, { vx: 0, vy: 0, vk: 0 });
    busy ||= moved;
  }
  lay();
  paint();
  running = busy;
  if (busy) requestAnimationFrame(frame);
}
function wake() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(frame);
}
setInterval(() => { if (!document.hidden && ready) wake(); }, 1000); // the second hand

/* ---------- carrying the lamp */
function carry(x, y) {
  intro = null;
  lamp.on = 1;
  lamp.tx = view.x + x / view.k;
  lamp.ty = view.y + y / view.k;
  wake();
}
addEventListener("pointermove", (e) => { if (!open || e.pointerType !== "mouse") { if (!e.target.closest?.("#cards")) carry(e.clientX, e.clientY); } });
stage.addEventListener("pointerdown", (e) => carry(e.clientX, e.clientY));
function shine(name) {
  const b = box(name);
  intro = null;
  const glassy = name === "crt"; // keep the lamp's reflection off the screen
  Object.assign(lamp, { on: 1, tx: b.x - b.w * (glassy ? 1.15 : 0.3), ty: b.y - b.h * (glassy ? 1 : 0.45) });
  wake();
}

/* ---------- names on paper tags */
function label(name) {
  tag.classList.toggle("on", Boolean(name) && !open);
  if (!name || open) return;
  tag.textContent = NAMES[name];
  const b = box(name);
  const w = tag.offsetWidth;
  const x = clamp((b.x - view.x) * view.k - w / 2, 8, innerWidth - w - 8);
  const y = (b.y - b.h / 2 - view.y) * view.k - 36;
  tag.style.transform = `translate(${x}px, ${Math.max(y, 6)}px)`;
}
for (const el of spots) {
  const name = el.dataset.spot;
  el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { label(name); if (name === "crt") type(); } });
  el.addEventListener("pointerleave", () => label(null));
  el.addEventListener("focus", () => { if (el.matches(":focus-visible")) { label(name); shine(name); } });
  el.addEventListener("blur", () => label(null));
  el.addEventListener("dragstart", (e) => e.preventDefault());
  // Carrying the lamp across a thing with a finger should not pick it up.
  el.addEventListener("pointerdown", (e) => { el.from = [e.clientX, e.clientY]; });
  el.addEventListener("click", (e) => {
    if (e.detail && el.from && Math.hypot(e.clientX - el.from[0], e.clientY - el.from[1]) > 12) { e.preventDefault(); return; }
    if (el.matches("button")) pick(name);
  });
}

/* ---------- picking things up */
let cameFrom = null;
function pick(name) {
  if (!open) cameFrom = spots.find((s) => s.dataset.spot === name);
  open = name;
  label(null);
  cards.forEach((c) => c.classList.toggle("on", c.id === `card-${name}`));
  $("#cards").scrollTop = 0;
  document.body.classList.add("open");
  $("#spots").inert = true;
  aim();
  shine(name);
  $(`#card-${name}`).focus({ preventScroll: true });
  if (name === "bell") ring();
  if (name === "crt") type();
}
function putBack() {
  if (!open) return;
  open = null;
  document.body.classList.remove("open");
  $("#spots").inert = false;
  aim();
  wake();
  cameFrom?.focus({ preventScroll: true });
}
$("#back").addEventListener("click", putBack);
$("#next").addEventListener("click", () => step(1));
const step = (d) => pick(TOUR[(TOUR.indexOf(open) + d + TOUR.length) % TOUR.length]);
stage.addEventListener("click", (e) => { if (open && !e.target.closest("[data-spot]")) putBack(); });
addEventListener("keydown", (e) => {
  if (!open) return;
  if (e.key === "Escape") putBack();
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
});

const room = $("#room");
room.addEventListener("click", () => {
  lamp.roomGoal = lamp.roomGoal ? 0 : 1;
  room.setAttribute("aria-pressed", Boolean(lamp.roomGoal));
  room.textContent = lamp.roomGoal ? "Just the lamp" : "Room light";
  wake();
});

/* ---------- the bell */
let audio = null;
function ring() {
  try {
    audio ||= new AudioContext();
    audio.resume();
    const t = audio.currentTime + 0.02;
    for (const [f, v, len] of [[2093, 0.11, 2.2], [2099, 0.07, 2], [4310, 0.05, 1.1], [6480, 0.025, 0.6], [1046, 0.03, 0.9]]) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + len);
    }
  } catch { /* no sound here */ }
}

/* ---------- the old computer */
const glass = document.createElement("canvas");
glass.width = 640;
glass.height = 492;
const pen = glass.getContext("2d");
const SESSION = [["$ whoami", 1], ["rushi", 0], ["$ ls projects", 1], ["viora      cyberenso", 0], ["widgets    klyvanta", 0], ["$ open bashfolio", 1], ["press any key", 0]];
function show(n, caret = true) {
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, 640, 492);
  pen.font = "600 37px ui-monospace, Menlo, Consolas, monospace";
  pen.shadowColor = "#3dffa0";
  pen.shadowBlur = 14;
  pen.fillStyle = "#6fe3a6";
  let y = 78;
  let x = 52;
  for (const [line, typed] of SESSION) {
    if (n <= 0) break;
    const part = typed ? line.slice(0, n) : line;
    n -= typed ? line.length : 4;
    pen.fillText(part, 52, y);
    x = 52 + pen.measureText(part).width;
    y += 57;
  }
  if (caret) pen.fillRect(x + 8, y - 57 - 30, 20, 36);
  if (!gl) return;
  gl.activeTexture(gl.TEXTURE1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, glass);
  wake();
}
let typing = 0;
const TOTAL = SESSION.reduce((n, [l, t]) => n + (t ? l.length : 4), 0);
function type() {
  if (still.matches) { show(TOTAL); return; }
  clearInterval(typing);
  let n = 1;
  typing = setInterval(() => { show(n++); if (n > TOTAL + 1) clearInterval(typing); }, 46);
}

/* ---------- start */
function fit(now) {
  const next = portrait.matches ? "tall" : "wide";
  if (next !== mode) { mode = next; L = LAYOUTS[mode]; root.classList.remove("lit"); if (gl) load(); }
  aim();
  if (now) Object.assign(view, goal, { vx: 0, vy: 0, vk: 0 });
  lay();
  wake();
}
addEventListener("resize", () => fit(true));
const nameBox = box("name");
Object.assign(lamp, { x: nameBox.x + nameBox.w, tx: nameBox.x + nameBox.w, y: nameBox.y, ty: nameBox.y });
fit(true);
if (build()) {
  show(TOTAL);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); ready = false; root.classList.remove("lit"); });
  canvas.addEventListener("webglcontextrestored", () => { layers = null; if (build()) { show(TOTAL); load(); } });
  load().then(() => {
    if (still.matches || lamp.on) { lamp.on = 1; wake(); } else { intro = performance.now(); wake(); }
  }, () => { /* the still picture stays */ });
}
