import { Collection } from "@coven-js/collections";
import type Connection from "#database/Connection";
import type { AnyModel, FillOfModel, GlobalScopeId, KeyOfModel, LocalScopeArgs, LocalScopeName, ModelConstructor, ScopeOfModel, TableOfModel } from "#models";
import ModelNotFoundError from "#models/ModelNotFoundError";
import type { CompiledQuery, Operator, TableOf, Updatable } from "#query";
import Expression from "#query/Expression";
import QueryBuilder from "#query/QueryBuilder";
import type { AsModel, Counted, Loaded, RelatedAt, RelationConstraints, RelationName, RelationPath } from "#relations";
import { compileUpdate } from "#internal/grammar";
import { applyScope, assertWritable, bootModel, definitionOf, freshTimestamp, globalScopesOf, hydrate, isModelClass, scopeTargetOf, setRelation } from "#internal/models";
import type { QueryState, Where } from "#internal/query";
import { operatorOf, recordOf } from "#internal/query";
import type { Constraint, EagerLoad } from "#internal/relations";
import { eagerLoad, isConstraint, relationSubquery } from "#internal/relations";

// A query of a model's table (H10), as Eloquent's builder: the typed query builder, its rows made into models
// — get() gives a Collection of them; first(), find() and sole() one — with findOrFail(), firstOrFail() and
// findMany(); the relations with() names loaded onto them, and queries by relations (has(), whereHas(),
// withCount()). select() and the joins give a plain query builder, its rows rows, as their type says.
export default class ModelQuery<TModel extends AnyModel> extends QueryBuilder<ScopeOfModel<TModel>, TableOfModel<TModel>, TModel> {
  readonly model: ModelConstructor<TModel>;
  // The relations to load onto what it reads.
  private readonly eager: readonly EagerLoad[];
  // Whether its rows hold a belongs-to-many's pivot columns (`coven_pivot_…`), to read into each model's `pivot`.
  private readonly pivot: boolean | ModelConstructor<AnyModel>;

  // The global scopes it was told to leave out (`withoutGlobalScope()`), or all of them.
  private without: readonly GlobalScopeId[] | "all";

  constructor(connection: Connection, state: QueryState, model: ModelConstructor<TModel>, options: { eager?: readonly EagerLoad[]; pivot?: boolean | ModelConstructor<AnyModel>; without?: readonly GlobalScopeId[] | "all" } = {}) {
    super(connection, state);
    bootModel(model);
    this.model = model;
    this.eager = options.eager ?? [];
    this.pivot = options.pivot ?? false;
    this.without = options.without ?? [];
  }

  // ---------- Scopes (H55) ----------

  // Applies one of the model's local scopes, as Laravel's `$query->inGrade(3)`: its method `scopeInGrade(query, grade)`, by the name without `scope`. The
  // name and the arguments are checked by the model's type.
  scope<TName extends LocalScopeName<TModel>>(name: TName, ...args: LocalScopeArgs<TModel, TName>): this {
    const text: string = name;
    const method = `scope${text.charAt(0).toUpperCase()}${text.slice(1)}`;
    const target = scopeTargetOf(this.model);
    const scope: unknown = Reflect.get(target, method);

    if(typeof scope != "function")
      throw new Error(`${this.model.name} has no scope "${name}": give it a method ${method}(query, …).`);

    Reflect.apply(scope, target, [this, ...args]);

    return this;
  }

  // Leaves a global scope out of this query — by its class, or the name it was added under.
  withoutGlobalScope(...scopes: GlobalScopeId[]): this {
    if(this.without != "all")
      this.without = [...this.without, ...scopes];

    return this;
  }

  // Leaves every global scope out of this query.
  withoutGlobalScopes(): this {
    this.without = "all";

    return this;
  }

  // The state it runs with: its own, and its model's global scopes applied to a copy (so running it again, or counting after reading, doesn't stack
  // them). A scope's wheres are grouped apart from the query's own, as Laravel's are, so an `or` of either can't reach the other.
  scopedState(): QueryState {
    const skipped = this.without == "all" ? [] : this.without;
    const registered = this.without == "all" ? [] : globalScopesOf(this.model).filter((each) => !skipped.some((id) => id === each.id));

    if(!registered.length)
      return this.state;

    const copy = this.clone();

    for(const each of registered) {
      const before = copy.state.wheres.length;

      applyScope(each, copy, this.model);

      const wheres = copy.state.wheres;
      const own = wheres.slice(0, before);
      const added = wheres.slice(before);

      if(added.length)
        copy.state.wheres = [...grouped(own), ...grouped(added)];
    }

    return copy.state;
  }

  protected override assertWritable(): void {
    assertWritable(this.model, "written to");
  }

