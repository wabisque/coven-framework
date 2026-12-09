import Command from "#console/Command";
import { generated, middlewareStub, writeNewFile } from "#internal/generators";

// `make:middleware` (H68), as Laravel's: a new middleware in `app/Http/Middleware/`, which a route uses by its class or by a name `router.aliasMiddleware()` gives it.
export default class MakeMiddlewareCommand extends Command.signature(`make:middleware
  {name : The middleware's class, as EnsureTeacher}`) {
  override readonly description = "Make a new middleware";

  async handle() {
    const { relative, className } = generated("middleware", "app/Http/Middleware", this.argument("name"));

    await writeNewFile(this.app.basePath, relative, middlewareStub(className));
    this.info(`Made ${relative}.`);
    this.comment(`Name it for routes in RouteServiceProvider's boot(): router.aliasMiddleware("${className.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase()}", ${className}).`);

    return 0;
  }
}
