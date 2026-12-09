import type { Binding } from "#database";
import type { CompiledQuery } from "#query";
import Expression from "#query/Expression";
import type { Join, Order, QueryState, Selection, Where } from "#internal/query";
import { bindingOf, writtenOf } from "#internal/query";

// MySQL's grammar (H9): a query builder's state as SQL with `?`s, and what's bound to them, in the order they
// appear. Names are quoted with backticks, a backtick in one doubled, so no name can end its quoting; values
// are only ever bound. PostgreSQL's comes with PostgreSQL (H0).

// The largest LIMIT MySQL takes, for an offset with no limit, which MySQL has no other way to write.
const NO_LIMIT = "18446744073709551615";

// A name as SQL: `invoices.total` → `invoices`.`total`; `contacts.name as customer` → … as `customer`;
// `invoices.*` → `invoices`.*.
export function wrap(name: string): string {
  const aliased = /^(.+?)\s+as\s+(.+)$/i.exec(name);

  if(aliased?.[1] && aliased[2])
    return `${wrap(aliased[1])} as ${quote(aliased[2])}`;

  return name.split(".").map((part) => part == "*" ? "*" : quote(part)).join(".");
}

// The name a table is known by in a query: its alias, or its name.
export function aliasOf(table: string) {
  return /^.+?\s+as\s+(.+)$/i.exec(table)?.[1] ?? table;
}

// A table's own name, without its alias.
export function tableNameOf(table: string) {
  return /^(.+?)\s+as\s+.+$/i.exec(table)?.[1] ?? table;
}

function quote(name: string) {
  return `\`${name.replaceAll("`", "``")}\``;
}

// Collects the bindings as the SQL is written, so they're in the order of its `?`s.
interface Writer {
  readonly bindings: Binding[];
  value(value: unknown, where: string): string;
  written(value: unknown, column: string): string;
  expression(expression: Expression): string;
  selection(selection: Selection): string;
}

function createWriter(): Writer {
  const bindings: Binding[] = [];
  const bind = (value: Binding | Expression) => {
    if(value instanceof Expression)
      return expression(value);

    bindings.push(value);

    return "?";
  };
  const expression = (given: Expression) => {
    bindings.push(...given.bindings);

    return given.sql;
  };

  return {
    bindings,
    value: (value, where) => bind(bindingOf(value, where)),
    written: (value, column) => bind(writtenOf(value, column)),
    expression,
    selection: (selection) => selection instanceof Expression ? expression(selection) : wrap(selection),
  };
}

export function compileSelect(state: QueryState): CompiledQuery {
  const writer = createWriter();
  const sql = select(state, writer);

  return { sql, bindings: writer.bindings };
}

function select(state: QueryState, writer: Writer, columns = state.columns) {
  const parts = [
    `select${state.distinct ? " distinct" : ""} ${columns?.length ? columns.map((column) => writer.selection(column)).join(", ") : "*"}`,
    `from ${wrap(state.from)}`,
    joins(state.joins),
    wheres("where", state.wheres, writer),
    state.groups.length ? `group by ${state.groups.map((group) => writer.selection(group)).join(", ")}` : "",
    wheres("having", state.havings, writer),
    orders(state.orders, writer),
    limits(state),
    state.lock == "update" ? "for update" : state.lock == "share" ? "for share" : "",
  ];

  return parts.filter(Boolean).join(" ");
}

function joins(list: readonly Join[]) {
  return list.map((join) => {
    if(join.type == "cross" || !join.on)
      return `cross join ${wrap(join.table)}`;

    return `${join.type} join ${wrap(join.table)} on ${wrap(join.on.first)} ${join.on.operator} ${wrap(join.on.second)}`;
  }).join(" ");
}

function wheres(keyword: string, list: readonly Where[], writer: Writer) {
  const sql = conditions(list, writer);

  return sql ? `${keyword} ${sql}` : "";
}

function conditions(list: readonly Where[], writer: Writer): string {
  const parts: string[] = [];

  for(const where of list) {
    const sql = condition(where, writer);

    if(sql)
      parts.push(parts.length ? `${where.boolean} ${sql}` : sql);
  }

  return parts.join(" ");
}

function condition(where: Where, writer: Writer): string {
  switch(where.type) {
    case "basic":
      if(where.value === null) {
        if(where.operator == "=")
          return `${wrap(where.column)} is null`;

        if(where.operator == "!=" || where.operator == "<>")
          return `${wrap(where.column)} is not null`;

        throw new TypeError(`${where.column} is compared with null by "${where.operator}", which is never true; compare it with "=" or "!=".`);
      }

      return `${wrap(where.column)} ${where.operator} ${writer.value(where.value, `The where() on ${where.column}`)}`;
    case "in":
      if(!where.values.length)
        return where.not ? "1 = 1" : "0 = 1";

      return `${wrap(where.column)} ${where.not ? "not in" : "in"} (${where.values.map((value) => writer.value(value, `The whereIn() on ${where.column}`)).join(", ")})`;
    case "null":
      return `${wrap(where.column)} is ${where.not ? "not null" : "null"}`;
    case "between": {
      const low = writer.value(where.values[0], `The whereBetween() on ${where.column}`);
      const high = writer.value(where.values[1], `The whereBetween() on ${where.column}`);

      return `${wrap(where.column)} ${where.not ? "not between" : "between"} ${low} and ${high}`;
    }
    case "column":
      return `${wrap(where.first)} ${where.operator} ${wrap(where.second)}`;
    case "raw":
      return writer.expression(where.expression);
    case "nested": {
      const inner = conditions(where.wheres, writer);

      return inner ? `${where.not ? "not " : ""}(${inner})` : "";
    }
    case "date":
      return `${where.part}(${wrap(where.column)}) ${where.operator} ${writer.value(where.value, `The where${where.part}() on ${where.column}`)}`;
  }
}

