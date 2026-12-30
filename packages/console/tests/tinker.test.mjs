// `tinker` (H78): a prompt in the app, for a quick try. Its scope (the app, `@coven-js/coven`'s facades, the models in `app/Models`), `--execute`,
// the prompt itself fed from a pipe, a thrown error and a rejected promise at it, the process's handlers kept and given back, the production
// guard, and a model on MySQL, when there's MySQL at DB_HOST (as database.test.mjs says), skipped otherwise.
import { spawn } from "node:child_process";
import { test } from "node:test";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider, Schema } = await import("@coven-js/database");
const { Log } = await import("@coven-js/log");

const basePath = fileURLToPath(new URL("./fixtures/tinker", import.meta.url));
const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const sink = () => ({ text: "", write(text) { this.text += text; } });

// Runs `argv` in the fixture app, `lines` fed to its prompt from a pipe that ends when they're read.
const run = async (argv, lines = [], { environment = "local", end = true } = {}) => {
  const app = new Application({ basePath, providers: [DatabaseServiceProvider], config: { app: { env: environment }, database: { default: "mysql", connections: { mysql: connection } } } });
  const stdin = new PassThrough();
  const stdout = sink();
  const stderr = sink();
  const done = new ConsoleKernel(app, { stdin, stdout, stderr }).handle(argv);

  for(const line of lines)
    stdin.write(`${line}\n`);

  if(end)
    stdin.end();

  const code = await done;

  return { code, out: stdout.text, err: stderr.text };
};
const execute = (code, options) => run(["tinker", `--execute=${code}`], [], options);

// ---------- What it is ----------
check("`tinker` is a command the kernel lists", (await run(["list"])).out.includes("tinker"));

// ---------- --execute ----------
check("--execute: an expression, its value printed, exit 0, and nothing read from stdin (it's never ended)", await (async () => {
  const result = await execute("1 + 1", { end: false });

  return result.out == "2\n" && result.code == 0;
})());
check("--execute: a statement body gives what it returns", (await execute("const a = 2; return a * 3")).out == "6\n");
check("--execute: a value that is undefined prints nothing", (await execute("undefined")).out == "");
check("--execute: an error is the command's: its message on stderr, exit 1", await (async () => {
  const result = await execute("(() => { throw new Error('boom') })()");

  return result.code == 1 && result.err.includes("boom") && result.out == "";
})());

// ---------- What's in reach ----------
check("the facades and helpers `@coven-js/coven` exports are in reach, and `app`", (await execute("[typeof Hash.make, typeof DB, typeof Schema, app.basePath.endsWith('tinker')].join()")).out == "'function,function,function,true'\n");
check("the models in app/Models are, by file name: a TypeScript one, one in a folder", (await execute("[new Widget().size, typeof Old, typeof Student].join()")).out.includes("3,function,function"));
check("a default export that isn't a class is left out, quietly", (await execute("typeof Helpers")).out.includes("undefined"));
check("Coven's own name is the one in reach where Node has a global of it (`Storage`, `Request`)", (await execute("[Storage !== globalThis.Storage, Request !== globalThis.Request].join()")).out.includes("true,true"));

// ---------- The production guard ----------
const production = await execute("1", { environment: "production" });
check("in production it refuses without --force, saying so, exit 1", production.code == 1 && production.err.includes("--force") && production.out == "");
check("…and goes ahead with --force", (await run(["tinker", "--execute=1", "--force"], [], { environment: "production" })).out == "1\n");

// ---------- The prompt, fed from a pipe ----------
const session = await run(["tinker"], ["1 + 1", "const s = await new Promise((resolve) => setTimeout(() => resolve(41), 30))", "s + 1", "'last'"]);
check("the prompt: a banner naming the models, a prompt, each line's value in order, exit 0", session.code == 0 && session.out.includes("Models: Old, Student, Widget") && session.out.includes("coven> ")
  && session.out.indexOf("\n2\n") < session.out.indexOf("42") && session.out.indexOf("42") < session.out.indexOf("'last'"));
