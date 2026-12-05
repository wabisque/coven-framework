import type Expression from "#query/Expression";
import type { BlueprintCommand, ColumnType } from "#schema";
import ColumnDefinition from "#schema/ColumnDefinition";
import ForeignIdColumnDefinition from "#schema/ForeignIdColumnDefinition";
import ForeignKeyDefinition from "#schema/ForeignKeyDefinition";
import { columnsOf, foreignKeyAttributes, indexName } from "#internal/schema";

// A table's definition, or what's changed in one (H12), as Laravel's Blueprint: what Schema.create() and
// Schema.table() hand their callback —
//
//   await Schema.create("invoices", (table) => {
//     table.id();
//     table.string("number", 20).unique();
//     table.foreignId("contact_id").constrained().cascadeOnDelete();
//     table.bigInteger("total");
//     table.timestamps();
//   });
//
// It only collects; the schema builder has its grammar write the SQL.
export default class Blueprint {
  readonly table: string;
  // Whether it creates the table (Schema.create()), or changes it (Schema.table()).
  readonly creating: boolean;
  readonly columns: ColumnDefinition[] = [];
  readonly commands: BlueprintCommand[] = [];
  readonly foreignKeys: ForeignKeyDefinition[] = [];
  // The table's storage engine, character set, collation and comment, when it's created.
  engine: string | null = null;
  charset: string | null = null;
  collation: string | null = null;
  comment: string | null = null;

  constructor(table: string, creating: boolean) {
    this.table = table;
    this.creating = creating;
  }

  // ---------- Keys ----------

  // An auto-incrementing unsigned BIGINT primary key, `id` unless named.
  id(name = "id"): ColumnDefinition {
    return this.bigIncrements(name);
  }

  bigIncrements(name: string): ColumnDefinition {
    return this.add(name, "bigInteger", { unsigned: true, autoIncrement: true });
  }

  increments(name: string): ColumnDefinition {
    return this.add(name, "integer", { unsigned: true, autoIncrement: true });
  }

  // An unsigned BIGINT for a key of another table's, which constrained() makes a foreign key.
  foreignId(name: string): ForeignIdColumnDefinition {
    const column = new ForeignIdColumnDefinition(this.table, name, (key) => this.foreignKeys.push(key));

    this.columns.push(column);

    return column;
  }

  // A UUID column for a key of another table's whose key is a UUID, which constrained() makes a foreign key (H37).
  foreignUuid(name: string): ForeignIdColumnDefinition {
    const column = new ForeignIdColumnDefinition(this.table, name, (key) => this.foreignKeys.push(key), "uuid");

    this.columns.push(column);

    return column;
  }

  // The same for a ULID.
  foreignUlid(name: string): ForeignIdColumnDefinition {
    const column = new ForeignIdColumnDefinition(this.table, name, (key) => this.foreignKeys.push(key), "ulid");

    this.columns.push(column);

    return column;
  }

  // ---------- Numbers ----------

  bigInteger(name: string): ColumnDefinition {
    return this.add(name, "bigInteger");
  }

  integer(name: string): ColumnDefinition {
    return this.add(name, "integer");
  }

  mediumInteger(name: string): ColumnDefinition {
    return this.add(name, "mediumInteger");
  }

  smallInteger(name: string): ColumnDefinition {
    return this.add(name, "smallInteger");
  }

  tinyInteger(name: string): ColumnDefinition {
    return this.add(name, "tinyInteger");
  }

  unsignedBigInteger(name: string): ColumnDefinition {
    return this.add(name, "bigInteger", { unsigned: true });
  }

  unsignedInteger(name: string): ColumnDefinition {
    return this.add(name, "integer", { unsigned: true });
  }

  unsignedSmallInteger(name: string): ColumnDefinition {
    return this.add(name, "smallInteger", { unsigned: true });
  }

  unsignedTinyInteger(name: string): ColumnDefinition {
    return this.add(name, "tinyInteger", { unsigned: true });
  }

  // A TINYINT(1), which reads back as 0 or 1.
  boolean(name: string): ColumnDefinition {
    return this.add(name, "boolean");
  }

  // Exact: `total` digits, `places` of them after the point. Read back as a string.
  decimal(name: string, total = 8, places = 2): ColumnDefinition {
    return this.add(name, "decimal", { precision: total, scale: places });
  }

  float(name: string, precision = 53): ColumnDefinition {
    return this.add(name, "float", { precision });
  }

  double(name: string): ColumnDefinition {
    return this.add(name, "double");
  }

  // ---------- Text ----------

  string(name: string, length = 255): ColumnDefinition {
    return this.add(name, "string", { length });
  }

  char(name: string, length = 255): ColumnDefinition {
    return this.add(name, "char", { length });
  }

  tinyText(name: string): ColumnDefinition {
    return this.add(name, "tinyText");
  }

  text(name: string): ColumnDefinition {
    return this.add(name, "text");
  }

  mediumText(name: string): ColumnDefinition {
    return this.add(name, "mediumText");
  }

  longText(name: string): ColumnDefinition {
    return this.add(name, "longText");
  }

  enum(name: string, values: readonly string[]): ColumnDefinition {
    return this.add(name, "enum", { values: [...values] });
  }

  json(name: string): ColumnDefinition {
    return this.add(name, "json");
  }

