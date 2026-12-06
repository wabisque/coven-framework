import type { LimitResponse } from "#cache";

// A rate limit (H18), as Laravel's Limit: so many attempts in so many seconds, counted by a key — the IP
// address, the user, an email — given by `by()`. A named limiter (`RateLimiter.for()`) gives them:
// `Limit.perMinute(5).by(request.ip())`.
export default class Limit {
  readonly maxAttempts: number;
  readonly decaySeconds: number;
  key = "";
  responseCallback: LimitResponse | null = null;

  constructor(maxAttempts: number, decaySeconds: number) {
    if(!Number.isInteger(maxAttempts) || maxAttempts < 1 || !Number.isInteger(decaySeconds) || decaySeconds < 1)
      throw new RangeError("A limit is a whole number of attempts in a whole number of seconds, each at least 1.");

    this.maxAttempts = maxAttempts;
    this.decaySeconds = decaySeconds;
  }

  static perSecond(maxAttempts: number, decaySeconds = 1) {
    return new Limit(maxAttempts, decaySeconds);
  }

  static perMinute(maxAttempts: number, decayMinutes = 1) {
    return new Limit(maxAttempts, decayMinutes * 60);
  }

  // Attempts in so many minutes: `Limit.perMinutes(10, 3)`, 3 in 10 minutes.
  static perMinutes(decayMinutes: number, maxAttempts: number) {
    return new Limit(maxAttempts, decayMinutes * 60);
  }

  static perHour(maxAttempts: number, decayHours = 1) {
    return new Limit(maxAttempts, decayHours * 3600);
  }

  static perDay(maxAttempts: number, decayDays = 1) {
    return new Limit(maxAttempts, decayDays * 86400);
  }

  // No limit at all.
  static none() {
    return new Limit(Number.MAX_SAFE_INTEGER, 1);
  }

  // What the attempts are counted by: one count for each key.
  by(key: string | number): this {
    this.key = String(key);

    return this;
  }

  // Answers a request over the limit in place of the 429: `.response(() => Response.json({ … }, 429))`.
  response(callback: LimitResponse): this {
    this.responseCallback = callback;

    return this;
  }
}
