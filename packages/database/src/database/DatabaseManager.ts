import type { Binding, DatabaseConfig, DriverFactory, QueryListener, Row, TransactionCallback, WriteResult } from "#database";
import Connection from "#database/Connection";
import type { ScopeOf, Selectable, TableName, TableOf, TableRef } from "#query";
import type QueryBuilder from "#query/QueryBuilder";
import { databaseConfigOf, names } from "#internal/database";
import { mysqlDriver } from "#internal/mysql";

// The app's database connections (H9), as Laravel's DatabaseManager, which the DB facade stands for: each
// configured connection, made when it's first asked for and kept, and the default one's queries and
// transactions, so `db.select(…)` is `db.connection().select(…)`.
export default class DatabaseManager {
  readonly config: DatabaseConfig;
  private readonly makeDriver: DriverFactory;
  private readonly connections = new Map<string, Connection>();
  private readonly listeners = new Set<QueryListener>();
  private defaultName: string;

  // Takes the configuration as config/database.ts gives it, checking it, and how a connection's driver is
  // made: mysql2's, unless it's given another.
  constructor(config: DatabaseConfig, options: { driver?: DriverFactory } = {}) {
    this.config = databaseConfigOf(config);
    this.makeDriver = options.driver ?? mysqlDriver;
    this.defaultName = this.config.default;
  }

  // The connection used when none is named: the configuration's default, unless another has been set.
  get defaultConnection(): string {
    return this.defaultName;
  }

  // Makes another connection the one used when none is named, as `migrate --database=…` does for its
  // migrations' Schema and DB.
  setDefaultConnection(name: string) {
    if(!(name in this.config.connections))
      throw new Error(`There's no database connection named "${name}"; there's ${names(this.config)}.`);

    this.defaultName = name;
  }

  // The connection of that name, the default one unless one is named.
  connection(name: string = this.defaultName): Connection {
    const made = this.connections.get(name);

    if(made)
      return made;

    const settings = this.config.connections[name];

    if(!settings)
      throw new Error(`There's no database connection named "${name}"; there's ${names(this.config)}.`);

    const connection = new Connection(name, settings, this.makeDriver);

    connection.listen((event) => {
      for(const listener of this.listeners)
        listener(event);
    });
    this.connections.set(name, connection);

    return connection;
  }

  table<TRef extends TableRef>(table: TRef): QueryBuilder<ScopeOf<TRef>, TableName<TRef>, Selectable<TableOf<TableName<TRef>>>> {
    return this.connection().table(table);
  }

  select(sql: string, bindings?: readonly Binding[]): Promise<Row[]> {
    return this.connection().select(sql, bindings);
  }

  selectOne(sql: string, bindings?: readonly Binding[]): Promise<Row | null> {
    return this.connection().selectOne(sql, bindings);
  }

  scalar(sql: string, bindings?: readonly Binding[]): Promise<unknown> {
    return this.connection().scalar(sql, bindings);
  }

  insert(sql: string, bindings?: readonly Binding[]): Promise<WriteResult> {
    return this.connection().insert(sql, bindings);
  }

  update(sql: string, bindings?: readonly Binding[]): Promise<number> {
    return this.connection().update(sql, bindings);
  }

  delete(sql: string, bindings?: readonly Binding[]): Promise<number> {
    return this.connection().delete(sql, bindings);
  }

  statement(sql: string, bindings?: readonly Binding[]): Promise<void> {
    return this.connection().statement(sql, bindings);
  }

  transaction<TResult>(callback: TransactionCallback<TResult>, attempts?: number): Promise<TResult> {
    return this.connection().transaction(callback, attempts);
  }

  beginTransaction(): Promise<void> {
    return this.connection().beginTransaction();
  }

  commit(): Promise<void> {
    return this.connection().commit();
  }

  rollback(): Promise<void> {
    return this.connection().rollback();
  }

  transactionLevel(): number {
    return this.connection().transactionLevel();
  }

  // Calls the listener after each query on any of the connections, those made later too. Gives back what
  // stops it.
  listen(listener: QueryListener): () => void {
    this.listeners.add(listener);

    return () => void this.listeners.delete(listener);
  }

  // Closes the named connection's pool, or every connection's when none is named; the app does so as it
  // stops (DatabaseServiceProvider).
  async disconnect(name?: string) {
    const connections = name === undefined ? [...this.connections.values()] : [this.connections.get(name)];

    await Promise.all(connections.map((connection) => connection?.disconnect()));
  }
}
