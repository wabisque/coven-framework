import { inspect, type InspectOptions } from "node:util";
import type { Collection } from "@coven-js/collections";
import type {
  AnyModel,
  ColumnOfModel,
  CreateOfModel,
  FillOfModel,
  KeyOfModel,
  ModelAttributes,
  ModelClass,
  ModelConstructor,
  ModelFill,
  ModelObserver,
  ModelOptions,
  ModelTable,
  GlobalScope,
  GlobalScopeId,
  LocalScopeArgs,
  LocalScopeName,
  ScopeOfModel,
  TableOfModel,
} from "#models";
import ModelNotFoundError from "#models/ModelNotFoundError";
import ModelQuery from "#models/ModelQuery";
import type { ColumnRef, ColumnValue, Direction, LengthAwarePaginator, Operator, PaginateOptions, Paginator, WhereValue } from "#query";
import type QueryBuilder from "#query/QueryBuilder";
import type {
  AsModel,
  BelongsToDefinition,
  BelongsToManyDefinition,
  Counted,
  HasOneOrManyDefinition,
  Loaded,
  PivotColumn,
  PivotOf,
  RelatedAt,
  RelationConstraints,
  RelationName,
  RelationPath,
  RelationQuery,
  RelationsOf,
} from "#relations";
import BelongsTo from "#relations/BelongsTo";
import BelongsToMany from "#relations/BelongsToMany";
import HasOneOrMany from "#relations/HasOneOrMany";
import {
  addGlobalScope,
  assertWritable,
  connectionOf,
  definitionOf,
  defineModel,
  dirtyOf,
  fire,
  hydrate,
  insertModel,
  isAttributeValue,
  isConstructor,
  isModelClass,
  isModelQuery,
  isSerialisable,
  keyQuery,
  listen,
  MODEL_EVENTS,
  modelState,
  observeModel,
  proxyModel,
  readAttribute,
  sameRaw,
  updateModel,
  writeAttribute,
} from "#internal/models";
import { emptyState } from "#internal/query";
import { eagerLoad, isConstraint, pivotColumns, pivotState, resolveRelation } from "#internal/relations";
import type { modelTypes } from "#internal/models";

// An Eloquent model (H10), typed through: a class of a table, its attributes properties typed by the table's
// columns (`database/tables.d.ts`) and the casts it's given —
//
//   export default class Invoice extends Model.table("invoices", {
//     casts: { archived: "boolean", issued_at: "datetime" },
//     hidden: ["internal_note"],
//   }) {
//     get overdue() {
//       return this.status == "sent" && this.issued_at < new Date();
//     }
//   }
//
// — queried through its statics (`Invoice.where("status", "sent").get()`, `Invoice.findOrFail(4)`), each a
// model query on the typed query builder, and saved, updated and deleted as Laravel's are, with their events.
export default abstract class Model<TTable extends string = string, TOptions = unknown> {
  // Carries the table and options for TypeScript, so a model's type says what it's of; nothing at runtime.
  declare readonly [modelTypes]?: { readonly table: TTable; readonly options: TOptions };

  constructor(attributes?: object) {
    const proxy = proxyModel(this);

    if(attributes)
      proxy.fill(attributes);

    return proxy;
  }

  // The class to extend for a table's model: its instances typed by the table's columns and these options'
  // casts, with Model's statics.
  static table<TTable extends ModelTable, TOptions extends ModelOptions<TTable> = {}>(table: TTable, options?: TOptions): ModelClass<TTable, TOptions> {
    class TableModel extends Model<TTable, TOptions> {}

    defineModel(TableModel, table, options ?? {});

    const made: unknown = TableModel;

    if(!isModelClass<ModelClass<TTable, TOptions>>(made))
      throw new Error("A model class wasn't made.");

    return made;
  }

