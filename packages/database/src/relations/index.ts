import type { Collection } from "@coven-js/collections";
import type { AnyModel, CreateOfModel, FillOfModel, ModelConstructor, ModelTable } from "#models";
import type ModelQuery from "#models/ModelQuery";
import type { Selectable, TableOf } from "#query";
import type BelongsTo from "#relations/BelongsTo";
import type BelongsToMany from "#relations/BelongsToMany";
import type HasOneOrMany from "#relations/HasOneOrMany";

export { default as BelongsTo } from "#relations/BelongsTo";
export { default as BelongsToMany } from "#relations/BelongsToMany";
export { default as HasOneOrMany } from "#relations/HasOneOrMany";

declare const pivotType: unique symbol;

// A relation, as a model declares it in its `relations` (H10): what it's to, and its keys, null for Laravel's
// defaults. A model's belongsTo(), hasOne(), hasMany() and belongsToMany() make them.
export interface BelongsToDefinition<TRelated> {
  readonly kind: "belongsTo";
  readonly related: () => ModelConstructor<TRelated>;
  // The model's column holding the related one's key: the relation's name and `_id` (`contact_id`).
  readonly foreignKey: string | null;
  // The related model's key it holds: its primary key.
  readonly ownerKey: string | null;
}

export interface HasOneOrManyDefinition<TRelated, TForeignKey extends string> {
  readonly kind: "hasOne" | "hasMany";
  readonly related: () => ModelConstructor<TRelated>;
  // The related model's column holding this one's key: this model's class in snake case and `_id`
  // (`invoice_id`).
  readonly foreignKey: TForeignKey | null;
  // This model's key it holds: its primary key.
  readonly localKey: string | null;
}

export interface BelongsToManyDefinition<TRelated, TPivot> {
  readonly kind: "belongsToMany";
  readonly related: () => ModelConstructor<TRelated>;
  // The pivot table: both models' classes in snake case, in alphabetical order (`organisation_user`).
  readonly table: string | null;
  // The pivot's column holding this model's key (`organisation_id`), and the related one's (`user_id`).
  readonly foreignPivotKey: string | null;
  readonly relatedPivotKey: string | null;
  // This model's key, and the related one's, that the pivot holds: their primary keys.
  readonly parentKey: string | null;
  readonly relatedKey: string | null;
  // The pivot's other columns, read into each related model's `pivot`.
  readonly pivot: readonly string[];
  // Whether the pivot's `created_at` and `updated_at` are set as rows are attached. With a `using` model, the model's own `timestamps` say.
  readonly timestamps: boolean;
  // A model over the pivot table (H76): each related model's `pivot` is one, and attach(), sync(), updateExistingPivot() and detach() write through it, so its
  // casts, its key (a ULID, say) and its observers apply. It names the table unless `table` does, and its primary key is read with the pivot's columns.
  readonly using: (() => ModelConstructor<AnyModel>) | null;
  readonly [pivotType]?: TPivot;
}

export type RelationDefinition = BelongsToDefinition<AnyModel> | HasOneOrManyDefinition<AnyModel, string> | BelongsToManyDefinition<AnyModel, unknown>;

// A model's relations, as its `relations` declares them; none when it declares none.
export type RelationsOf<TModel> = TModel extends { readonly relations: infer IRelations } ? IRelations : {};

// The names of a model's relations.
export type RelationName<TModel> = keyof RelationsOf<TModel> & string;

// The model a relation is to.
export type RelatedOf<TDefinition> = TDefinition extends { readonly related: () => ModelConstructor<infer IRelated> } ? IRelated : never;

// What with() and load() take: a relation, or one of its model's, after a dot (`lines.account`), three deep.
export type RelationPath<TModel, TDepth extends unknown[] = []> = TDepth["length"] extends 3
  ? never
  : { [TName in RelationName<TModel>]: TName | `${TName}.${RelationPath<RelatedOf<RelationsOf<TModel>[TName]>, [...TDepth, unknown]>}` }[RelationName<TModel>];

// The model at a path's end.
export type RelatedAt<TModel, TPath extends string> = TPath extends `${infer IHead}.${infer IRest}`
  ? IHead extends RelationName<TModel> ? RelatedAt<RelatedOf<RelationsOf<TModel>[IHead]>, IRest> : never
  : TPath extends RelationName<TModel> ? RelatedOf<RelationsOf<TModel>[TPath]> : never;

