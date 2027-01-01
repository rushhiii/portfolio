import { dangerouslyDeleteByTag } from "@vercel/functions";
import { icon, iconFor, nameFor } from "./_icons.js";
import { allowed, locked, reply } from "./_key.js";
import { clean, FIRST, GROUPS, readLinks, TAG, writeLinks } from "./_links.js";

const safe = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// An email address opens a new email in Gmail; the editor still keeps the plain address.
const href = (url) => url.startsWith("mailto:") ? `https://mail.google.com/mail/?view=cm&fs=1&to=${url.slice(7)}` : url;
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

// The picture shown in the circle: a snapshot of the repository's README, or the project's own preview.
const REPOS = ["portfolio", "viora", "Scriptable-iOSWidgets", "cyberenso", "bashfolio", "readme-cards", "klyvanta-docs", "Latex-Resume-Template", "rushhiii"];
const PEEKS = [
  [/viora/, "viora"], [/scriptablehub/, "scriptable"], [/cyberenso/, "enso"], [/bashfolio/, "bash"],
  [/rushhiii-cards/, "cards"], [/klyvanta-docs/, "klyvanta"], [/rushis-confluence/, "marginalia"],
];
function peek(url) {
  const name = /^https:\/\/github\.com\/rushhiii\/([^/]+)\/?$/i.exec(url)?.[1].toLowerCase();
  const repo = REPOS.find((r) => r.toLowerCase() === name);
  if (repo) return `/links/repos/${repo}.webp`;
  const project = PEEKS.find(([match]) => match.test(url))?.[1];
  return project && `/sentence/img/${project}.webp`;
}

const section = (group, heading, links) => links.length === 0 ? "" : `
    <section class="${group}">${heading && `
      <h2>${heading}</h2>`}
      <ul>${links.map(({ title, url }) => `
        <li><a href="${safe(href(url))}"${peek(url) ? ` data-peek="${peek(url)}"` : ""}><span>${safe(title)}</span>${group === "main" ? icon(iconFor(url)) : ""}</a></li>`).join("")}
      </ul>
    </section>`;

const html = ({ name, line, icons, links }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>${safe(name)} · Links</title>
<meta name="description" content="Where to find Tirth Patel, who goes by Rushi.">
<meta name="theme-color" content="#e2a898">
<link rel="canonical" href="https://rushhiii.vercel.app/links">
<meta property="og:title" content="${safe(name)}">
<meta property="og:description" content="Where to find Tirth Patel, who goes by Rushi.">
<meta property="og:url" content="https://rushhiii.vercel.app/links">
<meta property="og:image" content="https://rushhiii.vercel.app/sentence/img/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="16x16 24x24 32x32 48x48">
<link rel="icon" href="/sentence/img/icon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/sentence/img/icon-180.png">
<script src="/links/night.js" data-portrait></script>
<link rel="stylesheet" href="/sentence/fonts.css">
<link rel="stylesheet" href="/sentence/sentence.css">
<link rel="stylesheet" href="/links/links.css">
<script src="/links/links.js" type="module"></script>
</head>
<body>
<main id="page">
  <header>
    <div class="disc">
      <img class="me day" src="/sentence/portraits/mirror/day.webp" width="860" height="694" loading="lazy" alt="Tirth, in glasses and a white T-shirt, with a slight smile">
      <img class="me dusk" src="/sentence/portraits/mirror/night.webp" width="860" height="694" loading="lazy" alt="Tirth, in glasses and a white T-shirt, with a slight smile">
      <div class="peek" aria-hidden="true"></div>
    </div>
    <h1>${safe(name)}</h1>${line && `
    <p class="line">${safe(line)}</p>`}
    <nav class="icons" aria-label="Profiles">${icons.map((url) => `
      <a href="${safe(href(url))}" aria-label="${safe(nameFor(url))}">${icon(iconFor(url))}</a>`).join("")}
    </nav>
  </header>
  <div class="groups">${Object.entries(GROUPS).map(([group, heading]) => section(group, heading, links.filter((link) => link.group === group && !link.hidden))).join("")}
  </div>
</main>
<footer>
  <button type="button" id="share">Share</button>
  <span id="said" role="status"></span>
  <button type="button" id="night" aria-pressed="false">Night</button>
</footer>
</body>
</html>
`;
