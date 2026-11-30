import type { ColumnAttributes, ColumnDefault, ColumnType } from "#schema";

// A column a blueprint adds or changes (H12), and Laravel's modifiers for it: `table.string("email")
// .nullable().unique()`.
export default class ColumnDefinition {
  readonly name: string;
  readonly type: ColumnType;
  readonly attributes: ColumnAttributes;
  // The indexes it asked for (unique(), index(), primary()): true for the name Coven gives, or a name.
  readonly indexes: { unique?: string | true; index?: string | true; primary?: boolean; fulltext?: string | true } = {};

  constructor(name: string, type: ColumnType, attributes: ColumnAttributes = {}) {
    this.name = name;
    this.type = type;
    this.attributes = { ...attributes };
  }

  // May be null (or, given false, may not be).
  nullable(value = true): this {
    this.attributes.nullable = value;

    return this;
  }

  default(value: ColumnDefault): this {
    this.attributes.default = value;

    return this;
  }

  unsigned(): this {
    this.attributes.unsigned = true;

    return this;
  }

  autoIncrement(): this {
    this.attributes.autoIncrement = true;

    return this;
  }

  // A TIMESTAMP or DATETIME defaulting to the time it's written, or set to the time it's updated.
  useCurrent(): this {
    this.attributes.useCurrent = true;

    return this;
  }

  useCurrentOnUpdate(): this {
    this.attributes.useCurrentOnUpdate = true;

    return this;
  }

  comment(text: string): this {
    this.attributes.comment = text;

    return this;
  }

  // Where an added column goes: after another, or first.
  after(column: string): this {
    this.attributes.after = column;

    return this;
  }

  first(): this {
    this.attributes.first = true;

    return this;
  }

  charset(charset: string): this {
    this.attributes.charset = charset;

    return this;
  }

  collation(collation: string): this {
    this.attributes.collation = collation;

    return this;
  }

  // A unique index on the column, named `{table}_{column}_unique` unless a name is given.
  unique(name?: string): this {
    this.indexes.unique = name ?? true;

    return this;
  }

  index(name?: string): this {
    this.indexes.index = name ?? true;

    return this;
  }

  fulltext(name?: string): this {
    this.indexes.fulltext = name ?? true;

    return this;
  }

  primary(): this {
    this.indexes.primary = true;

    return this;
  }

  // In Schema.table(): changes the column as it's now defined, rather than adding it.
  change(): this {
    this.attributes.change = true;

    return this;
  }
}
