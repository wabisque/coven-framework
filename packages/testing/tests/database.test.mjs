// useDatabase() (H14): each test in a transaction rolled back after it, which the app's queries — a request's
// handler's too — run in, a transaction the app starts a savepoint inside it. Run on MySQL when there's MySQL at
// DB_HOST (as @coven-js/database's suites say), skipped otherwise.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

const { Application } = await import("@coven-js/foundation");
const { DB, DatabaseManager, DatabaseServiceProvider, Model, Schema } = await import("@coven-js/database");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { createTestClient, useDatabase } = await import("@coven-js/testing");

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
await probe.disconnect();

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  class Note extends Model.table("coven_testing_notes", { timestamps: false }) {}

  const app = new Application({ providers: [RoutingServiceProvider, DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: connection } } } });

  Route.post("/notes", async request => Note.create({ text: request.string("text") }));
  Route.post("/notes/both", async request => DB.transaction(async () => {
    await Note.create({ text: "kept" });
    await DB.transaction(async () => {
      await Note.create({ text: "undone" });
      throw new Error("inner");
    }).catch(() => {});
    return { level: DB.transactionLevel(), text: request.string("text") };
  }));

  const client = await createTestClient(app);

  // The table is made before the transactions begin, and dropped after: DDL would commit a test's transaction.
  before(async () => {
    await Schema.dropIfExists("coven_testing_notes");
    await Schema.create("coven_testing_notes", table => {
      table.id();
      table.string("text");
    });
  });

  after(async () => {
    await Schema.drop("coven_testing_notes");
    await client.close();
  });

  useDatabase(app);

  test("a request's handler writes in the test's transaction, and the test reads it", async () => {
    (await client.postJson("/notes", { text: "one" })).assertOk().assertJsonPath("text", "one");
    assert.equal(await Note.count(), 1);
    assert.equal(DB.transactionLevel(), 1);
  });

  test("…and it's rolled back after the test", async () => {
    assert.equal(await Note.count(), 0);
  });

  test("a transaction the app starts is a savepoint inside it, rolled back to on its own", async () => {
    const response = await client.postJson("/notes/both", { text: "x" });

    response.assertOk().assertJsonPath("level", 2);
    assert.deepEqual((await Note.query().orderBy("id").pluck("text")), ["kept"]);
  });

  test("…and nothing is left of it after", async () => {
    assert.equal(await Note.count(), 0);
  });
}
