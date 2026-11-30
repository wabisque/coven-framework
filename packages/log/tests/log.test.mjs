// Logging (H27): a record written as Laravel's line — time, environment, level, message, context, an error's stack and
// what caused it; the levels and what a channel wants; files, one or a day's, the old days removed; stacks; the
// configuration; the Log facade and Log.fake(); a destination that fails not breaking the caller.
import { AssertionError } from "node:assert";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ArrayHandler, DailyFileHandler, FileHandler, Log, Logger, LogManager, LogServiceProvider, StderrHandler } = await import("@coven-js/log");
const { dailyPath, formatRecord, logConfigOf } = await import("@coven-js/log/internal/log");

const record = (level, message, context = {}, time = new Date("2026-11-29T04:50:07.123Z")) => ({ time, level, channel: "local", message, context });
const folder = mkdtempSync(join(tmpdir(), "coven-log-"));

// The line.
check("a record as Laravel's line: time (UTC), environment, level, message, context as JSON", formatRecord(record("error", "The mail wasn't sent", { user: 7, to: "ama@mensah.test" })) == `[2026-11-29 04:50:07] local.ERROR: The mail wasn't sent {"user":7,"to":"ama@mensah.test"}\n`);
check("…no context, no braces", formatRecord(record("info", "Started")) == "[2026-11-29 04:50:07] local.INFO: Started\n");
check("…a line break in the message is written out, so what's typed can't pass for lines of its own", formatRecord(record("warning", "Bad input: a\n[2026-01-01 00:00:00] local.CRITICAL: forged")) == "[2026-11-29 04:50:07] local.WARNING: Bad input: a\\n[2026-01-01 00:00:00] local.CRITICAL: forged\n");
check("…a bigint as text, an error in the context as its class and message, a cycle said so, not thrown", formatRecord(record("debug", "x", { id: 10n, failure: new RangeError("too far") })) == `[2026-11-29 04:50:07] local.DEBUG: x {"id":"10","failure":{"error":"RangeError","message":"too far"}}\n` && formatRecord(record("debug", "x", (() => { const loop = {}; loop.loop = loop; return { loop }; })())).includes("can't be written"));
const cause = new Error("connection refused");
const failure = new TypeError("The mail wasn't sent", { cause });
const written = formatRecord(record("error", "Sending failed", { exception: failure, user: 7 }));
check("…an `exception` in the context: not in the JSON but its stack on the lines after, and what caused it", written.startsWith(`[2026-11-29 04:50:07] local.ERROR: Sending failed {"user":7}\n`) && written.includes("TypeError: The mail wasn't sent\n    at ") && written.includes("\nCaused by: Error: connection refused\n    at ") && !written.split("\n")[0].includes("exception"), written.slice(0, 300));

// Levels and what a channel wants; an error as the message.
{
  const everything = new ArrayHandler();
  const serious = new ArrayHandler();
  const logger = new Logger("test", "local", [{ handler: everything, level: "debug" }, { handler: serious, level: "error" }]);

  for(const level of ["emergency", "alert", "critical", "error", "warning", "notice", "info", "debug"])
    logger[level](`a ${level}`);

  check("the eight levels of PSR-3, each a method; a destination takes those as serious as its level and more", everything.records.map(each => each.level).join() == "emergency,alert,critical,error,warning,notice,info,debug" && serious.records.map(each => each.level).join() == "emergency,alert,critical,error");
  logger.error(failure, { user: 7 });
  const kept = everything.records.at(-1);

  check("…an error as the message: its message, and itself as the context's exception, with what else is given", kept.message == "The mail wasn't sent" && kept.context.exception === failure && kept.context.user === 7);
  check("…a logger's records, for an array channel: what its array destinations kept", logger.records.length == everything.records.length + serious.records.length && logger.records.every(each => each.channel == "local"));
}

// A destination that fails doesn't break the caller.
{
  const written = [];
  const original = process.stderr.write;

  process.stderr.write = text => { written.push(String(text)); return true; };

  let thrown = null;
  const survivor = new ArrayHandler();

  try {
    new Logger("test", "local", [{ handler: { handle() { throw new Error("disk full"); } }, level: "debug" }, { handler: survivor, level: "debug" }]).error("kept anyway");
  } catch(error) {
    thrown = error;
  } finally {
    process.stderr.write = original;
  }

  check("a destination that fails is written about on the console, not thrown, and the others still get the record", thrown === null && survivor.records.length == 1 && written.join().includes("failed: disk full"), written.join());
}

