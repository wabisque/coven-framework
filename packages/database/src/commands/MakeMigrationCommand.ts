import { Command, CommandError } from "@coven-js/console";
import { migrationStub, writeMigration } from "#internal/migrations";

// `make:migration` (H12): a new migration in `database/migrations/`, as Laravel's — one creating a table for
// `create_invoices_table` or --create, one changing a table for `add_due_date_to_invoices_table` or --table.
export default class MakeMigrationCommand extends Command.signature(`make:migration
  {name : The migration's name, as create_invoices_table}
  {--create= : The table it creates}
  {--table= : The table it changes}`) {
  override readonly description = "Make a new migration";

  async handle() {
    const name = this.argument("name");

    if(!/^[a-z][a-z0-9_]*$/.test(name))
      throw new CommandError(`A migration's name is in snake case, as create_invoices_table; "${name}" isn't.`);

    const stub = migrationStub(name, this.option("create"), this.option("table"));
    const file = await writeMigration(this.app.basePath, name, stub);

    this.info(`Made ${file}.`);

    return 0;
  }
}