check("…a line that awaits is done before the next starts: `s` is there, 41 + 1", session.out.includes("42\n"));
check("…a model that can't be loaded is a warning, the rest still there", session.out.includes("WARN") && session.out.includes("Broken.mjs"));
// `Storage` is a global by default only from Node 25 (behind a flag in 24), so it's `Request`, which every Node has, that's asked for here.
check("…Coven's names that hide Node's own are said", session.out.includes("in place of Node's own") && /Coven's [^\n]*\bRequest\b/.test(session.out));
check("…it's plain text, no colour, to a pipe", !session.out.includes("\u001b["));

const ended = await run(["tinker"], ["1", ".exit", "2"], { end: false });
check("`.exit` ends the session, with the input still open, and what comes after isn't run", ended.code == 0 && ended.out.includes("1\n") && !ended.out.includes("\n2\n"));

// ---------- With the process's own stdin, as a project's `coven.ts` runs it ----------
const driver = fileURLToPath(new URL("./fixtures/tinker-driver.mjs", import.meta.url));
// Runs the driver as a process, writing `lines` to its stdin and leaving it open unless `end`; says whether it ended on its own, within `wait` ms.
const spawned = (argv, lines, { end = false, wait = 8000 } = {}) => new Promise((resolve) => {
  const child = spawn(process.execPath, [driver, ...argv], { stdio: ["pipe", "pipe", "pipe"] });
  let out = "";
  let err = "";
  const timer = setTimeout(() => { child.kill(); resolve({ exited: false, out, err }); }, wait);

  child.stdout.on("data", (chunk) => { out += chunk; });
  child.stderr.on("data", (chunk) => { err += chunk; });
  child.on("exit", (code) => { clearTimeout(timer); resolve({ exited: true, code, out, err }); });

  for(const line of lines)
    child.stdin.write(`${line}\n`);

  if(end)
    child.stdin.end();
});

const piped = await spawned(["tinker"], ["1 + 1", "'two'"], { end: true });
check("a project's own way: `echo … | node coven tinker` reads the process's stdin, answers each line, and ends with it", piped.exited && piped.code == 0 && piped.out.includes("2\n") && piped.out.includes("'two'"));
const left = await spawned(["tinker"], ["1 + 1", ".exit"]);
check("…`.exit` ends it with its stdin still open, which a pipe that's never ended would otherwise hold it for", left.exited && left.code == 0 && left.out.includes("2\n"));
const listed = await spawned(["list"], []);
check("…and a command that doesn't read stdin ends with it open: asking for it is what starts it", listed.exited && listed.code == 0 && listed.out.includes("tinker"));

// ---------- An error at the prompt ----------
const before = { exception: process.listeners("uncaughtException"), rejection: process.listeners("unhandledRejection") };
const exits = [];
const off = Log.handleUncaught({ exit: (code) => { exits.push(code); } });
const installed = { exception: process.listeners("uncaughtException"), rejection: process.listeners("unhandledRejection") };
const errors = await run(["tinker"], [
  "throw new Error('thrown')",
  "await Promise.reject(new Error('rejected'))",
  "Promise.reject(new Error('floating')); 1",
  "setTimeout(() => { throw new Error('late') }, 5); await new Promise((resolve) => setTimeout(resolve, 40)); 'waited'",
  "'still here'",
]);
const after = { exception: process.listeners("uncaughtException"), rejection: process.listeners("unhandledRejection") };

check("a thrown error, a rejected await, a rejection nothing caught, and an error from a timer: each said, the session goes on, exit 0",
  errors.code == 0 && ["thrown", "rejected", "floating", "late"].every((word) => errors.out.includes(word)) && errors.out.includes("'still here'") && errors.out.includes("'waited'"));
check("…the app's handlers, which end the process on an uncaught error, weren't called, and are back as they were (the same listeners)",
  exits.length == 0 && after.exception.length == installed.exception.length && after.exception.every((listener, index) => listener === installed.exception[index])
  && after.rejection.length == installed.rejection.length && after.rejection.every((listener, index) => listener === installed.rejection[index]));
off();
check("…and `Log.handleUncaught()`'s own undo took them off, as before the session", process.listeners("uncaughtException").length == before.exception.length && process.listeners("unhandledRejection").length == before.rejection.length);

const token = await run(["tinker"], ["await Token.create({ id: 1 }, 'x')", "'after the request one'"]);
check("a request's facade at the prompt: its error said (there's no request), the session goes on", token.out.includes("no request") || token.out.includes("being answered"));
check("…and the line after it ran", token.out.includes("'after the request one'"));

// ---------- A model, on MySQL ----------
const live = new Application({ providers: [DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: connection } } } });
const reachable = await live.make(DatabaseManager).select("select 1").then(() => true, (error) => error);

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
  await live.terminate();
} else {
  await Schema.dropIfExists("coven_tinker_students");
  await Schema.create("coven_tinker_students", (table) => {
    table.id();
    table.string("name");
    table.string("secret").nullable();
  });

  try {
    const model = await run(["tinker"], [
      "const student = new Student({ name: 'Ama', secret: 'hunter2' }); await student.save(); student",
      "await Student.count()",
      "await Student.all()",
      "await DB.table('coven_tinker_students').count()",
    ]);

    check("a model made and saved at the prompt, and counted: on MySQL", model.out.includes("1\n") && model.code == 0);
    check("…a model is shown by its class and its attributes, not as a proxy: `Student { id: 1, name: 'Ama' }`", model.out.includes("Student { name: 'Ama', id: 1 }") || model.out.includes("Student { id: 1, name: 'Ama' }"));
    check("…a hidden attribute isn't shown", !model.out.includes("hunter2") && !model.out.includes("secret"));
    check("…a collection of them is shown the same way", model.out.includes("Collection(1) [ Student { id: 1, name: 'Ama' } ]"));
    check("…and `DB` is in reach", (await execute("await DB.table('coven_tinker_students').count()")).out == "1\n");
  } finally {
    // The Schema facade answers through the app made last, and every run above made one and ended it: drop through one made now.
    const cleanup = new Application({ providers: [DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: connection } } } });

    await Schema.dropIfExists("coven_tinker_students");
    await cleanup.terminate();
    await live.terminate();
  }
}
