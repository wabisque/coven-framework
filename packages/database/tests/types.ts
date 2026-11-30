// What TypeScript makes of the database (H9): raw queries' rows and results, the bindings a `?` takes, a
// transaction giving back what its callback does, and the configuration's shape. Checked by
// `tsc -p packages/database/tests`, never run.
import type { Binding, ConnectionConfig, DatabaseConfig, QueryEvent, Row, WriteResult } from "@coven-js/database";
import { Connection, DatabaseManager, DB } from "@coven-js/database";

export const rows: Promise<Row[]> = DB.select("select * from users where id = ? and active = ?", [1, true]);
export const one: Promise<Row | null> = DB.selectOne("select * from users where id in (?)", [[1, 2, 3n]]);
export const value: Promise<unknown> = DB.scalar("select count(*) from users");
export const made: Promise<WriteResult> = DB.insert("insert into files (data, at) values (?, ?)", [new Uint8Array(2), new Date()]);
export const changed: Promise<number> = DB.update("update users set name = ? where id = ?", [null, 1]);

// A row's columns are unknown until the query builder (step 2) types them by the table.
export async function email() {
  const row = await DB.selectOne("select email from users limit 1");
  // @ts-expect-error: a column is unknown, not a string, so it's narrowed before it's used as one.
  row?.["email"].toLowerCase();

  // @ts-expect-error: a row can't be written to.
  if(row) row["email"] = "x";

  return typeof row?.["email"] == "string" ? row["email"].toLowerCase() : null;
}

// @ts-expect-error: an object isn't a binding; a `?` takes a value or a list of them.
DB.select("select * from users where ?", [{ id: 1 }]);

export const bindings: readonly Binding[] = ["a", 1, 2n, false, null, new Date(), [1, "b"]];

// A transaction gives back what its callback does, async or not, and the callback is handed the connection.
export const total: Promise<number> = DB.transaction(async (connection: Connection) => {
  await connection.insert("insert into ledger (amount) values (?)", [1250]);
  return connection.transactionLevel();
}, 3);
export const label: Promise<string> = new DatabaseManager({ default: "mysql", connections: {} }).transaction(() => "done");

export const stop: () => void = DB.listen((event: QueryEvent) => void event.time.toFixed(2));

export const settings: ConnectionConfig = {
  driver: "mysql",
  host: "127.0.0.1",
  port: 3306,
  database: "ledger",
  username: "root",
  password: "",
  pool: 5,
};

export const config: DatabaseConfig = { default: "mysql", connections: { mysql: settings } };

// @ts-expect-error: MySQL is the one driver there is for now.
export const sqlite: ConnectionConfig = { ...settings, driver: "sqlite" };
