import type { Collection } from "@coven-js/collections";
import type Model from "#models/Model";
import type ModelQuery from "#models/ModelQuery";
import type { Json, OnInsert, Scope, ScopeOf, Selectable, TableOf, Tables } from "#query";

export { default as Model } from "#models/Model";
export { default as ModelNotFoundError } from "#models/ModelNotFoundError";
export { default as ModelQuery } from "#models/ModelQuery";

// A table a model can be of.
export type ModelTable = keyof Tables & string;

// The built-in casts (H10), as Laravel's: what an attribute is read as, and written back from.
// `hashed` is a password: given as it is, hashed with `Hash` as the model is saved (unless it already is a hash), and read as the hash.
export type CastName = "boolean" | "integer" | "float" | "string" | "date" | "datetime" | "json" | "hashed";

// A cast of an app's own, as Laravel's CastsAttributes: what the database's value is read as, and what's
// written for a value set.
export interface Cast<TValue> {
  get(value: unknown): TValue;
  set(value: TValue): unknown;
}

// What Model.table() is told besides the table.
export interface ModelOptions<TTable extends ModelTable> {
  // Columns read as another type than the database gives: `{ archived: "boolean", issued_at: "datetime" }`.
  // `created_at` and `updated_at` are datetimes, unless timestamps are off.
  readonly casts?: { readonly [TColumn in keyof TableOf<TTable> & string]?: CastName | Cast<unknown> };
  // Columns left out of toJSON(), as a password is.
  readonly hidden?: readonly (keyof TableOf<TTable> & string)[];
  // Getters of the model's added to toJSON(): a value worked out of its columns (`get full_name() { return \`${this.first_name} ${this.last_name}\`; }`),
  // or a column read another way. A name the model has no getter for is an error when it's written, not a key left out.
  readonly appends?: readonly string[];
  // A model nothing is written through (H57): one over a view (`Model.table("active_students", { readOnly: true })`). `save()`, `create()`, `update()`, `delete()` and a query's writes
  // throw, saying so, instead of MySQL refusing them — or, for a simple view, letting them through.
  readonly readOnly?: boolean;
  // Observers, as Laravel's `#[ObservedBy]` (H55): classes (made once) or objects with a method for each event they listen to. What an option
  // can check is the shape, not the model — an observer of another model is accepted; `Model.observe()` is typed by the model.
  readonly observedBy?: readonly (ModelObserver<never> | (new () => ModelObserver<never>))[];
  // Global scopes, as Laravel's `#[ScopedBy]` (H55): classes (made once) or objects with `apply(query, model)`, applied to every query of the model
  // unless it says `withoutGlobalScope()`. A scope added by a closure, `this.addGlobalScope("active", (query) => …)`, goes in `booted()`.
  readonly scopedBy?: readonly GlobalScopeEntry[];
  // Its primary key, `id` unless said, and whether the database makes it (AUTO_INCREMENT), as it does unless
  // said.
  readonly primaryKey?: keyof TableOf<TTable> & string;
  readonly incrementing?: boolean;
  // A key that's a UUID or a ULID, not a number the database counts up (H37): `uuid` is an ordered one (version 7, which sorts by when it was
  // made, so it's kind to an index), `ulid` a ULID; either is made when the model is created and has none, and the model is not incrementing.
  // The column is `table.uuid("id").primary()` or `table.ulid("id").primary()`, and the model's `id` text.
  readonly keyType?: "uuid" | "ulid";
  // Other columns made the same way (Laravel's `uniqueIds()`): `{ public_id: "ulid", token: "uuid" }`, each made as the model is created, when
  // it has none (one given is kept); a function makes its own (`() => nanoid()`). Not the primary key, which `keyType` makes.
  readonly uniqueIds?: { readonly [TColumn in keyof TableOf<TTable> & string]?: UniqueId };
  // Whether `created_at` and `updated_at` are set as it's saved; they are unless said.
  readonly timestamps?: boolean;
  // The connection it's on; the default unless said.
  readonly connection?: string;
}

