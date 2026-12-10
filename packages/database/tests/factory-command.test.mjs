// `make:factory` (H72): a factory written from a model and its table, read from the database: a value for each column an insert has to give — none for a key the database makes, a column with a default or that may be
// null, a ULID key the model makes, its timestamps — by the database's own type (a DECIMAL, a date, an enum, text of any length), a cast, and a foreign key said to need a row; what it refuses (no model, no
// table, a view, a model that isn't one, a name that isn't a class's, a file that's there); and that what it wrote inserts, twice over, as `this.index` says. Needs MySQL, as schema.test.mjs does, and a database of its own.
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseManager, DatabaseServiceProvider } = await import("@coven-js/database");
const { factoryStub } = await import("@coven-js/database/internal/generators");

const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const probe = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
const reachable = await probe.select("select 1").then(() => true, error => error);

if(reachable === true) {
  connection.database = `${connection.database}_factory`;
  await probe.statement(`create database if not exists \`${connection.database}\``);
}

await probe.disconnect();

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
  const base = await mkdtemp(join(fixtures, "tmp-"));
  await cp(join(fixtures, "app"), base, { recursive: true });
  const sink = () => {
    const stream = { text: "", write(text) { stream.text += text; } };
    return stream;
  };
  const coven = async argv => {
    const stdout = sink();
    const stderr = sink();
    const app = new Application({ basePath: base, providers: [DatabaseServiceProvider], config: { app: { env: "local" }, database: { default: "mysql", connections: { mysql: connection } } } });
    const code = await new ConsoleKernel(app, { stdout, stderr }).handle(argv);
    return { code, out: stdout.text, err: stderr.text };
  };
  const model = (name, source) => writeFile(join(base, "app", "Models", `${name}.ts`), `import { Model } from "@coven-js/database";\n\n${source}\n`);
  const read = name => readFile(join(base, "database", "factories", `${name}.ts`), "utf8");

  try {
    const live = new Application({ providers: [DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: connection } } } }).make(DatabaseManager);

    await live.connection().schema().dropAllTables();
    await live.statement("create table coven_f_schools (id int auto_increment primary key, name varchar(100) not null)");
    await live.statement(`create table coven_f_pupils (
      id int auto_increment primary key,
      school_id int not null,
      first_name varchar(50) not null,
      code varchar(8) not null unique,
      email varchar(100) not null unique,
      grade tinyint not null,
      score int not null,
      fee decimal(8,2) not null,
      born_on date not null,
      enrolled_at datetime not null,
      status enum('active','withdrawn') not null,
      active tinyint(1) not null,
      notes text null,
      level int not null default 1,
      meta json not null,
      extra_cast varchar(20) not null,
      created_at timestamp null,
      updated_at timestamp null,
      foreign key (school_id) references coven_f_schools(id)
    )`);
    await live.statement("create table coven_f_tags (id char(26) primary key, label varchar(30) not null, created_at datetime not null, updated_at datetime not null)");
    await live.statement("create table coven_f_marks (id int auto_increment primary key, note text null)");
    await live.statement("create view coven_f_pupil_names as select id, first_name from coven_f_pupils");
    await mkdir(join(base, "app", "Models"), { recursive: true });

    await model("School", 'export default class School extends Model.table("coven_f_schools") {}');
    await model("Pupil", 'export default class Pupil extends Model.table("coven_f_pupils", { casts: { active: "boolean", extra_cast: { get: v => v, set: v => v } } }) {}');
    await model("Tag", 'export default class Tag extends Model.table("coven_f_tags", { keyType: "ulid" }) {}');
    await model("Mark", 'export default class Mark extends Model.table("coven_f_marks") {}');
    await model("PupilName", 'export default class PupilName extends Model.table("coven_f_pupil_names") {}');
    await model("Ghost", 'export default class Ghost extends Model.table("coven_f_ghosts") {}');
    await model("NotAModel", "export default class NotAModel {}");

    const schools = await coven(["make:factory", "SchoolFactory"]);
    const schoolFactory = await read("SchoolFactory");
    check("a factory for the model its name says: a value for the one required column, none for the key the database makes", schools.code == 0 && schools.out.includes("Made database/factories/SchoolFactory.ts, for School (coven_f_schools).") && /definition\(\) \{\n    return \{\n      name: `Name \$\{this\.index\}`,\n    \};/.test(schoolFactory), schoolFactory);
    check("…the imports a starter compiles (the model by its #app path), the class extending Factory.for(), and a line saying how to use it", schoolFactory.startsWith('import { Factory } from "@coven-js/coven";\nimport School from "#app/Models/School";') && schoolFactory.includes("export default class SchoolFactory extends Factory.for(School) {") && schoolFactory.includes("`await SchoolFactory.new().create()`"));

    const pupils = await coven(["make:factory", "Pupil"]);
    const pupilFactory = await read("PupilFactory");
    check("a name without Factory is given it", pupils.code == 0 && pupils.out.includes("Made database/factories/PupilFactory.ts"));
    check("text: a long column's sentence, a short one's number (code is 8 characters), an email by the model's name so it's unique", pupilFactory.includes("first_name: `First name ${this.index}`,") && pupilFactory.includes("code: String(this.index),") && pupilFactory.includes("email: `pupil${this.index}@example.test`,"));
    check("numbers: this.index for an int, 1 for a tinyint; a DECIMAL's \"1\"; the database's dates written as it reads them; an enum's first value, as const", pupilFactory.includes("score: this.index,") && pupilFactory.includes("grade: 1,") && pupilFactory.includes('fee: "1",') && pupilFactory.includes("born_on: new Date().toISOString().slice(0, 10),") && pupilFactory.includes('enrolled_at: new Date().toISOString().slice(0, 19).replace("T", " "),') && pupilFactory.includes('status: "active" as const,'));
    check("a cast decides over the column's type: a boolean cast is false, not 1; one of the app's own is said to need a value", pupilFactory.includes("active: false,") && pupilFactory.includes("extra_cast: undefined as never, // has a cast of its own: give it a value of what the cast takes"));
    check("a foreign key is a 1 that says which table's row to make first, and the command warns about it", pupilFactory.includes("school_id: 1, // a foreign key to coven_f_schools: make that row first, and give its id") && pupils.out.includes("school_id: a foreign key to coven_f_schools: make that row first, and give its id"), pupils.out);
    check("left out: the key the database makes, a column with a default, one that may be null, a JSON one (it may be left out), and the timestamps", !/\bid:|level:|notes:|meta:|created_at:|updated_at:/.test(pupilFactory.replace(/^\/\/.*$/gm, "")), pupilFactory);

    const tags = await coven(["make:factory", "TagFactory"]);
    const tagFactory = await read("TagFactory");
    check("a ULID key the model makes isn't given, and a timestamp the model keeps isn't either, though the column is NOT NULL", tags.code == 0 && tagFactory.includes("label: `Label ${this.index}`,") && !/\bid:|created_at:/.test(tagFactory.replace(/^\/\/.*$/gm, "")), tagFactory);

    const marks = await coven(["make:factory", "MarkFactory"]);
    check("a table with nothing required is an empty definition", marks.code == 0 && (await read("MarkFactory")).includes("    return {};"));

    const named = await coven(["make:factory", "PupilsFactory", "--model=Pupil"]);
    check("--model says which model, when the name doesn't", named.code == 0 && named.out.includes("for Pupil") && (await read("PupilsFactory")).includes("extends Factory.for(Pupil)"));

    check("a factory there already is kept: refused", (await coven(["make:factory", "PupilFactory"])).err.includes("is there already."));
    check("a name that isn't a class's is refused", (await coven(["make:factory", "pupil"])).err == `A factory's name is a class's, as StudentFactory; "pupil" isn't.\n` && (await coven(["make:factory", "Factory"])).err.startsWith("Say which model the factory is for"));
    check("a model that isn't there is said to be made first, with its table", (await coven(["make:factory", "NobodyFactory"])).err.startsWith("There's no app/Models/Nobody.ts: make the model and its table first (make:model Nobody --migration"));
    check("a model whose table isn't there (not migrated) says to migrate: no empty factory that stops compiling the day the table comes", (await coven(["make:factory", "GhostFactory"])).err.startsWith("There's no table coven_f_ghosts in the database: migrate first"));
    check("a default export that isn't a model is refused", (await coven(["make:factory", "NotAModelFactory"])).err.includes("default export isn't a model"));
    check("a model over a view can't have one: nothing can write to it", (await coven(["make:factory", "PupilNameFactory"])).err.includes("a view, which can't be written"));

    // What it wrote inserts: each definition() evaluated as the factory would (this.index 1, then 2), and the rows put in the database.
    const evaluate = (source, index) => {
      const body = /definition\(\) \{\n    return (\{[\s\S]*?\n    \}|\{\});\n  \}/.exec(source)[1].replaceAll(" as const", "").replaceAll("undefined as never", "undefined");

      return new Function("index", "Buffer", `return (function() { return ${body}; }).call({ index });`)(index, Buffer);
    };
    await live.table("coven_f_schools").insert(evaluate(schoolFactory, 1));
    const rows = [evaluate(pupilFactory, 1), evaluate(pupilFactory, 2)].map(row => ({ ...row, extra_cast: "x", meta: "{}" }));
    let inserted;

    try {
      await live.table("coven_f_pupils").insert(rows[0]);
      await live.table("coven_f_pupils").insert(rows[1]);
      inserted = await live.table("coven_f_pupils").count();
    } catch(error) {
      inserted = error.message;
    }

    check("what it wrote inserts: two rows, so the unique ones (code, email) differ by this.index, with the foreign key's row made first", inserted === 2, String(inserted));
    check("the same through the stub alone: factoryStub() is what the command writes", factoryStub("X", { className: "X", specifier: "#app/Models/X", timestamps: true, casts: {}, made: [] }, [{ name: "n", type: "varchar", definition: "varchar(5)", length: 5, required: true, references: null, values: [], view: false }]).source.includes("n: String(this.index),"));
    await live.disconnect();
  } finally {
    await rm(base, { recursive: true, force: true });
  }
}
