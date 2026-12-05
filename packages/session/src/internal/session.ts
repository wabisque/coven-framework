import { randomInt, timingSafeEqual } from "node:crypto";
import type { CookieOptions, Request } from "@coven-js/http";
import type { SessionColumns, SessionConfig, SessionValue } from "#session";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

// A session's id: 40 letters and digits, as Laravel's are.
export const SESSION_ID = /^[A-Za-z0-9]{40}$/;

// What a session's values are read back as: put() keeps only a key's declared type, and what's read is the
// JSON a session of this app wrote — so a value read for a key is the key's type, as far as JSON keeps it.
export function isSessionValue<TKey extends string>(_key: TKey, _value: unknown): _value is SessionValue<TKey> {
  return true;
}

// Random letters and digits, from Node's cryptographic random numbers: a session's id, a CSRF token.
export function randomString(length: number) {
  let text = "";

  for(let index = 0; index < length; index++)
    text += LETTERS[randomInt(LETTERS.length)];

  return text;
}

// A session's data, as a handler kept it: an object of values, or nothing when it isn't one.
export function attributesOf(payload: string | null): Record<string, unknown> {
  if(payload === null)
    return {};

  try {
    const data: unknown = JSON.parse(payload);

    return isRecord(data) ? data : {};
  } catch {
    return {};
  }
}

// The session cookie's options, from the configuration: kept for the session's lifetime, or until the
// browser closes.
export function cookieOptionsOf(config: SessionConfig): CookieOptions {
  return {
    minutes: config.expireOnClose ? undefined : config.lifetime,
    path: config.path,
    domain: config.domain,
    secure: config.secure,
    httpOnly: config.httpOnly,
    sameSite: config.sameSite,
  };
}

// The CSRF token a request sends (H17): Laravel's `_token` input, or its X-CSRF-TOKEN header, or the
// X-XSRF-TOKEN header an SPA's client copies from the XSRF-TOKEN cookie.
export function requestToken(request: Request): string | null {
  for(const value of [request.header("x-csrf-token"), request.header("x-xsrf-token"), request.input("_token")])
    if(typeof value == "string" && value)
      return value;

  return null;
}

// Whether two tokens are the same, compared in constant time, so how long it takes says nothing of either.
export function sameToken(given: string, expected: string) {
  const first = Buffer.from(given);
  const second = Buffer.from(expected);

  return first.length == second.length && timingSafeEqual(first, second);
}

// Whether a path is one of `except`'s: the whole path, or one starting with what's before a trailing `*`.
export function excepted(path: string, except: readonly string[]) {
  const normalised = trimSlashes(path);

  return except.some((pattern) => pattern.endsWith("*")
    ? normalised.startsWith(trimSlashes(pattern.slice(0, -1)))
    : normalised == trimSlashes(pattern));
}

function trimSlashes(path: string) {
  return path.replace(/^\/+|\/+$/g, "");
}

