import { Command } from "@coven-js/console";
import { writeMigration } from "@coven-js/database/internal/migrations";
import { STUB } from "#internal/auth";

// `make:token-table` (H66): a migration making the table personal access tokens are kept in, as Sanctum's.
export default class MakeTokenTableCommand extends Command.signature("make:token-table") {
  override readonly description = "Make a migration for the personal access tokens table";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_personal_access_tokens_table", STUB)}.`);

    return 0;
  }
}
