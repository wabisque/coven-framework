import { join } from "node:path";
import { Command, CommandError } from "@coven-js/console";
import Seeder from "#migrations/Seeder";
import { doneLine, guardProduction, loadDefault, migrationFiles, setSeedingReporter } from "#internal/migrations";

// `db:seed` (H12): runs a seeder from `database/seeders/` — DatabaseSeeder, unless --class names another.
export default class SeedCommand extends Command.signature(`db:seed
  {--class=DatabaseSeeder : The seeder to run}
  {--force : Run it in production}`) {
  override readonly description = "Seed the database";

  async handle() {
    guardProduction(this.app, this.option("force"));

    const name = this.option("class");
    const folder = join(this.app.basePath, "database", "seeders");
    const path = (await migrationFiles([folder])).get(name);

    if(!path)
      throw new CommandError(`There's no seeder ${name} in database/seeders.`);

    const seeder = await loadDefault(path, Seeder, "seeder");
    const started = performance.now();
    const report = (called: string, time: number) => this.line(doneLine(called, time));

    setSeedingReporter(seeder, report);
    await seeder.run();
    report(name, performance.now() - started);

    return 0;
  }
}