// Files.
{
  const single = join(folder, "single", "app.log");
  const handler = new FileHandler(single);

  handler.handle(record("error", "first"));
  handler.handle(record("info", "second"));
  check("a single file: it and its folder made when first written, each record a line after the last", readFileSync(single, "utf8") == "[2026-11-29 04:50:07] local.ERROR: first\n[2026-11-29 04:50:07] local.INFO: second\n");

  // Its folder taken away while it's running, as a clean-up or a rotation might: made again, and the line written.
  const clearing = new FileHandler(join(folder, "cleared", "app.log"));

  clearing.handle(record("error", "before"));
  rmSync(join(folder, "cleared"), { recursive: true });
  clearing.handle(record("error", "after"));
  check("a file whose folder is removed while it's in use is written to all the same: the folder made again", readFileSync(join(folder, "cleared", "app.log"), "utf8") == "[2026-11-29 04:50:07] local.ERROR: after\n");

  const daily = join(folder, "daily", "coven.log");

  mkdirSync(join(folder, "daily"));
  for(const name of ["coven-2026-11-01.log", "coven-2026-11-15.log", "coven-2026-11-16.log", "coven-2026-11-28.log", "other.log", "coven-notes.log", "coven-2026-11-01.txt"])
    writeFileSync(join(folder, "daily", name), "old\n");

  const handlerDaily = new DailyFileHandler(daily, 14);

  handlerDaily.handle(record("error", "today"));

  const names = () => readdirSync(join(folder, "daily")).join();
  const prunedFirst = ["coven-2026-11-01.log", "coven-2026-11-15.log"].every(name => !existsSync(join(folder, "daily", name))) && ["coven-2026-11-16.log", "coven-2026-11-28.log", "other.log", "coven-notes.log", "coven-2026-11-01.txt"].every(name => existsSync(join(folder, "daily", name)));

  handlerDaily.handle(record("error", "again today"));
  handlerDaily.handle(record("error", "tomorrow", {}, new Date("2026-11-30T00:00:01Z")));

  check("daily: a file for each day (UTC), named by it", readFileSync(join(folder, "daily", "coven-2026-11-29.log"), "utf8") == "[2026-11-29 04:50:07] local.ERROR: today\n[2026-11-29 04:50:07] local.ERROR: again today\n" && readFileSync(join(folder, "daily", "coven-2026-11-30.log"), "utf8") == "[2026-11-30 00:00:01] local.ERROR: tomorrow\n" && dailyPath("/var/log/coven.log", new Date("2026-11-29T23:59:59Z")) == "/var/log/coven-2026-11-29.log");
  check("…the first record of a day removes the days' files older than the days kept (14 days: on the 29th, 16 Nov stays and 15 Nov goes), and nothing else", prunedFirst, names());
  check("…and the next day's, one more (16 Nov goes on the 30th)", !existsSync(join(folder, "daily", "coven-2026-11-16.log")) && existsSync(join(folder, "daily", "coven-2026-11-28.log")) && existsSync(join(folder, "daily", "other.log")) && existsSync(join(folder, "daily", "coven-notes.log")) && existsSync(join(folder, "daily", "coven-2026-11-01.txt")), names());
}

// The console.
{
  const lines = [];

  new StderrHandler(text => lines.push(text)).handle(record("error", "to the console"));
  check("the console's handler writes the line, to a stream of its choosing", lines.join() == "[2026-11-29 04:50:07] local.ERROR: to the console\n");
}

// Channels from the configuration, through the app.
const config = {
  app: { env: "testing", name: "Ledger" },
  logging: {
    default: "stack",
    channels: {
      stack: { driver: "stack", channels: ["memory", "high"] },
      memory: { driver: "array" },
      high: { driver: "array", level: "error" },
      file: { driver: "single", path: "storage/logs/app.log" },
      nothing: { driver: "null" },
    },
  },
};
const base = join(folder, "app");
const app = new Application({ providers: [LogServiceProvider], basePath: base, config });
const manager = app.make(LogManager);

