# @coven-js/routing

Coven's router, the `Route` facade, controllers and middleware. Apps install [`@coven-js/coven`](../coven/README.md), which
includes this package.

```ts
import { Application, Route, RoutingServiceProvider, serve } from "@coven-js/coven";

import InvoiceController from "./InvoiceController.ts";

const app = new Application({ providers: [RoutingServiceProvider] });

Route.get("/invoices/{invoice}", [InvoiceController, "show"]).name("invoices.show").whereNumber("invoice");

await serve(app, { port: 3000 });
```

A route's handler is a function or a controller's method, given the request and the path's params, typed
from the path. The form request a controller names for a method (`static readonly requests = { store: LoginRequest }`) is
made, authorised and validated before it runs, and given to it in the request's place. The `URL` facade gives named routes' paths, and signs them with the app's key; the `signed`
middleware checks a signed one. See [`@coven-js/coven`](../coven/README.md) for the rest.
