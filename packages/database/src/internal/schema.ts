import type { Binding } from "#database";
import type { ColumnDefault, ForeignKeyAttributes, TriggerEvent, TriggerOrder, ViewOptions } from "#schema";
import Expression from "#query/Expression";
import type Blueprint from "#schema/Blueprint";
import type ColumnDefinition from "#schema/ColumnDefinition";
import { wrap } from "#internal/grammar";

// MySQL's schema grammar (H12): a blueprint as the statements that make or change its table — the table and
// its columns first, then its indexes and keys, in order — as Laravel's is. DDL can't take bindings, so a
// default is written as a literal, quoted.

export function columnsOf(columns: string | readonly string[]): readonly string[] {
  return typeof columns == "string" ? [columns] : columns;
}

// An index's name as Laravel gives it: `invoices_contact_id_foreign`, `invoices_number_unique`.
export function indexName(table: string, columns: readonly string[], type: string) {
  return `${table}_${columns.join("_")}_${type}`.toLowerCase().replace(/[-.]/g, "_");
}

export function foreignKeyAttributes(table: string, columns: readonly string[], name?: string): ForeignKeyAttributes {
  return { columns, name: name ?? indexName(table, columns, "foreign"), on: null, references: ["id"], onDelete: null, onUpdate: null };
}

// The table a foreignId() references, as Laravel guesses it: the column's name without `_id`, made plural —
// `contact_id` → `contacts`, `category_id` → `categories`.
export function tableForForeignId(column: string, key: string) {
  const singular = column.endsWith(`_${key}`) ? column.slice(0, -(key.length + 1)) : column;

  return plural(singular);
}

function plural(word: string) {
  if(/[^aeiou]y$/i.test(word))
    return `${word.slice(0, -1)}ies`;

  if(/(s|x|z|ch|sh)$/i.test(word))
    return `${word}es`;

  return `${word}s`;
}

// The indexes a column can ask for itself.
const INDEX_TYPES: readonly ("primary" | "unique" | "index" | "fulltext")[] = ["primary", "unique", "index", "fulltext"];

export function compileBlueprint(blueprint: Blueprint): string[] {
  const table = wrap(blueprint.table);
  const statements: string[] = [];
  const added = blueprint.columns.filter((column) => !column.attributes.change);
  const changed = blueprint.columns.filter((column) => column.attributes.change);

  if(blueprint.creating) {
    if(!added.length)
      throw new Error(`Schema.create("${blueprint.table}") was given no columns.`);

    const options = [
      blueprint.engine ? `engine = ${blueprint.engine}` : "",
      blueprint.charset ? `default character set ${blueprint.charset}` : "",
      blueprint.collation ? `collate ${quote(blueprint.collation)}` : "",
      blueprint.comment === null ? "" : `comment = ${quote(blueprint.comment)}`,
    ].filter(Boolean);

    statements.push(`create table ${table} (${added.map(definitionOf).join(", ")})${options.length ? ` ${options.join(" ")}` : ""}`);
  } else {
    if(added.length)
      statements.push(`alter table ${table} ${added.map((column) => `add ${definitionOf(column)}`).join(", ")}`);

    if(changed.length)
      statements.push(`alter table ${table} ${changed.map((column) => `modify ${definitionOf(column)}`).join(", ")}`);
  }

  for(const column of blueprint.columns) {
    for(const type of INDEX_TYPES) {
      const given = column.indexes[type];

      if(given)
        statements.push(indexStatement(table, type, [column.name], typeof given == "string" ? given : indexName(blueprint.table, [column.name], type)));
    }
  }

  for(const column of blueprint.columns) {
    if(column.attributes.check !== undefined)
      statements.push(checkStatement(table, `${blueprint.table}_${column.name}_check`, column.attributes.check));
  }

  for(const command of blueprint.commands) {
    switch(command.type) {
      case "check":
        statements.push(checkStatement(table, command.name, command.expression));
        break;
      case "dropCheck":
        statements.push(`alter table ${table} drop check ${wrap(command.name)}`);
        break;
      case "primary":
      case "unique":
      case "index":
      case "fulltext":
        statements.push(indexStatement(table, command.type, command.columns, command.name));
        break;
      case "foreign":
        statements.push(foreignStatement(table, command.key));
        break;
      case "dropColumn":
        statements.push(`alter table ${table} ${command.columns.map((column) => `drop ${wrap(column)}`).join(", ")}`);
        break;
      case "renameColumn":
        statements.push(`alter table ${table} rename column ${wrap(command.from)} to ${wrap(command.to)}`);
        break;
      case "dropPrimary":
        statements.push(`alter table ${table} drop primary key`);
        break;
      case "dropIndex":
      case "dropUnique":
      case "dropFulltext":
        statements.push(`alter table ${table} drop index ${wrap(command.name)}`);
        break;
      case "dropForeign":
        statements.push(`alter table ${table} drop foreign key ${wrap(command.name)}`);
        break;
      case "renameIndex":
        statements.push(`alter table ${table} rename index ${wrap(command.from)} to ${wrap(command.to)}`);
        break;
      case "rename":
        statements.push(`rename table ${table} to ${wrap(command.to)}`);
        break;
    }
  }

  for(const key of blueprint.foreignKeys)
    statements.push(foreignStatement(table, key.attributes));

  return statements;
}

