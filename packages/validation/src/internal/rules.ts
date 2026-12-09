import { isIP } from "node:net";
import { isEmpty } from "#internal/data";
import { dimensionsHold, isImage, isUploadedFile, matchesType, normalExtension } from "#internal/files";

// What a rule sees of the field it's checking (H7).
export interface RuleContext {
  // The field's path in the data (`lines.0.amount`), and the rule's key it came from (`lines.*.amount`).
  readonly attribute: string;
  readonly pattern: string;
  readonly value: unknown;
  readonly present: boolean;
  readonly params: readonly string[];
  // The names of every rule the field has, which say what kind of value it is (a number, for `min`).
  readonly names: ReadonlySet<string>;
  // Another field, by its dot path; a `*` in it is this field's own index there (`lines.*.start`).
  other(path: string): { present: boolean; value: unknown };
  // Every value the rule's key stands for (for `distinct`).
  siblings(): unknown[];
}

// A built-in rule: whether a value passes, whether it runs on a missing or empty field (`implicit`), and what
// its message's placeholders are.
export interface RuleDefinition {
  readonly implicit?: boolean;
  passes(context: RuleContext): boolean;
  replacements?(context: RuleContext): Readonly<Record<string, string>>;
}

// The rules that only shape validation, checking nothing themselves.
export const MARKERS = new Set(["bail", "nullable", "sometimes"]);

// The rules that make a field a number, for the size rules and for what validated() gives back.
export const NUMERIC = new Set(["integer", "numeric", "decimal"]);

const NUMBER_TEXT = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const INTEGER_TEXT = /^[+-]?\d+$/;
const EMAIL = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const ULID = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
const ACCEPTED = [true, 1, "1", "yes", "on", "true"];
const DECLINED = [false, 0, "0", "no", "off", "false"];

export function isNumeric(value: unknown) {
  return typeof value == "number" ? Number.isFinite(value) : typeof value == "string" && NUMBER_TEXT.test(value.trim());
}

export function toNumber(value: unknown) {
  return typeof value == "number" ? value : Number(String(value).trim());
}

function isInteger(value: unknown) {
  return typeof value == "number" ? Number.isInteger(value) : typeof value == "string" && INTEGER_TEXT.test(value.trim());
}

// A value's size, as the size rules measure it: a file's kilobytes, a number's own value for a field with a numeric rule, an
// array's items, text's characters.
function sizeOf(context: RuleContext, value: unknown): number | null {
  if(isUploadedFile(value))
    return value.size / 1024;

  if([...context.names].some(name => NUMERIC.has(name)) && isNumeric(value))
    return toNumber(value);

  if(Array.isArray(value))
    return value.length;

  if(typeof value == "string")
    return [...value].length;

  return typeof value == "number" ? value : null;
}

// What kind of size the size rules' messages speak of.
export function sizeKind(context: RuleContext): "numeric" | "array" | "string" | "file" {
  if(isUploadedFile(context.value))
    return "file";

  if([...context.names].some(name => NUMERIC.has(name)))
    return "numeric";

  return Array.isArray(context.value) ? "array" : "string";
}

// A date as a time: an ISO 8601 date or date and time that's a real one (not February 30th).
export function parseDate(value: unknown): number | null {
  if(typeof value != "string")
    return null;

  const match = ISO_DATE.exec(value.trim());

  if(!match)
    return null;

  const [, year, month, day] = match.map(Number);
  const real = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));

  if(real.getUTCFullYear() != year || real.getUTCMonth() + 1 != month || real.getUTCDate() != day)
    return null;

  const time = Date.parse(value.trim().replace(" ", "T"));

  return Number.isNaN(time) ? null : time;
}

