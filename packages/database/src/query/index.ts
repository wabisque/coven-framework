import type { Binding } from "#database";
import type Expression from "#query/Expression";
import type QueryBuilder from "#query/QueryBuilder";

export { default as AbstractPaginator } from "#query/AbstractPaginator";
export { default as Expression } from "#query/Expression";
export { default as LengthAwarePaginator } from "#query/LengthAwarePaginator";
export { default as MultipleRecordsFoundError } from "#query/MultipleRecordsFoundError";
export { default as Paginator } from "#query/Paginator";
export { default as QueryBuilder } from "#query/QueryBuilder";
export { default as RecordsNotFoundError } from "#query/RecordsNotFoundError";

// What paginate() and simplePaginate() are given besides how many to a page (H69): the page (a request's `page` is read when it isn't given), the query string's key for it, and the path and query string its links are made from
// (a request's, unless `query: false` or these are given).
export interface PaginateOptions {
  readonly page?: number | string;
  readonly pageName?: string;
  readonly path?: string;
  readonly query?: Readonly<Record<string, string | readonly string[]>> | false;
}

// The app's tables, as TypeScript knows them (H9): empty until the app declares them, as CovenConfig is —
//
//   declare module "@coven-js/coven" {
//     interface CovenTables {
//       invoices: { id: Generated<number>; number: string; total: number; sent_at: string | null };
//     }
//   }
//
// — which tableTypes() writes from the database, after migrating. Then DB.table("invoices") knows its
// columns and their types, and a table or column it doesn't have is an error. While it's empty, any table and
// column will do, their values `unknown`.
export interface CovenTables {}

declare const generated: unique symbol;
declare const defaulted: unique symbol;

// A column the database fills in itself (AUTO_INCREMENT, or a generated column): read as TValue, optional on
// insert, and never updated.
export interface Generated<TValue> {
  readonly [generated]: TValue;
}

// A column with a default: read as TValue, and optional on insert.
export interface Default<TValue> {
  readonly [defaulted]: TValue;
}

// What a JSON column holds. An object or array written to one is written as JSON.
export type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json };

// The tables there are: the app's, or any while it has declared none.
export type Tables = keyof CovenTables extends never ? Record<string, Record<string, unknown>> : CovenTables;

// A table as a query names it: by name, or with an alias (`"invoices as i"`).
export type TableRef = (keyof Tables & string) | `${keyof Tables & string} as ${string}`;

export type TableName<TRef extends string> = TRef extends `${infer IName} as ${string}` ? IName : TRef;
export type TableAlias<TRef extends string> = TRef extends `${string} as ${infer IAlias}` ? IAlias : TRef;

// A table's columns as a query gives them back, its markers read.
export type Selectable<TTable> = { -readonly [TColumn in keyof TTable]: Unmarked<TTable[TColumn]> };

// What inserting a row takes: every column, but those the database fills in, has a default for, or lets be
// null, which may be left out. An object or array is written to a JSON column as JSON; an Expression is SQL.
export type Insertable<TTable> = Flatten<
  { -readonly [TColumn in keyof TTable as OnInsert<TTable[TColumn]> extends "required" ? TColumn : never]: WriteValue<Unmarked<TTable[TColumn]>> }
  & { -readonly [TColumn in keyof TTable as OnInsert<TTable[TColumn]> extends "optional" ? TColumn : never]?: WriteValue<Unmarked<TTable[TColumn]>> }
>;

// What updating rows takes: any of the columns but those the database fills in.
export type Updatable<TTable> = {
  -readonly [TColumn in keyof TTable as [TTable[TColumn]] extends [Generated<unknown>] ? never : TColumn]?: WriteValue<Unmarked<TTable[TColumn]>>;
};

export type Unmarked<TColumn> = TColumn extends Generated<infer IValue> ? IValue : TColumn extends Default<infer IValue> ? IValue : TColumn;

// Whether inserting a row may leave the column out. Bracketed, so a column that may be null is asked about
// whole, not each of its types.
export type OnInsert<TColumn> = [TColumn] extends [Generated<unknown> | Default<unknown>]
  ? "optional"
  : null extends TColumn ? "optional" : "required";

export type WriteValue<TValue> = TValue | Expression;

// The tables a query has in it, by the name it gives each (its alias, or its name), each with its columns.
export type Scope = Record<string, Record<string, unknown>>;

export type ScopeOf<TRef extends string> = { [TAlias in TableAlias<TRef>]: Selectable<TableOf<TableName<TRef>>> };

export type TableOf<TName extends string> = TName extends keyof Tables ? Tables[TName] : never;