function indexStatement(table: string, type: "primary" | "unique" | "index" | "fulltext", columns: readonly string[], name: string) {
  const list = columns.map(wrap).join(", ");

  return type == "primary" ? `alter table ${table} add primary key (${list})` : `alter table ${table} add ${type} ${wrap(name)}(${list})`;
}

function checkStatement(table: string, name: string, expression: string | Expression) {
  return `alter table ${table} add constraint ${wrap(name)} check (${ddl(expression, `the check ${name}`)})`;
}

// SQL for a definition: DDL can't take bindings, so an Expression with any is refused.
function ddl(expression: string | Expression, what: string) {
  if(typeof expression == "string")
    return expression;

  if(expression.bindings.length)
    throw new Error(`${what} is an Expression with bindings, and DDL can't bind them: write the values into the SQL.`);

  return expression.sql;
}

function foreignStatement(table: string, key: Readonly<ForeignKeyAttributes>) {
  if(!key.on)
    throw new Error(`The foreign key ${key.name} doesn't say the table it references: add .on("table").`);

  return [
    `alter table ${table} add constraint ${wrap(key.name)} foreign key (${key.columns.map(wrap).join(", ")})`,
    `references ${wrap(key.on)} (${key.references.map(wrap).join(", ")})`,
    key.onDelete ? `on delete ${key.onDelete}` : "",
    key.onUpdate ? `on update ${key.onUpdate}` : "",
  ].filter(Boolean).join(" ");
}

