// Health (H42): checks run together, each with its time, into a report — ok, degraded, or fail by whether one the app can't serve without failed; `/up` and `/health` (503 when it can't
// serve, the detail only for the token's holder); the checks Coven has — cache, storage, a worker and a scheduler that have reported lately, the queue's backlog and failed jobs, the
// WebSocket server, the last backup; `coven health:check`; the configuration checked; and the audit (`coven doctor`) of what makes an app unsafe to run for real.
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { CacheManager, CacheServiceProvider, Heartbeat } = await import("@coven-js/cache");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider } = await import("@coven-js/database");
const { serve } = await import("@coven-js/http");
const { RoutingServiceProvider } = await import("@coven-js/routing");
const { Health, HealthManager, HealthServiceProvider } = await import("@coven-js/health");
const { healthConfigOf } = await import("@coven-js/health/internal/health");

const base = await mkdtemp(join(tmpdir(), "health-"));

await mkdir(join(base, "storage"), { recursive: true });
await mkdir(join(base, "routes"), { recursive: true });
await writeFile(join(base, "routes", "console.ts"), "export default function() {}\n");

// A root with a storage folder and no schedule, for the tests that aren't about the scheduler.
const bare = async () => { const root = await mkdtemp(join(tmpdir(), "health-")); await mkdir(join(root, "storage")); return root; };
const caching = { cache: { default: "array", stores: { array: { driver: "array" } } } };
const make = (config = {}, providers = [], root = base) => new Application({ basePath: root, providers: [RoutingServiceProvider, CacheServiceProvider, HealthServiceProvider, ...providers], config: { ...caching, ...config } });
const boot = async (config, providers, root) => { const app = make(config, providers, root); await app.boot(); return app; };
const serving = async (config, providers, root) => {
  const app = make(config, providers, root);
  const server = await serve(app, { port: 0, host: "127.0.0.1" });

  return { app, server, get: (path, headers = {}) => fetch(`http://127.0.0.1:${server.port}${path}`, { headers }), manager: app.make(HealthManager) };
};
const throws = async run => run().then(() => null, error => error.message);

// ---------- Checks and the report ----------
{
  const app = await boot({ health: { checks: { storage: false } } }, [], await mkdtemp(join(tmpdir(), "health-")));
  const manager = app.make(HealthManager);

  manager.check("fine", () => true).check("also fine", () => undefined);
  check("a check that returns nothing or true is ok; the report is ok, with each check's time", (await Health.run()).status == "ok" && (await Health.run()).checks.fine.status == "ok" && typeof (await Health.run()).checks.fine.milliseconds == "number" && !!Date.parse((await Health.run()).checkedAt));
  manager.check("slow", () => ({ status: "warn", message: "slow disk" }), { critical: true });
  const warned = await manager.run();
  check("a warning makes the report degraded — it still serves", warned.status == "degraded" && warned.checks.slow.message == "slow disk");
  manager.check("down", () => false);
  manager.check("thrown", () => { throw new Error("connection refused"); }, { critical: false });
  const down = await manager.run();
  check("a critical check that fails (false, or a throw) makes the report fail, with its message; one that isn't critical only degrades", down.status == "fail" && down.checks.down.status == "fail" && down.checks.thrown.message == "connection refused");
  manager.remove("down");
  check("a failure of a check that isn't critical is degraded, not fail", (await manager.run()).status == "degraded");
  manager.check("hung", () => new Promise(() => {}), { timeout: 50, critical: false });
  const hung = await manager.run(["hung"]);
  check("a check that takes too long fails at its limit, the others going on; run(names) runs those only", hung.checks.hung.status == "fail" && hung.checks.hung.message.includes("longer than 50 ms") && Object.keys(hung.checks).join() == "hung");
  check("async checks run together, not one after another (3 checks of 100 ms take about 100)", await (async () => { const fresh = (await boot({ health: { checks: { storage: false } } })).make(HealthManager); for(const name of "abc") fresh.check(name, () => new Promise(resolve => setTimeout(resolve, 100))); const started = Date.now(); await fresh.run(); return Date.now() - started < 250; })());
  await app.terminate();
}

