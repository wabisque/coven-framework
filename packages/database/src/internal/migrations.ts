import { mkdir, readdir, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { Config } from "@coven-js/config";
import { CommandError } from "@coven-js/console";
import type { Application } from "@coven-js/foundation";
import type Connection from "#database/Connection";
import DatabaseManager from "#database/DatabaseManager";
import type { MigrationReporter } from "#migrations";
import Migration from "#migrations/Migration";
import Migrator from "#migrations/Migrator";
import type Seeder from "#migrations/Seeder";
import { tableTypes } from "#utilities/tables";

export type SeederClass = new () => Seeder;
export type MigrationClass = new () => Migration;

// What a seeder says as each seeder it calls is done (db:seed's lines), passed on to those it calls.
const reporters = new WeakMap<Seeder, MigrationReporter>();

export function setSeedingReporter(seeder: Seeder, report: MigrationReporter) {
  reporters.set(seeder, report);
}

export function seedingReporter(seeder: Seeder) {
  return reporters.get(seeder) ?? null;
}

// The migration files in the folders, by name (the file's name without its extension), in the order they're
// run: by name, which starts with when each was made.
export async function migrationFiles(paths: readonly string[]) {
  const files = new Map<string, string>();

  for(const path of paths) {
    const names = await readdir(path).catch(() => []);

    for(const name of names.filter(isScriptFile))
      files.set(basename(name, extname(name)), join(path, name));
  }

  return new Map([...files].sort(([a], [b]) => a.localeCompare(b)));
}

function isScriptFile(name: string) {
  return /\.(ts|mts|js|mjs)$/.test(name) && !/\.d\.m?ts$/.test(name);
}

// A file's default export, made, when it's a class extending the one given.
export async function loadDefault<TInstance extends object>(path: string, base: abstract new () => TInstance, kind: string): Promise<TInstance> {
  const module: unknown = await import(pathToFileURL(path).href);
  const exported = typeof module == "object" && module !== null && "default" in module ? module.default : undefined;

  if(!isClassOf(exported, base))
    throw new Error(`${path}'s default export isn't a ${kind}: export a class extending ${base.name}.`);

  return new exported();
}

function isClassOf<TInstance extends object>(value: unknown, base: abstract new () => TInstance): value is new () => TInstance {
  return typeof value == "function" && value.prototype instanceof base;
}

export function loadMigration(path: string) {
  return loadDefault(path, Migration, "migration");
}

// The app's migrations table, `migrations` unless `database.migrations` says.
export function migrationsTable(app: Application) {
  const table = app.make(Config).get("database.migrations");

  return typeof table == "string" && table ? table : "migrations";
}

// The connection a database command works on: the one `--database` names, made the default for the
// migrations' and seeders' Schema and DB, or the default.
export function commandConnection(app: Application, name: string | null): Connection {
  const manager = app.make(DatabaseManager);

  if(name !== null)
    manager.setDefaultConnection(name);

  return manager.connection();
}

export function migratorFor(app: Application, name: string | null) {
  return new Migrator(commandConnection(app, name), { paths: [join(app.basePath, "database", "migrations")], table: migrationsTable(app) });
}

// A command that changes the database refuses to in production, unless it's given --force.
export function guardProduction(app: Application, force: boolean) {
  if(app.environment("production") && !force)
    throw new CommandError("The app is running in production; run the command again with --force to go ahead.");
}

// A line saying a migration or seeder is done: its name, dots, the time.
export function doneLine(name: string, time: number) {
  const timing = `${time.toFixed(2)}ms DONE`;

  return `  ${name} ${".".repeat(Math.max(3, 76 - name.length - timing.length))} ${timing}`;
}

// Writes the tables' types where `database.types` says (`database/tables.d.ts` unless it says otherwise, and
// not at all when it's false), giving back where, from the app's base path; null when it's off.
export async function writeTableTypes(app: Application, connection: Connection): Promise<string | null> {
  const setting = app.make(Config).get("database.types");

  if(setting === false)
    return null;

  const path = join(app.basePath, typeof setting == "string" && setting ? setting : join("database", "tables.d.ts"));

  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, await tableTypes(connection, { exclude: [migrationsTable(app)] }));

  return relative(app.basePath, path);
}

// What `make:migration` writes: a table created when the name or --create says so, changed when the name or
// --table does, else up() and down() to fill in.
export function migrationStub(name: string, create: string | null, table: string | null, key: "int" | "uuid" | "ulid" = "int") {
  const creating = create ?? /^create_(\w+?)_table$/.exec(name)?.[1] ?? null;
  const changing = creating ? null : table ?? /_(?:to|from|in)_(\w+?)_table$/.exec(name)?.[1] ?? null;
  const head = 'import { Migration, Schema } from "@coven-js/coven";\n\nexport default class extends Migration {\n';

  if(creating)
    return `${head}  async up() {\n    await Schema.create(${JSON.stringify(creating)}, (table) => {\n      ${key == "int" ? "table.id()" : `table.${key}("id").primary()`};\n      table.timestamps();\n    });\n  }\n\n  async down() {\n    await Schema.dropIfExists(${JSON.stringify(creating)});\n  }\n}\n`;

  if(changing)
    return `${head}  async up() {\n    await Schema.table(${JSON.stringify(changing)}, (table) => {\n      //\n    });\n  }\n\n  async down() {\n    await Schema.table(${JSON.stringify(changing)}, (table) => {\n      //\n    });\n  }\n}\n`;

  return `${head}  async up() {\n    //\n  }\n\n  async down() {\n    //\n  }\n}\n`;
}

