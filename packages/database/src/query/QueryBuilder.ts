import { Collection } from "@coven-js/collections";
import type { Binding } from "#database";
import type Connection from "#database/Connection";
import type {
  ColumnRef,
  ColumnValue,
  CompiledQuery,
  Direction,
  Falsy,
  Insertable,
  KeyOf,
  LeftScopeOf,
  Merged,
  Nullable,
  NumericColumnRef,
  Operator,
  Scope,
  ScopeOf,
  Selectable,
  SelectedRow,
  SelectRef,
  SumOf,
  TableName,
  TableOf,
  TableRef,
  Updatable,
  WhereArgs,
  WhereObject,
  WhereValue,
  PaginateOptions,
} from "#query";
import Expression from "#query/Expression";
import LengthAwarePaginator from "#query/LengthAwarePaginator";
import Paginator from "#query/Paginator";
import MultipleRecordsFoundError from "#query/MultipleRecordsFoundError";
import RecordsNotFoundError from "#query/RecordsNotFoundError";
import {
  aliasOf,
  compileAggregate,
  compileDelete,
  compileExists,
  compileInsert,
  compileSelect,
  compileTruncate,
  compileUpdate,
  wrap,
} from "#internal/grammar";
import { cleanPerPage, paginationOf } from "#internal/pagination";
import type { Conjunction, QueryState, Where } from "#internal/query";
import {
  copyState,
  countOf,
  directionOf,
  emptyState,
  isColumnValue,
  isRowList,
  isCopyOf,
  isTruthy,
  onOf,
  operatorOf,
  recordOf,
  rowsOf,
  safeInteger,
} from "#internal/query";

// Laravel's query builder (H9), typed by the tables an app declares (CovenTables): `DB.table("invoices")
// .where("status", "sent").orderBy("date").get()`. A column it's given is one of its tables', and a value it's
// compared with or written is of that column's type; the rows it gives back are typed by what it selects.
//
// It's changed as it's built, as Laravel's is — `if(search) query.where(…)` — and clone() gives a copy to
// change apart. select(), addSelect(), selectRaw() and the joins change what its rows are, so they give back
// the builder their type says it is now, which is the one to go on with: the one they were called on can't be
// used again, and says so. TScope is its tables by the names it knows them by, TTable the table it's of
// (insert() and update() write to), TRow its rows, and TSelected whether it has selected its columns.
export default class QueryBuilder<TScope extends Scope, TTable extends string, TRow, TSelected extends boolean = false> {
  private readonly connection: Connection;
  private current: QueryState | null;

  constructor(connection: Connection, state: QueryState) {
    this.connection = connection;
    this.current = state;
  }

  // ---------- What it selects ----------

  // Selects these columns — `"invoices.id"`, `"contacts.name as customer"`, `"invoices.*"` — in place of any
  // it selected.
  select<TRef extends SelectRef<TScope>>(...columns: TRef[]): QueryBuilder<TScope, TTable, SelectedRow<TScope, TRef>, true> {
    const state = this.retire();

    state.columns = [...columns];

    return new QueryBuilder(this.connection, state);
  }

  // Selects these columns too; the first columns selected, if none were.
  addSelect<TRef extends SelectRef<TScope>>(...columns: TRef[]): QueryBuilder<TScope, TTable, TSelected extends true ? Merged<TRow, SelectedRow<TScope, TRef>> : SelectedRow<TScope, TRef>, true> {
    const state = this.retire();

    state.columns = [...state.columns ?? [], ...columns];

    return new QueryBuilder(this.connection, state);
  }

  // Selects SQL too — `selectRaw<{ total: string }>("sum(amount) as total")` — whose columns the type
  // parameter says, as TypeScript can't read them from the SQL.
  selectRaw<TColumns extends Record<string, unknown>>(sql: string, bindings: readonly Binding[] = []): QueryBuilder<TScope, TTable, TSelected extends true ? Merged<TRow, TColumns> : TColumns, true> {
    const state = this.retire();

    state.columns = [...state.columns ?? [], new Expression(sql, bindings)];

    return new QueryBuilder(this.connection, state);
  }

  // Gives back each row once (`select distinct`).
  distinct(): this {
    this.state.distinct = true;

    return this;
  }

  // ---------- Joins ----------