  protected override executable(): QueryState {
    return this.scopedState();
  }

  // A select or a join gives a plain builder, which has no scopes to apply: so it gets them applied (unless `scoped` is false, as with() and
  // withCount(), which give another model query).
  protected override retire(scoped = true) {
    const state = scoped ? this.executable() : this.state;

    super.retire();

    return state;
  }

  override async get(): Promise<Collection<TModel>> {
    return Collection.make(await super.get());
  }

  // The first model, or a ModelNotFoundError (a 404).
  async firstOrFail(): Promise<TModel> {
    const model = await this.first();

    if(!model)
      throw new ModelNotFoundError(this.model.name);

    return model;
  }

  // The model with this key — the model's primary key — or null.
  async findByKey(id: KeyOfModel<TModel>): Promise<TModel | null> {
    const query = this.clone();

    query.whereAttributes({ [this.keyColumn()]: id });

    return query.first();
  }

  async findOrFail(id: KeyOfModel<TModel>): Promise<TModel> {
    const model = await this.findByKey(id);

    if(!model)
      throw new ModelNotFoundError(this.model.name, [id]);

    return model;
  }

  // The models with these keys.
  async findMany(ids: readonly KeyOfModel<TModel>[]): Promise<Collection<TModel>> {
    const query = this.clone();

    query.push({ type: "in", boolean: "and", column: this.keyColumn(), values: [...ids], not: false });

    return query.get();
  }

  // Matches columns' values as the database holds them, null as `is null`: what firstOrCreate() and the like
  // look models up by.
  whereAttributes(attributes: Readonly<Record<string, unknown>>): this {
    for(const [column, value] of Object.entries(attributes)) {
      if(value !== undefined)
        this.push({ type: "basic", boolean: "and", column, operator: "=", value });
    }

    return this;
  }

  // ---------- Finding or making (H79) ----------

  // The first model of this query with these attributes (each set through its cast first), or a new one — not saved — with
  // them and `values`, as Laravel's `firstOrNew()`. On a relation's query (`country.related("regions")`) it looks among
  // the parent's models only, and a new one has the parent's key.
  async firstOrNew(attributes: FillOfModel<TModel>, values: FillOfModel<TModel> = {}): Promise<TModel> {
    const probe = new this.model();

    probe.fill(attributes);

    const found = await this.clone().whereAttributes(probe.getAttributes()).first();

    if(found)
      return found;

    const made = this.newModel();

    made.fill({ ...attributes, ...values });

    return made;
  }

  // The first model of this query with these attributes, or a new one with them and `values`, saved.
  async firstOrCreate(attributes: FillOfModel<TModel>, values: FillOfModel<TModel> = {}): Promise<TModel> {
    const model = await this.firstOrNew(attributes, values);

    if(!model.exists)
      await model.save();

    return model;
  }

  // The first model of this query with these attributes, updated with `values` — or a new one with both — saved.
  async updateOrCreate(attributes: FillOfModel<TModel>, values: FillOfModel<TModel> = {}): Promise<TModel> {
    const model = await this.firstOrNew(attributes);

    model.fill(values);
    await model.save();

    return model;
  }

  // A new model of this query's, as firstOrNew() makes one: a relation gives it what ties it to its parent.
  protected newModel(): TModel {
    return new this.model();
  }

  // ---------- Relations ----------

  // Loads these relations onto the models it reads, each in one query (`with("contact", "lines.account")`), or
  // with constraints (`with({ lines: (query) => query.where("amount", ">", 0) })`). It changes what its models
  // are, so it gives back the query to go on with, as select() does.
  with<TPath extends RelationPath<TModel>>(...paths: TPath[]): ModelQuery<Loaded<TModel, TPath>>;
  with<TConstraints extends RelationConstraints<TModel>>(constraints: TConstraints): ModelQuery<Loaded<TModel, keyof TConstraints & string>>;
  with<TPath extends string>(...args: (string | Readonly<Record<string, unknown>>)[]): ModelQuery<Loaded<TModel, TPath>> {
    const loads: EagerLoad[] = [];

    for(const arg of args) {
      if(typeof arg == "string")
        loads.push({ path: arg, constraint: null });
      else {
        for(const [path, constraint] of Object.entries(arg))
          loads.push({ path, constraint: isConstraint(constraint) ? constraint : null });
      }
    }

    const model: unknown = this.model;

    if(!isModelClass<ModelConstructor<Loaded<TModel, TPath>>>(model))
      throw new Error("A model query's class couldn't be read.");

    return new ModelQuery(this.connectionOf(), this.retire(false), model, { eager: [...this.eager, ...loads], pivot: this.pivot, without: this.without });
  }

