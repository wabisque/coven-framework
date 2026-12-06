// API resources (H23, H24): a resource's toArray(), awaited, given back by a handler as its JSON; a status of its
// own; a collection of them, a Collection; a ResourceCollection of an app's own; additional() keys, the resource
// under `data`; conditional attributes — when(), whenNotNull(), mergeWhen(), whenLoaded(), whenCounted() — left
// out when their condition fails; a JsonResource as it is, its resource.
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { Collection } = await import("@coven-js/collections");
const { AnonymousResourceCollection, JsonResource, MissingValue, ResourceCollection, Response, serve } = await import("@coven-js/http");

class TagResource extends JsonResource {
  toArray() {
    return { tag: this.resource.toUpperCase() };
  }
}

class InvoiceResource extends JsonResource {
  async toArray(request) {
    await new Promise(resolve => setTimeout(resolve, 5));
    return { number: this.resource.number, total: this.resource.total, path: request.path, tags: TagResource.collection(this.resource.tags), nested: { first: new TagResource(this.resource.tags[0]) }, at: new Date(Date.UTC(2026, 10, 23)) };
  }
}

class TotalsCollection extends ResourceCollection {
  collects = InvoiceResource;

  toArray() {
    return { invoices: this.collection, total: this.collection.sum(resource => resource.resource.total), numbers: this.collection.pluck("resource").map(invoice => invoice.number) };
  }
}

// A model-like resource: loaded relations and counts, as a Coven model has them.
const contact = {
  name: "Ama",
  email: null,
  vip: true,
  lines_count: 3,
  invoices: [{ number: "INV-1", total: 1500, tags: ["a"] }],
  relationLoaded: name => name == "invoices",
};

class ContactResource extends JsonResource {
  toArray() {
    return {
      name: this.resource.name,
      email: this.whenNotNull(this.resource.email),
      vip: this.when(this.resource.vip, () => "yes"),
      guest: this.when(false, "no"),
      fallback: this.when(false, "no", "fallback"),
      invoices: InvoiceResource.collection(this.whenLoaded("invoices")),
      payments: InvoiceResource.collection(this.whenLoaded("payments")),
      first: this.whenLoaded("invoices", invoices => invoices[0].number),
      lines: this.whenCounted("lines"),
      notes: this.whenCounted("notes"),
      ...this.mergeWhen(this.resource.vip, { tier: "gold" }),
      ...this.mergeWhen(false, () => ({ hidden: true })),
      list: [1, this.when(false, 2), 3],
    };
  }
}

