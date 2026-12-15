import type Connection from "#database/Connection";
import type { AnyModel, ModelConstructor } from "#models";
import ModelQuery from "#models/ModelQuery";
import type { PivotFill, RelatedKey } from "#relations";
import { recordOf } from "#internal/query";
import { connectionOf, definitionOf, freshTimestamp, modelState, writeAttribute } from "#internal/models";
import type { QueryState } from "#internal/query";
import { emptyState } from "#internal/query";
import type { PivotSettings } from "#internal/relations";
import { isKeyList, keyOfText, presentKeys } from "#internal/relations";

// A belongs-to-many relation's query for one model (H10), as Laravel's BelongsToMany: the related models its
// pivot table links it to (`organisation.related("members")`), each with its `pivot`, and attach(), detach(),
// sync() and updateExistingPivot(), which write the pivot.
export default class BelongsToMany<TRelated extends AnyModel, TPivot> extends ModelQuery<TRelated> {
  private readonly parent: AnyModel;
  private readonly settings: PivotSettings;

  constructor(connection: Connection, state: QueryState, related: ModelConstructor<TRelated>, link: { parent: AnyModel; pivot: PivotSettings }) {
    super(connection, state, related, { pivot: link.pivot.using ?? true });
    this.parent = link.parent;
    this.settings = link.pivot;
  }

  // Links the related models (or keys), the pivot's columns given these attributes.
  async attach(ids: RelatedKey<TRelated> | readonly RelatedKey<TRelated>[], attributes?: PivotFill<TPivot>): Promise<void> {
    await this.attachKeys(this.keysOf(ids), attributes);
  }

  // Unlinks the related models (or keys) — all of them, when none are named — giving back how many it unlinked.
  async detach(ids?: RelatedKey<TRelated> | readonly RelatedKey<TRelated>[]): Promise<number> {
    const keys = ids === undefined ? undefined : this.keysOf(ids);

    if(keys && !keys.length)
      return 0;

    return this.detachKeys(keys);
  }

  // Links exactly these related models (or keys): those not linked attached, those linked and not named detached;
  // given as an object of keys and pivot attributes, the linked ones' pivots updated with them.
  async sync(ids: readonly RelatedKey<TRelated>[] | Readonly<Record<string, PivotFill<TPivot>>>): Promise<{ attached: unknown[]; detached: unknown[]; updated: unknown[] }> {
    const wanted = isKeyList(ids) ? new Map(this.keysOf(ids).map((key): [string, { key: unknown; attributes: PivotFill<TPivot> | undefined }] => [String(key), { key, attributes: undefined }])) : new Map(Object.entries(ids).map(([key, attributes]) => [key, { key: keyOfText(key), attributes }]));
    const current = await this.pivotQuery().where(this.settings.foreignPivotKey, this.parentKey()).pluck(this.settings.relatedPivotKey);
    const linked = new Map(current.map((key) => [String(key), key]));
    const detached = [...linked].filter(([key]) => !wanted.has(key)).map(([, key]) => key);
    const attached: unknown[] = [];
    const updated: unknown[] = [];

    if(detached.length)
      await this.detachKeys(detached);

    for(const [key, { key: value, attributes }] of wanted) {
      if(!linked.has(key)) {
        await this.attachKeys([value], attributes);
        attached.push(value);
      } else if(attributes && Object.keys(attributes).length && await this.updatePivot(value, attributes))
        updated.push(value);
    }

    return { attached, detached, updated };
  }

  // Updates a linked related model's pivot, giving back how many rows it changed.
  async updateExistingPivot(id: RelatedKey<TRelated>, attributes: PivotFill<TPivot>): Promise<number> {
    const [key] = this.keysOf(id);

    return this.updatePivot(key, attributes);
  }

  private async attachKeys(keys: readonly unknown[], attributes: PivotFill<TPivot> | undefined) {
    const using = this.settings.using;

    if(!using) {
      if(keys.length)
        await this.pivotQuery().insert(keys.map((key) => this.pivotRow(key, attributes)));

      return;
    }

    // Through the pivot model (H76), a row at a time: its casts, a key it makes (a ULID) and its observers apply, and its timestamps are its own.
    for(const key of keys) {
      const model = new using();

      for(const [column, value] of Object.entries({ [this.settings.foreignPivotKey]: this.parentKey(), [this.settings.relatedPivotKey]: key, ...attributes ? recordOf(attributes) : {} })) {
        if(value !== undefined)
          writeAttribute(model, column, value);
      }

      await model.save();
    }
  }

  // Unlinks these related keys (all of this model's links, when none are named): in one statement, or, with a pivot model, each of its models deleted.
  private async detachKeys(keys: readonly unknown[] | undefined): Promise<number> {
    if(this.settings.using) {
      const models = await this.usingQuery(keys).get();

      for(const model of models)
        await model.delete();

      return models.length;
    }

    const query = this.pivotQuery().where(this.settings.foreignPivotKey, this.parentKey());

    if(keys)
      query.whereIn(this.settings.relatedPivotKey, presentKeys(keys));

    return query.delete();
  }

  private async updatePivot(key: unknown, attributes: PivotFill<TPivot>): Promise<number> {
    if(this.settings.using) {
      let changed = 0;

      for(const model of await this.usingQuery([key]).get()) {
        for(const [column, value] of Object.entries(recordOf(attributes))) {
          if(value !== undefined)
            writeAttribute(model, column, value);
        }

        if(model.isDirty()) {
          await model.save();
          changed++;
        }
      }

      return changed;
    }

    const values = { ...recordOf(attributes), ...this.settings.timestamps ? { updated_at: freshTimestamp() } : {} };

    return this.pivotQuery().where(this.settings.foreignPivotKey, this.parentKey()).where(this.settings.relatedPivotKey, key).update(values);
  }

  // A query of the pivot model's table for this model's links, to these related keys when they're named.
  private usingQuery(keys: readonly unknown[] | undefined) {
    const using = this.settings.using;

    if(!using)
      throw new Error("A pivot model's query was asked for by a relation that has none.");

    const query = new ModelQuery(connectionOf(definitionOf(using)), emptyState(this.settings.table), using).where(this.settings.foreignPivotKey, this.parentKey());

    return keys ? query.whereIn(this.settings.relatedPivotKey, presentKeys(keys)) : query;
  }

  private pivotQuery() {
    return connectionOf(definitionOf(this.model)).table(this.settings.table);
  }

  private pivotRow(key: unknown, attributes: PivotFill<TPivot> | undefined): Record<string, unknown> {
    const now = freshTimestamp();

    return {
      [this.settings.foreignPivotKey]: this.parentKey(),
      [this.settings.relatedPivotKey]: key,
      ...this.settings.timestamps ? { created_at: now, updated_at: now } : {},
      ...attributes ? recordOf(attributes) : {},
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
