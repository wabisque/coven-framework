import type { ForeignAction, ForeignKeyAttributes } from "#schema";

// A foreign key (H12), as Laravel's: `table.foreign("contact_id").references("id").on("contacts")
// .cascadeOnDelete()`, or what a foreignId()'s constrained() gives.
export default class ForeignKeyDefinition {
  readonly attributes: ForeignKeyAttributes;

  constructor(attributes: ForeignKeyAttributes) {
    this.attributes = attributes;
  }

  // The columns it references, `id` unless said.
  references(...columns: string[]): this {
    this.attributes.references = columns;

    return this;
  }

  // The table it references.
  on(table: string): this {
    this.attributes.on = table;

    return this;
  }

  onDelete(action: ForeignAction): this {
    this.attributes.onDelete = action;

    return this;
  }

  onUpdate(action: ForeignAction): this {
    this.attributes.onUpdate = action;

    return this;
  }

  cascadeOnDelete(): this {
    return this.onDelete("cascade");
  }

  restrictOnDelete(): this {
    return this.onDelete("restrict");
  }

  nullOnDelete(): this {
    return this.onDelete("set null");
  }

  noActionOnDelete(): this {
    return this.onDelete("no action");
  }

  cascadeOnUpdate(): this {
    return this.onUpdate("cascade");
  }

  restrictOnUpdate(): this {
    return this.onUpdate("restrict");
  }

  // Its name, `{table}_{columns}_foreign` unless said.
  name(name: string): this {
    this.attributes.name = name;

    return this;
  }
}
