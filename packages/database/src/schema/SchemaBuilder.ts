import type Connection from "#database/Connection";
import Blueprint from "#schema/Blueprint";
import { wrap } from "#internal/grammar";
import type { TriggerEvent, TriggerOrder, ViewOptions, ViewQuery } from "#schema";
import Expression from "#query/Expression";
import { compileBlueprint, compileDrop, compileDropTrigger, compileDropView, compileTrigger, compileView } from "#internal/schema";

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

  // ---------- Views (H57) ----------

  // Creates a view of a query: SQL, a query builder's query (`DB.table("students").where("status", "active")`, a model's `query()`), or `DB.raw(…)`. A view has no
  // placeholders, so the values the query was built with are written into it; `columns` names its columns, `check` keeps what's written through it within it.
  async createView(name: string, query: ViewQuery, options: ViewOptions = {}): Promise<void> {
    await this.makeView(name, query, options, false);
  }

  // Creates a view, or changes one of that name to this query — what a migration that changes a view wants.
  async createOrReplaceView(name: string, query: ViewQuery, options: ViewOptions = {}): Promise<void> {
    await this.makeView(name, query, options, true);
  }

  async dropView(name: string): Promise<void> {
    await this.connection.statement(compileDropView(name, false));
  }

  async dropViewIfExists(name: string): Promise<void> {
    await this.connection.statement(compileDropView(name, true));
  }

  async hasView(name: string): Promise<boolean> {
    return (await this.getViews()).includes(name);
  }

  // The database's views.
  async getViews(): Promise<string[]> {
    const rows = await this.connection.select("select table_name as `name` from information_schema.views "
      + "where table_schema = database() order by table_name");

    return rows.map((row) => String(row["name"]));
  }

  // ---------- Triggers (H57) ----------

  // Creates a trigger of a table, run for each row `before` or `after` an insert, update or delete (`"after update"`): its body is one SQL statement, or several as
  // a list (written in a `begin … end`), reading the row as `NEW.column` and `OLD.column`. What it does runs inside the database whoever writes — the app's models,
  // a query, another tool — which is why it's for what must always hold (an audit, a total), not for what the app should decide. A trigger's name is the database's, not
  // the table's; `follows` or `precedes` orders it among a table's others of the same event.
  async createTrigger(name: string, table: string, event: TriggerEvent, body: string | readonly string[], order: TriggerOrder = {}): Promise<void> {
    await this.connection.statement(compileTrigger(name, table, event, body, order));
  }

  async dropTrigger(name: string): Promise<void> {
    await this.connection.statement(compileDropTrigger(name, false));
  }

  async dropTriggerIfExists(name: string): Promise<void> {
    await this.connection.statement(compileDropTrigger(name, true));
  }

  async hasTrigger(name: string): Promise<boolean> {
    return (await this.getTriggers()).includes(name);
  }

  // The database's triggers.
  async getTriggers(): Promise<string[]> {
    const rows = await this.connection.select("select trigger_name as `name` from information_schema.triggers "
      + "where trigger_schema = database() order by trigger_name");

    return rows.map((row) => String(row["name"]));
  }

  // Drops every view and then every table, for migrate:fresh: the tables in one statement, which MySQL lets drop tables whose foreign keys
  // reference each other. Triggers go with their tables.
  async dropAllTables(): Promise<void> {
    const views = await this.getViews();

    if(views.length)
      await this.connection.statement(`drop view ${views.map(wrap).join(", ")}`);

    const tables = await this.getTables();

    if(tables.length)
      await this.connection.statement(`drop table ${tables.map(wrap).join(", ")}`);
  }

  private async makeView(name: string, query: ViewQuery, options: ViewOptions, replace: boolean) {
    const source = typeof query == "string" ? { sql: query, bindings: [] } : query instanceof Expression ? query : query.toSql();

    await this.connection.statement(compileView(name, source.sql, source.bindings, options, replace));
  }

  private async build(blueprint: Blueprint, define: (table: Blueprint) => void) {
    define(blueprint);

    for(const statement of compileBlueprint(blueprint))
      await this.connection.statement(statement);
  }
}
