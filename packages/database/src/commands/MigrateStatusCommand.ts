import { Command } from "@coven-js/console";
import { migratorFor } from "#internal/migrations";

// `migrate:status` (H12): each migration, and the batch it ran in or that it's pending.
export default class MigrateStatusCommand extends Command.signature(`migrate:status
  {--database= : The connection}`) {
  override readonly description = "Show which migrations have run";

  async handle() {
    const statuses = await migratorFor(this.app, this.option("database")).status();

    if(!statuses.length) {
      this.info("There are no migrations.");
      return 0;
    }

    this.table(["Migration", "Batch"], statuses.map((status) => [
      `${status.name}${status.missing ? " (its file is missing)" : ""}`,
      status.batch === null ? "Pending" : String(status.batch),
    ]));

    return 0;
  }
}
