import { press } from "/proof/press.js";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], html = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)");
const sheet = $("#sheet"), glass = $("#loupe"), grip = $("#grip"), panel = $("#panel"), bar = $("#bar"), next = $("#next"), sign = $("#sign"), jobs = $$("#panel article"), names = ["Viora", "Widgets", "CyberEnsō", "Bashfolio", "readme-cards", "KlyvantaDocs", "Marginalia"];
const WRONG = [-8, 5, 7, -6, 4, 9, 0, 0]; // where each plate lands before anyone has checked it: C, M, Y, K
const RING = "M66 14C54 3 22 1 10 13C-3 27 6 49 30 53C54 57 78 47 75 28C73 15 58 6 38 7";
let M = {}, base, lens, seen = new Set(), here = -1, slip = 1, slipV = 0, slipTo = 1, laid = [0, 0, 0, 0], run = 0, frame = 0, last = 0, held = null, dirty = true, ended = false, wax = [];
const L = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };

function measure() {
  const w = innerWidth, h = innerHeight, small = w < 700 && h > w, tight = h < 460 || (small && h < 640), edge = small ? 16 : 28, dpr = Math.min(2, devicePixelRatio || 1);
  html.classList.toggle("small", small || h < 460); html.classList.toggle("tight", tight);
  const R = Math.round(small ? Math.min(112, h * .15) : Math.min(132, h * .19)), pw = small ? 34 : 40, mag = R * .97 / (pw * .59), cy = h - (small ? Math.max(58, R * .66) : Math.max(56, R * .64)), inner = w - edge * 2;
  const low = !small && h < 460, nx = low ? Math.round(w * .5) : edge, size = (w - edge - nx) / 5.05, cap = size * .8, step = inner / 7;
  M = { w, h, small, edge, nx, dpr, R, mag, pw, cy, size, cap, pitch: small ? 2.7 : 3.1 };
  if (small) { // photo on top, name across its foot, ticket under it
    const ph = Math.round(h * (tight ? .29 : .36)); M.nameY = edge + ph - cap * .62; M.box = [edge, edge, inner, ph]; M.nav = M.nameY + cap + 4; M.top = M.nav + (tight ? 32 : 40); M.wide = inner; M.tall = cy - R * 1.13 - M.top - 4;
  } else {
    M.nameY = Math.min(cy - 26 - 24 - cap, h - cap - 120); const x = low ? nx : Math.round(w * .44); M.box = [x, edge, w - edge - x, M.nameY + cap - edge + 10]; M.nav = edge - 8; M.top = edge + (tight ? 30 : 52); M.wide = x - edge - 44; M.tall = (low ? cy - R * 1.13 : M.nameY - 14) - M.top;
  }
  const a = M.box[3] / M.box[2]; M.k = Math.min(1, .97 / a, small ? .78 : .9); M.cut = [small ? .5 - M.k * .5 : 0, Math.max(0, Math.min(1 - M.k * a, (small ? .50 : .54) - M.k * a * (small ? .46 : .40)))];
  M.bar = [edge + step / 2, step, cy, pw]; M.reg = small ? [w / 2, 8, w - 8, M.nameY + cap + 40] : [M.box[0] - 22, edge + 10, w - 14, cy];
  for (const [k, v] of Object.entries({ "--edge": edge, "--name": M.nameY, "--nx": nx, "--nav": M.nav, "--top": M.top, "--wide": M.wide, "--tall": M.tall, "--hit": Math.min(step, 96), "--box": Math.max(54, Math.min(130, M.tall - (small || low ? 128 : 190))) })) html.style.setProperty(k, v + "px");
  $$("button", bar).forEach((b, i) => { b.style.left = edge + step * (i + .5) + "px"; b.style.top = cy + "px"; });
  grip.style.width = grip.style.height = 2 * Math.round(R * 1.115) + "px"; M.L = Math.ceil(R * 2.7); glass.style.width = glass.style.height = M.L + "px"; sheet.style.width = w + "px"; sheet.style.height = h + "px";
  M.rest = small ? [w - 14, M.box[1] + M.box[3] * .42] : [M.box[0] + R * 1.115 + 6, edge + R * 1.25];
}