  // An inner join: `join("contacts", "contacts.id", "invoices.contact_id")`, or with an operator between.
  // Without a select(), a row has the joined table's columns too, a later one's winning a name both have.
  join<TRef extends TableRef>(table: TRef, first: ColumnRef<TScope & ScopeOf<TRef>>, second: ColumnRef<TScope & ScopeOf<TRef>>): QueryBuilder<TScope & ScopeOf<TRef>, TTable, TSelected extends true ? TRow : Merged<TRow, Selectable<TableOf<TableName<TRef>>>>, TSelected>;
  join<TRef extends TableRef>(table: TRef, first: ColumnRef<TScope & ScopeOf<TRef>>, operator: Operator, second: ColumnRef<TScope & ScopeOf<TRef>>): QueryBuilder<TScope & ScopeOf<TRef>, TTable, TSelected extends true ? TRow : Merged<TRow, Selectable<TableOf<TableName<TRef>>>>, TSelected>;
  join<TRef extends TableRef>(table: TRef, first: string, operatorOrSecond: string, second?: string): QueryBuilder<TScope & ScopeOf<TRef>, TTable, TSelected extends true ? TRow : Merged<TRow, Selectable<TableOf<TableName<TRef>>>>, TSelected> {
    const state = this.retire();

    state.joins.push({ type: "inner", table, on: onOf(first, operatorOrSecond, second) });

    return new QueryBuilder(this.connection, state);
  }

  // A left join: as join(), but a row is kept when no row joins it, and the joined table's columns may each be
  // null.
  leftJoin<TRef extends TableRef>(table: TRef, first: ColumnRef<TScope & ScopeOf<TRef>>, second: ColumnRef<TScope & ScopeOf<TRef>>): QueryBuilder<TScope & LeftScopeOf<TRef>, TTable, TSelected extends true ? TRow : Merged<TRow, Nullable<Selectable<TableOf<TableName<TRef>>>>>, TSelected>;
  leftJoin<TRef extends TableRef>(table: TRef, first: ColumnRef<TScope & ScopeOf<TRef>>, operator: Operator, second: ColumnRef<TScope & ScopeOf<TRef>>): QueryBuilder<TScope & LeftScopeOf<TRef>, TTable, TSelected extends true ? TRow : Merged<TRow, Nullable<Selectable<TableOf<TableName<TRef>>>>>, TSelected>;
  leftJoin<TRef extends TableRef>(table: TRef, first: string, operatorOrSecond: string, second?: string): QueryBuilder<TScope & LeftScopeOf<TRef>, TTable, TSelected extends true ? TRow : Merged<TRow, Nullable<Selectable<TableOf<TableName<TRef>>>>>, TSelected> {
    const state = this.retire();

    state.joins.push({ type: "left", table, on: onOf(first, operatorOrSecond, second) });

    return new QueryBuilder(this.connection, state);
  }

  // A cross join: every row with every row of the table.
  crossJoin<TRef extends TableRef>(table: TRef): QueryBuilder<TScope & ScopeOf<TRef>, TTable, TSelected extends true ? TRow : Merged<TRow, Selectable<TableOf<TableName<TRef>>>>, TSelected> {
    const state = this.retire();

    state.joins.push({ type: "cross", table, on: null });

    return new QueryBuilder(this.connection, state);
  }

  // ---------- Wheres ----------

  // `where("status", "sent")`, `where("total", ">", 10000)`, `where({ status: "sent", contact_id: 4 })`, or a
  // group in brackets, `where((query) => query.where(…).orWhere(…))`. A value is of the column's type; null,
  // for a column that can hold it, is `is null`.
  where<TRef extends ColumnRef<TScope>>(column: TRef, value: WhereValue<ColumnValue<TScope, TRef>>): this;
  where<TRef extends ColumnRef<TScope>>(column: TRef, operator: Operator, value: WhereValue<ColumnValue<TScope, TRef>>): this;
  where(conditions: WhereObject<TScope>): this;
  where(group: (query: QueryBuilder<TScope, TTable, TRow, TSelected>) => unknown): this;
  where(...args: WhereArgs<TScope, TTable, TRow, TSelected>): this {
    return this.addWhere("and", args);
  }

  orWhere<TRef extends ColumnRef<TScope>>(column: TRef, value: WhereValue<ColumnValue<TScope, TRef>>): this;
  orWhere<TRef extends ColumnRef<TScope>>(column: TRef, operator: Operator, value: WhereValue<ColumnValue<TScope, TRef>>): this;
  orWhere(conditions: WhereObject<TScope>): this;
  orWhere(group: (query: QueryBuilder<TScope, TTable, TRow, TSelected>) => unknown): this;
  orWhere(...args: WhereArgs<TScope, TTable, TRow, TSelected>): this {
    return this.addWhere("or", args);
  }

