import type { ResourceOf } from "#http";
import type JsonResource from "#http/JsonResource";
import type MissingValue from "#http/MissingValue";
import ResourceCollection from "#http/ResourceCollection";
import { setAnonymousCollection } from "#internal/resources";

// What JsonResource.collection() gives (H24), as Laravel's AnonymousResourceCollection: a ResourceCollection of
// the class it was called on, with no class of its own.
export default class AnonymousResourceCollection<TResource extends JsonResource<unknown>> extends ResourceCollection<TResource> {
  protected readonly collects: new (resource: ResourceOf<TResource>) => TResource;

  constructor(resources: Iterable<ResourceOf<TResource>> | MissingValue, collects: new (resource: ResourceOf<TResource>) => TResource) {
    super(resources);
    this.collects = collects;
  }
}

setAnonymousCollection((collects, resources) => new AnonymousResourceCollection(resources, collects));
