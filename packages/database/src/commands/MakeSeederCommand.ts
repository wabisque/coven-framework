import { join } from "node:path";
import { Command, CommandError } from "@coven-js/console";
import { seederStub, writeNewFile } from "#internal/migrations";

// `make:seeder` (H12): a new seeder in `database/seeders/`.
export default class MakeSeederCommand extends Command.signature(`make:seeder
  {name : The seeder's class, as InvoiceSeeder}`) {
  override readonly description = "Make a new seeder";

  async handle() {
    const name = this.argument("name");

    if(!/^[A-Z][A-Za-z0-9]*$/.test(name))
      throw new CommandError(`A seeder's name is a class's, as InvoiceSeeder; "${name}" isn't.`);

    await writeNewFile(join(this.app.basePath, "database", "seeders", `${name}.ts`), seederStub(name));
    this.info(`Made database/seeders/${name}.ts.`);

    return 0;
  }
}
