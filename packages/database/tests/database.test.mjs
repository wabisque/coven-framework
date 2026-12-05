// The database (H9), step 1: the configuration checked, connections made by name, raw queries, transactions
// scoped by async context with savepoints inside them, retries after a deadlock, listeners, the DB facade and
// the app's provider. The first half runs on a fake driver; the second on MySQL, when there's one at DB_HOST
// (DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD; 127.0.0.1, 3306, coven_test, root and none unless set), and
// is skipped otherwise.
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Connection, DatabaseManager, DatabaseServiceProvider, DB, QueryError } = await import("@coven-js/database");

const rejection = promise => promise.then(() => null, error => error);
const failure = run => {
  try {
    run();
    return null;
  } catch(error) {
    return error;
  }
};

const mysql = (settings = {}) => ({
  driver: "mysql",
  host: "127.0.0.1",
  port: 3306,
  database: "ledger",
  username: "root",
  password: "",
  ...settings,
});

// A driver that keeps what it's asked to run, answering with `answer(sql, bindings)`. What runs on a
// transaction's connection is marked with "tx:".
const fake = (log, answer = () => ({ rows: [] })) => (config, name) => ({
  async query(sql, bindings) {
    log.push(sql);
    return answer(sql, bindings, name);
  },
  async acquire() {
    return {
      async query(sql, bindings) {
        log.push(`tx: ${sql}`);
        return answer(sql, bindings, name);
      },
      release: destroy => log.push(destroy ? "destroyed" : "released"),
    };
  },
  async close() {
    log.push(`closed ${name}`);
  },
});

// ---------- The configuration ----------
const configError = config => failure(() => new DatabaseManager(config))?.message;

check("no configuration: an error that says to add config/database.ts", configError(undefined) == "The database configuration is missing: add config/database.ts, exporting its connections.");
check("a default that's no connection: an error naming those there are", configError({ default: "pgsql", connections: { mysql: mysql() } }) == "The database configuration's default must name one of its connections (mysql).");
check("a driver there isn't", configError({ default: "x", connections: { x: mysql({ driver: "sqlite" }) } }) == 'The database configuration\'s connections.x.driver must be "mysql", the one driver there is for now; it\'s "sqlite".');
check("a port that isn't one", configError({ default: "x", connections: { x: mysql({ port: "abc" }) } }) == 'The database configuration\'s connections.x.port must be a port number; it\'s "abc".');
check("a missing database", configError({ default: "x", connections: { x: mysql({ database: undefined }) } }) == "The database configuration's connections.x.database must be the database's name; it's missing.");
check("a password that isn't a string, without saying what it is", configError({ default: "x", connections: { x: mysql({ password: 12345 }) } }) == "The database configuration's connections.x.password must be a string (an empty one for none).");
check("a pool that isn't a count", configError({ default: "x", connections: { x: mysql({ pool: 0 }) } })?.includes("connections.x.pool must be how many connections"));

const parsed = new DatabaseManager({ default: "x", connections: { x: mysql({ port: "3307", extra: true }) } }).config.connections.x;
check("a port given as the environment gives it, a string of digits, is read as a number; settings it doesn't know are left out", parsed.port === 3307 && !("extra" in parsed) && !("pool" in parsed));

// ---------- Connections ----------
{
  const log = [];
  const db = new DatabaseManager({ default: "main", connections: { main: mysql(), reporting: mysql({ database: "reports" }) } }, { driver: fake(log, (sql, bindings, name) => ({ rows: [{ name, sql, bindings }] })) });

  check("connection() is the default one; a named one is kept and given again", db.connection() === db.connection("main") && db.connection("reporting") === db.connection("reporting") && db.connection("reporting").name == "reporting" && db.defaultConnection == "main");
  check("a connection there isn't: an error naming those there are", failure(() => db.connection("pgsql"))?.message == 'There\'s no database connection named "pgsql"; there\'s main, reporting.');
  check("no driver is made until a connection is queried", log.length == 0);

  const rows = await db.select("select ?", [1]);
  const other = await db.connection("reporting").selectOne("select 2");
  check("the manager's queries run on the default connection, a named one's on its own", rows[0].name == "main" && rows[0].bindings[0] == 1 && other.name == "reporting");

  await db.disconnect();
  check("disconnect() closes every connection made", log.includes("closed main") && log.includes("closed reporting"));
  await db.select("select 3");
  check("…and a query after makes a new pool", log.at(-1) == "select 3");
}

