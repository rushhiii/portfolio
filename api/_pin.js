import { get, put } from "@vercel/blob";

export const PORTRAITS = ["mirror", "film-bold", "profile"];
export const TAG = "portrait-pin";
// Previews keep their own pin, so testing one never changes the live site.
const FILE = `pin-${process.env.VERCEL_ENV}.json`;

/* { who, until }: until is a time in ms, or null for no end. Null when nothing is pinned. */
export async function readPin() {
  const file = await get(FILE, { access: "private", useCache: false, abortSignal: AbortSignal.timeout(3000) });
  if (!file) return null;
  const pin = await new Response(file.stream).json();
  return pin && (pin.until === null || pin.until > Date.now()) ? pin : null;
}
export const writePin = (pin) =>
  put(FILE, JSON.stringify(pin), { access: "private", allowOverwrite: true, contentType: "application/json" });
