const $ = (s) => document.querySelector(s);
const root = document.documentElement;
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } },
};

/* No zoom on touch screens, as on the home page. */
if (matchMedia("(any-pointer: coarse)").matches) {
  for (const type of ["gesturestart", "gesturechange"]) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  document.addEventListener("touchmove", (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
}

/* ---------- night */
const night = $("#night");
function showNight() {
  const on = root.dataset.night === "on";
  night.setAttribute("aria-pressed", on);
  $('meta[name="theme-color"]').content = on ? "#250c13" : "#e2a898";
}
night.addEventListener("click", () => {
  root.dataset.night = root.dataset.night === "on" ? "off" : "on";
  store.set("sentence:night", root.dataset.night);
  showNight();
});
showNight();

/* ---------- share: the phone's own sheet, otherwise copy the address */
const said = $("#said");
$("#share").addEventListener("click", async () => {
  const url = `${location.origin}/links`;
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: document.title, url });
    await navigator.clipboard.writeText(url);
    said.textContent = "Link copied";
  } catch (error) {
    if (error.name === "AbortError") return; // closed the sheet
    said.textContent = url;
  }
  setTimeout(() => { said.textContent = ""; }, 2500);
});

/* ---------- links already opened on this device */
const links = [...document.querySelectorAll("li a")];
const seen = new Set((store.get("links:seen") || "").split(" "));
const markSeen = () => links.forEach((a) => a.classList.toggle("is-seen", seen.has(a.href)));
for (const a of links) {
  const open = () => { seen.add(a.href); store.set("links:seen", [...seen].filter(Boolean).join(" ")); markSeen(); };
  a.addEventListener("click", open);
  a.addEventListener("auxclick", (e) => { if (e.button === 1) open(); });
}
markSeen();

/* ---------- pointing at a project shows it in the circle */
const peek = $(".peek");
const hover = matchMedia("(hover: hover)");
const pictures = new Map();
function picture(src) {
  if (!pictures.has(src)) pictures.set(src, Object.assign(new Image(), { src, alt: "" }));
  return pictures.get(src);
}
for (const a of document.querySelectorAll("[data-peek]")) {
  const show = () => {
    const img = picture(a.dataset.peek);
    a.dataset.on = "";
    img.decode().then(() => {
      if (!("on" in a.dataset)) return; // moved on before it loaded
      peek.replaceChildren(img);
      peek.classList.add("is-on");
    }, () => {});
  };
  const hide = () => { delete a.dataset.on; if (!$("[data-on]")) peek.classList.remove("is-on"); };
  a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(); });
  a.addEventListener("pointerleave", hide);
  a.addEventListener("focus", () => { if (a.matches(":focus-visible")) show(); });
  a.addEventListener("blur", hide);
  if (hover.matches && a.matches(":hover")) show(); // the mouse was already here
}
// Fetch them all once the mouse nears the links, so none is late.
$(".groups").addEventListener("pointerover", (e) => {
  if (e.pointerType === "mouse") document.querySelectorAll("[data-peek]").forEach((a) => picture(a.dataset.peek));
}, { once: true });

await Promise.race([
  Promise.all(['500 100px "Libre Caslon Condensed"', 'italic 500 40px "Libre Caslon Condensed"', '600 16px "Instrument Sans"'].map((face) => document.fonts.load(face))),
  new Promise((r) => setTimeout(r, 1500)),
]);
root.classList.add("is-shown");
