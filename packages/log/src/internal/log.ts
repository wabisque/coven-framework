import { dirname, isAbsolute, join, resolve } from "node:path";
import type { Application } from "@coven-js/foundation";
import type { ChannelConfig, LogConfig, LogLevel, LogRecord } from "#log";

// The levels of PSR-3, which Laravel's logging uses, the most severe first.
export const LOG_LEVELS: readonly LogLevel[] = ["emergency", "alert", "critical", "error", "warning", "notice", "info", "debug"];

let facadeApp: Application | null = null;

// The app the Log facade writes through: the one that last registered LogServiceProvider.
export function setLogApplication(app: Application) {
  facadeApp = app;
}

export function logApplication() {
  if(!facadeApp)
    throw new Error("Log has no app to write through: register LogServiceProvider with the app first.");

  return facadeApp;
}

let uninstallUncaught: (() => void) | null = null;

// Writes what nothing caught to the log, then ends the process (H29): `report` is given the error and which kind it was, `exit`
// the code to end with. Installed once for a process — a second call replaces the first — and given back, a way to take it off.
export function installUncaughtHandlers(report: (error: unknown, type: "unhandledRejection" | "uncaughtException") => void, exit: (code: number) => void): () => void {
  uninstallUncaught?.();

  let ending = false;
  const handle = (type: "unhandledRejection" | "uncaughtException") => (error: unknown) => {
    // One that's reported while it's being reported (the log failing) mustn't loop.
    if(ending)
      return;

    ending = true;

    try {
      report(error, type);
    } catch(failure) {
      process.stderr.write(`Logging an uncaught error failed: ${failure instanceof Error ? failure.message : String(failure)}\n${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
    }

    exit(1);
  };
  const rejection = handle("unhandledRejection");
  const exception = handle("uncaughtException");

  process.on("unhandledRejection", rejection);
  process.on("uncaughtException", exception);

  uninstallUncaught = () => {
    process.off("unhandledRejection", rejection);
    process.off("uncaughtException", exception);
    uninstallUncaught = null;
  };

  return uninstallUncaught;
}

// Whether a level is at least as severe as the least a channel wants.
export function atLeast(level: LogLevel, least: LogLevel): boolean {
  return LOG_LEVELS.indexOf(level) <= LOG_LEVELS.indexOf(least);
}

// A path from the config, from the app's base path unless it's absolute.
export function pathIn(basePath: string, path: string): string {
  return isAbsolute(path) ? path : resolve(basePath, path);
}

// The file a day's records go to: `storage/logs/coven.log` is `storage/logs/coven-2026-11-29.log` on that day (UTC).
export function dailyPath(path: string, time: Date): string {
  const [stem, extension] = split(path);

  return `${stem}-${time.toISOString().slice(0, 10)}${extension}`;
}

// What matches the days' files of a path, for removing the old ones.
export function dailyPattern(path: string): RegExp {
  const [stem, extension] = split(path);
  const name = stem.slice(dirname(stem).length + 1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  return new RegExp(`^${name}-\\d{4}-\\d{2}-\\d{2}${extension.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
}

function split(path: string): [string, string] {
  const dot = path.lastIndexOf(".");

  return dot > path.lastIndexOf("/") + 1 ? [path.slice(0, dot), path.slice(dot)] : [path, ""];
}

// A record as Laravel's line formatter writes it: `[2026-11-29 04:50:00] local.ERROR: the message {"key":"value"}`, UTC,
// and, for an `exception` in its context, its stack on the lines after, with what caused it. A line break in the
// message is written as `\n`, so what someone typed can't pass for lines of its own.
export function formatRecord({ time, channel, level, message, context }: LogRecord): string {
  const { exception, ...rest } = context;
  const stamp = time.toISOString().slice(0, 19).replace("T", " ");
  const data = Object.keys(rest).length ? ` ${json(rest)}` : "";
  const line = `[${stamp}] ${channel}.${level.toUpperCase()}: ${message.replace(/\r?\n/g, "\\n")}${data}\n`;

  return exception === undefined ? line : `${line}${trace(exception)}\n`;
}

// An error's stack, its causes after it ("Caused by:"), or what isn't an error as it's written.
function trace(error: unknown, depth = 0): string {
  if(!(error instanceof Error))
    return `[exception] ${typeof error == "string" ? error : json(error)}`;

  const own = error.stack ?? `${error.name}: ${error.message}`;

  return depth < 5 && error.cause !== undefined ? `${own}\nCaused by: ${trace(error.cause, depth + 1)}` : own;
}

// Context as JSON: an error as its class and message, a bigint as text, and what can't be written (a cycle) said so.
function json(value: unknown): string {
  try {
    return JSON.stringify(value, (_key, item: unknown) => item instanceof Error ? { error: item.name, message: item.message } : typeof item == "bigint" ? item.toString() : item) ?? "null";
  } catch {
    return '"[context that can\'t be written]"';
  }
}

// The default configuration: errors to the console.
const DEFAULT_CONFIG: LogConfig = { default: "stderr", channels: { stderr: { driver: "stderr", level: "debug" }, array: { driver: "array", level: "debug" }, null: { driver: "null" } } };

// The logging configuration, checked, what's left out filled in (stderr for the default; `debug` for a level; `storage/logs/coven.log`
// and 14 days for a daily file).
export function logConfigOf(value: unknown): LogConfig {
  if(value === undefined)
    return DEFAULT_CONFIG;

  if(!isRecord(value))
    throw new Error("The logging configuration must be an object: config/logging.ts's default export.");

  const { default: name = "stderr", channels = DEFAULT_CONFIG.channels } = value;

  if(!isRecord(channels))
    throw new Error("The logging configuration's channels must be an object of each channel's settings.");

  const checked: Record<string, ChannelConfig> = {};

  for(const [key, settings] of Object.entries(channels))
    checked[key] = channelConfigOf(key, settings);

  if(typeof name != "string" || !(name in checked))
    throw new Error(`The logging configuration's default must name one of its channels (${Object.keys(checked).join(", ")}).`);

  for(const [key, settings] of Object.entries(checked))
    if(settings.driver == "stack")
      for(const member of settings.channels)
        if(!(member in checked))
          throw new Error(`The logging configuration's channels.${key} has a channel the configuration hasn't: ${member}.`);

  return { default: name, channels: checked };
}

function channelConfigOf(key: string, settings: unknown): ChannelConfig {
  const at = `The logging configuration's channels.${key}`;
  const driver = isRecord(settings) ? settings.driver : undefined;

  if(!isRecord(settings) || (driver !== "stack" && driver !== "single" && driver !== "daily" && driver !== "stderr" && driver !== "array" && driver !== "null"))
    throw new Error(`${at}.driver must be "stack", "single", "daily", "stderr", "array" or "null".`);

  if(driver == "null")
    return { driver };

  if(driver == "stack") {
    const members = settings.channels;

    if(!Array.isArray(members) || !members.length || members.some((member) => typeof member != "string"))
      throw new Error(`${at}.channels must be a list of the channels it writes to.`);

    return { driver, channels: members.filter((member): member is string => typeof member == "string") };
  }

  const given = settings.level ?? "debug";

  if(typeof given != "string" || !LOG_LEVELS.some((level) => level == given))
    throw new Error(`${at}.level must be one of ${LOG_LEVELS.join(", ")}.`);

  const level = LOG_LEVELS.find((one) => one == given) ?? "debug";

  if(driver == "stderr" || driver == "array")
    return { driver, level };

  const path = settings.path ?? join("storage", "logs", "coven.log");

  if(typeof path != "string" || !path)
    throw new Error(`${at}.path must be the file's path.`);

  if(driver == "single")
    return { driver, level, path };

  const days = settings.days === undefined || settings.days === null || settings.days === "" ? 14 : Number(settings.days);

  if(!Number.isInteger(days) || days < 1)
    throw new Error(`${at}.days must be how many days' files to keep, 1 or more.`);

  return { driver, level, path, days };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value == "object" && value !== null && !Array.isArray(value);
}