  // Counts each of these relations' rows for each model, as `{relation}_count`.
  withCount<TName extends RelationName<TModel>>(...names: TName[]): ModelQuery<Counted<TModel, TName>> {
    const state = this.retire(false);

    state.columns ??= [`${definitionOf(this.model).table}.*`];

    for(const name of names) {
      const query = relationSubquery(this.model, name, null, true);

      state.columns.push(new Expression(`(${query.sql}) as \`${name.replaceAll("`", "``")}_count\``, query.bindings));
    }

    const model: unknown = this.model;

    if(!isModelClass<ModelConstructor<Counted<TModel, TName>>>(model))
      throw new Error("A model query's class couldn't be read.");

    return new ModelQuery(this.connectionOf(), state, model, { eager: this.eager, pivot: this.pivot, without: this.without });
  }

  // Models with rows of the relation — at least one, or as many as the operator and count say.
  has<TName extends RelationName<TModel>>(name: TName, operator: Operator = ">=", count = 1): this {
    return this.addHas("and", name, null, operator, count, false);
  }

  // Models with rows of the relation that the callback's conditions match.
  whereHas<TName extends RelationName<TModel>>(name: TName, callback?: (query: ModelQuery<AsModel<RelatedAt<TModel, TName>>>) => unknown, operator: Operator = ">=", count = 1): this {
    return this.addHas("and", name, callback ?? null, operator, count, false);
  }

  orWhereHas<TName extends RelationName<TModel>>(name: TName, callback?: (query: ModelQuery<AsModel<RelatedAt<TModel, TName>>>) => unknown, operator: Operator = ">=", count = 1): this {
    return this.addHas("or", name, callback ?? null, operator, count, false);
  }

  // Models without rows of the relation (that the callback's conditions match).
  doesntHave<TName extends RelationName<TModel>>(name: TName): this {
    return this.addHas("and", name, null, ">=", 1, true);
  }

  whereDoesntHave<TName extends RelationName<TModel>>(name: TName, callback?: (query: ModelQuery<AsModel<RelatedAt<TModel, TName>>>) => unknown): this {
    return this.addHas("and", name, callback ?? null, ">=", 1, true);
  }

  // ---------- Writing ----------

  // Updates the rows it matches, `updated_at` with them when the model has timestamps — without the models'
  // events, as Eloquent's does.
  override async update(values: Updatable<TableOf<TableOfModel<TModel>>>): Promise<number> {
    this.assertWritable();

    const record = recordOf(values);
    const touched = definitionOf(this.model).timestamps && !("updated_at" in record) ? { ...record, updated_at: freshTimestamp() } : record;
    const query = compileUpdate(this.executable(), touched);

    return this.connectionOf().update(query.sql, query.bindings);
  }

  // Its rows made into models, a pivot's columns read into each one's `pivot`, and its relations loaded.
  protected override async rows(query: CompiledQuery): Promise<TModel[]> {
    const rows = await this.connectionOf().select(query.sql, query.bindings);
    const models = rows.map((row) => {
      if(!this.pivot)
        return hydrate(this.model, row);

      const pivot: Record<string, unknown> = {};
      const attributes: Record<string, unknown> = {};

      for(const [key, value] of Object.entries(row)) {
        if(key.startsWith("coven_pivot_"))
          pivot[key.slice("coven_pivot_".length)] = value;
        else
          attributes[key] = value;
      }

      const model = hydrate(this.model, attributes);

      setRelation(model, "pivot", typeof this.pivot == "function" ? hydrate(this.pivot, pivot) : pivot);

      return model;
    });

    await eagerLoad(models, this.eager);

    return models;
  }

  private addHas(boolean: "and" | "or", name: string, callback: Constraint | null, operator: Operator, count: number, not: boolean): this {
    const compare = operatorOf(operator);
    const exists = compare == ">=" && count == 1;
    const query = relationSubquery(this.model, name, callback, !exists);
    const sql = exists ? `${not ? "not exists" : "exists"} (${query.sql})` : `${not ? "not " : ""}(${query.sql}) ${compare} ?`;

    return this.push({ type: "raw", boolean, expression: new Expression(sql, exists ? query.bindings : [...query.bindings, count]) });
  }

  private keyColumn() {
    const definition = definitionOf(this.model);

    return `${definition.table}.${definition.primaryKey}`;
  }
}

// Where-clauses as one group when they hold an `or`, so the `or` stays inside them.
function grouped(wheres: readonly Where[]): Where[] {
  return wheres.some((where) => where.boolean == "or") ? [{ type: "nested", boolean: "and", wheres: [...wheres], not: false }] : [...wheres];
}