// How a column's value is made: a UUID (ordered), a ULID, or by a function.
export type UniqueId = "uuid" | "ulid" | (() => string);

// A model's attributes, by its table's columns, each read as its cast says, null where it may be. A column
// named as one of Model's own members is read with getAttribute() instead.
export type ModelAttributes<TTable extends string, TOptions> = {
  -readonly [TColumn in keyof Columns<TTable> as TColumn extends ModelMember ? never : TColumn]: TColumn extends keyof EffectiveCasts<TOptions>
    ? CastValue<Columns<TTable>[TColumn], EffectiveCasts<TOptions>[TColumn]>
    : Columns<TTable>[TColumn];
};

// What new Invoice(…) and fill() take: any of its attributes.
export type ModelFill<TTable extends string, TOptions> = Partial<ModelAttributes<TTable, TOptions>>;

// What create() takes: every attribute but those the database fills in, has a default for, or lets be null,
// and the timestamps, which may be left out.
export type ModelCreate<TTable extends string, TOptions> = Flat<
  { [TColumn in keyof ModelAttributes<TTable, TOptions> as RequiredOnCreate<TTable, TOptions, TColumn>]: ModelAttributes<TTable, TOptions>[TColumn] }
  & { [TColumn in keyof ModelAttributes<TTable, TOptions> as RequiredOnCreate<TTable, TOptions, TColumn> extends never ? TColumn : never]?: ModelAttributes<TTable, TOptions>[TColumn] }
>;

type RequiredOnCreate<TTable extends string, TOptions, TColumn> = TColumn extends keyof TableOf<TTable>
  ? OnInsert<TableOf<TTable>[TColumn]> extends "required" ? TColumn extends Timestamp<TOptions> | MadeColumns<TOptions> ? never : TColumn : never
  : never;

// The columns the model makes as it creates: its key, if keyType says, and the uniqueIds.
type MadeColumns<TOptions> = (TOptions extends { readonly keyType: "uuid" | "ulid" } ? PrimaryKey<TOptions> : never)
  | (TOptions extends { readonly uniqueIds: infer IIds } ? keyof IIds : never);

// The class Model.table() gives, to extend: its instances the model and its attributes, and Model's statics.
export type ModelClass<TTable extends ModelTable, TOptions> = (new (attributes?: ModelFill<TTable, TOptions>) => Model<TTable, TOptions> & ModelAttributes<TTable, TOptions>)
  & Omit<typeof Model, "prototype">;

// A model's class, as Model's statics take it as `this`: something that makes TModel.
export type ModelConstructor<TModel> = new (attributes?: never) => TModel;

// Any model.
export type AnyModel = Model<string, unknown>;

// A global scope, as Laravel's `Scope` (H55): it constrains every query of a model — `apply()` is given the query and the model's class, and adds
// what it likes (wheres, an order) — except one that says `withoutGlobalScope()`. Applied when the query runs, so it can't be undone by what's
// chained after it, and to relations' queries, `has()` and `withCount()` too; not to saving, deleting or refreshing a model it has.
export interface GlobalScope<TModel extends AnyModel = AnyModel> {
  apply(query: ModelQuery<TModel>, model: ModelConstructor<TModel>): unknown;
}

// A scope as `scopedBy` and `addGlobalScope()` take it: an object, or a class made once.
export type GlobalScopeEntry = GlobalScope<never> | (new () => GlobalScope<never>);

// What names a global scope for `withoutGlobalScope()`: its class, or the name it was added under.
export type GlobalScopeId = string | (abstract new (...args: never[]) => unknown);

// A model's local scopes, as Laravel's: methods named `scope…` that take the model's query first — `scopeInGrade(query: ModelQuery<Student>, grade: number)` —
// called `Student.scope("inGrade", 3)` or `query.scope("inGrade", 3)`, the name and the arguments checked.
export type LocalScopes<TModel> = {
  [TKey in keyof TModel & string as TKey extends `scope${infer IName}`
    ? IName extends "" ? never : IName extends Capitalize<IName> ? TModel[TKey] extends (query: never, ...args: never[]) => unknown ? Uncapitalize<IName> : never : never
    : never]: TModel[TKey];
};
export type LocalScopeName<TModel> = keyof LocalScopes<TModel> & string;
export type LocalScopeArgs<TModel, TName extends LocalScopeName<TModel>> = LocalScopes<TModel>[TName] extends (query: never, ...args: infer IArgs) => unknown ? IArgs : never;

