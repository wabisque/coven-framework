import { Command } from "@hex-js/console";
import { writeMigration } from "@hex-js/database/internal/migrations";
import { STUB } from "#internal/notifications";

// `make:notifications-table` (H32): a migration making the table the "database" channel keeps notifications in.
export default class MakeNotificationsTableCommand extends Command.signature("make:notifications-table") {
  override readonly description = "Make a migration for the notifications table";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_notifications_table", STUB)}.`);

    return 0;
  }
}