  // The class to extend for a pivot table's model (H76): `Model.table()` with its `timestamps` off unless said, since a pivot's rows are made as
  // models are linked, not as records of their own. It has its own `id` (the table needs one: `make:model -pm`), and is named in a relation's `using`.
  static pivot<TTable extends ModelTable, TOptions extends ModelOptions<TTable> = {}>(table: TTable, options?: TOptions): ModelClass<TTable, TOptions extends { readonly timestamps: boolean } ? TOptions : TOptions & { readonly timestamps: false }> {
    const made: unknown = Model.table(table, { ...options, timestamps: options?.timestamps ?? false });

    if(!isModelClass<ModelClass<TTable, TOptions extends { readonly timestamps: boolean } ? TOptions : TOptions & { readonly timestamps: false }>>(made))
      throw new Error("A model class wasn't made.");

    return made;
  }

  // Runs once, before a model class's first instance or query: where it registers its events
  // (`static override booted() { this.creating(…) }`).
  static booted(): void {}

  // ---------- Querying ----------

  // A query of the model's table, giving back models.
  static query<TModel extends AnyModel>(this: ModelConstructor<TModel>): ModelQuery<TModel> {
    const definition = definitionOf(this);

    return new ModelQuery<TModel>(connectionOf(definition), emptyState(definition.table), this);
  }

  // A query with one of the model's local scopes applied (H55), as Laravel's `User::active()`: `Student.scope("inGrade", 3)` calls the model's
  // `scopeInGrade(query, 3)`. The name and the arguments are checked by its type.
  static scope<TModel extends AnyModel, TName extends LocalScopeName<TModel>>(this: ModelConstructor<TModel>, name: TName, ...args: LocalScopeArgs<TModel, TName>): ModelQuery<TModel> {
    return Model.queryOf(this).scope(name, ...args);
  }

  // Adds a global scope (H55), as Laravel's `static::addGlobalScope()`, in `booted()`: a class made once, an object with `apply(query, model)`, or a
  // name and a function of the query. One added again under the same class or name takes its place.
  static addGlobalScope<TModel extends AnyModel>(this: ModelConstructor<TModel>, scope: GlobalScope<TModel> | (new () => GlobalScope<TModel>)): void;
  static addGlobalScope<TModel extends AnyModel>(this: ModelConstructor<TModel>, name: string, scope: (query: ModelQuery<TModel>) => unknown): void;
  static addGlobalScope<TModel extends AnyModel>(this: ModelConstructor<TModel>, ...args: [GlobalScope<TModel> | (new () => GlobalScope<TModel>)] | [string, (query: ModelQuery<TModel>) => unknown]): void {
    const [first, second] = args;

    if(typeof first == "string") {
      if(second)
        addGlobalScope(this, first, second);

      return;
    }

    if(isConstructor(first))
      addGlobalScope(this, first, new first());
    else
      addGlobalScope(this, first.constructor, first);
  }

  // A query without a global scope — or, given none, without any (H55).
  static withoutGlobalScope<TModel extends AnyModel>(this: ModelConstructor<TModel>, ...scopes: GlobalScopeId[]): ModelQuery<TModel> {
    return scopes.length ? Model.queryOf(this).withoutGlobalScope(...scopes) : Model.queryOf(this).withoutGlobalScopes();
  }

  static withoutGlobalScopes<TModel extends AnyModel>(this: ModelConstructor<TModel>): ModelQuery<TModel> {
    return Model.queryOf(this).withoutGlobalScopes();
  }

  static where<TModel extends AnyModel, TRef extends ColumnRef<ScopeOfModel<TModel>>>(this: ModelConstructor<TModel>, column: TRef, value: WhereValue<ColumnValue<ScopeOfModel<TModel>, TRef>>): ModelQuery<TModel>;
  static where<TModel extends AnyModel, TRef extends ColumnRef<ScopeOfModel<TModel>>>(this: ModelConstructor<TModel>, column: TRef, operator: Operator, value: WhereValue<ColumnValue<ScopeOfModel<TModel>, TRef>>): ModelQuery<TModel>;
  static where<TModel extends AnyModel>(this: ModelConstructor<TModel>, group: (query: QueryBuilder<ScopeOfModel<TModel>, TableOfModel<TModel>, TModel>) => unknown): ModelQuery<TModel>;
  static where<TModel extends AnyModel>(this: ModelConstructor<TModel>, ...args: [string, unknown] | [string, Operator, unknown] | [(query: QueryBuilder<ScopeOfModel<TModel>, TableOfModel<TModel>, TModel>) => unknown]): ModelQuery<TModel> {
    const query = Model.queryOf(this);

    Reflect.apply(query.where, query, args);

    return query;
  }

