import { Command, CommandError } from "@coven-js/console";
import Backups from "#backup/Backups";

// `backup:run` (H42): dumps the database, checks it and keeps the newest few (`config/backup.ts`); ends 1 if it failed, so a scheduler or a script knows. `backup:run` is what goes in
// `routes/console.ts`: `schedule.command("backup:run").dailyAt("02:00").onOneServer()`.
export default class BackupRunCommand extends Command.signature("backup:run") {
  override readonly description = "Back up the database";

  async handle() {
    const backups = this.app.make(Backups);
    let result;

    try {
      result = await backups.run();
    } catch(error) {
      throw new CommandError(error instanceof Error ? error.message : String(error));
    }

    if(!result.ok) {
      this.error(`The backup failed: ${result.error}`);

      return 1;
    }

    this.info(`Backed up to ${backups.folder}/${result.file} (${(result.bytes! / 1024).toFixed(1)} KB, ${result.seconds} s).`);

    return 0;
  }
}
