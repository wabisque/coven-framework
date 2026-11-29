import { Command } from "@hex-js/console";
import { writeMigration } from "@hex-js/database/internal/migrations";

// What the migrations make: Laravel's jobs and failed jobs tables, its times seconds since 1970 in BIGINTs so they last past 2038.
const JOBS = `import { Migration, Schema } from "@hex-js/hex";

export default class extends Migration {
  async up() {
    await Schema.create("jobs", (table) => {
      table.id();
      table.string("queue").index();
      table.longText("payload");
      table.unsignedTinyInteger("attempts");
      table.unsignedBigInteger("reserved_at").nullable();
      table.unsignedBigInteger("available_at");
      table.unsignedBigInteger("created_at");
    });
  }

  async down() {
    await Schema.dropIfExists("jobs");
  }
}
`;

const FAILED = `import { Migration, Schema } from "@hex-js/hex";

export default class extends Migration {
  async up() {
    await Schema.create("failed_jobs", (table) => {
      table.id();
      table.string("uuid").unique();
      table.text("connection");
      table.text("queue");
      table.longText("payload");
      table.longText("exception");
      table.unsignedBigInteger("failed_at");
    });
  }

  async down() {
    await Schema.dropIfExists("failed_jobs");
  }
}
`;

// `make:queue-table` (H28): migrations making the tables the "database" connection keeps jobs in, and the failed ones.
export default class MakeQueueTableCommand extends Command.signature("make:queue-table") {
  override readonly description = "Make migrations for the jobs and failed jobs tables";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_jobs_table", JOBS)}.`);
    this.info(`Made ${await writeMigration(this.app.basePath, "create_failed_jobs_table", FAILED)}.`);

    return 0;
  }
}
