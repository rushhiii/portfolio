import { readPin, TAG } from "./_pin.js";

/* A one-line script the page loads before night.js. The CDN keeps it until the pin
   changes, and the end time travels inside it, so a pin runs out without any job. */
export async function GET() {
  const pin = await readPin();
  const set = `document.documentElement.dataset.pin = ${JSON.stringify(pin?.who)};`;
  const body = !pin ? "" : pin.until === null ? set : `if (Date.now() < ${pin.until}) ${set}`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control": "public, max-age=3600, stale-while-revalidate=2592000",
      "Vercel-Cache-Tag": TAG,
    },
  });
}