  // A group in brackets, negated: `whereNot((query) => query.where("status", "void"))`.
  whereNot(group: (query: QueryBuilder<TScope, TTable, TRow, TSelected>) => unknown): this {
    return this.addGroup("and", group, true);
  }

  orWhereNot(group: (query: QueryBuilder<TScope, TTable, TRow, TSelected>) => unknown): this {
    return this.addGroup("or", group, true);
  }

  // The column is one of the values; with none, no row is.
  whereIn<TRef extends ColumnRef<TScope>>(column: TRef, values: readonly NonNullable<ColumnValue<TScope, TRef>>[]): this {
    return this.push({ type: "in", boolean: "and", column, values: [...values], not: false });
  }

  whereNotIn<TRef extends ColumnRef<TScope>>(column: TRef, values: readonly NonNullable<ColumnValue<TScope, TRef>>[]): this {
    return this.push({ type: "in", boolean: "and", column, values: [...values], not: true });
  }

  orWhereIn<TRef extends ColumnRef<TScope>>(column: TRef, values: readonly NonNullable<ColumnValue<TScope, TRef>>[]): this {
    return this.push({ type: "in", boolean: "or", column, values: [...values], not: false });
  }

  orWhereNotIn<TRef extends ColumnRef<TScope>>(column: TRef, values: readonly NonNullable<ColumnValue<TScope, TRef>>[]): this {
    return this.push({ type: "in", boolean: "or", column, values: [...values], not: true });
  }

  whereNull(column: ColumnRef<TScope>): this {
    return this.push({ type: "null", boolean: "and", column, not: false });
  }

  whereNotNull(column: ColumnRef<TScope>): this {
    return this.push({ type: "null", boolean: "and", column, not: true });
  }

  orWhereNull(column: ColumnRef<TScope>): this {
    return this.push({ type: "null", boolean: "or", column, not: false });
  }

  orWhereNotNull(column: ColumnRef<TScope>): this {
    return this.push({ type: "null", boolean: "or", column, not: true });
  }

  // The column is from the first value to the second, both included.
  whereBetween<TRef extends ColumnRef<TScope>>(column: TRef, values: readonly [NonNullable<ColumnValue<TScope, TRef>>, NonNullable<ColumnValue<TScope, TRef>>]): this {
    return this.push({ type: "between", boolean: "and", column, values: [values[0], values[1]], not: false });
  }

  whereNotBetween<TRef extends ColumnRef<TScope>>(column: TRef, values: readonly [NonNullable<ColumnValue<TScope, TRef>>, NonNullable<ColumnValue<TScope, TRef>>]): this {
    return this.push({ type: "between", boolean: "and", column, values: [values[0], values[1]], not: true });
  }

  orWhereBetween<TRef extends ColumnRef<TScope>>(column: TRef, values: readonly [NonNullable<ColumnValue<TScope, TRef>>, NonNullable<ColumnValue<TScope, TRef>>]): this {
    return this.push({ type: "between", boolean: "or", column, values: [values[0], values[1]], not: false });
  }

  // Compares two columns: `whereColumn("paid", "<", "total")`.
  whereColumn(first: ColumnRef<TScope>, second: ColumnRef<TScope>): this;
  whereColumn(first: ColumnRef<TScope>, operator: Operator, second: ColumnRef<TScope>): this;
  whereColumn(first: string, operatorOrSecond: string, second?: string): this {
    const on = onOf(first, operatorOrSecond, second);

    return this.push({ type: "column", boolean: "and", ...on });
  }

  orWhereColumn(first: ColumnRef<TScope>, second: ColumnRef<TScope>): this;
  orWhereColumn(first: ColumnRef<TScope>, operator: Operator, second: ColumnRef<TScope>): this;
  orWhereColumn(first: string, operatorOrSecond: string, second?: string): this {
    const on = onOf(first, operatorOrSecond, second);

    return this.push({ type: "column", boolean: "or", ...on });
  }

  // SQL as a condition, as it is, with its own bindings.
  whereRaw(sql: string, bindings: readonly Binding[] = []): this {
    return this.push({ type: "raw", boolean: "and", expression: new Expression(sql, bindings) });
  }

