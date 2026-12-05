import type { ValidationRule } from "#validation";
import type { Scalar, Source } from "#internal/lookup";
import { fieldOf, isScalar, rowsMatching, tableOf } from "#internal/lookup";

// `Rule.exists(Teacher, "id")` (H50), as Laravel's: the value is in the column of a table (or of a model's), so a `teacher_id` names a teacher. The column is the field's own name unless one is given;
// `where()` narrows which rows count, and `connection()` names a connection other than the default.
export default class ExistsRule implements ValidationRule {
  private readonly source: Source;
  private readonly named: string | null;
  private readonly conditions: Array<readonly [string, Scalar | null]> = [];
  private connectionName: string | null = null;

  constructor(source: Source, column: string | null = null) {
    this.source = source;
    this.named = column;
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
      fail("The selected :attribute is invalid.");

      return;
    }

    const { table, keyName } = tableOf(this.source);
    const found = await rowsMatching({
      table,
      keyName,
      column: this.named ?? fieldOf(attribute),
      value,
      where: this.conditions,
      except: null,
      connection: this.connectionName,
    });

    if(found == 0)
      fail("The selected :attribute is invalid.");
  }
}
