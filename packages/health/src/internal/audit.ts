import { constants, existsSync } from "node:fs";
import { access, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { Config } from "@coven-js/config";
import { DatabaseManager } from "@coven-js/database";
import { migratorFor } from "@coven-js/database/internal/migrations";
import type { Application } from "@coven-js/foundation";
import type { AuditFinding, AuditRule, HealthStatus } from "#health";
import { identifier } from "#internal/health";

const TESTS_KEY = "base64:dGVzdHMgb25seTogbmV2ZXIgYSBzZXJ2ZXIncyBrZXk=";

const found = (rule: string, status: HealthStatus, message: string, hint?: string): AuditFinding => hint ? { rule, status, message, hint } : { rule, status, message };

// The audit's rules (H42): what `coven doctor` asks of an app before it's run for real. Each gives findings — ok, a warning, or a failure — in words, with what to do. A failure is
// something that makes the app unsafe or broken in production; a warning is something a person running it should know and may have a reason for.
export function auditRules(): [string, AuditRule][] {
  return [
    ["environment", environment],
    ["session", session],
    ["http", http],
    ["database", database],
    ["cache", cache],
    ["queue", queue],
    ["mail", mail],
    ["log", log],
    ["broadcasting", broadcasting],
    ["files", files],
    ["pdf", pdf],
    ["backup", backup],
  ];
}

const get = (app: Application, key: string): unknown => app.make(Config).get(key);
const record = (value: unknown): Record<string, unknown> => typeof value == "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};

const environment: AuditRule = app => {
  const rule = "environment";
  const out: AuditFinding[] = [];
  const key = get(app, "app.key");
  const decoded = typeof key == "string" && key.startsWith("base64:") ? Buffer.from(key.slice(7), "base64") : null;

  out.push(get(app, "app.env") == "production" ? found(rule, "ok", "APP_ENV is production.") : found(rule, "warn", `APP_ENV is ${String(get(app, "app.env"))}, not production.`, "Set APP_ENV=production on the server: it turns off the details errors show and the dev conveniences."));
  out.push(get(app, "app.debug") === true ? found(rule, "fail", "APP_DEBUG is on: an error shows its message, class and stack to whoever caused it.", "Set APP_DEBUG=false.") : found(rule, "ok", "APP_DEBUG is off."));

  if(key === TESTS_KEY)
    out.push(found(rule, "fail", "APP_KEY is the key the test suites use, which is in the source: anyone can forge a signed link with it.", "Run `coven key:generate`."));
  else if(!decoded || decoded.length < 32)
    out.push(found(rule, "fail", "APP_KEY isn't set, or isn't a base64 key of 32 bytes: signed links, password resets and the WebSocket secret are signed with it.", "Run `coven key:generate`."));
  else
    out.push(found(rule, "ok", "APP_KEY is a 32-byte key."));

  out.push(typeof get(app, "app.url") == "string" && String(get(app, "app.url")).startsWith("https://") ? found(rule, "ok", "APP_URL is https.") : found(rule, "warn", `APP_URL is ${String(get(app, "app.url"))}, not https: links in mail point there.`, "Set APP_URL to the public address, https://…"));

  const frontend = String(get(app, "app.frontendUrl") ?? "");

  if(frontend && !frontend.startsWith("https://"))
    out.push(found(rule, "warn", `FRONTEND_URL is ${frontend}, not https: the links in invitations and password resets point there.`, "Set FRONTEND_URL to the public address of the pages."));

  return out;
};

const session: AuditRule = app => {
  const rule = "session";
  const settings = record(get(app, "session"));
  const out: AuditFinding[] = [];

  out.push(settings.secure === true ? found(rule, "ok", "The session cookie is Secure.") : found(rule, "fail", "The session cookie isn't marked Secure: a browser would send it over plain HTTP too.", "Set SESSION_SECURE_COOKIE=true (and serve over HTTPS)."));

  if(settings.driver == "array")
    out.push(found(rule, "fail", "Sessions are kept in memory (the array driver): each restart signs everyone out, and two processes don't share them.", "Set SESSION_DRIVER=database."));

  if(settings.sameSite == "none")
    out.push(found(rule, "warn", "The session cookie is SameSite=None: another site's page can send it.", "Use lax, unless a page on another site must call the API as the user."));

  return out;
};

const http: AuditRule = app => {
  const rule = "http";
  const settings = record(get(app, "http"));
  const out: AuditFinding[] = [];
  const proxies = settings.trustedProxies;
  const configured = proxies !== undefined && proxies !== null && proxies !== "" && !(Array.isArray(proxies) && proxies.length == 0);

  if(!configured)
    out.push(found(rule, String(get(app, "app.url")).startsWith("https://") ? "warn" : "ok", "No trusted proxies: request.ip() is the connection's address — behind nginx, every client is 127.0.0.1, so the login throttle, the rate limiter and the logs can't tell them apart.", "Set TRUSTED_PROXIES=loopback (or the proxy's address) in config/http.ts, if a proxy is in front."));
  else if(proxies == "*")
    out.push(found(rule, "warn", 'Every connection is trusted as a proxy ("*"): a client that reaches the server directly can say who it is.', "List the proxy's address instead, unless the server can only be reached through it."));
  else
    out.push(found(rule, "ok", "Trusted proxies are set."));

  const host = get(app, "app.host");

  if(configured && proxies != "*" && (host === null || host === undefined || host === "" || host == "0.0.0.0" || host == "::"))
    out.push(found(rule, "warn", "The API listens on every interface although a proxy is in front of it: it can be reached directly, port and all, around the proxy's limits and its TLS.", "Set APP_HOST=127.0.0.1 and let only the proxy reach it."));

  const cors = record(get(app, "cors"));
  const origins = Array.isArray(cors.allowedOrigins) ? cors.allowedOrigins : [];

  if(origins.includes("*"))
    out.push(found(rule, "warn", 'CORS allows every origin ("*"): any site can call the API from a browser.', "List the origins that may."));

  return out;
};

const database: AuditRule = async app => {
  const rule = "database";
  const out: AuditFinding[] = [];

  if(!app.has(DatabaseManager))
    return out;

  const settings = record(get(app, "database"));
  const connection = record(record(settings.connections)[String(settings.default)]);

  if(connection.username == "root")
    out.push(found(rule, "warn", "The app connects to MySQL as root.", "Make a user with rights on this database only (deploy/mysql.sql)."));

  if(connection.password === "" || connection.password === undefined || connection.password === null)
    out.push(found(rule, "fail", "The database user has no password.", "Set DB_PASSWORD."));

  try {
    await app.make(DatabaseManager).connection().scalar("select 1");
    out.push(found(rule, "ok", "The database answers."));
  } catch(error) {
    return [...out, found(rule, "fail", `The database doesn't answer: ${error instanceof Error ? error.message : String(error)}`, "Check DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME and DB_PASSWORD.")];
  }

  try {
    const pending = (await migratorFor(app, null).status()).filter(migration => migration.batch === null);

    out.push(pending.length ? found(rule, "fail", `${pending.length} migration${pending.length == 1 ? " is" : "s are"} pending (${pending.slice(0, 3).map(each => each.name).join(", ")}${pending.length > 3 ? "…" : ""}).`, "Run `coven migrate --force`.") : found(rule, "ok", "Every migration has run."));
  } catch(error) {
    out.push(found(rule, "warn", `The migrations couldn't be read: ${error instanceof Error ? error.message : String(error)}`));
  }

  return out;
};

const cache: AuditRule = app => {
  const rule = "cache";
  const settings = record(get(app, "cache"));

  if(settings.default === undefined)
    return [];

  return settings.default == "array"
    ? [found(rule, "fail", "The cache is in memory (the array store): rate limits, locks and the worker restart signal aren't shared between processes, and are lost at each restart.", "Set CACHE_STORE=database.")]
    : [found(rule, "ok", `The cache is ${String(settings.default)}.`)];
};

const queue: AuditRule = async app => {
  const rule = "queue";
  const settings = record(get(app, "queue"));

  if(settings.default === undefined)
    return [];

  const out: AuditFinding[] = [];

  if(settings.default == "sync" || record(record(settings.connections)[String(settings.default)]).driver == "sync")
    return [found(rule, "warn", "The queue runs jobs in the request that queued them (sync): every mail, notification and listener makes someone wait, and a failure isn't retried.", "Set QUEUE_CONNECTION=database and run `coven queue:work` under a supervisor.")];

  out.push(found(rule, "ok", `The queue is ${String(settings.default)}.`));

  const failed = record(settings.failed);

  if(app.has(DatabaseManager) && failed.driver == "database" && typeof failed.table == "string") {
    try {
      const count = Number(await app.make(DatabaseManager).connection().scalar(`select count(*) from ${identifier(failed.table, "failed jobs' table")}`));

      if(count > 0)
        out.push(found(rule, "warn", `${count} failed job${count == 1 ? "" : "s"} wait in the failed jobs table.`, "See `coven queue:failed`, then `queue:retry` or `queue:flush`."));
    } catch {
      out.push(found(rule, "warn", "The failed jobs table can't be read: has it been migrated?"));
    }
  }

  return out;
};

const mail: AuditRule = app => {
  const rule = "mail";
  const settings = record(get(app, "mail"));

  if(settings.default === undefined)
    return [];

  return settings.default == "log" || settings.default == "array"
    ? [found(rule, "fail", `Mail goes to the ${String(settings.default)} mailer: nothing is sent. Confirmation, reset and invitation links never reach anyone.`, "Set MAIL_MAILER=smtp and the MAIL_* settings.")]
    : [found(rule, "ok", `Mail goes by ${String(settings.default)}.`)];
};

const log: AuditRule = app => {
  const rule = "log";
  const settings = record(get(app, "logging"));

  if(settings.default === undefined)
    return [];

  const channel = record(record(settings.channels)[String(settings.default)]);
  const out: AuditFinding[] = [];

  if(settings.default == "array" || settings.default == "null")
    return [found(rule, "fail", `Logging goes to ${String(settings.default)}: errors leave no record.`, "Set LOG_CHANNEL=stack (a daily file and stderr).")];

  out.push(found(rule, "ok", `Logging goes to ${String(settings.default)}.`));

  if(channel.level == "debug")
    out.push(found(rule, "warn", "The log level is debug: every query and detail is written, which fills the disk and may record what shouldn't be kept.", "Set LOG_LEVEL=info (or warning)."));

  return out;
};

const broadcasting: AuditRule = app => {
  const rule = "broadcasting";
  const settings = record(get(app, "broadcasting"));
  const connection = record(record(settings.connections)[String(settings.default)]);

  if(connection.driver != "websockets")
    return [];

  const origins = Array.isArray(connection.allowedOrigins) ? connection.allowedOrigins : [];

  return origins.length
    ? [found(rule, "ok", "The WebSocket server accepts connections from listed origins only.")]
    : [found(rule, "warn", "The WebSocket server accepts connections from any origin.", "List the pages' origin in broadcasting.connections.websockets.allowedOrigins.")];
};

const files: AuditRule = async app => {
  const rule = "files";
  const out: AuditFinding[] = [];

  try {
    await access(join(app.basePath, "storage"), constants.W_OK);
    out.push(found(rule, "ok", "The storage folder is writable."));
  } catch {
    out.push(found(rule, "fail", "The storage folder isn't writable: logs and sessions' files can't be written.", "Give the app's user ownership of storage/."));
  }

  try {
    const mode = (await stat(join(app.basePath, ".env"))).mode & 0o777;

    out.push((mode & 0o007) ? found(rule, "fail", `.env can be read by every user on the machine (mode ${mode.toString(8)}): it holds the database password and the key.`, "chmod 600 .env") : (mode & 0o070) ? found(rule, "warn", `.env can be read by the app's group (mode ${mode.toString(8)}).`, "chmod 600 .env") : found(rule, "ok", ".env is readable by its owner only."));
  } catch {
    out.push(found(rule, "ok", "There's no .env: the environment is set by the server."));
  }

  return out;
};

// A PDF with names in it needs a font with their letters (ɛ, ɔ, ŋ, ₵): `config("pdf")` gives its file, or places to look; with none found those letters print as question marks.
const pdf: AuditRule = app => {
  const rule = "pdf";
  const settings = record(get(app, "pdf"));

  if(Object.keys(settings).length == 0)
    return [];

  const named = typeof settings.font == "string" && settings.font ? settings.font : null;
  const candidates = Array.isArray(settings.candidates) ? settings.candidates.filter((path): path is string => typeof path == "string") : [];

  if(named)
    return existsSync(named) ? [found(rule, "ok", `PDFs use the font ${named} for the letters Helvetica lacks.`)] : [found(rule, "fail", `PDF_FONT names ${named}, which isn't there: PDFs would print ɛ, ɔ, ŋ and ₵ as question marks.`, "Fix PDF_FONT, or install a font: `apt-get install fonts-dejavu-core`.")];

  const have = candidates.find(path => existsSync(path));

  return have
    ? [found(rule, "ok", `PDFs use the font ${have} for the letters Helvetica lacks.`)]
    : [found(rule, "warn", "No font for PDFs is installed: ɛ, ɔ, ŋ and ₵ in a customer's name or address would print as question marks.", "Install one: `apt-get install fonts-dejavu-core`, or set PDF_FONT to a .ttf file.")];
};

const backup: AuditRule = async app => {
  const rule = "backup";
  const settings = record(get(app, "backup"));

  if(Object.keys(settings).length == 0)
    return [found(rule, "warn", "No backups are configured: the books live in one database, and nothing else has them.", "Set up config/backup.ts and schedule `backup:run` (see the deployment guide).")];

  const folder = String(settings.path ?? "storage/backups");
  const path = join(folder.startsWith("/") ? folder : join(app.basePath, folder), "latest.json");

  try {
    const latest = JSON.parse(await readFile(path, "utf8")) as { finishedAt?: string; ok?: boolean };
    const hours = latest.finishedAt ? (Date.now() - Date.parse(latest.finishedAt)) / 3_600_000 : Infinity;

    return latest.ok === false || hours > 26
      ? [found(rule, "fail", latest.ok === false ? "The last backup failed." : `The last backup was ${Math.round(hours)} hours ago.`, "Run `coven backup:run` and look at the schedule.")]
      : [found(rule, "ok", `The last backup was ${Math.round(hours)} hours ago.`)];
  } catch {
    return [found(rule, "warn", "Backups are configured but none has been made yet.", "Run `coven backup:run`.")];
  }
};
