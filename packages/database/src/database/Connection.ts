import { AsyncLocalStorage } from "node:async_hooks";
import type {
  Binding,
  ConnectionConfig,
  Driver,
  DriverClient,
  DriverFactory,
  DriverResult,
  QueryListener,
  Row,
  TransactionCallback,
  WriteResult,
} from "#database";
import QueryError from "#database/QueryError";
import type { ScopeOf, Selectable, TableName, TableOf, TableRef } from "#query";
import QueryBuilder from "#query/QueryBuilder";
import SchemaBuilder from "#schema/SchemaBuilder";
import type { TransactionFrame } from "#internal/database";
import { causedByConcurrency } from "#internal/database";
import { mysqlDriver } from "#internal/mysql";
import { emptyState } from "#internal/query";

// A database connection (H9), as Laravel's: raw SQL with `?` bindings, and transactions. It's a pool, made
// when it's first queried. A transaction holds one of the pool's connections, and every query made inside its
// callback — however deep in the calls the callback makes — runs on it, as the callback's async context
// carries it; a transaction inside one is a savepoint. A query that fails throws a QueryError.
export default class Connection {
  readonly name: string;
  readonly config: ConnectionConfig;
  private readonly makeDriver: DriverFactory;
  private madeDriver: Driver | null = null;
  private readonly listeners = new Set<QueryListener>();
  private readonly transactions = new AsyncLocalStorage<TransactionFrame>();
  // A test's transaction (beginTestTransaction()): every query outside a transaction of its own runs in it.
  private pinned: TransactionFrame | null = null;

  constructor(name: string, config: ConnectionConfig, driver: DriverFactory = mysqlDriver) {
    this.name = name;
    this.config = config;
    this.makeDriver = driver;
  }

  // A query builder for the table (H9): `table("invoices")`, or with an alias, `table("invoices as i")`.
  table<TRef extends TableRef>(table: TRef): QueryBuilder<ScopeOf<TRef>, TableName<TRef>, Selectable<TableOf<TableName<TRef>>>> {
    return new QueryBuilder(this, emptyState(table));
  }

  // The schema builder for the connection (H12).
  schema(): SchemaBuilder {
    return new SchemaBuilder(this);
  }

  // The rows a query gives back: `select("select * from users where id = ?", [id])`.
  async select(sql: string, bindings: readonly Binding[] = []): Promise<Row[]> {
    const result = await this.run(sql, bindings);

    return "rows" in result ? [...result.rows] : [];
  }

  // The first row a query gives back, or null when it gives none.
  async selectOne(sql: string, bindings: readonly Binding[] = []): Promise<Row | null> {
    return (await this.select(sql, bindings))[0] ?? null;
  }

  // The one value a query gives back (`select count(*) from users`), or null when it gives no row. A query
  // giving more than one column is an error, as which is meant can't be told.
  async scalar(sql: string, bindings: readonly Binding[] = []): Promise<unknown> {
    const row = await this.selectOne(sql, bindings);

    if(!row)
      return null;

    const values = Object.values(row);

    if(values.length != 1)
      throw new Error(`scalar() reads one column, and the query gave ${values.length}: ${sql}`);

    return values[0];
  }

  // Runs an insert, giving back the id it made (0 when the table makes none) and how many rows it added.
  async insert(sql: string, bindings: readonly Binding[] = []): Promise<WriteResult> {
    return this.writeOf(await this.run(sql, bindings));
  }

  // Runs an update, giving back how many rows it matched.
  async update(sql: string, bindings: readonly Binding[] = []): Promise<number> {
    return this.writeOf(await this.run(sql, bindings)).affectedRows;
  }

  // Runs a delete, giving back how many rows it removed.
  async delete(sql: string, bindings: readonly Binding[] = []): Promise<number> {
    return this.writeOf(await this.run(sql, bindings)).affectedRows;
  }

  // Runs any other statement (`create table …`).
  async statement(sql: string, bindings: readonly Binding[] = []): Promise<void> {
    await this.run(sql, bindings);
  }

  // Runs the callback in a transaction, committing it when the callback's promise resolves and rolling it back
  // (and throwing again) when it rejects, giving back what the callback did. Inside a transaction already, it's
  // a savepoint, rolled back to on its own. A deadlock or a lock waited on too long runs the transaction again,
  // up to `attempts` times in all — the whole of it, so only the outer one does.
  async transaction<TResult>(callback: TransactionCallback<TResult>, attempts = 1): Promise<TResult> {
    if(!Number.isInteger(attempts) || attempts < 1)
      throw new RangeError(`A transaction's attempts must be a whole number from 1; it was ${attempts}.`);

    for(let attempt = 1; ; attempt++) {
      try {
        return await this.runTransaction(callback);
      } catch(error) {
        if(attempt >= attempts || this.transactionLevel() > 0 || !causedByConcurrency(error))
          throw error;
      }
    }
  }

