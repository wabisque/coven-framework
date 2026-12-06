import type { Ttl } from "#cache";
import CacheManager from "#cache/CacheManager";
import type CacheRepository from "#cache/CacheRepository";
import { cacheApplication } from "#internal/cache";

// The Cache facade (H18), as Laravel's: the default store of the app that last registered CacheServiceProvider —
// `await Cache.remember("dashboard:4", 600, () => totals())` — and `Cache.store("array")` for another.
export default class Cache {
  static store(name?: string): CacheRepository {
    return cacheApplication().make(CacheManager).store(name);
  }

  static get(key: string, fallback?: unknown): Promise<unknown> {
    return Cache.store().get(key, fallback);
  }

  static has(key: string): Promise<boolean> {
    return Cache.store().has(key);
  }

  static missing(key: string): Promise<boolean> {
    return Cache.store().missing(key);
  }

  static put(key: string, value: unknown, ttl?: Ttl): Promise<boolean> {
    return Cache.store().put(key, value, ttl);
  }

  static add(key: string, value: unknown, ttl?: Ttl): Promise<boolean> {
    return Cache.store().add(key, value, ttl);
  }

  static forever(key: string, value: unknown): Promise<boolean> {
    return Cache.store().forever(key, value);
  }

  static increment(key: string, by?: number): Promise<number> {
    return Cache.store().increment(key, by);
  }

  static decrement(key: string, by?: number): Promise<number> {
    return Cache.store().decrement(key, by);
  }

  static remember<TValue>(key: string, ttl: Ttl, callback: () => TValue | Promise<TValue>): Promise<TValue> {
    return Cache.store().remember(key, ttl, callback);
  }

  static rememberForever<TValue>(key: string, callback: () => TValue | Promise<TValue>): Promise<TValue> {
    return Cache.store().rememberForever(key, callback);
  }

  static pull(key: string, fallback?: unknown): Promise<unknown> {
    return Cache.store().pull(key, fallback);
  }

  static forget(key: string): Promise<boolean> {
    return Cache.store().forget(key);
  }

  static flush(): Promise<void> {
    return Cache.store().flush();
  }
}
