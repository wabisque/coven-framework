import type { Connection } from "@coven-js/database";
import type { Request } from "@coven-js/http";
import type { AuthConfig, Guard } from "#auth";
import AccessTokenRepository from "#auth/AccessTokenRepository";
import ModelUserProvider from "#auth/ModelUserProvider";
import SessionGuard from "#auth/SessionGuard";
import TokenGuard from "#auth/TokenGuard";

// A request's authentication (H20), as Laravel's AuthManager: its guards, each made when it's first asked for,
// from the configuration — a session's (H20) or a personal access token's (H66). Made once a request (a scoped
// binding), so each guard reads its user once.
export default class AuthManager {
  readonly config: AuthConfig;
  private readonly request: Request;
  private readonly connections: (name: string | null) => Connection;
  private readonly guards = new Map<string, Guard>();
  private defaultGuard: string;

  // `connections` gives the database connection a token guard's table is on: the named one, or the default for null.
  constructor(config: AuthConfig, request: Request, connections: (name: string | null) => Connection = () => {
    throw new Error("A token guard needs the database: register DatabaseServiceProvider with the app.");
  }) {
    this.config = config;
    this.request = request;
    this.connections = connections;
    this.defaultGuard = config.defaults.guard;
  }

  guard(name: string = this.defaultGuard): Guard {
    const made = this.guards.get(name);

    if(made)
      return made;

    const settings = this.config.guards[name];

    if(!settings)
      throw new Error(`There's no auth guard named ${name}: the configuration has `
        + `${Object.keys(this.config.guards).join(", ")}.`);

    const providerSettings = this.config.providers[settings.provider];

    if(!providerSettings)
      throw new Error(`The auth guard ${name}'s provider, ${settings.provider}, isn't configured.`);

    const provider = new ModelUserProvider(providerSettings.model, providerSettings.passwordColumn);
    const guard: Guard = settings.driver == "token"
      ? new TokenGuard(name, provider, new AccessTokenRepository(this.connections(settings.connection), settings.table), this.request, { expire: settings.expire })
      : new SessionGuard(name, provider, this.request, { rehashOnLogin: this.config.rehashOnLogin });

    this.guards.set(name, guard);

    return guard;
  }

  // The session guard named, or — with no name — the default if it's one, else the first the configuration has: what signing in and out is done through, as `Auth.login()` does.
  sessionGuard(name?: string): SessionGuard {
    const named = name ?? (this.config.guards[this.defaultGuard]?.driver == "session"
      ? this.defaultGuard
      : Object.keys(this.config.guards).find(each => this.config.guards[each]?.driver == "session"));

    if(named === undefined)
      throw new Error("There's no session guard in config/auth.ts to sign in or out of.");

    const guard = this.guard(named);

    if(!(guard instanceof SessionGuard))
      throw new Error(`The auth guard ${guard.name} is a token guard, which has no session to sign in or out of: `
        + "give the name of a session guard, or add one to config/auth.ts.");

    return guard;
  }

  // The token guard named, or — with no name — the first the configuration has: what personal access tokens are made and read through.
  tokenGuard(name?: string): TokenGuard {
    const named = name ?? Object.keys(this.config.guards).find(each => this.config.guards[each]?.driver == "token");

    if(named === undefined)
      throw new Error("There's no token guard in config/auth.ts: add one, `api: { driver: \"token\", provider: \"users\" }`.");

    const guard = this.guard(named);

    if(!(guard instanceof TokenGuard))
      throw new Error(`The auth guard ${guard.name} is a session guard, not a token guard: `
        + "add one to config/auth.ts, { driver: \"token\", provider: \"users\" }.");

    return guard;
  }

  // Makes a guard the default for the rest of the request, as the `auth` middleware does with the one that
  // found the user.
  shouldUse(name: string): void {
    this.guard(name);
    this.defaultGuard = name;
  }
}
