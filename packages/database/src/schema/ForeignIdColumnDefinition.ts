import ColumnDefinition from "#schema/ColumnDefinition";
import ForeignKeyDefinition from "#schema/ForeignKeyDefinition";
import { foreignKeyAttributes, tableForForeignId } from "#internal/schema";

// A foreignId() column (H12): an unsigned BIGINT, and constrained() to make it a foreign key —
// `table.foreignId("contact_id").constrained().cascadeOnDelete()` references `contacts`.`id`.
export default class ForeignIdColumnDefinition extends ColumnDefinition {
  private readonly table: string;
  private readonly addForeign: (key: ForeignKeyDefinition) => void;

  constructor(table: string, name: string, addForeign: (key: ForeignKeyDefinition) => void, type: "bigInteger" | "uuid" | "ulid" = "bigInteger") {
    super(name, type, type == "bigInteger" ? { unsigned: true } : {});
    this.table = table;
    this.addForeign = addForeign;
  }

  // A foreign key on the column, referencing the table — the column's name without `_id`, made plural, unless
  // said — and its `id`, unless said.
  constrained(table?: string, column = "id", name?: string): ForeignKeyDefinition {
    const key = new ForeignKeyDefinition(foreignKeyAttributes(this.table, [this.name], name));

    key.on(table ?? tableForForeignId(this.name, column)).references(column);
    this.addForeign(key);

    return key;
  }

  // As constrained(), but naming the column it references first: `references("id").on("contacts")`.
  references(column: string): ForeignKeyDefinition {
    const key = new ForeignKeyDefinition(foreignKeyAttributes(this.table, [this.name]));

    key.references(column);
    this.addForeign(key);

    return key;
  }
}