  static whereIn<TModel extends AnyModel, TRef extends ColumnRef<ScopeOfModel<TModel>>>(this: ModelConstructor<TModel>, column: TRef, values: readonly NonNullable<ColumnValue<ScopeOfModel<TModel>, TRef>>[]): ModelQuery<TModel> {
    return Model.queryOf(this).whereIn(column, values);
  }

  static whereNotIn<TModel extends AnyModel, TRef extends ColumnRef<ScopeOfModel<TModel>>>(this: ModelConstructor<TModel>, column: TRef, values: readonly NonNullable<ColumnValue<ScopeOfModel<TModel>, TRef>>[]): ModelQuery<TModel> {
    return Model.queryOf(this).whereNotIn(column, values);
  }

  static whereNull<TModel extends AnyModel>(this: ModelConstructor<TModel>, column: ColumnRef<ScopeOfModel<TModel>>): ModelQuery<TModel> {
    return Model.queryOf(this).whereNull(column);
  }

  static whereNotNull<TModel extends AnyModel>(this: ModelConstructor<TModel>, column: ColumnRef<ScopeOfModel<TModel>>): ModelQuery<TModel> {
    return Model.queryOf(this).whereNotNull(column);
  }

  static orderBy<TModel extends AnyModel>(this: ModelConstructor<TModel>, column: ColumnRef<ScopeOfModel<TModel>>, direction: Direction = "asc"): ModelQuery<TModel> {
    return Model.queryOf(this).orderBy(column, direction);
  }

  // Newest first, by `created_at` unless another column is named.
  static latest<TModel extends AnyModel>(this: ModelConstructor<TModel>, column?: ColumnRef<ScopeOfModel<TModel>>): ModelQuery<TModel> {
    return Model.queryOf(this).latest(column);
  }

  static oldest<TModel extends AnyModel>(this: ModelConstructor<TModel>, column?: ColumnRef<ScopeOfModel<TModel>>): ModelQuery<TModel> {
    return Model.queryOf(this).oldest(column);
  }

  // A page of the table's models, and how many there are (H69): `Student.paginate(20)`, the query's paginate() with no conditions.
  static paginate<TModel extends AnyModel>(this: ModelConstructor<TModel>, perPage?: number, options?: PaginateOptions): Promise<LengthAwarePaginator<TModel>> {
    return Model.queryOf(this).paginate(perPage, options);
  }

  static simplePaginate<TModel extends AnyModel>(this: ModelConstructor<TModel>, perPage?: number, options?: PaginateOptions): Promise<Paginator<TModel>> {
    return Model.queryOf(this).simplePaginate(perPage, options);
  }

  // Every model of the table.
  static all<TModel extends AnyModel>(this: ModelConstructor<TModel>): Promise<Collection<TModel>> {
    return Model.queryOf(this).get();
  }

  static first<TModel extends AnyModel>(this: ModelConstructor<TModel>): Promise<TModel | null> {
    return Model.queryOf(this).first();
  }

  static firstOrFail<TModel extends AnyModel>(this: ModelConstructor<TModel>): Promise<TModel> {
    return Model.queryOf(this).firstOrFail();
  }

  // The model with this key, or null.
  static find<TModel extends AnyModel>(this: ModelConstructor<TModel>, id: KeyOfModel<TModel>): Promise<TModel | null> {
    return Model.queryOf(this).findByKey(id);
  }

  // The model with this key, or a ModelNotFoundError (a 404).
  static findOrFail<TModel extends AnyModel>(this: ModelConstructor<TModel>, id: KeyOfModel<TModel>): Promise<TModel> {
    return Model.queryOf(this).findOrFail(id);
  }

  // The models with these keys.
  static findMany<TModel extends AnyModel>(this: ModelConstructor<TModel>, ids: readonly KeyOfModel<TModel>[]): Promise<Collection<TModel>> {
    return Model.queryOf(this).findMany(ids);
  }

  static count<TModel extends AnyModel>(this: ModelConstructor<TModel>): Promise<number> {
    return Model.queryOf(this).count();
  }

  // ---------- Relations ----------

