import { Collection } from "@coven-js/collections";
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
}