Log.warning("a warning");
Log.error("an error", { user: 7 });
const stack = manager.channel();
check("the default channel, a stack: each of its channels gets the record, by its own level", stack.destinations.length == 2 && stack.destinations[0].handler.records.map(each => each.level).join() == "warning,error" && stack.destinations[1].handler.records.map(each => each.level).join() == "error" && stack.destinations[0].handler.records[0].channel == "testing");
check("…a channel made once; one by name; several made on the spot; null writes nowhere", manager.channel() === stack && manager.channel("memory") === manager.channel("memory") && manager.stack(["memory", "high"]).destinations.length == 2 && manager.channel("nothing").destinations.length == 0);

Log.channel("file").info("in a file", { path: "relative" });
const appLog = readFileSync(join(base, "storage", "logs", "app.log"), "utf8");

check("a file's path is from the app's base path", /^\[\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\] testing\.INFO: in a file \{"path":"relative"\}\n$/.test(appLog), appLog);

// Log.fake().
{
  const fake = Log.fake();

  check("Log.fake(): nothing logged yet", !throwsAssertion(() => fake.assertNothingLogged()));
  Log.channel("file").error("kept, not written");
  Log.info("another", { id: 1 });
  Log.error(new Error("boom"));
  check("…what's logged kept, by every channel, nothing written", fake.logged().length == 3 && fake.logged("error").length == 2 && manager.channel("file").records.length == 0 && !readFileSync(join(base, "storage", "logs", "app.log"), "utf8").includes("kept, not written"));
  check("…assertLogged(), with a check; assertLoggedTimes(); assertNotLogged()", !throwsAssertion(() => fake.assertLogged("info", each => each.context.id === 1)) && !throwsAssertion(() => fake.assertLoggedTimes("error", 2)) && !throwsAssertion(() => fake.assertNotLogged("critical")));
  check("…each failing, as node:assert's AssertionError, when it doesn't hold", throwsAssertion(() => fake.assertLogged("critical")) && throwsAssertion(() => fake.assertLogged("info", each => each.context.id === 2)) && throwsAssertion(() => fake.assertLoggedTimes("error", 1)) && throwsAssertion(() => fake.assertNotLogged("info")) && throwsAssertion(() => fake.assertNothingLogged()));
}

// What nothing caught (H29).
{
  const fake = Log.fake();
  const exits = [];
  // The test runner listens for these too, and would take what's emitted here for a failure of its own: put aside while they are.
  const aside = ["unhandledRejection", "uncaughtException"].map(event => [event, process.listeners(event)]);

  for(const [event] of aside)
    process.removeAllListeners(event);

  const before = process.listenerCount("unhandledRejection");
  const uninstall = Log.handleUncaught({ exit: code => exits.push(code) });

  process.emit("unhandledRejection", new RangeError("forgotten await"), Promise.resolve());
  process.emit("uncaughtException", new Error("a second one, while ending"), "uncaughtException");
  const [critical, ...rest] = fake.logged("critical");
  check("an unhandled rejection is logged as critical, with its stack and which kind it was, and the process told to end with 1 — once, a second while ending ignored", rest.length == 0 && critical?.message == "forgotten await" && critical.context.type == "unhandledRejection" && critical.context.exception instanceof RangeError && exits.join() == "1", JSON.stringify(exits));
  uninstall();
  check("…taken off, its listeners gone", process.listenerCount("unhandledRejection") == before && process.listenerCount("uncaughtException") == 0);

  const second = Log.handleUncaught({ exit: code => exits.push(code) });

  process.emit("uncaughtException", new Error("thrown in a timer"), "uncaughtException");
  process.emit("unhandledRejection", "just text", Promise.resolve());
  second();

  const third = Log.handleUncaught({ exit: code => exits.push(code) });

  process.emit("unhandledRejection", "just text", Promise.resolve());
  third();

  for(const [event, listeners] of aside)
    for(const listener of listeners)
      process.on(event, listener);

  const [, exception, text] = fake.logged("critical");
  check("…an uncaught exception the same; a rejection that isn't an error, said as what it is", exception?.message == "thrown in a timer" && exception.context.type == "uncaughtException" && text?.message == "Unhandled promise rejection: just text" && text.context.exception === undefined, JSON.stringify(fake.logged("critical").map(each => each.message)));
}
{
  const dir = mkdtempSync(join(tmpdir(), "coven-log-uncaught-"));
  const script = `
    import { Application } from ${JSON.stringify(import.meta.resolve("@coven-js/foundation"))};
    import { Log, LogServiceProvider } from ${JSON.stringify(import.meta.resolve("@coven-js/log"))};
    new Application({ basePath: ${JSON.stringify(dir)}, providers: [LogServiceProvider], config: { app: { env: "production" }, logging: { default: "single", channels: { single: { driver: "single", path: "storage/logs/app.log" } } } } });
    Log.handleUncaught();
    if(process.env.KIND == "rejection") Promise.reject(new Error("forgot to await"));
    else setTimeout(() => { throw new Error("thrown in a timer"); }, 10);
    setTimeout(() => console.log("still running"), 600);
  `;
  const run = kind => spawnSync(process.execPath, ["--input-type=module", "--eval", script], { encoding: "utf8", env: { ...process.env, KIND: kind } });
  const rejected = run("rejection");
  const thrown = run("exception");
  const written = readFileSync(join(dir, "storage", "logs", "app.log"), "utf8");
  check("in a real process: a promise nobody awaited is logged to the file as critical with its stack, and the process ends with 1, not carrying on", rejected.status == 1 && !rejected.stdout.includes("still running") && /\] production\.CRITICAL: forgot to await \{"type":"unhandledRejection"\}\nError: forgot to await\n    at /.test(written), `${rejected.status} ${rejected.stderr.slice(0, 200)} ${written.slice(0, 300)}`);
  check("…an exception thrown in a timer the same", thrown.status == 1 && !thrown.stdout.includes("still running") && /production\.CRITICAL: thrown in a timer \{"type":"uncaughtException"\}\nError: thrown in a timer\n    at /.test(written), `${thrown.status} ${thrown.stderr.slice(0, 200)}`);
}

