// The cache and rate limiting (H18): Laravel's Cache methods on the array store — values as JSON, kept for a
// time or for good, added only once, counted, remembered — the facade, the configuration; the rate limiter's
// counts and timers; the throttle middleware, by the client or by a named limiter's keys. On MySQL, when there's
// MySQL at DB_HOST: the database store, its add() and increment() as one step each, and the commands.
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider } = await import("@coven-js/database");
const { Response } = await import("@coven-js/http");
const { Route, Router, RoutingServiceProvider } = await import("@coven-js/routing");
const { Cache, CacheManager, CacheRateLimiter, CacheServiceProvider, Limit, RateLimiter } = await import("@coven-js/cache");
const { cacheConfigOf } = await import("@coven-js/cache/internal/cache");
const { createTestClient } = await import("@coven-js/testing");

const silence = console.error;
console.error = () => {};

const realNow = Date.now;
const later = seconds => {
  const base = Date.now();
  Date.now = () => base + seconds * 1000;
};
const throws = async run => {
  try {
    await run();
    return null;
  } catch(error) {
    return error.message;
  }
};

const app = new Application({ providers: [RoutingServiceProvider, CacheServiceProvider], config: { cache: { default: "array", stores: { array: { driver: "array" } }, prefix: "ledger:" } } });
const cache = app.make(CacheManager).store();

await cache.put("invoice", { id: 4, total: 1500, sentAt: new Date(Date.UTC(2026, 10, 1)) });
check("put() and get(): a value kept as JSON, a Date as its text", JSON.stringify(await cache.get("invoice")) == '{"id":4,"total":1500,"sentAt":"2026-11-01T00:00:00.000Z"}');
check("…under the configuration's prefix", await cache.store.get("ledger:invoice") !== null && await cache.store.get("invoice") === null);
check("get() of none: undefined, or the fallback; has() and missing()", await cache.get("none") === undefined && await cache.get("none", 7) == 7 && await cache.has("invoice") && await cache.missing("none"));

await cache.put("brief", "soon", 60);
await cache.put("until", "then", new Date(Date.now() + 120_000));
later(61);
const brief = await cache.get("brief");
const until = await cache.get("until");
Date.now = realNow;
check("a TTL in seconds, or until a time: gone after it", brief === undefined && until == "then");
check("put() for no time: forgets it", await cache.put("invoice", 1, 0) && await cache.missing("invoice"));

const firstAdd = await cache.add("lock", "a", 30);
const secondAdd = await cache.add("lock", "b", 30);
later(31);
const afterAdd = await cache.add("lock", "c", 30);
Date.now = realNow;
check("add(): only when there's none, or it has expired", firstAdd && !secondAdd && afterAdd && await cache.get("lock") == "c");
const racing = await Promise.all(Array.from({ length: 8 }, () => cache.add("race", "x", 60)));
const counting = await Promise.all(Array.from({ length: 10 }, () => cache.increment("race-count")));
check("the array store's add() and increment() as one step, as the database's are: of eight adds at once, one wins; ten increments at once each count", racing.filter(Boolean).length == 1 && counting.sort((one, other) => one - other).join() == "1,2,3,4,5,6,7,8,9,10", `${racing.join()} | ${counting.join()}`);

check("increment() and decrement(): none counting as 0", await cache.increment("hits") == 1 && await cache.increment("hits", 4) == 5 && await cache.decrement("hits") == 4 && await cache.get("hits") == 4);
await cache.put("word", "x");
check("…a value that isn't a number: an error", await throws(() => cache.increment("word")) == "The cache's ledger:word isn't a number, so it can't be incremented.");
check("a value JSON can't write: an error", await throws(() => cache.put("fn", () => 1)) == "The value can't be cached: it can't be written as JSON.");

let computed = 0;
const remember = () => cache.remember("totals", 600, () => {
  computed++;
  return { income: 900 };
});
const first = await remember();
const second = await remember();
check("remember(): the callback once, then what's kept", first.income == 900 && second.income == 900 && computed == 1);
check("pull(), forget(), flush()", await cache.pull("totals") !== undefined && await cache.missing("totals") && await cache.forget("hits") && !await cache.forget("hits") && (await cache.flush(), await cache.missing("word")));

