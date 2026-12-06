import { Command } from "@coven-js/console";
import { writeMigration } from "@coven-js/database/internal/migrations";
import { FAILED, JOBS } from "#internal/queue";

// `make:queue-table` (H28): migrations making the tables the "database" connection keeps jobs in, and the failed ones.
export default class MakeQueueTableCommand extends Command.signature("make:queue-table") {
  override readonly description = "Make migrations for the jobs and failed jobs tables";

  async handle() {
    this.info(`Made ${await writeMigration(this.app.basePath, "create_jobs_table", JOBS)}.`);
    this.info(`Made ${await writeMigration(this.app.basePath, "create_failed_jobs_table", FAILED)}.`);

    return 0;
  }
}
