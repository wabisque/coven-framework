import { Command, CommandError } from "@coven-js/console";
import { doneLine, guardProduction, migratorFor, writeTableTypes } from "#internal/migrations";

// `migrate:rollback` (H12): rolls back the last batch, or the last `--step` migrations.
export default class MigrateRollbackCommand extends Command.signature(`migrate:rollback
  {--database= : The connection}
  {--step= : How many migrations to roll back}
  {--force : Run it in production}`) {
  override readonly description = "Roll back the last batch of migrations";

  async handle() {
    guardProduction(this.app, this.option("force"));

    const step = this.option("step");
    const steps = step === null ? undefined : Number(step);

    if(steps !== undefined && (!Number.isInteger(steps) || steps < 1))
      throw new CommandError(`--step is how many migrations to roll back, a whole number from 1; it was "${step}".`);

    const migrator = migratorFor(this.app, this.option("database"));
    const rolled = await migrator.rollback({ ...steps === undefined ? {} : { steps }, report: (name, time) => this.line(doneLine(name, time)) });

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
