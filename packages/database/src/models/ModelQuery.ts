import type Connection from "#database/Connection";
import Collection from "#collections/Collection";
import type { AnyModel, KeyOfModel, ModelConstructor, ScopeOfModel, TableOfModel } from "#models";
import ModelNotFoundError from "#models/ModelNotFoundError";
import type { CompiledQuery, Updatable, TableOf } from "#query";
import QueryBuilder from "#query/QueryBuilder";
import { compileUpdate } from "#internal/grammar";
import { definitionOf, freshTimestamp, hydrate } from "#internal/models";
import type { QueryState } from "#internal/query";
import { recordOf } from "#internal/query";

// A query of a model's table (H10), as Eloquent's builder: the typed query builder, its rows made into models
// — get() gives a Collection of them; first(), find() and sole() one — with findOrFail(), firstOrFail() and
// findMany(). select() and the joins give a plain query builder, its rows rows, as their type says.
export default class ModelQuery<TModel extends AnyModel> extends QueryBuilder<ScopeOfModel<TModel>, TableOfModel<TModel>, TModel> {
  readonly model: ModelConstructor<TModel>;

  constructor(connection: Connection, state: QueryState, model: ModelConstructor<TModel>) {
    super(connection, state);
    this.model = model;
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

  // Updates the rows it matches, `updated_at` with them when the model has timestamps — without the models'
  // events, as Eloquent's does.
  override async update(values: Updatable<TableOf<TableOfModel<TModel>>>): Promise<number> {
    const record = recordOf(values);
    const touched = definitionOf(this.model).timestamps && !("updated_at" in record) ? { ...record, updated_at: freshTimestamp() } : record;
    const query = compileUpdate(this.state, touched);

    return this.connectionOf().update(query.sql, query.bindings);
  }

  protected override async rows(query: CompiledQuery): Promise<TModel[]> {
    const rows = await this.connectionOf().select(query.sql, query.bindings);

    return rows.map((row) => hydrate(this.model, row));
  }

  private keyColumn() {
    const definition = definitionOf(this.model);

    return `${definition.table}.${definition.primaryKey}`;
  }
}
