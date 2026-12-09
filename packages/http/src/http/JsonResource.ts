import type { LoadedRelationName, LoadedRelationValue, ResourceOf } from "#http";
import type AnonymousResourceCollection from "#http/AnonymousResourceCollection";
import MissingValue from "#http/MissingValue";
import type Request from "#http/Request";
import Response from "#http/Response";
import { anonymousCollection, resolved, isProducer } from "#internal/resources";

// What a model, or anything, is as an API answers with it (H23, H24), as Laravel's API resources: a subclass's
// toArray() says — the keys it chooses, worked out as it likes, awaited if it must be — and a handler gives the
// resource back. Unlike Laravel's, it isn't wrapped in `data`, unless additional() gives keys to go beside it.
// Resources within what toArray() gives are worked out too, and keys a condition left out (when(),
// whenLoaded(), …) are dropped.
//
//   export default class UserResource extends JsonResource<User> {
//     toArray() {
//       return {
//         id: this.resource.id,
//         name: this.resource.name,
//         organisations: OrganisationResource.collection(this.whenLoaded("organisations")),
//         ...this.mergeWhen(this.resource.verified, { verified_at: this.resource.email_verified_at }),
//       };
//     }
//   }
//
//   return new UserResource(await user.load("organisations"));      // 200
//   return new UserResource(user).status(201);
//   return UserResource.collection(users);                           // a collection of them
export default class JsonResource<TResource> {
  // What it's of: never null within toArray(), which a resource of null isn't asked for.
  declare readonly resource: TResource;
  private readonly missing: boolean;
  private statusCode = 200;
  protected extra: Readonly<Record<string, unknown>> | null = null;

  // A resource of null or undefined is null, as Laravel's: `new UserResource(await User.find(9))` answers null for no one, and a resource within another's toArray() is null the same way —
  // toArray() isn't asked, so it needn't check.
  constructor(resource: TResource | null | undefined) {
    this.missing = resource === null || resource === undefined;
    Reflect.set(this, "resource", resource);
  }

  // What it is as JSON: the resource itself, unless a subclass says otherwise.
  toArray(_request: Request): unknown {
    return this.resource;
  }

  // The status it's answered with; 200 unless said.
  status(status: number): this {
    this.statusCode = status;

    return this;
  }

  // Keys to answer with beside it — its own JSON then under `data`, as Laravel's: `.additional({ meta })`.
  additional(data: Readonly<Record<string, unknown>>): this {
    this.extra = { ...this.extra, ...data };

    return this;
  }

  // A collection of resources of this class, one for each item, in order: `UserResource.collection(users)`. Given
  // a value whenLoaded() left out, the collection is left out too. (The class's `prototype` is what types it: a
  // class's constructor alone is read loosely.)
  static collection<TResource extends JsonResource<unknown>>(
    this: { prototype: TResource } & (new (resource: ResourceOf<TResource>) => TResource),
    resources: Iterable<ResourceOf<TResource>> | MissingValue,
  ): AnonymousResourceCollection<TResource> {
    return anonymousCollection(this, resources);
  }

  // The value, when the condition holds (or what the function gives); else the fallback, or left out.
  protected when<TValue, TFallback = MissingValue>(condition: unknown, value: TValue | (() => TValue), fallback?: TFallback): TValue | TFallback | MissingValue {
    if(!condition)
      return fallback === undefined ? new MissingValue() : fallback;

    return isProducer(value) ? value() : value;
  }

  // The value, unless it's null or undefined: then left out.
  protected whenNotNull<TValue>(value: TValue): NonNullable<TValue> | MissingValue {
    return value ?? new MissingValue();
  }

  // The attributes, spread into toArray()'s, when the condition holds: `...this.mergeWhen(isAdmin, { … })`.
  protected mergeWhen<TValues extends object>(condition: unknown, values: TValues | (() => TValues)): Partial<TValues> {
    if(!condition)
      return {};

    return isProducer(values) ? values() : values;
  }

  // A relation of the model's, when it's loaded (with() or load()); else left out — so a resource never makes a
  // query of its own. Given a function, what it gives with the relation.
  protected whenLoaded<TName extends LoadedRelationName<TResource>>(relation: TName): LoadedRelationValue<TResource, TName> | MissingValue;
  protected whenLoaded<TName extends LoadedRelationName<TResource>, TValue>(relation: TName, value: (loaded: LoadedRelationValue<TResource, TName>) => TValue): TValue | MissingValue;
  protected whenLoaded(relation: string, value?: (loaded: unknown) => unknown): unknown {
    const resource: unknown = this.resource;
    const loadedTest: unknown = typeof resource == "object" && resource !== null ? Reflect.get(resource, "relationLoaded") : undefined;

    if(typeof loadedTest != "function" || Reflect.apply(loadedTest, resource, [relation]) !== true)
      return new MissingValue();

    const loaded: unknown = Reflect.get(Object(resource), relation);

    return value ? value(loaded) : loaded;
  }

  // A relation's count, when withCount() added it (`{relation}_count`); else left out.
  protected whenCounted(relation: LoadedRelationName<TResource>): number | MissingValue {
    const resource: unknown = this.resource;
    const count: unknown = typeof resource == "object" && resource !== null ? Reflect.get(resource, `${relation}_count`) : undefined;

    return typeof count == "number" ? count : new MissingValue();
  }

  // A resource is worked out for a request, which JSON.stringify() hasn't: so a resource put into
  // `Response.json()` is refused, rather than written as its internals. Return it (or an object holding it) from a handler instead.
  toJSON(): never {
    throw new TypeError(`${this.constructor.name} can't be written as JSON on its own: return it, or an object holding it, from the handler, which works it out for the request.`);
  }

  // What toArray() gives, the resources within it worked out and what was left out dropped.
  async resolve(request: Request): Promise<unknown> {
    if(this.missing)
      return null;

    return resolved(await this.toArray(request), request);
  }

  async toResponse(request: Request): Promise<Response> {
    return Response.json(this.wrap(await this.resolve(request)), this.statusCode);
  }

  // What's answered for what resolve() gave: it, unless additional() gave keys to go beside it, then under `data`.
  protected wrap(data: unknown): unknown {
    return this.extra ? { data, ...this.extra } : data;
  }
}

