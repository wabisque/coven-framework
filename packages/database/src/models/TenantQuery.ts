import { Collection } from "@coven-js/collections";
import type Connection from "#database/Connection";
import type { AnyModel, ModelConstructor } from "#models";
import ModelQuery from "#models/ModelQuery";
import type { RelatedCreate } from "#relations";
import { modelState, writeAttribute } from "#internal/models";
import type { QueryState } from "#internal/query";

// One tenant's rows of a model (H26, amended): the query `Model.forTenant(id)` gives — a model query holding
// `where {table}.{tenant column} = id`, as a has-many relation holds its parent's key — and the models made
// through it with the tenant's id in their tenant column, as Laravel's `$school->students()->create()`, but for a
// tenant that is only an id, with no row of a model loaded to start from. A model given another tenant's id — made
// with one, or read from another tenant's row — is refused, never moved or saved.
export default class TenantQuery<TModel extends AnyModel, TColumn extends string = never> extends ModelQuery<TModel> {
  readonly tenantColumn: string;
  readonly tenantId: number | string;

  constructor(connection: Connection, state: QueryState, model: ModelConstructor<TModel>, tenant: { column: string; id: number | string }) {
    super(connection, state, model);
    this.tenantColumn = tenant.column;
    this.tenantId = tenant.id;
  }

  // Makes a model with the tenant's id, and saves it.
  async create(attributes: RelatedCreate<TModel, TColumn>): Promise<TModel> {
    return this.save(this.made(attributes));
  }

  async createMany(list: readonly RelatedCreate<TModel, TColumn>[]): Promise<Collection<TModel>> {
    const made = new Collection<TModel>();

    for(const attributes of list)
      made.push(await this.create(attributes));

    return made;
  }

  // The tenant's model with these attributes — or one made with them and `values`, and saved.
  async firstOrCreate(attributes: RelatedCreate<TModel, TColumn>, values: Partial<RelatedCreate<TModel, TColumn>> = {}): Promise<TModel> {
    const found = await this.matching(attributes).first();

    return found ?? this.create({ ...attributes, ...values });
  }

  // The tenant's model with these attributes updated to `values` — or one made with both, and saved.
  async updateOrCreate(attributes: RelatedCreate<TModel, TColumn>, values: Partial<RelatedCreate<TModel, TColumn>> = {}): Promise<TModel> {
    const found = await this.matching(attributes).first();

    if(!found)
      return this.create({ ...attributes, ...values });

    await found.update(values);

    return found;
  }

  // Gives a model the tenant's id, and saves it: a model of another tenant is refused.
  async save(model: TModel): Promise<TModel> {
    this.assertOwn(model);
    modelState(model).attributes[this.tenantColumn] = this.tenantId;
    await model.save();

    return model;
  }

  private made(attributes: object): TModel {
    const model = new this.model();

    for(const [key, value] of Object.entries(attributes)) {
      if(value !== undefined)
        writeAttribute(model, key, value);
    }

    return model;
  }

  // A query for the tenant's models with these attributes, each set through its cast first.
  private matching(attributes: object): this {
    const probe = this.made(attributes);

    return this.clone().whereAttributes(probe.getAttributes());
  }

  private assertOwn(model: TModel) {
    const own = modelState(model).attributes[this.tenantColumn];

    if(own !== undefined && own !== null && String(own) !== String(this.tenantId))
      throw new RangeError(`A ${this.model.name} of ${this.tenantColumn} ${String(own)} can't be saved for ${this.tenantColumn} ${String(this.tenantId)}.`);
  }
}
