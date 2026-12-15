// The command line (H12): signatures read as Laravel's, input read by them, the kernel finding, listing,
// helping with and running commands, their output and exit codes, and the errors it writes.
import { fileURLToPath } from "node:url";
import { check } from "@coven-js/suite/check";

const { Application, ServiceProvider } = await import("@coven-js/foundation");
const { Command, CommandError, ConsoleKernel, registerCommands } = await import("@coven-js/console");
const { parseInput, parseSignature } = await import("@coven-js/console/internal/console");

const fixture = name => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
const failure = run => {
  try {
    run();
    return null;
  } catch(error) {
    return error;
  }
};
const sink = () => {
  const stream = { text: "", write(text) { stream.text += text; } };
  return stream;
};

// ---------- Signatures ----------
const remind = parseSignature("invoices:remind {organisation : The organisation} {when?} {--days=7 : Days overdue} {--Q|queue=} {--tag=*} {--dry-run}");
check("a signature: its name, arguments and options, with descriptions, defaults and shortcuts", remind.name == "invoices:remind"
  && JSON.stringify(remind.arguments) == JSON.stringify([{ name: "organisation", required: true, list: false, fallback: null, description: "The organisation" }, { name: "when", required: false, list: false, fallback: null, description: "" }])
  && JSON.stringify(remind.options.map(option => [option.name, option.shortcut, option.mode, option.fallback])) == JSON.stringify([["days", null, "value", "7"], ["queue", "Q", "value", null], ["tag", null, "list", null], ["dry-run", null, "flag", null]]));
check("…an argument with a default, and an optional list", JSON.stringify(parseSignature("import {format=csv} {files?*}").arguments.map(argument => [argument.name, argument.required, argument.list, argument.fallback])) == '[["format",false,false,"csv"],["files",false,true,null]]');
check("…a required argument after an optional one, or one after a list: errors", failure(() => parseSignature("x {a?} {b}"))?.message == 'The signature "x {a?} {b}" has a required argument, b, after an optional one.' && failure(() => parseSignature("x {a*} {b?}"))?.message.includes("after a list"));
check("…no name: an error", failure(() => parseSignature("{a}"))?.message == 'The signature "{a}" has no command name.');

// ---------- Input ----------
const read = (tokens) => parseInput(remind, tokens);
check("input: arguments in order, options by `=`, by the next token, by shortcut, lists repeated, flags", JSON.stringify(read(["acme", "--days=30", "-Q", "high", "--tag", "a", "--tag=b", "--dry-run", "monday"])) == JSON.stringify({ arguments: { organisation: "acme", when: "monday" }, options: { days: "30", queue: "high", tag: ["a", "b"], "dry-run": true } }));
check("…what's not given: defaults, null, an empty list, false", JSON.stringify(read(["acme"])) == JSON.stringify({ arguments: { organisation: "acme", when: null }, options: { days: "7", queue: null, tag: [], "dry-run": false } }));
check("…after `--`, an argument may start with a dash", read(["--", "-acme"]).arguments.organisation == "-acme");
check("…a missing argument, too many, an option there isn't, a value for a flag: CommandErrors that say so", failure(() => read([]))?.message == 'Not enough arguments (missing: "organisation").' && failure(() => read(["a", "b", "c"]))?.message == "Too many arguments: invoices:remind takes 2, and was given 3." && failure(() => read(["a", "--force"])) instanceof CommandError && failure(() => read(["a", "--force"]))?.message == 'The "--force" option doesn\'t exist.' && failure(() => read(["a", "--dry-run=yes"]))?.message == 'The "--dry-run" option takes no value.');
check("…a list argument takes the rest", JSON.stringify(parseInput(parseSignature("import {format} {files*}"), ["csv", "a", "b"]).arguments) == '{"format":"csv","files":["a","b"]}');

