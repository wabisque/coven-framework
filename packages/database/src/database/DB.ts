import type { Binding, QueryListener, Row, TransactionCallback, WriteResult } from "#database";
import type Connection from "#database/Connection";
import DatabaseManager from "#database/DatabaseManager";
import { databaseApplication } from "#internal/database";

// The DB facade (H9), as Laravel's: the database manager of the app that last registered
// DatabaseServiceProvider, so `await DB.select("select * from users where id = ?", [id])` needs nothing handed
// to it, and `DB.connection("reporting")` names another connection.
export default class DB {
  static connection(name?: string): Connection {
    return manager().connection(name);
  }

  static select(sql: string, bindings?: readonly Binding[]): Promise<Row[]> {
    return manager().select(sql, bindings);
  }

  static selectOne(sql: string, bindings?: readonly Binding[]): Promise<Row | null> {
    return manager().selectOne(sql, bindings);
  }

  static scalar(sql: string, bindings?: readonly Binding[]): Promise<unknown> {
    return manager().scalar(sql, bindings);
  }

  static insert(sql: string, bindings?: readonly Binding[]): Promise<WriteResult> {
    return manager().insert(sql, bindings);
  }

  static update(sql: string, bindings?: readonly Binding[]): Promise<number> {
    return manager().update(sql, bindings);
  }

  static delete(sql: string, bindings?: readonly Binding[]): Promise<number> {
    return manager().delete(sql, bindings);
  }

  static statement(sql: string, bindings?: readonly Binding[]): Promise<void> {
    return manager().statement(sql, bindings);
  }

  static transaction<TResult>(callback: TransactionCallback<TResult>, attempts?: number): Promise<TResult> {
    return manager().transaction(callback, attempts);
  }

  static transactionLevel(): number {
    return manager().transactionLevel();
  }

  static listen(listener: QueryListener): () => void {
    return manager().listen(listener);
  }
}

function manager() {
  return databaseApplication().make(DatabaseManager);
}
