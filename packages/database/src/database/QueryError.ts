import type { Binding } from "#database";
import { hasCode, hasErrno } from "#internal/database";

// A query the database refused, or whose answer couldn't be read (H9), as Laravel's QueryException: the
// database's message with the SQL after it, the database's code (`ER_DUP_ENTRY`) and number when it gave them,
// and the SQL and bindings. The bindings aren't put in the message, as they may hold what shouldn't be logged.
export default class QueryError extends Error {
  override name = "QueryError";
  readonly sql: string;
  readonly bindings: readonly Binding[];
  readonly code: string | null;
  readonly errno: number | null;

  constructor(sql: string, bindings: readonly Binding[], cause: unknown) {
    super(`${cause instanceof Error ? cause.message : String(cause)} (SQL: ${sql})`, { cause });
    this.sql = sql;
    this.bindings = bindings;
    this.code = hasCode(cause) ? cause.code : null;
    this.errno = hasErrno(cause) ? cause.errno : null;
  }
}
