import type Connection from "#database/Connection";
import type { AnyModel, ModelConstructor } from "#models";
import ModelQuery from "#models/ModelQuery";
import type { RelatedKey } from "#relations";
import { recordOf } from "#internal/query";
import { connectionOf, definitionOf, freshTimestamp, modelState } from "#internal/models";
import type { QueryState } from "#internal/query";
import type { PivotSettings } from "#internal/relations";
import { isKeyList, keyOfText, presentKeys } from "#internal/relations";

// A belongs-to-many relation's query for one model (H10), as Laravel's BelongsToMany: the related models its
// pivot table links it to (`organisation.related("members")`), each with its `pivot`, and attach(), detach(),
// sync() and updateExistingPivot(), which write the pivot.
export default class BelongsToMany<TRelated extends AnyModel, TPivot> extends ModelQuery<TRelated> {
  private readonly parent: AnyModel;
  private readonly settings: PivotSettings;

  constructor(connection: Connection, state: QueryState, related: ModelConstructor<TRelated>, link: { parent: AnyModel; pivot: PivotSettings }) {
    super(connection, state, related, { pivot: true });
    this.parent = link.parent;
    this.settings = link.pivot;
  }

  // Links the related models (or keys), the pivot's columns given these attributes.
  async attach(ids: RelatedKey<TRelated> | readonly RelatedKey<TRelated>[], attributes: Partial<TPivot> = {}): Promise<void> {
    await this.attachKeys(this.keysOf(ids), attributes);
  }

  // Unlinks the related models (or keys) — all of them, when none are named — giving back how many it unlinked.
  async detach(ids?: RelatedKey<TRelated> | readonly RelatedKey<TRelated>[]): Promise<number> {
    const query = this.pivotQuery().where(this.settings.foreignPivotKey, this.parentKey());

    if(ids !== undefined) {
      const keys = this.keysOf(ids);

      if(!keys.length)
        return 0;

      query.whereIn(this.settings.relatedPivotKey, presentKeys(keys));
    }

    return query.delete();
  }

  // Links exactly these related models (or keys): those not linked attached, those linked and not named detached;
  // given as an object of keys and pivot attributes, the linked ones' pivots updated with them.
  async sync(ids: readonly RelatedKey<TRelated>[] | Readonly<Record<string, Partial<TPivot>>>): Promise<{ attached: unknown[]; detached: unknown[]; updated: unknown[] }> {
    const wanted = isKeyList(ids) ? new Map(this.keysOf(ids).map((key) => [String(key), { key, attributes: {} }])) : new Map(Object.entries(ids).map(([key, attributes]) => [key, { key: keyOfText(key), attributes }]));
    const current = await this.pivotQuery().where(this.settings.foreignPivotKey, this.parentKey()).pluck(this.settings.relatedPivotKey);
    const linked = new Map(current.map((key) => [String(key), key]));
    const detached = [...linked].filter(([key]) => !wanted.has(key)).map(([, key]) => key);
    const attached: unknown[] = [];
    const updated: unknown[] = [];

    if(detached.length)
      await this.pivotQuery().where(this.settings.foreignPivotKey, this.parentKey()).whereIn(this.settings.relatedPivotKey, presentKeys(detached)).delete();

    for(const [key, { key: value, attributes }] of wanted) {
      if(!linked.has(key)) {
        await this.attachKeys([value], attributes);
        attached.push(value);
      } else if(Object.keys(attributes).length && await this.updatePivot(value, attributes))
        updated.push(value);
    }

    return { attached, detached, updated };
  }

  // Updates a linked related model's pivot, giving back how many rows it changed.
  async updateExistingPivot(id: RelatedKey<TRelated>, attributes: Partial<TPivot>): Promise<number> {
    const [key] = this.keysOf(id);

    return this.updatePivot(key, attributes);
  }

  private async attachKeys(keys: readonly unknown[], attributes: Partial<TPivot>) {
    if(keys.length)
      await this.pivotQuery().insert(keys.map((key) => this.pivotRow(key, attributes)));
  }

  private async updatePivot(key: unknown, attributes: Partial<TPivot>): Promise<number> {
    const values = { ...recordOf(attributes), ...this.settings.timestamps ? { updated_at: freshTimestamp() } : {} };

    return this.pivotQuery().where(this.settings.foreignPivotKey, this.parentKey()).where(this.settings.relatedPivotKey, key).update(values);
  }

  private pivotQuery() {
    return connectionOf(definitionOf(this.model)).table(this.settings.table);
  }

  private pivotRow(key: unknown, attributes: Partial<TPivot>): Record<string, unknown> {
    const now = freshTimestamp();

    return {
      [this.settings.foreignPivotKey]: this.parentKey(),
      [this.settings.relatedPivotKey]: key,
      ...this.settings.timestamps ? { created_at: now, updated_at: now } : {},
      ...recordOf(attributes),
    };
  }

  private parentKey() {
    return modelState(this.parent).attributes[this.settings.parentKey];
  }

  private keysOf(ids: RelatedKey<TRelated> | readonly RelatedKey<TRelated>[]): unknown[] {
    const list: readonly RelatedKey<TRelated>[] = isKeyList(ids) ? ids : [ids];

    return list.map((id) => typeof id == "object" ? modelState(id).attributes[this.settings.relatedKey] : id);
  }
}
