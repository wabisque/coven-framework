import { Command } from "@coven-js/console";
import { writeMigration } from "@coven-js/database/internal/migrations";
import { STUB } from "#internal/session";

// `make:session-table` (H16): a migration making the table database sessions are kept in, as Laravel's.
export default class MakeSessionTableCommand extends Command.signature("make:session-table") {
  override readonly description = "Make a migration for the sessions table";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_sessions_table", STUB)}.`);

    return 0;
  }
}
