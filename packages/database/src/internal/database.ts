import type { Application } from "@coven-js/foundation";
import type { ConnectionConfig, DatabaseConfig, DriverClient } from "#database";
import DatabaseManager from "#database/DatabaseManager";

// The app the DB facade queries through: the last to register DatabaseServiceProvider (H9), as the Route
// facade's is (H3).
let facadeApp: Application | null = null;

export function setDatabaseApplication(app: Application) {
  facadeApp = app;
}

export function databaseApplication() {
  if(!facadeApp)
    throw new Error("DB has no app to query through: register DatabaseServiceProvider with the app first.");

  return facadeApp;
}

// The database configuration from what `config("database")` gave, checked as it's read, since a config file
// is only JavaScript by the time it's loaded: `default` names one of `connections`, and each connection says
// its driver, where it is and who it connects as. A port may be a string of digits, as the environment gives.
export function databaseConfigOf(value: unknown): DatabaseConfig {
  if(!isRecord(value))
    throw new Error("The database configuration is missing: add config/database.ts, exporting its connections.");

  const { default: name, connections } = value;

  if(!isRecord(connections))
    throw new Error("The database configuration's connections must be an object of each connection's settings.");

  const checked: Record<string, ConnectionConfig> = {};

  for(const [key, settings] of Object.entries(connections))
    checked[key] = connectionConfigOf(key, settings);

  if(typeof name != "string" || !(name in checked))
    throw new Error(`The database configuration's default must name one of its connections `
      + `(${names({ connections: checked })}).`);

  return { default: name, connections: checked };
}

function connectionConfigOf(key: string, value: unknown): ConnectionConfig {
  const at = `The database configuration's connections.${key}`;

  if(!isRecord(value))
    throw new Error(`${at} must be an object of the connection's settings.`);

  const { driver, host, port, database, username, password, charset, pool } = value;
  const portNumber = typeof port == "string" && /^\d+$/.test(port) ? Number(port) : port;

  if(driver !== "mysql")
    throw new Error(`${at}.driver must be "mysql", the one driver there is for now; it's ${describe(driver)}.`);

  if(typeof host != "string" || !host)
    throw new Error(`${at}.host must be the database server's host; it's ${describe(host)}.`);

  if(typeof portNumber != "number" || !Number.isInteger(portNumber) || portNumber < 1 || portNumber > 65535)
    throw new Error(`${at}.port must be a port number; it's ${describe(port)}.`);

  if(typeof database != "string" || !database)
    throw new Error(`${at}.database must be the database's name; it's ${describe(database)}.`);

  if(typeof username != "string")
    throw new Error(`${at}.username must be a string; it's ${describe(username)}.`);

  if(typeof password != "string")
    throw new Error(`${at}.password must be a string (an empty one for none).`);

  if(charset !== undefined && (typeof charset != "string" || !charset))
    throw new Error(`${at}.charset must be a character set's or collation's name; it's ${describe(charset)}.`);

  if(pool !== undefined && (typeof pool != "number" || !Number.isInteger(pool) || pool < 1))
    throw new Error(`${at}.pool must be how many connections its pool keeps at most; it's ${describe(pool)}.`);

  return {
    driver,
    host,
    port: portNumber,
    database,
    username,
    password,
    ...charset === undefined ? {} : { charset },
    ...pool === undefined ? {} : { pool },
  };
}

// Whether the error is one a transaction can be run again after (H9): a deadlock, which MySQL ends by rolling
// the whole transaction back, or a lock it waited for too long.
export function causedByConcurrency(error: unknown) {
  const errno = isRecord(error) ? error["errno"] : null;

  return errno == 1213 || errno == 1205;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value == "object" && value !== null && !Array.isArray(value);
}

export function hasCode(error: unknown): error is { code: string } {
  return isRecord(error) && typeof error["code"] == "string";
}

export function hasErrno(error: unknown): error is { errno: number } {
  return isRecord(error) && typeof error["errno"] == "number";
}

// The names of the configuration's connections, for an error.
export function names(config: Pick<DatabaseConfig, "connections">) {
  return Object.keys(config.connections).join(", ") || "none";
}

function describe(value: unknown) {
  return value === undefined ? "missing" : JSON.stringify(value) ?? String(value);
}

// A transaction running on a connection (H9): the pool connection it holds, how deep it is (1 for the outer
// one, 2 for one nested in it, …), whether it has ended, and whether one nested in it is running.
export interface TransactionFrame {
  readonly client: DriverClient;
  readonly level: number;
  ended: boolean;
  nesting: boolean;
  // One begun with beginTransaction() (H50), which commit() or rollback() ends, and the transaction it's a savepoint in, if it is.
  readonly manual?: boolean;
  readonly parent?: TransactionFrame;
}

export function manager() {
  return databaseApplication().make(DatabaseManager);
}
