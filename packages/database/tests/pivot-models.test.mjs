// Pivot models (H76): `Model.pivot()` is a model over a pivot table, `timestamps` off unless said; a belongs-to-many's `using` names one, so the table
// is its, each related model's `pivot` is one of its instances (its casts read, the eager load still grouped by it), and attach(), sync(),
// updateExistingPivot() and detach() write through it — its key made, its observers run. First their SQL on a fake driver, then on MySQL, when there's
// MySQL at DB_HOST (as database.test.mjs says), skipped otherwise.
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model, Schema } = await import("@coven-js/database");

// ---------- On a fake driver ----------
const log = [];
let answer = () => ({ rows: [] });
const fake = () => ({
  async query(sql, bindings) {
    log.push(`${sql} | ${JSON.stringify(bindings)}`);
    return answer(sql, bindings);
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});
const app = new Application({ providers: [DatabaseServiceProvider], config: {} });
app.instance(DatabaseManager, new DatabaseManager({ default: "x", connections: { x: { driver: "mysql", host: "h", port: 1, database: "d", username: "u", password: "" } } }, { driver: fake }));

const events = [];

class Enrolment extends Model.pivot("student_subject", { casts: { passed: "boolean" } }) {
  static booted() {
    this.creating((model) => { events.push(`creating ${model.subject_id}`); });
    this.deleting((model) => { events.push(`deleting ${model.id}`); });
  }
}

class Subject extends Model.table("subjects", { timestamps: false }) {}

class Student extends Model.table("students", { timestamps: false }) {
  relations = { subjects: this.belongsToMany(() => Subject, { using: () => Enrolment, pivot: ["term", "passed"] }) };
}

class Label extends Model.pivot("label_note", { keyType: "ulid" }) {}

class Note extends Model.table("notes", { timestamps: false }) {
  relations = { labels: this.belongsToMany(() => Subject, { using: () => Label, table: "label_note", foreignPivotKey: "note_id", relatedPivotKey: "label_id" }) };
}

class Stamped extends Model.pivot("stamped_pivot", { timestamps: true }) {}

check("Model.pivot(): a model over the table, with the model's own statics", Enrolment.query().toSql().sql.startsWith("select ") && Enrolment.query().toSql().sql.includes("from `student_subject`"), Enrolment.query().toSql().sql);
log.length = 0;
await new Enrolment({ student_id: 1, subject_id: 2, term: "T1" }).save();
check("…it saves with no created_at or updated_at: its timestamps are off unless it says", log[0] == "insert into `student_subject` (`student_id`, `subject_id`, `term`) values (?, ?, ?) | [1,2,\"T1\"]", log[0]);
log.length = 0;
await new Stamped({ a: 1 }).save();
check("…`timestamps: true` is kept, said", log[0].startsWith("insert into `stamped_pivot` (`a`, `created_at`, `updated_at`)") || log[0].includes("`created_at`"), log[0]);

const ann = new Student({ id: 1 });
check("using: the pivot table is the model's, not the one both classes' names make", ann.related("subjects").toSql().sql.includes("inner join `student_subject` on `student_subject`.`subject_id` = `subjects`.`id`"));
check("…and its primary key, the two keys and the named columns are read as the pivot's", ann.related("subjects").toSql().sql.includes("`student_subject`.`id` as `coven_pivot_id`") && ann.related("subjects").toSql().sql.includes("`student_subject`.`student_id` as `coven_pivot_student_id`") && ann.related("subjects").toSql().sql.includes("`student_subject`.`term` as `coven_pivot_term`"));

// attach(): through the model.
log.length = 0;
events.length = 0;
await ann.related("subjects").attach([5, new Subject({ id: 6 })], { term: "T2" });
check("attach() with using: a row each, through the pivot model", log.length == 2 && log[0] == "insert into `student_subject` (`student_id`, `subject_id`, `term`) values (?, ?, ?) | [1,5,\"T2\"]" && log[1] == "insert into `student_subject` (`student_id`, `subject_id`, `term`) values (?, ?, ?) | [1,6,\"T2\"]", log.join("\n"));
check("…its observers ran for each", JSON.stringify(events) == '["creating 5","creating 6"]', events);

log.length = 0;
await new Note({ id: 3 }).related("labels").attach(9);
const made = /^insert into `label_note` \(`note_id`, `label_id`, `id`\) values \(\?, \?, \?\) \| \[3,9,"([0-9A-Z]{26})"\]$/.exec(log[0]);
check("…its key made as the model says: a ULID for a pivot model with one", !!made, log[0]);

// The pivot, read.
answer = (sql) => sql.includes("student_subject") && sql.includes("coven_pivot_") ? { rows: [
  { id: 5, name: "Maths", coven_pivot_id: 70, coven_pivot_student_id: 1, coven_pivot_subject_id: 5, coven_pivot_term: "T1", coven_pivot_passed: 1 },
  { id: 6, name: "Art", coven_pivot_id: 71, coven_pivot_student_id: 2, coven_pivot_subject_id: 6, coven_pivot_term: "T2", coven_pivot_passed: 0 },
] } : sql.startsWith("select * from `students`") ? { rows: [{ id: 1 }, { id: 2 }] } : { rows: [] };
const students = await Student.with("subjects").get();
const first = students[0].subjects[0];
check("a loaded relation's pivot is an instance of the pivot model, its casts read", first.pivot instanceof Enrolment && first.pivot.id == 70 && first.pivot.term == "T1" && first.pivot.passed === true && students[1].subjects[0].pivot.passed === false);
check("…and the eager load still groups by it: each student has its own subjects", students[0].subjects.length == 1 && students[0].subjects[0].name == "Maths" && students[1].subjects.length == 1 && students[1].subjects[0].name == "Art");
check("…toJSON() carries the pivot", JSON.stringify(students[0].subjects[0].toJSON().pivot) == '{"id":70,"student_id":1,"subject_id":5,"term":"T1","passed":true}', JSON.stringify(students[0].subjects[0].toJSON().pivot));

// detach(), sync(), updateExistingPivot(): through the model.
answer = (sql) => sql.startsWith("select * from `student_subject`") ? { rows: [{ id: 70, student_id: 1, subject_id: 5, term: "T1", passed: 1 }] } : sql.startsWith("select `subject_id` as `coven_value`") ? { rows: [{ coven_value: 5 }] } : { rows: [] };
log.length = 0;
events.length = 0;
const detached = await ann.related("subjects").detach(5);
check("detach() with using: the links read, each deleted as a model", detached == 1 && log[0].startsWith("select * from `student_subject` where `student_id` = ? and `subject_id` in (?)") && log[1] == "delete from `student_subject` where `id` = ? | [70]" && JSON.stringify(events) == '["deleting 70"]', log.join("\n") + events);
log.length = 0;
const changed = await ann.related("subjects").updateExistingPivot(5, { term: "T9" });
check("updateExistingPivot() with using: only a model that changed is saved", changed == 1 && log[1] == "update `student_subject` set `term` = ? where `id` = ? | [\"T9\",70]" && await ann.related("subjects").updateExistingPivot(5, { term: "T1" }) == 0, log.join("\n"));
log.length = 0;
const synced = await ann.related("subjects").sync([7]);
check("sync() with using: what's linked and not named is detached, the new one attached, as models", JSON.stringify(synced) == '{"attached":[7],"detached":[5],"updated":[]}' && log.includes("select * from `student_subject` where `student_id` = ? and `subject_id` in (?) | [1,5]") && log.includes("delete from `student_subject` where `id` = ? | [70]") && log.some((line) => line.startsWith("insert into `student_subject`") && line.endsWith("[1,7]")), log.join("\n"));

// Without using, a relation is as it was.
class Plain extends Model.table("plains", { timestamps: false }) {
  relations = { subjects: this.belongsToMany(() => Subject, { pivot: ["term"] }) };
}

log.length = 0;
await new Plain({ id: 2 }).related("subjects").attach(5, { term: "T1" });
await new Plain({ id: 2 }).related("subjects").detach(5);
check("without using: one bulk insert, one delete, and a plain object for the pivot, as before", log[0] == "insert into `plain_subject` (`plain_id`, `subject_id`, `term`) values (?, ?, ?) | [2,5,\"T1\"]" && log[1] == "delete from `plain_subject` where `plain_id` = ? and `subject_id` in (?) | [2,5]", log.join("\n"));

// ---------- MySQL ----------
const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const live = new Application({ providers: [DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: connection } } } });
const reachable = await live.make(DatabaseManager).select("select 1").then(() => true, error => error);

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
  await live.terminate();
} else {
  for(const table of ["coven_piv_enrolment", "coven_piv_students", "coven_piv_subjects"])
    await Schema.dropIfExists(table);

  await Schema.create("coven_piv_students", table => {
    table.id();
    table.string("name");
  });
  await Schema.create("coven_piv_subjects", table => {
    table.id();
    table.string("name");
  });
  await Schema.create("coven_piv_enrolment", table => {
    table.id();
    table.foreignId("student_id").constrained("coven_piv_students").cascadeOnDelete();
    table.foreignId("subject_id").constrained("coven_piv_subjects").cascadeOnDelete();
    table.string("term").default("T1");
    table.boolean("passed").default(false);
    table.unique(["student_id", "subject_id"]);
  });

  const seen = [];

  class Enrolled extends Model.pivot("coven_piv_enrolment", { casts: { passed: "boolean" } }) {
    static booted() {
      this.creating(() => { seen.push("creating"); });
    }
  }

  class Pupil extends Model.table("coven_piv_students", { timestamps: false }) {
    relations = { subjects: this.belongsToMany(() => Topic, { using: () => Enrolled, pivot: ["term", "passed"], foreignPivotKey: "student_id", relatedPivotKey: "subject_id" }) };
  }

  class Topic extends Model.table("coven_piv_subjects", { timestamps: false }) {}

  try {
    const [ama, kofi] = [await Pupil.create({ name: "Ama" }), await Pupil.create({ name: "Kofi" })];
    const [maths, art, music] = [await Topic.create({ name: "Maths" }), await Topic.create({ name: "Art" }), await Topic.create({ name: "Music" })];

    await ama.related("subjects").attach([maths.id, art], { term: "T2" });
    await kofi.related("subjects").attach(maths.id);
    const rows = await Enrolled.query().orderBy("id").get();
    check("MySQL: attach() through the pivot model: a row each, its defaults and the given column, its observer run", rows.length == 3 && rows[0].term == "T2" && rows[2].term == "T1" && rows[0].passed === false && rows[0].id > 0 && seen.length == 3, JSON.stringify(rows.map(row => row.toArray())));

    const loaded = await Pupil.with("subjects").orderBy("id").get();
    const pivot = loaded[0].subjects.find(subject => subject.name == "Art").pivot;
    check("MySQL: with(): the pivot is an Enrolled with its id, its cast and its columns; each pupil has their own subjects", loaded[0].subjects.length == 2 && loaded[1].subjects.length == 1 && pivot instanceof Enrolled && pivot.id > 0 && pivot.term == "T2" && pivot.passed === false, JSON.stringify(loaded.map(pupil => pupil.toJSON())));

    check("MySQL: updateExistingPivot(): the model saved, with a cast value", await ama.related("subjects").updateExistingPivot(art.id, { passed: true }) == 1 && (await Enrolled.query().where("subject_id", art.id).first()).passed === true && await ama.related("subjects").updateExistingPivot(art.id, { passed: true }) == 0);

    const result = await ama.related("subjects").sync({ [art.id]: { term: "T3" }, [music.id]: {} });
    const after = await Enrolled.query().where("student_id", ama.id).orderBy("subject_id").get();
    check("MySQL: sync(): Maths detached, Music attached, Art's term updated, all through the model", JSON.stringify(result) == JSON.stringify({ attached: [music.id], detached: [maths.id], updated: [art.id] }) && after.length == 2 && after[0].term == "T3" && after[1].subject_id == music.id, JSON.stringify([result, after.map(row => row.toArray())]));

    check("MySQL: detach(): the links deleted as models, and how many", await ama.related("subjects").detach() == 2 && (await Enrolled.query().where("student_id", ama.id).count()) == 0 && (await Enrolled.query().where("student_id", kofi.id).count()) == 1);
  } finally {
    for(const table of ["coven_piv_enrolment", "coven_piv_students", "coven_piv_subjects"])
      await Schema.dropIfExists(table);

    await live.terminate();
  }
}
