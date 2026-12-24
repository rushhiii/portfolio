import { get, put } from "@vercel/blob";

export const TAG = "links";
// Previews keep their own links, so testing an edit never changes the live page.
const FILE = `links-${process.env.VERCEL_ENV}.json`;

// Where a link sits on the page, and the heading over it.
export const GROUPS = { main: "", work: "Work", repos: "Repositories" };

// Shown until the first save.
export const FIRST = {
  name: "Tirth Patel",
  line: "@rushi",
  icons: ["https://instagram.com/the.tirth12", "https://linkedin.com/in/rushhiii", "mailto:rushiofficial1205@gmail.com"],
  links: [
    { group: "main", title: "GitHub", url: "https://github.com/rushhiii", hidden: false },
    { group: "main", title: "Portfolio", url: "https://rushhiii.vercel.app", hidden: false },
    { group: "work", title: "Viora", url: "https://viorastack.vercel.app", hidden: false },
    { group: "work", title: "Scriptable iOS Widgets", url: "https://scriptablehub.vercel.app", hidden: false },
    { group: "work", title: "CyberEnsō", url: "https://cyberenso.vercel.app", hidden: false },
    { group: "work", title: "Bashfolio", url: "https://rushi-bashfolio.netlify.app", hidden: false },
    { group: "work", title: "readme-cards", url: "https://rushhiii-cards.vercel.app", hidden: false },
    { group: "work", title: "KlyvantaDocs", url: "https://klyvanta-docs.vercel.app", hidden: false },
    { group: "work", title: "Marginalia", url: "https://rushis-confluence.vercel.app", hidden: false },
    { group: "repos", title: "portfolio", url: "https://github.com/rushhiii/portfolio", hidden: false },
    { group: "repos", title: "viora", url: "https://github.com/rushhiii/viora", hidden: false },
    { group: "repos", title: "Scriptable-iOSWidgets", url: "https://github.com/rushhiii/Scriptable-iOSWidgets", hidden: false },
    { group: "repos", title: "ScriptableDroid", url: "https://github.com/rushhiii/ScriptableDroid", hidden: false },
    { group: "repos", title: "cyberenso", url: "https://github.com/rushhiii/cyberenso", hidden: false },
    { group: "repos", title: "bashfolio", url: "https://github.com/rushhiii/bashfolio", hidden: false },
    { group: "repos", title: "readme-cards", url: "https://github.com/rushhiii/readme-cards", hidden: false },
    { group: "repos", title: "klyvanta-docs", url: "https://github.com/rushhiii/klyvanta-docs", hidden: false },
    { group: "repos", title: "Latex-Resume-Template", url: "https://github.com/rushhiii/Latex-Resume-Template", hidden: false },
    { group: "repos", title: "rushhiii", url: "https://github.com/rushhiii/rushhiii", hidden: false },
  ],
};

export async function readLinks() {
  const file = await get(FILE, { access: "private", useCache: false, abortSignal: AbortSignal.timeout(3000) });
  return file ? new Response(file.stream).json() : FIRST;
}
export const writeLinks = (page) =>
  put(FILE, JSON.stringify(page), { access: "private", allowOverwrite: true, contentType: "application/json" });

const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
function address(value) {
  try {
    const url = new URL(text(value, 2000));
    return ["https:", "http:", "mailto:", "tel:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/* Keeps only what the page uses. Null when anything is missing or isn't a safe address. */
export function clean(page) {
  if (!Array.isArray(page?.links) || !Array.isArray(page.icons) || page.links.length > 60 || page.icons.length > 10) return null;
  const links = page.links.map((link) => ({ group: Object.hasOwn(GROUPS, link?.group) ? link.group : "main", title: text(link?.title, 120), url: address(link?.url), hidden: link?.hidden === true }));
  const icons = page.icons.map(address);
  const name = text(page.name, 60);
  return name && icons.every(Boolean) && links.every((link) => link.title && link.url) ? { name, line: text(page.line, 200), icons, links } : null;
}