/* everything set in HTML is redrawn here, large, so the loupe has real letters to look at */
let mb, ml;
function name(c) { c.fillStyle = "#0f0"; c.font = `${M.size}px name`; c.textBaseline = "alphabetic"; let x = M.nx; const ws = [..."RUSHI"].map((l) => c.measureText(l).width), t = ws.reduce((a, b) => a + b), k = (M.w - M.edge - M.nx + M.size * .09) / t; x -= M.size * .045; [..."RUSHI"].forEach((l, i) => { c.save(); c.translate(x, M.nameY + M.cap); c.scale(k, 1); c.fillText(l, 0, 0); c.restore(); x += ws[i] * k; }); }
function sheetMask() { mb ||= document.createElement("canvas"); const s = M.dpr; mb.width = M.w * s; mb.height = M.h * s; const c = mb.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, mb.width, mb.height); c.scale(s, s); name(c); base.mask(mb); }
function lensMask() {
  ml ||= document.createElement("canvas"); const s = M.w * M.h > 1.5e6 ? 2 : 3; ml.width = M.w * s; ml.height = M.h * s; const c = ml.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, ml.width, ml.height); c.scale(s, s); c.globalCompositeOperation = "lighter"; name(c); c.fillStyle = "#f00"; c.strokeStyle = "#f00";
  const r = document.createRange();
  for (const box of [$("nav"), bar, ...$$("#panel > .on"), ...(next.hidden ? [] : [next])]) { const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = w.currentNode, cs = getComputedStyle(t.parentElement); if (cs.display === "none") continue; c.font = `${cs.fontSize} ${cs.fontFamily}`; const f = c.measureText("H"), up = f.fontBoundingBoxAscent, down = f.fontBoundingBoxDescent, line = !!t.parentElement.closest("a, #next"); for (const m of t.data.matchAll(/\S+/g)) { r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); const q = r.getBoundingClientRect(); if (!q.width) continue; const y = q.top + (q.height - up - down) / 2 + up; c.fillText(m[0], q.left, y); if (line) c.fillRect(q.left, y + parseFloat(cs.fontSize) * .24, q.width, 1); } } }
  c.strokeStyle = "#00f"; c.lineCap = c.lineJoin = "round"; c.lineWidth = 2.6; const p = new Path2D(RING);
  seen.forEach((i) => { c.save(); const z = html.classList.contains("small") ? .66 : 1; c.translate(M.bar[0] + M.bar[1] * i - 39 * z, M.cy - 29 * z); c.scale(z, z); c.stroke(p); c.restore(); });
  if (ended && $("#end").classList.contains("on")) { const q = sign.getBoundingClientRect(); c.save(); c.translate(q.left, q.top); ink(c); c.restore(); }
  lens.mask(ml);
}
let later = 0; const relook = (ms = 0) => { clearTimeout(later); later = setTimeout(() => { lensMask(); dirty = true; wake(); }, ms); };

/* what the ticket says */
function show(el) { if (el.classList.contains("on")) return; $$("#panel > .on").forEach((e) => e.classList.remove("on")); el.classList.add("on"); const all = seen.size === 7; next.hidden = here < 0; next.textContent = all ? "Sign the proof" : "Next one"; relook(360); }
function look(i) {
  if (i === here) return; here = i; const all = seen.size === 7;
  if (i < 0) return show(all ? (ended = true, $("#end").hidden = false, $("#end")) : $("#intro"));
  if (!seen.has(i)) { seen.add(i); bar.children[i].classList.add("seen"); slipTo = 1 - seen.size / 7; if (still.matches) slip = slipTo; dirty = true; }
  show(jobs[i]); wake();
}
const spot = (i) => [M.bar[0] + M.bar[1] * i, M.cy];
function go(x, y) { L.tx = Math.max(0, Math.min(M.w, x)); L.ty = Math.max(0, Math.min(M.h, y)); if (still.matches) { L.x = L.tx; L.y = L.ty; } wake(); }
const near = (x, y, d) => { const i = Math.round((x - M.bar[0]) / M.bar[1]); return i >= 0 && i < 7 && Math.hypot(x - spot(i)[0], y - M.cy) < d ? i : -1; };
next.addEventListener("click", () => { if (seen.size === 7) return go(...M.rest); for (let k = 1; k < 8; k++) if (!seen.has((here + k) % 7)) return go(...spot((here + k) % 7)); });

