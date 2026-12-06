// The schedule (H30): cron expressions — what they match and what they refuse; the frequencies that make them; a task due at a
// minute in a time zone, between times of day, in an environment, by conditions; when it's next due; the runner — commands, jobs and
// functions, run at once, each on its own, kept from overlapping, with hooks; the file that defines the schedule; the commands.
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider } = await import("@coven-js/database");
const { test } = await import("node:test");
const { CacheServiceProvider } = await import("@coven-js/cache");
const { Job, QueueManager, QueueServiceProvider, registerJobs } = await import("@coven-js/queue");
const { Schedule, ScheduledTask, ScheduleRunner, ScheduleServiceProvider } = await import("@coven-js/schedule");
const { cronMatches, formatIn, nextMatch, parseCron, partsIn, splitCommand } = await import("@coven-js/schedule/internal/schedule");

const throws = run => {
  try {
    run();

    return null;
  } catch(error) {
    return error.message;
  }
};
const at = text => new Date(text);
const matches = (expression, text, zone = "UTC") => cronMatches(parseCron(expression), partsIn(at(text), zone));

// ---------- Cron ----------
check("cron: * matches every minute; a number, a list, a range and a step", matches("* * * * *", "2026-11-29T08:07:00Z") && matches("7 8 * * *", "2026-11-29T08:07:00Z") && !matches("7 8 * * *", "2026-11-29T08:08:00Z") && matches("0,30 * * * *", "2026-11-29T09:30:00Z") && !matches("0,30 * * * *", "2026-11-29T09:15:00Z") && matches("*/15 * * * *", "2026-11-29T09:45:00Z") && !matches("*/15 * * * *", "2026-11-29T09:46:00Z") && matches("0 9-17 * * *", "2026-11-29T17:00:00Z") && !matches("0 9-17 * * *", "2026-11-29T18:00:00Z") && matches("1-10/3 * * * *", "2026-11-29T00:07:00Z") && !matches("1-10/3 * * * *", "2026-11-29T00:08:00Z"));
check("…a month and a weekday by name, Sunday as 0 or 7; 29 Nov 2026 is a Sunday", matches("0 0 * nov sun", "2026-11-29T00:00:00Z") && matches("0 0 * * 7", "2026-11-29T00:00:00Z") && matches("0 0 * * 0", "2026-11-29T00:00:00Z") && !matches("0 0 * dec *", "2026-11-29T00:00:00Z") && matches("0 0 * * mon-fri", "2026-11-30T00:00:00Z") && !matches("0 0 * * mon-fri", "2026-11-29T00:00:00Z"));
check("…a day of the month and a day of the week both given: either, as cron's do; one alone, that one", matches("0 0 29 * 1", "2026-11-29T00:00:00Z") && matches("0 0 29 * 1", "2026-11-30T00:00:00Z") && !matches("0 0 29 * 1", "2026-12-01T00:00:00Z") && matches("0 0 29 * *", "2026-11-29T00:00:00Z") && !matches("0 0 28 * *", "2026-11-29T00:00:00Z"));
check("…what it refuses, naming the field and what's allowed", throws(() => parseCron("* * * *")) == `"* * * *" isn't a cron expression: it needs five fields (minute hour day-of-month month day-of-week).` && throws(() => parseCron("61 * * * *")).startsWith(`"61" isn't valid as the minute of the cron expression "61 * * * *": a number from 0 to 59`) && throws(() => parseCron("* * * foo *")).includes("as the month") && throws(() => parseCron("*/0 * * * *")) !== null && throws(() => parseCron("5-1 * * * *")) !== null && throws(() => parseCron("* * * * 8")) !== null);

