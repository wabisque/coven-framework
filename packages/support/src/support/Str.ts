import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { CROCKFORD, randomBits, state, ULID, UUID } from "#internal/str";

// Strings and ids (H37), as Laravel's Str: UUIDs and ULIDs, made and checked.
//
// A UUID is 128 bits as 36 characters, and `Str.uuid()` makes a random one (version 4). Random ones scatter through an index, which is
// slow for a table's key, so `Str.orderedUuid()` makes a version 7 (RFC 9562): the time first, then randomness, so they sort by when
// they were made — as Laravel's `HasUuids` now does. A ULID is the same idea in 26 characters (Crockford's base32): 48 bits of time,
// 80 of randomness, sorting as text by when it was made. Both keep their order within a millisecond, which a clock alone can't.
export default class Str {
  // A random UUID (version 4).
  static uuid(): string {
    return randomUUID();
  }

  // A UUID that sorts by when it was made (version 7): its first 48 bits are the time in milliseconds, then a counter that keeps the order within
  // one, then randomness. The key of a table that's inserted into all the time, where a random one would scatter.
  static orderedUuid(): string {
    let ms = Date.now();

    if(ms <= state.lastUuidMs) {
      ms = state.lastUuidMs;
      state.uuidCounter++;

      // More than 4,095 in one millisecond: the next one's time, borrowed.
      if(state.uuidCounter > 0xfff) {
        ms++;
        state.uuidCounter = randomInt(0x800);
      }
    } else
      state.uuidCounter = randomInt(0x800);

    state.lastUuidMs = ms;

    const bytes = randomBytes(16);

    bytes.writeUIntBE(ms, 0, 6);
    bytes[6] = 0x70 | (state.uuidCounter >> 8);
    bytes[7] = state.uuidCounter & 0xff;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

    const hex = bytes.toString("hex");

    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  // A ULID: 26 characters, the first 10 the time in milliseconds (now, or the `date` given), the rest random, so they sort by when they were
  // made. Of the same millisecond, each is the last's randomness plus one, so they still come out in order.
  static ulid(date: Date = new Date()): string {
    let ms = date.getTime();
    let random: bigint;

    if(ms === state.lastUlidMs) {
      random = state.lastUlidRandom + 1n;

      // 80 bits spent in one millisecond: the next one's time, borrowed.
      if(random >= 1n << 80n) {
        ms++;
        random = randomBits();
      }
    } else
      random = randomBits();

    state.lastUlidMs = ms;
    state.lastUlidRandom = random;

    let time = "";
    let rest = "";

    for(let remaining = ms, index = 0; index < 10; index++, remaining = Math.floor(remaining / 32))
      time = CROCKFORD[remaining % 32] + time;

    for(let remaining = random, index = 0; index < 16; index++, remaining >>= 5n)
      rest = CROCKFORD[Number(remaining & 31n)] + rest;

    return time + rest;
  }

  static isUuid(value: unknown): value is string {
    return typeof value == "string" && UUID.test(value);
  }

  static isUlid(value: unknown): value is string {
    return typeof value == "string" && ULID.test(value);
  }
}
