import type Connection from "#database/Connection";

// The types of the database's tables, as a declaration file (H9): `CovenTables`, for the query builder, read from
// MySQL's information_schema after migrating, to be written beside the app's code (`database/tables.d.ts`) and
// written again whenever a migration changes a table, rather than edited. `coven`'s command (step 3) calls it.
//
// A column's type is what the driver gives back for it: an integer, FLOAT or DOUBLE a number (a BIGINT among
// them); a DECIMAL, text, a date or time a string; an ENUM its values; JSON `Json`; bytes a Buffer. One that
// may be null is `| null`. AUTO_INCREMENT and generated columns are `Generated<…>`, and so is every column of a view (H57), so nothing can be
// written to one by type; those with a default, `Default<…>`.
export async function tableTypes(connection: Connection, options: TableTypesOptions = {}): Promise<string> {
  const module = options.module ?? "@coven-js/coven";
  const exclude = new Set(options.exclude ?? []);
  const rows = await connection.select(`select table_name as \`table\`, column_name as \`column\`, data_type as \`type\`,
    column_type as \`definition\`, is_nullable as \`nullable\`, column_default as \`default\`, extra as \`extra\`
    from information_schema.columns where table_schema = database() order by table_name, ordinal_position`);
  const views = new Set((await connection.select("select table_name as `name` from information_schema.views where table_schema = database()")).map((row) => String(row["name"])));
  const tables = new Map<string, string[]>();
  const used = new Set<string>();

  for(const row of rows) {
    const column = columnOf(row);

    if(exclude.has(column.table))
      continue;

    let type = typeOf(column.type, column.definition);

    if(type == "Json")
      used.add("Json");

    if(column.nullable && type != "Json")
      type += " | null";

    if(views.has(column.table) || /auto_increment|virtual generated|stored generated/i.test(column.extra)) {
      type = `Generated<${type}>`;
      used.add("Generated");
    } else if(column.default !== null || /default_generated/i.test(column.extra)) {
      type = `Default<${type}>`;
      used.add("Default");
    }

    const lines = tables.get(column.table) ?? [];

    lines.push(`      ${keyOf(column.column)}: ${type};`);
    tables.set(column.table, lines);
  }

  const imports = used.size ? `import type { ${[...used].sort().join(", ")} } from ${JSON.stringify(module)};\n\n` : "export {};\n\n";
  const body = [...tables].map(([table, lines]) => `    ${keyOf(table)}: {\n${lines.join("\n")}\n    };`).join("\n");

  return "// The database's tables, as the query builder knows them: written by Coven from the database, after "
    + "migrating.\n// Write it again when a migration changes a table, rather than editing it.\n"
    + imports
    + `declare module ${JSON.stringify(module)} {\n  interface CovenTables {\n${body}\n  }\n}\n`;
}

export interface TableTypesOptions {
  // The module whose CovenTables it declares: `@coven-js/coven` unless said (`@coven-js/database` without the
  // umbrella package).
  readonly module?: string;
  // Tables left out, as the migrations' own table (step 3).
  readonly exclude?: readonly string[];
}

interface ColumnInfo {
  table: string;
  column: string;
  type: string;
  definition: string;
  nullable: boolean;
  default: unknown;
  extra: string;
}

function columnOf(row: Readonly<Record<string, unknown>>): ColumnInfo {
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

function typeOf(type: string, definition: string) {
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

function keyOf(name: string) {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
}