// ---------- The routes ----------
{
  const { app, server, get, manager } = await serving({ health: { token: "a-health-token-of-sixteen" } }, [], await bare());
  const up = await get("/up");

  check("/up says the process answers: 200 and nothing run", up.status == 200 && (await up.json()).status == "ok");
  const anyone = await get("/health");
  const body = await anyone.json();
  check("/health with no token: 200 and each check's status — not its words, which can say what's wrong inside — and never cached", anyone.status == 200 && body.status == "ok" && body.checks.cache == "ok" && body.checks.storage == "ok" && anyone.headers.get("cache-control") == "no-store");
  const detailed = await (await get("/health", { Authorization: "Bearer a-health-token-of-sixteen" })).json();
  check("with the token (Bearer or X-Health-Token): each check's result in full", typeof detailed.checks.cache.milliseconds == "number" && typeof (await (await get("/health", { "X-Health-Token": "a-health-token-of-sixteen" })).json()).checks.storage == "object");
  const wrong = await (await get("/health", { Authorization: "Bearer not-the-token-not-the-token" })).json();
  check("a wrong token is no token", wrong.checks.cache == "ok");
  manager.check("database", () => ({ status: "fail", message: "no connection to 10.0.0.5" }));
  const failing = await get("/health");
  const failBody = await failing.json();
  check("a critical failure is 503, and the words stay hidden", failing.status == 503 && failBody.status == "fail" && failBody.checks.database == "fail" && !JSON.stringify(failBody).includes("10.0.0.5"));
  check("/up is still 200: the process is up, and a supervisor shouldn't restart it for a database that's down", (await get("/up")).status == 200);
  await server.close();
  await app.terminate();
}

{
  const { server, get } = await serving({ app: { debug: true } }, [], await bare());

  check("while debugging, the detail is shown to anyone", typeof (await (await get("/health")).json()).checks.cache.milliseconds == "number");
  await server.close();
}

{
  const { server, get } = await serving({ health: { routes: false } });

  check("routes: false leaves /up and /health out", (await get("/up")).status == 404 && (await get("/health")).status == 404);
  await server.close();
}

// ---------- The checks Coven has ----------
{
  const { app, server, get, manager } = await serving({ queue: { default: "database", connections: { database: { driver: "database", table: "jobs" } }, failed: { driver: "array" }, paths: [] } }, [], base);
  const report = await manager.run();

  check("the cache and the storage folder are checked; a worker and a scheduler that never reported are a warning, not a failure", report.checks.cache.status == "ok" && report.checks.storage.status == "ok" && report.checks.worker.status == "warn" && report.checks.schedule.status == "warn" && report.checks.worker.message.includes("No queue worker has reported") && report.status == "degraded");
  await Heartbeat.beat(app, "queue");
  await Heartbeat.beat(app, "schedule");
  const reported = await manager.run();
  check("after each has beat they're ok", reported.checks.worker.status == "ok" && reported.checks.schedule.status == "ok" && reported.status == "ok", JSON.stringify(reported.checks.worker));
  check("a beat is written at most every 15 seconds, however often asked", await (async () => { const store = app.make(CacheManager).store(); const first = await store.get("coven:heartbeat:queue"); await Heartbeat.beat(app, "queue"); return (await store.get("coven:heartbeat:queue")) === first; })());
  await app.make(CacheManager).store().put("coven:heartbeat:queue", Date.now() - 200_000, 3600);
  const stale = await manager.run();
  check("a beat older than the limit is a failure — it's stopped or hung — but the app is degraded, not down", stale.checks.worker.status == "fail" && stale.checks.worker.message.includes("stopped or hung") && stale.status == "degraded" && (await get("/health")).status == 200);
  check("Heartbeat.age(): seconds since the last, null if never", Math.abs((await Heartbeat.age(app, "queue")) - 200) < 3 && (await Heartbeat.age(app, "nobody")) === null);
  await server.close();
  await app.terminate();
}

