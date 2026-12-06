import { Command } from "@coven-js/console";
import { doneLine, guardProduction, migratorFor, writeTableTypes } from "#internal/migrations";

// `migrate:reset` (H12): rolls back every migration.
export default class MigrateResetCommand extends Command.signature(`migrate:reset
  {--database= : The connection}
  {--force : Run it in production}`) {
  override readonly description = "Roll back every migration";

  async handle() {
    guardProduction(this.app, this.option("force"));

    const migrator = migratorFor(this.app, this.option("database"));
    const rolled = await migrator.reset({ report: (name, time) => this.line(doneLine(name, time)) });

    if(!rolled.length) {
      this.info("Nothing to roll back.");
      return 0;
    }

    const path = await writeTableTypes(this.app, migrator.connection);

    if(path)
      this.comment(`Wrote the tables' types to ${path}.`);

    return 0;
  }
}
