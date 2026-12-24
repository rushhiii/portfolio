const $ = (s) => document.querySelector(s);
const [now, unlock, choose, trouble, random] = ["#now", "#unlock", "#choose", "#trouble", "#random"].map($);
// \u2060 keeps T-shirt on one line.
const NAMES = { mirror: "the white T\u2060-\u2060shirt", "film-bold": "the black T\u2060-\u2060shirt", profile: "the profile" };
const when = document.documentElement.dataset.night === "on" ? "night" : "day";
for (const img of document.querySelectorAll(".faces img")) img.src = `/sentence/portraits/${img.previousElementSibling.value}/${when}.webp`;

let timer;
function show({ pin }) {
  clearTimeout(timer);
  unlock.hidden = true;
  choose.hidden = false;
  random.hidden = !pin;
  if (!pin) {
    now.textContent = "Each visitor sees one of these, drawn at random.";
    return;
  }
  const end = pin.until && new Date(pin.until).toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  now.textContent = `Everyone sees ${NAMES[pin.who]}${end ? ` until ${end}` : ""}.`;
  choose.elements.who.value = pin.who;
  if (pin.until) timer = setTimeout(show, pin.until - Date.now(), { pin: null });
}
function lock() {
  now.textContent = "This page picks the portrait everyone sees.";
  choose.hidden = true;
  unlock.hidden = false;
}

async function ask(method, body) {
  const buttons = document.querySelectorAll("button");
  trouble.textContent = "";
  for (const b of buttons) b.disabled = true;
  try {
    const answer = await fetch("/api/key", { method, body: body && JSON.stringify(body) });
    if (answer.ok) return show(await answer.json());
    if (answer.status !== 401) throw new Error(answer.status);
    lock();
    if (method !== "GET") trouble.textContent = method === "POST" ? "That key doesn’t match. Check it and try again." : "This device is locked again. Enter the key.";
  } catch {
    trouble.textContent = method === "GET" ? "The current choice didn’t load. Reload the page to try again." : "That didn’t go through. Check the connection and try again.";
  } finally {
    for (const b of buttons) b.disabled = false;
  }
}

unlock.addEventListener("submit", (e) => { e.preventDefault(); ask("POST", { key: $("#key").value }); });
choose.addEventListener("submit", (e) => { e.preventDefault(); ask("PUT", Object.fromEntries(new FormData(choose))); });
random.addEventListener("click", () => ask("DELETE"));
ask("GET");
