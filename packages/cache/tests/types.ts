// What TypeScript makes of the cache (H18): remember() typed by its callback, cached or not; get() `unknown`
// until it's narrowed. Checked by `tsc -p packages/cache/tests`, never run.
import { Cache, Limit, RateLimiter } from "@coven-js/cache";

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

export async function cache() {
  const totals = await Cache.remember("totals", 600, async () => ({ income: 900, expenses: 400 }));
  same<typeof totals, { income: number; expenses: number }>(true);

  const kept = await Cache.get("totals");
  same<typeof kept, unknown>(true);
  // @ts-expect-error: what get() gives is unknown until it's narrowed.
  kept.income;

  // @ts-expect-error: a TTL is seconds, a time or null.
  await Cache.put("a", 1, "10 minutes");

  RateLimiter.for("login", (request) => Limit.perMinute(5).by(`${request.input("email")}|${request.ip()}`));
  RateLimiter.for("api", () => [Limit.perMinute(60), Limit.perDay(1000)]);
  // @ts-expect-error: a limiter gives limits, or null.
  RateLimiter.for("bad", () => 5);
  const sent = await RateLimiter.attempt("send:4", 3, () => "sent");
  same<typeof sent, string | false>(true);
}
