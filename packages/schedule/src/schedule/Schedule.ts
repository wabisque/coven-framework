import type { Job } from "@coven-js/queue";
import ScheduledTask from "#schedule/ScheduledTask";
import type { DueContext } from "#schedule";
import { commandAction } from "#internal/schedule";

// An app's schedule (H30), as Laravel's: the tasks that are to be done and when, written in `routes/console.ts`,
//
//   export default function(schedule: Schedule) {
//     schedule.command("invoices:remind").dailyAt("08:00").weekdays();
//     schedule.job(new PruneInvitations()).hourly();
//     schedule.call(() => tidy()).name("tidy").everyFiveMinutes().withoutOverlapping();
//   }
//
// and run by `coven schedule:run`, which a cron entry calls every minute — `* * * * * cd /app && npm run coven schedule:run` — or by
// `coven schedule:work`, a process of its own that does the same each minute.
export default class Schedule {
  private readonly tasks: ScheduledTask[] = [];

  // A console command, by name and arguments as typed (`"invoices:remind --dry-run"`), more arguments after.
  command(command: string, args: readonly string[] = []): ScheduledTask {
    return this.add(new ScheduledTask(commandAction(command, args)));
  }

  // A job, pushed to the queue (to the connection and queue it names, else the default ones) when it's due, for a worker to run.
  job(job: Job): ScheduledTask {
    return this.add(new ScheduledTask({ kind: "job", job }));
  }

  // A function, run by the process that runs the schedule.
  call(callback: () => unknown): ScheduledTask {
    return this.add(new ScheduledTask({ kind: "call", callback }));
  }

  // Every task, in the order they were scheduled.
  events(): readonly ScheduledTask[] {
    return this.tasks;
  }

  // The tasks due at a moment.
  async due(context: DueContext): Promise<ScheduledTask[]> {
    const due: ScheduledTask[] = [];

    for(const task of this.tasks)
      if(await task.isDue(context))
        due.push(task);

    return due;
  }

  private add(task: ScheduledTask): ScheduledTask {
    this.tasks.push(task);

    return task;
  }
}