  // A query whose models have these relations loaded (`Invoice.with("contact", "lines.account")`), or with
  // constraints (`Invoice.with({ lines: (query) => query.where("amount", ">", 0) })`).
  static with<TModel extends AnyModel, TPath extends RelationPath<TModel>>(this: ModelConstructor<TModel>, ...paths: TPath[]): ModelQuery<Loaded<TModel, TPath>>;
  static with<TModel extends AnyModel, TConstraints extends RelationConstraints<TModel>>(this: ModelConstructor<TModel>, constraints: TConstraints): ModelQuery<Loaded<TModel, keyof TConstraints & string>>;
  static with<TModel extends AnyModel>(this: ModelConstructor<TModel>, ...args: (string | Readonly<Record<string, unknown>>)[]): ModelQuery<AnyModel> {
    const query = Model.queryOf(this);
    const loading: unknown = Reflect.apply(query.with, query, args);

    if(!isModelQuery(loading))
      throw new Error("A model query couldn't be made.");

    return loading;
  }

  // A query counting each relation's rows for each model, as `{relation}_count`.
  static withCount<TModel extends AnyModel, TName extends RelationName<TModel>>(this: ModelConstructor<TModel>, ...names: TName[]): ModelQuery<Counted<TModel, TName>> {
    return Model.queryOf(this).withCount(...names);
  }

  static has<TModel extends AnyModel, TName extends RelationName<TModel>>(this: ModelConstructor<TModel>, name: TName, operator: Operator = ">=", count = 1): ModelQuery<TModel> {
    return Model.queryOf(this).has(name, operator, count);
  }

  static whereHas<TModel extends AnyModel, TName extends RelationName<TModel>>(this: ModelConstructor<TModel>, name: TName, callback?: (query: ModelQuery<AsModel<RelatedAt<TModel, TName>>>) => unknown, operator: Operator = ">=", count = 1): ModelQuery<TModel> {
    return Model.queryOf(this).whereHas(name, callback, operator, count);
  }

  static doesntHave<TModel extends AnyModel, TName extends RelationName<TModel>>(this: ModelConstructor<TModel>, name: TName): ModelQuery<TModel> {
    return Model.queryOf(this).doesntHave(name);
  }

  static whereDoesntHave<TModel extends AnyModel, TName extends RelationName<TModel>>(this: ModelConstructor<TModel>, name: TName, callback?: (query: ModelQuery<AsModel<RelatedAt<TModel, TName>>>) => unknown): ModelQuery<TModel> {
    return Model.queryOf(this).whereDoesntHave(name, callback);
  }

  // ---------- Making and saving ----------

  // Makes the model and saves it, giving it back.
  static async create<TModel extends AnyModel>(this: ModelConstructor<TModel>, attributes: CreateOfModel<TModel>): Promise<TModel> {
    const model = new this();

    model.fill(attributes);
    await model.save();

    return model;
  }

  // The first model with these attributes, or a new one (not saved) with them and `values`.
  static firstOrNew<TModel extends AnyModel>(this: ModelConstructor<TModel>, attributes: FillOfModel<TModel>, values: FillOfModel<TModel> = {}): Promise<TModel> {
    return Model.foundOrNew(this, attributes, values);
  }

  // The first model with these attributes, or a new one with them and `values`, saved.
  static async firstOrCreate<TModel extends AnyModel>(this: ModelConstructor<TModel>, attributes: FillOfModel<TModel>, values: FillOfModel<TModel> = {}): Promise<TModel> {
    const model = await Model.foundOrNew(this, attributes, values);

    if(!model.exists)
      await model.save();

    return model;
  }

  // The first model with these attributes, updated with `values` — or a new one with both — saved.
  static async updateOrCreate<TModel extends AnyModel>(this: ModelConstructor<TModel>, attributes: FillOfModel<TModel>, values: FillOfModel<TModel> = {}): Promise<TModel> {
    const model = await Model.foundOrNew(this, attributes, {});

    model.fill(values);
    await model.save();

    return model;
  }

  // Deletes the models with these keys, each with its events, giving back how many it deleted.
  static async destroy<TModel extends AnyModel>(this: ModelConstructor<TModel>, ...ids: KeyOfModel<TModel>[]): Promise<number> {
    let deleted = 0;

    for(const model of await Model.queryOf(this).findMany(ids)) {
      if(await model.delete())
        deleted++;
    }

    return deleted;
  }

