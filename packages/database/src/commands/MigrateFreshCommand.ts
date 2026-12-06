import { Command } from "@coven-js/console";
import { guardProduction, migratorFor } from "#internal/migrations";

// `migrate:fresh` (H12): drops every table, then runs every migration.
export default class MigrateFreshCommand extends Command.signature(`migrate:fresh
  {--database= : The connection}
  {--seed : Seed the database after}
  {--force : Run it in production}`) {
  override readonly description = "Drop every table and run every migration";

  async handle() {
    guardProduction(this.app, this.option("force"));

    const database = this.option("database");

    await migratorFor(this.app, database).connection.schema().dropAllTables();
    this.info("Dropped every table.");

    return this.call("migrate", ["--force", ...database === null ? [] : [`--database=${database}`], ...this.option("seed") ? ["--seed"] : []]);
  }
}