function orders(list: readonly Order[], writer: Writer) {
  if(!list.length)
    return "";

  return `order by ${list.map((order) => "expression" in order ? writer.expression(order.expression) : `${wrap(order.column)} ${order.direction}`).join(", ")}`;
}

function limits(state: QueryState) {
  if(state.offset !== null)
    return `limit ${state.limit ?? NO_LIMIT} offset ${state.offset}`;

  return state.limit === null ? "" : `limit ${state.limit}`;
}

// An aggregate's query: `select count(*) as aggregate …`. A count of a query that's distinct, grouped or
// limited counts its rows, in a subquery; the other aggregates of one that's distinct or limited take its
// values from one. A grouped query has one value per group, which the other aggregates can't give as one.
export function compileAggregate(state: QueryState, fn: "count" | "min" | "max" | "sum" | "avg", column: string | null): CompiledQuery {
  const writer = createWriter();
  const unordered = { ...state, orders: [], lock: null };
  const wrapped = state.distinct || state.limit !== null || state.offset !== null || state.havings.length > 0;

  if(fn == "count") {
    if(wrapped || state.groups.length) {
      const inner = select(unordered, writer, state.columns ?? (state.groups.length ? state.groups : column ? [column] : null));

      return { sql: `select count(*) as \`aggregate\` from (${inner}) as \`coven_aggregate\``, bindings: writer.bindings };
    }

    const sql = select(unordered, writer, [new Expression(`count(${column ? wrap(column) : "*"}) as \`aggregate\``)]);

    return { sql, bindings: writer.bindings };
  }

  if(state.groups.length)
    throw new Error(`${fn}() of a grouped query isn't one value; select it for each group instead (selectRaw()).`);

  if(!column)
    throw new Error(`${fn}() takes the column it's of.`);

  const value = fn == "sum" ? (name: string) => `coalesce(sum(${name}), 0)` : (name: string) => `${fn}(${name})`;

  if(wrapped) {
    const inner = select(unordered, writer, [`${column} as coven_value`]);

    return { sql: `select ${value("`coven_value`")} as \`aggregate\` from (${inner}) as \`coven_aggregate\``, bindings: writer.bindings };
  }

  return { sql: select(unordered, writer, [new Expression(`${value(wrap(column))} as \`aggregate\``)]), bindings: writer.bindings };
}

export function compileExists(state: QueryState): CompiledQuery {
  const writer = createWriter();
  const inner = select({ ...state, orders: [], lock: null }, writer);

  return { sql: `select exists(${inner}) as \`exists\``, bindings: writer.bindings };
}

// An insert of rows: their columns, in the order they first appear, a row without one given `default`.
export function compileInsert(table: string, rows: readonly Readonly<Record<string, unknown>>[], options: { ignore?: boolean; update?: readonly string[] } = {}): CompiledQuery {
  const writer = createWriter();
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row).filter((key) => row[key] !== undefined)))];

  if(!columns.length)
    throw new Error(`An insert into ${table} was given no columns.`);

  const values = rows.map((row) => `(${columns.map((column) => row[column] === undefined ? "default" : writer.written(row[column], column)).join(", ")})`);
  let sql = `insert${options.ignore ? " ignore" : ""} into ${wrap(tableNameOf(table))} (${columns.map(wrap).join(", ")}) values ${values.join(", ")}`;

  if(options.update) {
    const update = options.update.length ? options.update : columns;

    sql += ` as \`coven_new\` on duplicate key update ${update.map((column) => `${wrap(column)} = \`coven_new\`.${wrap(column)}`).join(", ")}`;
  }

  return { sql, bindings: writer.bindings };
}

// An update of the rows the query matches. With joins, a column named alone is the query's table's, and
// MySQL can't order or limit it.
export function compileUpdate(state: QueryState, values: Readonly<Record<string, unknown>>): CompiledQuery {
  const writer = createWriter();
  const columns = Object.keys(values).filter((column) => values[column] !== undefined);

  if(!columns.length)
    throw new Error(`An update of ${state.from} was given no columns.`);

  if(state.joins.length && (state.orders.length || state.limit !== null))
    throw new Error("MySQL can't order or limit an update with joins.");

  const qualify = (column: string) => state.joins.length && !column.includes(".") ? `${aliasOf(state.from)}.${column}` : column;
  const set = columns.map((column) => `${wrap(qualify(column))} = ${writer.written(values[column], column)}`).join(", ");
  const parts = [
    `update ${wrap(state.from)}`,
    joins(state.joins),
    `set ${set}`,
    wheres("where", state.wheres, writer),
    orders(state.orders, writer),
    state.limit === null ? "" : `limit ${state.limit}`,
  ];

  return { sql: parts.filter(Boolean).join(" "), bindings: writer.bindings };
}

// A delete of the rows the query matches; with joins, of its table's rows alone, and unordered and unlimited.
export function compileDelete(state: QueryState): CompiledQuery {
  const writer = createWriter();

  if(state.joins.length && (state.orders.length || state.limit !== null))
    throw new Error("MySQL can't order or limit a delete with joins.");

  const parts = [
    state.joins.length ? `delete ${wrap(aliasOf(state.from))} from ${wrap(state.from)}` : `delete from ${wrap(state.from)}`,
    joins(state.joins),
    wheres("where", state.wheres, writer),
    orders(state.orders, writer),
    state.limit === null ? "" : `limit ${state.limit}`,
  ];

  return { sql: parts.filter(Boolean).join(" "), bindings: writer.bindings };
}

export function compileTruncate(state: QueryState): CompiledQuery {
  return { sql: `truncate table ${wrap(tableNameOf(state.from))}`, bindings: [] };
}
