/* Draws a 3D scene very small, then types it: each cell gets the character whose shape is closest to what is there. */
import * as THREE from "./three/three.module.js";
import { rushi, things } from "./things.js";

const $ = (s) => document.querySelector(s);
const still = matchMedia("(prefers-reduced-motion: reduce)");
const phone = matchMedia("(max-width: 760px), (max-aspect-ratio: 1/1)");
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sections = [...document.querySelectorAll("section")];

/* ---------- the bar at the bottom is a progress bar you can press */
const bar = $("#bar");
bar.innerHTML = `<i>[</i>${sections.map((s) => `<button type="button" aria-label="${s.dataset.name}">-</button>`).join("")}<i>]</i><span aria-hidden="true"></span>`;
const marks = [...bar.querySelectorAll("button")];
marks.forEach((b, i) => b.addEventListener("click", () => scrollTo({ top: stops[i], behavior: still.matches ? "instant" : "smooth" })));
let here = -1;
function mark(n) {
  if (n === here) return;
  here = n;
  marks.forEach((b, i) => { b.textContent = i <= n ? "#" : "-"; b.classList.toggle("done", i <= n); b.toggleAttribute("aria-current", i === n); });
  bar.querySelector("span").textContent = sections[n].dataset.name;
}
let stops = [];
const measure = () => {
  const end = document.documentElement.scrollHeight - innerHeight;
  stops = sections.map((s, i) => clamp(s.offsetTop + (phone.matches && i ? s.offsetHeight - innerHeight : (s.offsetHeight - innerHeight) / 2), 0, end));
};
function where() {
  let i = stops.findLastIndex((s) => scrollY >= s - 1);
  i = Math.max(0, i);
  const gap = (stops[i + 1] ?? stops[i]) - stops[i];
  return i + (gap > 0 ? clamp((scrollY - stops[i]) / gap) : 0);
}

start().catch(() => { $("#type").remove(); measure(); const f = () => mark(Math.round(where())); addEventListener("scroll", f, { passive: true }); f(); });