// The session configuration, checked, Laravel's defaults where it says nothing: a database session lasting
// 120 minutes, its cookie `coven_session`, HttpOnly and SameSite=Lax.
export function sessionConfigOf(value: unknown): SessionConfig {
  const config = value === undefined ? {} : value;

  if(!isRecord(config))
    throw new Error("The session configuration must be an object: config/session.ts's default export.");

  const at = (key: string) => `The session configuration's ${key}`;
  const {
    driver = "database",
    lifetime = 120,
    expireOnClose = false,
    connection = null,
    table = "sessions",
    lottery = [2, 100],
    cookie = "coven_session",
    path = "/",
    domain = null,
    secure = false,
    httpOnly = true,
    sameSite = "lax",
  } = config;
  const lifetimeMinutes = typeof lifetime == "string" && /^\d+$/.test(lifetime) ? Number(lifetime) : lifetime;

  if(driver !== "database" && driver !== "array")
    throw new Error(`${at("driver")} must be "database" or "array"; it's ${describe(driver)}.`);

  if(typeof lifetimeMinutes != "number" || !Number.isInteger(lifetimeMinutes) || lifetimeMinutes < 1)
    throw new Error(`${at("lifetime")} must be a whole number of minutes; it's ${describe(lifetime)}.`);

  if(typeof expireOnClose != "boolean")
    throw new Error(`${at("expireOnClose")} must be true or false; it's ${describe(expireOnClose)}.`);

  if(connection !== null && (typeof connection != "string" || !connection))
    throw new Error(`${at("connection")} must name a database connection, or be null; it's ${describe(connection)}.`);

  if(typeof table != "string" || !table)
    throw new Error(`${at("table")} must name the sessions' table; it's ${describe(table)}.`);

  const [wins, out] = Array.isArray(lottery) ? lottery : [];

  if(!Array.isArray(lottery) || lottery.length != 2 || !isCount(wins) || !isCount(out) || out < 1)
    throw new Error(`${at("lottery")} must be the chances of clearing out expired sessions, as [2, 100].`);

  if(typeof cookie != "string" || !/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(cookie))
    throw new Error(`${at("cookie")} must be a cookie's name; it's ${describe(cookie)}.`);

  if(typeof path != "string" || !path.startsWith("/"))
    throw new Error(`${at("path")} must be a path, as "/"; it's ${describe(path)}.`);

  if(domain !== null && (typeof domain != "string" || !domain))
    throw new Error(`${at("domain")} must be a domain, or null for this host only; it's ${describe(domain)}.`);

  if(typeof secure != "boolean" || typeof httpOnly != "boolean")
    throw new Error(`${at("secure")} and httpOnly must be true or false.`);

  if(sameSite !== "lax" && sameSite !== "strict" && sameSite !== "none")
    throw new Error(`${at("sameSite")} must be "lax", "strict" or "none"; it's ${describe(sameSite)}.`);

  if(sameSite == "none" && !secure)
    throw new Error(`${at("sameSite")} is "none", which browsers only keep with secure: true.`);

  return {
    driver,
    lifetime: lifetimeMinutes,
    expireOnClose,
    connection,
    table,
    lottery: [wins, out],
    cookie,
    path,
    domain,
    secure,
    httpOnly,
    sameSite,
  };
}

// The columns the driver writes itself, which `columns` can't name.
const OWN_COLUMNS = ["id", "user_id", "ip_address", "user_agent", "payload", "last_activity"];

// What a columns resolver gave, checked: only values a column holds, and none of the driver's own.
export function columnsOf(value: unknown): SessionColumns {
  if(!isRecord(value))
    throw new TypeError("A session columns resolver's result must give an object of columns by their values.");

  const columns: Record<string, string | number | null> = {};

  for(const [column, columnValue] of Object.entries(value)) {
    if(OWN_COLUMNS.includes(column))
      throw new Error(`A session columns resolver's result can't set ${column}: the sessions table's own.`);

    if(columnValue !== null && typeof columnValue != "string" && typeof columnValue != "number")
      throw new TypeError(`A session columns resolver's result.${column} must be a string, a number or null; it's ${describe(columnValue)}.`);

    columns[column] = columnValue;
  }

  return columns;
}

function isCount(value: unknown): value is number {
  return typeof value == "number" && Number.isInteger(value) && value >= 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value == "object" && value !== null && !Array.isArray(value);
}

function describe(value: unknown) {
  return typeof value == "string" ? JSON.stringify(value) : String(value);
}

export function now() {
  return Math.floor(Date.now() / 1000);
}

// A record without a prototype, so a key like `constructor` is only ever its own.
export function copyOf(values: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const copy: Record<string, unknown> = Object.create(null);

  for(const [key, value] of Object.entries(values))
    if(key != "__proto__")
      copy[key] = value;

  return copy;
}

// The methods that only read, which CSRF can't misuse.
export const READING = ["GET", "HEAD", "OPTIONS"];

// What the migration makes: Laravel's sessions table.
export const STUB = `import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("sessions", (table) => {
      table.string("id").primary();
      table.foreignId("user_id").nullable().index();
      table.string("ip_address", 45).nullable();
      table.text("user_agent").nullable();
      table.longText("payload");
      table.integer("last_activity").index();
    });
  }

  async down() {
    await Schema.dropIfExists("sessions");
  }
}
`;