  orWhereRaw(sql: string, bindings: readonly Binding[] = []): this {
    return this.push({ type: "raw", boolean: "or", expression: new Expression(sql, bindings) });
  }

  // Compares a DATETIME's date (`"2026-11-21"`), year or month.
  whereDate(column: ColumnRef<TScope>, value: string): this;
  whereDate(column: ColumnRef<TScope>, operator: Operator, value: string): this;
  whereDate(column: string, operatorOrValue: string, value?: string): this {
    return this.addDate("date", column, operatorOrValue, value);
  }

  whereYear(column: ColumnRef<TScope>, value: number): this;
  whereYear(column: ColumnRef<TScope>, operator: Operator, value: number): this;
  whereYear(column: string, operatorOrValue: string | number, value?: number): this {
    return this.addDate("year", column, operatorOrValue, value);
  }

  whereMonth(column: ColumnRef<TScope>, value: number): this;
  whereMonth(column: ColumnRef<TScope>, operator: Operator, value: number): this;
  whereMonth(column: string, operatorOrValue: string | number, value?: number): this {
    return this.addDate("month", column, operatorOrValue, value);
  }

  // ---------- Groups, ordering and limits ----------

  groupBy(...columns: ColumnRef<TScope>[]): this {
    this.state.groups.push(...columns);

    return this;
  }

  groupByRaw(sql: string, bindings: readonly Binding[] = []): this {
    this.state.groups.push(new Expression(sql, bindings));

    return this;
  }

  // A condition on the groups: a column, or a selected alias (`having("total", ">", 0)`).
  having(column: ColumnRef<TScope> | (keyof TRow & string), operator: Operator, value: Binding): this {
    this.state.havings.push({ type: "basic", boolean: "and", column, operator: operatorOf(operator), value });

    return this;
  }

  orHaving(column: ColumnRef<TScope> | (keyof TRow & string), operator: Operator, value: Binding): this {
    this.state.havings.push({ type: "basic", boolean: "or", column, operator: operatorOf(operator), value });

    return this;
  }

  havingRaw(sql: string, bindings: readonly Binding[] = []): this {
    this.state.havings.push({ type: "raw", boolean: "and", expression: new Expression(sql, bindings) });

    return this;
  }

  // Orders by a column, or a selected alias.
  orderBy(column: ColumnRef<TScope> | (keyof TRow & string), direction: Direction = "asc"): this {
    this.state.orders.push({ column, direction: directionOf(direction) });

    return this;
  }

  orderByDesc(column: ColumnRef<TScope> | (keyof TRow & string)): this {
    return this.orderBy(column, "desc");
  }

  orderByRaw(sql: string, bindings: readonly Binding[] = []): this {
    this.state.orders.push({ expression: new Expression(sql, bindings) });

    return this;
  }

  // Newest first, by `created_at` unless another column is named.
  latest(column?: ColumnRef<TScope> | (keyof TRow & string)): this;
  latest(column = "created_at"): this {
    this.state.orders.push({ column, direction: "desc" });

    return this;
  }

  oldest(column?: ColumnRef<TScope> | (keyof TRow & string)): this;
  oldest(column = "created_at"): this {
    this.state.orders.push({ column, direction: "asc" });

    return this;
  }

  inRandomOrder(): this {
    return this.orderByRaw("rand()");
  }

  // Forgets how it was ordered.
  reorder(): this {
    this.state.orders = [];

    return this;
  }

  limit(count: number): this {
    this.state.limit = countOf("limit", count);

    return this;
  }

  take(count: number): this {
    return this.limit(count);
  }

  offset(count: number): this {
    this.state.offset = countOf("offset", count);

    return this;
  }

  skip(count: number): this {
    return this.offset(count);
  }

  // The page's rows, the first page being 1.
  forPage(page: number, perPage = 15): this {
    if(!Number.isInteger(page) || page < 1)
      throw new RangeError(`A page is a whole number from 1; it was ${page}.`);

    return this.limit(perPage).offset((page - 1) * perPage);
  }