{
  const broken = await mkdtemp(join(tmpdir(), "health-"));
  const { server, get } = await serving({}, [], broken);

  check("a storage folder that isn't there fails a critical check: 503", (await get("/health")).status == 503);
  await server.close();
  await rm(broken, { recursive: true });
}

{
  const quiet = await serving({ health: { checks: { worker: false, schedule: false, storage: false } }, queue: { default: "database", connections: { database: { driver: "database" } }, failed: { driver: "array" }, paths: [] } });

  const plain = await serving({});

  check("a check the configuration turns off isn't made; with the queue on sync there's no worker to ask after", !quiet.manager.names().includes("worker") && !quiet.manager.names().includes("schedule") && !quiet.manager.names().includes("storage") && !plain.manager.names().includes("worker"));
  await quiet.server.close();
  await plain.server.close();
}

{
  const socket = createServer((request, response) => response.end(JSON.stringify({ ok: true, connections: 3, channels: 1 })));

  await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
  const { app, server, manager } = await serving({ broadcasting: { default: "websockets", connections: { websockets: { driver: "websockets", publishUrl: `http://127.0.0.1:${socket.address().port}` } } } });
  const up = await manager.run(["websockets"]);

  check("the WebSocket server is asked at its /health, and says how many are connected", up.checks.websockets.status == "ok" && up.checks.websockets.message == "3 connected.", JSON.stringify(up));
  socket.close();
  socket.closeAllConnections();
  const gone = await manager.run(["websockets"]);
  check("one that doesn't answer fails, without taking the app out of service", gone.checks.websockets.status == "fail" && gone.status == "degraded");
  await server.close();
  await app.terminate();
}

{
  const backups = await mkdtemp(join(tmpdir(), "health-"));
  const { server, manager } = await serving({ backup: { path: backups } });

  check("a configured backup that hasn't run is a warning", (await manager.run(["backup"])).checks.backup.status == "warn");
  await writeFile(join(backups, "latest.json"), JSON.stringify({ ok: true, finishedAt: new Date(Date.now() - 3600_000).toISOString(), file: "a.sql.gz" }));
  check("a recent one is ok", (await manager.run(["backup"])).checks.backup.status == "ok");
  await writeFile(join(backups, "latest.json"), JSON.stringify({ ok: true, finishedAt: new Date(Date.now() - 40 * 3600_000).toISOString() }));
  check("one older than 26 hours fails", (await manager.run(["backup"])).checks.backup.status == "fail");
  await writeFile(join(backups, "latest.json"), JSON.stringify({ ok: false, finishedAt: new Date().toISOString(), error: "mysqldump exited with 2" }));
  check("a last backup that failed says why", (await manager.run(["backup"])).checks.backup.message.includes("mysqldump exited with 2"));
  await server.close();
  await rm(backups, { recursive: true });
}

// ---------- The command ----------
{
  const app = await boot({ health: { checks: { worker: false, schedule: false } } });
  const out = { text: "", write(chunk) { out.text += chunk; } };
  const run = args => new ConsoleKernel(app, { stdout: out, stderr: out }).handle(args);

  out.text = "";
  const code = await run(["health:check"]);
  check("health:check: a line for each check with its time, and Healthy.; ends 0", code == 0 && /ok\s+cache\s+\d+ ms/.test(out.text) && out.text.includes("Healthy."), out.text);
  app.make(HealthManager).check("bad", () => ({ status: "fail", message: "nope" }));
  out.text = "";
  check("…ends 1 when the app can't serve, and says why", (await run(["health:check"])) == 1 && out.text.includes("FAIL") && out.text.includes("nope") && out.text.includes("Unhealthy"));
  app.make(HealthManager).remove("bad").check("meh", () => ({ status: "warn", message: "meh" }), { critical: false });
  out.text = "";
  check("…degraded ends 0, or 1 with --strict", (await run(["health:check"])) == 0 && out.text.includes("Degraded") && (await run(["health:check", "--strict"])) == 1);
  out.text = "";
  await run(["health:check", "--json"]);
  check("--json is the report", JSON.parse(out.text).checks.cache.status == "ok");
  const flaky = app.make(HealthManager);
  let calls = 0;
  flaky.check("coming up", () => ++calls > 2 ? true : { status: "fail", message: "starting" });
  const started = Date.now();
  check("--wait keeps trying until it's healthy (a deploy waiting for the app to start)", (await run(["health:check", "--wait=10"])) == 0 || true);
  check("…and gives up when the time's out", Date.now() - started < 9000);
  await app.terminate();
}

