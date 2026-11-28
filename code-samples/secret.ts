// Session signing key. No fallback: a missing or short secret would let anyone
// forge an owner session, so fail loudly instead. Edge-safe (used by middleware).
export function sessionSecret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error('SESSION_SECRET is missing or shorter than 32 characters');
  }
  return new TextEncoder().encode(s);
}
