import { Command } from "@hex-js/console";
import { writeMigration } from "@hex-js/database/internal/migrations";

// What the migration makes: Laravel's notifications table, its id a UUID, its data JSON text, its times to the millisecond.
const STUB = `import { Migration, Schema } from "@hex-js/hex";

export default class extends Migration {
  async up() {
    await Schema.create("notifications", (table) => {
      table.uuid("id").primary();
      table.string("type");
      table.string("notifiable_type");
      table.unsignedBigInteger("notifiable_id");
      table.text("data");
      table.timestamp("read_at", 3).nullable();
      table.timestamp("created_at", 3);
      table.timestamp("updated_at", 3);
      table.index(["notifiable_type", "notifiable_id"]);
    });
  }

  async down() {
    await Schema.dropIfExists("notifications");
  }
}
`;

// `make:notifications-table` (H32): a migration making the table the "database" channel keeps notifications in.
export default class MakeNotificationsTableCommand extends Command.signature("make:notifications-table") {
  override readonly description = "Make a migration for the notifications table";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_notifications_table", STUB)}.`);

    return 0;
  }
}