const invoice = { number: "INV-1", total: 1500, tags: ["a", "b"], secret: "kept back" };
const app = new Application();
const server = await serve(app, {
  port: 0,
  host: "127.0.0.1",
  handler: request => {
    if(request.path == "/one")
      return new InvoiceResource(invoice);
    if(request.path == "/created")
      return new InvoiceResource(invoice).status(201);
    if(request.path == "/many")
      return InvoiceResource.collection([invoice, { ...invoice, number: "INV-2", tags: ["c"] }]);
    if(request.path == "/plain")
      return new JsonResource({ id: 1 });
    if(request.path == "/totals")
      return new TotalsCollection([invoice, { ...invoice, number: "INV-2", total: 500 }]);
    if(request.path == "/additional")
      return InvoiceResource.collection([invoice]).additional({ meta: { count: 1 } });
    if(request.path == "/nobody")
      return new InvoiceResource(null).status(200);
    if(request.path == "/inside")
      return new JsonResource({ owner: new InvoiceResource(undefined), kept: new InvoiceResource(invoice) });
    if(request.path == "/contact")
      return new ContactResource(contact);
    if(request.path == "/held")
      return { invoice: new InvoiceResource(invoice), list: InvoiceResource.collection([invoice]), gone: new InvoiceResource(null), left: new MissingValue(), count: 1 };
    if(request.path == "/listed")
      return [new InvoiceResource(invoice), { nested: new InvoiceResource(invoice) }];
    if(request.path == "/wrapped") {
      try {
        return Response.json({ invoice: new InvoiceResource(invoice) });
      } catch(error) {
        return { refused: error instanceof TypeError && /can't be written as JSON/.test(error.message) };
      }
    }
    return Response.noContent();
  },
});
const base = `http://127.0.0.1:${server.port}`;
const get = async path => {
  const response = await fetch(`${base}${path}`);
  return { status: response.status, body: await response.json() };
};

try {
  const one = await get("/one");
  check("a resource: its toArray(), awaited, as JSON, 200, nothing else of the resource", one.status == 200 && JSON.stringify(one.body) == '{"number":"INV-1","total":1500,"path":"/one","tags":[{"tag":"A"},{"tag":"B"}],"nested":{"first":{"tag":"A"}},"at":"2026-11-23T00:00:00.000Z"}', JSON.stringify(one.body));
  check("…status(): its own", (await get("/created")).status == 201);
  const many = await get("/many");
  check("collection(): an array of them, each worked out, unwrapped", many.status == 200 && many.body.map(item => item.number).join() == "INV-1,INV-2" && many.body[1].tags[0].tag == "C", JSON.stringify(many.body));
  check("a JsonResource as it is: its resource", JSON.stringify((await get("/plain")).body) == '{"id":1}');

  const collection = InvoiceResource.collection([invoice]);
  check("collection(): an AnonymousResourceCollection, its `collection` a Collection of the class's resources", collection instanceof AnonymousResourceCollection && collection.collection instanceof Collection && collection.collection[0] instanceof InvoiceResource && collection.collection.first()?.resource === invoice);
  const totals = await get("/totals");
  check("a ResourceCollection of an app's own: `collects`, and its collection's methods in toArray()", JSON.stringify(totals.body) == '{"invoices":[{"number":"INV-1","total":1500,"path":"/totals","tags":[{"tag":"A"},{"tag":"B"}],"nested":{"first":{"tag":"A"}},"at":"2026-11-23T00:00:00.000Z"},{"number":"INV-2","total":500,"path":"/totals","tags":[{"tag":"A"},{"tag":"B"}],"nested":{"first":{"tag":"A"}},"at":"2026-11-23T00:00:00.000Z"}],"total":2000,"numbers":["INV-1","INV-2"]}', JSON.stringify(totals.body));
  const additional = await get("/additional");
  check("additional(): the resource under `data`, the keys beside it", additional.body.data?.[0]?.number == "INV-1" && additional.body.meta?.count == 1, JSON.stringify(additional.body));
  const conditional = await get("/contact");
  check("conditional attributes: when() and whenNotNull() left out when they fail, a fallback kept; mergeWhen() spread in; an array's item left out", JSON.stringify(conditional.body) == '{"name":"Ama","vip":"yes","fallback":"fallback","invoices":[{"number":"INV-1","total":1500,"path":"/contact","tags":[{"tag":"A"}],"nested":{"first":{"tag":"A"}},"at":"2026-11-23T00:00:00.000Z"}],"first":"INV-1","lines":3,"tier":"gold","list":[1,3]}', JSON.stringify(conditional.body));
  check("…whenLoaded(): a relation loaded, a collection of it; one not, left out (the collection too) — no query made; whenCounted() likewise", conditional.body.payments === undefined && conditional.body.notes === undefined && new MissingValue() instanceof MissingValue);
  const nobody = await fetch(`http://127.0.0.1:${server.port}/nobody`);
  check("a resource of null (or undefined) is null, toArray() not asked — it'd read a property of null", nobody.status == 200 && await nobody.json() === null);
  const inside = await (await fetch(`http://127.0.0.1:${server.port}/inside`)).json();
  check("…and one inside another's data is null in its place, the others as they were", inside.owner === null && inside.kept.number == "INV-1");
  const held = await get("/held");
  check("an object a handler gives, holding resources: each worked out, a null resource null, a MissingValue left out (H55)", held.status == 200 && held.body.invoice?.number == "INV-1" && held.body.invoice.path == "/held" && held.body.list?.[0]?.tags?.[0]?.tag == "A" && held.body.gone === null && !("left" in held.body) && held.body.count == 1, JSON.stringify(held.body));
  const listed = await get("/listed");
  check("…an array of them, and a resource within an object within it", listed.body[0]?.number == "INV-1" && listed.body[1]?.nested?.number == "INV-1", JSON.stringify(listed.body));
  check("Response.json() with a resource inside is refused — it can't work one out — not written as its internals", (await get("/wrapped")).body.refused === true);
} finally {
  await server.close();
}
