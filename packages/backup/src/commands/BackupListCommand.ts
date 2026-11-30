import { Command, CommandError } from "@coven-js/console";
import Backups from "#backup/Backups";

// `backup:list` (H42): the dumps there are, newest first, and how the last run went.
export default class BackupListCommand extends Command.signature("backup:list") {
  override readonly description = "List the database backups";

  async handle() {
    const backups = this.app.make(Backups);
    let files;

    try {
      files = await backups.list();
    } catch(error) {
      throw new CommandError(error instanceof Error ? error.message : String(error));
    }

    if(!files.length)
      this.line(`There are no backups in ${backups.folder}.`);
    else
      this.table(["Backup", "Size", "Made"], files.map(file => [file.name, `${(file.bytes / 1024).toFixed(1)} KB`, file.modified.toISOString().replace("T", " ").slice(0, 19)]));

    const latest = await backups.latest();

    if(latest)
      this.line(`\nThe last run, ${latest.finishedAt}: ${latest.ok ? `fine (${latest.file}).` : `FAILED: ${latest.error}`}`);

    return 0;
  }
}