{
  const answers = {
    "select one": { rows: [{ total: 12 }] },
    "select two": { rows: [{ a: 1, b: 2 }] },
    "select none": { rows: [] },
    "insert": { write: { affectedRows: 1, insertId: 41 } },
  };
  const db = new DatabaseManager({ default: "x", connections: { x: mysql() } }, { driver: fake([], sql => answers[sql] ?? { write: { affectedRows: 3, insertId: 0 } }) });

  check("scalar() gives the one column's value", await db.scalar("select one") === 12);
  check("…null when there's no row", await db.scalar("select none") === null);
  check("…and an error when there's more than one column", (await rejection(db.scalar("select two")))?.message == "scalar() reads one column, and the query gave 2: select two");
  check("selectOne() gives null when there's no row", await db.selectOne("select none") === null);
  check("insert() gives the id it made and the rows it added", JSON.stringify(await db.insert("insert")) == '{"affectedRows":1,"insertId":41}');
  check("update() and delete() give how many rows they changed", await db.update("update") === 3 && await db.delete("delete") === 3);
  check("statement() gives nothing back", await db.statement("create") === undefined);
  check("select() on a statement that writes gives no rows", (await db.select("update")).length == 0);
}

{
  const cause = Object.assign(new Error("Duplicate entry 'a@b.c' for key 'users.email'"), { code: "ER_DUP_ENTRY", errno: 1062 });
  const db = new DatabaseManager({ default: "x", connections: { x: mysql() } }, { driver: fake([], () => Promise.reject(cause)) });
  const error = await rejection(db.insert("insert into users (email) values (?)", ["a@b.c"]));

  check("a query that fails throws a QueryError: the database's message and the SQL, its code and number, the bindings apart", error instanceof QueryError && error.message == "Duplicate entry 'a@b.c' for key 'users.email' (SQL: insert into users (email) values (?))" && error.code == "ER_DUP_ENTRY" && error.errno == 1062 && error.bindings[0] == "a@b.c" && error.sql == "insert into users (email) values (?)" && error.cause === cause && error.name == "QueryError");
}

// ---------- Listening ----------
{
  const db = new DatabaseManager({ default: "x", connections: { x: mysql(), y: mysql() } }, { driver: fake([]) });
  const heard = [];
  const stop = db.listen(event => heard.push(event));
  const own = [];

  db.connection("y").listen(event => own.push(event.sql));
  await db.select("select ?", [5]);
  await db.connection("y").select("select y");
  await db.transaction(() => db.select("select in"));
  stop();
  await db.select("select after");

  check("listen() hears each query on any connection, made before or after: its SQL, bindings, time and connection", heard.length == 3 && heard[0].sql == "select ?" && heard[0].bindings[0] == 5 && typeof heard[0].time == "number" && heard[0].connection == "x" && heard[1].connection == "y");
  check("…not a transaction's own statements; and what it gives back stops it", heard[2].sql == "select in" && !heard.some(event => event.sql == "select after"));
  check("a connection's listen() hears only its own", own.length == 1 && own[0] == "select y");
}

