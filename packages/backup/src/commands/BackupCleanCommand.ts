import { Command } from "@coven-js/console";
import Backups from "#backup/Backups";

// `backup:clean` (H42): removes the dumps beyond the newest `keep` (the configuration's, or `--keep`); never the newest. `backup:run` does this itself.
export default class BackupCleanCommand extends Command.signature(`backup:clean
  {--keep= : How many of the newest to keep}`) {
  override readonly description = "Remove old database backups";

  async handle() {
    const kept = this.option("keep");
    const removed = await this.app.make(Backups).clean(typeof kept == "string" && kept ? Number(kept) : undefined);

    this.info(removed.length ? `Removed ${removed.length}: ${removed.join(", ")}.` : "Nothing to remove.");

    return 0;
  }
}
