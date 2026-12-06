// The environment and configuration (H6): env() as config files read it, Config by dot paths, and the app
// loading `.env` and every file in config/ as it boots, which config() then reads.
import { fileURLToPath } from "node:url";

import { check } from "@coven-js/suite/check";

const { Config, config, env } = await import("@coven-js/config");
const { Application } = await import("@coven-js/foundation");

const fixture = name => fileURLToPath(new URL(`./fixtures/${name}/`, import.meta.url));
const failure = async run => {
  try {
    await run();
    return null;
  } catch(error) {
    return error;
  }
};

check("config() before any app has booted: an error that says so", (await failure(() => config("app.name")))?.message == "config() has no configuration to read: boot the app first (it loads config/ as it boots).");

// ---------- env() ----------
Object.assign(process.env, { COVEN_T_TRUE: "(true)", COVEN_T_ONE: "1", COVEN_T_NO: "false", COVEN_T_ODD: "maybe", COVEN_T_NUM: " 42 ", COVEN_T_NAN: "forty", COVEN_T_NULL: "null", COVEN_T_EMPTY: "(empty)", COVEN_T_TEXT: "true" });
check("env(): the text, or undefined when there's none", env("COVEN_T_TEXT") === "true" && env("COVEN_T_MISSING") === undefined);
check("…a boolean fallback reads true, (true), 1, false, (false), 0, and anything else as the fallback", env("COVEN_T_TRUE", false) === true && env("COVEN_T_ONE", false) === true && env("COVEN_T_NO", true) === false && env("COVEN_T_ODD", true) === true && env("COVEN_T_MISSING", true) === true);
check("…a number fallback reads a number, and anything else as the fallback", env("COVEN_T_NUM", 0) === 42 && env("COVEN_T_NAN", 7) === 7);
check("…null is nothing, empty an empty string, as Laravel's", env("COVEN_T_NULL", "fallback") == "fallback" && env("COVEN_T_NULL") === undefined && env("COVEN_T_EMPTY", "x") === "");

// ---------- Config ----------
const repository = new Config({ app: { name: "Ledger" }, database: { connections: { mysql: { host: "db" } } } });
check("Config: by dot paths, with a fallback for nothing there", repository.get("app.name") == "Ledger" && repository.get("database.connections.mysql.host") == "db" && repository.get("database.missing", "fallback") == "fallback" && repository.get("app.name.length") === undefined);
repository.set("database.connections.pgsql.port", 5432);
check("…set() makes what's on the way; has()", repository.get("database.connections.pgsql.port") == 5432 && repository.has("database.connections.mysql") && !repository.has("cache"));
check("…keys of a prototype aren't configuration", repository.get("app.constructor") === undefined && repository.get("toString") === undefined);

// ---------- Loading as the app boots ----------
// The fixture reads these; the shell running the suite may have set them, for the database's checks.
for(const name of ["DB_CONNECTION", "DB_PORT", "DB_DATABASE", "DB_USERNAME", "DB_PASSWORD"])
  delete process.env[name];

process.env.APP_ENV = "testing";
process.env.DB_HOST = "from-the-shell";
const app = new Application({ basePath: fixture("app") });

check("before boot, the app's Config is empty", app.make(Config).get("app") === undefined);
await app.boot();

check("boot(): every file in config/, by name, .ts and .js alike; a .d.ts isn't one", JSON.stringify(Object.keys(app.make(Config).all())) == '["app","database","mail"]', JSON.stringify(Object.keys(app.make(Config).all())));
check("…reading `.env`: the environment's own values win, then `.env.{APP_ENV}`'s, then `.env`'s", config("database.connections.mysql.host") == "from-the-shell" && config("app.name") == "Ledger API (testing)" && config("database.connections.mysql.port") === 3307 && config("mail.from") == "books@ledger.test");
check("…typed as env() reads them, and a fallback for what's not set", config("app.debug") === true && config("database.connections.mysql.password") === undefined && config("database.default") == "mysql");
check("config() reads the app's Config, and gives it without a key", config() === app.make(Config) && config("app.missing", 1) === 1);
check("app.environment(): app.env, and whether it's one of the names", app.environment() == "testing" && app.environment("local", "testing") && !app.environment("production"));

// Each app that boots imports its config files afresh, so they read the environment as it is then.
process.env.DB_HOST = "elsewhere";
const second = new Application({ basePath: fixture("app") });
await second.boot();
check("each app's boot reads the config files afresh, and config() follows the app that booted last", config("database.connections.mysql.host") == "elsewhere" && app.make(Config).get("database.connections.mysql.host") == "from-the-shell");

const given = new Application({ basePath: fixture("app"), config: { app: { name: "Given", env: "local" } } });
await given.boot();
check("an app given its configuration loads no files", config("app.name") == "Given" && config("database") === undefined && given.environment("local"));

check("a missing config/ is no configuration", await new Application({ basePath: fixture("nowhere") }).boot().then(() => config("app")) === undefined);
check("a config file whose default export isn't an object: an error naming it", (await failure(() => new Application({ basePath: fixture("broken") }).boot()))?.message == "config/broken.js must export an object as its default export.");
check("…two files of one name, likewise", (await failure(() => new Application({ basePath: fixture("twice") }).boot()))?.message == 'config/ has two files for "app"; keep one.');
check("configPath: config files elsewhere (a built app's)", await new Application({ basePath: fixture("nowhere"), configPath: `${fixture("app")}config` }).boot().then(() => config("mail.from")) == "books@ledger.test");

