import type { ValidationRule } from "#validation";
import type { Scalar, Source } from "#internal/lookup";
import { fieldOf, isScalar, rowsMatching, tableOf } from "#internal/lookup";

// `Rule.unique(User, "email")` (H50), as Laravel's: the value isn't in the column of a table (or of a model's), so an email isn't taken twice. The column is the field's own name unless one is given. It looks at the
// default connection unless `connection()` names another.
//
//   Rule.unique(User)                              // `users.email`, for a field called `email`
//   Rule.unique("users", "email").ignore(user)     // an update: the row being updated doesn't count
//   Rule.unique(Student, "code").where("school_id", 3)
export default class UniqueRule implements ValidationRule {
  private readonly source: Source;
  private readonly named: string | null;
  private readonly conditions: Array<readonly [string, Scalar | null]> = [];
  private ignored: { value: Scalar; column: string | null } | null = null;
  private connectionName: string | null = null;

  constructor(source: Source, column: string | null = null) {
    this.source = source;
    this.named = column;
  }

  // A row that doesn't count: by its key (`ignore(7)`, in the table's `id` — or its model's key — unless `idColumn` says), or a model, whose own key is used (`ignore(user)`).
  ignore(row: Scalar | { getKey(): unknown; getKeyName(): string }, idColumn: string | null = null): this {
    if(isScalar(row)) {
      this.ignored = { value: row, column: idColumn };

      return this;
    }

    const key = row.getKey();

    if(isScalar(key))
      this.ignored = { value: key, column: idColumn ?? row.getKeyName() };

    return this;
  }

  // Only rows with this value in a column count (`null` for a column that's null).
  where(column: string, value: Scalar | null): this {
    this.conditions.push([column, value]);

    return this;
  }

  connection(name: string): this {
    this.connectionName = name;

    return this;
  }

  async validate(attribute: string, value: unknown, fail: (message: string) => void): Promise<void> {
    if(!isScalar(value)) {
      fail("The :attribute is invalid.");

      return;
    }

    const { table, keyName } = tableOf(this.source);
    const found = await rowsMatching({
      table,
      keyName,
      column: this.named ?? fieldOf(attribute),
      value,
      where: this.conditions,
      except: this.ignored ? { column: this.ignored.column ?? keyName ?? "id", value: this.ignored.value } : null,
      connection: this.connectionName,
    });

    if(found > 0)
      fail("The :attribute has already been taken.");
  }
}
