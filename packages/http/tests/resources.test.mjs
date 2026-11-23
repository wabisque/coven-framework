// API resources (H23): a resource's toArray(), awaited, given back by a handler as its JSON; a status of its own;
// a collection of them; resources within what toArray() gives worked out too; a JsonResource as it is, its
// resource; through the router's middleware, which see the response.
import { check } from "@hex-js/suite/check";

const { Application } = await import("@hex-js/foundation");
const { JsonResource, Response, serve } = await import("@hex-js/http");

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

const invoice = { number: "INV-1", total: 1500, tags: ["a", "b"], secret: "kept back" };
const app = new Application();
const server = await serve(app, {
  port: 0,
  handler: request => {
    if(request.path == "/one")
      return new InvoiceResource(invoice);
    if(request.path == "/created")
      return new InvoiceResource(invoice).status(201);
    if(request.path == "/many")
      return InvoiceResource.collection([invoice, { ...invoice, number: "INV-2", tags: ["c"] }]);
    if(request.path == "/plain")
      return new JsonResource({ id: 1 });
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
} finally {
  await server.close();
}