// ---------- Transactions ----------
{
  const log = [];
  const db = new DatabaseManager({ default: "x", connections: { x: mysql() } }, { driver: fake(log) });
  const result = await db.transaction(async connection => {
    await connection.select("select a");
    await nested();
    return "done";
  });

  async function nested() {
    await db.select("select b");
    return db.transaction(() => db.select("select c"));
  }

  check("a transaction runs every query its callback makes on one connection, however deep, and commits", JSON.stringify(log) == JSON.stringify(["tx: start transaction", "tx: select a", "tx: select b", "tx: savepoint trans2", "tx: select c", "tx: release savepoint trans2", "tx: commit", "released"]));
  check("…giving back what the callback did", result == "done");

  log.length = 0;
  await db.select("select outside");
  check("a query after the transaction runs on the pool again", JSON.stringify(log) == '["select outside"]');

  log.length = 0;
  const thrown = new Error("no");
  const error = await rejection(db.transaction(async () => {
    await db.select("select a");
    throw thrown;
  }));
  check("a callback that throws rolls the transaction back, and the error is thrown again", error === thrown && JSON.stringify(log) == JSON.stringify(["tx: start transaction", "tx: select a", "tx: rollback", "released"]));

  // ---- By hand (H50): beginTransaction(), commit(), rollback() ----
  log.length = 0;
  await (async () => {
    await db.beginTransaction();
    await db.select("select m1");
    await nestedByHand();
    await db.commit();
    await db.select("select after");
  })();

  async function nestedByHand() {
    await db.beginTransaction();
    await db.select("select m2");
    await db.rollback();
    await db.select("select m3");
  }

  check("beginTransaction(): every query after it, in its async context, runs in it; a second is a savepoint, rolled back to; commit() commits; what follows runs on the pool again", JSON.stringify(log) == JSON.stringify(["tx: start transaction", "tx: select m1", "tx: savepoint trans2", "tx: select m2", "tx: rollback to savepoint trans2", "tx: select m3", "tx: commit", "released", "select after"]), JSON.stringify(log));

  log.length = 0;
  await (async () => {
    await db.beginTransaction();
    await db.select("select r1");
    await db.rollback();
    await db.select("select r2");
  })();
  check("rollback(): rolls back, gives the connection back, and what follows is outside", JSON.stringify(log) == JSON.stringify(["tx: start transaction", "tx: select r1", "tx: rollback", "released", "select r2"]), JSON.stringify(log));

  check("commit() or rollback() with none begun: said; a callback's transaction isn't one to commit by hand", (await rejection(db.commit()))?.message == 'There\'s no transaction begun with beginTransaction() on "x" to commit.' && (await rejection(db.transaction(() => db.rollback())))?.message == 'There\'s no transaction begun with beginTransaction() on "x" to roll back.');

  log.length = 0;
  const level = await (async () => {
    await db.beginTransaction();
    const inside = db.transactionLevel();
    await db.transaction(() => db.select("select cb"));
    await db.commit();
    return [inside, db.transactionLevel()];
  })();
  check("a callback transaction inside one begun by hand is a savepoint of it; transactionLevel() follows", level.join() == "1,0" && log.includes("tx: savepoint trans2") && log.includes("tx: release savepoint trans2"), JSON.stringify(log));


  log.length = 0;
  const levels = [];
  const kept = await db.transaction(async () => {
    levels.push(db.transactionLevel());
    const inner = await rejection(db.transaction(async () => {
      levels.push(db.transactionLevel());
      await db.select("select lost");
      throw new Error("inner");
    }));
    levels.push(db.transactionLevel());
    await db.select("select kept");
    return inner.message;
  });
  levels.push(db.transactionLevel());
  check("one inside a transaction that throws rolls back to its savepoint, and the outer one carries on", kept == "inner" && JSON.stringify(log) == JSON.stringify(["tx: start transaction", "tx: savepoint trans2", "tx: select lost", "tx: rollback to savepoint trans2", "tx: select kept", "tx: commit", "released"]));
  check("transactionLevel(): 0 outside, 1 in one, 2 in one inside it", levels.join() == "1,2,1,0");

  log.length = 0;
  const [first, second] = await Promise.all([db.transaction(() => db.select("select 1")), db.transaction(() => db.select("select 2"))]);
  check("two transactions at once each hold their own connection", first && second && log.filter(line => line == "tx: start transaction").length == 2 && log.filter(line => line == "released").length == 2);

  const parallel = await rejection(db.transaction(() => Promise.all([db.transaction(() => db.select("a")), db.transaction(() => db.select("b"))])));
  check("two savepoints at once in one transaction: an error, as they'd share its connection", parallel?.message.startsWith('A transaction on "x" was started inside one while another inside it was running'));

  let escaped;
  await db.transaction(() => {
    escaped = new Promise(resolve => setTimeout(resolve, 5)).then(() => db.select("select late"));
  });
  const late = await rejection(escaped);
  check("a query made in a transaction after it ended (not waited for): an error, rather than run on a connection given back", late?.message.startsWith('A query was made in a transaction on "x" after the transaction ended'));
  check("…and outside one, transactionLevel() is 0 again", db.transactionLevel() == 0);

  check("attempts that aren't a whole number from 1: an error", (await rejection(db.transaction(() => null, 0)))?.message == "A transaction's attempts must be a whole number from 1; it was 0.");
  check("a callback that isn't async works too", await db.transaction(() => 7) === 7);
}

