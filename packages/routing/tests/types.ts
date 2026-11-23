// What TypeScript makes of routes (H3): params read from the path, typed, for functions and controllers'
// methods alike, and the controller's method checked. Checked by `tsc -p packages/routing/tests`, never run.
import type { Request, Response } from "@hex-js/http";
import { FormRequest } from "@hex-js/http";
import type { Middleware, Next, RouteParams } from "@hex-js/routing";
import { Route, Router } from "@hex-js/routing";
import { rules } from "@hex-js/validation";

export const both: RouteParams<"/invoices/{invoice}/lines/{line?}"> = { invoice: "12" };
export const none: RouteParams<"/invoices"> = {};

class InvoiceController {
  index(request: Request) {
    return { path: request.path };
  }

  show(_request: Request, params: { invoice: string }) {
    return { invoice: params.invoice };
  }

  lines(_request: Request, params: RouteParams<"/invoices/{invoice}/lines/{line?}">) {
    return params.line ?? "all";
  }

  total = 12;
}

Route.get("/invoices", [InvoiceController, "index"]).name("invoices.index");
Route.get("/invoices/{invoice}", [InvoiceController, "show"]).whereNumber("invoice");
Route.get("/invoices/{invoice}/lines/{line?}", [InvoiceController, "lines"]);
Route.get("/invoices/{invoice}", (_request, { invoice }) => invoice.toUpperCase());
Route.post("/invoices/{invoice}/lines/{line?}", (_request, params) => params.line?.length ?? 0);
Route.prefix("/api").name("api.").group(router => {
  router.get("/health", () => ({ ok: true }));
});

const router = new Router();
export const url: string = router.url("invoices.show", { invoice: 12 });

// @ts-expect-error A param the path doesn't have.
Route.get("/invoices", (_request, { invoice }) => invoice);
// @ts-expect-error An optional param may be undefined.
Route.get("/invoices/{invoice?}", (_request, { invoice }) => invoice.length);
// @ts-expect-error A method the controller doesn't have.
Route.get("/invoices", [InvoiceController, "destroy"]);
// @ts-expect-error A property that isn't a method.
Route.get("/invoices", [InvoiceController, "total"]);
// @ts-expect-error A method that needs a param the path doesn't give.
Route.get("/invoices", [InvoiceController, "show"]);

// ---------- Form requests (H24) ----------

class LoginRequest extends FormRequest {
  rules() {
    return rules({ email: "required|string|email", password: "required|string", remember: "boolean" });
  }
}

class StoreLineRequest extends FormRequest {
  rules() {
    return rules({ amount: "required|numeric" });
  }

  override async authorize() {
    return (await this.user()) !== null;
  }
}

class SessionController {
  store(request: LoginRequest) {
    const email: string = request.validated().email;
    const remember: boolean | undefined = request.validated("remember");
    // @ts-expect-error A field the rules don't have.
    request.validated("name");

    return { email, remember };
  }

  update(request: StoreLineRequest, params: { invoice: string }) {
    const amount: number = request.validated("amount");

    return { amount, invoice: params.invoice };
  }

  destroy(request: Request) {
    return request.path;
  }
}

Route.post("/login", [SessionController, "store", LoginRequest]);
Route.put("/invoices/{invoice}/lines", [SessionController, "update", StoreLineRequest]);
// A method that takes the plain request is given the form request, which is one.
Route.post("/logout", [SessionController, "destroy", LoginRequest]);
// @ts-expect-error A method that takes a form request, named without it.
Route.post("/login", [SessionController, "store"]);
// @ts-expect-error A method that takes another form request than the one named.
Route.post("/login", [SessionController, "store", StoreLineRequest]);
// @ts-expect-error A method that needs a param the path doesn't give.
Route.post("/lines", [SessionController, "update", StoreLineRequest]);
// @ts-expect-error A class that isn't a form request.
Route.post("/login", [SessionController, "destroy", SessionController]);

// ---------- Middleware ----------

class Authenticate implements Middleware {
  async handle(request: Request, next: Next, ...guards: string[]) {
    const response: Response = await next(request);

    return guards.length ? response.header("x-guards", guards) : response;
  }

  terminate(_request: Request, response: Response) {
    return response.status();
  }
}

router.aliasMiddleware("auth", Authenticate).middlewareGroup("api", ["auth", Authenticate]);
router.globalMiddleware((request, next) => next(request));
Route.get("/me", () => null).middleware("auth:web", Authenticate).withoutMiddleware("throttle");

class NotMiddleware {
  run() {
    return null;
  }
}

// @ts-expect-error A middleware's class has handle().
router.aliasMiddleware("nope", NotMiddleware);
