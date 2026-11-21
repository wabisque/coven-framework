import type Connection from "#database/Connection";
import Blueprint from "#schema/Blueprint";
import { wrap } from "#internal/grammar";
import { compileBlueprint, compileDrop } from "#internal/schema";

// The schema builder (H12), as Laravel's: tables created, changed and dropped on a connection, and what
// there is asked about. The Schema facade is the default connection's.
export default class SchemaBuilder {
  readonly connection: Connection;

  constructor(connection: Connection) {
    this.connection = connection;
  }

  // Creates the table the callback defines.
  async create(table: string, define: (table: Blueprint) => void): Promise<void> {
    await this.build(new Blueprint(table, true), define);
  }

  // Changes the table as the callback says: columns added, changed (`.change()`), renamed or dropped, indexes
  // and keys added or dropped.
  async table(table: string, define: (table: Blueprint) => void): Promise<void> {
    await this.build(new Blueprint(table, false), define);
  }

  async drop(table: string): Promise<void> {
    await this.connection.statement(compileDrop(table, false));
  }

  async dropIfExists(table: string): Promise<void> {
    await this.connection.statement(compileDrop(table, true));
  }

  async rename(from: string, to: string): Promise<void> {
    await this.connection.statement(`rename table ${wrap(from)} to ${wrap(to)}`);
  }

  async hasTable(table: string): Promise<boolean> {
    return (await this.getTables()).includes(table);
  }

  async hasColumn(table: string, column: string): Promise<boolean> {
    return (await this.getColumnListing(table)).some((name) => name.toLowerCase() == column.toLowerCase());
  }

  async hasColumns(table: string, columns: readonly string[]): Promise<boolean> {
    const listing = (await this.getColumnListing(table)).map((name) => name.toLowerCase());

    return columns.every((column) => listing.includes(column.toLowerCase()));
  }

  // The table's columns, in order.
  async getColumnListing(table: string): Promise<string[]> {
    const rows = await this.connection.select("select column_name as `name` from information_schema.columns "
      + "where table_schema = database() and table_name = ? order by ordinal_position", [table]);

    return rows.map((row) => String(row["name"]));
  }

  // The database's tables (not its views).
  async getTables(): Promise<string[]> {
    const rows = await this.connection.select("select table_name as `name` from information_schema.tables "
      + "where table_schema = database() and table_type = 'BASE TABLE' order by table_name");

    return rows.map((row) => String(row["name"]));
  }

  // Drops every table, for migrate:fresh: in one statement, which MySQL lets drop tables whose foreign keys
  // reference each other.
  async dropAllTables(): Promise<void> {
    const tables = await this.getTables();

    if(tables.length)
      await this.connection.statement(`drop table ${tables.map(wrap).join(", ")}`);
  }

  private async build(blueprint: Blueprint, define: (table: Blueprint) => void) {
    define(blueprint);

    for(const statement of compileBlueprint(blueprint))
      await this.connection.statement(statement);
  }
}
