import type { LimiterCallback } from "#cache";
import type CacheRepository from "#cache/CacheRepository";
import { now } from "#internal/cache";

// Rate limiting (H18), as Laravel's RateLimiter: attempts counted for a key in the cache, each count lasting
// its decay from the first attempt, beside a timer saying when it's over (`{key}:timer`). The RateLimiter
// facade and the throttle middleware use the app's; named limiters are kept here.
export default class CacheRateLimiter {
  private readonly cache: CacheRepository;
  private readonly limiters = new Map<string, LimiterCallback>();

  constructor(cache: CacheRepository) {
    this.cache = cache;
  }

  // Names a limiter, for `throttle:{name}`: the limits for each request.
  for(name: string, callback: LimiterCallback): void {
    this.limiters.set(name, callback);
  }

  limiter(name: string): LimiterCallback | null {
    return this.limiters.get(name) ?? null;
  }

  // Runs the callback unless the key is over its attempts, counting one: what it gives, or false when it's over.
  async attempt<TResult>(key: string, maxAttempts: number, callback: () => TResult | Promise<TResult>, decaySeconds = 60): Promise<TResult | false> {
    if(await this.tooManyAttempts(key, maxAttempts))
      return false;

    await this.hit(key, decaySeconds);

    return callback();
  }

  // Whether the key has had its attempts, and its decay isn't over.
  async tooManyAttempts(key: string, maxAttempts: number): Promise<boolean> {
    if(await this.attempts(key) < maxAttempts)
      return false;

    if(await this.cache.has(`${key}:timer`))
      return true;

    await this.resetAttempts(key);

    return false;
  }

  // Counts an attempt, the count lasting `decaySeconds` from the first: the attempts so far.
  async hit(key: string, decaySeconds = 60): Promise<number> {
    await this.cache.add(`${key}:timer`, now() + decaySeconds, decaySeconds);

    const added = await this.cache.add(key, 0, decaySeconds);
    const hits = await this.cache.increment(key);

    // A count that expired between add() and increment() came back as one kept for good: kept for its decay.
    if(!added && hits == 1)
      await this.cache.put(key, 1, decaySeconds);

    return hits;
  }

  async attempts(key: string): Promise<number> {
    const attempts = await this.cache.get(key, 0);

    return typeof attempts == "number" ? attempts : 0;
  }

  async resetAttempts(key: string): Promise<boolean> {
    return this.cache.forget(key);
  }

  // The attempts the key has left.
  async remaining(key: string, maxAttempts: number): Promise<number> {
    return Math.max(maxAttempts - await this.attempts(key), 0);
  }

  // Forgets the key's attempts and its timer: on signing in, for one.
  async clear(key: string): Promise<void> {
    await this.resetAttempts(key);
    await this.cache.forget(`${key}:timer`);
  }

  // The seconds until the key's attempts are over.
  async availableIn(key: string): Promise<number> {
    const timer = await this.cache.get(`${key}:timer`);

    return typeof timer == "number" ? Math.max(timer - now(), 0) : 0;
  }
}
