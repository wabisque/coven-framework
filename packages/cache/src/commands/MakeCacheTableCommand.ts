import { Command } from "@hex-js/console";
import { writeMigration } from "@hex-js/database/internal/migrations";

// What the migration makes: Laravel's cache table, its expiration a BIGINT so it lasts past 2038.
const STUB = `import { Migration, Schema } from "@hex-js/hex";

export default class extends Migration {
  async up() {
    await Schema.create("cache", (table) => {
      table.string("key").primary();
      table.mediumText("value");
      table.bigInteger("expiration").index();
    });
  }

  async down() {
    await Schema.dropIfExists("cache");
  }
}
`;

// `make:cache-table` (H18): a migration making the table the "database" cache store keeps values in.
export default class MakeCacheTableCommand extends Command.signature("make:cache-table") {
  override readonly description = "Make a migration for the cache table";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_cache_table", STUB)}.`);

    return 0;
  }
}