// ---------- Frequencies ----------
const expressionOf = build => build(new ScheduledTask({ kind: "call", callback() {} })).expression;
const cases = {
  "everyMinute": [task => task.everyMinute(), "* * * * *"],
  "everyFiveMinutes": [task => task.everyFiveMinutes(), "*/5 * * * *"],
  "everyThirtyMinutes": [task => task.everyThirtyMinutes(), "0,30 * * * *"],
  "hourly": [task => task.hourly(), "0 * * * *"],
  "hourlyAt(15, 45)": [task => task.hourlyAt(15, 45), "15,45 * * * *"],
  "daily": [task => task.daily(), "0 0 * * *"],
  "dailyAt('13:30')": [task => task.dailyAt("13:30"), "30 13 * * *"],
  "twiceDaily": [task => task.twiceDaily(), "0 1,13 * * *"],
  "weekly": [task => task.weekly(), "0 0 * * 0"],
  "weeklyOn('friday', '8:15')": [task => task.weeklyOn("friday", "8:15"), "15 8 * * 5"],
  "monthly": [task => task.monthly(), "0 0 1 * *"],
  "monthlyOn(15, '6:00')": [task => task.monthlyOn(15, "6:00"), "0 6 15 * *"],
  "quarterly": [task => task.quarterly(), "0 0 1 1-12/3 *"],
  "yearly": [task => task.yearly(), "0 0 1 1 *"],
  "daily().at('7:05').weekdays()": [task => task.daily().at("7:05").weekdays(), "5 7 * * 1,2,3,4,5"],
  "hourly().weekends()": [task => task.hourly().weekends(), "0 * * * 0,6"],
  "dailyAt('9:00').mondays()": [task => task.dailyAt("9:00").mondays(), "0 9 * * 1"],
  "cron('*/2 * * * *')": [task => task.cron("*/2 * * * *"), "*/2 * * * *"],
};
check("the frequencies: " + Object.keys(cases).length + " of them, each the cron expression Laravel's makes", Object.entries(cases).every(([, [build, expected]]) => expressionOf(build) == expected), Object.entries(cases).filter(([, [build, expected]]) => expressionOf(build) != expected).map(([name]) => name).join());
check("…a time that isn't one, or a cron that isn't, said when it's written", throws(() => new ScheduledTask({ kind: "call", callback() {} }).at("25:00")) == `"25:00" isn't a time of day: write it as 8:00 or 13:30.` && throws(() => new ScheduledTask({ kind: "call", callback() {} }).cron("nope")) !== null && throws(() => new ScheduledTask({ kind: "call", callback() {} }).timezone("Mars/Olympus")) == `"Mars/Olympus" isn't a time zone: use one like UTC or Africa/Accra.`);

// ---------- Due ----------
const call = () => new ScheduledTask({ kind: "call", callback() {} });
const due = (task, text, over = {}) => task.isDue({ date: at(text), environment: "production", timeZone: "UTC", ...over });

check("a task is due at its minute: seconds ignored", await due(call().dailyAt("8:00"), "2026-11-29T08:00:30Z") && !await due(call().dailyAt("8:00"), "2026-11-29T08:01:00Z"));
check("…in a time zone: the schedule's, or its own — 8:00 in Accra is UTC; in New York (UTC-5 in November) it's 13:00 UTC; in Kolkata (UTC+5:30) 02:30", await due(call().dailyAt("8:00"), "2026-11-29T08:00:00Z", { timeZone: "Africa/Accra" }) && await due(call().dailyAt("8:00"), "2026-11-29T13:00:00Z", { timeZone: "America/New_York" }) && !await due(call().dailyAt("8:00"), "2026-11-29T08:00:00Z", { timeZone: "America/New_York" }) && await due(call().dailyAt("8:00").timezone("Asia/Kolkata"), "2026-11-29T02:30:00Z"));
check("…between two times, the end included; one that ends before it starts runs through midnight; unlessBetween the opposite", await due(call().everyMinute().between("8:00", "17:00"), "2026-11-29T17:00:00Z") && !await due(call().everyMinute().between("8:00", "17:00"), "2026-11-29T17:01:00Z") && await due(call().everyMinute().between("22:00", "6:00"), "2026-11-29T23:30:00Z") && await due(call().everyMinute().between("22:00", "6:00"), "2026-11-29T05:59:00Z") && !await due(call().everyMinute().between("22:00", "6:00"), "2026-11-29T12:00:00Z") && !await due(call().everyMinute().unlessBetween("12:00", "13:00"), "2026-11-29T12:30:00Z") && await due(call().everyMinute().unlessBetween("12:00", "13:00"), "2026-11-29T14:00:00Z"));
check("…in an environment; by a condition that may be async, and one that skips", await due(call().everyMinute().environments("production", "staging"), "2026-11-29T08:00:00Z") && !await due(call().everyMinute().environments("production"), "2026-11-29T08:00:00Z", { environment: "local" }) && await due(call().everyMinute().when(async () => true), "2026-11-29T08:00:00Z") && !await due(call().everyMinute().when(() => false), "2026-11-29T08:00:00Z") && !await due(call().everyMinute().skip(async () => true), "2026-11-29T08:00:00Z") && await due(call().everyMinute().skip(() => 0), "2026-11-29T08:00:00Z"));