// A model's class (H50): the table it's for, and a key of its own kind (`--ulid`, `--uuid`) when it has one.
export function modelStub(name: string, table: string, key: "int" | "uuid" | "ulid") {
  const options = key == "int" ? "" : `, { keyType: ${JSON.stringify(key)} }`;

  return `import { Model } from "@coven-js/coven";\n\nexport default class ${name} extends Model.table(${JSON.stringify(table)}${options}) {}\n`;
}

// A pivot model's class (H76): `Model.pivot()`, over the table it's for, with a key of its own kind (`--ulid`, `--uuid`) when it has one.
export function pivotModelStub(name: string, table: string, key: "int" | "uuid" | "ulid") {
  const options = key == "int" ? "" : `, { keyType: ${JSON.stringify(key)} }`;

  return `import { Model } from "@coven-js/coven";\n\nexport default class ${name} extends Model.pivot(${JSON.stringify(table)}${options}) {}\n`;
}

// A pivot model's table, as Laravel names one: its class in snake case, not made plural — `StudentSubject` is `student_subject`.
export function pivotTableOf(name: string) {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

// The two models a pivot's name says it links, when it says two (`StudentSubject`, `RoleUser`): their keys, `student_id` and `subject_id`. A name of one word
// or of three could be split in more than one way, so it names neither.
export function pivotKeysOf(name: string): [string, string] | null {
  const words = name.match(/[A-Z][a-z0-9]*/g) ?? [];

  return words.length == 2 && words.join("") == name ? [`${words[0]!.toLowerCase()}_id`, `${words[1]!.toLowerCase()}_id`] : null;
}

// What `make:model --pivot --migration` writes (H76): the pivot's table with its own key, each model's key, and the pair kept unique; without timestamps, as a
// pivot model has none. A name that doesn't say its two models gets a note where their keys go.
export function pivotMigrationStub(table: string, key: "int" | "uuid" | "ulid", keys: [string, string] | null) {
  const head = 'import { Migration, Schema } from "@coven-js/coven";\n\nexport default class extends Migration {\n';
  const own = key == "int" ? "table.id()" : `table.${key}("id").primary()`;
  const links = keys
    ? `      ${keys.map((column) => `table.foreignId(${JSON.stringify(column)}).constrained().cascadeOnDelete();`).join("\n      ")}\n      table.unique(${JSON.stringify(keys)});\n`
    : '      // The two keys it links, as table.foreignId("student_id").constrained().cascadeOnDelete(), and table.unique(["student_id", "subject_id"]).\n';

  return `${head}  async up() {\n    await Schema.create(${JSON.stringify(table)}, (table) => {\n      ${own};\n${links}    });\n  }\n\n  async down() {\n    await Schema.dropIfExists(${JSON.stringify(table)});\n  }\n}\n`;
}

// A class's table, as Laravel says it: snake case, plural — `StudentRecord` is `student_records`, `Category` `categories`.
export function tableOf(name: string) {
  const snake = name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

  if(/[^aeiou]y$/.test(snake))
    return `${snake.slice(0, -1)}ies`;

  return /(s|x|z|ch|sh)$/.test(snake) ? `${snake}es` : `${snake}s`;
}

export function seederStub(name: string) {
  return `import { DB, Seeder } from "@coven-js/coven";\n\nexport default class ${name} extends Seeder {\n  async run() {\n    //\n  }\n}\n`;
}

// When a migration was made, as its name starts: `2026_11_21_120000` — a second after the last migration's,
// if that's later, so two made in one second still run in the order they were made.
export function migrationStamp(date: Date, last?: string) {
  const pad = (value: number) => String(value).padStart(2, "0");
  const format = (at: Date) => `${at.getFullYear()}_${pad(at.getMonth() + 1)}_${pad(at.getDate())}_${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`;
  const parts = /^(\d{4})_(\d\d)_(\d\d)_(\d\d)(\d\d)(\d\d)_/.exec(last ?? "")?.slice(1).map(Number);

  if(parts?.length == 6) {
    const [year = 0, month = 1, day = 1, hours = 0, minutes = 0, seconds = 0] = parts;
    const next = new Date(year, month - 1, day, hours, minutes, seconds + 1);

    if(format(next) > format(date))
      return format(next);
  }

  return format(date);
}

// A new migration in an app's `database/migrations/`, stamped after the latest (migrationStamp()), as
// `make:migration` and the other packages' `make:…-table` commands write them; its file, from the app's
// folder. A migration of that name already there is a CommandError.
export async function writeMigration(basePath: string, name: string, contents: string) {
  const folder = join(basePath, "database", "migrations");
  const existing = [...(await migrationFiles([folder])).keys()];

  if(existing.some((other) => other.endsWith(`_${name}`)))
    throw new CommandError(`There's a migration named ${name} already.`);

  const file = `${migrationStamp(new Date(), existing.at(-1))}_${name}.ts`;

  await writeNewFile(join(folder, file), contents);

  return `database/migrations/${file}`;
}

// A file the make: commands write, unless there's one there.
export async function writeNewFile(path: string, contents: string) {
  await mkdir(dirname(path), { recursive: true });

  try {
    await writeFile(path, contents, { flag: "wx" });
  } catch(error) {
    if(error instanceof Error && "code" in error && error.code == "EEXIST")
      throw new CommandError(`${path} is there already.`);

    throw error;
  }
}

