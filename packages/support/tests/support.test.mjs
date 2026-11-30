// Ids and strings (H37): a UUID random or ordered, a ULID, each checked — their shape, their version and variant bits, their
// time, their order within a millisecond and across them, and that none repeats.
import { check } from "@coven-js/suite/check";

const { Str } = await import("@coven-js/support");

const realNow = Date.now;
const at = ms => {
  Date.now = () => ms;
};

check("Str.uuid(): a random UUID, version 4", /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(Str.uuid()) && Str.uuid() !== Str.uuid());

const ordered = Str.orderedUuid();
check("Str.orderedUuid(): a UUID of version 7 and the RFC's variant, the time in its first 48 bits", /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(ordered) && Math.abs(parseInt(ordered.replace("-", "").slice(0, 12), 16) - realNow()) < 5000, ordered);

at(1_800_000_000_000);
const batch = Array.from({ length: 6000 }, () => Str.orderedUuid());
check("…6,000 made in one millisecond come out in the order they were made — and none repeats, though the counter overflowed into the next millisecond", [...batch].sort().join() == batch.join() && new Set(batch).size == 6000 && batch[0].replace("-", "").slice(0, 12) == (1_800_000_000_000).toString(16).padStart(12, "0"));
at(1_800_000_000_100);
const later = Str.orderedUuid();
check("…and one made a later millisecond sorts after them", later > batch.at(-1));
at(1_799_999_999_000);
const backwards = Str.orderedUuid();
check("…a clock that goes back doesn't make one sort before what's been made", backwards > later);
Date.now = realNow;

check("Str.ulid(): 26 characters of Crockford's base32 — no I, L, O or U — the time in the first 10", /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(Str.ulid()) && Str.ulid(new Date(0)).slice(0, 10) == "0000000000");
const stamp = Str.ulid(new Date("2026-11-29T08:00:00.000Z"));
const decoded = [...stamp.slice(0, 10)].reduce((total, character) => total * 32 + "0123456789ABCDEFGHJKMNPQRSTVWXYZ".indexOf(character), 0);
check("…its time decodes back to the moment it was made at", decoded == Date.parse("2026-11-29T08:00:00.000Z"), `${decoded}`);
const ulids = Array.from({ length: 5000 }, () => Str.ulid(new Date(1_800_000_000_000)));
check("…5,000 of one millisecond sort as text in the order made, and none repeats", [...ulids].sort().join() == ulids.join() && new Set(ulids).size == 5000);
check("…a later time sorts after, whatever the randomness", Str.ulid(new Date(1_800_000_000_001)) > ulids.at(-1) && Str.ulid(new Date(2_000_000_000_000)) > Str.ulid(new Date(1_900_000_000_000)));

check("Str.isUuid(): UUIDs of any version, in either case; nothing else", Str.isUuid(Str.uuid()) && Str.isUuid(ordered) && Str.isUuid(ordered.toUpperCase()) && !Str.isUuid("not-a-uuid") && !Str.isUuid(ordered.slice(1)) && !Str.isUuid(`${ordered}0`) && !Str.isUuid(12) && !Str.isUuid(null) && !Str.isUuid(Str.ulid()));
check("Str.isUlid(): ULIDs, in either case, not above the largest a ULID can be; nothing else", Str.isUlid(Str.ulid()) && Str.isUlid(Str.ulid().toLowerCase()) && !Str.isUlid("8ZZZZZZZZZZZZZZZZZZZZZZZZZ") && Str.isUlid("7ZZZZZZZZZZZZZZZZZZZZZZZZZ") && !Str.isUlid("01ARZ3NDEKTSV4RRFFQ69G5FAI") && !Str.isUlid(Str.uuid()) && !Str.isUlid(undefined));