  // ---------- Events ----------

  static creating<TModel extends AnyModel>(this: ModelConstructor<TModel>, listener: (model: TModel) => unknown) {
    Model.on(this, "creating", listener);
  }

  static created<TModel extends AnyModel>(this: ModelConstructor<TModel>, listener: (model: TModel) => unknown) {
    Model.on(this, "created", listener);
  }

  static updating<TModel extends AnyModel>(this: ModelConstructor<TModel>, listener: (model: TModel) => unknown) {
    Model.on(this, "updating", listener);
  }

  static updated<TModel extends AnyModel>(this: ModelConstructor<TModel>, listener: (model: TModel) => unknown) {
    Model.on(this, "updated", listener);
  }

  static saving<TModel extends AnyModel>(this: ModelConstructor<TModel>, listener: (model: TModel) => unknown) {
    Model.on(this, "saving", listener);
  }

  static saved<TModel extends AnyModel>(this: ModelConstructor<TModel>, listener: (model: TModel) => unknown) {
    Model.on(this, "saved", listener);
  }

  static deleting<TModel extends AnyModel>(this: ModelConstructor<TModel>, listener: (model: TModel) => unknown) {
    Model.on(this, "deleting", listener);
  }

  static deleted<TModel extends AnyModel>(this: ModelConstructor<TModel>, listener: (model: TModel) => unknown) {
    Model.on(this, "deleted", listener);
  }

  // Registers each of an observer's methods named for an event: an object, or a class, made once. Typed by the model, where the `observedBy` option can only
  // check its shape (the option is read before the class exists).
  static observe<TModel extends AnyModel>(this: ModelConstructor<TModel>, observer: ModelObserver<TModel> | (new () => ModelObserver<TModel>)) {
    observeModel(this, observer);
  }

  // ---------- An instance ----------

  // Whether its row exists: it was read, or has been saved.
  get exists(): boolean {
    return modelState(this).exists;
  }

  // Whether its last save created its row.
  get wasRecentlyCreated(): boolean {
    return modelState(this).wasRecentlyCreated;
  }

  getTable(): string {
    return definitionOf(this.constructor).table;
  }

  getKeyName(): string {
    return definitionOf(this.constructor).primaryKey;
  }

  getKey(): unknown {
    return readAttribute(this, this.getKeyName());
  }

  // Sets attributes, each through its cast.
  fill(attributes: ModelFill<TTable, TOptions>): this {
    for(const [key, value] of Object.entries(attributes)) {
      if(value !== undefined)
        writeAttribute(this, key, value);
    }

    return this;
  }

  getAttribute<TKey extends keyof ModelAttributes<TTable, TOptions> & string>(key: TKey): ModelAttributes<TTable, TOptions>[TKey] {
    const value = readAttribute(this, key);

    if(!isAttributeValue<ModelAttributes<TTable, TOptions>[TKey]>(value))
      throw new Error(`The attribute ${key} couldn't be read.`);

    return value;
  }

  setAttribute<TKey extends keyof ModelAttributes<TTable, TOptions> & string>(key: TKey, value: ModelAttributes<TTable, TOptions>[TKey]): this {
    writeAttribute(this, key, value);

    return this;
  }

  // Its attributes as the database holds them, casts undone.
  getAttributes(): Readonly<Record<string, unknown>> {
    return { ...modelState(this).attributes };
  }

  // What its attributes were when it was read or last saved, as the database holds them.
  getOriginal(): Readonly<Record<string, unknown>> {
    return { ...modelState(this).original };
  }

  // Whether any attribute — or any of these — has changed since it was read or last saved.
  isDirty(...keys: (keyof ModelAttributes<TTable, TOptions> & string)[]): boolean {
    const dirty = Object.keys(dirtyOf(modelState(this)));

    return keys.length ? keys.some((key) => dirty.includes(key)) : dirty.length > 0;
  }

  isClean(...keys: (keyof ModelAttributes<TTable, TOptions> & string)[]): boolean {
    return !this.isDirty(...keys);
  }