// ---------- Short options run together ----------
const bundle = parseSignature("make {name} {--m|migration} {--c|controller} {--r|resource} {--t|table=} {--T|tag=*}");
const options = (tokens) => JSON.stringify(Object.fromEntries(Object.entries(parseInput(bundle, tokens).options).sort(([a], [b]) => a.localeCompare(b))));
const only = (...names) => JSON.stringify({ controller: names.includes("c"), migration: names.includes("m"), resource: names.includes("r"), table: null, tag: [] });
check("short options run together: -mcr sets each flag, in any order", options(["Student", "-mcr"]) == only("m", "c", "r") && options(["-rcm", "Student"]) == only("m", "c", "r") && options(["Student", "-mc"]) == only("m", "c") && options(["Student", "-m"]) == only("m"));
check("…a letter that takes a value, last, takes the next token, or what follows it, with or without `=`", JSON.parse(options(["Student", "-mt", "users"])).table == "users" && JSON.parse(options(["Student", "-mtusers"])).table == "users" && JSON.parse(options(["Student", "-mt=users"])).table == "users" && JSON.parse(options(["Student", "-mt", "users"])).migration === true);
check("…a letter that takes a value, first, takes the rest of the token: -tmc is a table", JSON.parse(options(["Student", "-tmc"])).table == "mc" && JSON.parse(options(["Student", "-tmc"])).migration === false);
check("…a list one adds each time, bundled or not", JSON.stringify(JSON.parse(options(["Student", "-mTa", "-T", "b", "-Tc"])).tag) == '["a","b","c"]');
check("…an argument is still found beside them, and after `--` a dash is just a dash", parseInput(bundle, ["-mc", "Student"]).arguments.name == "Student" && parseInput(bundle, ["-mc", "--", "-Student"]).arguments.name == "-Student");
check("…an unknown letter errors, naming that letter, not the first", failure(() => parseInput(bundle, ["Student", "-mxc"]))?.message == 'The "-x" option doesn\'t exist.' && failure(() => parseInput(bundle, ["Student", "-x"]))?.message == 'The "-x" option doesn\'t exist.');
check("…a value for a flag, bundled or not: an error saying so", failure(() => parseInput(bundle, ["Student", "-m=x"]))?.message == 'The "--migration" option takes no value.' && failure(() => parseInput(bundle, ["Student", "-mc=x"]))?.message == 'The "--controller" option takes no value.');

// ---------- The kernel ----------
class Sum extends Command {
  signature = "math:sum {numbers* : The numbers} {--round}";
  description = "Add numbers";

  handle() {
    const total = this.argument("numbers").reduce((sum, number) => sum + Number(number), 0);
    this.line(String(this.option("round") ? Math.round(total) : total));
  }
}

class Failing extends Command {
  signature = "fail {--code=2}";

  handle() {
    throw new CommandError("It went wrong.", { exitCode: Number(this.option("code")) });
  }
}

class Crashing extends Command {
  signature = "crash";

  handle() {
    throw new TypeError("not a function");
  }
}

class Calling extends Command {
  signature = "call:sum";

  async handle() {
    this.comment(`in ${this.app.basePath.endsWith("app") ? "the app" : "?"}`);
    return this.call("math:sum", ["1", "2"]);
  }
}

class Tabled extends Command {
  signature = "table";

  handle() {
    this.table(["Name", "Total"], [["Ama", 12], ["Kofi", 1250]]);
    this.warn("careful");
    this.error("bad");
    this.newLine();
  }
}

class Registered extends Command {
  signature = "provided {--name=}";
  description = "From a provider";

  handle() {
    this.line(`provided ${this.option("name")}`);
  }
}

class Provider extends ServiceProvider {
  register() {
    registerCommands(this.app, [Registered]);
  }
}

