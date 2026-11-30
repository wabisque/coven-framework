import { Command } from "@coven-js/console";
import { doneLine, guardProduction, migratorFor } from "#internal/migrations";

// `migrate:refresh` (H12): rolls back every migration, then runs them all again.
export default class MigrateRefreshCommand extends Command.signature(`migrate:refresh
  {--database= : The connection}
  {--seed : Seed the database after}
  {--force : Run it in production}`) {
  override readonly description = "Roll back every migration and run them again";

  async handle() {
    guardProduction(this.app, this.option("force"));

    const database = this.option("database");

    await migratorFor(this.app, database).reset({ report: (name, time) => this.line(doneLine(name, time)) });

    return this.call("migrate", ["--force", ...database === null ? [] : [`--database=${database}`], ...this.option("seed") ? ["--seed"] : []]);
  }
}