  // What has changed since it was read or last saved, as the database holds it.
  getDirty(): Readonly<Record<string, unknown>> {
    return dirtyOf(modelState(this));
  }

  // Whether its last save changed any attribute — or any of these.
  wasChanged(...keys: (keyof ModelAttributes<TTable, TOptions> & string)[]): boolean {
    const changed = Object.keys(modelState(this).changes);

    return keys.length ? keys.some((key) => changed.includes(key)) : changed.length > 0;
  }

  getChanges(): Readonly<Record<string, unknown>> {
    return { ...modelState(this).changes };
  }

  // Inserts its row, or updates it with what has changed — `saving`, then `creating` and `created` or
  // `updating` and `updated`, then `saved` — giving back false when a listener stopped it.
  async save(): Promise<boolean> {
    const state = modelState(this);

    if(!await fire(this, "saving"))
      return false;

    if(!await (state.exists ? updateModel(this) : insertModel(this)))
      return false;

    await fire(this, "saved");
    state.original = { ...state.attributes };

    return true;
  }

  // Sets attributes and saves.
  async update(attributes: ModelFill<TTable, TOptions>): Promise<boolean> {
    return this.fill(attributes).save();
  }

  // Deletes its row — `deleting`, then `deleted` — giving back false when there's none, or a listener stopped
  // it.
  async delete(): Promise<boolean> {
    assertWritable(this.constructor, "deleted");

    const state = modelState(this);

    if(!state.exists || !await fire(this, "deleting"))
      return false;

    await keyQuery(this).delete();
    state.exists = false;
    await fire(this, "deleted");

    return true;
  }

  // Reads its row again, its attributes as the database has them.
  async refresh(): Promise<this> {
    const row = await keyQuery(this).first();

    if(!row)
      throw new ModelNotFoundError(this.constructor.name, [this.getKey()]);

    const state = modelState(this);

    state.attributes = { ...row };
    state.original = { ...row };

    return this;
  }

  // A new model of its row as the database has it, or null when it's gone.
  async fresh(): Promise<this | null> {
    const row = await keyQuery(this).first();

    return row ? hydrate(Model.classOf(this), row) : null;
  }

  // Loads these relations onto it — each path's, as with() does — and gives it back, typed with them.
  async load<TThis extends AnyModel, TPath extends RelationPath<TThis>>(this: TThis, ...paths: TPath[]): Promise<Loaded<TThis, TPath>>;
  async load<TThis extends AnyModel, TConstraints extends RelationConstraints<TThis>>(this: TThis, constraints: TConstraints): Promise<Loaded<TThis, keyof TConstraints & string>>;
  async load<TThis extends AnyModel, TPath extends string>(this: TThis, ...args: (string | Readonly<Record<string, unknown>>)[]): Promise<Loaded<TThis, TPath>> {
    const loads = args.flatMap((arg) => typeof arg == "string"
      ? [{ path: arg, constraint: null }]
      : Object.entries(arg).map(([path, constraint]) => ({ path, constraint: isConstraint(constraint) ? constraint : null })));

    await eagerLoad([this], loads);

    if(!isAttributeValue<Loaded<TThis, TPath>>(this))
      throw new Error("A model couldn't be loaded.");

    return this;
  }

  // ---------- Declaring relations ----------
  //
  // What a model's `relations` are made of, as Laravel's are (`this.belongsTo(Contact::class)`): each to a model
  // given by a function, so two models' files can name each other and a model itself, its keys Laravel's unless
  // given — and those given checked against the tables they're columns of.
  //
  //   readonly relations = {
  //     contact: this.belongsTo(() => Contact),
  //     lines: this.hasMany(() => InvoiceLine, { foreignKey: "invoice_id" }),
  //   };

  // To the one model whose key this one holds: an invoice's contact (`invoices.contact_id`). `foreignKey` is
  // this model's column (the relation's name and `_id` unless given), `ownerKey` the related model's (its
  // primary key).
  belongsTo<TThis extends AnyModel, TRelated extends AnyModel>(this: TThis, related: () => ModelConstructor<TRelated>, options: { foreignKey?: ColumnOfModel<TThis>; ownerKey?: ColumnOfModel<TRelated> } = {}): BelongsToDefinition<TRelated> {
    return { kind: "belongsTo", related, foreignKey: options.foreignKey ?? null, ownerKey: options.ownerKey ?? null };
  }

