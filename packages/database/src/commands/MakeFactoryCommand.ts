import { access } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Command, CommandError } from "@coven-js/console";
import DatabaseManager from "#database/DatabaseManager";
import { factoryStub } from "#internal/generators";
import { definitionOf } from "#internal/models";
import { writeNewFile } from "#internal/migrations";
import { describeTable } from "#internal/tableColumns";

// `make:factory` (H72), as Laravel's: a new factory in `database/factories/` for a model — the one `--model` names, or the factory's own name without "Factory" (StudentFactory is for Student). Unlike a stub
// with `definition()` left empty, which wouldn't compile for a model with required columns (H68), it reads the model's table from the database, so it needs the model and its migration run.
export default class MakeFactoryCommand extends Command.signature(`make:factory
  {name : The factory's class, as StudentFactory}
  {--model= : The model it's for, as Student (the factory's name without Factory, if not said)}
  {--database= : The connection to read the table from (the model's own, or the default)}`) {
  override readonly description = "Make a new model factory";

  async handle() {
    const name = this.argument("name");

    if(!/^[A-Z][A-Za-z0-9]*$/.test(name))
      throw new CommandError(`A factory's name is a class's, as StudentFactory; "${name}" isn't.`);

    const className = name.endsWith("Factory") ? name : `${name}Factory`;
    const given = this.option("model");
    const modelName = typeof given == "string" && given ? given : className.slice(0, -"Factory".length);

    if(!modelName || !/^[A-Z][A-Za-z0-9]*$/.test(modelName))
      throw new CommandError("Say which model the factory is for: --model=Student, or name the factory for it, as StudentFactory.");

    const specifier = `#app/Models/${modelName}`;
    const file = join(this.app.basePath, "app", "Models", `${modelName}.ts`);

    if(!await access(file).then(() => true, () => false))
      throw new CommandError(`There's no app/Models/${modelName}.ts: make the model and its table first (make:model ${modelName} --migration, then migrate), as the factory is written from the table's columns.`);

    const exported: unknown = (await import(pathToFileURL(file).href) as { default?: unknown }).default;
    let definition;

    try {
      definition = definitionOf(exported);
    } catch {
      throw new CommandError(`app/Models/${modelName}.ts's default export isn't a model: extend Model.table("…").`);
    }

    const manager = this.app.make(DatabaseManager);
    const connectionName = this.option("database");
    const connection = manager.connection(typeof connectionName == "string" && connectionName ? connectionName : definition.connection ?? undefined);
    let columns;

    try {
      columns = await describeTable(connection, definition.table);
    } catch(error) {
      throw new CommandError(`Couldn't read the table ${definition.table} from the database: ${error instanceof Error ? error.message : String(error)}`);
    }

    if(!columns)
      throw new CommandError(`There's no table ${definition.table} in the database: migrate first (node coven migrate), so the factory can be written from its columns.`);

    if(definition.readOnly || columns.some((column) => column.view))
      throw new CommandError(`${modelName} is over ${definition.table}, a view, which can't be written: no factory can make its models.`);

    const made = [...Object.keys(definition.uniqueIds), ...definition.keyType == "int" ? [] : [definition.primaryKey]];
    const { source, notes } = factoryStub(className, { className: modelName, specifier, timestamps: definition.timestamps, casts: definition.casts, made }, columns);

    await writeNewFile(join(this.app.basePath, "database", "factories", `${className}.ts`), source);
    this.info(`Made database/factories/${className}.ts, for ${modelName} (${definition.table}).`);

    for(const note of notes)
      this.warn(note);

    this.comment(`Use it: await ${className}.new().create(). Look at the values it gave: they're what the columns' types allow, not what your school's data looks like.`);

    return 0;
  }
}
