import { Heartbeat } from "@coven-js/cache";
import { Command } from "@coven-js/console";
import ScheduleRunner from "#schedule/ScheduleRunner";

// `schedule:work` (H30), as Laravel's: runs the schedule at the start of each minute until it's stopped, for development, or for a server
// with no cron — a process of its own, like `queue:work`, under a supervisor. A minute's tasks don't hold up the next minute's:
// a task that's still running is kept from starting twice by `withoutOverlapping()`. SIGINT and SIGTERM end it once the tasks
// running have.
export default class ScheduleWorkCommand extends Command.signature("schedule:work") {
  override readonly description = "Run the scheduled tasks every minute, until stopped";

  async handle() {
    const runner = new ScheduleRunner(this.app);
    const running = new Set<Promise<unknown>>();
    let stopping = false;
    let wake: (() => void) | null = null;
    const stop = () => {
      stopping = true;
      wake?.();
    };

    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);

    this.info("The schedule is running, each minute. Press Ctrl+C to stop.");
    await Heartbeat.beat(this.app, "schedule");

    try {
      while(!stopping) {
        const now = Date.now();
        const minute = (Math.floor(now / 60_000) + 1) * 60_000;

        await new Promise<void>((resolve) => {
          const timer = setTimeout(() => {
            wake = null;
            resolve();
          }, minute - now + 20);

          wake = () => {
            clearTimeout(timer);
            wake = null;
            resolve();
          };
        });

        if(stopping)
          break;

        await Heartbeat.beat(this.app, "schedule");

        const tick = runner
          .run({ date: new Date(minute), runCommand: (name, args) => this.call(name, args), output: (line) => this.line(line) })
          .catch((error: unknown) => this.error(`The schedule couldn't be run: ${error instanceof Error ? error.message : String(error)}`));

        running.add(tick);
        void tick.finally(() => running.delete(tick));
      }

      await Promise.allSettled(running);
    } finally {
      process.off("SIGINT", stop);
      process.off("SIGTERM", stop);
    }

    this.info("The schedule has stopped.");

    return 0;
  }
}