// A model's table, its options, its tables' scope for queries, and its key.
export type TableOfModel<TModel> = TModel extends Model<infer ITable, infer _IOptions> ? ITable : never;
export type OptionsOfModel<TModel> = TModel extends Model<infer _ITable, infer IOptions> ? IOptions : never;
export type ScopeOfModel<TModel> = ScopeOf<TableOfModel<TModel>> extends infer IScope extends Scope ? IScope : never;
export type KeyOfModel<TModel> = PrimaryKey<OptionsOfModel<TModel>> extends infer IKey extends keyof Columns<TableOfModel<TModel>>
  ? NonNullable<Columns<TableOfModel<TModel>>[IKey]>
  : never;

// A model's attributes, given its type.
export type AttributesOfModel<TModel> = ModelAttributes<TableOfModel<TModel>, OptionsOfModel<TModel>>;
export type FillOfModel<TModel> = ModelFill<TableOfModel<TModel>, OptionsOfModel<TModel>>;
export type CreateOfModel<TModel> = ModelCreate<TableOfModel<TModel>, OptionsOfModel<TModel>>;

// What a model query of TModel is.
export type QueryOfModel<TModel extends AnyModel> = ModelQuery<TModel>;

// What get() gives a model query: its models, in a collection.
export type ModelCollection<TModel> = Collection<TModel>;

// A model's events (H10): before and after it's created, updated, saved (either) and deleted. A listener on
// an `-ing` event that gives back false stops what was to happen.
export type ModelEvent = "creating" | "created" | "updating" | "updated" | "saving" | "saved" | "deleting" | "deleted";

// An observer, as Laravel's: a method for each event it listens to.
export type ModelObserver<TModel> = { [TEvent in ModelEvent]?: (model: TModel) => unknown };

// The names of Model's own members, which an attribute's name can't take.
export type ModelMember =
  | "constructor" | "exists" | "wasRecentlyCreated" | "getKey" | "getKeyName" | "getTable" | "fill" | "getAttribute"
  | "setAttribute" | "getAttributes" | "getOriginal" | "isDirty" | "isClean" | "getDirty" | "wasChanged" | "getChanges"
  | "save" | "update" | "delete" | "refresh" | "fresh" | "toArray" | "toJSON" | "is" | "isNot"
  | "relations" | "load" | "relationLoaded" | "related" | "belongsTo" | "hasOne" | "hasMany" | "belongsToMany";

// A model's columns' names, as its relations' keys take them.
export type ColumnOfModel<TModel> = keyof Selectable<TableOf<TableOfModel<TModel>>> & string;

type Columns<TTable extends string> = Selectable<TableOf<TTable>>;

type CastsOf<TOptions> = TOptions extends { readonly casts: infer ICasts } ? ICasts : {};

type Timestamp<TOptions> = TOptions extends { readonly timestamps: false } ? never : "created_at" | "updated_at";

type EffectiveCasts<TOptions> = Omit<{ [TColumn in Timestamp<TOptions>]: "datetime" }, keyof CastsOf<TOptions>> & CastsOf<TOptions>;

type PrimaryKey<TOptions> = TOptions extends { readonly primaryKey: infer IKey } ? IKey : "id";

// An attribute's type, as its cast reads it: null too, when its column may be null.
export type CastValue<TRaw, TCast> = (
  TCast extends "boolean" ? boolean
    : TCast extends "integer" | "float" ? number
      : TCast extends "string" | "hashed" ? string
        : TCast extends "date" | "datetime" ? Date
          : TCast extends "json" ? Json
            : TCast extends Cast<infer IValue> ? IValue
              : TRaw
) | (null extends TRaw ? null : never);

type Flat<TObject> = { [TKey in keyof TObject]: TObject[TKey] } & {};
