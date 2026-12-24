const $ = (s) => document.querySelector(s);
const [now, unlock, edit, trouble, said] = ["#now", "#unlock", "#edit", "#trouble", "#said"].map($);
const lists = { links: $("#links"), icons: $("#icons") };
let changed = false;

function touch(yes = true) {
  changed = yes;
  if (yes) said.textContent = "Not saved yet";
  for (const list of Object.values(lists)) {
    [...list.children].forEach((row, i, all) => {
      row.querySelector('[data-do="up"]').disabled = i === 0;
      row.querySelector('[data-do="down"]').disabled = i === all.length - 1;
    });
  }
}
function hide(row, yes) {
  row.classList.toggle("is-hidden", yes);
  const button = row.querySelector('[data-do="hide"]');
  button?.setAttribute("aria-pressed", yes);
  if (button) button.textContent = yes ? "Show" : "Hide";
}
function add(kind, { group = "main", title = "", url = "", hidden = false } = {}) {
  const row = $("#row").content.firstElementChild.cloneNode(true);
  if (kind === "icons") row.querySelectorAll('.title, .group, [data-do="hide"]').forEach((x) => x.remove());
  else {
    row.querySelector('[data-field="title"]').value = title;
    row.querySelector('[data-field="group"]').value = group;
  }
  row.querySelector('[data-field="url"]').value = url;
  hide(row, hidden);
  lists[kind].append(row);
  return row;
}
function show(page) {
  now.textContent = "Edit your links.";
  unlock.hidden = true;
  edit.hidden = false;
  edit.elements.name.value = page.name;
  edit.elements.line.value = page.line;
  lists.links.replaceChildren();
  lists.icons.replaceChildren();
  for (const link of page.links) add("links", link);
  for (const url of page.icons) add("icons", { url });
  touch(false);
}
function lock() {
  now.textContent = "This page edits the links everyone sees.";
  unlock.hidden = false;
}

// "github.com/me" and "me@mail.com" are fine to type.
function address(text) {
  const t = text.trim();
  const full = /^(https?:|mailto:|tel:)/i.test(t) ? t : /^[^\s/@]+@[^\s/@]+\.\w+$/.test(t) ? `mailto:${t}` : `https://${t}`;
  try { const u = new URL(full); return /^https?:/.test(u.protocol) && !u.hostname.includes(".") ? null : u.href; } catch { return null; }
}
function read() {
  let first = null;
  const check = (input, value) => {
    input.setAttribute("aria-invalid", !value);
    if (!value) first ??= input;
    return value;
  };
  const field = (row, name) => row.querySelector(`[data-field="${name}"]`);
  const url = (row) => { const input = field(row, "url"); const value = check(input, address(input.value)); if (value) input.value = value; return value; };
  const page = {
    name: check(edit.elements.name, edit.elements.name.value.trim()),
    line: edit.elements.line.value.trim(),
    links: [...lists.links.children].map((row) => ({ group: field(row, "group").value, title: check(field(row, "title"), field(row, "title").value.trim()), url: url(row), hidden: row.classList.contains("is-hidden") })),
    icons: [...lists.icons.children].map(url),
  };
  if (!first) return page;
  first.focus();
  trouble.textContent = first.dataset.field === "url" ? "That address doesn’t look right. Try something like github.com/rushhiii." : "Fill in this one, or remove it.";
  return null;
}

async function ask(url, method, body) {
  trouble.textContent = "";
  $("#save").disabled = true;
  try {
    const answer = await fetch(url, { method, body: body && JSON.stringify(body) });
    if (answer.status === 401) { if (edit.hidden || method === "PUT") lock(); return "locked"; }
    if (!answer.ok) throw new Error(answer.status);
    return await answer.json();
  } catch {
    trouble.textContent = method === "GET" ? "Your links didn’t load. Reload the page to try again." : "That didn’t go through. Check the connection and try again.";
    return null;
  } finally {
    $("#save").disabled = false;
  }
}
async function load() {
  const page = await ask("/api/links?edit", "GET");
  if (page && page !== "locked") show(page);
}

unlock.addEventListener("submit", async (e) => {
  e.preventDefault();
  const answer = await ask("/api/key", "POST", { key: $("#key").value });
  if (answer === "locked") trouble.textContent = "That key doesn’t match. Check it and try again.";
  else if (answer && edit.hidden) load();
  else if (answer) unlock.hidden = true; // locked while editing: keep what was typed
});
edit.addEventListener("submit", async (e) => {
  e.preventDefault();
  trouble.textContent = "";
  const page = read();
  if (!page) return;
  said.textContent = "Saving";
  const answer = await ask("/api/links", "PUT", page);
  if (answer === "locked") trouble.textContent = "This device is locked again. Enter the key, then save.";
  if (!answer || answer === "locked") said.textContent = "Not saved yet";
  else { touch(false); said.textContent = "Saved. The page is up to date."; }
});
edit.addEventListener("input", () => touch());
edit.addEventListener("click", ({ target }) => {
  const row = target.closest("li");
  const what = target.dataset.do;
  if (target.id === "add-link") add("links").querySelector("input").focus();
  else if (target.id === "add-icon") add("icons").querySelector("input").focus();
  else if (what === "up") row.previousElementSibling.before(row);
  else if (what === "down") row.nextElementSibling.after(row);
  else if (what === "hide") hide(row, !row.classList.contains("is-hidden"));
  else if (what === "remove") row.remove();
  else return;
  touch();
  if (what === "up" || what === "down") (target.disabled ? row.querySelector(`[data-do="${what === "up" ? "down" : "up"}"]`) : target).focus();
});
addEventListener("beforeunload", (e) => { if (changed) e.preventDefault(); });
load();