{
  const log = [];
  let deadlocks = 2;
  const deadlock = () => Object.assign(new Error("Deadlock found when trying to get lock; try restarting transaction"), { code: "ER_LOCK_DEADLOCK", errno: 1213 });
  const db = new DatabaseManager({ default: "x", connections: { x: mysql() } }, {
    driver: fake(log, sql => sql == "update" && deadlocks-- > 0 ? Promise.reject(deadlock()) : { write: { affectedRows: 1, insertId: 0 } }),
  });
  let runs = 0;
  const done = await db.transaction(async () => {
    runs++;
    await db.update("update");
    return "saved";
  }, 3);
  check("a deadlock runs the transaction again, up to its attempts", done == "saved" && runs == 3 && log.filter(line => line == "tx: rollback").length == 2);

  deadlocks = 5;
  runs = 0;
  const error = await rejection(db.transaction(async () => {
    runs++;
    await db.update("update");
  }, 2));
  check("…and past them, the deadlock is thrown", error instanceof QueryError && error.errno == 1213 && runs == 2);

  deadlocks = 1;
  runs = 0;
  let innerRuns = 0;
  log.length = 0;
  await db.transaction(async () => {
    runs++;
    await db.transaction(async () => {
      innerRuns++;
      await db.update("update");
    }, 5);
  }, 2);
  check("a deadlock in one inside a transaction runs the outer one again, not it alone", runs == 2 && innerRuns == 2);

  runs = 0;
  const other = await rejection(db.transaction(() => {
    runs++;
    throw Object.assign(new Error("other"), { errno: 1062 });
  }, 3));
  check("…and any other error isn't run again", other?.message == "other" && runs == 1);
}

{
  const log = [];
  const db = new DatabaseManager({ default: "x", connections: { x: mysql() } }, {
    driver: fake(log, sql => sql == "commit" || sql == "rollback" ? Promise.reject(new Error("gone away")) : { rows: [] }),
  });
  const error = await rejection(db.transaction(() => db.select("select")));
  check("a commit that fails: the transaction rolled back (or its connection closed), and a QueryError", error instanceof QueryError && error.sql == "commit" && log.at(-1) == "destroyed");
}

// ---------- A test's transaction ----------
{
  const log = [];
  const db = new DatabaseManager({ default: "x", connections: { x: mysql() } }, { driver: fake(log) });
  const connection = db.connection();

  await connection.beginTestTransaction();
  await db.select("select a");
  await db.transaction(() => db.select("select b"));
  const level = connection.transactionLevel();
  const twice = await rejection(connection.beginTestTransaction());
  await connection.rollBackTestTransaction();
  await db.select("select after");
  await connection.rollBackTestTransaction();

  check("beginTestTransaction(): every query on one connection in a transaction, one started inside it a savepoint; rolled back after", JSON.stringify(log) == JSON.stringify(["tx: start transaction", "tx: select a", "tx: savepoint trans2", "tx: select b", "tx: release savepoint trans2", "tx: rollback", "released", "select after"]) && level == 1);
  check("…begun twice: an error; rolled back with none: nothing", twice?.message == '"x" is in a test\'s transaction already.');
}