/* the loupe */
grip.addEventListener("pointerdown", (e) => { if (e.button) return; held = { dx: L.x - e.clientX, dy: L.y - e.clientY, id: e.pointerId, t: e.timeStamp, x: e.clientX, y: e.clientY, vx: 0, vy: 0 }; grip.setPointerCapture(e.pointerId); grip.classList.add("held"); });
grip.addEventListener("pointermove", (e) => { if (!held || e.pointerId !== held.id) return; const dt = Math.max(1, e.timeStamp - held.t); held.vx = .6 * held.vx + .4 * (e.clientX - held.x) / dt; held.vy = .6 * held.vy + .4 * (e.clientY - held.y) / dt; Object.assign(held, { t: e.timeStamp, x: e.clientX, y: e.clientY }); L.x = L.tx = Math.max(0, Math.min(M.w, e.clientX + held.dx)); L.y = L.ty = Math.max(0, Math.min(M.h, e.clientY + held.dy)); L.vx = L.vy = 0; wake(); });
const drop = (e) => { if (!held || e.pointerId !== held.id) return; const v = e.timeStamp - held.t < 60 ? held : { vx: 0, vy: 0 }, x = L.x + v.vx * 130, y = L.y + v.vy * 130, i = near(x, y, M.small ? 30 : 46); L.vx = v.vx * 1000; L.vy = v.vy * 1000; held = null; grip.classList.remove("held"); i < 0 ? go(x, y) : go(...spot(i)); };
grip.addEventListener("pointerup", drop); grip.addEventListener("pointercancel", drop);
sheet.addEventListener("click", (e) => { const i = near(e.clientX, e.clientY, 34); i < 0 ? go(e.clientX, e.clientY) : go(...spot(i)); });

