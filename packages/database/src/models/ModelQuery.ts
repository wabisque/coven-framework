import { Collection } from "@coven-js/collections";
import type Connection from "#database/Connection";
import type { AnyModel, KeyOfModel, ModelConstructor, ScopeOfModel, TableOfModel } from "#models";
import ModelNotFoundError from "#models/ModelNotFoundError";
import type { CompiledQuery, Operator, TableOf, Updatable } from "#query";
import Expression from "#query/Expression";
import QueryBuilder from "#query/QueryBuilder";
import type { AsModel, Counted, Loaded, RelatedAt, RelationConstraints, RelationName, RelationPath } from "#relations";
import { compileUpdate } from "#internal/grammar";
import { definitionOf, freshTimestamp, hydrate, isModelClass, setRelation } from "#internal/models";
import type { QueryState } from "#internal/query";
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
  private readonly pivot: boolean;

  constructor(connection: Connection, state: QueryState, model: ModelConstructor<TModel>, options: { eager?: readonly EagerLoad[]; pivot?: boolean } = {}) {
    super(connection, state);
    this.model = model;
    this.eager = options.eager ?? [];
    this.pivot = options.pivot ?? false;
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

    return new ModelQuery(this.connectionOf(), this.retire(), model, { eager: [...this.eager, ...loads], pivot: this.pivot });
  }

  // Counts each of these relations' rows for each model, as `{relation}_count`.
  withCount<TName extends RelationName<TModel>>(...names: TName[]): ModelQuery<Counted<TModel, TName>> {
    const state = this.retire();

    state.columns ??= [`${definitionOf(this.model).table}.*`];

    for(const name of names) {
      const query = relationSubquery(this.model, name, null, true);

      state.columns.push(new Expression(`(${query.sql}) as \`${name.replaceAll("`", "``")}_count\``, query.bindings));
    }

    const model: unknown = this.model;

    if(!isModelClass<ModelConstructor<Counted<TModel, TName>>>(model))
      throw new Error("A model query's class couldn't be read.");

    return new ModelQuery(this.connectionOf(), state, model, { eager: this.eager, pivot: this.pivot });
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
    const record = recordOf(values);
    const touched = definitionOf(this.model).timestamps && !("updated_at" in record) ? { ...record, updated_at: freshTimestamp() } : record;
    const query = compileUpdate(this.state, touched);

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

      setRelation(model, "pivot", pivot);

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