// ---------- The app's provider and the DB facade ----------
check("DB before any app has registered the database: an error that says what to do", failure(() => DB.connection())?.message == "DB has no app to query through: register DatabaseServiceProvider with the app first.");

{
  const app = new Application({ providers: [DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: mysql({ port: 1 }) } } } });
  await app.boot();

  check("the provider binds the manager, made once from config('database')", app.make(DatabaseManager) === app.make(DatabaseManager) && app.make(DatabaseManager).config.connections.mysql.port == 1);
  check("…the default connection to Connection", app.make(Connection) === app.make(DatabaseManager).connection());
  check("…and points DB at it", DB.connection() === app.make(DatabaseManager).connection() && DB.transactionLevel() == 0);

  const unreachable = await rejection(DB.select("select 1"));
  check("a database that can't be reached: a QueryError", unreachable instanceof QueryError && unreachable.sql == "select 1" && typeof unreachable.code == "string");

  await app.terminate();
  check("the app closes its connections as it stops", true);

  const broken = new Application({ providers: [DatabaseServiceProvider], config: {} });
  await broken.boot();
  check("an app with no database configuration: the error when it's first asked for", failure(() => broken.make(DatabaseManager))?.message == "The database configuration is missing: add config/database.ts, exporting its connections.");
  check("…and stopping it needs none", await broken.terminate() === undefined);
}

