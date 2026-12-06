// Ids and strings (H37): a UUID random or ordered, a ULID, each checked — their shape, their version and variant bits, their
// time, their order within a millisecond and across them, and that none repeats.
import { check } from "@coven-js/suite/check";

const { Num, Phone, Sms, Str } = await import("@coven-js/support");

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

// Ordinals, money, phone numbers and SMS (H54).
check("Num.ordinal(): st, nd, rd, th — and th for 11 to 13, in every hundred", [1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 23, 101, 111, 112, 113, 121, 1000, 0, -1].map(Num.ordinal).join() == "1st,2nd,3rd,4th,10th,11th,12th,13th,21st,22nd,23rd,101st,111th,112th,113th,121st,1000th,0th,-1st");
check("…a number that isn't whole: refused", (() => { try { Num.ordinal(1.5); } catch(error) { return error.message.includes("whole number"); } })());
check("Num.currency(): GH₵ with thousands, a DECIMAL's text exactly as written", Num.currency("1234.50") == "GH₵1,234.50" && Num.currency(41.5) == "GH₵41.50" && Num.currency("0.1") == "GH₵0.10" && Num.currency("-0.05") == "-GH₵0.05" && Num.currency("12345678901234567.89") == "GH₵12,345,678,901,234,567.89", Num.currency("12345678901234567.89"));
check("…another currency or locale; text that isn't an amount refused", Num.currency("10", { currency: "USD", locale: "en-US" }) == "$10.00" && (() => { try { Num.currency("1,234.50"); } catch(error) { return error.message.includes("isn't an amount"); } })() && (() => { try { Num.currency(Number.NaN); } catch(error) { return error instanceof RangeError; } })());
check("Num.currencyFromMinor(): pesewas as cedis, made from digits not a division", Num.currencyFromMinor(123450) == "GH₵1,234.50" && Num.currencyFromMinor(5) == "GH₵0.05" && Num.currencyFromMinor(-5) == "-GH₵0.05" && Num.currencyFromMinor(0) == "GH₵0.00" && Num.currencyFromMinor(9007199254740993n) == "GH₵90,071,992,547,409.93" && Num.currencyFromMinor(1000, { places: 3, currency: "KWD", locale: "en-KW" }).includes("1.000"));
check("Num.decimalOf(): minor units as text, any digits", Num.decimalOf(4150) == "41.50" && Num.decimalOf(-5) == "-0.05" && Num.decimalOf(7, 0) == "7" && Num.decimalOf(123456789012345678901234567890n, 2) == "1234567890123456789012345678.90");

const gh = { countryCode: "233", nationalLength: 9 };
const numbers = ["024 123 4567", "0241234567", "+233 24 123 4567", "233241234567", "00233241234567", "(024) 123-4567", "24.123.4567", "241234567"].map(each => Phone.e164(each, gh));
check("Phone.e164(): a Ghana number every way it's written, as +233…", numbers.every(each => each == "+233241234567"), numbers.join());
check("…what isn't one: too short or long, letters, an empty string", ["024 123 456", "024 123 45678", "call me", "", "00"].every(each => Phone.e164(each, gh) === null) && Phone.e164("+233 024 123 4567", gh) == "+233241234567");
check("…a number of another country, with its +, kept; its digits checked; without a nationalLength any length of 4 to 14 digits", Phone.e164("+44 7911 123456", gh) == "+447911123456" && Phone.e164("+1 12", gh) === null && Phone.e164("0123 4567", { countryCode: "44" }) == "+441234567" && Phone.e164("012", { countryCode: "44" }) === null && Phone.e164("07911 123456", { countryCode: "44", trunkPrefix: "0" }) == "+447911123456");
check("…the country code asked for, as digits", (() => { try { Phone.e164("0241234567", { countryCode: "+233" }); } catch(error) { return error instanceof TypeError; } })());

const gsm160 = "a".repeat(160);
check("Sms.segments(): GSM text — 160 in one message, then 153 to each", Sms.segments(gsm160).segments == 1 && Sms.segments(gsm160).encoding == "gsm7" && Sms.segments(gsm160 + "a").segments == 2 && Sms.segments(gsm160 + "a").perSegment == 153 && Sms.segments("a".repeat(306)).segments == 2 && Sms.segments("a".repeat(307)).segments == 3 && Sms.segments("").segments == 0 && Sms.segments("hello").remaining == 155);
check("…an extended character (€ ^ { } [ ~ ] |) takes two septets, and isn't split between messages", Sms.segments("€".repeat(80)).units == 160 && Sms.segments("€".repeat(80)).segments == 1 && Sms.segments("€".repeat(81)).segments == 2 && Sms.segments("a".repeat(152) + "€".repeat(5)).segments == 2 && Sms.segments("a".repeat(152) + "€".repeat(5)).remaining == 143 && Sms.segments("a".repeat(151) + "€".repeat(5)).segments == 2 && Sms.segments("a".repeat(151) + "€".repeat(5)).remaining == 145);
const fee = "Dear parent, Kofi Mensah's term fees of GHS 450.00 are due on 12/01/2027. Please pay at the school office or by MoMo.";
check("…text with one ɛ or ɔ is UCS-2, 70 and then 67 to a message: the same message costs 2 instead of 1", Sms.segments(fee).segments == 1 && Sms.segments(fee).encoding == "gsm7" && Sms.segments(fee.replace("Kofi", "Kofi Ɛ")).encoding == "ucs2" && Sms.segments(fee.replace("Kofi", "Kofi Ɛ")).segments == 2 && Sms.segments("a".repeat(69) + "ɛ").segments == 1 && Sms.segments("a".repeat(70) + "ɛ").segments == 2 && Sms.segments("a".repeat(134) + "ɛ").segments == 3 && Sms.segments("a".repeat(133) + "ɛ").segments == 2 && Sms.segments("a".repeat(133) + "ɛ").perSegment == 67);
check("…an emoji is two UTF-16 units and isn't split between messages", Sms.segments("😀").units == 2 && Sms.segments("a".repeat(69) + "😀").segments == 2 && Sms.segments("a".repeat(66) + "😀" + "b".repeat(3)).remaining == 62 && Sms.segments("a".repeat(66) + "😀".repeat(34)).segments == 3 && Sms.segments("ɛ".repeat(70)).segments == 1 && Sms.segments("ɛ".repeat(71)).segments == 2 && Sms.isGsm("Ama") && !Sms.isGsm("Ɛsi") && !Sms.isGsm("it’s"));
