import { createHash } from "node:crypto";
import type { Application } from "@coven-js/foundation";
import type { CacheConfig, StoreConfig, Ttl } from "#cache";
import CacheRateLimiter from "#cache/CacheRateLimiter";

let facadeApp: Application | null = null;

// The app the Cache and RateLimiter facades use: the one that last registered CacheServiceProvider.
export function setCacheApplication(app: Application) {
  facadeApp = app;
}

export function cacheApplication() {
  if(!facadeApp)
    throw new Error("Cache has no app to cache through: register CacheServiceProvider with the app first.");

  return facadeApp;
}

// Seconds since 1970, as stores keep when values expire.
export function now() {
  return Math.floor(Date.now() / 1000);
}

// When a value given a TTL expires: null for good; a TTL of nothing, or less, is a time already gone.
export function expiresAt(ttl: Ttl): number | null {
  if(ttl === null)
    return null;

  const seconds = ttl instanceof Date ? Math.ceil((ttl.getTime() - Date.now()) / 1000) : Math.floor(ttl);

  return now() + seconds;
}

// A kept value as a number, for increment(): one that isn't is an error.
export function numberOf(key: string, value: string) {
  const number: unknown = JSON.parse(value);

  if(typeof number != "number")
    throw new TypeError(`The cache's ${key} isn't a number, so it can't be incremented.`);

  return number;
}

// What a cached value is read back as: remember() keeps what its callback gives under its key, and gives back
// what's kept there — so it's the callback's type, as far as JSON keeps it.
export function isCachedAs<TValue>(_value: unknown): _value is TValue {
  return true;
}

// The cache configuration, checked; with none, Laravel's: a "database" store on the `cache` table, the default,
// and an "array" one.
export function cacheConfigOf(value: unknown): CacheConfig {
  const config = value === undefined ? {} : value;

  if(!isRecord(config))
    throw new Error("The cache configuration must be an object: config/cache.ts's default export.");

  const {
    default: name = "database",
    stores = { database: { driver: "database" }, array: { driver: "array" } },
    prefix = "",
    limiter = null,
  } = config;

  if(!isRecord(stores))
    throw new Error("The cache configuration's stores must be an object of each store's settings.");

  const checked: Record<string, StoreConfig> = {};

  for(const [key, settings] of Object.entries(stores))
    checked[key] = storeConfigOf(key, settings);

  const names = Object.keys(checked).join(", ");

  if(typeof name != "string" || !(name in checked))
    throw new Error(`The cache configuration's default must name one of its stores (${names}).`);

  if(limiter !== null && (typeof limiter != "string" || !(limiter in checked)))
    throw new Error(`The cache configuration's limiter must name one of its stores (${names}), or be null.`);

  if(typeof prefix != "string")
    throw new Error("The cache configuration's prefix must be a string (an empty one for none).");

  return { default: name, stores: checked, prefix, limiter };
}

function storeConfigOf(key: string, value: unknown): StoreConfig {
  const at = `The cache configuration's stores.${key}`;

  if(!isRecord(value))
    throw new Error(`${at} must be an object of the store's settings.`);

  const { driver, table = "cache", connection = null } = value;

  if(driver === "array")
    return { driver };

  if(driver !== "database")
    throw new Error(`${at}.driver must be "database" or "array"; it's ${describe(driver)}.`);

  if(typeof table != "string" || !table)
    throw new Error(`${at}.table must name the cache's table; it's ${describe(table)}.`);

  if(connection !== null && (typeof connection != "string" || !connection))
    throw new Error(`${at}.connection must name a database connection, or be null; it's ${describe(connection)}.`);

  return { driver, table, connection };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value == "object" && value !== null && !Array.isArray(value);
}

function describe(value: unknown) {
  return typeof value == "string" ? JSON.stringify(value) : String(value);
}

// A value as the JSON a store keeps; one JSON can't write (undefined, a function) is a TypeError.
export function textOf(value: unknown) {
  const text = JSON.stringify(value);

  if(text === undefined)
    throw new TypeError("The value can't be cached: it can't be written as JSON.");

  return text;
}

// When a value kept for good expires, in the table's `expiration` column: the end of year 9999.
export const FOREVER = 253402300799;

export function limiter() {
  return cacheApplication().make(CacheRateLimiter);
}

export function sha1(text: string) {
  return createHash("sha1").update(text).digest("hex");
}

// What the migration makes: Laravel's cache table, its expiration a BIGINT so it lasts past 2038.
export const STUB = `import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("cache", (table) => {
      table.string("key").primary();
      table.mediumText("value");
      table.bigInteger("expiration").index();
    });
  }

  async down() {
    await Schema.dropIfExists("cache");
  }
}
`;

// When each process last beat (H42), so it's written no more than every 15 seconds.
export const BEATS = new Map<string, number>();
