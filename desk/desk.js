const $ = (s, el = document) => el.querySelector(s);
const root = document.documentElement;
const desk = $("#desk");
const oneScreen = matchMedia("(min-width: 1102px) and (min-aspect-ratio: 5/4)");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";
const unit = () => $(".letter").offsetWidth / 430;

const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } },
};

/* The calendar shows the visitor's own date. */
const now = new Date();
const part = (options) => new Intl.DateTimeFormat("en", options).format(now);
$('[data-cal="month"]').textContent = part({ month: "long" });
$('[data-cal="day"]').textContent = now.getDate();
$('[data-cal="week"]').textContent = part({ weekday: "long" });

/* Lamp */
const lamp = $("#lamp");
const themeColor = $('meta[name="theme-color"]');
function showLamp() {
  const on = root.dataset.lamp === "on";
  lamp.setAttribute("aria-pressed", on);
  themeColor.content = on ? "#2b2a22" : "#5a6347";
}
lamp.addEventListener("click", () => {
  root.dataset.lamp = root.dataset.lamp === "on" ? "off" : "on";
  try { localStorage.setItem("desk:lamp", root.dataset.lamp); } catch { /* storage blocked */ }
  showLamp();
});
showLamp();

/* Moving papers. Offsets are kept in desk units, so they survive a resize. */
const things = [...document.querySelectorAll(".thing[data-open]")];
const tidy = $("#tidy");
let moved = store.get("desk:moved") || {};
let top = 10;

function place(el, x, y) {
  el.style.setProperty("--dx", x);
  el.style.setProperty("--dy", y);
}
function showTidy() { tidy.hidden = !oneScreen.matches || Object.keys(moved).length === 0; }
for (const el of things) {
  const at = moved[el.id];
  if (Array.isArray(at)) place(el, at[0], at[1]);
}
showTidy();
oneScreen.addEventListener("change", showTidy);

for (const el of things) {
  let drag = null;
  let justDragged = false;

  el.addEventListener("dragstart", (e) => e.preventDefault());
  el.addEventListener("pointerdown", (e) => {
    justDragged = false;
    if (e.button !== 0 || !oneScreen.matches) return;
    const at = moved[el.id] || [0, 0];
    const box = el.getBoundingClientRect();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at, u: unit(), live: false,
      cx: box.left + box.width / 2, cy: box.top + box.height / 2 };
  });
  el.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    let mx = e.clientX - drag.x;
    let my = e.clientY - drag.y;
    if (!drag.live) {
      if (Math.hypot(mx, my) < 6) return;
      drag.live = true;
      el.setPointerCapture(drag.id);
      el.classList.add("is-held");
      el.style.zIndex = ++top;
    }
    // The middle of a paper never leaves the desk.
    mx = Math.min(Math.max(mx, 30 - drag.cx), innerWidth - 30 - drag.cx);
    my = Math.min(Math.max(my, 30 - drag.cy), innerHeight - 30 - drag.cy);
    drag.now = [drag.at[0] + mx / drag.u, drag.at[1] + my / drag.u].map((n) => Math.round(n * 10) / 10);
    place(el, ...drag.now);
  });
  const drop = () => {
    if (drag?.live) {
      justDragged = true;
      moved[el.id] = drag.now;
      store.set("desk:moved", moved);
      el.classList.remove("is-held");
      showTidy();
    }
    drag = null;
  };
  el.addEventListener("pointerup", drop);
  el.addEventListener("pointercancel", drop);
  el.addEventListener("click", (e) => {
    if (justDragged) { e.preventDefault(); justDragged = false; return; }
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    open(el.dataset.open, true);
  });
}

tidy.addEventListener("click", () => {
  moved = {};
  store.set("desk:moved", moved);
  for (const el of things) {
    el.classList.add("is-returning");
    place(el, 0, 0);
    el.style.zIndex = "";
    setTimeout(() => el.classList.remove("is-returning"), 600);
  }
  lamp.focus();
  showTidy();
});

/* Opening a paper: the sheet grows out of the paper that was picked. */
const dialogs = new Map([...document.querySelectorAll("dialog")].map((d) => [d.id, d]));
const thingFor = (id) => things.find((el) => el.dataset.open === id);

function flight(dialog, id) {
  const from = thingFor(id).getBoundingClientRect();
  const to = dialog.getBoundingClientRect();
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  return `translate(${x}px, ${y}px) scale(${Math.max(from.width / to.width, 0.12)})`;
}

let closing = null;
function open(id, push) {
  const dialog = dialogs.get(id);
  if (!dialog || dialog.open) return;
  closing?.finish();
  dialog.showModal();
  dialog.focus({ preventScroll: true });
  if (push) history.pushState({ paper: id }, "", `#${id}`);
  if (still.matches) return;
  dialog.animate(
    [{ transform: flight(dialog, id), opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: "none", opacity: 1 }],
    { duration: 380, easing: EASE });
}

function shut(dialog) {
  if (!dialog.open || closing) return;
  const done = () => {
    closing = null;
    dialog.close();
    thingFor(dialog.id).focus({ preventScroll: true });
  };
  if (still.matches) { done(); return; }
  closing = dialog.animate(
    [{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: flight(dialog, dialog.id), opacity: 0 }],
    { duration: 260, easing: EASE });
  closing.onfinish = done;
}

/* Closing goes through history, so the phone's back button puts a paper down. */
function putDown(dialog) {
  if (history.state?.paper) history.back();
  else {
    history.replaceState(null, "", location.pathname);
    shut(dialog);
  }
}
function followAddress() {
  const id = location.hash.slice(1);
  for (const [key, dialog] of dialogs) if (key !== id) shut(dialog);
  open(id, false);
}
addEventListener("popstate", followAddress);

for (const dialog of dialogs.values()) {
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close";
  close.textContent = "Put it back";
  close.addEventListener("click", () => putDown(dialog));
  dialog.append(close);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); putDown(dialog); });
  dialog.addEventListener("click", (e) => {
    const box = dialog.getBoundingClientRect();
    const outside = e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
    // Enter on a button reports 0,0; only a real pointer click counts.
    if (outside && e.target === dialog) putDown(dialog);
  });
}

$("#copy").addEventListener("click", async () => {
  const status = $("#write .status");
  try {
    await navigator.clipboard.writeText("rushiofficial1205@gmail.com");
    status.textContent = "Address copied";
  } catch {
    status.textContent = "Your browser blocked copying. Select the address above instead.";
  }
});

/* One fade once the faces are in. */
await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 700))]);
requestAnimationFrame(() => {
  root.classList.add("is-ready");
  followAddress();
});