  // Begins a transaction that stays open until commit() or rollback() ends it, as Laravel's `DB::beginTransaction()`, for what a callback doesn't suit: every query made after it — by the
  // code that called it and what that calls, in the same async context — runs in it. Inside one, a savepoint. It holds one of the pool's connections until it ends: always end it, in a
  // `finally` or a `catch`; `transaction()` does that itself, and is the better way when a callback will do.
  beginTransaction(): Promise<void> {
    const outer = this.current();

    if(outer?.nesting)
      return Promise.reject(new Error(`A transaction on "${this.name}" was started inside one while another inside it was running; wait for one to end before starting the next, as they'd share one connection.`));

    if(outer) {
      const level = outer.level + 1;
      const frame: TransactionFrame = { client: outer.client, level, ended: false, nesting: false, manual: true, parent: outer };

      outer.nesting = true;
      this.transactions.enterWith(frame);

      return this.control(outer.client, `savepoint trans${level}`).catch((error: unknown) => {
        frame.ended = true;
        outer.nesting = false;
        throw error;
      });
    }

    // The frame is made at once, in the caller's async context, so what follows the call is in it; its connection is on its way, and what's asked of it waits for it.
    const acquiring = this.begin();
    const client: DriverClient = {
      query: async (sql, bindings) => (await acquiring).query(sql, bindings),
      release: (destroy) => void acquiring.then((acquired) => acquired.release(destroy), () => {}),
    };
    const frame: TransactionFrame = { client, level: 1, ended: false, nesting: false, manual: true };

    this.transactions.enterWith(frame);

    return acquiring.then(() => {}, (error: unknown) => {
      frame.ended = true;
      throw error;
    });
  }

  // Commits the transaction beginTransaction() began (a savepoint is released); it ends, and what follows is in the one outside it, or none.
  async commit(): Promise<void> {
    const frame = this.manualFrame("commit");

    frame.ended = true;

    if(frame.parent) {
      try {
        await this.control(frame.client, `release savepoint trans${frame.level}`);
      } finally {
        frame.parent.nesting = false;
      }

      return;
    }

    try {
      await this.control(frame.client, "commit");
    } catch(error) {
      await this.rollBack(frame.client);
      throw error;
    }

    frame.client.release();
  }

  // Rolls back the transaction beginTransaction() began (to its savepoint, if it's one).
  async rollback(): Promise<void> {
    const frame = this.manualFrame("roll back");

    frame.ended = true;

    if(frame.parent) {
      try {
        await this.control(frame.client, `rollback to savepoint trans${frame.level}`);
      } finally {
        frame.parent.nesting = false;
      }

      return;
    }

    await this.rollBack(frame.client);
  }

  // How deep in transactions the code calling it is: 0 outside one, 1 in one, 2 in one nested in it, ….
  transactionLevel(): number {
    const transaction = this.current();

    return transaction && !transaction.ended ? transaction.level : 0;
  }

  // Calls the listener after each query that runs on the connection, with its SQL, bindings and time, as
  // Laravel's DB::listen() does; the transactions' own statements aren't given. Gives back what stops it.
  listen(listener: QueryListener): () => void {
    this.listeners.add(listener);

    return () => void this.listeners.delete(listener);
  }

  // Closes the pool's connections, once their queries are done. A query after makes a new pool.
  // Holds one of the pool's connections in a transaction, for a test (H14): every query the app makes runs in
  // it — in a request's handler too, whose async context isn't the test's — and a transaction it starts is a
  // savepoint, until rollBackTestTransaction() undoes it all. Laravel's RefreshDatabase, which PHP's one
  // connection makes simple.
  async beginTestTransaction() {
    if(this.pinned)
      throw new Error(`"${this.name}" is in a test's transaction already.`);

    this.pinned = { client: await this.begin(), level: 1, ended: false, nesting: false };
  }

  // Rolls the test's transaction back, and gives its connection back to the pool.
  async rollBackTestTransaction() {
    const pinned = this.pinned;

    if(!pinned)
      return;

    this.pinned = null;
    pinned.ended = true;
    await this.rollBack(pinned.client);
  }

  async disconnect() {
    const driver = this.madeDriver;

    this.madeDriver = null;
    await driver?.close();
  }

