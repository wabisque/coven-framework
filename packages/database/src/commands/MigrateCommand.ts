import { Command } from "@coven-js/console";
import { doneLine, guardProduction, migratorFor, writeTableTypes } from "#internal/migrations";

// `migrate` (H12): runs the migrations that haven't run, then writes the tables' types.
export default class MigrateCommand extends Command.signature(`migrate
  {--database= : The connection to migrate}
  {--step : Run each migration in a batch of its own}
  {--seed : Seed the database after}
  {--force : Run it in production}`) {
  override readonly description = "Run the migrations that haven't run";

  async handle() {
    guardProduction(this.app, this.option("force"));

    const migrator = migratorFor(this.app, this.option("database"));
    const ran = await migrator.run({ step: this.option("step"), report: (name, time) => this.line(doneLine(name, time)) });

    if(!ran.length)
      this.info("Nothing to migrate.");

    const path = ran.length ? await writeTableTypes(this.app, migrator.connection) : null;

    if(path)
      this.comment(`Wrote the tables' types to ${path}.`);

    if(this.option("seed"))
      return this.call("db:seed", ["--force"]);

    return 0;
  }
}
