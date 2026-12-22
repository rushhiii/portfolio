/* The drawn menu. One face lives in it: it sits by the words, goes to whichever
   one you point at, watches your hand, and is pleased when a print is done. */
const menu = document.querySelector(".menu");
const me = menu.querySelector(".me");
const hop = menu.querySelector(".hop");
const look = menu.querySelector(".look");
const items = [...menu.querySelectorAll("li")];
const connect = menu.querySelector("button");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const PLACES = ["work", "poster", "resume", "connect"];

let on = null;
let leaving = 0;
let landing = 0;
let moving = false;
let last = 0;
const at = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };

/* Where the face belongs for each word: inside the sheet, or beside the prop. */
function spot(item) {
  const room = parseFloat(getComputedStyle(menu).getPropertyValue("--room"));
  const small = room < 100;
  if (!item) return { x: small ? -14 : 2, y: room - 14 };
  const mid = item.offsetLeft + item.offsetWidth / 2;
  switch (item.dataset.to) {
    case "work": return { x: mid - 34, y: small ? 12 : 21 };
    case "connect": return { x: small ? item.offsetLeft + item.offsetWidth - 186 : mid - 132, y: room - 74 };
    default: return { x: mid - (small ? 68 : 82), y: room - 74 };
  }
}

function frame(now) {
  let t = Math.min((now - last) / 1000, 0.05);
  last = now;
  for (; t > 0; t -= 1 / 240) {
    const dt = Math.min(t, 1 / 240);
    at.vx += ((at.tx - at.x) * 260 - at.vx * 23) * dt;
    at.vy += ((at.ty - at.y) * 260 - at.vy * 21) * dt;
    at.x += at.vx * dt;
    at.y += at.vy * dt;
  }
  const far = Math.abs(at.tx - at.x) + Math.abs(at.ty - at.y);
  const speed = Math.hypot(at.vx, at.vy);
  if (far < 0.1 && speed < 4) Object.assign(at, { x: at.tx, y: at.ty, vx: 0, vy: 0 });
  // It leans into the run and stretches a little with speed.
  const lean = Math.max(-16, Math.min(16, at.vx * 0.022));
  const stretch = Math.min(0.12, speed * 0.00014);
  me.style.transform = `translate(${at.x.toFixed(2)}px, ${at.y.toFixed(2)}px) rotate(${lean.toFixed(2)}deg) scale(${(1 + stretch).toFixed(3)}, ${(1 - stretch).toFixed(3)})`;
  moving = at.vx !== 0 || at.vy !== 0 || far >= 0.1;
  if (moving) requestAnimationFrame(frame);
}
function send(item, jump = false) {
  const { x, y } = spot(item);
  at.tx = x;
  at.ty = y;
  if (jump || still.matches) {
    Object.assign(at, { x, y, vx: 0, vy: 0 });
    me.style.transform = `translate(${x}px, ${y}px)`;
    return;
  }
  if (Math.abs(x - at.x) > 20) at.vy -= 420; // an arc, not a slide
  if (moving) return;
  moving = true;
  last = performance.now();
  requestAnimationFrame(frame);
}

function go(item) {
  clearTimeout(leaving);
  if (item === on) return;
  on = item;
  for (const li of items) li.classList.toggle("on", li === item);
  for (const place of PLACES) menu.classList.toggle(`at-${place}`, item?.dataset.to === place);
  menu.classList.toggle("awake", Boolean(item));
  // The links fly up from under the cursor, so they take no clicks until they arrive.
  menu.classList.remove("landed");
  clearTimeout(landing);
  if (item) landing = setTimeout(() => menu.classList.add("landed"), still.matches ? 0 : 420);
  connect.setAttribute("aria-expanded", item?.dataset.to === "connect");
  send(item);
}
const leave = (ms) => { clearTimeout(leaving); leaving = setTimeout(() => go(null), ms); };

for (const item of items) {
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") go(item); });
  item.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) go(item); });
}
menu.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") leave(420); });
menu.addEventListener("focusout", (e) => { if (!menu.contains(e.relatedTarget)) leave(200); });
menu.addEventListener("keydown", (e) => { 
  if (e.key !== "Escape") return;
  if (e.target.closest("#reach")) connect.focus({ preventScroll: true });
  go(null);
});

let touched = false;
menu.addEventListener("pointerdown", (e) => { touched = e.pointerType !== "mouse"; });
connect.addEventListener("click", (e) => {
  const item = connect.closest("li");
  if (touched && on === item) go(null);
  else go(item);
  if (e.detail === 0) menu.querySelector("#reach a").focus(); // pressed from the keyboard
});
addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" && !menu.contains(e.target)) go(null); });

for (const link of menu.querySelectorAll('a[href^="#"]')) {
  link.addEventListener("click", async (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (touched) { go(link.closest("li")); await new Promise((r) => setTimeout(r, still.matches ? 0 : 620)); }
    const target = document.querySelector(link.hash);
    history.pushState(null, "", link.hash);
    target.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "center" });
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    if (touched) leave(300);
  });
}

/* ---------- small signs of life */
let seen = true;
new IntersectionObserver(([e]) => { seen = e.isIntersecting; menu.classList.toggle("away", !seen); }).observe(menu);
addEventListener("pointermove", (e) => {
  if (!seen || still.matches) return;
  const box = me.getBoundingClientRect();
  const dx = e.clientX - (box.left + 34);
  const dy = e.clientY - (box.top + 36);
  const far = Math.hypot(dx, dy) || 1;
  const reach = Math.min(1, far / 160) * 3.4;
  look.style.transform = `translate(${((dx / far) * reach).toFixed(1)}px, ${((dy / far) * reach * 0.8).toFixed(1)}px)`;
}, { passive: true });
(function blink() {
  setTimeout(() => {
    if (seen && !still.matches && !document.hidden) {
      me.classList.add("blink");
      setTimeout(() => me.classList.remove("blink"), 120);
    }
    blink();
  }, 2200 + Math.random() * 3600);
})();

let glad = 0;
export function cheer() {
  if (!seen) return;
  clearTimeout(glad);
  menu.classList.add("glad", "awake");
  if (!still.matches) {
    hop.animate([
      { transform: "none" }, { transform: "translateY(0) scale(1.14, .82)", offset: 0.14 },
      { transform: "translateY(-30px) scale(.94, 1.1) rotate(-7deg)", offset: 0.4 },
      { transform: "translateY(0) scale(1.1, .88)", offset: 0.66 },
      { transform: "translateY(-9px) scale(1) rotate(4deg)", offset: 0.82 }, { transform: "none" },
    ], { duration: 820, easing: "ease-in-out" });
  }
  glad = setTimeout(() => {
    menu.classList.remove("glad");
    if (!on) menu.classList.remove("awake");
  }, 1500);
}

export function tally(done, all) {
  menu.querySelectorAll(".cell").forEach((cell, i) => cell.classList.toggle("full", i < done));
  menu.querySelector("#tally").textContent = done === 0 ? "none printed yet" : done === all ? "all printed" : `${done} of ${all} printed`;
}

send(null, true);
document.fonts.ready.then(() => { if (!moving) send(on, true); });
addEventListener("resize", () => send(on, true));
