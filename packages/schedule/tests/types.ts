// What TypeScript makes of the schedule (H30): a day is a number from 0 to 6 or its name, a task's builders chain, a closure's
// failure hook is given the error. Checked by `tsc -p packages/schedule/tests`, never run.
import type { Schedule } from "@coven-js/schedule";

export function definitions(schedule: Schedule) {
  schedule.command("invoices:remind --dry-run").dailyAt("08:00").weekdays().withoutOverlapping();
  schedule.call(() => {}).name("tidy").hourly().between("6:00", "22:00").onFailure((error) => String(error));
  schedule.command("backup", ["--quiet"]).weeklyOn("sunday", "3:00").environments("production").timezone("Africa/Accra");
  // @ts-expect-error: a day is 0 to 6, or its name.
  schedule.command("x").days(7);
  // @ts-expect-error: a day by name is spelt out.
  schedule.command("x").days("mon");
  // @ts-expect-error: a command is given as text.
  schedule.command(42);
  // @ts-expect-error: a job is a Job, not a class.
  schedule.job(class {});
}