// The configuration.
const refusal = value => {
  try {
    logConfigOf(value);

    return null;
  } catch(error) {
    return error.message;
  }
};

check("the configuration: the console with none", logConfigOf(undefined).default == "stderr" && logConfigOf(undefined).channels.stderr.driver == "stderr");
check("…defaults: debug for a level, storage/logs/coven.log and 14 days for a daily file; days as text, as an environment gives them", JSON.stringify(logConfigOf({ channels: { f: { driver: "daily" }, g: { driver: "daily", days: "7", level: "warning", path: "x.log" }, stderr: { driver: "stderr" } } }).channels) == '{"f":{"driver":"daily","level":"debug","path":"storage/logs/coven.log","days":14},"g":{"driver":"daily","level":"warning","path":"x.log","days":7},"stderr":{"driver":"stderr","level":"debug"}}');
check("…what it can't be: said", refusal({ channels: { x: { driver: "syslog" } } }) == `The logging configuration's channels.x.driver must be "stack", "single", "daily", "stderr", "array" or "null".` && refusal({ channels: { x: { driver: "stderr", level: "loud" } } }) == "The logging configuration's channels.x.level must be one of emergency, alert, critical, error, warning, notice, info, debug." && refusal({ channels: { x: { driver: "daily", days: 0 } } }) == "The logging configuration's channels.x.days must be how many days' files to keep, 1 or more." && refusal({ default: "nope" }) == "The logging configuration's default must name one of its channels (stderr, array, null)." && refusal({ default: "s", channels: { s: { driver: "stack", channels: ["gone"] } } }) == "The logging configuration's channels.s has a channel the configuration hasn't: gone." && refusal({ channels: { s: { driver: "stack", channels: [] } } }) == "The logging configuration's channels.s.channels must be a list of the channels it writes to.");
check("…a stack that holds itself is refused when it's asked for, not looped", (() => {
  try {
    new LogManager(logConfigOf({ default: "a", channels: { a: { driver: "stack", channels: ["b"] }, b: { driver: "stack", channels: ["a"] } } })).channel();

    return "no error";
  } catch(error) {
    return error.message;
  }
})() == "The log channel a is in its own stack: a → b → a.");

function throwsAssertion(run) {
  try {
    run();

    return false;
  } catch(error) {
    return error instanceof AssertionError;
  }
}
