import { randomBytes } from "node:crypto";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i;
export const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

// What was last given out, so ids made in one millisecond still come out in the order they were made.
export const state = { lastUuidMs: 0, uuidCounter: 0, lastUlidMs: 0, lastUlidRandom: 0n };

// 80 random bits, whole but for the last: the room an id of the same millisecond has to count up in.
export function randomBits(): bigint {
  const bytes = randomBytes(10);
  let value = 0n;

  for(const byte of bytes)
    value = (value << 8n) | BigInt(byte);

  // Left a bit short of the top, so counting up from it can go on for a good while.
  return value & ((1n << 79n) - 1n);
}
