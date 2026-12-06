import type Connection from "#database/Connection";
import type { AnyModel, ModelConstructor } from "#models";
import ModelQuery from "#models/ModelQuery";
import { modelState, setRelation } from "#internal/models";
import type { QueryState } from "#internal/query";

// A belongs-to relation's query for one model (H10), as Laravel's BelongsTo: the model whose key it holds
// (`invoice.related("contact").first()`), and associate() and dissociate(), which set the key — the parent to
// save after.
export default class BelongsTo<TRelated extends AnyModel> extends ModelQuery<TRelated> {
  private readonly parent: AnyModel;
  private readonly name: string;
  private readonly foreignKey: string;
  private readonly ownerKey: string;

  constructor(connection: Connection, state: QueryState, related: ModelConstructor<TRelated>, link: { parent: AnyModel; name: string; foreignKey: string; ownerKey: string }) {
    super(connection, state, related);
    this.parent = link.parent;
    this.name = link.name;
    this.foreignKey = link.foreignKey;
    this.ownerKey = link.ownerKey;
  }

  // Sets the parent's key to the model's, and the relation loaded to it.
  associate(model: TRelated) {
    modelState(this.parent).attributes[this.foreignKey] = modelState(model).attributes[this.ownerKey];
    setRelation(this.parent, this.name, model);
  }

  // Sets the parent's key to null, and the relation loaded to null.
  dissociate() {
    modelState(this.parent).attributes[this.foreignKey] = null;
    setRelation(this.parent, this.name, null);
  }
}
