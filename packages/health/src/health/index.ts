export { default as Health } from "#health/Health";
export { default as HealthManager } from "#health/HealthManager";
export { default as HealthServiceProvider } from "#health/HealthServiceProvider";

export type HealthStatus = "ok" | "warn" | "fail";

// What one check found (H42): ok, a warning, or a failure, in words if it has any, and how long it took.
export interface HealthResult {
  readonly status: HealthStatus;
  readonly message?: string;
  readonly milliseconds: number;
}

// What every check found, and what it comes to: `fail` if a critical one failed (an app that can't reach its database can't serve, so `/health` answers 503), `degraded` if anything
// else isn't ok (a worker that's gone quiet: the app serves, and someone should look), `ok` otherwise.
export interface HealthReport {
  readonly status: "ok" | "degraded" | "fail";
  readonly checks: Readonly<Record<string, HealthResult>>;
  readonly checkedAt: string;
}

// What a check gives back: nothing or `true` is ok, `false` a failure, or `{ status, message }`. One that throws failed, with its message.
export type HealthOutcome = void | boolean | { readonly status?: HealthStatus; readonly message?: string };

export type HealthCheckFunction = (app: import("@coven-js/foundation").Application) => HealthOutcome | Promise<HealthOutcome>;

// How a check counts: `critical` ones (the default) decide whether the app is up; `timeout` (3 seconds) is how long it has.
export interface HealthCheckOptions {
  readonly critical?: boolean;
  readonly timeout?: number;
}

// Something the audit found in the app's configuration or what it runs on, and what to do.
export interface AuditFinding {
  readonly rule: string;
  readonly status: HealthStatus;
  readonly message: string;
  readonly hint?: string;
}

export type AuditRule = (app: import("@coven-js/foundation").Application) => AuditFinding[] | Promise<AuditFinding[]>;

// `config("health")`, checked, with its defaults: whether to add `/up` and `/health`; the `token` that shows a caller the detail of each check; which checks run (the ones
// whose part of the app isn't there are left out by themselves); and the limits they hold to — in seconds, but `timeout` in milliseconds.
export interface HealthConfig {
  readonly routes: boolean;
  readonly token: string | null;
  readonly checks: Readonly<Record<"database" | "cache" | "queue" | "worker" | "schedule" | "websockets" | "storage" | "backup", boolean>>;
  readonly thresholds: {
    readonly timeout: number;
    readonly queueBacklog: number;
    readonly failedJobs: number;
    readonly workerAge: number;
    readonly scheduleAge: number;
    readonly backupAge: number;
  };
}