  uuid(name = "uuid"): ColumnDefinition {
    return this.add(name, "uuid");
  }

  ulid(name = "ulid"): ColumnDefinition {
    return this.add(name, "ulid");
  }

  // Bytes: a BLOB, or a VARBINARY of the length given.
  binary(name: string, length?: number): ColumnDefinition {
    return this.add(name, "binary", length === undefined ? {} : { length });
  }

  // `remember_token`, VARCHAR(100), which may be null.
  rememberToken(): ColumnDefinition {
    return this.string("remember_token", 100).nullable();
  }

  // ---------- Dates and times ----------

  date(name: string): ColumnDefinition {
    return this.add(name, "date");
  }

  dateTime(name: string, precision = 0): ColumnDefinition {
    return this.add(name, "dateTime", { precision });
  }

  time(name: string, precision = 0): ColumnDefinition {
    return this.add(name, "time", { precision });
  }

  timestamp(name: string, precision = 0): ColumnDefinition {
    return this.add(name, "timestamp", { precision });
  }

  year(name: string): ColumnDefinition {
    return this.add(name, "year");
  }

  // `created_at` and `updated_at`, TIMESTAMPs which may be null, as Laravel's.
  timestamps(precision = 0) {
    this.timestamp("created_at", precision).nullable();
    this.timestamp("updated_at", precision).nullable();
  }

  // The same as DATETIMEs, which reach past 2038.
  datetimes(precision = 0) {
    this.dateTime("created_at", precision).nullable();
    this.dateTime("updated_at", precision).nullable();
  }

  // `deleted_at`, which may be null, for models' soft deletes (step 4).
  softDeletes(name = "deleted_at", precision = 0): ColumnDefinition {
    return this.timestamp(name, precision).nullable();
  }

  // ---------- Indexes and keys ----------

  primary(columns: string | readonly string[], name?: string) {
    this.addIndex("primary", columns, name);
  }

  unique(columns: string | readonly string[], name?: string) {
    this.addIndex("unique", columns, name);
  }

  index(columns: string | readonly string[], name?: string) {
    this.addIndex("index", columns, name);
  }

  fulltext(columns: string | readonly string[], name?: string) {
    this.addIndex("fulltext", columns, name);
  }

  // A foreign key on columns already defined: `foreign("contact_id").references("id").on("contacts")`.
  foreign(columns: string | readonly string[], name?: string): ForeignKeyDefinition {
    const key = new ForeignKeyDefinition(foreignKeyAttributes(this.table, columnsOf(columns), name));

    this.foreignKeys.push(key);

    return key;
  }

  // A CHECK constraint on the table, as SQL: `table.check("marks_total_range", "total between 0 and 100")`. The name is
  // required, as MySQL's are one to a database, not to a table.
  check(name: string, expression: string | Expression) {
    if(!name)
      throw new Error(`Schema.${this.creating ? "create" : "table"}("${this.table}")'s check() needs a name: MySQL's constraint names are unique in the database.`);

    this.commands.push({ type: "check", name, expression });
  }

  // ---------- Dropping and renaming ----------

  dropColumn(...columns: string[]) {
    this.commands.push({ type: "dropColumn", columns });
  }

  renameColumn(from: string, to: string) {
    this.commands.push({ type: "renameColumn", from, to });
  }

  dropPrimary() {
    this.commands.push({ type: "dropPrimary" });
  }

  // An index, by its name or by its columns (its name as Coven gives it).
  dropUnique(index: string | readonly string[]) {
    this.commands.push({ type: "dropUnique", name: typeof index == "string" ? index : indexName(this.table, index, "unique") });
  }

  dropIndex(index: string | readonly string[]) {
    this.commands.push({ type: "dropIndex", name: typeof index == "string" ? index : indexName(this.table, index, "index") });
  }

  dropFulltext(index: string | readonly string[]) {
    this.commands.push({ type: "dropFulltext", name: typeof index == "string" ? index : indexName(this.table, index, "fulltext") });
  }

  dropCheck(name: string) {
    this.commands.push({ type: "dropCheck", name });
  }

  dropForeign(key: string | readonly string[]) {
    this.commands.push({ type: "dropForeign", name: typeof key == "string" ? key : indexName(this.table, key, "foreign") });
  }

  // A foreignId()'s foreign key, then the column.
  dropConstrainedForeignId(column: string) {
    this.dropForeign([column]);
    this.dropColumn(column);
  }

  renameIndex(from: string, to: string) {
    this.commands.push({ type: "renameIndex", from, to });
  }

  dropTimestamps() {
    this.dropColumn("created_at", "updated_at");
  }

  dropSoftDeletes(name = "deleted_at") {
    this.dropColumn(name);
  }

  dropRememberToken() {
    this.dropColumn("remember_token");
  }

  // Renames the table.
  rename(to: string) {
    this.commands.push({ type: "rename", to });
  }

  private add(name: string, type: ColumnType, attributes = {}): ColumnDefinition {
    const column = new ColumnDefinition(name, type, attributes);

    this.columns.push(column);

    return column;
  }

  private addIndex(type: "primary" | "unique" | "index" | "fulltext", columns: string | readonly string[], name?: string) {
    const list = columnsOf(columns);

    this.commands.push({ type, columns: list, name: name ?? indexName(this.table, list, type) });
  }
}

