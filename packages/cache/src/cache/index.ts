import type { Request } from "@coven-js/http";
import type Limit from "#cache/Limit";

export { default as ArrayStore } from "#cache/ArrayStore";
export { default as Cache } from "#cache/Cache";
export { default as CacheManager } from "#cache/CacheManager";
export { default as CacheRateLimiter } from "#cache/CacheRateLimiter";
export { default as CacheRepository } from "#cache/CacheRepository";
export { default as CacheServiceProvider } from "#cache/CacheServiceProvider";
export { default as DatabaseStore } from "#cache/DatabaseStore";
export { default as Heartbeat } from "#cache/Heartbeat";
export { default as Limit } from "#cache/Limit";
export { default as RateLimiter } from "#cache/RateLimiter";
export { default as ThrottleRequests } from "#cache/ThrottleRequests";

// How long a value is kept: seconds, until a time, or — null — for good. Nothing, or less, forgets it.
export type Ttl = number | Date | null;

// Where cached values are kept (a driver): each value as JSON text, by its key, until a time (seconds since
// 1970) or for good (null). A value kept until a time gone by reads as none.
export interface CacheStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, expiresAt: number | null): Promise<void>;
  // Keeps a value only if there's none under the key, as one step: whether it was kept.
  add(key: string, value: string, expiresAt: number | null): Promise<boolean>;
  // Adds to a number kept, as one step, keeping when it expires: the new number. A key with none is
  // kept for good, as `by`.
  increment(key: string, by: number): Promise<number>;
  // Whether there was a value to forget.
  forget(key: string): Promise<boolean>;
  flush(): Promise<void>;
}

// The cache, as `config/cache.ts` gives it, Laravel's config/cache.php's: the store used unless another is
// named, each store, a prefix for every key, and the store the rate limiter counts in (the default unless said).
export interface CacheConfig {
  default: string;
  stores: Readonly<Record<string, StoreConfig>>;
  prefix: string;
  limiter: string | null;
}

// A store: "database" (a table on a connection, the default one unless named) or "array" (in memory, for tests
// or one process).
export type StoreConfig =
  | { driver: "database"; table: string; connection: string | null }
  | { driver: "array" };

// A named rate limiter (`RateLimiter.for("login", …)`): the limits for a request, or none.
export type LimiterCallback = (request: Request) => Limit | readonly Limit[] | null | Promise<Limit | readonly Limit[] | null>;

// Answers a request over its limit in place of the 429: given the request and the headers the 429 would have.
export type LimitResponse = (request: Request, headers: Readonly<Record<string, string>>) => unknown;
