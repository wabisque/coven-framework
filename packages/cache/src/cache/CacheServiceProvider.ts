import { Config } from "@coven-js/config";
import { registerCommands } from "@coven-js/console";
import { ServiceProvider } from "@coven-js/foundation";
import { Router } from "@coven-js/routing";
import CacheClearCommand from "#commands/CacheClearCommand";
import MakeCacheTableCommand from "#commands/MakeCacheTableCommand";
import CacheManager from "#cache/CacheManager";
import CacheRateLimiter from "#cache/CacheRateLimiter";
import ThrottleRequests from "#cache/ThrottleRequests";
import { cacheConfigOf, setCacheApplication } from "#internal/cache";

// An app's cache (H18): the CacheManager, made once from `config("cache")` (a "database" store unless it says
// otherwise); the rate limiter, counting in the configuration's `limiter` store, or the default one; the Cache and
// RateLimiter facades pointed at the app; the `throttle` middleware alias, on the router if there is one; and
// `make:cache-table` and `cache:clear`.
export default class CacheServiceProvider extends ServiceProvider {
  override register() {
    const app = this.app;

    app.singleton(CacheManager, () => new CacheManager(app, cacheConfigOf(app.make(Config).get("cache"))));
    app.singleton(CacheRateLimiter, () => {
      const manager = app.make(CacheManager);

      return new CacheRateLimiter(manager.store(manager.config.limiter ?? undefined));
    });
    app.bind(ThrottleRequests, (container) => new ThrottleRequests(container.make(CacheRateLimiter)));
    setCacheApplication(app);
    registerCommands(app, [MakeCacheTableCommand, CacheClearCommand]);
  }

  override boot() {
    if(this.app.has(Router))
      this.app.make(Router).aliasMiddleware("throttle", ThrottleRequests);
  }
}
