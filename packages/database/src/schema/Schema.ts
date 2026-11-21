import DatabaseManager from "#database/DatabaseManager";
import type Blueprint from "#schema/Blueprint";
import type SchemaBuilder from "#schema/SchemaBuilder";
import { databaseApplication } from "#internal/database";

// The Schema facade (H12), as Laravel's: the schema builder of the default connection of the app that last
// registered DatabaseServiceProvider — what migrations use.
export default class Schema {
  static connection(name?: string): SchemaBuilder {
    return databaseApplication().make(DatabaseManager).connection(name).schema();
  }

  static create(table: string, define: (table: Blueprint) => void): Promise<void> {
    return Schema.connection().create(table, define);
  }

  static table(table: string, define: (table: Blueprint) => void): Promise<void> {
    return Schema.connection().table(table, define);
  }

  static drop(table: string): Promise<void> {
    return Schema.connection().drop(table);
  }

  static dropIfExists(table: string): Promise<void> {
    return Schema.connection().dropIfExists(table);
  }

  static rename(from: string, to: string): Promise<void> {
    return Schema.connection().rename(from, to);
  }

  static hasTable(table: string): Promise<boolean> {
    return Schema.connection().hasTable(table);
  }

  static hasColumn(table: string, column: string): Promise<boolean> {
    return Schema.connection().hasColumn(table, column);
  }

  static hasColumns(table: string, columns: readonly string[]): Promise<boolean> {
    return Schema.connection().hasColumns(table, columns);
  }

  static getColumnListing(table: string): Promise<string[]> {
    return Schema.connection().getColumnListing(table);
  }

  static getTables(): Promise<string[]> {
    return Schema.connection().getTables();
  }

  static dropAllTables(): Promise<void> {
    return Schema.connection().dropAllTables();
  }
}
