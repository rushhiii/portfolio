import { get, put } from "@vercel/blob";

export const TAG = "links";
// Previews keep their own links, so testing an edit never changes the live page.
const FILE = `links-${process.env.VERCEL_ENV}.json`;

// Shown until the first save.
export const FIRST = {
  name: "@rushi",
  line: "",
  icons: ["https://instagram.com/the.tirth12", "https://linkedin.com/in/rushhiii", "mailto:rushiofficial1205@gmail.com"],
  links: [
    { title: "rushhiii (Tirth Patel) · GitHub", url: "https://github.com/rushhiii", hidden: false },
    { title: "Tirth Patel · Portfolio", url: "https://rushhiii.vercel.app", hidden: false },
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
  const links = page.links.map((link) => ({ title: text(link?.title, 120), url: address(link?.url), hidden: link?.hidden === true }));
  const icons = page.icons.map(address);
  const name = text(page.name, 60);
  return name && icons.every(Boolean) && links.every((link) => link.title && link.url) ? { name, line: text(page.line, 200), icons, links } : null;
}
