import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { CacheManager } from "@coven-js/cache";
import { Config } from "@coven-js/config";
import type { Application } from "@coven-js/foundation";
import type { FailedConfig, JobClass, JobPayload, QueueConfig, QueueConnectionConfig, FailedJob } from "#queue";
import Job from "#queue/Job";

let facadeApp: Application | null = null;

// The app the Queue facade and Job.dispatch() push through: the one that last registered QueueServiceProvider.
export function setQueueApplication(app: Application) {
  facadeApp = app;
}

export function queueApplication() {
  if(!facadeApp)
    throw new Error("Queue has no app to push through: register QueueServiceProvider with the app first.");

  return facadeApp;
}

export function now(): number {
  return Math.floor(Date.now() / 1000);
}

// What a job holds that a worker needs before it's made again, and so isn't part of its data.
export const RESERVED = ["tries", "backoff", "timeout"] as const;

// How a job is held by what's fluent on it (onQueue(), onConnection(), delay()): by the job, out of its properties,
// so none of its own is taken for one of them.
interface JobControl {
  connection: string | null;
  queue: string | null;
  delay: number;
}

const controls = new WeakMap<Job, JobControl>();

export function controlOf(job: Job): JobControl {
  let control = controls.get(job);

  if(!control) {
    control = { connection: null, queue: null, delay: 0 };
    controls.set(job, control);
  }

  return control;
}

// A job as its payload, JSON: its own properties but the reserved ones as its data. What can't be kept as JSON is refused,
// naming it, since it would come back as something else: a Date and a bigint are kept as themselves (`{"$date": …}`), a
// plain object, an array, text, a finite number, a boolean or null as they are, and nothing else — keep a model's id, not the model.
export function serialise(job: Job): string {
  const data: Record<string, unknown> = {};
  const name = job.constructor.name;

  for(const [key, value] of Object.entries(job)) {
    if(!(RESERVED as readonly string[]).includes(key))
      data[key] = encode(value, `${name}.${key}`);
  }

  const payload: JobPayload = {
    uuid: randomUUID(),
    job: (job.constructor as unknown as JobClass).jobName,
    data,
    tries: job.tries,
    backoff: job.backoff,
    timeout: job.timeout,
  };

  return JSON.stringify(payload);
}

function encode(value: unknown, at: string): unknown {
  if(value === null || typeof value == "string" || typeof value == "boolean")
    return value;

  if(typeof value == "number") {
    if(!Number.isFinite(value))
      throw new Error(`${at} is ${value}, which can't be queued: JSON would keep it as null.`);

    return value;
  }

  if(typeof value == "bigint")
    return { $bigint: value.toString() };

  if(value instanceof Date) {
    if(Number.isNaN(value.getTime()))
      throw new Error(`${at} is an invalid date, which can't be queued.`);

    return { $date: value.toISOString() };
  }

  if(Array.isArray(value))
    return value.map((item, index) => encode(item, `${at}[${index}]`));

  if(typeof value == "object" && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [key, encode(item, `${at}.${key}`)]));
  }

  const kind = typeof value == "object" && value !== null ? value.constructor.name : typeof value;

  throw new Error(`${at} is a ${kind}, which can't be queued as JSON: keep what it's from (its id) and find it again in handle().`);
}

function decode(value: unknown): unknown {
  if(Array.isArray(value))
    return value.map(decode);

  if(typeof value == "object" && value !== null) {
    const keys = Object.keys(value);

    if(keys.length == 1 && keys[0] == "$date" && "$date" in value && typeof value.$date == "string")
      return new Date(value.$date);

    if(keys.length == 1 && keys[0] == "$bigint" && "$bigint" in value && typeof value.$bigint == "string")
      return BigInt(value.$bigint);

    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decode(item)]));
  }

  return value;
}

// The payload a text is, checked.
export function payloadOf(text: string): JobPayload {
  const value: unknown = JSON.parse(text);

  if(typeof value != "object" || value === null || !("job" in value) || typeof value.job != "string" || !("data" in value) || typeof value.data != "object" || value.data === null)
    throw new Error("A queued job's payload isn't one: it has no job and data.");

  const { job, data } = value;
  const reserved = (name: string): unknown => name in value ? Reflect.get(value, name) : undefined;
  const uuid = reserved("uuid");
  const tries = reserved("tries");
  const backoff = reserved("backoff");
  const timeout = reserved("timeout");

  return {
    uuid: typeof uuid == "string" ? uuid : "",
    job,
    data: Object.fromEntries(Object.entries(data)),
    tries: typeof tries == "number" ? tries : null,
    backoff: typeof backoff == "number" || (Array.isArray(backoff) && backoff.every((item) => typeof item == "number")) ? backoff : 0,
    timeout: typeof timeout == "number" ? timeout : null,
  };
}