  // To the one model holding this one's key: a user's profile (`profiles.user_id`). `foreignKey` is the related
  // model's column (this model's class in snake case and `_id` unless given), `localKey` this one's (its
  // primary key).
  hasOne<TThis extends AnyModel, TRelated extends AnyModel, TForeignKey extends ColumnOfModel<TRelated> = never>(this: TThis, related: () => ModelConstructor<TRelated>, options: { foreignKey?: TForeignKey; localKey?: ColumnOfModel<TThis> } = {}): HasOneOrManyDefinition<TRelated, TForeignKey> {
    return { kind: "hasOne", related, foreignKey: options.foreignKey ?? null, localKey: options.localKey ?? null };
  }

  // To the models holding this one's key: an invoice's lines (`invoice_lines.invoice_id`), its keys as hasOne()'s.
  hasMany<TThis extends AnyModel, TRelated extends AnyModel, TForeignKey extends ColumnOfModel<TRelated> = never>(this: TThis, related: () => ModelConstructor<TRelated>, options: { foreignKey?: TForeignKey; localKey?: ColumnOfModel<TThis> } = {}): HasOneOrManyDefinition<TRelated, TForeignKey> {
    return { kind: "hasMany", related, foreignKey: options.foreignKey ?? null, localKey: options.localKey ?? null };
  }

