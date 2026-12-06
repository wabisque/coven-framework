import type { CompiledQuery } from "#query";
import type Expression from "#query/Expression";

export { default as Blueprint } from "#schema/Blueprint";
export { default as ColumnDefinition } from "#schema/ColumnDefinition";
export { default as ForeignIdColumnDefinition } from "#schema/ForeignIdColumnDefinition";
export { default as ForeignKeyDefinition } from "#schema/ForeignKeyDefinition";
export { default as Schema } from "#schema/Schema";
export { default as SchemaBuilder } from "#schema/SchemaBuilder";

// A column's type, as the grammar writes it (H12).
export type ColumnType =
  | "bigInteger" | "integer" | "mediumInteger" | "smallInteger" | "tinyInteger" | "boolean"
  | "decimal" | "float" | "double"
  | "char" | "string" | "tinyText" | "text" | "mediumText" | "longText"
  | "date" | "dateTime" | "time" | "timestamp" | "year"
  | "json" | "enum" | "uuid" | "ulid" | "binary";

// What a column has been told: its type's own settings, then Laravel's modifiers.
export interface ColumnAttributes {
  length?: number;
  precision?: number;
  scale?: number;
  values?: readonly string[];
  unsigned?: boolean;
  nullable?: boolean;
  default?: ColumnDefault;
  autoIncrement?: boolean;
  useCurrent?: boolean;
  useCurrentOnUpdate?: boolean;
  comment?: string;
  after?: string;
  first?: boolean;
  charset?: string;
  collation?: string;
  change?: boolean;
  // A generated column's expression (`storedAs()`, `virtualAs()`), and whether it's kept in the table.
  generated?: { readonly expression: string | Expression; readonly stored: boolean };
  // A CHECK on the column alone (`check()`), by its SQL.
  check?: string | Expression;
}

// What a column defaults to: a value, or SQL (`DB.raw("(uuid())")`).
export type ColumnDefault = string | number | boolean | null | Expression;

// What a foreign key does when the row it references is deleted or its key changed.
export type ForeignAction = "cascade" | "restrict" | "set null" | "no action";

// What a blueprint has been told to do besides its columns, in order.
export type BlueprintCommand =
  | { readonly type: "primary" | "unique" | "index" | "fulltext"; readonly columns: readonly string[]; readonly name: string }
  | { readonly type: "foreign"; readonly key: Readonly<ForeignKeyAttributes> }
  | { readonly type: "dropColumn"; readonly columns: readonly string[] }
  | { readonly type: "renameColumn"; readonly from: string; readonly to: string }
  | { readonly type: "dropPrimary" }
  | { readonly type: "dropIndex" | "dropUnique" | "dropFulltext" | "dropForeign" | "dropCheck"; readonly name: string }
  | { readonly type: "check"; readonly name: string; readonly expression: string | Expression }
  | { readonly type: "renameIndex"; readonly from: string; readonly to: string }
  | { readonly type: "rename"; readonly to: string };

export interface ForeignKeyAttributes {
  columns: readonly string[];
  name: string;
  on: string | null;
  references: readonly string[];
  onDelete: ForeignAction | null;
  onUpdate: ForeignAction | null;
}

// What a view is told besides its query (H57): its columns' names (the query's own unless given), and whether a row written through it must stay in it
// (`with check option`: "cascaded", the default for `true`, or "local").
export interface ViewOptions {
  readonly columns?: readonly string[];
  readonly check?: boolean | "local" | "cascaded";
}

// What a view is made of: SQL, a query of the query builder (`DB.table("students").where("status", "active")`, or a model's `query()`), or raw SQL (`DB.raw(…)`).
// MySQL's views have no placeholders, so the values a query was built with are written into the view.
export type ViewQuery = string | Expression | { toSql(): CompiledQuery };

// When a trigger runs, and for which write: `before` or `after` an `insert`, `update` or `delete`.
export type TriggerEvent = `${"before" | "after"} ${"insert" | "update" | "delete"}`;

// Where a trigger runs among those of the same table and event: after, or before, another by name.
export interface TriggerOrder {
  readonly follows?: string;
  readonly precedes?: string;
}