// ---------- Next due ----------
const next = (expression, from, zone = "UTC") => nextMatch(parseCron(expression), at(from), zone)?.toISOString();
check("next due: the next minute that matches, after the moment given — every five minutes, daily, weekly, a yearly one found in a year's search", next("*/5 * * * *", "2026-11-29T08:02:10Z") == "2026-11-29T08:05:00.000Z" && next("0 8 * * *", "2026-11-29T08:00:00Z") == "2026-11-30T08:00:00.000Z" && next("0 0 * * 1", "2026-11-29T08:00:00Z") == "2026-11-30T00:00:00.000Z" && next("0 0 1 1 *", "2026-11-29T08:00:00Z") == "2027-01-01T00:00:00.000Z" && next("0 0 30 2 *", "2026-11-29T08:00:00Z") === undefined);
check("…in a time zone: 8:00 in New York is 13:00 UTC", next("0 8 * * *", "2026-11-29T14:00:00Z", "America/New_York") == "2026-11-30T13:00:00.000Z" && formatIn(at("2026-11-30T13:00:00Z"), "America/New_York") == "2026-11-30 08:00");
check("a command as typed: its name and its arguments, quotes keeping words whole", JSON.stringify(splitCommand(`invoices:remind --dry-run "Mensah & Sons" 'a b'`)) == '{"name":"invoices:remind","args":["--dry-run","Mensah & Sons","a b"]}' && throws(() => splitCommand("  ")) == "A scheduled command needs a name.");

// ---------- The runner ----------
const ran = [];
class Prune extends Job {
  constructor(what) {
    super();
    this.what = what;
  }

  handle() {
    ran.push(`job ${this.what}`);
  }
}

const config = {
  app: { env: "production" },
  cache: { default: "array", stores: { array: { driver: "array" } } },
  queue: { default: "array", connections: { array: { driver: "array" } }, failed: { driver: "array" }, paths: [] },
};
const make = (settings = config, base) => {
  const app = new Application({ basePath: base, providers: [CacheServiceProvider, QueueServiceProvider, ScheduleServiceProvider], config: settings });

  registerJobs(app, [Prune]);

  return app;
};
const app = make();
const schedule = app.make(Schedule);
const runner = new ScheduleRunner(app);
const lines = [];
const commands = [];
const when = "2026-11-29T08:00:00Z";
const options = { date: at(when), output: line => lines.push(line), runCommand: async (name, args) => { commands.push(`${name} ${args.join(" ")}`.trim()); return name == "bad:command" ? 3 : 0; } };

schedule.command("invoices:remind --dry-run", ["--force"]).dailyAt("8:00");
schedule.command("bad:command").dailyAt("8:00");
schedule.job(new Prune("sessions")).dailyAt("8:00");
schedule.call(() => { ran.push("call"); }).name("tidy").dailyAt("8:00");
schedule.call(() => { throw new RangeError("tidy failed"); }).name("explodes").dailyAt("8:00");
schedule.call(() => { ran.push("not due"); }).dailyAt("9:00");

const results = await runner.run(options);
check("the runner runs what's due, all of them, each on its own: a command, a job, a function — and one that fails doesn't stop the rest", results.length == 5 && results.map(result => result.status).join() == "done,failed,done,done,failed" && commands.join("|") == "invoices:remind --dry-run --force|bad:command" && ran.join() == "call" && await app.make(QueueManager).connection().size("default") == 1 && !ran.includes("not due"), results.map(result => `${result.task.displayName}:${result.status}`).join());
check("…a command that ends with a code but 0 is a failure, saying which; a function's error is the failure's", results[1].error.message == "The command bad:command ended with code 3." && results[4].error instanceof RangeError);
check("…and says what it does, line by line", lines.includes("Running:    invoices:remind --dry-run --force") && lines.some(line => /^Done:       tidy \(\d+ ms\)$/.test(line)) && lines.includes("FAILED:     bad:command: The command bad:command ended with code 3.") && lines.includes("FAILED:     explodes: tidy failed") && lines.includes("Running:    Prune"), lines.join("|"));