// ---------- Variables in .env (H42) ----------
{
  const { mkdtemp, rm, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { loadEnvironment, expandVariables } = await import("@coven-js/config/internal/config");
  const folder = await mkdtemp(join(tmpdir(), "env-"));
  const names = ["EX_PORT", "EX_URL", "EX_DEFAULTED", "EX_UNSET", "EX_CHAIN", "EX_SELF", "EX_A", "EX_B", "EX_SHELL", "EX_FROM_SHELL", "EX_QUOTED", "EX_DOLLAR"];

  for(const name of names)
    delete process.env[name];

  process.env.EX_SHELL = "from the shell";
  await writeFile(join(folder, ".env"), [
    "EX_PORT=7777", "EX_URL=http://localhost:${EX_PORT}", "EX_DEFAULTED=${EX_MISSING:-fallback}:${EX_PORT:-1}", "EX_UNSET=a${EX_NOPE}b", "EX_CHAIN=${EX_URL}/api",
    "EX_SELF=x${EX_SELF}y", "EX_A=${EX_B}", "EX_B=${EX_A}", "EX_FROM_SHELL=${EX_SHELL}!", 'EX_QUOTED="${EX_PORT} in quotes"', "EX_DOLLAR=cost $5 and {braces}",
  ].join("\n"));
  const before = process.env.APP_ENV;

  delete process.env.APP_ENV;
  loadEnvironment(folder);
  process.env.APP_ENV = before;
  check("a variable in .env's values is filled in: from another in the file, from the real environment, by a default after :-, by nothing if it's not there", process.env.EX_URL == "http://localhost:7777" && process.env.EX_DEFAULTED == "fallback:7777" && process.env.EX_UNSET == "ab" && process.env.EX_FROM_SHELL == "from the shell!" && process.env.EX_QUOTED == "7777 in quotes", [process.env.EX_URL, process.env.EX_DEFAULTED, process.env.EX_UNSET].join());
  check("…through a chain of them; a variable that refers to itself, or round a ring, is nothing rather than endless; a $ that isn't ${NAME} is left as it is", process.env.EX_CHAIN == "http://localhost:7777/api" && process.env.EX_SELF == "xy" && !process.env.EX_A?.includes("$") && process.env.EX_DOLLAR == "cost $5 and {braces}", [process.env.EX_CHAIN, process.env.EX_SELF, process.env.EX_A, process.env.EX_DOLLAR].join());
  check("what the real environment already had is left as it was, whatever the file says", (() => { process.env.EX_PORT = "9000"; process.env.EX_URL = "set: ${EX_PORT}"; return expandVariables("a ${EX_PORT} ${EX_NOPE:-d}", new Set()) == "a 9000 d" && process.env.EX_URL == "set: ${EX_PORT}"; })());

  for(const name of names)
    delete process.env[name];

  await rm(folder, { recursive: true });
}

// ---------- Declared variables (H50) ----------
const { loadConfiguration } = await import("@coven-js/config/internal/config");
const declaredDirectory = fileURLToPath(new URL("./fixtures/declared/config/", import.meta.url));
const envMessage = async () => (await failure(() => loadConfiguration(declaredDirectory)))?.message;

delete process.env.COVEN_D_URL; delete process.env.COVEN_D_PORT; delete process.env.COVEN_D_DEBUG; delete process.env.COVEN_D_MODE;
check("config/env.ts: the variables missing are all named, in one error", await envMessage() == "The environment doesn't match config/env.ts:\n- COVEN_D_URL is missing (a string).\n- COVEN_D_MODE is missing (a string).", await envMessage());

Object.assign(process.env, { COVEN_D_URL: "http://x", COVEN_D_PORT: "abc", COVEN_D_DEBUG: "maybe", COVEN_D_MODE: "staging" });
check("…those that aren't their type, a number, a boolean or one of the values, too", await envMessage() == "The environment doesn't match config/env.ts:\n- COVEN_D_PORT must be a number.\n- COVEN_D_DEBUG must be a boolean.\n- COVEN_D_MODE must be one of local, production.", await envMessage());

Object.assign(process.env, { COVEN_D_PORT: "3307", COVEN_D_DEBUG: "(true)", COVEN_D_MODE: "local" });
const declaredItems = await loadConfiguration(declaredDirectory);
check("a matching environment loads, config files reading each as declared; env.ts isn't configuration", JSON.stringify(declaredItems) == '{"app":{"url":"http://x","port":3307,"debug":true,"mode":"local"}}', JSON.stringify(declaredItems));

delete process.env.COVEN_D_PORT; delete process.env.COVEN_D_DEBUG;
const defaulted = await loadConfiguration(declaredDirectory);
check("a default stands for nothing, an optional variable with none is undefined", defaulted.app.port === 3306 && defaulted.app.debug === undefined);
check("a variable that isn't declared is read as ever, once the configuration without a declaration loads", (await loadConfiguration(fixture("undeclared") + "config"), env("COVEN_T_TEXT") === "true"));
