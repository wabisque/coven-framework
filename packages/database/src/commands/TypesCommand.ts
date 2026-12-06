import { Command, CommandError } from "@coven-js/console";
import { commandConnection, writeTableTypes } from "#internal/migrations";

// `db:types` (H12): writes the tables' types, as migrate does after migrating.
export default class TypesCommand extends Command.signature(`db:types
  {--database= : The connection}`) {
  override readonly description = "Write the tables' types for the query builder";

  async handle() {
    const path = await writeTableTypes(this.app, commandConnection(this.app, this.option("database")));

    if(!path)
      throw new CommandError("Writing the tables' types is turned off (database.types is false).");

    this.info(`Wrote the tables' types to ${path}.`);

    return 0;
  }
}
