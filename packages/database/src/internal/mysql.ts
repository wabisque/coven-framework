import type { FieldPacket, PoolConnection, QueryResult, QueryValues, TypeCast } from "mysql2/promise";
import { createPool } from "mysql2/promise";
import type { Binding, ConnectionConfig, Driver, DriverClient, DriverResult, Row } from "#database";
import { isRecord } from "#internal/database";

// The MySQL driver (H9), over a mysql2 pool. Queries are sent as text with their `?`s filled in by mysql2,
// escaped, so an array binding is a list (`in (?)`). Each connection's session runs in UTC, as a Date bound is
// written in, and dates and times come back as the strings the database holds. A BIGINT comes back as a
// number, being what money is kept in (minor units), and a query fails rather than give one that isn't a safe
// integer; a DECIMAL stays a string.
export function mysqlDriver(config: ConnectionConfig): Driver {
  const pool = createPool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.username,
    password: config.password,
    ...config.charset === undefined ? {} : { charset: config.charset },
    connectionLimit: config.pool ?? 10,
    timezone: "Z",
    dateStrings: true,
    supportBigNumbers: true,
    typeCast,
  });
  // The pool's connections whose session has been put in UTC.
  const prepared = new WeakSet<object>();
  let ending: Promise<void> | null = null;

  async function connect() {
    const connection = await pool.getConnection();

    if(prepared.has(connection.connection))
      return connection;

    try {
      await connection.query("set time_zone = '+00:00'");
      prepared.add(connection.connection);

      return connection;
    } catch(error) {
      connection.destroy();
      throw error;
    }
  }

  return {
    async query(sql, bindings) {
      const connection = await connect();

      try {
        return await run(connection, sql, bindings);
      } finally {
        connection.release();
      }
    },

    async acquire(): Promise<DriverClient> {
      const connection = await connect();

      return {
        query: (sql, bindings) => run(connection, sql, bindings),
        release: (destroy = false) => destroy ? connection.destroy() : connection.release(),
      };
    },

    // Ends the pool, once, as a second end() would throw.
    close: () => ending ??= pool.end(),
  };
}

async function run(connection: PoolConnection, sql: string, bindings: readonly Binding[]): Promise<DriverResult> {
  const [result, fields] = await connection.query(sql, bindings.map(valueOf));

  return resultOf(result, fields);
}

// What mysql2 gave, as a driver gives it: a SELECT's rows, or what a write changed.
function resultOf(result: QueryResult, fields: readonly FieldPacket[] | undefined): DriverResult {
  if(!Array.isArray(result)) {
    // mysql2 gives an id past Number.MAX_SAFE_INTEGER as a string.
    const insertId = Number(result.insertId);

    if(!Number.isSafeInteger(insertId))
      throw new RangeError(`The insert made the id ${result.insertId}, past what a number holds exactly.`);

    return { write: { affectedRows: result.affectedRows, insertId } };
  }

  // The BIGINT columns, whose values typeCast may have marked as past what a number holds.
  const integers = (fields ?? []).filter((field) => (field.columnType ?? field.type) == LONGLONG)
    .map((field) => field.name);
  const rows: Row[] = [];

  for(const item of result) {
    if(!isRow(item))
      continue;

    for(const column of integers) {
      const value = item[column];
      const text = typeof value == "object" && value !== null ? unsafeIntegers.get(value) : undefined;

      if(text !== undefined)
        throw new RangeError(`${column} is ${text}, which is past what a number holds exactly; read it as a string `
          + `(cast(${column} as char)).`);
    }

    rows.push(item);
  }

  return { rows };
}

function isRow(value: unknown): value is Row {
  return isRecord(value) && !("affectedRows" in value && "fieldCount" in value);
}

// A binding as mysql2 escapes it: the same, but a list's values each made so, and a Uint8Array a Buffer of the
// same bytes (mysql2 writes a Buffer as a hex literal).
function valueOf(binding: Binding): QueryValues {
  if(isList(binding))
    return binding.map(valueOf);

  if(binding instanceof Uint8Array && !Buffer.isBuffer(binding))
    return Buffer.from(binding.buffer, binding.byteOffset, binding.byteLength);

  return binding;
}

function isList(binding: Binding): binding is readonly Binding[] {
  return Array.isArray(binding);
}

// mysql2's number for a BIGINT column.
const LONGLONG = 8;

// The BIGINTs read past Number.MAX_SAFE_INTEGER, each marked by an object standing in for it, with its digits.
// typeCast can't throw for one, as mysql2 would close the connection (and a transaction on it) for the error.
const unsafeIntegers = new WeakMap<object, string>();

// Reads a BIGINT as a number, or, past what a number holds exactly, as a mark resultOf() fails the query for;
// the rest as mysql2 does.
const typeCast: TypeCast = (field, next) => {
  if(field.type != "LONGLONG")
    return next();

  const text = field.string();

  if(text === null)
    return null;

  const value = Number(text);

  if(Number.isSafeInteger(value))
    return value;

  const mark = {};

  unsafeIntegers.set(mark, text);

  return mark;
};
