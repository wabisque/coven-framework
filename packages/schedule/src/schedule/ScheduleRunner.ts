import { createHash } from "node:crypto";
import type { Application } from "@coven-js/foundation";
import { CacheManager } from "@coven-js/cache";
import { Config } from "@coven-js/config";
import { LogManager } from "@coven-js/log";
import { Queue } from "@coven-js/queue";
import type { ScheduleRunOptions, TaskResult } from "#schedule";
import Schedule from "#schedule/Schedule";
import type ScheduledTask from "#schedule/ScheduledTask";
import { minuteOf } from "#internal/schedule";
import { loadSchedule } from "#utilities/schedule";

// Runs what's due (H30), as Laravel's `schedule:run`: the tasks due at a minute, all at once, each on its own — one that fails
// is reported and the others go on — and what became of each.
//
// A task with `onOneServer()` takes a lock for the minute first (`coven-schedule-server-…-202611290800`, an hour in the cache): of the servers that
// run the schedule, the one that takes it runs the task, and the rest skip it. Then a task with `withoutOverlapping()` takes a lock in the cache first, and is skipped if one's held (a run from before, or from
// another process); the lock is freed when the task ends, however it ends.
export default class ScheduleRunner {
  private readonly app: Application;

  constructor(app: Application) {
    this.app = app;
  }

  // The schedule's time zone: `schedule.timezone`, else `app.timezone`, else UTC.
  get timeZone(): string {
    const config = this.app.make(Config);
    const given = config.get("schedule.timezone") ?? config.get("app.timezone");

    return typeof given == "string" && given ? given : "UTC";
  }

  get environment(): string {
    const given = this.app.make(Config).get("app.env");

    return typeof given == "string" ? given : "production";
  }

  async run(options: ScheduleRunOptions = {}): Promise<TaskResult[]> {
    const schedule = this.app.make(Schedule);

    await loadSchedule(this.app);

    const date = minuteOf(options.date ?? new Date());
    const due = await schedule.due({ date, environment: this.environment, timeZone: this.timeZone });

    return Promise.all(due.map((task) => this.runTask(task, options, date)));
  }

  private async runTask(task: ScheduledTask, options: ScheduleRunOptions, date: Date): Promise<TaskResult> {
    const output = options.output ?? (() => {});
    const started = Date.now();
    const name = task.displayName;
    const lock = task.overlapMinutes === null ? null : this.lockKey(task);

    if(task.runsOnOneServer && !await this.cache().add(this.serverKey(task, date), "1", 3600)) {
      output(`Skipping:   ${name} (another server has it)`);
      this.log("info", `Scheduled task skipped, another server has it: ${name}`, { task: name });

      return { task, status: "skipped", milliseconds: 0, reason: "another-server" };
    }

    if(lock !== null && !await this.cache().add(lock, "1", (task.overlapMinutes ?? 1) * 60)) {
      output(`Skipping:   ${name} (still running)`);
      this.log("info", `Scheduled task skipped, still running: ${name}`, { task: name });

      return { task, status: "skipped", milliseconds: 0, reason: "still-running" };
    }

    output(`Running:    ${name}`);

    try {
      for(const hook of task.hooks.before)
        await hook();

      await this.perform(task, options);

      for(const hook of task.hooks.after)
        await hook();

      for(const hook of task.hooks.success)
        await hook();

      const milliseconds = Date.now() - started;

      output(`Done:       ${name} (${milliseconds} ms)`);
      this.log("info", `Scheduled task ran: ${name}`, { task: name, milliseconds });

      return { task, status: "done", milliseconds };
    } catch(error) {
      const milliseconds = Date.now() - started;

      output(`FAILED:     ${name}: ${error instanceof Error ? error.message : String(error)}`);
      this.log("error", `Scheduled task failed: ${name}`, { task: name, milliseconds, exception: error });

      try {
        for(const hook of task.hooks.after)
          await hook();

        for(const hook of task.hooks.failure)
          await hook(error);
      } catch(failure) {
        this.log("error", `A hook of the scheduled task ${name} failed`, { task: name, exception: failure });
      }

      return { task, status: "failed", milliseconds, error };
    } finally {
      if(lock !== null)
        await this.cache().forget(lock).catch(() => false);
    }
  }

  private async perform(task: ScheduledTask, options: ScheduleRunOptions): Promise<void> {
    const { action } = task;

    switch(action.kind) {
      case "command": {
        if(!options.runCommand)
          throw new Error(`${task.displayName} is a console command, and the schedule was run with no way to run one.`);

        const code = await options.runCommand(action.name, action.args);

        if(code !== 0)
          throw new Error(`The command ${action.name} ended with code ${code}.`);

        return;
      }
      case "job":
        await Queue.push(action.job);

        return;
      case "call":
        await action.callback();
    }
  }

  private cache() {
    return this.app.make(CacheManager).store();
  }

  // What the minute's lock for a task is kept under: its name and expression, and the minute (UTC).
  private serverKey(task: ScheduledTask, date: Date): string {
    return `coven-schedule-server-${createHash("sha1").update(`${task.displayName}|${task.expression}`).digest("hex")}-${date.toISOString().slice(0, 16).replace(/[-:T]/g, "")}`;
  }

  // What a task's lock is kept under: its name and when it's due, so two tasks of one name at other times don't hold each other.
  private lockKey(task: ScheduledTask): string {
    return `coven-schedule-${createHash("sha1").update(`${task.displayName}|${task.expression}`).digest("hex")}`;
  }

  private log(level: "info" | "error", message: string, context: Record<string, unknown>): void {
    if(this.app.has(LogManager))
      this.app.make(LogManager).channel().log(level, message, context);
  }
}
