import { Command } from "@coven-js/console";
import Schedule from "#schedule/Schedule";
import ScheduleRunner from "#schedule/ScheduleRunner";
import { formatIn, nextMatch, parseCron } from "#internal/schedule";
import { loadSchedule } from "#utilities/schedule";

// `schedule:list` (H30): the tasks, their cron expressions, when each is next due by its expression, and what's said of it (done on one
// server, kept from overlapping); a condition it has, or the times of day it's confined to, may keep it from running then.
export default class ScheduleListCommand extends Command.signature("schedule:list") {
  override readonly description = "List the scheduled tasks";

  async handle() {
    await loadSchedule(this.app);

    const tasks = this.app.make(Schedule).events();

    if(!tasks.length) {
      this.info("No scheduled tasks have been defined.");

      return 0;
    }

    const runner = new ScheduleRunner(this.app);
    const now = new Date();

    this.table(["Expression", "Task", "Next due", "Notes"], tasks.map((task) => {
      const zone = task.timeZone ?? runner.timeZone;
      const next = nextMatch(parseCron(task.expression), now, zone);

      const notes = [...task.runsOnOneServer ? ["one server"] : [], ...task.overlapMinutes === null ? [] : ["no overlap"]].join(", ");

      return [task.expression, task.displayName, next ? `${formatIn(next, zone)} ${zone}` : "never", notes];
    }));

    return 0;
  }
}