  // A page of its rows and how many there are in all (H69), as Laravel's paginate(): the page is the request's `?page=` unless `page` is given (a page that isn't a whole number from 1 is the first, being what
  // someone typed), and the links keep the request's query string, so a filter isn't lost on the next page. It counts first, on a copy with no limit or offset, and reads the page on another — through a model's query, so
  // its scopes and the relations it loads apply — and reads none at all when the page is past the last. How many to a page is the caller's, so one that isn't a whole number from 1 is an error: cap a user's own.
  async paginate(perPage = 15, options: PaginateOptions = {}): Promise<LengthAwarePaginator<TRow>> {
    const size = cleanPerPage(perPage);
    const settings = paginationOf(options);
    const counting = this.clone();

    counting.state.limit = null;
    counting.state.offset = null;

    const total = await counting.count();
    const rows = (settings.page - 1) * size < total ? await this.clone().forPage(settings.page, size).get() : [];

    return new LengthAwarePaginator(Collection.make<TRow>(rows), total, size, settings.page, settings);
  }

  // A page of its rows and whether there's another (H69), as Laravel's simplePaginate(): one row more than a page is read to know, and nothing is counted.
  async simplePaginate(perPage = 15, options: PaginateOptions = {}): Promise<Paginator<TRow>> {
    const size = cleanPerPage(perPage);
    const settings = paginationOf(options);
    const offset = (settings.page - 1) * size;
    const rows = Number.isSafeInteger(offset) ? await this.clone().limit(size + 1).offset(offset).get() : [];

    return new Paginator(Collection.make<TRow>(rows), size, settings.page, settings);
  }

  // Locks the rows it reads until the transaction ends (`for update`), so no other transaction changes them.
  lockForUpdate(): this {
    this.state.lock = "update";

    return this;
  }

  // Locks the rows it reads against being changed, letting others read them (`for share`).
  sharedLock(): this {
    this.state.lock = "share";

    return this;
  }

  // ---------- Building ----------

  // Calls the callback with the builder when the value is truthy (the otherwise one when it isn't), for a part
  // of a query that depends on something: `when(search, (query, search) => query.where("number", "like", …))`.
  // The callback changes the builder; what it gives back is ignored, so it can't select or join.
  when<TValue>(value: TValue, callback: (query: this, value: Exclude<TValue, Falsy>) => unknown, otherwise?: (query: this) => unknown): this {
    if(isTruthy(value))
      callback(this, value);
    else
      otherwise?.(this);

    return this;
  }

  // A copy of the builder, changed apart from it — of its own class, a model query's a model query.
  clone(): this {
    const copy: unknown = Object.assign(Object.create(Object.getPrototypeOf(this)), this);

    if(!isCopyOf(copy, this))
      throw new Error("A query builder couldn't be copied.");

    copy.current = copyState(this.state);

    return copy;
  }

  // The query's SQL and bindings, as get() would run them.
  toSql(): CompiledQuery {
    return compileSelect(this.executable());
  }

  // ---------- Reading ----------

  async get(): Promise<TRow[]> {
    return this.rows(compileSelect(this.executable()));
  }

  // The first row, or null.
  async first(): Promise<TRow | null> {
    const state = copyState(this.executable());

    state.limit = 1;

    return (await this.rows(compileSelect(state)))[0] ?? null;
  }

  // The one row there is: a RecordsNotFoundError when there's none, a MultipleRecordsFoundError when there's
  // more.
  async sole(): Promise<TRow> {
    const state = copyState(this.executable());

    state.limit = 2;

    const rows = await this.rows(compileSelect(state));
    const [row] = rows;

    if(!row)
      throw new RecordsNotFoundError();

    if(rows.length > 1)
      throw new MultipleRecordsFoundError(rows.length);

    return row;
  }

  // The row whose `id` is this, or null.
  async find(id: KeyOf<TTable>): Promise<TRow | null> {
    const state = copyState(this.executable());

    state.wheres.push({ type: "basic", boolean: "and", column: `${aliasOf(state.from)}.id`, operator: "=", value: id });
    state.limit = 1;

    return (await this.rows(compileSelect(state)))[0] ?? null;
  }

  // The first row's value of the column, or null.
  async value<TRef extends ColumnRef<TScope>>(column: TRef): Promise<ColumnValue<TScope, TRef> | null> {
    const state = copyState(this.executable());

    state.columns = [`${column} as coven_value`];
    state.limit = 1;

    const query = compileSelect(state);
    const row = await this.connection.selectOne(query.sql, query.bindings);
    const value = row?.["coven_value"] ?? null;

    return isColumnValue<ColumnValue<TScope, TRef>>(value) ? value : null;
  }