const run = async (argv, options = {}) => {
  const stdout = sink();
  const stderr = sink();
  const app = new Application({ basePath: fixture("app"), config: {}, providers: [Provider] });
  let terminated = false;
  app.terminating(() => { terminated = true; });
  const code = await new ConsoleKernel(app, { commands: [Sum, Failing, Crashing, Calling, Tabled], stdout, stderr, ...options }).handle(argv);
  return { code, out: stdout.text, err: stderr.text, terminated, app };
};

const sum = await run(["math:sum", "1.5", "2", "--round"]);
check("a command run with its arguments and options, exit code 0, the app booted and terminated", sum.out == "4\n" && sum.code == 0 && sum.app.booted && sum.terminated);

const greet = await run(["greet", "Ama", "-Y"]);
check("a command found in app/Console/Commands", greet.out == "HELLO, AMA\n" && greet.code == 0);
check("…in its folders too, its exit code given back", (await run(["reports:daily", "--date", "2026-11-21"])).out == "report for 2026-11-21\n" && (await run(["reports:daily"])).code == 3);
check("a command a provider registered", (await run(["provided", "--name=x"])).out == "provided x\n");

const failed = await run(["fail", "--code=4"]);
check("a CommandError: its message, on stderr, its exit code", failed.err == "It went wrong.\n" && failed.code == 4 && failed.out == "");
const crashed = await run(["crash"]);
check("any other error: its name, message and stack on stderr, exit code 1, the app still terminated", crashed.err.startsWith("TypeError: not a function\n    at ") && crashed.code == 1 && crashed.terminated);
const bad = await run(["math:sum"]);
check("input it can't read: the error, exit code 1", bad.err == 'Not enough arguments (missing: "numbers").\n' && bad.code == 1);
const unknown = await run(["math:sun"]);
check("a command there isn't, and those like it", unknown.err == 'The command "math:sun" doesn\'t exist. Did you mean math:sum?\n' && unknown.code == 1);

const called = await run(["call:sum"]);
check("call() runs another command, giving back its code; app is the booted app", called.out == "in the app\n3\n" && called.code == 0);

const tabled = await run(["table"]);
check("table(), warn(), error(), newLine()", tabled.out == "+------+-------+\n| Name | Total |\n+------+-------+\n| Ama  | 12    |\n| Kofi | 1250  |\n+------+-------+\nWARN  careful\n\n" && tabled.err == "bad\n");

const listed = await run([]);
check("no command: the list, grouped by namespace, with descriptions", listed.code == 0 && listed.out.includes("Usage:\n  node coven.ts <command> [arguments] [options]") && /\n  greet +Greet someone\n/.test(listed.out) && /\n math\n  math:sum +Add numbers\n/.test(listed.out) && /\n reports\n  reports:daily +The day's report\n/.test(listed.out));
check("…`list` too, and its name as the app gives it", (await run(["list"], { name: "npm run coven" })).out.includes("  npm run coven <command>"));

const help = await run(["greet", "--help"]);
check("--help: a command's description, usage, arguments and options", help.code == 0 && help.out == "Description:\n  Greet someone\n\nUsage:\n  greet [options] <name>\n\nArguments:\n  name        Who to greet\n\nOptions:\n  -Y, --yell  Shout it\n  -h, --help  Display help for the command\n");

const colored = sink();
colored.isTTY = true;
await new ConsoleKernel(new Application({ basePath: fixture("app"), config: {} }), { stdout: colored, stderr: sink() }).handle(["greet", "Ama"]);
check("colors to a terminal", colored.text == "\u001b[32mHello, Ama\u001b[0m\n");

const broken = sink();
const code = await new ConsoleKernel(new Application({ basePath: fixture("broken"), config: {} }), { stdout: sink(), stderr: broken }).handle(["list"]);
check("a file in a commands folder that isn't a command: an error naming it", code == 1 && broken.text.includes("app/Console/Commands/NotOne.mjs is in a commands folder, but its default export isn't a command."));

check("a command not run by the kernel: an error that says so", failure(() => new Sum().argument("numbers"))?.message == "Sum isn't being run by the console kernel, so it has no input or app.");
