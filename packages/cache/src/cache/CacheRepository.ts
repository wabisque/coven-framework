import type { CacheStore, Ttl } from "#cache";
import { expiresAt, isCachedAs } from "#internal/cache";

// A store, with Laravel's Cache methods (H18): what `Cache` and `Cache.store("array")` give. Values are kept as
// JSON, so they come back as JSON gives them — a Date as its text — and read as `unknown`, except through
// remember(), which gives its callback's type. A key is the configuration's prefix and the key given. A TTL is
// seconds, a time, or null for good.
export default class CacheRepository {
  readonly store: CacheStore;
  private readonly prefix: string;

  constructor(store: CacheStore, prefix = "") {
    this.store = store;
    this.prefix = prefix;
  }

  // A value, or the fallback when there's none.
  async get(key: string, fallback?: unknown): Promise<unknown> {
    const text = await this.store.get(this.prefix + key);

    if(text !== null)
      return JSON.parse(text);

    return fallback;
  }

  // Whether there's a value other than null.
  async has(key: string): Promise<boolean> {
    return await this.get(key) != null;
  }

  async missing(key: string): Promise<boolean> {
    return !await this.has(key);
  }

  // Keeps a value, for `ttl` (seconds or until a time; null, for good); a TTL of nothing, or less, forgets it.
  async put(key: string, value: unknown, ttl: Ttl = null): Promise<boolean> {
    const until = expiresAt(ttl);

    if(until !== null && until <= Math.floor(Date.now() / 1000))
      return this.forget(key);

    await this.store.put(this.prefix + key, textOf(value), until);

    return true;
  }

  // Keeps a value only if there's none: whether it was kept. As one step, so of two at once, one wins.
  async add(key: string, value: unknown, ttl: Ttl = null): Promise<boolean> {
    return this.store.add(this.prefix + key, textOf(value), expiresAt(ttl));
  }

  forever(key: string, value: unknown): Promise<boolean> {
    return this.put(key, value, null);
  }

  // Adds to a number kept (none counting as 0), as one step: the new number.
  increment(key: string, by = 1): Promise<number> {
    return this.store.increment(this.prefix + key, by);
  }

  decrement(key: string, by = 1): Promise<number> {
    return this.store.increment(this.prefix + key, -by);
  }

  // The value kept, or what the callback gives, kept for `ttl` — typed by the callback, cached or not.
  async remember<TValue>(key: string, ttl: Ttl, callback: () => TValue | Promise<TValue>): Promise<TValue> {
    const kept = await this.get(key);

    if(kept != null && isCachedAs<TValue>(kept))
      return kept;

    const value = await callback();

    await this.put(key, value, ttl);

    return value;
  }

  rememberForever<TValue>(key: string, callback: () => TValue | Promise<TValue>): Promise<TValue> {
    return this.remember(key, null, callback);
  }

  // A value, forgotten.
  async pull(key: string, fallback?: unknown): Promise<unknown> {
    const value = await this.get(key, fallback);

    await this.forget(key);

    return value;
  }

  // Whether there was a value to forget.
  forget(key: string): Promise<boolean> {
    return this.store.forget(this.prefix + key);
  }

  // Forgets everything in the store — every key, whatever its prefix.
  async flush(): Promise<void> {
    await this.store.flush();
  }
}

// A value as the JSON a store keeps; one JSON can't write (undefined, a function) is a TypeError.
function textOf(value: unknown) {
  const text = JSON.stringify(value);

  if(text === undefined)
    throw new TypeError("The value can't be cached: it can't be written as JSON.");

  return text;
}