  // To models through a pivot table holding both keys: an organisation's members (`organisation_user`), the
  // pivot's own columns read into each one's `pivot`. Named, the pivot `table`'s keys and columns are checked
  // against it, and the pivot typed by it; `parentKey` is this model's column, `relatedKey` the related one's.
  // With `using` (H76), a model over the pivot table (`Model.pivot()`): each one's `pivot` is one of its instances, typed by it, and attach(), sync(),
  // updateExistingPivot() and detach() write through it. It names the table, unless `table` does; `pivot` still names the columns read besides the two keys
  // and its primary key.
  belongsToMany<TThis extends AnyModel, TRelated extends AnyModel, TTable extends ModelTable | undefined = undefined, TColumns extends PivotColumn<TTable> = never, TUsing extends AnyModel = never>(
    this: TThis,
    related: () => ModelConstructor<TRelated>,
    options: {
      table?: TTable;
      foreignPivotKey?: PivotColumn<TTable>;
      relatedPivotKey?: PivotColumn<TTable>;
      parentKey?: ColumnOfModel<TThis>;
      relatedKey?: ColumnOfModel<TRelated>;
      pivot?: readonly TColumns[];
      timestamps?: boolean;
      using?: () => ModelConstructor<TUsing>;
    } = {},
  ): BelongsToManyDefinition<TRelated, [TUsing] extends [never] ? PivotOf<TTable, TColumns> : TUsing> {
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
      using: options.using ?? null,
    };
  }

  // Whether a relation is loaded.
  relationLoaded(name: string): boolean {
    return modelState(this).relations.has(name);
  }

  // A query of a relation, for this model: its related models (`invoice.related("lines").where(…).get()`), and
  // what each kind makes or links (`create()`, `associate()`, `attach()`, `sync()`).
  related<TThis extends AnyModel, TName extends RelationName<TThis>>(this: TThis, name: TName): RelationQuery<RelationsOf<TThis>[TName]> {
    const query = Model.relationQueryOf(this, name);

    if(!isAttributeValue<RelationQuery<RelationsOf<TThis>[TName]>>(query))
      throw new Error(`The relation "${name}" couldn't be queried.`);

    return query;
  }

  // Whether it's the same model as another: the same class, table and key.
  is(other: AnyModel | null | undefined): boolean {
    return !!other && other.constructor === this.constructor && sameRaw(other.getKey(), this.getKey());
  }

  isNot(other: AnyModel | null | undefined): boolean {
    return !this.is(other);
  }

  // Its attributes, cast, without the hidden ones, and with the appended getters'.
  toArray(): Record<string, unknown> {
    const definition = definitionOf(this.constructor);
    const values: Record<string, unknown> = {};

    for(const key of Object.keys(modelState(this).attributes)) {
      if(!definition.hidden.includes(key))
        values[key] = readAttribute(this, key);
    }

    for(const key of definition.appends) {
      if(!(key in this))
        throw new Error(`${this.constructor.name} appends "${key}", which it has no getter for.`);

      values[key] = Reflect.get(this, key);
    }

    for(const [name, value] of modelState(this).relations)
      values[name] = isSerialisable(value) ? value.toJSON() : value;

    return values;
  }

  toJSON(): Record<string, unknown> {
    return this.toArray();
  }

  // What `console.log(model)` and a `tinker` prompt show (H78): `Student { id: 1, name: 'Ama' }`, its attributes as `toArray()` has them,
  // the hidden ones left out; not the proxy it is.
  [inspect.custom](depth: number, options: InspectOptions, show: typeof inspect): string {
    if(depth < 0)
      return `[${this.constructor.name}]`;

    try {
      return `${this.constructor.name} ${show(this.toArray(), { ...options, depth: options.depth == null ? null : options.depth - 1 })}`;
    } catch {
      return `${this.constructor.name} {}`;
    }
  }

  // ---------- Within ----------

  private static queryOf<TModel extends AnyModel>(model: ModelConstructor<TModel>): ModelQuery<TModel> {
    const definition = definitionOf(model);

    return new ModelQuery<TModel>(connectionOf(definition), emptyState(definition.table), model);
  }

  private static async foundOrNew<TModel extends AnyModel>(model: ModelConstructor<TModel>, attributes: FillOfModel<TModel>, values: FillOfModel<TModel>): Promise<TModel> {
    const found = await Model.matching(model, attributes).first();

    if(found)
      return found;

    const made = new model();

    made.fill({ ...attributes, ...values });

    return made;
  }

  // A query for the models with these attributes, each set through its cast first.
  private static matching<TModel extends AnyModel>(model: ModelConstructor<TModel>, attributes: FillOfModel<TModel>): ModelQuery<TModel> {
    const probe = new model();

    probe.fill(attributes);

    return Model.queryOf(model).whereAttributes(probe.getAttributes());
  }

  // A relation's query for a model, of its kind.
  private static relationQueryOf(model: AnyModel, name: string): ModelQuery<AnyModel> {
    const parent = Model.classOf(model);
    const relation = resolveRelation(parent, name);
    const connection = connectionOf(definitionOf(relation.related));
    const raw = (key: string) => modelState(model).attributes[key] ?? null;

    if(relation.kind == "belongsTo") {
      const state = emptyState(relation.table);

      state.wheres.push({ type: "basic", boolean: "and", column: `${relation.table}.${relation.ownerKey}`, operator: "=", value: raw(relation.foreignKey) });

      return new BelongsTo(connection, state, relation.related, { parent: model, name, foreignKey: relation.foreignKey, ownerKey: relation.ownerKey });
    }

    if(relation.kind == "belongsToMany") {
      const state = pivotState(relation);

      state.columns = pivotColumns(relation);
      state.wheres.push({ type: "basic", boolean: "and", column: `${relation.pivot.table}.${relation.pivot.foreignPivotKey}`, operator: "=", value: raw(relation.pivot.parentKey) });

      return new BelongsToMany(connection, state, relation.related, { parent: model, pivot: relation.pivot });
    }

    const state = emptyState(relation.table);

    state.wheres.push({ type: "basic", boolean: "and", column: `${relation.table}.${relation.foreignKey}`, operator: "=", value: raw(relation.localKey) });

    return new HasOneOrMany(connection, state, relation.related, { parent: model, foreignKey: relation.foreignKey, localKey: relation.localKey });
  }

  private static on<TModel extends AnyModel>(model: ModelConstructor<TModel>, event: (typeof MODEL_EVENTS)[number], listener: (model: TModel) => unknown) {
    listen(model, event, (made) => made instanceof model ? listener(made) : undefined);
  }

  private static classOf<TModel extends AnyModel>(model: TModel): ModelConstructor<TModel> {
    const made: unknown = model.constructor;

    if(!isModelClass<ModelConstructor<TModel>>(made))
      throw new Error("A model's class couldn't be read.");

    return made;
  }
}
