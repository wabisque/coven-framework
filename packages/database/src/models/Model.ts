import type Collection from "#collections/Collection";
import type {
  AnyModel,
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
  ScopeOfModel,
  TableOfModel,
} from "#models";
import ModelNotFoundError from "#models/ModelNotFoundError";
import ModelQuery from "#models/ModelQuery";
import type { ColumnRef, ColumnValue, Direction, Operator, WhereValue } from "#query";
import type QueryBuilder from "#query/QueryBuilder";
import {
  connectionOf,
  definitionOf,
  defineModel,
  dirtyOf,
  fire,
  hydrate,
  insertModel,
  isAttributeValue,
  isModelClass,
  keyQuery,
  listen,
  MODEL_EVENTS,
  modelState,
  proxyModel,
  readAttribute,
  sameRaw,
  updateModel,
  writeAttribute,
} from "#internal/models";
import { emptyState } from "#internal/query";

declare const modelTypes: unique symbol;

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

  // Runs once, before a model class's first instance or query: where it registers its events
  // (`static override booted() { this.creating(…) }`).
  static booted(): void {}

  // ---------- Querying ----------

  // A query of the model's table, giving back models.
  static query<TModel extends AnyModel>(this: ModelConstructor<TModel>): ModelQuery<TModel> {
    const definition = definitionOf(this);

    return new ModelQuery<TModel>(connectionOf(definition), emptyState(definition.table), this);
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

  // Registers each of an observer's methods named for an event: an object, or a class, made once.
  static observe<TModel extends AnyModel>(this: ModelConstructor<TModel>, observer: ModelObserver<TModel> | (new () => ModelObserver<TModel>)) {
    const made = typeof observer == "function" ? new observer() : observer;

    for(const event of MODEL_EVENTS) {
      const method = made[event];

      if(method)
        Model.on(this, event, (model) => Reflect.apply(method, made, [model]));
    }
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

    for(const key of definition.appends)
      values[key] = Reflect.get(this, key);

    return values;
  }

  toJSON(): Record<string, unknown> {
    return this.toArray();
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
