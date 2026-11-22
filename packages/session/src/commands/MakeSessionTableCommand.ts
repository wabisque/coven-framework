import { Command } from "@hex-js/console";
import { writeMigration } from "@hex-js/database/internal/migrations";

// What the migration makes: Laravel's sessions table.
const STUB = `import { Migration, Schema } from "@hex-js/hex";

export default class extends Migration {
  async up() {
    await Schema.create("sessions", (table) => {
      table.string("id").primary();
      table.foreignId("user_id").nullable().index();
      table.string("ip_address", 45).nullable();
      table.text("user_agent").nullable();
      table.longText("payload");
      table.integer("last_activity").index();
    });
  }

  async down() {
    await Schema.dropIfExists("sessions");
  }
}
`;

// `make:session-table` (H16): a migration making the table database sessions are kept in, as Laravel's.
export default class MakeSessionTableCommand extends Command.signature("make:session-table") {
  override readonly description = "Make a migration for the sessions table";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_sessions_table", STUB)}.`);

    return 0;
  }
}
