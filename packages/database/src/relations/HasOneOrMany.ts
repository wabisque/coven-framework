import { Collection } from "@coven-js/collections";
import type Connection from "#database/Connection";
import type { AnyModel, ModelConstructor } from "#models";
import ModelQuery from "#models/ModelQuery";
import type { RelatedCreate } from "#relations";
import { modelState, writeAttribute } from "#internal/models";
import type { QueryState } from "#internal/query";

// A has-one or has-many relation's query for one model (H10), as Laravel's HasOne and HasMany: the related
// models holding its key (`invoice.related("lines")`) — a model query of them — and making them, its key filled
// in.
export default class HasOneOrMany<TRelated extends AnyModel, TForeignKey extends string = never> extends ModelQuery<TRelated> {
  private readonly parent: AnyModel;
  private readonly foreignKey: string;
  private readonly localKey: string;

  constructor(connection: Connection, state: QueryState, related: ModelConstructor<TRelated>, link: { parent: AnyModel; foreignKey: string; localKey: string }) {
    super(connection, state, related);
    this.parent = link.parent;
    this.foreignKey = link.foreignKey;
    this.localKey = link.localKey;
  }

  // Makes a related model with the parent's key, and saves it.
  async create(attributes: RelatedCreate<TRelated, TForeignKey>): Promise<TRelated> {
    const model = new this.model();

    for(const [key, value] of Object.entries(attributes)) {
      if(value !== undefined)
        writeAttribute(model, key, value);
    }

    return this.save(model);
  }

  async createMany(list: readonly RelatedCreate<TRelated, TForeignKey>[]): Promise<Collection<TRelated>> {
    const made = new Collection<TRelated>();

    for(const attributes of list)
      made.push(await this.create(attributes));

    return made;
  }

  // Gives a model the parent's key, and saves it.
  async save(model: TRelated): Promise<TRelated> {
    this.tie(model);
    await model.save();

    return model;
  }

  // A new model with the parent's key, as firstOrNew(), firstOrCreate() and updateOrCreate() make one.
  protected override newModel(): TRelated {
    return this.tie(super.newModel());
  }

  private tie(model: TRelated): TRelated {
    modelState(model).attributes[this.foreignKey] = modelState(this.parent).attributes[this.localKey];

    return model;
  }
}
