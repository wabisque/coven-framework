import DatabaseManager from "#database/DatabaseManager";
import type { TriggerEvent, TriggerOrder, ViewOptions, ViewQuery } from "#schema";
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

  static createView(name: string, query: ViewQuery, options?: ViewOptions): Promise<void> {
    return Schema.connection().createView(name, query, options);
  }

  static createOrReplaceView(name: string, query: ViewQuery, options?: ViewOptions): Promise<void> {
    return Schema.connection().createOrReplaceView(name, query, options);
  }

  static dropView(name: string): Promise<void> {
    return Schema.connection().dropView(name);
  }

  static dropViewIfExists(name: string): Promise<void> {
    return Schema.connection().dropViewIfExists(name);
  }

  static hasView(name: string): Promise<boolean> {
    return Schema.connection().hasView(name);
  }

  static getViews(): Promise<string[]> {
    return Schema.connection().getViews();
  }

  static createTrigger(name: string, table: string, event: TriggerEvent, body: string | readonly string[], order?: TriggerOrder): Promise<void> {
    return Schema.connection().createTrigger(name, table, event, body, order);
  }

  static dropTrigger(name: string): Promise<void> {
    return Schema.connection().dropTrigger(name);
  }

  static dropTriggerIfExists(name: string): Promise<void> {
    return Schema.connection().dropTriggerIfExists(name);
  }

  static hasTrigger(name: string): Promise<boolean> {
    return Schema.connection().hasTrigger(name);
  }

  static getTriggers(): Promise<string[]> {
    return Schema.connection().getTriggers();
  }

  static dropAllTables(): Promise<void> {
    return Schema.connection().dropAllTables();
  }
}
