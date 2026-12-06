# @coven-js/cache

The cache and rate limiting, as Laravel's `illuminate/cache`. Apps install [`@coven-js/coven`](../coven/README.md),
which includes this package.

```ts
const totals = await Cache.remember(`dashboard:${id}`, 600, () => workOutTotals(id));   // typed by the callback
await Cache.put("rates", rates, 3600);
await Cache.get("rates");                    // unknown until narrowed
await Cache.increment("visits");

RateLimiter.for("login", (request) => Limit.perMinute(5).by(`${request.input("email")}|${request.ip()}`));
Route.post("/login", [LoginController, "store"]).middleware("throttle:login");
Route.post("/email/verification-notification", [Controller, "store"]).middleware("throttle:6,1");
```

- **Stores:** `database` (a `cache` table; `coven make:cache-table` writes its migration) and `array` (memory),
  configured in `config/cache.ts`; `Cache.store("array")` names one. Values are kept as JSON.
- **Rate limiting:** `RateLimiter.hit()`, `tooManyAttempts()`, `availableIn()`, `clear()` and the rest, counting
  in the cache; the `throttle` middleware answers 429 with Retry-After over a limit.

See [The cache and rate limiting](../coven/README.md#the-cache-and-rate-limiting) for more.