  private driver() {
    return this.madeDriver ??= this.makeDriver(this.config, this.name);
  }

  // Runs a query: on the connection of the transaction the caller is in, else on any of the pool's.
  private async run(sql: string, bindings: readonly Binding[]): Promise<DriverResult> {
    const transaction = this.current();

    if(transaction?.ended)
      throw new Error(`A query was made in a transaction on "${this.name}" after the transaction ended (by a `
        + `promise its callback didn't wait for?): ${sql}`);

    const started = performance.now();
    let result: DriverResult;

    try {
      result = await (transaction ? transaction.client : this.driver()).query(sql, bindings);
    } catch(error) {
      throw new QueryError(sql, bindings, error);
    }

    const time = Math.round((performance.now() - started) * 100) / 100;
    const event = { sql, bindings, time, connection: this.name };

    for(const listener of this.listeners)
      listener(event);

    return result;
  }

  private async runTransaction<TResult>(callback: TransactionCallback<TResult>): Promise<TResult> {
    const outer = this.current();

    if(outer && !outer.ended)
      return this.runSavepoint(outer, callback);

    const client = await this.begin();
    const transaction: TransactionFrame = { client, level: 1, ended: false, nesting: false };
    let result: TResult;

    try {
      result = await this.transactions.run(transaction, () => callback(this));
    } catch(error) {
      transaction.ended = true;
      await this.rollBack(client);
      throw error;
    }

    transaction.ended = true;

    try {
      await this.control(client, "commit");
    } catch(error) {
      await this.rollBack(client);
      throw error;
    }

    client.release();

    return result;
  }

  // Takes one of the pool's connections and starts a transaction on it.
  private async begin(): Promise<DriverClient> {
    let client: DriverClient;

    try {
      client = await this.driver().acquire();
    } catch(error) {
      throw new QueryError("start transaction", [], error);
    }

    try {
      await this.control(client, "start transaction");
    } catch(error) {
      client.release(true);
      throw error;
    }

    return client;
  }

  // Rolls back and gives the connection back to the pool, or, if rolling back fails, closes it, as what's
  // left of the transaction on it can't be known.
  private async rollBack(client: DriverClient) {
    try {
      await this.control(client, "rollback");
      client.release();
    } catch {
      client.release(true);
    }
  }

  private async runSavepoint<TResult>(outer: TransactionFrame, callback: TransactionCallback<TResult>): Promise<TResult> {
    if(outer.nesting)
      throw new Error(`A transaction on "${this.name}" was started inside one while another inside it was running; `
        + "wait for one to end before starting the next, as they'd share one connection.");

    const level = outer.level + 1;
    const savepoint = `trans${level}`;
    const transaction: TransactionFrame = { client: outer.client, level, ended: false, nesting: false };

    outer.nesting = true;

    try {
      await this.control(outer.client, `savepoint ${savepoint}`);
    } catch(error) {
      outer.nesting = false;
      throw error;
    }

    try {
      const result = await this.transactions.run(transaction, () => callback(this));

      transaction.ended = true;
      await this.control(outer.client, `release savepoint ${savepoint}`);

      return result;
    } catch(error) {
      // A deadlock has rolled the whole transaction back, savepoints with it, so rolling back to this one may
      // fail; the outer one, rolling back, settles it either way.
      if(!transaction.ended) {
        transaction.ended = true;
        await this.control(outer.client, `rollback to savepoint ${savepoint}`).catch(() => {});
      }

      throw error;
    } finally {
      outer.nesting = false;
    }
  }

  // The transaction the caller is in: its own async context's, else a test's. One that commit() or rollback() has ended is passed over for the one it was in.
  private current(): TransactionFrame | undefined {
    let frame = this.transactions.getStore();

    while(frame?.manual && frame.ended)
      frame = frame.parent;

    return frame ?? this.pinned ?? undefined;
  }

  // The transaction commit() or rollback() ends: the one beginTransaction() began.
  private manualFrame(what: string): TransactionFrame {
    const frame = this.current();

    if(!frame?.manual)
      throw new Error(`There's no transaction begun with beginTransaction() on "${this.name}" to ${what}.`);

    return frame;
  }

  // Runs one of a transaction's own statements, which listeners aren't given.
  private async control(client: DriverClient, sql: string) {
    try {
      await client.query(sql, []);
    } catch(error) {
      throw new QueryError(sql, [], error);
    }
  }

  private writeOf(result: DriverResult): WriteResult {
    return "write" in result ? result.write : { affectedRows: 0, insertId: 0 };
  }
}
