// `make:model`'s pivot, controller and resource flags (H76), and that they run together (H75): `-p` a pivot model for the table its name says without a plural, with `-m` a migration
// holding the two keys it links (when its name says two models); `-c` and `-r` a controller, a resource one for `-r`, so `-mcr` is the model, its migration and its controller. No
// database is asked: the commands only write files, as make.test.mjs's do.
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { ConsoleKernel } = await import("@coven-js/console");
const { DatabaseServiceProvider } = await import("@coven-js/database");
const { pivotKeysOf, pivotMigrationStub, pivotTableOf } = await import("@coven-js/database/internal/migrations");

const base = await mkdtemp(join(tmpdir(), "coven-make-model-"));
const coven = async argv => {
  const out = { text: "", write(text) { out.text += text; } };
  const app = new Application({ basePath: base, providers: [DatabaseServiceProvider], config: { app: { env: "local" }, database: { default: "mysql", connections: { mysql: { driver: "mysql", host: "127.0.0.1", port: 1, database: "none", username: "u", password: "" } } } } });
  const code = await new ConsoleKernel(app, { stdout: out, stderr: out }).handle(argv);

  return { code, out: out.text };
};
const read = file => readFile(join(base, file), "utf8");
const migration = async table => {
  const name = (await readdir(join(base, "database", "migrations"))).find(file => file.endsWith(`_create_${table}_table.ts`));

  return name ? read(join("database", "migrations", name)) : null;
};

try {
  check("a pivot's table: its class in snake case, not plural; its two models' keys, if its name says two", pivotTableOf("StudentSubject") == "student_subject" && pivotTableOf("Enrolment") == "enrolment"
    && JSON.stringify(pivotKeysOf("StudentSubject")) == '["student_id","subject_id"]' && pivotKeysOf("Enrolment") === null && pivotKeysOf("StudentRecordSubject") === null);

  const pivot = await coven(["make:model", "StudentSubject", "-p"]);
  check("make:model --pivot: a Model.pivot() for the table its name says, student_subject, not students_subjects", pivot.code == 0 && pivot.out.includes("for the table student_subject.")
    && (await read("app/Models/StudentSubject.ts")) == 'import { Model } from "@coven-js/coven";\n\nexport default class StudentSubject extends Model.pivot("student_subject") {}\n', pivot.out);

  const both = await coven(["make:model", "RoleUser", "-pm"]);
  const made = await migration("role_user");
  check("…`-pm`, run together (H75): its migration, with its own id, each model's key, and the pair unique, no timestamps", both.code == 0 && made !== null
    && made.includes('await Schema.create("role_user", (table) => {') && made.includes("table.id();") && made.includes('table.foreignId("role_id").constrained().cascadeOnDelete();')
    && made.includes('table.foreignId("user_id").constrained().cascadeOnDelete();') && made.includes('table.unique(["role_id","user_id"]);') && !made.includes("timestamps")
    && made.includes('await Schema.dropIfExists("role_user");'), made ?? both.out);

  const ulid = await coven(["make:model", "TagPost", "-pm", "--ulid"]);
  check("…--ulid: the model's key a ULID, and the migration's", ulid.code == 0 && (await read("app/Models/TagPost.ts")).includes('Model.pivot("tag_post", { keyType: "ulid" })') && (await migration("tag_post"))?.includes('table.ulid("id").primary();'));

  const unsaid = await coven(["make:model", "Enrolment", "-pm"]);
  const note = await migration("enrolment");
  check("…a name that doesn't say two models: its table is its own, and its migration says where their keys go", unsaid.code == 0 && (await read("app/Models/Enrolment.ts")).includes('Model.pivot("enrolment")') && note !== null && note.includes("// The two keys it links") && !note.includes("table.foreignId(\"enrolment"), note ?? unsaid.out);

  const named = await coven(["make:model", "Enrolment2", "--pivot", "--table=enrolments"]);
  check("…--table says another", named.code == 0 && (await read("app/Models/Enrolment2.ts")).includes('Model.pivot("enrolments")'));

  check("…one that's there is kept, and said", (await coven(["make:model", "StudentSubject", "-p"])).out.includes("is there already."));

  // The controller flags.
  const all = await coven(["make:model", "Invoice", "-mcr"]);
  const controller = await read("app/Http/Controllers/InvoiceController.ts");
  check("-mcr (H75): the model, its migration, and a resource controller, InvoiceController", all.code == 0 && all.out.includes("Made app/Models/Invoice.ts, for the table invoices.") && await migration("invoices") !== null
    && all.out.includes("Made app/Http/Controllers/InvoiceController.ts.") && ["index", "show", "store", "update", "destroy"].every(method => controller.includes(`async ${method}(`)), all.out);

  const plain = await coven(["make:model", "Receipt", "-c"]);
  const receipt = await read("app/Http/Controllers/ReceiptController.ts");
  check("-c: a controller without the resource's methods", plain.code == 0 && receipt.includes("class ReceiptController") && !receipt.includes("async destroy("), plain.out);

  const alone = await coven(["make:model", "Payment", "-r"]);
  check("-r alone: a resource controller too, as Laravel's", alone.code == 0 && (await read("app/Http/Controllers/PaymentController.ts")).includes("async destroy("), alone.out);

  const neither = await coven(["make:model", "Note"]);
  check("no flag: no controller, no migration, as before", neither.code == 0 && !(await readdir(join(base, "app", "Http", "Controllers"))).includes("NoteController.ts") && await migration("notes") === null);

  const kept = await coven(["make:model", "Tax", "-c"]);
  const repeat = await coven(["make:controller", "TaxController"]);
  check("a controller that's there is said, as make:controller says it", kept.code == 0 && repeat.code == 1 && repeat.out.includes("is there already."));

  check("the stub, its pair of keys given, is what -pm wrote", pivotMigrationStub("role_user", "int", ["role_id", "user_id"]) == made);
} finally {
  await rm(base, { recursive: true, force: true });
}
