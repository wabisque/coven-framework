import { Command } from "@coven-js/console";
import { writeMigration } from "@coven-js/database/internal/migrations";
import { STUB } from "#internal/cache";

// `make:cache-table` (H18): a migration making the table the "database" cache store keeps values in.
export default class MakeCacheTableCommand extends Command.signature("make:cache-table") {
  override readonly description = "Make a migration for the cache table";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_cache_table", STUB)}.`);

    return 0;
  }
}