  // Each row's value of the column.
  async pluck<TRef extends ColumnRef<TScope>>(column: TRef): Promise<ColumnValue<TScope, TRef>[]> {
    const state = copyState(this.executable());

    state.columns = [`${column} as coven_value`];

    const query = compileSelect(state);
    const values = (await this.connection.select(query.sql, query.bindings)).map((row) => row["coven_value"]);

    return values.filter((value) => isColumnValue<ColumnValue<TScope, TRef>>(value));
  }

  async exists(): Promise<boolean> {
    const query = compileExists(this.executable());

    return Boolean(await this.connection.scalar(query.sql, query.bindings));
  }

  async doesntExist(): Promise<boolean> {
    return !await this.exists();
  }

  // How many rows there are (with a column, how many have it not null); a grouped or limited query's rows
  // counted as they are.
  async count(column?: ColumnRef<TScope>): Promise<number> {
    return Number(await this.aggregate("count", column ?? null));
  }

  async min<TRef extends ColumnRef<TScope>>(column: TRef): Promise<NonNullable<ColumnValue<TScope, TRef>> | null> {
    const value = await this.aggregate("min", column);

    return value !== null && isColumnValue<NonNullable<ColumnValue<TScope, TRef>>>(value) ? value : null;
  }

  async max<TRef extends ColumnRef<TScope>>(column: TRef): Promise<NonNullable<ColumnValue<TScope, TRef>> | null> {
    const value = await this.aggregate("max", column);

    return value !== null && isColumnValue<NonNullable<ColumnValue<TScope, TRef>>>(value) ? value : null;
  }

  // The column's total, 0 when there are no rows: a number for a column of numbers (a sum of BIGINTs checked to
  // be a safe integer), and a DECIMAL's sum as its digits.
  async sum<TRef extends ColumnRef<TScope>>(column: TRef): Promise<SumOf<ColumnValue<TScope, TRef>>> {
    const value = await this.aggregate("sum", column);
    const total = typeof value == "string" && /^-?\d+$/.test(value) ? safeInteger(value, column) : value;

    if(isColumnValue<SumOf<ColumnValue<TScope, TRef>>>(total))
      return total;

    throw new Error(`sum(${column}) gave nothing back.`);
  }

  // The column's average as a number, or null when there are no rows.
  async avg(column: ColumnRef<TScope>): Promise<number | null> {
    const value = await this.aggregate("avg", column);

    return value === null ? null : Number(value);
  }

  // ---------- Writing ----------

  // Inserts a row, or rows; a column a row leaves out is given its default.
  async insert(values: Insertable<TableOf<TTable>> | readonly Insertable<TableOf<TTable>>[]): Promise<void> {
    this.assertWritable();

    const rows = rowsOf(values);

    if(rows.length) {
      const query = compileInsert(this.state.from, rows);

      await this.connection.insert(query.sql, query.bindings);
    }
  }

  // Inserts a row, giving back the id the database made for it.
  async insertGetId(values: Insertable<TableOf<TTable>>): Promise<number> {
    this.assertWritable();

    const query = compileInsert(this.state.from, rowsOf(values));

    return (await this.connection.insert(query.sql, query.bindings)).insertId;
  }

  // Inserts the rows, leaving out any a unique key already has (`insert ignore`); gives back how many it added.
  async insertOrIgnore(values: Insertable<TableOf<TTable>> | readonly Insertable<TableOf<TTable>>[]): Promise<number> {
    this.assertWritable();

    const rows = rowsOf(values);

    if(!rows.length)
      return 0;

    const query = compileInsert(this.state.from, rows, { ignore: true });

    return (await this.connection.insert(query.sql, query.bindings)).affectedRows;
  }

  // Inserts the rows, updating those a unique key already has: their `update` columns, or every column given.
  // Gives back what MySQL counts — 1 for each row added, 2 for each changed.
  async upsert(values: Insertable<TableOf<TTable>> | readonly Insertable<TableOf<TTable>>[], update: readonly (keyof Insertable<TableOf<TTable>> & string)[] = []): Promise<number> {
    this.assertWritable();

    const rows = rowsOf(values);

    if(!rows.length)
      return 0;

    const query = compileInsert(this.state.from, rows, { update });

    return (await this.connection.insert(query.sql, query.bindings)).affectedRows;
  }

  // Updates the rows the query matches, giving back how many it matched.
  async update(values: Updatable<TableOf<TTable>>): Promise<number> {
    this.assertWritable();

    const query = compileUpdate(this.executable(), recordOf(values));

    return this.connection.update(query.sql, query.bindings);
  }

