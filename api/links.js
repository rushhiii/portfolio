import { dangerouslyDeleteByTag } from "@vercel/functions";
import { icon, iconFor, nameFor } from "./_icons.js";
import { allowed, locked, reply } from "./_key.js";
import { clean, FIRST, readLinks, TAG, writeLinks } from "./_links.js";

const safe = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/* /links is this function. With ?edit it hands the editor the raw list instead. */
export async function GET(request) {
  if (new URL(request.url, "https://rushhiii.vercel.app").searchParams.has("edit")) {
    return allowed(request) ? reply(await readLinks()) : locked();
  }
  let page = FIRST;
  let keep = 86400;
  try { page = await readLinks(); } catch { keep = 10; } // storage is down: show the first links, and look again soon
  return new Response(html(page), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": CSP,
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control": `public, max-age=${keep}`,
      "Vercel-Cache-Tag": TAG,
    },
  });
}

export async function PUT(request) {
  if (!allowed(request)) return locked();
  const page = clean(await request.json().catch(() => null));
  if (!page) return reply({ error: "bad request" }, 400);
  await writeLinks(page);
  await dangerouslyDeleteByTag(TAG);
  return reply(page);
}

const html = ({ name, line, icons, links }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${safe(name)} · Links</title>
<meta name="description" content="${safe(line || "Where to find Tirth Patel, who goes by Rushi.")}">
<meta name="theme-color" content="#0b1925">
<link rel="canonical" href="https://rushhiii.vercel.app/links">
<meta property="og:title" content="${safe(name)}">
<meta property="og:description" content="${safe(line || "Where to find Tirth Patel, who goes by Rushi.")}">
<meta property="og:url" content="https://rushhiii.vercel.app/links">
<meta property="og:image" content="https://rushhiii.vercel.app/links/me.webp">
<link rel="icon" href="/favicon.ico">
<link rel="apple-touch-icon" href="/sentence/img/icon-180.png">
<link rel="preload" href="/links/fonts/archivo-black.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/links/links.css">
<script src="/links/links.js" type="module"></script>
</head>
<body>
<button id="share" type="button" aria-label="Share this page" hidden>${icon("share")}</button>
<main>
  <img class="me" src="/links/me.webp" width="96" height="96" alt="Rushi in profile, with curly hair and glasses">
  <h1>${safe(name)}</h1>${line && `\n  <p>${safe(line)}</p>`}
  <nav class="icons" aria-label="Profiles">${icons.map((url) => `
    <a href="${safe(url)}" aria-label="${safe(nameFor(url))}">${icon(iconFor(url))}</a>`).join("")}
  </nav>
  <ul>${links.filter((link) => !link.hidden).map(({ title, url }) => `
    <li><a href="${safe(url)}">${icon(iconFor(url))}<span>${safe(title)}</span></a></li>`).join("")}
  </ul>
</main>
<p id="said" role="status"></p>
</body>
</html>
`;
