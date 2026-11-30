import { registerCommands } from "@coven-js/console";
import { ServiceProvider } from "@coven-js/foundation";
import ScheduleListCommand from "#commands/ScheduleListCommand";
import ScheduleRunCommand from "#commands/ScheduleRunCommand";
import ScheduleWorkCommand from "#commands/ScheduleWorkCommand";
import Schedule from "#schedule/Schedule";

// An app's schedule (H30): the Schedule, one for the app, filled from `routes/console.ts` (`schedule.path` in the configuration
// says another) when it's asked for by a command; and `schedule:run`, `schedule:work` and `schedule:list`.
export default class ScheduleServiceProvider extends ServiceProvider {
  override register() {
    this.app.singleton(Schedule, () => new Schedule());
    registerCommands(this.app, [ScheduleRunCommand, ScheduleWorkCommand, ScheduleListCommand]);
  }
}