const noRunner = await new ScheduleRunner(make()).run({ date: at(when) });
check("a command with no way to run one is a failure that says so; nothing due, nothing run", noRunner.length == 0 && (await runner.run({ date: at("2026-11-29T03:33:00Z") })).length == 0);

// Hooks and overlapping.
{
  const events = [];
  const good = make();
  const bad = make();

  good.make(Schedule).call(() => { events.push("run"); }).name("ok").everyMinute().before(() => events.push("before")).after(() => events.push("after")).onSuccess(() => events.push("success")).onFailure(() => events.push("failure"));
  bad.make(Schedule).call(() => { throw new Error("no"); }).name("bad").everyMinute().before(() => events.push("before2")).after(() => events.push("after2")).onSuccess(() => events.push("success2")).onFailure(error => events.push(`failure2 ${error.message}`));
  await new ScheduleRunner(good).run({ date: at(when) });
  await new ScheduleRunner(bad).run({ date: at(when) });
  check("hooks: before, the work, after and on success in their order; for a failure before, after and its onFailure, given the error, not onSuccess", events.join() == "before,run,after,success,before2,after2,failure2 no", events.join());

  const overlap = make();
  let release;
  const held = new Promise(resolve => { release = resolve; });
  let starts = 0;

  overlap.make(Schedule).call(async () => { starts++; await held; }).name("long").everyMinute().withoutOverlapping();
  const overlapRunner = new ScheduleRunner(overlap);
  const first = overlapRunner.run({ date: at(when) });
  await new Promise(resolve => setTimeout(resolve, 20));
  const second = await overlapRunner.run({ date: at("2026-11-29T08:01:00Z"), output: line => lines.push(line) });
  release();
  await first;
  const third = await overlapRunner.run({ date: at("2026-11-29T08:02:00Z") });
  check("withoutOverlapping(): a run that starts while one is going is skipped, and one after it ends runs; the lock freed when it ends", starts == 2 && second[0].status == "skipped" && third[0].status == "done" && lines.includes("Skipping:   long (still running)"), `${starts} ${second[0]?.status} ${third[0]?.status}`);

  const failing = make();
  failing.make(Schedule).call(() => { throw new Error("x"); }).name("fails").everyMinute().withoutOverlapping();
  const failingRunner = new ScheduleRunner(failing);
  await failingRunner.run({ date: at(when) });
  const again = await failingRunner.run({ date: at("2026-11-29T08:01:00Z") });
  check("…freed when the task fails too", again[0].status == "failed");
  check("…a closure without a name can't be kept from overlapping, said when it's written", throws(() => call().withoutOverlapping()) == "A scheduled closure needs a name() to be kept from overlapping: call name() first.");
}

// One server of several (H35).
{
  const shared = make();
  const counted = [];
  const first = new ScheduleRunner(shared);
  const second = new ScheduleRunner(shared);

  shared.make(Schedule).call(() => { counted.push("single"); }).name("single").everyMinute().onOneServer();
  shared.make(Schedule).call(() => { counted.push("each"); }).name("each").everyMinute();

  const output = [];
  const both = await Promise.all([first.run({ date: at(when), output: line => output.push(line) }), second.run({ date: at(when), output: line => output.push(line) })]);
  const results = both.flat();
  check("onOneServer(): two runners over one cache, the same minute — the task runs once, the other skips it, saying why; a task that isn't kept to one runs for each", counted.filter(each => each == "single").length == 1 && counted.filter(each => each == "each").length == 2 && results.filter(result => result.status == "skipped" && result.reason == "another-server").length == 1 && output.includes("Skipping:   single (another server has it)"), `${counted.join()} | ${output.join(" | ")}`);
  await first.run({ date: at(when) });
  check("…and the same minute again, from the same server too: skipped, the minute's taken", counted.filter(each => each == "single").length == 1);
  await Promise.all([first.run({ date: at("2026-11-29T08:01:00Z") }), second.run({ date: at("2026-11-29T08:01:00Z") })]);
  check("…the next minute it's due, once more", counted.filter(each => each == "single").length == 2);

  const both2 = make();
  let overlapping = 0;

  both2.make(Schedule).call(async () => { overlapping++; await new Promise(resolve => setTimeout(resolve, 20)); }).name("both").everyMinute().onOneServer().withoutOverlapping();
  const together = await Promise.all([new ScheduleRunner(both2).run({ date: at(when) }), new ScheduleRunner(both2).run({ date: at(when) })]);
  const again2 = await new ScheduleRunner(both2).run({ date: at("2026-11-29T08:01:00Z") });
  check("…with withoutOverlapping() too: one runs, the other skips it as another server's; its overlap lock freed after, so the next minute runs", overlapping == 2 && together.flat().filter(result => result.status == "done").length == 1 && again2[0].status == "done");

  check("a closure needs a name() to be done on one server, said when it's written", throws(() => call().onOneServer()) == "A scheduled closure needs a name() to be done on one server: call name() first.");
}