check("the Cache facade: the default store, or one named", await Cache.put("facade", 1) && await Cache.get("facade") == 1 && Cache.store("array") === cache && await throws(() => Cache.store("redis")) == "There's no cache store named redis: the configuration has array.");

const refusal = config => {
  try {
    cacheConfigOf(config);
    return null;
  } catch(error) {
    return error.message;
  }
};
check("the configuration: Laravel's, with none", JSON.stringify(cacheConfigOf(undefined)) == '{"default":"database","stores":{"database":{"driver":"database","table":"cache","connection":null},"array":{"driver":"array"}},"prefix":"","limiter":null}');
check("…what it can't be: said", refusal({ default: "file", stores: { array: { driver: "array" } } }) == "The cache configuration's default must name one of its stores (array)." && refusal({ stores: { redis: { driver: "redis" } } }) == `The cache configuration's stores.redis.driver must be "database" or "array"; it's "redis".`);

// ---------- The rate limiter ----------

const limiter = app.make(CacheRateLimiter);
const hits = [await limiter.hit("login:ama", 60), await limiter.hit("login:ama", 60), await limiter.hit("login:ama", 60)];
check("hit(): the attempts so far", hits.join() == "1,2,3" && await limiter.attempts("login:ama") == 3);
check("tooManyAttempts() once they're had; remaining(); availableIn() the decay left", await limiter.tooManyAttempts("login:ama", 3) && !await limiter.tooManyAttempts("login:ama", 4) && await limiter.remaining("login:ama", 5) == 2 && await limiter.availableIn("login:ama") == 60);
later(61);
const expired = !await limiter.tooManyAttempts("login:ama", 3) && await limiter.attempts("login:ama") == 0;
Date.now = realNow;
check("…after the decay, nothing counted", expired);
await limiter.hit("login:kofi");
await limiter.clear("login:kofi");
check("clear(): the attempts and the timer gone", await limiter.attempts("login:kofi") == 0 && await limiter.availableIn("login:kofi") == 0);
const attempted = [];
for(let attempt = 0; attempt < 3; attempt++)
  attempted.push(await RateLimiter.attempt("send:4", 2, () => "sent"));
check("RateLimiter.attempt(): the callback's result while under the limit, then false", attempted.join() == "sent,sent,false");

// ---------- The throttle middleware ----------

RateLimiter.for("login", request => Limit.perMinute(2).by(`${request.input("email")}|${request.ip()}`));
RateLimiter.for("polite", () => Limit.perMinute(1).response((request, headers) => Response.json({ wait: Number(headers["retry-after"]) }, 429)));
RateLimiter.for("open", () => null);
Route.get("/limited", () => ({ ok: true })).middleware("throttle:3,1");
Route.post("/login", () => ({ ok: true })).middleware("throttle:login");
Route.get("/polite", () => ({ ok: true })).middleware("throttle:polite");
Route.get("/open", () => ({ ok: true })).middleware("throttle:open");
Route.get("/unknown", () => ({ ok: true })).middleware("throttle:nothing");

const client = await createTestClient(app);

try {
  const answers = [];
  for(let request = 0; request < 4; request++)
    answers.push(await client.getJson("/limited"));
  const [, , third, fourth] = answers;
  check("throttle:3,1: three let through, saying the limit and what's left", answers.slice(0, 3).every(answer => answer.status == 200 && answer.headers.get("x-ratelimit-limit") == "3") && answers.map(answer => answer.headers.get("x-ratelimit-remaining")).join() == "2,1,0,0" && third.status == 200, answers.map(answer => answer.status).join());
  check("…the fourth: 429, Too Many Attempts., with Retry-After and when it resets", fourth.status == 429 && fourth.json("message") == "Too Many Attempts." && Number(fourth.headers.get("retry-after")) > 55 && Number(fourth.headers.get("x-ratelimit-reset")) > Date.now() / 1000, fourth.body);

  const login = email => client.postJson("/login", { email });
  const ama = [await login("ama@mensah.test"), await login("ama@mensah.test"), await login("ama@mensah.test")];
  const kofi = await login("kofi@mensah.test");
  check("throttle:login, a named limiter: counted by its key — each email apart", ama.map(answer => answer.status).join() == "200,200,429" && kofi.status == 200, ama.map(answer => answer.status).join());

  const polite = [await client.getJson("/polite"), await client.getJson("/polite")];
  check("…a limit's response(): answers over it, with the 429's headers", polite[1].status == 429 && polite[1].json("wait") > 55 && polite[1].headers.get("retry-after") !== null, polite[1].body);

  const open = [];
  for(let request = 0; request < 5; request++)
    open.push((await client.getJson("/open")).status);
  check("…a limiter giving no limits: everything let through", open.every(status => status == 200));
  check("…a limiter no one named: an error", (await client.getJson("/unknown")).status == 500);
} finally {
  await client.close();
}

