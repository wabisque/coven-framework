import type { Binding } from "#database";
import type { Direction, Falsy } from "#query";
import Expression from "#query/Expression";

// What a query builder has been told (H9), which the grammar compiles. Column and table names are kept as
// they were given (`"invoices as i"`, `"contacts.name as customer"`); the grammar quotes them.
export interface QueryState {
  from: string;
  columns: Selection[] | null;
  distinct: boolean;
  joins: Join[];
  wheres: Where[];
  groups: Selection[];
  havings: Where[];
  orders: Order[];
  limit: number | null;
  offset: number | null;
  lock: "update" | "share" | null;
}

export type Selection = string | Expression;

export interface Join {
  readonly type: "inner" | "left" | "cross";
  readonly table: string;
  readonly on: { readonly first: string; readonly operator: string; readonly second: string } | null;
}

export type Conjunction = "and" | "or";

export type Where =
  | { readonly type: "basic"; readonly boolean: Conjunction; readonly column: string; readonly operator: string; readonly value: unknown }
  | { readonly type: "in"; readonly boolean: Conjunction; readonly column: string; readonly values: readonly unknown[]; readonly not: boolean }
  | { readonly type: "null"; readonly boolean: Conjunction; readonly column: string; readonly not: boolean }
  | { readonly type: "between"; readonly boolean: Conjunction; readonly column: string; readonly values: readonly [unknown, unknown]; readonly not: boolean }
  | { readonly type: "column"; readonly boolean: Conjunction; readonly first: string; readonly operator: string; readonly second: string }
  | { readonly type: "raw"; readonly boolean: Conjunction; readonly expression: Expression }
  | { readonly type: "nested"; readonly boolean: Conjunction; readonly wheres: readonly Where[]; readonly not: boolean }
  | { readonly type: "date"; readonly boolean: Conjunction; readonly part: "date" | "year" | "month"; readonly column: string; readonly operator: string; readonly value: unknown };

export type Order = { readonly column: string; readonly direction: Direction } | { readonly expression: Expression };

export function emptyState(from: string): QueryState {
  return {
    from,
    columns: null,
    distinct: false,
    joins: [],
    wheres: [],
    groups: [],
    havings: [],
    orders: [],
    limit: null,
    offset: null,
    lock: null,
  };
}

// A copy of the state that changing doesn't change the original (clone(), and the queries count() and the
// like make from a builder's).
export function copyState(state: QueryState): QueryState {
  return {
    ...state,
    columns: state.columns && [...state.columns],
    joins: [...state.joins],
    wheres: [...state.wheres],
    groups: [...state.groups],
    havings: [...state.havings],
    orders: [...state.orders],
  };
}

const OPERATORS = new Set(["=", "<", ">", "<=", ">=", "<>", "!=", "like", "not like"]);

// The operator, checked to be one a where() takes, since it's written into the SQL as it is.
export function operatorOf(operator: string) {
  const lower = operator.toLowerCase();

  if(!OPERATORS.has(lower))
    throw new Error(`"${operator}" isn't an operator a query compares with; it takes ${[...OPERATORS].join(", ")}.`);

  return lower;
}

export function directionOf(direction: string): Direction {
  const lower = direction.toLowerCase();

  if(lower !== "asc" && lower !== "desc")
    throw new Error(`A query is ordered "asc" or "desc", not "${direction}".`);

  return lower;
}

// A count a query is limited to, or offset by, checked to be a whole number from 0.
export function countOf(name: string, value: number) {
  if(!Number.isInteger(value) || value < 0)
    throw new RangeError(`A query's ${name} is a whole number from 0; it was ${value}.`);

  return value;
}

// A value compared with or written: a binding, or SQL. An array or object, which mysql2 would write as a list
// or as `key = value` pairs, isn't one: whereIn() takes a list, and a JSON column is written to with insert()
// and update(), which write them as JSON.
export function bindingOf(value: unknown, where: string): Binding | Expression {
  if(value instanceof Expression || value instanceof Date || value instanceof Uint8Array)
    return value;

  if(isBinding(value))
    return value;

  throw new TypeError(`${where} was given ${Array.isArray(value) ? "an array" : `a ${typeof value}`}, which isn't a value a query binds.`);
}

// A value written to a column: an array or a plain object as JSON, the rest as bindingOf() takes them.
export function writtenOf(value: unknown, column: string): Binding | Expression {
  if(Array.isArray(value) || isPlainObject(value))
    return JSON.stringify(value);

  return bindingOf(value, `The column ${column}`);
}

function isBinding(value: unknown): value is Binding {
  return value === null || ["string", "number", "bigint", "boolean"].includes(typeof value);
}

function isPlainObject(value: unknown) {
  if(typeof value != "object" || value === null)
    return false;

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}

// Whether the rows a query gave back are the rows its builder's type says, which they are: the builder's
// types follow what it selects, and the database gives back what it selected. It's what lets get() give them
// typed, as validation's isValidated() does its data.
export function isRowList<TRow>(rows: unknown): rows is TRow[] {
  return Array.isArray(rows);
}

// Whether a value a query read is the type its column has, which it is, as isRowList()'s rows are.
export function isColumnValue<TValue>(_value: unknown): _value is TValue {
  return true;
}

// A join's or whereColumn()'s columns and operator, from (first, second) or (first, operator, second).
export function onOf(first: string, operatorOrSecond: string, second?: string) {
  return second === undefined
    ? { first, operator: "=", second: operatorOrSecond }
    : { first, operator: operatorOf(operatorOrSecond), second };
}

export function isTruthy<TValue>(value: TValue): value is Exclude<TValue, Falsy> {
  return Boolean(value);
}

// The rows insert() and the like were given, one or a list, as plain records.
export function rowsOf(values: object | readonly object[]): Readonly<Record<string, unknown>>[] {
  return (isObjectList(values) ? values : [values]).map(recordOf);
}

// An object's own keys and values, as a record.
export function recordOf(value: object): Readonly<Record<string, unknown>> {
  return Object.fromEntries(Object.entries(value));
}

function isObjectList(values: object | readonly object[]): values is readonly object[] {
  return Array.isArray(values);
}

// A whole number MySQL gave as digits (a sum of BIGINTs is a DECIMAL), checked to be a safe integer.
export function safeInteger(digits: string, column: string) {
  const value = Number(digits);

  if(!Number.isSafeInteger(value))
    throw new RangeError(`The sum of ${column} is ${digits}, which is past what a number holds exactly; sum it with selectRaw().`);

  return value;
}

// Whether a copy is of the same class as what it was copied from — a model query's of a model query.
export function isCopyOf<TObject extends object>(copy: unknown, original: TObject): copy is TObject {
  return copy instanceof original.constructor;
}
