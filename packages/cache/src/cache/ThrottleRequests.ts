import { createHash } from "node:crypto";
import type { Request } from "@hex-js/http";
import { HttpError, Response } from "@hex-js/http";
import type { Next } from "@hex-js/routing";
import type CacheRateLimiter from "#cache/CacheRateLimiter";
import Limit from "#cache/Limit";
import { now } from "#internal/cache";

// The `throttle` middleware (H18), as Laravel's ThrottleRequests: `throttle:6,1` — 6 attempts a minute, each
// request one, counted by the client — or `throttle:login`, a limiter RateLimiter.for() named, whose limits
// count by their own keys. Over a limit, 429 "Too Many Attempts." with Retry-After and the X-RateLimit headers
// (or what the limit's response() gives); under, the response says the limit and what's left. A signed-in user
// is counted by their key, wherever they are. CacheServiceProvider aliases it as `throttle`.
export default class ThrottleRequests {
  private readonly limiter: CacheRateLimiter;

  constructor(limiter: CacheRateLimiter) {
    this.limiter = limiter;
  }

  async handle(request: Request, next: Next, maxAttempts = "60", decayMinutes = "1", prefix = ""): Promise<Response> {
    const limits = /^\d+$/.test(maxAttempts)
      ? [{ key: prefix + await this.signature(request), limit: Limit.perMinute(Number(maxAttempts), Number(decayMinutes)) }]
      : await this.namedLimits(request, maxAttempts);

    for(const { key, limit } of limits)
      if(await this.limiter.tooManyAttempts(key, limit.maxAttempts)) {
        const retryAfter = await this.limiter.availableIn(key);
        const headers = {
          "retry-after": String(retryAfter),
          "x-ratelimit-reset": String(now() + retryAfter),
          "x-ratelimit-limit": String(limit.maxAttempts),
          "x-ratelimit-remaining": "0",
        };

        if(limit.responseCallback) {
          const answer = await limit.responseCallback(request, headers);
          const response = answer instanceof Response ? answer : Response.json(answer, 429);

          for(const [name, value] of Object.entries(headers))
            response.header(name, value);

          return response;
        }

        throw new HttpError(429, "Too Many Attempts.", { headers });
      }

    for(const { key, limit } of limits)
      await this.limiter.hit(key, limit.decaySeconds);

    const response = await next(request);

    for(const { key, limit } of limits)
      response
        .header("x-ratelimit-limit", String(limit.maxAttempts))
        .header("x-ratelimit-remaining", String(await this.limiter.remaining(key, limit.maxAttempts)));

    return response;
  }

  // Who a request is counted as, unnamed, as Laravel's: the signed-in user, by their key, or else the IP
  // address — hashed.
  protected async signature(request: Request): Promise<string> {
    const user = await request.user();

    return user ? sha1(String(user.getKey())) : sha1(`|${request.ip() ?? ""}`);
  }

  // A named limiter's limits for the request, each counted by its name and its own key.
  private async namedLimits(request: Request, name: string) {
    const callback = this.limiter.limiter(name);

    if(!callback)
      throw new Error(`There's no rate limiter named ${name}: name one with RateLimiter.for("${name}", …).`);

    const given = await callback(request);
    const limits = given === null ? [] : given instanceof Limit ? [given] : given;

    return limits.map((limit) => ({ key: sha1(name + limit.key), limit }));
  }
}

function sha1(text: string) {
  return createHash("sha1").update(text).digest("hex");
}