// A job made again from its payload, as PHP's unserialize() does: its class's prototype and its properties, not its
// constructor run again.
export function revive(payload: JobPayload, type: JobClass): Job {
  const job: Job = Object.create(type.prototype);

  Object.assign(job, Object.fromEntries(Object.entries(payload.data).map(([key, value]) => [key, decode(value)])));

  job.tries = payload.tries;
  job.backoff = payload.backoff;
  job.timeout = payload.timeout;

  return job;
}

// The seconds to wait after the nth failed attempt: a number, or the list's nth (the last, past its end).
export function backoffFor(backoff: number | readonly number[], attempts: number): number {
  if(typeof backoff == "number")
    return backoff;

  return backoff[Math.min(attempts, backoff.length) - 1] ?? 0;
}

// The jobs the app's providers registered (registerJobs()).
const registered = new WeakMap<Application, JobClass[]>();

export function addRegisteredJobs(app: Application, jobs: readonly JobClass[]) {
  registered.set(app, [...registered.get(app) ?? [], ...jobs]);
}

const known = new WeakMap<Application, Promise<ReadonlyMap<string, JobClass>>>();

// The job classes a worker can make again, by name: those providers registered, and the default exports of the files in the
// configuration's `paths` (`app/Jobs`). Two of one name are an error. Found once for an app.
export function jobsOf(app: Application, paths: readonly string[]): Promise<ReadonlyMap<string, JobClass>> {
  let found = known.get(app);

  if(!found) {
    found = discover(app, paths);
    known.set(app, found);
    found.catch(() => known.delete(app));
  }

  return found;
}

async function discover(app: Application, paths: readonly string[]): Promise<ReadonlyMap<string, JobClass>> {
  const classes: { type: JobClass; from: string }[] = (registered.get(app) ?? []).map((type) => ({ type, from: "registered" }));

  for(const folder of paths) {
    const directory = join(app.basePath, folder);
    const files = await readdir(directory, { recursive: true }).catch(() => []);

    for(const file of files.filter((name) => /\.(ts|mts|js|mjs)$/.test(name) && !/\.d\.m?ts$/.test(name)).sort()) {
      const module: unknown = await import(pathToFileURL(join(directory, file)).href);
      const exported = typeof module == "object" && module !== null && "default" in module ? module.default : undefined;

      if(!isJobClass(exported))
        throw new Error(`${relative(app.basePath, join(directory, file))} is in a jobs folder, but its default export isn't a job.`);

      classes.push({ type: exported, from: relative(app.basePath, join(directory, file)) });
    }
  }

  const byName = new Map<string, { type: JobClass; from: string }>();

  for(const entry of classes) {
    const other = byName.get(entry.type.jobName);

    if(other && other.type !== entry.type)
      throw new Error(`Two jobs are named ${entry.type.jobName}: ${other.from} and ${entry.from}. Rename one, or give it a static get jobName().`);

    byName.set(entry.type.jobName, entry);
  }

  return new Map([...byName].map(([name, { type }]) => [name, type]));
}