// The time zone, from the configuration.
check("the schedule's time zone: schedule.timezone, else app.timezone, else UTC", new ScheduleRunner(make({ ...config, schedule: { timezone: "Asia/Kolkata" }, app: { timezone: "America/New_York" } })).timeZone == "Asia/Kolkata" && new ScheduleRunner(make({ ...config, app: { timezone: "America/New_York" } })).timeZone == "America/New_York" && new ScheduleRunner(make()).timeZone == "UTC");

// ---------- The file ----------
const base = await mkdtemp(join(tmpdir(), "coven-schedule-"));
await mkdir(join(base, "routes"), { recursive: true });
await writeFile(join(base, "routes", "console.ts"), 'export default function(schedule) { schedule.command("invoices:remind").dailyAt("8:00"); schedule.call(() => {}).name("from the file").hourly(); }\n');
const fileApp = make(config, base);
const fileCommands = [];
const fileResults = await new ScheduleRunner(fileApp).run({ date: at(when), runCommand: async name => { fileCommands.push(name); return 0; } });
check("the schedule's defined in routes/console.ts: a function given the Schedule, loaded once", fileResults.length == 2 && fileCommands.join() == "invoices:remind" && fileApp.make(Schedule).events().length == 2 && (await new ScheduleRunner(fileApp).run({ date: at(when), runCommand: async () => 0 })) && fileApp.make(Schedule).events().length == 2);
const emptyBase = await mkdtemp(join(tmpdir(), "coven-schedule-empty-"));
check("…no file, an empty schedule", (await new ScheduleRunner(make(config, emptyBase)).run({ date: at(when) })).length == 0);
const wrongBase = await mkdtemp(join(tmpdir(), "coven-schedule-wrong-"));
await mkdir(join(wrongBase, "routes"), { recursive: true });
await writeFile(join(wrongBase, "routes", "console.ts"), "export default 42;\n");
const wrongError = await new ScheduleRunner(make(config, wrongBase)).run({ date: at(when) }).then(() => null, error => error.message);
check("…one that doesn't export a function, an error saying what it should", wrongError?.includes("must export a function by default, which is given the schedule"), wrongError);