// A model with the relations of these paths loaded, each as its kind reads: a model or null, or a collection.
export type Loaded<TModel, TPath extends string> = TModel & LoadedTree<TModel, TPath>;

type LoadedTree<TModel, TPath extends string> = {
  [THead in Head<TPath> & RelationName<TModel>]: LoadedValue<RelationsOf<TModel>[THead], Tail<TPath, THead>>;
};

type Head<TPath extends string> = TPath extends `${infer IHead}.${string}` ? IHead : TPath;
type Tail<TPath extends string, THead extends string> = TPath extends `${THead}.${infer IRest}` ? IRest : never;

type LoadedValue<TDefinition, TTail extends string> = TDefinition extends { readonly kind: "belongsTo" | "hasOne" }
  ? WithTail<RelatedOf<TDefinition>, TTail> | null
  : TDefinition extends BelongsToManyDefinition<infer IRelated, infer IPivot>
    ? Collection<WithTail<IRelated, TTail> & { readonly pivot: IPivot }>
    : Collection<WithTail<RelatedOf<TDefinition>, TTail>>;

type WithTail<TRelated, TTail extends string> = [TTail] extends [never] ? TRelated : Loaded<TRelated, TTail>;

// with()'s object: paths and what to constrain each one's query with.
export type RelationConstraints<TModel> = { [TPath in RelationPath<TModel>]?: (query: ModelQuery<AsModel<RelatedAt<TModel, TPath>>>) => unknown };

// A model's relations, by name, each as it is once loaded (H24): what an API resource's whenLoaded() gives.
export type LoadedRelations<TModel> = { [TName in RelationName<TModel>]: LoadedValue<RelationsOf<TModel>[TName], never> };

// What withCount() adds: `{relation}_count`.
export type Counted<TModel, TName extends string> = TModel & { readonly [TKey in TName as `${TKey}_count`]: number };

// The query related() gives for a relation.
export type RelationQuery<TDefinition> = TDefinition extends BelongsToDefinition<infer IRelated>
  ? BelongsTo<AsModel<IRelated>>
  : TDefinition extends HasOneOrManyDefinition<infer IRelated, infer IForeignKey>
    ? HasOneOrMany<AsModel<IRelated>, IForeignKey>
    : TDefinition extends BelongsToManyDefinition<infer IRelated, infer IPivot>
      ? BelongsToMany<AsModel<IRelated>, IPivot>
      : never;

// A related model's type, as a model query takes it.
export type AsModel<TRelated> = TRelated extends AnyModel ? TRelated : never;

// What a has-one-or-many's create() takes: the related model's create(), its foreign key filled in — or, when
// the key is Laravel's default, which TypeScript can't work out, any of its attributes.
export type RelatedCreate<TRelated, TForeignKey extends string> = [TForeignKey] extends [never]
  ? FillOfModel<TRelated>
  : Omit<CreateOfModel<TRelated>, TForeignKey> & Partial<Pick<FillOfModel<TRelated>, TForeignKey & keyof FillOfModel<TRelated>>>;

// A belongs-to-many's pivot, typed by its table when it's named, else its columns as unknown.
export type PivotOf<TTable, TColumns extends string> = TTable extends ModelTable
  ? Readonly<Pick<Selectable<TableOf<TTable>>, TColumns & keyof Selectable<TableOf<TTable>>>> & Readonly<Record<string, unknown>>
  : Readonly<Record<TColumns, unknown>> & Readonly<Record<string, unknown>>;

// What a pivot is given when it's written (attach(), sync()): the columns of a `using` model's, else of the ones named.
export type PivotFill<TPivot> = TPivot extends AnyModel ? FillOfModel<TPivot> : Partial<TPivot>;

// A pivot table's columns, when it's named; any name while it isn't.
export type PivotColumn<TTable> = TTable extends ModelTable ? keyof Selectable<TableOf<TTable>> & string : string;

// What attach() and sync() take for each related model: its key, or the model.
export type RelatedKey<TRelated> = string | number | TRelated;
