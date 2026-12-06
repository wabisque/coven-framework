import { Command, CommandError } from "@coven-js/console";
import ScheduleRunner from "#schedule/ScheduleRunner";

// `schedule:run` (H30), as Laravel's: runs the tasks due this minute, and ends. A cron entry calls it every minute:
// `* * * * * cd /path/to/app && npm run coven schedule:run >> /dev/null 2>&1`.
export default class ScheduleRunCommand extends Command.signature(`schedule:run
  {--at= : Run what's due at this moment instead of now, as an ISO date and time (2026-11-29T08:00:00Z)}`) {
  override readonly description = "Run the scheduled tasks that are due";

  async handle() {
    const at = this.option("at");
    const date = typeof at == "string" && at ? new Date(at) : undefined;

    if(date && Number.isNaN(date.getTime()))
      throw new CommandError(`--at must be a date and time, like 2026-11-29T08:00:00Z; "${at}" isn't.`);

    const results = await new ScheduleRunner(this.app).run({
      date,
      runCommand: (name, args) => this.call(name, args),
      output: (line) => this.line(line),
    });

    if(!results.length) {
      this.info("No scheduled tasks are ready to run.");

      return 0;
    }

    return results.some((result) => result.status == "failed") ? 1 : 0;
  }
}