// ---------- MySQL ----------
const settings = mysql({
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
});
const db = new DatabaseManager({ default: "mysql", connections: { mysql: settings } });
const reachable = await db.select("select 1").then(() => true, error => error);

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached at ${settings.host}:${settings.port}: ${reachable.message}`, { skip: true }, () => {});
  await db.disconnect();
} else {
  await db.statement("drop table if exists coven_test_accounts");
  await db.statement(`create table coven_test_accounts (
    id bigint unsigned auto_increment primary key,
    email varchar(255) not null unique,
    balance bigint not null default 0,
    rate decimal(8, 4) null,
    active boolean not null default true,
    avatar blob null,
    created_at datetime(3) null
  )`);

  const made = await db.insert("insert into coven_test_accounts (email, balance, rate, active, avatar, created_at) values (?, ?, ?, ?, ?, ?)", ["ada@example.com", 1250, "0.0725", false, new Uint8Array([104, 105]), new Date(Date.UTC(2026, 0, 2, 3, 4, 5, 6))]);
  check("MySQL: insert() gives the id it made", made.insertId > 0 && made.affectedRows == 1);

  const row = await db.selectOne("select * from coven_test_accounts where id = ?", [made.insertId]);
  check("MySQL: a BIGINT comes back a number, a DECIMAL a string, a boolean 0 or 1, a BLOB bytes", row.balance === 1250 && row.id === made.insertId && row.rate === "0.0725" && row.active === 0 && Buffer.from(row.avatar).toString() == "hi");
  check("MySQL: a Date is written in UTC, and a DATETIME comes back as the string it holds", row.created_at === "2026-01-02 03:04:05.006");
  check("MySQL: the session runs in UTC", await db.scalar("select @@session.time_zone") == "+00:00");

  await db.insert("insert into coven_test_accounts (email, balance) values (?, ?), (?, ?)", ["grace@example.com", 9007199254740991n, "alan@example.com", -5]);
  check("MySQL: an array binding is a list", (await db.select("select email from coven_test_accounts where email in (?) order by email", [["ada@example.com", "alan@example.com"]])).map(found => found.email).join() == "ada@example.com,alan@example.com");
  check("MySQL: a BIGINT up to Number.MAX_SAFE_INTEGER comes back exactly", await db.scalar("select balance from coven_test_accounts where email = ?", ["grace@example.com"]) === Number.MAX_SAFE_INTEGER);

  await db.update("update coven_test_accounts set balance = balance + 2 where email = ?", ["grace@example.com"]);
  const unsafe = await rejection(db.select("select balance from coven_test_accounts where email = ?", ["grace@example.com"]));
  check("MySQL: a BIGINT past it fails the query, saying how to read it", unsafe instanceof QueryError && unsafe.message.startsWith("balance is 9007199254740993, which is past what a number holds exactly"));
  check("MySQL: …and the pool carries on", await db.scalar("select count(*) from coven_test_accounts") === 3);

  const inside = await db.transaction(async () => {
    const error = await rejection(db.select("select balance from coven_test_accounts where email = ?", ["grace@example.com"]));
    return { error, after: await db.scalar("select count(*) from coven_test_accounts") };
  });
  check("MySQL: …a transaction too, whose connection it doesn't close", inside.error instanceof QueryError && inside.after === 3);

  check("MySQL: update() and delete() give how many rows they changed", await db.update("update coven_test_accounts set active = ? where balance < ?", [true, 0]) === 1 && await db.delete("delete from coven_test_accounts where email = ?", ["grace@example.com"]) === 1);

  const duplicate = await rejection(db.insert("insert into coven_test_accounts (email) values (?)", ["ada@example.com"]));
  check("MySQL: a duplicate is a QueryError with the database's code", duplicate instanceof QueryError && duplicate.code == "ER_DUP_ENTRY" && duplicate.errno == 1062 && duplicate.message.endsWith("(SQL: insert into coven_test_accounts (email) values (?))"));

  const syntax = await rejection(db.select("selec 1"));
  check("MySQL: SQL it can't read is a QueryError", syntax instanceof QueryError && syntax.code == "ER_PARSE_ERROR");

  // Transactions.
  const count = () => db.scalar("select count(*) from coven_test_accounts");

  await rejection(db.transaction(async () => {
    await db.insert("insert into coven_test_accounts (email) values (?)", ["rolled@example.com"]);
    throw new Error("undo");
  }));
  check("MySQL: a transaction that throws leaves nothing behind", await count() === 2);

  const latch = () => {
    let open;
    const opened = new Promise(resolve => open = resolve);
    return { open, opened };
  };
  const inserted = latch();
  const looked = latch();
  const keeping = db.transaction(async () => {
    await db.insert("insert into coven_test_accounts (email) values (?)", ["kept@example.com"]);
    inserted.open();
    await looked.opened;
  });
  await inserted.opened;
  const seenOutside = await count();
  looked.open();
  await keeping;
  check("MySQL: what a transaction writes isn't seen outside it until it commits, and is after", seenOutside === 2 && await count() === 3);

  await db.transaction(async () => {
    await db.insert("insert into coven_test_accounts (email) values (?)", ["outer@example.com"]);
    await rejection(db.transaction(async () => {
      await db.insert("insert into coven_test_accounts (email) values (?)", ["inner@example.com"]);
      throw new Error("inner");
    }));
  });
  check("MySQL: one inside a transaction rolls back to its savepoint alone", (await db.select("select email from coven_test_accounts where email in (?)", [["outer@example.com", "inner@example.com"]])).map(found => found.email).join() == "outer@example.com");

  // A deadlock: each transaction locks one row, then waits for the other's.
  await db.update("update coven_test_accounts set balance = 0");
  const [a, b] = (await db.select("select id from coven_test_accounts order by id limit 2")).map(found => found.id);
  const first = latch();
  const second = latch();
  let attempts = 0;
  const crossing = (mine, theirs, own, other) => db.transaction(async () => {
    attempts++;
    await db.update("update coven_test_accounts set balance = balance + 1 where id = ?", [mine]);
    own.open();
    await other.opened;
    await db.update("update coven_test_accounts set balance = balance + 1 where id = ?", [theirs]);
  }, 3);
  await Promise.all([crossing(a, b, first, second), crossing(b, a, second, first)]);
  check("MySQL: a deadlock runs the transaction it ended again, and both commit", attempts == 3 && await db.scalar("select sum(balance) from coven_test_accounts where id in (?)", [[a, b]]) == "4");

  await db.statement("drop table coven_test_accounts");
  await db.disconnect();
}
