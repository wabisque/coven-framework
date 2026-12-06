import type { Binding, QueryListener, Row, TransactionCallback, WriteResult } from "#database";
import type Connection from "#database/Connection";
import type { ScopeOf, Selectable, TableName, TableOf, TableRef } from "#query";
import Expression from "#query/Expression";
import type QueryBuilder from "#query/QueryBuilder";
import { manager } from "#internal/database";

// The DB facade (H9), as Laravel's: the database manager of the app that last registered
// DatabaseServiceProvider, so `await DB.select("select * from users where id = ?", [id])` needs nothing handed
// to it, and `DB.connection("reporting")` names another connection.
export default class DB {
  static connection(name?: string): Connection {
    return manager().connection(name);
  }

  // A query builder for the table on the default connection: `DB.table("invoices").where(…).get()`.
  static table<TRef extends TableRef>(table: TRef): QueryBuilder<ScopeOf<TRef>, TableName<TRef>, Selectable<TableOf<TableName<TRef>>>> {
    return manager().table(table);
  }

  // SQL a query builder takes as it is: `update({ sent_at: DB.raw("now()") })`.
  static raw(sql: string, bindings: readonly Binding[] = []): Expression {
    return new Expression(sql, bindings);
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

  // A transaction that stays open until commit() or rollback() ends it, as Laravel's: see Connection.beginTransaction().
  static beginTransaction(): Promise<void> {
    return manager().beginTransaction();
  }

  static commit(): Promise<void> {
    return manager().commit();
  }

  static rollback(): Promise<void> {
    return manager().rollback();
  }

  // Laravel's spelling of rollback().
  static rollBack(): Promise<void> {
    return manager().rollback();
  }

  static transactionLevel(): number {
    return manager().transactionLevel();
  }

  static listen(listener: QueryListener): () => void {
    return manager().listen(listener);
  }
}