const plain = new Application({ providers: [CacheServiceProvider], config: { cache: { default: "array", stores: { array: { driver: "array" } } } } });
await plain.boot();
check("CacheServiceProvider without routing: no router made for the alias", !plain.has(Router) && plain.make(CacheManager).store() !== undefined);

console.error = silence;

const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const probe = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
const reachable = await probe.select("select 1").then(() => true, error => error);
await probe.disconnect();

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  const config = { database: { default: "mysql", connections: { mysql: connection } }, cache: { default: "database", stores: { database: { driver: "database", table: "coven_cache" } } } };
  const base = await mkdtemp(join(tmpdir(), "coven-cache-"));
  await mkdir(join(base, "database", "migrations"), { recursive: true });

  const sink = () => {
    const stream = { text: "", write(text) { stream.text += text; } };
    return stream;
  };
  const coven = async argv => {
    const out = sink();
    const code = await new ConsoleKernel(new Application({ basePath: base, providers: [DatabaseServiceProvider, CacheServiceProvider], config }), { stdout: out, stderr: out }).handle(argv);
    return { code, out: out.text };
  };

  const made = await coven(["make:cache-table"]);
  const [file = ""] = await readdir(join(base, "database", "migrations"));
  const stub = await readFile(join(base, "database", "migrations", file), "utf8");
  check("MySQL: make:cache-table writes the cache's migration", made.code == 0 && /_create_cache_table\.ts$/.test(file) && stub.includes('table.bigInteger("expiration").index();'), made.out);

  const live = new Application({ providers: [DatabaseServiceProvider, CacheServiceProvider], config });
  const db = live.make(DatabaseManager);
  const schema = db.connection().schema();
  await schema.dropIfExists("coven_cache");
  await schema.create("coven_cache", table => {
    table.string("key").primary();
    table.mediumText("value");
    table.bigInteger("expiration").index();
  });

  try {
    const store = live.make(CacheManager).store();

    await store.put("invoice", { id: 4 }, 60);
    await store.forever("settings", ["a"]);
    check("MySQL: put() and get(), for a time and for good", (await store.get("invoice")).id == 4 && (await store.get("settings"))[0] == "a" && (await db.table("coven_cache").where("key", "settings").value("expiration")) == 253402300799);

    later(61);
    const gone = await store.get("invoice");
    Date.now = realNow;
    check("MySQL: an expired value reads as none, and is deleted", gone === undefined && !await db.table("coven_cache").where("key", "invoice").exists());

    const adds = await Promise.all(Array.from({ length: 8 }, (_, index) => store.add("once", index, 60)));
    check("MySQL: add() as one step: of eight at once, one adds", adds.filter(Boolean).length == 1, adds.join());

    const counts = await Promise.all(Array.from({ length: 10 }, () => store.increment("count")));
    check("MySQL: increment() as one step: ten at once, each counted", await store.get("count") == 10 && counts.sort((a, b) => a - b).join() == "1,2,3,4,5,6,7,8,9,10", counts.join());

    const limiterHits = [];
    const rateLimiter = live.make(CacheRateLimiter);
    for(let attempt = 0; attempt < 3; attempt++)
      limiterHits.push(await rateLimiter.hit("login:ama", 60));
    check("MySQL: the rate limiter, counting in the table", limiterHits.join() == "1,2,3" && await rateLimiter.tooManyAttempts("login:ama", 3) && await rateLimiter.availableIn("login:ama") > 55);

    const cleared = await coven(["cache:clear"]);
    check("MySQL: cache:clear forgets everything", cleared.code == 0 && cleared.out.includes("Cleared the cache.") && await db.table("coven_cache").count() == 0, cleared.out);
  } finally {
    await schema.dropIfExists("coven_cache");
    await db.disconnect();
    await rm(base, { recursive: true, force: true });
  }
}
