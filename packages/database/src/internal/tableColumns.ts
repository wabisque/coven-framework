import type Connection from "#database/Connection";

export interface ColumnInfo {
  table: string;
  column: string;
  type: string;
  definition: string;
  nullable: boolean;
  default: unknown;
  extra: string;
}

export function columnOf(row: Readonly<Record<string, unknown>>): ColumnInfo {
  const text = (key: string) => {
    const value = row[key];

    return typeof value == "string" ? value : value instanceof Uint8Array ? Buffer.from(value).toString() : "";
  };

  return {
    table: text("table"),
    column: text("column"),
    type: text("type").toLowerCase(),
    definition: text("definition"),
    nullable: text("nullable") == "YES",
    default: row["default"] ?? null,
    extra: text("extra"),
  };
}

const NUMBERS = new Set(["tinyint", "smallint", "mediumint", "int", "integer", "bigint", "float", "double", "real", "year"]);
const BYTES = new Set(["binary", "varbinary", "tinyblob", "blob", "mediumblob", "longblob", "bit"]);

export function typeOf(type: string, definition: string) {
  if(NUMBERS.has(type))
    return "number";

  if(type == "enum") {
    const values = [...definition.matchAll(/'((?:[^']|'')*)'/g)].map((match) => JSON.stringify((match[1] ?? "").replaceAll("''", "'")));

    return values.length ? values.join(" | ") : "string";
  }

  if(type == "json")
    return "Json";

  if(BYTES.has(type))
    return "Buffer";

  if(["geometry", "point", "linestring", "polygon", "multipoint", "multilinestring", "multipolygon", "geomcollection", "geometrycollection"].includes(type))
    return "unknown";

  return "string";
}

export function keyOf(name: string) {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
}

// What a table's columns are, for what's written from them (`make:factory`, H72): the same reading of information_schema `tableTypes()` makes — so a column is *required* exactly when its type has no
// `Generated<>`, no `Default<>` and no null — with what the type alone doesn't say: the database's own type (a DECIMAL and a date are both `string` there), its length, the table a foreign key points at.
// Null if the table isn't there.
export async function describeTable(connection: Connection, table: string): Promise<TableColumn[] | null> {
  const rows = await connection.select(`select table_name as \`table\`, column_name as \`column\`, data_type as \`type\`,
    column_type as \`definition\`, is_nullable as \`nullable\`, column_default as \`default\`, extra as \`extra\`,
    character_maximum_length as \`length\`
    from information_schema.columns where table_schema = database() and table_name = ? order by ordinal_position`, [table]);

  if(!rows.length)
    return null;

  const isView = (await connection.select("select table_name as `name` from information_schema.views where table_schema = database() and table_name = ?", [table])).length > 0;
  const references = new Map((await connection.select(`select column_name as \`column\`, referenced_table_name as \`target\`
    from information_schema.key_column_usage where table_schema = database() and table_name = ? and referenced_table_name is not null`, [table]))
    .map((row) => [String(row["column"]), String(row["target"])]));

  return rows.map((row) => {
    const column = columnOf(row);
    const type = typeOf(column.type, column.definition);
    const length = Number(row["length"]);
    const filled = isView || /auto_increment|virtual generated|stored generated/i.test(column.extra) || column.default !== null || /default_generated/i.test(column.extra);

    return {
      name: column.column,
      type: column.type,
      definition: column.definition,
      length: Number.isFinite(length) && length > 0 ? length : null,
      // Json and unknown include null, so inserting a row may leave them out as it may a column that is.
      required: !filled && !column.nullable && type != "Json" && type != "unknown",
      references: references.get(column.column) ?? null,
      values: column.type == "enum" ? [...column.definition.matchAll(/'((?:[^']|'')*)'/g)].map((match) => (match[1] ?? "").replaceAll("''", "'")) : [],
      view: isView,
    };
  });
}

export interface TableColumn {
  readonly name: string;
  // MySQL's data type, lower case: `int`, `varchar`, `decimal`, `datetime`…
  readonly type: string;
  // Its full definition, `varchar(255)`, `tinyint(1)`, `enum('a','b')`.
  readonly definition: string;
  // The most characters it holds, for text.
  readonly length: number | null;
  // Whether inserting a row has to give it (the type has no `Generated<>`, `Default<>` or null).
  readonly required: boolean;
  // The table it's a foreign key to.
  readonly references: string | null;
  // An enum's values.
  readonly values: readonly string[];
  // Whether the table is a view, whose columns are all `Generated<>`.
  readonly view: boolean;
}
