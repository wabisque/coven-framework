// What TypeScript makes of the HTTP API (H2, H5): input stays unknown; typed getters, handlers and the error
// handler's callbacks are usable.
import { Container } from "@coven-js/container";
import { Application } from "@coven-js/foundation";
import type { Collection } from "@coven-js/collections";
import type { AnonymousResourceCollection, HttpServer, RequestHandler, UploadedFile } from "@coven-js/http";
import { abort, ErrorHandler, FormRequest, HttpError, JsonResource, Request, Response, serve } from "@coven-js/http";
import { ValidationError } from "@coven-js/validation";

declare const request: Request;
declare const app: Application;

export const input: unknown = request.input("amount");
export const values: Record<string, unknown> = request.input();
export const query: string | string[] | undefined = request.query("tag");
export const name: string = request.string("name");
export const count: number = request.integer("count");
export const enabled: boolean = request.boolean("enabled");
export const parameter: string | undefined = request.route("invoice");
export const headers: string | string[] | undefined = request.header("set-cookie");
export const handler: RequestHandler = async (current, scope) => {
  const scoped: Container = scope;

  return Response.json({
    amount: current.input("amount"),
    found: current.has("amount"),
    container: scoped instanceof Container
  });
};
export const serving: Promise<HttpServer> = serve(app, { handler, port: 0 });
export const missing: HttpError = new HttpError(404);
export const status: number = missing.status;

// @ts-expect-error Request input is unknown until it is validated.
export const notAString: string = request.input("amount");
// @ts-expect-error Integer getters take a field name.
request.integer(5);
// @ts-expect-error Setting route parameters is the router's, not a request's.
request.setRouteParameters({ invoice: "1" });

// ---------- Errors ----------

class InvoiceLocked extends Error {
  readonly number = "INV-1";
}

new ErrorHandler({ debug: true })
  .reportable(InvoiceLocked, error => error.number.length > 0)
  .renderable(InvoiceLocked, (error, current) => Response.json({ locked: error.number, path: current.path }, 423))
  .dontReport(InvoiceLocked);

export const invalid = new ValidationError({ email: ["The email field is required."] });
export const never: () => never = () => abort(404);

// @ts-expect-error A renderer's error is of its class.
new ErrorHandler().renderable(InvoiceLocked, (error: { code: number }) => error.code);

// ---------- Validation (H7) ----------
export const validated: Promise<{ email: string; age?: number | null }> = request.validate({ email: "required|email", age: "nullable|integer" });

// ---------- API resources (H23) ----------
interface Invoice {
  number: string;
  total: number;
}

class InvoiceResource extends JsonResource<Invoice> {
  override toArray() {
    return { number: this.resource.number, total: this.resource.total };
  }
}

export const one = new InvoiceResource({ number: "INV-1", total: 1500 }).status(201);
export const many: AnonymousResourceCollection<InvoiceResource> = InvoiceResource.collection([{ number: "INV-1", total: 1 }]);
export const numbers: Collection<string> = many.collection.map((invoice) => invoice.resource.number);
// @ts-expect-error A resource of invoices is given invoices.
new InvoiceResource({ number: 1 });
// @ts-expect-error …and a collection of them, too.
InvoiceResource.collection([{ id: 1 }]);

// A form request's input is read by its rules' fields (H50): a field that isn't one is an error, a plain request's any.
class SignupRequest extends FormRequest.rules({ email: "required|email", "lines.*.account": "required|integer", lines: "array" }) {
  read() {
    this.input("email");
    this.input("lines.0.account");
    this.string("email");
    this.has("lines");
    // @ts-expect-error not a field of the rules
    this.input("emial");
    // @ts-expect-error
    this.integer("age");
  }
}
declare const plain: Request;
plain.input("anything");
void SignupRequest;

// Files (H67): a request's file is an UploadedFile or null, and a file rule types the validated field as one.
export const photo: UploadedFile | null = request.file("photo");
export const photos: UploadedFile[] = request.files("photos");
export const sent: boolean = request.hasFile("photo");
export const validatedFile = request.validate({ photo: "required|image|max:2048", note: "nullable|string" }).then(data => {
  const file: UploadedFile = data.photo;
  const note: string | null | undefined = data.note;
  // @ts-expect-error a file isn't a string
  const text: string = data.photo;

  return [file, note, text];
});
export const kind: string = (photo as UploadedFile).type;
export const width: number | null = (photo as UploadedFile).width;
