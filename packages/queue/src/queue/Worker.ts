import { randomUUID } from "node:crypto";
import { Heartbeat } from "@coven-js/cache";
import type { Application } from "@coven-js/foundation";
import { LogManager } from "@coven-js/log";
import type { JobClass, JobPayload, ReservedJob, WorkerOptions, WorkerResult } from "#queue";
import QueueManager from "#queue/QueueManager";
import { backoffFor, exceptionText, jobsOf, now, payloadOf, restartSignal, revive } from "#internal/queue";

// A worker (H28), as Laravel's `queue:work`: it takes jobs off a connection's queues, the first queue first, runs each,
// and deletes it when it's done. One that throws is released to be tried again after its backoff, until it has had its tries
// (its own, else the worker's `--tries`, else 1); then it's failed — kept in the failed jobs, its failed() called — and
// deleted. A job taken more often than it has tries (its worker died with it, `retryAfter` went by) is failed at once.
// With nothing to run it sleeps, and stop() ends it after the job it's on: it's asked to by SIGTERM, as `queue:work` does. `queue:restart`
// does the same by the cache, so a deploy can reach every worker on every machine: each looks at what the signal is when it starts, and again
// before each job and each time it wakes, and ends, between jobs, once it's different — Laravel's way; a supervisor starts it again, on the new code.
//
// A job that runs past its `timeout` is counted a failure and the worker goes on, but JavaScript can't stop what a job
// began, so it may still be running: give a job only the timeout it should never reach.
export default class Worker {
  private readonly app: Application;
  private stopping = false;
  private wake: (() => void) | null = null;

  constructor(app: Application) {
    this.app = app;
  }

  // Ends it after the job it's on, or at once if it's asleep.
  stop(): void {
    this.stopping = true;
    this.wake?.();
  }

  // Works until it's stopped, or there's nothing to run (`stopWhenEmpty`), or one job's been run (`once`), or it's run `maxJobs`
  // or for `maxTime` seconds, or a restart's been asked for: how many jobs it ran, how many of them failed for good, and whether it was
  // a restart that ended it.
  async run(options: WorkerOptions = {}): Promise<WorkerResult> {
    const manager = this.app.make(QueueManager);
    const connection = options.connection ?? manager.config.default;
    const driver = manager.connection(connection);
    const queues = options.queues?.length ? options.queues : [manager.queueOf(connection)];
    const known = await jobsOf(this.app, manager.config.paths);
    const started = now();
    const result: WorkerResult = { processed: 0, failed: 0, restarted: false };
    const asked = await restartSignal(this.app);

    this.stopping = false;

    while(!this.stopping) {
      await Heartbeat.beat(this.app, "queue");

      if(options.maxTime && now() - started >= options.maxTime)
        break;

      if(await restartSignal(this.app) !== asked) {
        result.restarted = true;
        options.output?.("A restart was asked for: stopping.");

        break;
      }

      let reserved: ReservedJob | null = null;

      try {
        reserved = await driver.pop(queues);
      } catch(error) {
        this.report(error, "Taking a job off the queue failed", { connection });
        options.output?.(`Taking a job off the queue failed: ${error instanceof Error ? error.message : String(error)}`);
        await this.sleep(options.sleep ?? 3);

        continue;
      }

      if(!reserved) {
        if(options.stopWhenEmpty || options.once)
          break;

        await this.sleep(options.sleep ?? 3);

        continue;
      }

      if(await this.process(reserved, connection, known, options))
        result.failed++;

      result.processed++;

      if(options.once || (options.maxJobs && result.processed >= options.maxJobs))
        break;
    }

    return result;
  }