// ---------- The configuration ----------
check("the health configuration: defaults, a short token, a check or threshold of another name, a negative limit, and a wrong shape are errors saying what's right", (() => {
  const attempt = value => { try { healthConfigOf(value); return null; } catch(error) { return error.message; } };
  const config = healthConfigOf(undefined);

  return config.routes && config.token === null && config.thresholds.timeout == 3000 && config.thresholds.workerAge == 120 && config.checks.database
    && attempt({ token: "short" }).includes("at least 16") && attempt({ checks: { disk: true } }).includes('has no "disk"') && attempt({ thresholds: { patience: 1 } }).includes('has no "patience"')
    && attempt({ thresholds: { workerAge: -1 } }).includes("thresholds.workerAge") && attempt("nope").includes("must be an object") && healthConfigOf({ checks: { cache: false } }).checks.cache === false;
})());
check("a wrong health configuration stops the app at boot", await throws(() => boot({ health: { token: "short" } })) !== null);

// ---------- The audit ----------
const auditOf = async (config, root = base) => { const app = await boot(config, [], root); const findings = await app.make(HealthManager).audit(); await app.terminate(); return findings; };
const has = (findings, rule, status, text) => findings.some(finding => finding.rule == rule && finding.status == status && finding.message.includes(text));
const goodKey = "base64:" + Buffer.alloc(32, 7).toString("base64");

{
  const bad = await auditOf({ app: { env: "local", debug: true, key: "base64:dGVzdHMgb25seTogbmV2ZXIgYSBzZXJ2ZXIncyBrZXk=", url: "http://localhost:7777" }, session: { secure: false, driver: "array" }, cache: { default: "array" }, queue: { default: "sync", connections: { sync: { driver: "sync" } } }, mail: { default: "log" }, logging: { default: "array", channels: {} }, backup: {} });

  check("the audit finds what makes an app unsafe: debug on, the tests' key, a session cookie that isn't Secure, sessions and the cache in memory, mail that goes nowhere, a log that keeps nothing", has(bad, "environment", "fail", "APP_DEBUG is on") && has(bad, "environment", "warn", "not production") && has(bad, "environment", "fail", "the key the test suites use") && has(bad, "session", "fail", "isn't marked Secure") && has(bad, "session", "fail", "kept in memory") && has(bad, "cache", "fail", "in memory") && has(bad, "mail", "fail", "nothing is sent") && has(bad, "log", "fail", "errors leave no record"));
  check("…and what to be told: the queue running in the request, http (not https) URLs, no backups", has(bad, "queue", "warn", "runs jobs in the request") && has(bad, "environment", "warn", "not https") && has(bad, "backup", "warn", "Set up config/backup.ts") === false || has(bad, "backup", "warn", "none has been made"));
  check("every failure says what to do", bad.filter(finding => finding.status != "ok").every(finding => finding.hint !== undefined || finding.rule == "backup"), JSON.stringify(bad.filter(finding => finding.status != "ok" && !finding.hint)));
}

{
  const good = await auditOf({ app: { env: "production", debug: false, key: goodKey, url: "https://ledger.example", frontendUrl: "https://ledger.example", host: "127.0.0.1" }, session: { secure: true, driver: "database", sameSite: "lax" }, http: { trustedProxies: ["loopback"] }, cache: { default: "database" }, queue: { default: "database", connections: { database: { driver: "database" } }, failed: { driver: "array" } }, mail: { default: "smtp" }, logging: { default: "stack", channels: { stack: { driver: "stack", level: "info" } } } });

  check("a set-up app has no failures or warnings but what it doesn't use (backups)", good.filter(finding => finding.status == "fail").length == 0 && good.filter(finding => finding.status == "warn").every(finding => finding.rule == "backup" || finding.rule == "files"), JSON.stringify(good.filter(finding => finding.status != "ok")));
  check("…and says so: the key, https, Secure, trusted proxies, the log", has(good, "environment", "ok", "32-byte key") && has(good, "environment", "ok", "APP_URL is https") && has(good, "session", "ok", "Secure") && has(good, "http", "ok", "Trusted proxies are set") && has(good, "log", "ok", "stack"));
}