  // Adds to a column of numbers (and sets others too), giving back how many rows it matched.
  async increment(column: NumericColumnRef<TScope>, amount = 1, extra: Updatable<TableOf<TTable>> = {}): Promise<number> {
    this.assertWritable();

    if(!Number.isFinite(amount))
      throw new RangeError(`increment() adds a number; it was given ${amount}.`);

    const query = compileUpdate(this.executable(), { ...recordOf(extra), [column]: new Expression(`${wrap(column)} + ?`, [amount]) });

    return this.connection.update(query.sql, query.bindings);
  }

  async decrement(column: NumericColumnRef<TScope>, amount = 1, extra: Updatable<TableOf<TTable>> = {}): Promise<number> {
    return this.increment(column, -amount, extra);
  }

  // Deletes the rows the query matches — or the row whose `id` is this — giving back how many it deleted.
  async delete(id?: KeyOf<TTable>): Promise<number> {
    this.assertWritable();

    const state = copyState(this.executable());

    if(id !== undefined)
      state.wheres.push({ type: "basic", boolean: "and", column: `${aliasOf(state.from)}.id`, operator: "=", value: id });

    const query = compileDelete(state);

    return this.connection.delete(query.sql, query.bindings);
  }

  // Empties the table, every row of it, whatever the query matches.
  async truncate(): Promise<void> {
    this.assertWritable();

    const query = compileTruncate(this.state);

    await this.connection.statement(query.sql, query.bindings);
  }

  // ---------- Within ----------

  // The connection it runs on, for a builder extending it.
  // Says no to a write the query's model can't make (a read-only model, H57); a plain builder writes whatever it's asked.
  protected assertWritable(): void {}

  protected connectionOf(): Connection {
    return this.connection;
  }

  protected get state(): QueryState {
    if(!this.current)
      throw new Error("This query builder was changed into another by select(), addSelect(), selectRaw() or a join, "
        + "whose type says what its rows are now; go on with the builder that gave back (or clone() first, to keep both).");

    return this.current;
  }

  // The state a query runs with: its own — a model query's has its model's global scopes applied (H55), without changing the query itself.
  protected executable(): QueryState {
    return this.state;
  }

  // Hands the state on to the builder a select or a join gives back, so this one can't be used again.
  protected retire(_scoped = true) {
    const state = this.state;

    this.current = null;

    return state;
  }

  protected push(where: Where): this {
    this.state.wheres.push(where);

    return this;
  }

  private addWhere(boolean: Conjunction, args: WhereArgs<TScope, TTable, TRow, TSelected>): this {
    if(args.length == 1) {
      const [first] = args;

      if(typeof first == "function")
        return this.addGroup(boolean, first, false);

      const wheres: Where[] = Object.entries(first).filter(([, value]) => value !== undefined)
        .map(([column, value]) => ({ type: "basic", boolean: "and", column, operator: "=", value }));

      return this.push({ type: "nested", boolean, wheres, not: false });
    }

    if(args.length == 2)
      return this.push({ type: "basic", boolean, column: args[0], operator: "=", value: args[1] });

    return this.push({ type: "basic", boolean, column: args[0], operator: operatorOf(args[1]), value: args[2] });
  }

  private addGroup(boolean: Conjunction, group: (query: QueryBuilder<TScope, TTable, TRow, TSelected>) => unknown, not: boolean): this {
    const state = emptyState(this.state.from);

    group(new QueryBuilder(this.connection, state));

    return this.push({ type: "nested", boolean, wheres: state.wheres, not });
  }

  private addDate(part: "date" | "year" | "month", column: string, operatorOrValue: string | number, value?: string | number): this {
    const [operator, compared] = value === undefined ? ["=", operatorOrValue] : [operatorOf(String(operatorOrValue)), value];

    return this.push({ type: "date", boolean: "and", part, column, operator, value: compared });
  }

  protected async rows(query: CompiledQuery): Promise<TRow[]> {
    const rows = await this.connection.select(query.sql, query.bindings);

    if(!isRowList<TRow>(rows))
      throw new Error("A query gave back something other than rows.");

    return rows;
  }

  private async aggregate(fn: "count" | "min" | "max" | "sum" | "avg", column: string | null): Promise<unknown> {
    const query = compileAggregate(this.executable(), fn, column);

    return this.connection.scalar(query.sql, query.bindings);
  }
}