  // Runs a job taken off a queue: whether it failed for good.
  private async process(reserved: ReservedJob, connection: string, known: ReadonlyMap<string, JobClass>, options: WorkerOptions): Promise<boolean> {
    const output = options.output ?? (() => {});
    let payload: JobPayload;

    try {
      payload = payloadOf(reserved.payload);
    } catch(error) {
      await reserved.delete();
      this.report(error, "A queued job was dropped: its payload isn't one", { connection, queue: reserved.queue });
      output(`Dropped job ${reserved.id}: its payload isn't one.`);

      return true;
    }

    const name = payload.job;
    const type = known.get(name);

    if(!type)
      return this.fail(reserved, payload, connection, new Error(`The job ${name} isn't known: put its class in app/Jobs, or register it with registerJobs().`), undefined, output);

    const tries = payload.tries ?? options.tries ?? 1;
    const job = revive(payload, type);

    if(tries > 0 && reserved.attempts > tries)
      return this.fail(reserved, payload, connection, new Error(`${name} has been attempted too many times (${tries}).`), job, output);

    output(`Processing: ${name}`);

    try {
      await this.within(() => job.handle(), payload.timeout, name);
      await reserved.delete();
      this.log("info", `Processed ${name}`, { job: name, queue: reserved.queue, attempts: reserved.attempts });
      output(`Processed:  ${name}`);

      return false;
    } catch(error) {
      if(tries > 0 && reserved.attempts >= tries)
        return this.fail(reserved, payload, connection, error, job, output);

      const delay = backoffFor(payload.backoff, reserved.attempts);

      await reserved.release(delay);
      this.log("warning", `${name} failed, to be tried again`, { job: name, queue: reserved.queue, attempts: reserved.attempts, delay, exception: error });
      output(`Failed:     ${name} (attempt ${reserved.attempts} of ${tries}); trying again ${delay ? `in ${delay} seconds` : "now"}.`);

      return false;
    }
  }

  // A job that has failed for good: deleted, kept with the failed ones, its own failed() told.
  private async fail(reserved: ReservedJob, payload: JobPayload, connection: string, error: unknown, job: { failed?(error: Error): unknown } | undefined, output: (line: string) => void): Promise<boolean> {
    await reserved.delete();

    try {
      await this.app.make(QueueManager).failed().log({ uuid: payload.uuid || randomUUID(), connection, queue: reserved.queue, payload: reserved.payload, exception: exceptionText(error), failedAt: now() });
    } catch(failure) {
      this.report(failure, "A failed job couldn't be kept with the failed ones", { job: payload.job });
    }

    this.report(error, `${payload.job} failed for good`, { job: payload.job, queue: reserved.queue, attempts: reserved.attempts });
    output(`FAILED:     ${payload.job}: ${error instanceof Error ? error.message : String(error)}`);

    try {
      await job?.failed?.(error instanceof Error ? error : new Error(String(error)));
    } catch(failure) {
      this.report(failure, `${payload.job}'s failed() threw`, { job: payload.job });
    }

    return true;
  }

  // Runs a job's work, counted a failure if it takes longer than its timeout.
  private async within(run: () => unknown, seconds: number | null, name: string): Promise<void> {
    if(!seconds) {
      await run();

      return;
    }

    let timer: NodeJS.Timeout | undefined;

    try {
      await Promise.race([
        Promise.resolve().then(run),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`${name} ran longer than its timeout, ${seconds} seconds.`)), seconds * 1000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  private sleep(seconds: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.wake = null;
        resolve();
      }, seconds * 1000);

      this.wake = () => {
        clearTimeout(timer);
        this.wake = null;
        resolve();
      };
    });
  }

  private log(level: "info" | "warning", message: string, context: Record<string, unknown>): void {
    if(this.app.has(LogManager))
      this.app.make(LogManager).channel().log(level, message, context);
  }

  private report(error: unknown, message: string, context: Record<string, unknown>): void {
    if(this.app.has(LogManager))
      this.app.make(LogManager).channel().error(message, { ...context, exception: error });
    else
      process.stderr.write(`${message}: ${error instanceof Error ? error.message : String(error)}\n`);
  }
}