async function start() {
  const canvas = $("#type");
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  const ground = new THREE.Color().setHex(0x0f1614, THREE.LinearSRGBColorSpace);
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; // the shader does its own
  await document.fonts.load('20px "Departure Mono"');

  /* ---------- what gets drawn */
  const world = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xfff1dd, 3);
  key.position.set(-3, 4, 5);
  const rim = new THREE.DirectionalLight(0xffc27a, 2.6);
  rim.position.set(4, 3, -4);
  world.add(key, rim, new THREE.HemisphereLight(0xcfe4e0, 0x3a2c22, 1.15));
  const me = rushi();
  const cast = sections.map((s) => (s.id === "hello" || s.id === "write" ? me : things[s.id]()));
  new Set(cast).forEach((c) => { c.group.visible = false; world.add(c.group); });
  me.load.then(() => { born = performance.now(); if (!still.matches) setTimeout(() => { me.wave = 0; }, 1500); wake(); }, () => {});
  let born = 0;

  /* ---------- the characters */
  const LETTERS = " .'`,:;-_~\"^=+*!|/\\()[]{}<>?17iltcrjvLJTYCxzXnuosaeZOU0Qdbpqhkmw&8%B@#MW$";
  const FLY = "+*x.:'^~";
  const chars = [...LETTERS];
  const glyphs = chars.length;
  const atlas = document.createElement("canvas");
  const pen = atlas.getContext("2d", { willReadFrequently: true });
  const sheet = new THREE.CanvasTexture(atlas);
  sheet.flipY = false;
  sheet.generateMipmaps = false;
  sheet.minFilter = sheet.magFilter = THREE.LinearFilter;
  const shape = Array.from({ length: glyphs * 2 }, () => new THREE.Vector3());

  const target = () => new THREE.WebGLRenderTarget(4, 4, { samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const pair = [target(), target()];
  const U = {
    uFrom: { value: null }, uSheet: { value: sheet }, uShape: { value: shape }, uGrid: { value: new THREE.Vector2() }, uCell: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() },
    uOut: { value: 0 }, uSide: { value: 1 }, uTime: { value: 0 }, uDust: { value: 1 }, uPoint: { value: new THREE.Vector3(-999, -999, 0) }, uFly: { value: [...FLY].map((c) => chars.indexOf(c)) },
  };
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide,
    vertexShader: `precision highp float; precision highp int;
in vec3 position;
uniform sampler2D uFrom; uniform vec3 uShape[${glyphs * 2}]; uniform vec2 uGrid, uCell, uSize; uniform float uOut, uSide, uTime, uDust; uniform vec3 uPoint; uniform int uFly[${FLY.length}];
out vec2 vAt; out vec4 vInk; flat out float vGlyph;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
void main(){
  int cols = int(uGrid.x);
  vec2 cell = vec2(float(gl_InstanceID % cols), float(gl_InstanceID / cols));
  ivec2 o = ivec2(int(cell.x) * 2, (int(uGrid.y) - 1 - int(cell.y)) * 3);
  float v[6]; vec3 ink = vec3(0.); float cover = 0., top = 0.;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 2; i++) {
    vec4 c = texelFetch(uFrom, o + ivec2(i, 2 - j), 0);
    vec3 s = pow(max(c.rgb, 0.), vec3(1. / 2.2));
    float l = c.a * (.07 + .97 * smoothstep(0., .93, dot(s, vec3(.34, .5, .16))));
    v[j * 2 + i] = l; ink += s * c.a; cover += c.a; top = max(top, l);
  }
  float r = hash(cell + .5), n = soft(cell * vec2(.055, .1) + 7.);
  float go = clamp((uOut * 1.75 - n * .55 - r * .2), 0., 1.);
  int best = 0; float alpha = 0., grow = 1.; vec2 off = vec2(0.);
  if (cover > .4) {
    // Lean on the differences inside a cell so edges choose / \\\\ | and _ over a grey blob.
    for (int k = 0; k < 6; k++) v[k] = top * pow(v[k] / max(top, .001), 1.6) * (.86 + .28 * hash(cell + float(k) * 3.7));
    float least = 9.;
    for (int g = 1; g < ${glyphs}; g++) {
      vec3 a = uShape[g * 2] - vec3(v[0], v[1], v[2]), b = uShape[g * 2 + 1] - vec3(v[3], v[4], v[5]);
      float d = dot(a, a) + dot(b, b);
      if (d < least) { least = d; best = g; }
    }
    ink /= cover; ink = mix(vec3(dot(ink, vec3(.33))), ink, 1.25); ink = clamp(ink / max(max(ink.r, max(ink.g, ink.b)), .25), 0., 1.);
    alpha = .5 + .5 * smoothstep(.08, .6, top);
    float e = go * go * (3. - 2. * go);
    float turn = 6.28 * (n + r * .35) + uTime * .15;
    off = (vec2(cos(turn), sin(turn) * .7) * (.4 + r) + vec2(uSide * (.5 + r), -.55 * (1. - n))) * e * uSize.y * .42;
    if (go > .12) best = uFly[int(r * ${FLY.length}.)];
    grow = 1. + .5 * sin(go * 3.14); alpha *= 1. - smoothstep(.45, 1., go);
  } else if (uDust > 0. && r > .982) {
    float tw = .5 + .5 * sin(uTime * (.4 + r * 40. - 39.) + n * 40.);
    best = uFly[int(fract(r * 991.) * 6.)]; ink = vec3(.55, .66, .58); alpha = uDust * .42 * tw; off = vec2(sin(uTime * .13 + n * 20.) * 12., -mod(uTime * 5. * n, uCell.y * 3.));
  }
  vec2 at = (cell + .5) * uCell + off;
  vec2 d = at - uPoint.xy; float push = exp(-dot(d, d) / (uSize.y * uSize.y * .012)) * uPoint.z;
  at += normalize(d + .01) * push * uCell.y * 2.6 * (.5 + r); ink = mix(ink, vec3(1., .78, .42), push * .7);
  at += position.xy * uCell * grow;
  if (best == 0 || alpha < .01) at = vec2(-9999.);
  gl_Position = vec4(at.x / uSize.x * 2. - 1., 1. - at.y / uSize.y * 2., 0., 1.);
  vAt = position.xy + .5; vInk = vec4(ink, alpha); vGlyph = float(best);
}`,
    fragmentShader: `precision highp float;
in vec2 vAt; in vec4 vInk; flat in float vGlyph; uniform sampler2D uSheet; out vec4 color;
void main(){ float a = texture(uSheet, vec2((vGlyph + clamp(vAt.x, .02, .98)) / ${glyphs}., vAt.y)).a * vInk.a; if (a < .02) discard; color = vec4(vInk.rgb, a); }`,
  });
  const grid = new THREE.InstancedBufferGeometry();
  grid.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  grid.setIndex([0, 1, 2, 0, 2, 3]);
  const page = new THREE.Mesh(grid, material);
  page.frustumCulled = false;
  const paper = new THREE.Scene();
  paper.add(page);
  const flat = new THREE.Camera();
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 60);

  /* ---------- sizes */
  let W = 0;
  let H = 0;
  let seen = 0;
  let ratio = 1;
  function lay() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    seen = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    gl.setPixelRatio(dpr);
    gl.setSize(W, H, false);
    // Whole device pixels per cell keep the characters sharp.
    const cw = Math.round(Math.max(phone.matches ? 4 : 5.2, W / 250) * dpr) / dpr;
    const ch = Math.round(cw * 1.7 * dpr) / dpr;
    const cols = Math.ceil(W / cw);
    const rows = Math.ceil(H / ch);
    U.uGrid.value.set(cols, rows);
    U.uCell.value.set(cw, ch);
    U.uSize.value.set(W, H);
    grid.instanceCount = cols * rows;
    pair.forEach((p) => p.setSize(cols * 2, rows * 3));
    ratio = (cols * cw) / (rows * ch);
    const [gw, gh] = [Math.round(cw * dpr), Math.round(ch * dpr)];
    atlas.width = gw * glyphs;
    atlas.height = gh;
    pen.clearRect(0, 0, atlas.width, gh);
    pen.font = `${gw / 0.62}px "Departure Mono", monospace`;
    pen.textAlign = "center";
    pen.textBaseline = "alphabetic";
    pen.fillStyle = "#fff";
    chars.forEach((c, i) => { pen.save(); pen.beginPath(); pen.rect(i * gw, 0, gw, gh); pen.clip(); pen.fillText(c, (i + 0.5) * gw, gh * 0.79); pen.restore(); });
    sheet.dispose();
    sheet.needsUpdate = true;
    // How much ink each character has in each sixth of its cell.
    const px = pen.getImageData(0, 0, atlas.width, gh).data;
    let most = 0;
    const sums = chars.map((_, g) => Array.from({ length: 6 }, (_, k) => {
      const [i, j] = [k % 2, (k / 2) | 0];
      const [x0, x1, y0, y1] = [Math.floor((i * gw) / 2), Math.ceil(((i + 1) * gw) / 2), Math.floor((j * gh) / 3), Math.ceil(((j + 1) * gh) / 3)];
      let s = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) s += px[(y * atlas.width + g * gw + x) * 4 + 3];
      s /= 255 * (x1 - x0) * (y1 - y0);
      most = Math.max(most, s);
      return s;
    }));
    sums.forEach((s, g) => { s = s.map((v) => v / (most * 0.82)); shape[g * 2].set(s[0], s[1], s[2]); shape[g * 2 + 1].set(s[3], s[4], s[5]); });
    measure();
  }
  /* Where each object stands: beside the words on a wide screen, above them on a phone. */
  function frame(n) {
    const id = sections[n].id;
    const small = phone.matches;
    cam.aspect = ratio;
    let [far, x, y, up] = small ? [Math.max(13, 9.6 / ratio), 0, -0.2, 0] : [Math.max(10.8, 18.5 / ratio), 0.21, 0, 0];
    if (id === "hello") [far, x, y, up] = small ? [Math.max(8.6, 5.5 / ratio), 0, -0.06, 0] : [7.1, 0, 0, 0.1];
    if (id === "write") [far, x, y, up] = small ? [Math.max(13.4, 7 / ratio), 0, -0.2, 0] : [Math.max(8.9, 13 / ratio), 0.21, 0, 0];
    cam.position.set(0, up, far);
    const wide = cam.aspect * 1000;
    cam.setViewOffset(wide, 1000, -x * wide, (-y + (H - seen) / H / 2) * 1000, wide, 1000);
    cam.updateProjectionMatrix();
  }

  /* ---------- pointer */
  const look = { x: 0, y: 0 };
  const eye = { x: 0, y: 0 };
  let stir = 0;
  addEventListener("pointermove", (e) => {
    look.x = (e.clientX / innerWidth) * 2 - 1;
    look.y = (e.clientY / innerHeight) * 2 - 1;
    U.uPoint.value.x = e.clientX;
    U.uPoint.value.y = e.clientY;
    stir = 1;
    wake();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { stir = 0; });
  addEventListener("click", (e) => { if (!e.target.closest("a, button") && cast[Math.round(at)] === me) { me.wave = 0; wake(); } });

  /* ---------- frames */
  let at = 0;
  let then = 0;
  let going = false;
  function draw(now) {
    const dt = Math.min((now - then) / 1000, 0.05);
    then = now;
    const calm = still.matches;
    const t = now / 1000;
    const goal = where();
    at += (goal - at) * (calm ? 1 : 1 - Math.exp(-dt * 9));
    if (Math.abs(goal - at) < 0.0008) at = goal;
    mark(Math.round(goal));
    const k = calm ? 1 : 1 - Math.exp(-dt * 6);
    eye.x += ((calm ? 0 : look.x) - eye.x) * k;
    eye.y += ((calm ? 0 : look.y) - eye.y) * k;
    U.uPoint.value.z += ((calm ? 0 : stir) - U.uPoint.value.z) * k;
    U.uTime.value = calm ? 3 : t;
    const n = Math.min(Math.floor(at), sections.length - 1);
    let f = step(0.16, 0.84, at - n);
    if (calm) f = Math.round(f);
    new Set(cast).forEach((c) => c.update(t, dt, eye, calm));

    gl.setRenderTarget(null);
    gl.autoClear = false;
    gl.setClearColor(ground, 1);
    gl.clear();
    const type = (i, out, side, dust) => {
      if (i < 0 || i >= cast.length || out >= 1) return;
      const c = cast[i];
      frame(i);
      c.group.visible = true;
      gl.setRenderTarget(pair[0]);
      gl.setClearColor(0, 0);
      gl.clear();
      gl.render(world, cam);
      c.group.visible = false;
      gl.setRenderTarget(null);
      U.uFrom.value = pair[0].texture;
      U.uOut.value = out;
      U.uSide.value = side;
      U.uDust.value = dust;
      gl.render(paper, flat);
    };
    // The figurine is made of dust to begin with.
    const first = n === 0 ? (me.ready ? 1 - step(0, 1, (now - born) / (calm ? 1 : 1500)) : 1) : 0;
    type(n, Math.max(f, Math.min(first, 0.999)), -1, 1);
    if (f > 0) type(n + 1, 1 - f, 1, 0);

    going = !calm && !document.hidden;
    if (going || at !== goal) requestAnimationFrame(draw);
  }
  function wake() {
    if (going) return;
    going = true;
    then = performance.now();
    requestAnimationFrame(draw);
  }
  lay();
  at = where();
  addEventListener("scroll", () => { stir *= 0.9; wake(); }, { passive: true });
  addEventListener("resize", () => { if (canvas.clientWidth !== W || canvas.clientHeight !== H) lay(); else { seen = innerHeight; measure(); } wake(); });
  document.addEventListener("visibilitychange", wake);
  document.fonts.ready.then(() => { measure(); wake(); });
  wake();
}