// A column, as a query names it: `"total"`, or with its table, `"invoices.total"`.
export type ColumnRef<TScope extends Scope> = {
  [TAlias in keyof TScope & string]: (keyof TScope[TAlias] & string) | `${TAlias}.${keyof TScope[TAlias] & string}`;
}[keyof TScope & string];

// What a column holds. One named without its table, in more than one of the query's tables, is any of theirs.
export type ColumnValue<TScope extends Scope, TRef extends string> = TRef extends `${infer ITable}.${infer IColumn}`
  ? ITable extends keyof TScope ? IColumn extends keyof TScope[ITable] ? TScope[ITable][IColumn] : never : never
  : { [TAlias in keyof TScope]: TRef extends keyof TScope[TAlias] ? TScope[TAlias][TRef] : never }[keyof TScope];

// The columns whose values are numbers, for increment() and the like.
export type NumericColumnRef<TScope extends Scope> = {
  [TRef in ColumnRef<TScope>]: ColumnValue<TScope, TRef> extends number | null ? TRef : never;
}[ColumnRef<TScope>];

// What select() takes: a column, a column with an alias (`"contacts.name as customer"`), or all of a table's
// columns (`"invoices.*"`).
export type SelectRef<TScope extends Scope> = ColumnRef<TScope> | `${ColumnRef<TScope>} as ${string}` | `${keyof TScope & string}.*`;

// The row a query selecting these gives back.
export type SelectedRow<TScope extends Scope, TRefs extends string> = Flatten<UnionToIntersection<TRefs extends unknown ? Selected<TScope, TRefs> : never>>;

type Selected<TScope extends Scope, TRef extends string> = TRef extends `${infer IColumn} as ${infer IAlias}`
  ? { [TKey in IAlias]: ColumnValue<TScope, IColumn> }
  : TRef extends `${infer ITable}.*`
    ? ITable extends keyof TScope ? TScope[ITable] : never
    : TRef extends `${string}.${infer IColumn}`
      ? { [TKey in IColumn]: ColumnValue<TScope, TRef> }
      : { [TKey in TRef]: ColumnValue<TScope, TRef> };

// The rows of `select *` over joined tables: a later table's column of the same name as an earlier's wins, as
// it does in the row MySQL gives.
export type Merged<TFirst, TSecond> = Flatten<Omit<TFirst, keyof TSecond> & TSecond>;

// A table's columns as a left join gives them: each may be null, when no row joined.
export type Nullable<TColumns> = { [TColumn in keyof TColumns]: TColumns[TColumn] | null };

// The tables a left join adds, each of its columns maybe null.
export type LeftScopeOf<TRef extends string> = { [TAlias in TableAlias<TRef>]: Nullable<Selectable<TableOf<TableName<TRef>>>> };

// where()'s object: columns and the values they equal, all of them.
export type WhereObject<TScope extends Scope> = { [TRef in ColumnRef<TScope>]?: WhereValue<ColumnValue<TScope, TRef>> };

// What where() and orWhere() are given, as their overloads take it.
export type WhereArgs<TScope extends Scope, TTable extends string, TRow, TSelected extends boolean> =
  | [column: string, value: unknown]
  | [column: string, operator: string, value: unknown]
  | [conditions: Readonly<Record<string, unknown>>]
  | [group: (query: QueryBuilder<TScope, TTable, TRow, TSelected>) => unknown];

// The type of a table's `id`, for find() and delete(); never for a table without one.
export type KeyOf<TTable extends string> = TableOf<TTable> extends { id: infer IKey } ? NonNullable<Unmarked<IKey>> : never;

// The values when() doesn't call its callback for.
export type Falsy = false | 0 | 0n | "" | null | undefined;

// The operators a where() compares with.
export type Operator = "=" | "<" | ">" | "<=" | ">=" | "<>" | "!=" | "like" | "not like";

// What a column is compared with: a value of its type, or SQL. Null only for a column that can hold it, which
// is compared with `is null`.
export type WhereValue<TValue> = TValue | Expression;

// The value a sum() gives: a number for a column of numbers, a string (a DECIMAL's digits) otherwise.
export type SumOf<TValue> = NonNullable<TValue> extends number ? number : string;

// What toSql() gives: the SQL, with `?`s, and what's bound to them.
export interface CompiledQuery {
  readonly sql: string;
  readonly bindings: readonly Binding[];
}

export type Direction = "asc" | "desc";

export type Flatten<TObject> = { [TKey in keyof TObject]: TObject[TKey] } & {};

type UnionToIntersection<TUnion> = (TUnion extends unknown ? (value: TUnion) => void : never) extends (value: infer IBoth) => void ? IBoth : never;
