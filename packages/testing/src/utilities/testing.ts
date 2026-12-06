import { after, afterEach, beforeEach } from "node:test";
import { DatabaseManager } from "@coven-js/database";
import type { Application } from "@coven-js/foundation";
import { serve } from "@coven-js/http";
import TestClient from "#testing/TestClient";

// Serves an app for a test file on a free port (H8) — booting it, and answering with its router — and gives
// back a TestClient for it. Close it when the file's done: `after(() => client.close())`. It listens on 127.0.0.1
// only, which is where the client asks: a server listening on every address (`::`) can be given a port that another
// process (another test file, run beside this one) already has on 127.0.0.1, and the request then goes to that one.
export async function createTestClient(app: Application): Promise<TestClient> {
  return new TestClient(app, await serve(app, { port: 0, host: "127.0.0.1" }));
}

// Runs each of the file's tests in a transaction rolled back after it (H14), as Laravel's RefreshDatabase: the
// default connection — or those named — pinned to one connection each, which every query the app makes runs
// on, a request's too; a transaction the app starts a savepoint inside it. The tables are the test database's,
// migrated before the tests run (`coven migrate:fresh`). After the file, the connections are closed, so its
// process can end.
export function useDatabase(app: Application, options: { connections?: readonly string[] } = {}) {
  const connections = () => {
    const manager = app.make(DatabaseManager);

    return (options.connections ?? [manager.defaultConnection]).map((name) => manager.connection(name));
  };

  beforeEach(async () => {
    await app.boot();

    for(const connection of connections())
      await connection.beginTestTransaction();
  });

  afterEach(async () => {
    for(const connection of connections())
      await connection.rollBackTestTransaction();
  });

  after(async () => {
    await app.make(DatabaseManager).disconnect();
  });
}