// A column as `create table` and `alter table` write it.
function definitionOf(column: ColumnDefinition) {
  const attributes = column.attributes;
  const parts = [wrap(column.name), typeOf(column)];

  if(attributes.unsigned)
    parts.push("unsigned");

  if(attributes.charset)
    parts.push(`character set ${attributes.charset}`);

  if(attributes.collation)
    parts.push(`collate ${quote(attributes.collation)}`);

  if(attributes.generated) {
    if("default" in attributes || attributes.useCurrent || attributes.autoIncrement)
      throw new Error(`The generated column ${column.name} can't have a default, useCurrent() or autoIncrement(): MySQL fills it from its expression.`);

    parts.push(`as (${ddl(attributes.generated.expression, `The generated column ${column.name}'s expression`)}) ${attributes.generated.stored ? "stored" : "virtual"}`);
  }

  parts.push(attributes.nullable ? "null" : "not null");

  if(attributes.useCurrent)
    parts.push(`default ${current(attributes.precision)}`);
  else if("default" in attributes && attributes.default !== undefined)
    parts.push(`default ${literal(attributes.default)}`);

  if(attributes.useCurrentOnUpdate)
    parts.push(`on update ${current(attributes.precision)}`);

  if(attributes.autoIncrement)
    parts.push("auto_increment primary key");

  if(attributes.comment !== undefined)
    parts.push(`comment ${quote(attributes.comment)}`);

  if(attributes.after)
    parts.push(`after ${wrap(attributes.after)}`);
  else if(attributes.first)
    parts.push("first");

  return parts.join(" ");
}

function typeOf(column: ColumnDefinition) {
  const { length, precision, scale, values } = column.attributes;
  const timed = (name: string) => precision ? `${name}(${precision})` : name;

  switch(column.type) {
    case "bigInteger": return "bigint";
    case "integer": return "int";
    case "mediumInteger": return "mediumint";
    case "smallInteger": return "smallint";
    case "tinyInteger": return "tinyint";
    case "boolean": return "tinyint(1)";
    case "decimal": return `decimal(${precision ?? 8}, ${scale ?? 2})`;
    case "float": return `float(${precision ?? 53})`;
    case "double": return "double";
    case "char": return `char(${length ?? 255})`;
    case "string": return `varchar(${length ?? 255})`;
    case "tinyText": return "tinytext";
    case "text": return "text";
    case "mediumText": return "mediumtext";
    case "longText": return "longtext";
    case "date": return "date";
    case "dateTime": return timed("datetime");
    case "time": return timed("time");
    case "timestamp": return timed("timestamp");
    case "year": return "year";
    case "json": return "json";
    case "enum": return `enum(${(values ?? []).map(quote).join(", ")})`;
    case "uuid": return "char(36)";
    case "ulid": return "char(26)";
    case "binary": return length === undefined ? "blob" : `varbinary(${length})`;
  }
}

function current(precision: number | undefined) {
  return precision ? `current_timestamp(${precision})` : "current_timestamp";
}

// A default as SQL: text quoted, a boolean 1 or 0, SQL as it is.
function literal(value: ColumnDefault) {
  if(value instanceof Expression)
    return value.sql;

  if(value === null)
    return "null";

  if(typeof value == "boolean")
    return value ? "1" : "0";

  if(typeof value == "number") {
    if(!Number.isFinite(value))
      throw new RangeError(`A column can't default to ${value}.`);

    return String(value);
  }

  return quote(value);
}

// Text as a MySQL string literal: a quote doubled, a backslash escaped.
function quote(text: string) {
  return `'${text.replaceAll("\\", "\\\\").replaceAll("'", "''")}'`;
}

export function compileDrop(table: string, ifExists: boolean) {
  return `drop table ${ifExists ? "if exists " : ""}${wrap(table)}`;
}

// ---------- Views and triggers (H57) ----------

// A value as SQL text, for what DDL can't bind: a view's query has no placeholders, so the values it was built with are written into it, quoted.
function bound(value: Binding): string {
  if(value === null)
    return "null";

  if(typeof value == "boolean")
    return value ? "1" : "0";

  if(typeof value == "number") {
    if(!Number.isFinite(value))
      throw new RangeError(`A view's query can't hold ${value}.`);

    return String(value);
  }

  if(typeof value == "bigint")
    return value.toString();

  if(typeof value == "string")
    return quote(value);

  if(value instanceof Date) {
    const text = value.toISOString();

    return quote(`${text.slice(0, 10)} ${text.slice(11, value.getUTCMilliseconds() ? 23 : 19)}`);
  }

  throw new TypeError("A view's query can only hold text, numbers, booleans, dates and null as values.");
}

// A query's SQL with its placeholders replaced by its values, skipping any `?` inside a quoted string or name.
export function inlineBindings(sql: string, bindings: readonly Binding[]): string {
  let out = "";
  let used = 0;

  for(let index = 0; index < sql.length; index++) {
    const char = sql.charAt(index);

    if(char == "'" || char == '"' || char == "`") {
      let end = index + 1;

      while(end < sql.length) {
        const here = sql.charAt(end);

        if(here == "\\" && char != "`")
          end += 2;
        else if(here == char && sql.charAt(end + 1) == char)
          end += 2;
        else if(here == char)
          break;
        else
          end++;
      }

      out += sql.slice(index, end + 1);
      index = end;
    } else if(char == "?") {
      if(used >= bindings.length)
        throw new Error("A view's query has more placeholders than values.");

      out += bound(bindings[used++] as Binding);
    } else
      out += char;
  }

  if(used != bindings.length)
    throw new Error("A view's query has more values than placeholders.");

  return out;
}

export function compileView(name: string, select: string, bindings: readonly Binding[], options: ViewOptions, replace: boolean): string {
  if(!name)
    throw new Error("A view needs a name.");

  const query = inlineBindings(select, bindings).trim().replace(/;+$/, "");

  if(!/^\(*\s*(select|with)\b/i.test(query))
    throw new Error(`The view "${name}" must be made of a select.`);

  const columns = options.columns?.length ? ` (${options.columns.map(wrap).join(", ")})` : "";
  const check = options.check ? ` with ${options.check == "local" ? "local" : "cascaded"} check option` : "";

  return `create${replace ? " or replace" : ""} view ${wrap(name)}${columns} as ${query}${check}`;
}

export function compileDropView(name: string, ifExists: boolean) {
  return `drop view ${ifExists ? "if exists " : ""}${wrap(name)}`;
}

const TRIGGER_EVENT = /^(before|after) (insert|update|delete)$/;

// A trigger as one statement: for each row, its body one statement, or several in a `begin … end` (MySQL takes the whole statement at once, so no
// DELIMITER is needed). Triggers are named per database, not per table.
export function compileTrigger(name: string, table: string, event: TriggerEvent, body: string | readonly string[], order: TriggerOrder): string {
  if(!name || !table)
    throw new Error("A trigger needs a name and a table.");

  if(!TRIGGER_EVENT.test(event))
    throw new Error(`A trigger's event is "before" or "after" insert, update or delete, as "after update"; it was ${JSON.stringify(event)}.`);

  const statements = (typeof body == "string" ? [body] : body).map((statement) => statement.trim().replace(/;+$/, "")).filter(Boolean);

  if(!statements.length)
    throw new Error(`The trigger "${name}" has no body.`);

  // One statement goes as it is (a `begin … end` of the app's own too); several are wrapped.
  const whole = statements.length == 1 ? statements.join() : `begin ${statements.join("; ")}; end`;
  const position = order.follows ? ` follows ${wrap(order.follows)}` : order.precedes ? ` precedes ${wrap(order.precedes)}` : "";

  return `create trigger ${wrap(name)} ${event} on ${wrap(table)} for each row${position} ${whole}`;
}

export function compileDropTrigger(name: string, ifExists: boolean) {
  return `drop trigger ${ifExists ? "if exists " : ""}${wrap(name)}`;
}
