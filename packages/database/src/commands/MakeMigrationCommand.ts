import { join } from "node:path";
import { Command, CommandError } from "@hex-js/console";
import { migrationFiles, migrationStamp, migrationStub, writeNewFile } from "#internal/migrations";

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

    const folder = join(this.app.basePath, "database", "migrations");

    const existing = [...(await migrationFiles([folder])).keys()];

    if(existing.some((other) => other.endsWith(`_${name}`)))
      throw new CommandError(`There's a migration named ${name} already.`);

    const file = `${migrationStamp(new Date(), existing.at(-1))}_${name}.ts`;

    await writeNewFile(join(folder, file), migrationStub(name, this.option("create"), this.option("table")));
    this.info(`Made database/migrations/${file}.`);

    return 0;
  }
}
