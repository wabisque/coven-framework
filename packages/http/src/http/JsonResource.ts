import type Request from "#http/Request";
import Response from "#http/Response";

// What a model, or anything, is as an API answers with it (H23), as Laravel's API resources: a subclass's
// toArray() says — the keys it chooses, worked out as it likes, awaited if it must be — and a handler gives the
// resource back. Unlike Laravel's, it isn't wrapped in `data`. Resources within what toArray() gives (a
// collection of another, say) are worked out too.
//
//   export default class UserResource extends JsonResource<User> {
//     toArray() {
//       return { id: this.resource.id, name: this.resource.name, email: this.resource.email };
//     }
//   }
//
//   return new UserResource(user);                  // 200
//   return new UserResource(user).status(201);
//   return UserResource.collection(users);          // an array of them
export default class JsonResource<TResource> {
  readonly resource: TResource;
  private statusCode = 200;

  constructor(resource: TResource) {
    this.resource = resource;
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

  // A resource of each of the resources, in order: `UserResource.collection(users)`.
  static collection<TResource>(
    this: new (resource: TResource) => JsonResource<TResource>,
    resources: Iterable<TResource>,
  ): JsonResource<JsonResource<TResource>[]> {
    return new JsonResource([...resources].map((resource) => new this(resource)));
  }

  // What toArray() gives, the resources within it worked out too.
  async resolve(request: Request): Promise<unknown> {
    return resolved(await this.toArray(request), request);
  }

  async toResponse(request: Request): Promise<Response> {
    return Response.json(await this.resolve(request), this.statusCode);
  }
}

// A value with the resources in its arrays and plain objects worked out; anything else (a model, a date) as it
// is, for JSON to write.
async function resolved(value: unknown, request: Request): Promise<unknown> {
  if(value instanceof JsonResource)
    return value.resolve(request);

  if(Array.isArray(value)) {
    const items: readonly unknown[] = value;

    return Promise.all(items.map((item) => resolved(item, request)));
  }

  if(typeof value == "object" && value !== null && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    const entries = Object.entries(value).map(async ([key, item]): Promise<[string, unknown]> => [key, await resolved(item, request)]);

    return Object.fromEntries(await Promise.all(entries));
  }

  return value;
}
