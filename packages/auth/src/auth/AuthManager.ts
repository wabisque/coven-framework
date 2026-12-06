import type { Request } from "@coven-js/http";
import type { AuthConfig } from "#auth";
import ModelUserProvider from "#auth/ModelUserProvider";
import SessionGuard from "#auth/SessionGuard";

// A request's authentication (H20), as Laravel's AuthManager: its guards, each made when it's first asked for,
// from the configuration. Made once a request (a scoped binding), so each guard reads its user once.
export default class AuthManager {
  readonly config: AuthConfig;
  private readonly request: Request;
  private readonly guards = new Map<string, SessionGuard>();
  private defaultGuard: string;

  constructor(config: AuthConfig, request: Request) {
    this.config = config;
    this.request = request;
    this.defaultGuard = config.defaults.guard;
  }

  guard(name: string = this.defaultGuard): SessionGuard {
    const made = this.guards.get(name);

    if(made)
      return made;

    const settings = this.config.guards[name];

    if(!settings)
      throw new Error(`There's no auth guard named ${name}: the configuration has `
        + `${Object.keys(this.config.guards).join(", ")}.`);

    const provider = this.config.providers[settings.provider];

    if(!provider)
      throw new Error(`The auth guard ${name}'s provider, ${settings.provider}, isn't configured.`);

    const guard = new SessionGuard(name, new ModelUserProvider(provider.model, provider.passwordColumn), this.request, {
      rehashOnLogin: this.config.rehashOnLogin,
    });

    this.guards.set(name, guard);

    return guard;
  }

  // Makes a guard the default for the rest of the request, as the `auth` middleware does with the one that
  // found the user.
  shouldUse(name: string): void {
    this.guard(name);
    this.defaultGuard = name;
  }
}