/* signing */
let pen = null;
function ink(c) { c.lineWidth = 3; c.lineCap = c.lineJoin = "round"; for (const s of wax) { c.beginPath(); s.forEach((p, i) => { if (!i) c.moveTo(...p); else { const a = s[i - 1]; c.quadraticCurveTo(...a, (a[0] + p[0]) / 2, (a[1] + p[1]) / 2); } }); c.stroke(); } }
function redraw() { const q = sign.getBoundingClientRect(), c = sign.getContext("2d"); sign.width = q.width * M.dpr; sign.height = q.height * M.dpr; c.scale(M.dpr, M.dpr); c.strokeStyle = "#1f50c8"; ink(c); }
const dot = (e) => { const q = sign.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
sign.addEventListener("pointerdown", (e) => { pen = e.pointerId; sign.setPointerCapture(pen); const p = dot(e); wax.push([p, [p[0] + .1, p[1]]]); redraw(); });
sign.addEventListener("pointermove", (e) => { if (e.pointerId !== pen) return; for (const x of e.getCoalescedEvents?.() || [e]) wax.at(-1).push(dot(x)); redraw(); });
sign.addEventListener("pointerup", () => { pen = null; const n = wax.flat().length; relook(60); if (n > 14 && !$("#passed").textContent) { $("#passed").textContent = `Passed for press, ${new Date().toLocaleDateString("en-CA", { day: "numeric", month: "long", year: "numeric" })}.`; if (!still.matches) { laid = [0, 0, 0, 0]; run = performance.now(); } relook(400); wake(); } });

/* one clock, asleep when nothing moves */
function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
function tick(now) {
  frame = 0; const dt = Math.max(0, Math.min(.033, (now - last) / 1000)); last = now; let busy = false, plates = dirty;
  if (run) { const t = (now - run) / 1000; [2, 1, 0, 3].forEach((p, k) => { const u = Math.max(0, Math.min(1, (t - k * .26) / .62)); laid[p] = u * u * (3 - 2 * u); }); plates = busy = true; if (t > 1.5) { run = 0; laid = [1, 1, 1, 1]; } }
  if (Math.abs(slipTo - slip) > .0005 || Math.abs(slipV) > .002) { for (let i = 0; i < 4; i++) { slipV += ((slipTo - slip) * 90 - slipV * 13) * dt / 4; slip += slipV * dt / 4; } plates = busy = true; } else if (slip !== slipTo) { slip = slipTo; plates = true; }
  if (!held && (Math.abs(L.tx - L.x) + Math.abs(L.ty - L.y) > .05 || Math.abs(L.vx) + Math.abs(L.vy) > 2)) { for (let i = 0; i < 4; i++) { L.vx += ((L.tx - L.x) * 130 - L.vx * 21) * dt / 4; L.vy += ((L.ty - L.y) * 130 - L.vy * 21) * dt / 4; L.x += L.vx * dt / 4; L.y += L.vy * dt / 4; } busy = true; }
  look(near(L.x, L.y, M.small ? 13 : 18)); dirty = false;
  const s = { ...M, off: WRONG.map((v) => v * slip * (M.small ? .62 : .8)), laid };
  if (plates) base.draw(s, M.w, M.h); lens.draw(s, M.L, M.L, { r: M.R, x: L.x, y: L.y, mag: M.mag }); glass.style.transform = `translate(${L.x - M.L / 2}px, ${L.y - M.L / 2}px)`; const g = Math.round(M.R * 1.115); grip.style.transform = `translate(${L.x - g}px, ${L.y - g}px)`;
  if (busy) wake();
}

async function start() {
  const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
  const art = Promise.all([load("/proof/img/photo.webp"), ...jobs.map((j) => load(`/proof/img/${j.id}.webp`))]); art.catch(() => {});
  await Promise.all(["text", "bold", "name"].map((f) => document.fonts.load(`20px ${f}`, "RUSHI")));
  html.classList.add("live"); measure(); $("#intro").classList.add("on"); // the words are there at once, and the inks go down when they are ready
  await new Promise((r) => setTimeout(r, 30)); const [photo, ...shots] = await art;
  const pics = shots.slice(0, 7).map((i) => { const c = document.createElement("canvas"); c.width = 1024; c.height = 640; c.getContext("2d").drawImage(i, 0, 0, 1024, 640); return c; });
  base = press(sheet, { photo, pics }); lens = base && press(glass, { photo, pics }); if (!lens) { html.className = "plain"; return; }
  names.forEach((n, i) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", n); b.innerHTML = `<span>${n}</span><svg viewBox="0 0 78 58" aria-hidden="true"><path pathLength="1" d="${RING}"/></svg>`; b.addEventListener("click", () => go(...spot(i))); bar.append(b); });
  measure(); sheetMask(); lensMask(); [L.tx, L.ty] = M.rest; L.x = still.matches ? L.tx : M.w + M.L; L.y = L.ty;
  if (still.matches) laid = [1, 1, 1, 1]; else { run = performance.now() + 120; }
  html.classList.add("ready"); wake();
}
let sized = 0; addEventListener("resize", () => { if (!lens) return; clearTimeout(sized); sized = setTimeout(() => { measure(); sheetMask(); lensMask(); here < 0 ? go(...M.rest) : go(...spot(here)); if (ended) redraw(); dirty = true; wake(); }, 60); });
start().catch((e) => { html.className = "plain"; console.error(e); });
