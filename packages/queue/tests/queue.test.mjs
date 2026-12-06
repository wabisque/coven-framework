// Queues (H28): a job kept as JSON and made again — what it keeps and what's refused; the connections — sync, array, and,
// on MySQL, the database one, taken by one worker of many; a worker's tries, backoff, timeout, failures, order and
// stopping; the failed jobs and their commands; finding jobs; the Queue facade, Job.dispatch() and Queue.fake(); the
// configuration.
import { AssertionError } from "node:assert";
import { mkdir, mkdtemp, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider } = await import("@coven-js/database");
const { CacheManager, CacheServiceProvider } = await import("@coven-js/cache");
const { Job, Queue, QueueFake, QueueManager, QueueServiceProvider, Worker, registerJobs } = await import("@coven-js/queue");
const { RESTART_KEY, payloadOf, queueConfigOf, serialise } = await import("@coven-js/queue/internal/queue");

const realNow = Date.now;
const later = seconds => {
  const base = realNow();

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

const ran = [];
const attempts = {};
const hooked = [];

class Greet extends Job {
  constructor(name) {
    super();
    this.name = name;
  }

  handle() {
    ran.push(this.name);
  }
}

class Flaky extends Job {
  constructor(id, failures) {
    super();
    this.id = id;
    this.failures = failures;
    this.tries = 3;
    this.backoff = [5, 10];
  }

  handle() {
    attempts[this.id] = (attempts[this.id] ?? 0) + 1;

    if(attempts[this.id] <= this.failures)
      throw new Error(`boom ${attempts[this.id]}`);

    ran.push(`${this.id} done`);
  }
}

class Doomed extends Job {
  constructor(id) {
    super();
    this.id = id;
    this.tries = 2;
  }

  handle() {
    throw new TypeError("always");
  }

  failed(error) {
    hooked.push(`${this.id}: ${error.message}`);
  }
}

class Slow extends Job {
  constructor() {
    super();
    this.timeout = 0.05;
  }

  handle() {
    return new Promise(resolve => setTimeout(resolve, 400));
  }
}

class Dated extends Job {
  constructor(when, big) {
    super();
    this.when = when;
    this.big = big;
    this.nested = { list: [1, "two", null, { three: true }], skipped: undefined };
  }

  handle() {
    ran.push(`${this.when.toISOString()} ${this.big} ${JSON.stringify(this.nested)}`);
  }
}

const jobs = [Greet, Flaky, Doomed, Slow, Dated];
const config = { queue: { default: "array", connections: { array: { driver: "array" }, sync: { driver: "sync" } }, failed: { driver: "array" }, paths: [] } };
const make = (settings = config) => {
  const app = new Application({ providers: [QueueServiceProvider], config: settings });

  registerJobs(app, jobs);

  return app;
};
const app = make();
const manager = app.make(QueueManager);
const arrayQueue = manager.connection("array");
const failedJobs = manager.failed();
const work = (options = {}) => new Worker(app).run({ stopWhenEmpty: true, sleep: 0.01, ...options });

// ---------- A job as JSON ----------
const payload = payloadOf(serialise(new Flaky(7, 1)));
check("a job's payload: its class's name, its own properties as data, and its tries, backoff and timeout apart from it", payload.job == "Flaky" && JSON.stringify(payload.data) == '{"id":7,"failures":1}' && payload.tries == 3 && JSON.stringify(payload.backoff) == "[5,10]" && payload.timeout === null && /^[0-9a-f-]{36}$/.test(payload.uuid), JSON.stringify(payload));
const dated = new Dated(new Date("2026-11-29T04:50:07.123Z"), 12345678901234567890n);
const text = serialise(dated);
check("…a Date and a bigint kept as themselves, undefined left out, a plain object and an array as they are", JSON.stringify(payloadOf(text).data) == '{"when":{"$date":"2026-11-29T04:50:07.123Z"},"big":{"$bigint":"12345678901234567890"},"nested":{"list":[1,"two",null,{"three":true}]}}', text);
class Model {}
class Holding extends Job {
  constructor(value) {
    super();
    this.value = value;
  }

  handle() {}
}
const refused = value => throws(() => serialise(new Holding(value)));
check("…what can't be JSON refused, naming it and where: a class's instance, a Map, a function, NaN, a nested one", await refused(new Model()) == "Holding.value is a Model, which can't be queued as JSON: keep what it's from (its id) and find it again in handle()." && (await refused(new Map())).includes("is a Map") && (await refused(() => {})).includes("is a function") && (await refused(NaN)).includes("is NaN") && (await refused({ list: [new Model()] })).startsWith("Holding.value.list[0] is a Model"));

// ---------- Sync, array ----------
{
  const sync = make({ queue: { default: "sync", connections: { sync: { driver: "sync" } }, paths: [] } });

  ran.length = 0;
  await sync.make(QueueManager).push(new Greet("at once"));
  check("sync: a job runs as it's pushed, nothing kept", ran.join() == "at once" && await sync.make(QueueManager).connection().size("default") == 0);
  hooked.length = 0;
  const error = await throws(() => sync.make(QueueManager).push(new Doomed("sync")));
  check("…one that throws has its failed() called and the error thrown to whoever pushed it", error == "always" && hooked.join() == "sync: always", hooked.join());
}
ran.length = 0;
await manager.push(new Greet("first"));
await manager.push(new Greet("second").onQueue("other"));
await manager.push(new Greet("third").delay(60));
check("array: jobs kept on their queues (the connection's default, or the job's own), by when they may run", await arrayQueue.size("default") == 2 && await arrayQueue.size("other") == 1 && ran.length == 0);

// ---------- A worker ----------
const lines = [];
const result = await work({ output: line => lines.push(line) });
check("a worker runs what's ready, oldest first, and leaves what's delayed: the job made again, its constructor not run", ran.join() == "first" && result.processed == 1 && result.failed == 0 && await arrayQueue.size("default") == 1, ran.join());
check("…telling what it does, line by line", lines.join("|") == "Processing: Greet|Processed:  Greet", lines.join("|"));
later(61);
await work();
check("…the delayed one once its time has come", ran.join() == "first,third");
Date.now = realNow;
ran.length = 0;
await manager.push(new Greet("low").onQueue("low"));
await manager.push(new Greet("high").onQueue("high"));
await work({ queues: ["high", "low", "other"] });
check("queues in the order asked: the first first", ran.join() == "high,low,second", ran.join());
ran.length = 0;
for(const name of ["a", "b", "c"])
  await manager.push(new Greet(name));
const limited = await work({ maxJobs: 2 });
const once = await work({ once: true });
check("maxJobs and once: stops after that many", limited.processed == 2 && once.processed == 1 && ran.join() == "a,b,c");

// Tries and backoff.
ran.length = 0;
await manager.push(new Flaky("f", 2));
const first = await work();
check("a job that throws is released to be tried again after its backoff, the first of its list", first.processed == 1 && ran.length == 0 && await arrayQueue.size("default") == 1 && arrayQueue.jobs[0].attempts == 1 && arrayQueue.jobs[0].availableAt >= Math.floor(realNow() / 1000) + 5);
later(6);
await work();
check("…then the second, 10 seconds", ran.length == 0 && arrayQueue.jobs[0].attempts == 2 && arrayQueue.jobs[0].availableAt >= Math.floor(realNow() / 1000) + 15);
later(17);
await work();
Date.now = realNow;
check("…and runs on its last try, done", ran.join() == "f done" && await arrayQueue.size("default") == 0 && (await failedJobs.all()).length == 0);

// Failing for good.
hooked.length = 0;
const failLines = [];
await manager.push(new Doomed("d"));
const doomed = await work({ output: line => failLines.push(line) });
const [failed] = await failedJobs.all();
check("a job that has had its tries fails for good: deleted, kept with the failed ones, with its error's stack, its failed() told", doomed.failed == 1 && await arrayQueue.size("default") == 0 && failed?.queue == "default" && failed.connection == "array" && payloadOf(failed.payload).job == "Doomed" && failed.exception.startsWith("TypeError: always\n    at ") && hooked.join() == "d: always", JSON.stringify(failed));
check("…a worker's tries for a job that doesn't say: 1", (await (async () => { await manager.push(new Greet("x")); return true; })()) && await (async () => {
  class Once extends Job {
    handle() {
      throw new Error("once");
    }
  }

  registerJobs(app, [Once]);
  await manager.push(new Once());
  const result = await work();

  return result.failed == 1 && (await failedJobs.all()).length == 2;
})());
await work();
check("…the output says so", failLines.some(line => line.startsWith("Failed:     Doomed (attempt 1 of 2)")) && failLines.some(line => line.startsWith("FAILED:     Doomed: always")), failLines.join("|"));

// Timeout, the unknown, the malformed.
await failedJobs.flush();
await manager.push(new Slow());
const slow = await work();
const [slowFailed] = await failedJobs.all();
check("a job that runs past its timeout is a failure, and the worker goes on", slow.failed == 1 && slowFailed.exception.startsWith("Error: Slow ran longer than its timeout, 0.05 seconds."), slowFailed?.exception);
await failedJobs.flush();
await arrayQueue.push({ job: null, payload: JSON.stringify({ job: "Ghost", data: {} }), queue: "default", availableAt: 0 });
await arrayQueue.push({ job: null, payload: "not json", queue: "default", availableAt: 0 });
const odd = await work();
const [ghost] = await failedJobs.all();
check("a job no class is known for fails, naming what to do; a payload that isn't one is dropped", odd.processed == 2 && odd.failed == 2 && (await failedJobs.all()).length == 1 && ghost.exception.includes("The job Ghost isn't known: put its class in app/Jobs, or register it with registerJobs()") && await arrayQueue.size("default") == 0, ghost?.exception);

// Stopping.
{
  const idle = new Worker(app);
  const started = realNow();
  const running = idle.run({ sleep: 30 });

  setTimeout(() => idle.stop(), 50);
  const stopped = await running;
  check("a worker asleep for 30 seconds stops when told, at once", stopped.processed == 0 && realNow() - started < 2000, String(realNow() - started));
}

// ---------- The facade, Job.dispatch(), Queue.fake() ----------
const facade = make();
const facadeQueue = facade.make(QueueManager).connection("array");
const facadeWork = () => new Worker(facade).run({ stopWhenEmpty: true, sleep: 0.01 });

ran.length = 0;
await Greet.dispatch("dispatched");
await Queue.later(60, new Greet("later"));
check("Job.dispatch() makes the job and pushes it; Queue.later() after the seconds given; Queue.size()", await Queue.size() == 2 && ran.length == 0);
await facadeWork();
check("…the worker runs what's ready", ran.join() == "dispatched" && await Queue.size() == 1);
facadeQueue.jobs.length = 0;
{
  const fake = Queue.fake();

  check("Queue.fake(): nothing pushed yet", !throwsAssertion(() => fake.assertNothingPushed()) && fake instanceof QueueFake);
  await Greet.dispatch("one");
  await Queue.push(new Greet("two").onQueue("mail").delay(5));
  check("…what's pushed kept, not queued", fake.pushedJobs.length == 2 && fake.pushedJobs[1].queue == "mail" && fake.pushedJobs[1].delay == 5 && fake.pushedJobs[0].queue == "default" && await facadeQueue.size("default") == 0);
  check("…assertPushed(), with a check; assertPushedTimes(); assertNotPushed()", !throwsAssertion(() => fake.assertPushed(Greet, (job, queue) => job.name == "two" && queue == "mail")) && !throwsAssertion(() => fake.assertPushedTimes(Greet, 2)) && !throwsAssertion(() => fake.assertNotPushed(Flaky)));
  check("…each failing, as node:assert's AssertionError, when it doesn't hold", throwsAssertion(() => fake.assertPushed(Flaky)) && throwsAssertion(() => fake.assertPushed(Greet, job => job.name == "three")) && throwsAssertion(() => fake.assertPushedTimes(Greet, 1)) && throwsAssertion(() => fake.assertNotPushed(Greet)) && throwsAssertion(() => fake.assertNothingPushed()));
}

// ---------- Finding jobs ----------
const queueUrl = new URL("../build/index.js", import.meta.url).href;
{
  const base = await mkdtemp(join(tmpdir(), "coven-queue-"));
  const settings = { queue: { default: "array", connections: { array: { driver: "array" } }, failed: { driver: "array" }, paths: ["app/Jobs"] } };
  const found = async files => {
    const root = await mkdtemp(join(base, "app-"));

    await mkdir(join(root, "app", "Jobs", "Nested"), { recursive: true });

    for(const [name, contents] of Object.entries(files))
      await writeFile(join(root, "app", "Jobs", name), contents);

    const discovering = new Application({ basePath: root, providers: [QueueServiceProvider], config: settings });
    const coven = discovering.make(QueueManager);
    const job = text => `import { Job } from "${queueUrl}";\nexport default class ${text} extends Job { handle() { globalThis.discovered = (globalThis.discovered ?? []).concat("${text}"); } }\n`;

    return { discovering, coven, job };
  };
  const { discovering, coven, job } = await found({});

  await writeFile(join(discovering.basePath, "app", "Jobs", "Report.ts"), job("Report"));
  await writeFile(join(discovering.basePath, "app", "Jobs", "Nested", "Reminder.ts"), job("Reminder"));
  await coven.connection().push({ job: null, payload: JSON.stringify({ job: "Report", data: {} }), queue: "default", availableAt: 0 });
  await coven.connection().push({ job: null, payload: JSON.stringify({ job: "Reminder", data: {} }), queue: "default", availableAt: 0 });
  const done = await new Worker(discovering).run({ stopWhenEmpty: true, sleep: 0.01 });
  check("the worker finds the jobs in app/Jobs, and in its folders, and runs them from their payloads alone", done.processed == 2 && done.failed == 0 && globalThis.discovered.join() == "Report,Reminder", String(globalThis.discovered));

  const wrong = await found({ "Notes.ts": "export default 42;\n" });
  const duplicates = await found({ "A.ts": `import { Job } from "${queueUrl}";\nexport default class Same extends Job { handle() {} }\n`, "B.ts": `import { Job } from "${queueUrl}";\nexport default class Same extends Job { handle() {} }\n` });
  check("…a file there that isn't a job is an error, naming it; two jobs of one name too", (await throws(() => new Worker(wrong.discovering).run({ stopWhenEmpty: true }))).endsWith("Notes.ts is in a jobs folder, but its default export isn't a job.") && (await throws(() => new Worker(duplicates.discovering).run({ stopWhenEmpty: true }))).startsWith("Two jobs are named Same: app/Jobs/A.ts and app/Jobs/B.ts."));
}

// ---------- The commands ----------
{
  const base = await mkdtemp(join(tmpdir(), "coven-queue-cmd-"));

  await mkdir(join(base, "database", "migrations"), { recursive: true });

  const commandApp = new Application({ basePath: base, providers: [DatabaseServiceProvider, QueueServiceProvider], config: { ...config, database: { default: "mysql", connections: { mysql: { driver: "mysql", database: "none" } } } } });

  registerJobs(commandApp, jobs);

  const sink = () => {
    const stream = { text: "", write(chunk) { stream.text += chunk; } };

    return stream;
  };
  const coven = async argv => {
    const out = sink();
    const code = await new ConsoleKernel(commandApp, { stdout: out, stderr: out }).handle(argv);

    return { code, out: out.text };
  };
  const commandQueue = commandApp.make(QueueManager);

  const empty = await coven(["queue:failed"]);
  await commandQueue.connection().push({ job: new Doomed("c"), payload: serialise(new Doomed("c")), queue: "default", availableAt: 0 });
  const worked = await coven(["queue:work", "--stop-when-empty", "--sleep=0.01"]);
  const listed = await coven(["queue:failed"]);
  const [kept] = await commandQueue.failed().all();
  check("queue:work runs the jobs and says what it ran; queue:failed lists what failed, and says if nothing did", empty.out.includes("No failed jobs.") && worked.code == 0 && worked.out.includes("FAILED:     Doomed: always") && worked.out.includes("Stopped after 2 runs of jobs; 1 failed for good.") && listed.out.includes("Doomed") && listed.out.includes(kept.uuid), worked.out + listed.out);

  const retried = await coven(["queue:retry", String(kept.id)]);
  check("queue:retry pushes a failed job again, by id, and takes it from the failed ones", retried.code == 0 && retried.out.includes(`Pushed ${kept.uuid} onto the default queue.`) && (await commandQueue.failed().all()).length == 0 && await commandQueue.connection().size("default") == 1, retried.out);
  const missing = await coven(["queue:retry", "999"]);
  check("…one there isn't: said, and a failing exit", missing.code == 1 && missing.out.includes("No failed job matches 999."));
  await coven(["queue:work", "--stop-when-empty", "--sleep=0.01"]);
  const [again] = await commandQueue.failed().all();
  const retryAll = await coven(["queue:retry", "all"]);
  await coven(["queue:work", "--stop-when-empty", "--sleep=0.01"]);
  const forgot = await coven(["queue:forget", String((await commandQueue.failed().all())[0]?.uuid)]);
  const forgotNone = await coven(["queue:forget", "nope"]);
  await commandQueue.failed().log({ uuid: "u1", connection: "array", queue: "default", payload: "{}", exception: "x", failedAt: 1 });
  await commandQueue.failed().log({ uuid: "u2", connection: "array", queue: "default", payload: "{}", exception: "x", failedAt: 1 });
  const flushed = await coven(["queue:flush"]);
  check("…all of them; queue:forget deletes one, by uuid; queue:flush all, counting them", again && retryAll.code == 0 && forgot.out.includes("The failed job was deleted.") && forgotNone.code == 1 && flushed.out.includes("2 failed jobs were deleted."), retryAll.out + forgot.out + flushed.out);

  const made = await coven(["make:queue-table"]);
  const files = (await readdir(join(base, "database", "migrations"))).sort();
  const jobsStub = await readFile(join(base, "database", "migrations", files[0] ?? ""), "utf8");
  check("make:queue-table writes the jobs table's migration and the failed jobs'", made.code == 0 && files.length == 2 && /_create_jobs_table\.ts$/.test(files[0]) && /_create_failed_jobs_table\.ts$/.test(files[1]) && jobsStub.includes('table.unsignedBigInteger("available_at");'), made.out);
}

// ---------- Restarting ----------
{
  const withCache = (settings = config) => {
    const restarting = new Application({ providers: [CacheServiceProvider, QueueServiceProvider], config: { ...settings, cache: { default: "array", stores: { array: { driver: "array" } } } } });

    registerJobs(restarting, [...jobs, Signalling]);

    return restarting;
  };
  const ask = restarting => restarting.make(CacheManager).store().forever(RESTART_KEY, `asked-${Math.random()}`);
  let restartApp;

  class Signalling extends Job {
    handle() {
      ran.push("signalled");

      return ask(restartApp);
    }
  }

  restartApp = withCache();
  const restartQueue = restartApp.make(QueueManager);
  const restartDriver = restartQueue.connection();

  ran.length = 0;
  await restartQueue.push(new Greet("before"));
  await restartQueue.push(new Signalling());
  await restartQueue.push(new Greet("after one"));
  await restartQueue.push(new Greet("after two"));
  const stoppedAt = await new Worker(restartApp).run({ stopWhenEmpty: true, sleep: 0.01 });
  check("queue:restart: a worker stops between jobs once it's been asked, leaving what's left for the one that starts again", stoppedAt.restarted === true && stoppedAt.processed == 2 && ran.join() == "before,signalled" && await restartDriver.size("default") == 2, `${stoppedAt.processed} ${ran.join()}`);

  const again = await new Worker(restartApp).run({ stopWhenEmpty: true, sleep: 0.01 });
  check("…a worker that starts after a signal isn't stopped by it: it's the signal as it was when it started that counts", again.restarted === false && again.processed == 2 && ran.join() == "before,signalled,after one,after two", ran.join());

  const idleApp = withCache();
  const idle = new Worker(idleApp).run({ sleep: 0.05 });
  const waited = Date.now();

  await new Promise(resolve => setTimeout(resolve, 120));
  await ask(idleApp);
  const woke = await idle;
  check("…one with nothing to run notices when it wakes, and stops", woke.restarted === true && woke.processed == 0 && Date.now() - waited < 1500, String(Date.now() - waited));

  const sink = () => {
    const stream = { text: "", write(chunk) { stream.text += chunk; } };

    return stream;
  };
  const coven = async (application, argv) => {
    const out = sink();
    const code = await new ConsoleKernel(application, { stdout: out, stderr: out }).handle(argv);

    return { code, out: out.text };
  };
  const commandApp = withCache();
  const working = coven(commandApp, ["queue:work", "--sleep=0.05"]);

  await new Promise(resolve => setTimeout(resolve, 150));
  const restarted = await new ConsoleKernel(commandApp, { stdout: sink(), stderr: sink() }).call("queue:restart");
  const ended = await working;
  check("the commands: queue:restart asks, queue:work says it stopped for a restart, and ends with 0 for a supervisor to start again", restarted == 0 && ended.code == 0 && ended.out.includes("A restart was asked for: stopping.") && ended.out.includes("It stopped for a restart"), ended.out);

  const asking = await coven(withCache(), ["queue:restart"]);
  check("…queue:restart says what it did, and warns that the array cache is one process's", asking.code == 0 && asking.out.includes("Asked the workers to restart") && asking.out.includes("array store"), asking.out);
  const bare = new Application({ providers: [QueueServiceProvider], config });
  const none = await coven(bare, ["queue:restart"]);
  check("…with no cache to carry it, it says so", none.code == 1 && none.out.includes("goes through the cache, and the app has none"), none.out);
  const unreachable = await new Worker(bare).run({ stopWhenEmpty: true, sleep: 0.01 });
  check("a worker with no cache never restarts: nothing could tell it to", unreachable.restarted === false);
}

// ---------- The configuration ----------
const refusal = value => {
  try {
    queueConfigOf(value);

    return null;
  } catch(error) {
    return error.message;
  }
};

check("the configuration: with none, jobs run as they're pushed (sync), failed jobs in a table, from app/Jobs", queueConfigOf(undefined).default == "sync" && queueConfigOf(undefined).failed.driver == "database" && queueConfigOf(undefined).paths.join() == "app/Jobs");
check("…a database connection's defaults: the jobs table, the default queue, 90 seconds; retryAfter as text, as an environment gives it", JSON.stringify(queueConfigOf({ default: "database", connections: { database: { driver: "database", retryAfter: "30" } } }).connections.database) == '{"driver":"database","connection":null,"table":"jobs","queue":"default","retryAfter":30}');
check("…what it can't be: said", refusal({ connections: { x: { driver: "redis" } } }) == `The queue configuration's connections.x.driver must be "sync", "array" or "database".` && refusal({ default: "nope" }) == "The queue configuration's default must name one of its connections (sync, database, array)." && refusal({ connections: { x: { driver: "database", retryAfter: 0 } }, default: "x" }) == "The queue configuration's connections.x.retryAfter must be the seconds a job taken may take, 1 or more." && refusal({ failed: { driver: "redis" } }) == `The queue configuration's failed.driver must be "database", "array" or "null".` && refusal({ paths: "app/Jobs" }) == "The queue configuration's paths must be a list of folders, from the app's base path, that jobs are in.");
check("…a connection no one named, asked for: an error", await throws(() => manager.connection("nope")) == "There's no queue connection named nope: the configuration has array, sync.");

// ---------- On MySQL, when there's MySQL at DB_HOST ----------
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
  const live = new Application({ providers: [DatabaseServiceProvider, QueueServiceProvider], config: {
    database: { default: "mysql", connections: { mysql: connection } },
    queue: { default: "database", connections: { database: { driver: "database", table: "coven_jobs", retryAfter: 90 } }, failed: { driver: "database", table: "coven_failed_jobs" }, paths: [] },
  } });

  registerJobs(live, jobs);

  const db = live.make(DatabaseManager);
  const schema = db.connection().schema();

  await schema.dropIfExists("coven_jobs");
  await schema.dropIfExists("coven_failed_jobs");
  await schema.create("coven_jobs", table => {
    table.id();
    table.string("queue").index();
    table.longText("payload");
    table.unsignedTinyInteger("attempts");
    table.unsignedBigInteger("reserved_at").nullable();
    table.unsignedBigInteger("available_at");
    table.unsignedBigInteger("created_at");
  });
  await schema.create("coven_failed_jobs", table => {
    table.id();
    table.string("uuid").unique();
    table.text("connection");
    table.text("queue");
    table.longText("payload");
    table.longText("exception");
    table.unsignedBigInteger("failed_at");
  });

  try {
    const coven = live.make(QueueManager);
    const driver = coven.connection();
    const liveWork = (options = {}) => new Worker(live).run({ stopWhenEmpty: true, sleep: 0.01, ...options });

    ran.length = 0;
    await coven.push(new Greet("one"));
    await coven.push(new Greet("later").delay(60));
    check("MySQL: a job pushed to the table, one delayed kept for its time", await db.table("coven_jobs").count() == 2 && await driver.size("default") == 2);

    const taken = await driver.pop(["default"]);
    check("…taken: its attempts counted, and it isn't ready to another worker", taken?.attempts == 1 && await driver.pop(["default"]) === null && await db.table("coven_jobs").where("id", taken.id).value("reserved_at") !== null);
    await taken.release(0);
    check("…released, ready again", (await driver.pop(["default"]))?.attempts == 2);
    await db.table("coven_jobs").delete();

    for(let index = 0; index < 5; index++)
      await coven.push(new Greet(`n${index}`));

    const grabs = await Promise.all(Array.from({ length: 12 }, () => driver.pop(["default"])));
    const got = grabs.filter(Boolean);
    check("MySQL: twelve workers at once take five jobs: each job one worker's", got.length == 5 && new Set(got.map(each => each.id)).size == 5 && got.every(each => each.attempts == 1), got.map(each => each.id).join());
    await Promise.all(got.map(each => each.delete()));
    check("…deleted when done", await db.table("coven_jobs").count() == 0);

    await coven.push(new Flaky("db", 0));
    const crashed = await driver.pop(["default"]);
    later(91);
    const reclaimed = await driver.pop(["default"]);
    Date.now = realNow;
    check("MySQL: a job whose worker died (taken longer ago than retryAfter) is ready again, its attempts counted", crashed?.attempts == 1 && reclaimed?.id == crashed.id && reclaimed.attempts == 2);
    await reclaimed.delete();

    await db.table("coven_jobs").delete();
    class Twice extends Job {
      constructor() {
        super();
        this.tries = 2;
      }

      handle() {
        ran.push("twice");
      }
    }

    registerJobs(live, [Twice]);
    await coven.push(new Twice());
    await driver.pop(["default"]);
    later(91);
    await driver.pop(["default"]);
    later(182);
    ran.length = 0;
    const exceeded = await liveWork();
    Date.now = realNow;
    const [overran] = await coven.failed().all();
    check("MySQL: a job taken more often than it has tries (its workers died) fails at once, not run", exceeded.failed == 1 && ran.length == 0 && overran?.exception.includes("Twice has been attempted too many times (2)."), overran?.exception);
    await coven.failed().flush();

    ran.length = 0;
    await coven.push(new Flaky("db2", 1));
    await liveWork();
    check("MySQL: a worker over the table: a failure released with its backoff, the table keeping it", ran.length == 0 && await db.table("coven_jobs").count() == 1 && await db.table("coven_jobs").value("attempts") == 1);
    later(6);
    await liveWork();
    Date.now = realNow;
    check("…and run when its time comes, the table empty after", ran.join() == "db2 done" && await db.table("coven_jobs").count() == 0);

    // Two processes, as two apps over the same cache table: one asks, the other's worker hears.
    const cacheConfig = { database: { default: "mysql", connections: { mysql: connection } }, cache: { default: "database", stores: { database: { driver: "database", table: "coven_restart_cache" } } }, queue: { default: "database", connections: { database: { driver: "database", table: "coven_jobs" } }, failed: { driver: "array" }, paths: [] } };
    const workerApp = new Application({ providers: [DatabaseServiceProvider, CacheServiceProvider, QueueServiceProvider], config: cacheConfig });
    const askerApp = new Application({ providers: [DatabaseServiceProvider, CacheServiceProvider, QueueServiceProvider], config: cacheConfig });
    const cacheSchema = workerApp.make(DatabaseManager).connection().schema();

    await cacheSchema.dropIfExists("coven_restart_cache");
    await cacheSchema.create("coven_restart_cache", table => {
      table.string("key").primary();
      table.mediumText("value");
      table.bigInteger("expiration").index();
    });

    const listening = new Worker(workerApp).run({ sleep: 0.05 });

    await new Promise(resolve => setTimeout(resolve, 150));
    await new ConsoleKernel(askerApp, { stdout: { write() {} }, stderr: { write() {} } }).call("queue:restart");
    const heard = await listening;
    await cacheSchema.dropIfExists("coven_restart_cache");
    await workerApp.make(DatabaseManager).disconnect();
    await askerApp.make(DatabaseManager).disconnect();
    check("MySQL: queue:restart from one process stops a worker in another, through the database cache", heard.restarted === true);

    await coven.push(new Doomed("dd"));
    await liveWork();
    const keptRows = await coven.failed().all();
    check("MySQL: failed for good into the failed jobs table, with its exception, to find by id or uuid", keptRows.length == 1 && keptRows[0].exception.startsWith("TypeError: always") && (await coven.failed().find(String(keptRows[0].id)))?.uuid == keptRows[0].uuid && (await coven.failed().find(keptRows[0].uuid))?.id == keptRows[0].id);
    check("…forgotten, flushed", await coven.failed().forget(keptRows[0].uuid) && !await coven.failed().forget("nope") && await coven.failed().flush() == 0);
  } finally {
    Date.now = realNow;
    await schema.dropIfExists("coven_jobs");
    await schema.dropIfExists("coven_failed_jobs");
    await db.disconnect();
  }
}

function throwsAssertion(run) {
  try {
    run();

    return false;
  } catch(error) {
    return error instanceof AssertionError;
  }
}
