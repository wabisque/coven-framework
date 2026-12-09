import { Collection } from "@coven-js/collections";
import { AbstractPaginator } from "@coven-js/database";
import type { ResourceOf } from "#http";
import JsonResource from "#http/JsonResource";
import MissingValue from "#http/MissingValue";
import type Request from "#http/Request";

// A collection of resources (H24), as Laravel's ResourceCollection: made from the items — models, or anything —
// each a resource of the class `collects` names, as `collection`, a Collection, to toArray() as it likes. It
// answers, as single resources do, unwrapped: the resources, an array; with additional() keys, under `data`.
//
//   export default class UserCollection extends ResourceCollection<UserResource> {
//     protected readonly collects = UserResource;
//
//     toArray() {
//       return { data: this.collection, owners: this.collection.filter((user) => user.resource.owner).length };
//     }
//   }
export default abstract class ResourceCollection<TResource extends JsonResource<unknown>> extends JsonResource<Iterable<ResourceOf<TResource>> | MissingValue> {
  // The class of the resources it's of.
  protected abstract readonly collects: new (resource: ResourceOf<TResource>) => TResource;
  private made: Collection<TResource> | null = null;

  // The resources, one for each item, in order: a Collection, so map(), filter(), groupBy() and the rest are
  // there. Empty when the items were left out (whenLoaded()).
  get collection(): Collection<TResource> {
    this.made ??= this.resource instanceof MissingValue
      ? Collection.make<TResource>()
      : Collection.make([...this.resource].map((item) => new this.collects(item)));

    return this.made;
  }

  // The resources, unless the items were left out: then left out too.
  override toArray(_request: Request): unknown {
    return this.resource instanceof MissingValue ? this.resource : this.collection;
  }

  // Of a page of results (`paginate()`, H69) it's the page's answer, as Laravel's: what toArray() gave under `data` (a list of resources, or the keys a subclass's toArray() chose, beside which `links` and `meta` go),
  // and the page's `links` and `meta` — so a collection nested in another answer has them too.
  override async resolve(request: Request): Promise<unknown> {
    const data = await super.resolve(request);
    const page = this.resource;

    if(!(page instanceof AbstractPaginator))
      return data;

    const paging = { links: page.links(), meta: page.meta() };

    return typeof data == "object" && data !== null && !Array.isArray(data) ? { ...data, ...paging } : { data, ...paging };
  }

  // A page's answer already has its own keys: those of additional() go beside them, not around them.
  protected override wrap(data: unknown): unknown {
    return this.resource instanceof AbstractPaginator ? { ...(typeof data == "object" && data !== null ? data : {}), ...this.extra } : super.wrap(data);
  }
}