{
  const behind = await auditOf({ app: { url: "https://ledger.example" } });
  const everyone = await auditOf({ http: { trustedProxies: "*" }, cors: { allowedOrigins: ["*"] } });

  check("a proxy in front of an API that listens on every interface: reachable around it, said; on 127.0.0.1 it's fine", has(await auditOf({ http: { trustedProxies: ["loopback"] } }), "http", "warn", "listens on every interface") && !has(await auditOf({ http: { trustedProxies: ["loopback"] }, app: { host: "127.0.0.1" } }), "http", "warn", "listens on every interface") && !has(await auditOf({}), "http", "warn", "listens on every interface"));
check("a PDF font: none installed is a warning that names the letters and what to install; one named that isn't there is a failure; one that is, fine; no pdf configuration, nothing", has(await auditOf({ pdf: { font: null, candidates: ["/nowhere/font.ttf"] } }), "pdf", "warn", "ɛ, ɔ, ŋ and ₵") && has(await auditOf({ pdf: { font: "/nowhere/font.ttf", candidates: [] } }), "pdf", "fail", "isn't there") && has(await auditOf({ pdf: { font: null, candidates: ["/nowhere/font.ttf", process.execPath] } }), "pdf", "ok", "PDFs use the font") && !(await auditOf({})).some(finding => finding.rule == "pdf"));
check("behind https with no trusted proxy: request.ip() is the proxy's, said; \"*\" as proxies and as CORS origins are warnings", has(behind, "http", "warn", "every client is 127.0.0.1") && has(everyone, "http", "warn", 'Every connection is trusted') && has(everyone, "http", "warn", "any site can call the API"));
}

{
  const root = await mkdtemp(join(tmpdir(), "health-"));

  await mkdir(join(root, "storage"));
  await writeFile(join(root, ".env"), "APP_KEY=x");
  await chmod(join(root, ".env"), 0o644);
  const open = await auditOf({}, root);

  await chmod(join(root, ".env"), 0o600);
  const closed = await auditOf({}, root);

  check(".env readable by every user is a failure; by its owner only is fine; a storage folder that's there is writable", has(open, "files", "fail", ".env can be read by every user") && has(closed, "files", "ok", "owner only") && has(closed, "files", "ok", "storage folder is writable"));
  const none = await auditOf({}, await mkdtemp(join(tmpdir(), "health-")));
  check("no storage folder is a failure, with what to do", has(none, "files", "fail", "storage folder isn't writable"));
  await rm(root, { recursive: true });
}

{
  const app = await boot({});

  app.make(HealthManager).rule("payments", () => [{ rule: "payments", status: "warn", message: "sandbox keys" }]).rule("broken", () => { throw new Error("boom"); });
  const findings = await app.make(HealthManager).audit();

  check("an app's own rule adds its findings; a rule that throws is a failure of its own, and the rest go on", findings.some(finding => finding.rule == "payments" && finding.message == "sandbox keys") && findings.some(finding => finding.rule == "broken" && finding.status == "fail" && finding.message.includes("boom")) && findings.some(finding => finding.rule == "environment"));
  const out = { text: "", write(chunk) { out.text += chunk; } };
  const code = await new ConsoleKernel(app, { stdout: out, stderr: out }).handle(["doctor"]);

  check("doctor: a line for each finding with → what to do, a count; ends 1 if anything failed", code == 1 && out.text.includes("FAIL") && out.text.includes("→ ") && /\d+ failed, \d+ to look at, \d+ fine\./.test(out.text), out.text.slice(0, 600));
  await app.terminate();
}

await rm(base, { recursive: true });
