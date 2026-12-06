import { Command, CommandError } from "@coven-js/console";
import Backups from "#backup/Backups";

// `backup:restore` (H42): loads a dump into the database, over what's there — the database becomes what the dump was. It names the dump (`ledger-20261129-020000.sql.gz`) or takes the newest,
// checks it reads back whole first, and does nothing without `--force`: it's the one command that can lose a day's books. Take a `backup:run` first if what's there is worth keeping.
export default class BackupRestoreCommand extends Command.signature(`backup:restore
  {backup? : The dump's name; the newest if left out}
  {--force : Do it}`) {
  override readonly description = "Restore the database from a backup";

  async handle() {
    const backups = this.app.make(Backups);
    let file;

    try {
      const name = this.argument("backup");

      file = await backups.find(typeof name == "string" && name ? name : undefined);
    } catch(error) {
      throw new CommandError(error instanceof Error ? error.message : String(error));
    }

    if(this.option("force") !== true) {
      this.warn(`This replaces the database with ${file.name} (${file.modified.toISOString()}). Anything made since is lost. Run it again with --force to do it.`);

      return 1;
    }

    try {
      await backups.restore(file);
    } catch(error) {
      throw new CommandError(`The restore failed: ${error instanceof Error ? error.message : String(error)}`);
    }

    this.info(`Restored from ${file.name}. Run \`migrate\` if the app is newer than the dump.`);

    return 0;
  }
}
