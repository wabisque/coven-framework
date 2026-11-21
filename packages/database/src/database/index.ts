import type Connection from "#database/Connection";

export { default as Connection } from "#database/Connection";
export { default as DatabaseManager } from "#database/DatabaseManager";
export { default as DatabaseServiceProvider } from "#database/DatabaseServiceProvider";
export { default as DB } from "#database/DB";
export { default as QueryError } from "#database/QueryError";

// A row as a raw query gives it back: its columns by name. The query builder (step 2) types rows by the
// tables an app declares.
export type Row = Readonly<Record<string, unknown>>;

// What a `?` in SQL is bound to. An array stands for a list (`where id in (?)`); a boolean is 1 or 0.
export type Binding = string | number | bigint | boolean | null | Date | Uint8Array | readonly Binding[];

// What a statement that writes gives back: how many rows it changed, and the id an insert made (0 when
// there's none).
export interface WriteResult {
  readonly affectedRows: number;
  readonly insertId: number;
}

// A query that ran, for listen(): its SQL, bindings, the milliseconds it took, and its connection's name.
export interface QueryEvent {
  readonly sql: string;
  readonly bindings: readonly Binding[];
  readonly time: number;
  readonly connection: string;
}

export type QueryListener = (event: QueryEvent) => void;

// What runs in a transaction, handed its connection; what it gives back, the transaction does.
export type TransactionCallback<TResult> = (connection: Connection) => TResult | Promise<TResult>;

// The app's `config/database.ts` (H6, H9), as Laravel's config/database.php: the connection used unless
// another is named, and each connection's settings.
export interface DatabaseConfig {
  readonly default: string;
  readonly connections: Readonly<Record<string, ConnectionConfig>>;
}

// A connection's settings. MySQL now; PostgreSQL later (H0).
export interface ConnectionConfig {
  readonly driver: "mysql";
  readonly host: string;
  readonly port: number;
  readonly database: string;
  readonly username: string;
  readonly password: string;
  // utf8mb4 unless said.
  readonly charset?: string;
  // How many connections its pool keeps at most; 10 unless said.
  readonly pool?: number;
}

// Makes a connection's driver from its settings; mysqlDriver unless a DatabaseManager is given another (a test's
// fake, say).
export type DriverFactory = (config: ConnectionConfig, name: string) => Driver;

// What a database driver gives a Connection: queries on its pool, a connection of the pool's for a
// transaction, and closing it all. Each driver (mysql2's now) makes one.
export interface Driver {
  query(sql: string, bindings: readonly Binding[]): Promise<DriverResult>;
  acquire(): Promise<DriverClient>;
  close(): Promise<void>;
}

// One of a pool's connections, held for a transaction: queries on it, and giving it back (destroying it, if
// it can't be trusted any more).
export interface DriverClient {
  query(sql: string, bindings: readonly Binding[]): Promise<DriverResult>;
  release(destroy?: boolean): void;
}

// What a query gave back: rows, or what a write changed.
export type DriverResult = { readonly rows: readonly Row[] } | { readonly write: WriteResult };