// What a date rule's parameter stands for: another field's date, today, tomorrow, yesterday, now, or a date.
function dateParam(context: RuleContext, param: string): number | null {
  const other = context.other(param);

  if(other.present)
    return parseDate(other.value);

  const today = new Date();
  const midnight = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const day = 86_400_000;

  switch(param) {
    case "now":
      return Date.now();
    case "today":
      return midnight;
    case "tomorrow":
      return midnight + day;
    case "yesterday":
      return midnight - day;
    default:
      return parseDate(param);
  }
}

function compareDates(context: RuleContext, test: (value: number, param: number) => boolean) {
  const value = parseDate(context.value);
  const param = dateParam(context, context.params[0] ?? "");

  return value !== null && param !== null && test(value, param);
}

// A size rule's comparison against a number, or against another field's size.
function compareSizes(context: RuleContext, test: (value: number, param: number) => boolean) {
  const value = sizeOf(context, context.value);
  const param = context.params[0] ?? "";
  const other = context.other(param);
  const against = other.present ? sizeOf(context, other.value) : isNumeric(param) ? toNumber(param) : null;

  return value !== null && against !== null && test(value, against);
}

// What a size comparison's message says it was compared with.
function comparedWith(context: RuleContext) {
  const param = context.params[0] ?? "";
  const other = context.other(param);
  const size = other.present ? sizeOf(context, other.value) : null;

  return { value: size === null ? param : String(size) };
}

// A date format, PHP's way (`Y-m-d H:i`), as a pattern: Y, m, d, H, i, s; anything else as itself.
function formatPattern(format: string) {
  const tokens: Readonly<Record<string, string>> = { Y: "(\\d{4})", m: "(\\d{2})", d: "(\\d{2})", H: "(\\d{2})", i: "(\\d{2})", s: "(\\d{2})" };

  return new RegExp(`^${[...format].map(char => tokens[char] ?? char.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("")}$`);
}

function matchesFormat(value: unknown, format: string) {
  if(typeof value != "string")
    return false;

  const match = formatPattern(format).exec(value);

  if(!match)
    return false;

  const parts: Record<string, number> = { Y: 2000, m: 1, d: 1, H: 0, i: 0, s: 0 };

  [...format].filter(char => char in parts).forEach((char, index) => parts[char] = Number(match[index + 1]));

  const date = new Date(Date.UTC(parts["Y"] ?? 0, (parts["m"] ?? 1) - 1, parts["d"] ?? 1, parts["H"] ?? 0, parts["i"] ?? 0, parts["s"] ?? 0));

  return date.getUTCMonth() + 1 == parts["m"] && date.getUTCDate() == parts["d"] && date.getUTCHours() == parts["H"]
    && date.getUTCMinutes() == parts["i"] && date.getUTCSeconds() == parts["s"];
}

// A regular expression written as Laravel writes them, `/^[A-Z]+$/i`.
function regexOf(param: string) {
  const match = /^\/(.*)\/([a-z]*)$/s.exec(param);

  return match ? new RegExp(match[1] ?? "", match[2]) : new RegExp(param);
}

// Whether another field has a value, as `required_with` and the rest see it.
function filledAt(context: RuleContext, path: string) {
  const other = context.other(path);

  return other.present && !isEmpty(other.value);
}

// What a field's value reads as, compared with a rule's text parameter: booleans as "true" and "false".
function asText(value: unknown) {
  return typeof value == "boolean" ? String(value) : value === null ? "null" : String(value);
}

// Whether a value is one of those listed, text in any case (`"Yes"` is `"yes"`).
function oneOf(values: readonly unknown[], value: unknown) {
  const normal = typeof value == "string" ? value.toLowerCase() : value;

  return values.some(each => each === normal);
}

const text = (test: (value: string) => boolean) => (context: RuleContext) => typeof context.value == "string" && test(context.value);

