import { constants, existsSync } from "node:fs";
import { access, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { CacheManager, Heartbeat } from "@coven-js/cache";
import { Config } from "@coven-js/config";
import { DatabaseManager } from "@coven-js/database";
import type { Application } from "@coven-js/foundation";
import type { HealthCheckFunction, HealthConfig } from "#health";
import { identifier } from "#internal/health";

// What a connection's settings say of one setting, by the app's configuration.
function settings(config: { get(key: string): unknown }, key: string): Record<string, unknown> {
  const value = config.get(key);

  return typeof value == "object" && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

// The checks Coven has for an app (H42): the database answers, the cache keeps what it's given, the queue isn't piling up and hasn't failed too many, a worker and the scheduler have reported
// lately (the scheduler's only where the app defines a schedule: routes/console.ts), the WebSocket server answers, the storage folder is writable and the last backup is recent. The database, cache and storage are critical: without them the app can't serve.
// The others are what a person should hear of, and don't take the app out of service.
export function builtInChecks(app: Application, config: HealthConfig): Record<string, { run: HealthCheckFunction; critical: boolean }> {
  const found: Record<string, { run: HealthCheckFunction; critical: boolean }> = {};
  const settingsOf = app.make(Config);
  const queue = settings(settingsOf, "queue");
  const connections = settings({ get: (key: string) => (queue.connections as Record<string, unknown> | undefined)?.[key] }, String(queue.default));
  const queued = String(queue.default ?? "sync") != "sync" && connections.driver !== "sync";

  if(config.checks.database && app.has(DatabaseManager))
    found.database = { critical: true, run: async () => void await app.make(DatabaseManager).connection().scalar("select 1") };

  if(config.checks.cache && app.has(CacheManager))
    found.cache = {
      critical: true,
      run: async () => {
        const store = app.make(CacheManager).store();
        const key = "coven:health:probe";

        await store.put(key, "ok", 60);

        if(await store.get(key) !== "ok")
          return { status: "fail", message: "The cache doesn't keep what it's given." };

        await store.forget(key);
      },
    };

  if(config.checks.storage)
    found.storage = {
      critical: true,
      run: async () => {
        const path = join(app.basePath, "storage", `.health-${process.pid}`);

        await writeFile(path, "ok");
        await unlink(path);
      },
    };

  if(config.checks.queue && queued && connections.driver == "database" && app.has(DatabaseManager))
    found.queue = {
      critical: false,
      run: async () => {
        const database = app.make(DatabaseManager).connection(typeof connections.connection == "string" && connections.connection ? connections.connection : undefined);
        const jobs = identifier(connections.table ?? "jobs", "queue's table");
        const failedTable = (queue.failed as Record<string, unknown> | undefined)?.table;
        const oldest = Number(await database.scalar(`select min(available_at) from ${jobs} where reserved_at is null and available_at <= ?`, [Math.floor(Date.now() / 1000)]));
        const backlog = Number.isFinite(oldest) && oldest > 0 ? Math.floor(Date.now() / 1000) - oldest : 0;
        const failed = typeof failedTable == "string" ? Number(await database.scalar(`select count(*) from ${identifier(failedTable, "failed jobs' table")}`)) : 0;
        const problems: string[] = [];

        if(backlog > config.thresholds.queueBacklog)
          problems.push(`the oldest job has waited ${backlog} seconds`);

        if(failed > config.thresholds.failedJobs)
          problems.push(`${failed} jobs have failed`);

        return problems.length ? { status: "warn", message: `${problems.join(", ")}.` } : { status: "ok", message: `${failed} failed, the oldest waiting ${backlog} s.` };
      },
    };

  for(const [name, label, limit, enabled] of [["worker", "queue", config.thresholds.workerAge, queued], ["schedule", "schedule", config.thresholds.scheduleAge, existsSync(join(app.basePath, "routes", "console.ts")) || existsSync(join(app.basePath, "routes", "console.js"))]] as const) {
    if(config.checks[name] && enabled && app.has(CacheManager))
      found[name] = {
        critical: false,
        run: async () => {
          const age = await Heartbeat.age(app, label);

          if(age === null)
            return { status: "warn", message: `No ${name == "worker" ? "queue worker" : "scheduler"} has reported yet: is it running?` };

          return age > limit ? { status: "fail", message: `The last report was ${Math.round(age)} seconds ago (the limit is ${limit}): it has stopped or hung.` } : { status: "ok", message: `Reported ${Math.round(age)} s ago.` };
        },
      };
  }

  const broadcasting = settings(settingsOf, "broadcasting");
  const socket = settings({ get: (key: string) => (broadcasting.connections as Record<string, unknown> | undefined)?.[key] }, String(broadcasting.default));

  if(config.checks.websockets && socket.driver == "websockets")
    found.websockets = {
      critical: false,
      run: async () => {
        const base = typeof socket.publishUrl == "string" && socket.publishUrl ? socket.publishUrl : `http://${socket.host ?? "127.0.0.1"}:${socket.port ?? 7778}`;
        const response = await fetch(`${base.replace(/\/+$/, "")}/health`, { signal: AbortSignal.timeout(2000) });

        return response.ok ? { status: "ok", message: `${((await response.json().catch(() => ({}))) as { connections?: number }).connections ?? 0} connected.` } : { status: "fail", message: `The WebSocket server answered ${response.status}.` };
      },
    };

  if(config.checks.backup && settingsOf.get("backup") !== undefined)
    found.backup = {
      critical: false,
      run: async () => {
        const folder = String(settings(settingsOf, "backup").path ?? "storage/backups");
        const path = join(folder.startsWith("/") ? folder : join(app.basePath, folder), "latest.json");

        try {
          await access(path, constants.R_OK);
        } catch {
          return { status: "warn", message: "No backup has been made yet." };
        }

        const latest = JSON.parse(await readFile(path, "utf8")) as { finishedAt?: string; ok?: boolean; file?: string; error?: string };
        const age = latest.finishedAt ? (Date.now() - Date.parse(latest.finishedAt)) / 1000 : Infinity;

        if(latest.ok === false)
          return { status: "fail", message: `The last backup failed: ${latest.error ?? "no reason given"}.` };

        return age > config.thresholds.backupAge ? { status: "fail", message: `The last good backup was ${Math.round(age / 3600)} hours ago.` } : { status: "ok", message: `The last backup was ${Math.round(age / 3600)} hours ago.` };
      },
    };

  return found;
}
