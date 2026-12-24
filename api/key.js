import { createHash, timingSafeEqual } from "node:crypto";
import { dangerouslyDeleteByTag } from "@vercel/functions";
import { PORTRAITS, readPin, TAG, writePin } from "./_pin.js";

const HOUR = 3600e3;
const LENGTHS = { hour: HOUR, day: 24 * HOUR, week: 168 * HOUR, open: null };

const hash = (text) => createHash("sha256").update(text).digest("hex");
const same = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
const reply = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });

// The device keeps a hash of the key, in a cookie that scripts can't read.
function pass() {
  if (!process.env.PORTRAIT_KEY) throw new Error("PORTRAIT_KEY is not set");
  return hash(`portrait:${process.env.PORTRAIT_KEY}`);
}
const allowed = (request) => same(/(?:^|;\s*)__Host-key=(\w+)/.exec(request.headers.get("cookie"))?.[1] ?? "", pass());
const locked = () => reply({ error: "locked" }, 401);

export async function GET(request) {
  return allowed(request) ? reply({ pin: await readPin() }) : locked();
}

export async function POST(request) {
  const { key } = await request.json().catch(() => ({}));
  const cookie = pass();
  if (typeof key !== "string" || !same(hash(`portrait:${key.trim()}`), cookie)) return locked();
  return reply({ pin: await readPin() }, 200, {
    "Set-Cookie": `__Host-key=${cookie}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict`,
  });
}

export async function PUT(request) {
  if (!allowed(request)) return locked();
  const { who, length } = await request.json().catch(() => ({}));
  if (!PORTRAITS.includes(who) || !Object.hasOwn(LENGTHS, length)) return reply({ error: "bad request" }, 400);
  return change({ who, until: LENGTHS[length] && Date.now() + LENGTHS[length] });
}

export async function DELETE(request) {
  return allowed(request) ? change(null) : locked();
}

async function change(pin) {
  await writePin(pin);
  await dangerouslyDeleteByTag(TAG);
  return reply({ pin });
}