export const RULES: Readonly<Record<string, RuleDefinition>> = {
  accepted: { implicit: true, passes: context => oneOf(ACCEPTED, context.value) },
  after: { passes: context => compareDates(context, (value, param) => value > param), replacements: context => ({ date: context.params[0] ?? "" }) },
  after_or_equal: { passes: context => compareDates(context, (value, param) => value >= param), replacements: context => ({ date: context.params[0] ?? "" }) },
  alpha: { passes: text(value => /^[\p{L}\p{M}]+$/u.test(value)) },
  alpha_dash: { passes: text(value => /^[\p{L}\p{M}\p{N}_-]+$/u.test(value)) },
  alpha_num: { passes: text(value => /^[\p{L}\p{M}\p{N}]+$/u.test(value)) },
  array: {
    passes: context => Array.isArray(context.value) || (context.params.length > 0 && typeof context.value == "object" && context.value !== null
      ? Object.keys(context.value).every(key => context.params.includes(key))
      : false),
  },
  before: { passes: context => compareDates(context, (value, param) => value < param), replacements: context => ({ date: context.params[0] ?? "" }) },
  before_or_equal: { passes: context => compareDates(context, (value, param) => value <= param), replacements: context => ({ date: context.params[0] ?? "" }) },
  between: {
    passes: context => {
      const size = sizeOf(context, context.value);

      return size !== null && size >= Number(context.params[0]) && size <= Number(context.params[1]);
    },
    replacements: context => ({ min: context.params[0] ?? "", max: context.params[1] ?? "" }),
  },
  boolean: { passes: context => [true, false, 0, 1, "0", "1"].some(each => each === context.value) },
  confirmed: { passes: context => context.other(`${context.attribute}_confirmation`).value === context.value },
  date: { passes: context => parseDate(context.value) !== null },
  date_format: { passes: context => matchesFormat(context.value, context.params[0] ?? ""), replacements: context => ({ format: context.params[0] ?? "" }) },
  decimal: {
    passes: context => {
      if(!isNumeric(context.value))
        return false;

      const places = (String(context.value).trim().split(/[eE]/)[0]?.split(".")[1] ?? "").length;
      const min = Number(context.params[0] ?? 0);
      const max = context.params[1] === undefined ? min : Number(context.params[1]);

      return places >= min && places <= max;
    },
    replacements: context => ({ decimal: context.params.join("-") }),
  },
  declined: { implicit: true, passes: context => oneOf(DECLINED, context.value) },
  different: { passes: context => context.other(context.params[0] ?? "").value !== context.value },
  digits: { passes: context => /^\d+$/.test(asText(context.value)) && asText(context.value).length == Number(context.params[0]), replacements: context => ({ digits: context.params[0] ?? "" }) },
  digits_between: {
    passes: context => /^\d+$/.test(asText(context.value)) && asText(context.value).length >= Number(context.params[0]) && asText(context.value).length <= Number(context.params[1]),
    replacements: context => ({ min: context.params[0] ?? "", max: context.params[1] ?? "" }),
  },
  dimensions: { passes: context => isUploadedFile(context.value) && dimensionsHold(context.value, context.params) },
  distinct: { passes: context => context.siblings().filter(value => asText(value) === asText(context.value)).length <= 1 },
  email: { passes: text(value => EMAIL.test(value)) },
  extensions: {
    passes: context => isUploadedFile(context.value) && context.params.map(normalExtension).includes(normalExtension(context.value.clientExtension())),
    replacements: context => ({ values: context.params.join(", ") }),
  },
  file: { passes: context => isUploadedFile(context.value) && context.value.isValid() },
  ends_with: { passes: context => typeof context.value == "string" && context.params.some(param => typeof context.value == "string" && context.value.endsWith(param)), replacements: context => ({ values: context.params.join(", ") }) },
  filled: { implicit: true, passes: context => !context.present || !isEmpty(context.value) },
  gt: { passes: context => compareSizes(context, (value, param) => value > param), replacements: comparedWith },
  gte: { passes: context => compareSizes(context, (value, param) => value >= param), replacements: comparedWith },
  image: { passes: context => isUploadedFile(context.value) && context.value.isValid() && isImage(context.value, context.params.includes("allow_svg")) },
  in: { passes: context => context.params.includes(asText(context.value)) && (typeof context.value == "string" || typeof context.value == "number") },
  integer: { passes: context => isInteger(context.value) },
  ip: { passes: text(value => isIP(value) != 0) },
  json: {
    passes: text(value => {
      try {
        JSON.parse(value);
        return true;
      } catch {
        return false;
      }
    }),
  },
  lowercase: { passes: text(value => value === value.toLowerCase()) },
  lt: { passes: context => compareSizes(context, (value, param) => value < param), replacements: comparedWith },
  lte: { passes: context => compareSizes(context, (value, param) => value <= param), replacements: comparedWith },
  max: { passes: context => compareSizes(context, (value, param) => value <= param), replacements: context => ({ max: context.params[0] ?? "" }) },
  mimes: {
    passes: context => isUploadedFile(context.value) && context.value.isValid() && context.value.extension() != "" && context.params.map(normalExtension).includes(normalExtension(context.value.extension())),
    replacements: context => ({ values: context.params.join(", ") }),
  },
  mimetypes: {
    passes: context => isUploadedFile(context.value) && context.value.isValid() && matchesType(context.value.type, context.params),
    replacements: context => ({ values: context.params.join(", ") }),
  },
  min: { passes: context => compareSizes(context, (value, param) => value >= param), replacements: context => ({ min: context.params[0] ?? "" }) },
  not_in: { passes: context => !context.params.includes(asText(context.value)) },
  not_regex: { passes: context => typeof context.value == "string" && !regexOf(context.params[0] ?? "").test(context.value) },
  numeric: { passes: context => isNumeric(context.value) },
  present: { implicit: true, passes: context => context.present },
  prohibited: { implicit: true, passes: context => !context.present || isEmpty(context.value) },
  regex: { passes: context => typeof context.value == "string" && regexOf(context.params[0] ?? "").test(context.value) },
  required: { implicit: true, passes: context => !isEmpty(context.value) },
  required_if: {
    implicit: true,
    passes: context => !context.params.slice(1).includes(asText(context.other(context.params[0] ?? "").value)) || !isEmpty(context.value),
    replacements: context => ({ value: context.params.slice(1).join(", ") }),
  },
  required_unless: {
    implicit: true,
    passes: context => context.params.slice(1).includes(asText(context.other(context.params[0] ?? "").value)) || !isEmpty(context.value),
    replacements: context => ({ values: context.params.slice(1).join(", ") }),
  },
  required_with: { implicit: true, passes: context => !context.params.some(path => filledAt(context, path)) || !isEmpty(context.value) },
  required_with_all: { implicit: true, passes: context => !context.params.every(path => filledAt(context, path)) || !isEmpty(context.value) },
  required_without: { implicit: true, passes: context => context.params.every(path => filledAt(context, path)) || !isEmpty(context.value) },
  required_without_all: { implicit: true, passes: context => context.params.some(path => filledAt(context, path)) || !isEmpty(context.value) },
  same: { passes: context => context.other(context.params[0] ?? "").value === context.value },
  size: { passes: context => compareSizes(context, (value, param) => value == param), replacements: context => ({ size: context.params[0] ?? "" }) },
  starts_with: { passes: context => typeof context.value == "string" && context.params.some(param => typeof context.value == "string" && context.value.startsWith(param)), replacements: context => ({ values: context.params.join(", ") }) },
  string: { passes: context => typeof context.value == "string" },
  uppercase: { passes: text(value => value === value.toUpperCase()) },
  url: {
    passes: text(value => {
      try {
        const url = new URL(value);

        return /^[a-z][a-z\d+.-]*:$/i.test(url.protocol) && (!["http:", "https:"].includes(url.protocol) || url.hostname != "");
      } catch {
        return false;
      }
    }),
  },
  uuid: { passes: text(value => UUID.test(value)) },
  ulid: { passes: text(value => ULID.test(value)) },
};
