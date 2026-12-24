import { dangerouslyDeleteByTag } from "@vercel/functions";
import { allowed, hash, locked, pass, reply, same } from "./_key.js";
import { PORTRAITS, readPin, TAG, writePin } from "./_pin.js";

const HOUR = 3600e3;
const LENGTHS = { hour: HOUR, day: 24 * HOUR, week: 168 * HOUR, open: null };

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