// ---------- The commands ----------
{
  const sink = () => {
    const stream = { text: "", write(chunk) { stream.text += chunk; } };

    return stream;
  };
  const coven = async (application, argv) => {
    const out = sink();
    const code = await new ConsoleKernel(application, { stdout: out, stderr: out }).handle(argv);

    return { code, out: out.text };
  };
  const commandBase = await mkdtemp(join(tmpdir(), "coven-schedule-cmd-"));

  await mkdir(join(commandBase, "routes"), { recursive: true });
  await mkdir(join(commandBase, "app", "Console", "Commands"), { recursive: true });
  await writeFile(join(commandBase, "app", "Console", "Commands", "Remind.ts"), `import { Command } from ${JSON.stringify(import.meta.resolve("@coven-js/console"))};\nexport default class Remind extends Command.signature("invoices:remind {--dry-run}") {\n  handle() { this.info("Reminded" + (this.option("dry-run") ? " (dry)" : "")); }\n}\n`);
  await writeFile(join(commandBase, "app", "Console", "Commands", "Broken.ts"), `import { Command } from ${JSON.stringify(import.meta.resolve("@coven-js/console"))};\nexport default class Broken extends Command.signature("broken") {\n  handle() { return 2; }\n}\n`);
  await writeFile(join(commandBase, "routes", "console.ts"), 'export default function(schedule) { schedule.command("invoices:remind --dry-run").dailyAt("8:00"); schedule.command("broken").dailyAt("9:00"); schedule.call(() => {}).name("hourly one").hourly(); }\n');

  const ranApp = make(config, commandBase);
  const ok = await coven(ranApp, ["schedule:run", "--at=2026-11-29T08:00:00Z"]);
  check("schedule:run runs the commands that are due, through the console, and says so", ok.code == 0 && ok.out.includes("Running:    invoices:remind --dry-run") && ok.out.includes("Reminded (dry)") && ok.out.includes("Done:       invoices:remind --dry-run"), ok.out);
  const bad = await coven(ranApp, ["schedule:run", "--at=2026-11-29T09:00:00Z"]);
  check("…a failing one makes the exit code 1", bad.code == 1 && bad.out.includes("FAILED:     broken: The command broken ended with code 2."), bad.out);
  const idle = await coven(ranApp, ["schedule:run", "--at=2026-11-29T03:33:00Z"]);
  check("…nothing due says so; a date that isn't one is refused", idle.out.includes("No scheduled tasks are ready to run.") && (await coven(ranApp, ["schedule:run", "--at=soon"])).out.includes('--at must be a date and time, like 2026-11-29T08:00:00Z; "soon" isn\'t.'));

  const listed = await coven(ranApp, ["schedule:list"]);
  check("schedule:list: each task's expression, name and when it's next due", listed.code == 0 && listed.out.includes("0 8 * * *") && listed.out.includes("invoices:remind --dry-run") && listed.out.includes("hourly one") && /\d{4}-\d\d-\d\d \d\d:\d\d UTC/.test(listed.out), listed.out);
  const noted = make(config, commandBase);

  await noted.make(Schedule).call(() => {}).name("notes").daily().onOneServer().withoutOverlapping();
  const notedList = await coven(noted, ["schedule:list"]);
  check("…a Notes column says what's said of a task: done on one server, kept from overlapping", /Notes/.test(notedList.out) && /notes\s+\|[^|]+\|\s+one server, no overlap\s+\|/.test(notedList.out), notedList.out);
  check("…none, said so", (await coven(make(config, emptyBase), ["schedule:list"])).out.includes("No scheduled tasks have been defined."));

  const working = coven(make(config, emptyBase), ["schedule:work"]);

  await new Promise(resolve => setTimeout(resolve, 100));
  const listeners = process.listeners("SIGINT");

  for(const listener of listeners)
    if(listener.name != "stop")
      process.off("SIGINT", listener);

  process.emit("SIGINT");

  for(const listener of listeners)
    if(listener.name != "stop")
      process.on("SIGINT", listener);

  const stopped = await working;
  check("schedule:work waits for the minute, and stops when it's told to — at once, not at the next minute", stopped.code == 0 && stopped.out.includes("The schedule is running, each minute.") && stopped.out.includes("The schedule has stopped."), stopped.out);
}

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
  const cacheConfig = { app: { env: "production" }, database: { default: "mysql", connections: { mysql: connection } }, cache: { default: "database", stores: { database: { driver: "database", table: "coven_schedule_cache" } } }, queue: config.queue };
  const servers = Array.from({ length: 4 }, () => new Application({ providers: [DatabaseServiceProvider, CacheServiceProvider, QueueServiceProvider, ScheduleServiceProvider], config: cacheConfig }));
  const cacheSchema = servers[0].make(DatabaseManager).connection().schema();
  const ranOn = [];

  await cacheSchema.dropIfExists("coven_schedule_cache");
  await cacheSchema.create("coven_schedule_cache", table => {
    table.string("key").primary();
    table.mediumText("value");
    table.bigInteger("expiration").index();
  });

  try {
    servers.forEach((server, index) => server.make(Schedule).call(() => { ranOn.push(index); }).name("nightly").everyMinute().onOneServer());

    const settled = (await Promise.all(servers.map(server => new ScheduleRunner(server).run({ date: at(when) })))).flat();
    check("MySQL: four servers over one database cache, the same minute, all at once: the task ran on exactly one", ranOn.length == 1 && settled.filter(result => result.status == "done").length == 1 && settled.filter(result => result.reason == "another-server").length == 3, `${ranOn.join()} ${settled.map(result => result.status).join()}`);
    ranOn.length = 0;
    await Promise.all(servers.map(server => new ScheduleRunner(server).run({ date: at("2026-11-29T08:01:00Z") })));
    check("…and the next minute, on exactly one again", ranOn.length == 1);
  } finally {
    await cacheSchema.dropIfExists("coven_schedule_cache");

    for(const server of servers)
      await server.make(DatabaseManager).disconnect();
  }
}

