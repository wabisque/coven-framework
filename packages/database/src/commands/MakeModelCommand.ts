import { join } from "node:path";
import { Command, CommandError } from "@coven-js/console";
import { migrationStub, modelStub, pivotKeysOf, pivotMigrationStub, pivotModelStub, pivotTableOf, tableOf, writeMigration, writeNewFile } from "#internal/migrations";

// `make:model` (H50), as Laravel's: a new model in `app/Models/` for the table its name says (`Student` is `students`, `--table=` says another); `--migration` makes the migration creating it,
// and `--ulid` or `--uuid` a model whose key is one (`keyType`), and a migration whose key is. `--pivot` (H76) makes a pivot model, `Model.pivot()`, for the table its name says
// without a plural (`StudentSubject` is `student_subject`), and a migration with the two keys; `--controller` makes `StudentController` too, `--resource` a resource one (and
// implies it): short options run together (H75), so `-mcr` is all three.
export default class MakeModelCommand extends Command.signature(`make:model
  {name : The model's class, as Student}
  {--m|migration : Make the migration that creates its table}
  {--p|pivot : Make a pivot model, for a table named for its two models, as student_subject}
  {--c|controller : Make a controller for it}
  {--r|resource : Make that controller a resource controller (and make it)}
  {--table= : Its table, if not the plural of its name in snake case}
  {--ulid : Its key is a ULID}
  {--uuid : Its key is a UUID}`) {
  override readonly description = "Make a new model";

  async handle() {
    const name = this.argument("name");

    if(!/^[A-Z][A-Za-z0-9]*$/.test(name))
      throw new CommandError(`A model's name is a class's, as Student; "${name}" isn't.`);

    if(this.option("ulid") && this.option("uuid"))
      throw new CommandError("A model's key is a ULID or a UUID, not both.");

    const given = this.option("table");
    const pivot = Boolean(this.option("pivot"));
    const table = typeof given == "string" && given ? given : pivot ? pivotTableOf(name) : tableOf(name);
    const key = this.option("ulid") ? "ulid" : this.option("uuid") ? "uuid" : "int";

    await writeNewFile(join(this.app.basePath, "app", "Models", `${name}.ts`), pivot ? pivotModelStub(name, table, key) : modelStub(name, table, key));
    this.info(`Made app/Models/${name}.ts, for the table ${table}.`);

    if(this.option("migration")) {
      const file = await writeMigration(this.app.basePath, `create_${table}_table`, pivot ? pivotMigrationStub(table, key, pivotKeysOf(name)) : migrationStub(`create_${table}_table`, null, null, key));

      this.info(`Made ${file}.`);
    }

    if(this.option("controller") || this.option("resource"))
      return this.call("make:controller", [`${name}Controller`, ...this.option("resource") ? ["--resource"] : []]);

    return 0;
  }
}
