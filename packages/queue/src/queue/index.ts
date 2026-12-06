export { default as ArrayFailedJobs } from "#queue/ArrayFailedJobs";
export { default as ArrayQueue } from "#queue/ArrayQueue";
export { default as DatabaseFailedJobs } from "#queue/DatabaseFailedJobs";
export { default as DatabaseQueue } from "#queue/DatabaseQueue";
export { default as Job } from "#queue/Job";
export { default as Queue } from "#queue/Queue";
export { default as QueueFake } from "#queue/QueueFake";
export { default as QueueManager } from "#queue/QueueManager";
export { default as QueueServiceProvider } from "#queue/QueueServiceProvider";
export { default as SyncQueue } from "#queue/SyncQueue";
export { default as Worker } from "#queue/Worker";

// What a job is kept as, JSON (H28): its own id, its class's name, its data — what its properties held — and what the worker
// needs of it before it's made again: how many tries it has, how long to wait between them, and how long it may run.
export interface JobPayload {
  uuid: string;
  job: string;
  data: Record<string, unknown>;
  tries: number | null;
  backoff: number | readonly number[];
  timeout: number | null;
}

// A job being pushed: its payload, the queue it goes to, when it may first run (seconds since 1970), and the job itself, which
// a queue that runs it now (`sync`) uses — none for a payload pushed again (`queue:retry`).
export interface PushedJob {
  readonly job: import("#queue/Job").default | null;
  readonly payload: string;
  readonly queue: string;
  readonly availableAt: number;
}

// A job taken off a queue to be run: how many times it's been taken (this one included), and what to do with it after —
// delete it when it's done, or release it to be tried again after a time.
export interface ReservedJob {
  readonly id: string | number;
  readonly queue: string;
  readonly payload: string;
  readonly attempts: number;
  delete(): Promise<void>;
  release(delaySeconds: number): Promise<void>;
}

// Where jobs wait (a driver, H28): `push()` keeps one; `pop()` takes the oldest ready one of the queues, the first queue
// first, as one step, so of two workers at once, only one gets it; `size()` counts a queue's jobs, those taken included.
export interface QueueDriver {
  push(pushed: PushedJob): Promise<void>;
  pop(queues: readonly string[]): Promise<ReservedJob | null>;
  size(queue: string): Promise<number>;
}

// A job that failed for good: kept for `queue:failed` to list and `queue:retry` to push again.
export interface FailedJob {
  readonly id: number;
  readonly uuid: string;
  readonly connection: string;
  readonly queue: string;
  readonly payload: string;
  readonly exception: string;
  readonly failedAt: number;
}

// Where failed jobs are kept.
export interface FailedJobStore {
  log(failed: Omit<FailedJob, "id">): Promise<void>;
  all(): Promise<FailedJob[]>;
  find(id: string): Promise<FailedJob | null>;
  forget(id: string): Promise<boolean>;
  flush(): Promise<number>;
}

// A connection's settings, as `config/queue.ts` gives them, Laravel's config/queue.php's, checked, what's left out filled in:
// `sync` runs a job as it's pushed; `array` keeps jobs in memory, for tests; `database` keeps them in a table, to be run by
// `queue:work` — `queue` the queue used unless a job says, `retryAfter` the seconds a job taken may take before another worker
// may take it (a worker that died), `connection` the database connection (the default one if null).
export type QueueConnectionConfig =
  | { driver: "sync" }
  | { driver: "array" }
  | { driver: "database"; connection: string | null; table: string; queue: string; retryAfter: number };

// Where jobs that failed for good are kept: a table, in memory, or nowhere.
export type FailedConfig =
  | { driver: "database"; connection: string | null; table: string }
  | { driver: "array" }
  | { driver: "null" };

export interface QueueConfig {
  default: string;
  connections: Readonly<Record<string, QueueConnectionConfig>>;
  failed: FailedConfig;
  // The folders, from the app's base path, whose files' default exports are jobs.
  paths: readonly string[];
}

// A job's class, as a worker makes it again: any class that extends Job, whatever its constructor takes.
export type JobClass = (abstract new (...args: never[]) => import("#queue/Job").default) & { readonly jobName: string };

// What a worker was asked to do (`queue:work`'s options).
export interface WorkerOptions {
  connection?: string;
  // The queues it takes from, the first first.
  queues?: readonly string[];
  // Seconds to wait when there's nothing to run.
  sleep?: number;
  // Tries for a job that doesn't say; 1.
  tries?: number;
  // Stop after this many jobs, or this many seconds; 0 is no limit.
  maxJobs?: number;
  maxTime?: number;
  // Stop when there's nothing to run, or after one job.
  stopWhenEmpty?: boolean;
  once?: boolean;
  // Told what's happening, line by line.
  output?: (line: string) => void;
}

// How a worker's run ended: the jobs it ran and how many failed for good, and whether it stopped because `queue:restart` was asked for.
export interface WorkerResult {
  processed: number;
  failed: number;
  restarted: boolean;
}
