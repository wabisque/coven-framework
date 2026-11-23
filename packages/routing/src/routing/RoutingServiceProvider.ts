import { ServiceProvider } from "@hex-js/foundation";
import { HTTP_HANDLER } from "@hex-js/http";
import Router from "#routing/Router";
import ValidateSignature from "#routing/ValidateSignature";
import { setRouteApplication } from "#internal/routing";

// Routing for an app (H3): its Router, made once, bound as what answers its requests (so `serve(app)` needs no
// handler), with the `signed` middleware aliased (H22); and the Route and URL facades pointed at it.
export default class RoutingServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(Router, () => new Router().aliasMiddleware("signed", ValidateSignature));
    app.bind(ValidateSignature, () => new ValidateSignature(app));
    app.instance(HTTP_HANDLER, (request, scope) => app.make(Router).handle(request, scope));
    setRouteApplication(app);
  }
}