function isJobClass(value: unknown): value is JobClass {
  return typeof value == "function" && value.prototype instanceof Job;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value == "object" && value !== null && !Array.isArray(value);

// The queue configuration, checked; with none, Laravel's but for the default: a `sync` connection (a job runs as it's
// pushed), the `database` one, and an `array` one; failed jobs in the `failed_jobs` table; jobs from `app/Jobs`.
export function queueConfigOf(value: unknown): QueueConfig {
  const config = value === undefined ? {} : value;

  if(!isRecord(config))
    throw new Error("The queue configuration must be an object: config/queue.ts's default export.");

  const {
    default: name = "sync",
    connections = { sync: { driver: "sync" }, database: { driver: "database" }, array: { driver: "array" } },
    failed = { driver: "database" },
    paths = ["app/Jobs"],
  } = config;

  if(!isRecord(connections))
    throw new Error("The queue configuration's connections must be an object of each connection's settings.");

  const checked: Record<string, QueueConnectionConfig> = {};

  for(const [key, settings] of Object.entries(connections))
    checked[key] = connectionConfigOf(key, settings);

  if(typeof name != "string" || !(name in checked))
    throw new Error(`The queue configuration's default must name one of its connections (${Object.keys(checked).join(", ")}).`);

  if(!Array.isArray(paths) || paths.some((path) => typeof path != "string"))
    throw new Error("The queue configuration's paths must be a list of folders, from the app's base path, that jobs are in.");

  return { default: name, connections: checked, failed: failedConfigOf(failed), paths: paths.filter((path): path is string => typeof path == "string") };
}

function connectionConfigOf(key: string, settings: unknown): QueueConnectionConfig {
  const at = `The queue configuration's connections.${key}`;
  const driver = isRecord(settings) ? settings.driver : undefined;

  if(!isRecord(settings) || (driver !== "sync" && driver !== "array" && driver !== "database"))
    throw new Error(`${at}.driver must be "sync", "array" or "database".`);

  if(driver != "database")
    return { driver };

  const text = (field: string, fallback: string | null): string | null => {
    const given = settings[field];

    if(given === undefined || given === null || given === "")
      return fallback;

    if(typeof given != "string")
      throw new Error(`${at}.${field} must be text.`);

    return given;
  };
  const retryAfter = settings.retryAfter === undefined || settings.retryAfter === null || settings.retryAfter === "" ? 90 : Number(settings.retryAfter);

  if(!Number.isInteger(retryAfter) || retryAfter < 1)
    throw new Error(`${at}.retryAfter must be the seconds a job taken may take, 1 or more.`);

  return { driver, connection: text("connection", null), table: text("table", "jobs") ?? "jobs", queue: text("queue", "default") ?? "default", retryAfter };
}

function failedConfigOf(value: unknown): FailedConfig {
  const driver = isRecord(value) ? value.driver : undefined;

  if(!isRecord(value) || (driver !== "database" && driver !== "array" && driver !== "null"))
    throw new Error(`The queue configuration's failed.driver must be "database", "array" or "null".`);

  if(driver != "database")
    return { driver };

  const connection = value.connection === undefined || value.connection === null || value.connection === "" ? null : value.connection;
  const table = value.table === undefined || value.table === null || value.table === "" ? "failed_jobs" : value.table;

  if((connection !== null && typeof connection != "string") || typeof table != "string")
    throw new Error("The queue configuration's failed.connection and failed.table must be text.");

  return { driver, connection, table };
}

// Config isn't needed by the helpers above; the provider reads it.
export function configOf(app: Application): QueueConfig {
  return queueConfigOf(app.make(Config).get("queue"));
}

// A random id for a failed job's log line, short.
export const shortId = (uuid: string) => uuid.slice(0, 8);

// An error as the failed jobs table keeps it: its stack, and what caused it.
export function exceptionText(error: unknown, depth = 0): string {
  if(!(error instanceof Error))
    return String(error);

  const own = error.stack ?? `${error.name}: ${error.message}`;

  return depth < 5 && error.cause !== undefined ? `${own}\nCaused by: ${exceptionText(error.cause, depth + 1)}` : own;
}

// What `queue:restart` writes to the cache and a worker reads: a value that's new each time one's asked for.
export const RESTART_KEY = "coven:queue:restart";

// What the restart signal is now: whatever `queue:restart` last wrote, or null if it never has, or the app has no cache to hear it by (or the
// cache can't be reached just now, which mustn't stop a worker).
export async function restartSignal(app: Application): Promise<unknown> {
  if(!app.has(CacheManager))
    return null;

  try {
    return await app.make(CacheManager).store().get(RESTART_KEY) ?? null;
  } catch {
    return null;
  }
}

// What the migrations make: Laravel's jobs and failed jobs tables, its times seconds since 1970 in BIGINTs so they last past 2038.
export const JOBS = `import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("jobs", (table) => {
      table.id();
      table.string("queue").index();
      table.longText("payload");
      table.unsignedTinyInteger("attempts");
      table.unsignedBigInteger("reserved_at").nullable();
      table.unsignedBigInteger("available_at");
      table.unsignedBigInteger("created_at");
    });
  }

  async down() {
    await Schema.dropIfExists("jobs");
  }
}
`;

export const FAILED = `import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("failed_jobs", (table) => {
      table.id();
      table.string("uuid").unique();
      table.text("connection");
      table.text("queue");
      table.longText("payload");
      table.longText("exception");
      table.unsignedBigInteger("failed_at");
    });
  }

  async down() {
    await Schema.dropIfExists("failed_jobs");
  }
}
`;

export function failedOf(row: Record<string, unknown>): FailedJob | null {
  const { id, uuid, connection, queue, payload, exception, failed_at: failedAt } = row;

  if(typeof id != "number" || typeof uuid != "string" || typeof connection != "string" || typeof queue != "string" || typeof payload != "string" || typeof exception != "string" || typeof failedAt != "number")
    return null;

  return { id, uuid, connection, queue, payload, exception, failedAt };
}

export async function run(job: Job): Promise<void> {
  try {
    await job.handle();
  } catch(error) {
    await job.failed?.(error instanceof Error ? error : new Error(String(error)));

    throw error;
  }
}
