import type { LimiterCallback } from "#cache";
import CacheRateLimiter from "#cache/CacheRateLimiter";
import { cacheApplication } from "#internal/cache";

// The RateLimiter facade (H18), as Laravel's: the CacheRateLimiter of the app that last registered
// CacheServiceProvider. `RateLimiter.for("login", (request) => Limit.perMinute(5).by(request.ip() ?? ""))` in a
// provider's boot(), for `throttle:login`; `RateLimiter.hit(key)` and the rest to count by hand.
export default class RateLimiter {
  static for(name: string, callback: LimiterCallback): void {
    limiter().for(name, callback);
  }

  static limiter(name: string): LimiterCallback | null {
    return limiter().limiter(name);
  }

  static attempt<TResult>(key: string, maxAttempts: number, callback: () => TResult | Promise<TResult>, decaySeconds?: number): Promise<TResult | false> {
    return limiter().attempt(key, maxAttempts, callback, decaySeconds);
  }

  static tooManyAttempts(key: string, maxAttempts: number): Promise<boolean> {
    return limiter().tooManyAttempts(key, maxAttempts);
  }

  static hit(key: string, decaySeconds?: number): Promise<number> {
    return limiter().hit(key, decaySeconds);
  }

  static attempts(key: string): Promise<number> {
    return limiter().attempts(key);
  }

  static resetAttempts(key: string): Promise<boolean> {
    return limiter().resetAttempts(key);
  }

  static remaining(key: string, maxAttempts: number): Promise<number> {
    return limiter().remaining(key, maxAttempts);
  }

  static clear(key: string): Promise<void> {
    return limiter().clear(key);
  }

  static availableIn(key: string): Promise<number> {
    return limiter().availableIn(key);
  }
}

function limiter() {
  return cacheApplication().make(CacheRateLimiter);
}
