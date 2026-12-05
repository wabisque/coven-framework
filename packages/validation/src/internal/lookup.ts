import { DB } from "@coven-js/database";

// What `unique` and `exists` ask the database (H50): a table, as its name or as a model class's (the class made once, for its table's name), and how many rows have a value in a column, with other columns' values
// asked of too and, for `unique`, a key that's left out (the row being updated).
export type Source = string | (new (attributes?: never) => { getTable(): string; getKeyName(): string });

export type Scalar = string | number | bigint | boolean;

export interface Lookup {
  readonly table: string;
  readonly keyName: string | null;
  readonly column: string;
  readonly value: Scalar;
  readonly where: ReadonlyArray<readonly [string, Scalar | null]>;
  readonly except: { readonly column: string; readonly value: Scalar } | null;
  readonly connection: string | null;
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function tableOf(source: Source): { table: string; keyName: string | null } {
  if(typeof source == "string")
    return { table: source, keyName: null };

  const model = new source();

  return { table: model.getTable(), keyName: model.getKeyName() };
}

// A column or table name as SQL, quoted; one that isn't a name (a field of the request's, a typo) is refused rather than sent.
function quoted(name: string, what: string): string {
  if(!IDENTIFIER.test(name))
    throw new Error(`${what} "${name}" isn't a name a rule can look up: letters, digits and underscores.`);

  return `\`${name}\``;
}

export function isScalar(value: unknown): value is Scalar {
  return ["string", "number", "bigint", "boolean"].includes(typeof value);
}

export async function rowsMatching(lookup: Lookup): Promise<number> {
  const conditions = [`${quoted(lookup.column, "The column")} = ?`];
  const bindings: Scalar[] = [lookup.value];

  for(const [column, value] of lookup.where) {
    if(value === null) {
      conditions.push(`${quoted(column, "The column")} is null`);
    } else {
      conditions.push(`${quoted(column, "The column")} = ?`);
      bindings.push(value);
    }
  }

  if(lookup.except) {
    conditions.push(`${quoted(lookup.except.column, "The column")} <> ?`);
    bindings.push(lookup.except.value);
  }

  const sql = `select count(*) as total from ${quoted(lookup.table, "The table")} where ${conditions.join(" and ")}`;
  const row = await DB.connection(lookup.connection ?? undefined).selectOne(sql, bindings);

  return Number(row?.["total"] ?? 0);
}

// The name of the field a rule is on, its column's unless it's told another: `lines.3.code` is `code`.
export function fieldOf(attribute: string): string {
  return attribute.split(".").filter(part => !/^\d+$/.test(part)).at(-1) ?? attribute;
}
