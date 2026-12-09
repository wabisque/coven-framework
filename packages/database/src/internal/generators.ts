import type { TableColumn } from "#internal/tableColumns";
import { keyOf } from "#internal/tableColumns";

// What `make:factory` (H72) writes from a model and the table it's over: a `definition()` with a value for each column an insert has to give — those `tableTypes()` writes without `Generated<>`, `Default<>` or null, what
// the model makes itself (a ULID or UUID key, `uniqueIds`) and its timestamps left out — so the file compiles, and, as far as a placeholder can tell, inserts. A value is by the database's own type (a DECIMAL and
// a date are both `string` in the types), a cast the model has (a boolean cast is `false`, not `1`), or an enum's first value (`as const`, as a method's return type isn't read from what it overrides). A foreign key can't be
// made up: it says which table's row to make first, and the command says so too.
export interface FactoryModel {
  readonly className: string;
  readonly specifier: string;
  readonly timestamps: boolean;
  readonly casts: Readonly<Record<string, unknown>>;
  // Columns the model fills in for itself.
  readonly made: readonly string[];
}

export function factoryStub(className: string, model: FactoryModel, columns: readonly TableColumn[]): { source: string; notes: string[] } {
  const notes: string[] = [];
  const timestamps = model.timestamps ? new Set(["created_at", "updated_at"]) : new Set<string>();
  const needed = columns.filter((column) => column.required && !model.made.includes(column.name) && !timestamps.has(column.name));
  const lines = needed.map((column) => {
    const { code, note } = placeholder(column, model);

    if(note)
      notes.push(`${column.name}: ${note}`);

    return `      ${keyOf(column.name)}: ${code},${note ? ` // ${note}` : ""}`;
  });
  const noun = model.className.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  const body = lines.length ? `{\n${lines.join("\n")}\n    }` : "{}";

  return {
    notes,
    source: `import { Factory } from "@coven-js/coven";
import ${model.className} from ${JSON.stringify(model.specifier)};

// ${/^[aeiou]/.test(noun) ? "An" : "A"} ${noun}, for tests and seeders: \`await ${className}.new().create()\`, and \`create({ … })\` says what differs. \`this.index\` is 1 for the first it makes, 2 for the next, so what must be unique can be.
export default class ${className} extends Factory.for(${model.className}) {
  definition() {
    return ${body};
  }
}
`,
  };
}

const INTEGERS = new Set(["int", "integer", "mediumint", "bigint"]);
const SMALL = new Set(["tinyint", "smallint"]);

function placeholder(column: TableColumn, model: FactoryModel): { code: string; note?: string } {
  const cast = model.casts[column.name];
  const label = `${column.name.charAt(0).toUpperCase()}${column.name.slice(1).replaceAll("_", " ")}`;
  const text = () => {
    if(column.name == "email" || column.name.endsWith("_email"))
      return `\`${model.className.charAt(0).toLowerCase()}${model.className.slice(1)}\${this.index}@example.test\``;

    // A short column holds the number, a long one a sentence's worth.
    return column.length !== null && column.length < 20 ? "String(this.index)" : `\`${label} \${this.index}\``;
  };

  if(column.references !== null)
    return { code: INTEGERS.has(column.type) || SMALL.has(column.type) ? "1" : text(), note: `a foreign key to ${column.references}: make that row first, and give its id` };

  if(typeof cast == "object" && cast !== null)
    return { code: "undefined as never", note: "has a cast of its own: give it a value of what the cast takes" };

  if(typeof cast == "string") {
    if(cast == "boolean")
      return { code: "false" };

    if(cast == "integer" || cast == "float")
      return { code: "this.index" };

    if(cast == "date" || cast == "datetime")
      return { code: "new Date()" };

    if(cast == "json")
      return { code: "{}" };

    return { code: text() };
  }

  if(INTEGERS.has(column.type) || ["float", "double", "real"].includes(column.type))
    return { code: "this.index" };

  if(SMALL.has(column.type))
    return { code: "1" };

  switch(column.type) {
    case "decimal": return { code: '"1"' };
    case "year": return { code: "2026" };
    case "date": return { code: "new Date().toISOString().slice(0, 10)" };
    case "datetime":
    case "timestamp": return { code: 'new Date().toISOString().slice(0, 19).replace("T", " ")' };
    case "time": return { code: '"09:00:00"' };
    case "enum": return { code: `${JSON.stringify(column.values[0] ?? "")} as const` };
    case "set": return { code: '""' };
    case "bit": return { code: "Buffer.from([0])" };
    case "binary":
    case "varbinary":
    case "tinyblob":
    case "blob":
    case "mediumblob":
    case "longblob": return { code: 'Buffer.from("")' };
    default: return { code: text() };
  }
}
