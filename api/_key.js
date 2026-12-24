import { createHash, timingSafeEqual } from "node:crypto";

export const hash = (text) => createHash("sha256").update(text).digest("hex");
export const same = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
export const reply = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

// The device keeps a hash of the key, in a cookie that scripts can't read.
export function pass() {
  if (!process.env.PORTRAIT_KEY) throw new Error("PORTRAIT_KEY is not set");
  return hash(`portrait:${process.env.PORTRAIT_KEY}`);
}
export const allowed = (request) => same(/(?:^|;\s*)__Host-key=(\w+)/.exec(request.headers.get("cookie"))?.[1] ?? "", pass());
export const locked = () => reply({ error: "locked" }, 401);
