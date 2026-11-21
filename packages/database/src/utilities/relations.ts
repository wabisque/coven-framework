import type { ModelConstructor, ModelTable } from "#models";
import type { BelongsToDefinition, BelongsToManyDefinition, HasOneOrManyDefinition, PivotOf } from "#relations";

// The relations a model declares in its `relations` (H10), as Laravel's: each to a model given by a function,
// so two models' files can name each other, and keys from Laravel's naming unless given.
//
//   readonly relations = {
//     contact: belongsTo(() => Contact),
//     lines: hasMany(() => InvoiceLine),
//     members: belongsToMany(() => User, { table: "organisation_user", pivot: ["role"] }),
//   };

// To the one model whose key this model holds: an invoice's contact (`invoices.contact_id`).
export function belongsTo<TRelated>(related: () => ModelConstructor<TRelated>, options: { foreignKey?: string; ownerKey?: string } = {}): BelongsToDefinition<TRelated> {
  return { kind: "belongsTo", related, foreignKey: options.foreignKey ?? null, ownerKey: options.ownerKey ?? null };
}

// To the one model holding this one's key: a user's profile (`profiles.user_id`).
export function hasOne<TRelated, TForeignKey extends string = never>(related: () => ModelConstructor<TRelated>, options: { foreignKey?: TForeignKey; localKey?: string } = {}): HasOneOrManyDefinition<TRelated, TForeignKey> {
  return { kind: "hasOne", related, foreignKey: options.foreignKey ?? null, localKey: options.localKey ?? null };
}

// To the models holding this one's key: an invoice's lines (`invoice_lines.invoice_id`).
export function hasMany<TRelated, TForeignKey extends string = never>(related: () => ModelConstructor<TRelated>, options: { foreignKey?: TForeignKey; localKey?: string } = {}): HasOneOrManyDefinition<TRelated, TForeignKey> {
  return { kind: "hasMany", related, foreignKey: options.foreignKey ?? null, localKey: options.localKey ?? null };
}

// To models through a pivot table holding both keys: an organisation's members (`organisation_user`), the
// pivot's own columns read into each one's `pivot`.
export function belongsToMany<TRelated, TTable extends ModelTable | undefined = undefined, TColumns extends string = never>(
  related: () => ModelConstructor<TRelated>,
  options: {
    table?: TTable;
    foreignPivotKey?: string;
    relatedPivotKey?: string;
    parentKey?: string;
    relatedKey?: string;
    pivot?: readonly TColumns[];
    timestamps?: boolean;
  } = {},
): BelongsToManyDefinition<TRelated, PivotOf<TTable, TColumns>> {
  return {
    kind: "belongsToMany",
    related,
    table: options.table ?? null,
    foreignPivotKey: options.foreignPivotKey ?? null,
    relatedPivotKey: options.relatedPivotKey ?? null,
    parentKey: options.parentKey ?? null,
    relatedKey: options.relatedKey ?? null,
    pivot: options.pivot ?? [],
    timestamps: options.timestamps ?? false,
  };
}
