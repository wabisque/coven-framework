import { AbstractPaginator } from "@coven-js/database";
import type { ResourceOf } from "#http";
import type AnonymousResourceCollection from "#http/AnonymousResourceCollection";
import JsonResource from "#http/JsonResource";
import MissingValue from "#http/MissingValue";
import type Request from "#http/Request";

// Makes the collection JsonResource.collection() gives: set by AnonymousResourceCollection's module as it loads,
// as it extends JsonResource and JsonResource can't import it back.
type AnonymousCollectionFactory = <TResource extends JsonResource<unknown>>(
  collects: new (resource: ResourceOf<TResource>) => TResource,
  resources: Iterable<ResourceOf<TResource>> | MissingValue,
) => AnonymousResourceCollection<TResource>;

let makeAnonymous: AnonymousCollectionFactory | null = null;

export function setAnonymousCollection(factory: AnonymousCollectionFactory) {
  makeAnonymous = factory;
}

export function anonymousCollection<TResource extends JsonResource<unknown>>(
  collects: new (resource: ResourceOf<TResource>) => TResource,
  resources: Iterable<ResourceOf<TResource>> | MissingValue,
): AnonymousResourceCollection<TResource> {
  if(!makeAnonymous)
    throw new Error("Resource collections aren't loaded: import JsonResource from @coven-js/http.");

  return makeAnonymous(collects, resources);
}

// A value with the resources in it worked out, and what was left out (a MissingValue) dropped — from objects
// whose prototype is Object's or none, and arrays (a Collection's items too); anything else (a model, a date)
// as it is, for JSON to write.
export async function resolved(value: unknown, request: Request): Promise<unknown> {
  if(value instanceof JsonResource)
    return resolved(await value.resolve(request), request);

  // A page of results (H69), its items worked out — `page.through((student) => new StudentResource(student))` — with its links and meta: the answer a page is, whether a handler gives it, or an answer holds it.
  if(value instanceof AbstractPaginator)
    return { data: await resolved([...value.items], request), links: value.links(), meta: value.meta() };

  if(Array.isArray(value)) {
    const items: readonly unknown[] = value;
    const resolvedItems = await Promise.all(items.map((item) => resolved(item, request)));

    return resolvedItems.filter((item) => !(item instanceof MissingValue));
  }

  if(typeof value == "object" && value !== null && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    const entries = await Promise.all(Object.entries(value).map(async ([key, item]): Promise<[string, unknown]> => [key, await resolved(item, request)]));

    return Object.fromEntries(entries.filter(([, item]) => !(item instanceof MissingValue)));
  }

  return value;
}

// A value given as a function, to be called only when it's used — as Laravel's value(), so a value that is a
// function is given as one that gives it.
export function isProducer<TValue>(value: TValue | (() => TValue)): value is () => TValue {
  return typeof value == "function";
}
