import type { Container } from "@coven-js/container";
import type { AnyModel, ColumnOfModel, Model, ModelConstructor } from "@coven-js/database";
import type AuthorisationResponse from "#auth/AuthorisationResponse";
import type Policy from "#auth/Policy";
import type SessionGuard from "#auth/SessionGuard";
import type TokenGuard from "#auth/TokenGuard";

export { default as AccessToken } from "#auth/AccessToken";
export { default as AccessTokenRepository } from "#auth/AccessTokenRepository";
export { default as Auth } from "#auth/Auth";
export { default as AuthManager } from "#auth/AuthManager";
export { default as AuthServiceProvider } from "#auth/AuthServiceProvider";
export { default as Authenticate } from "#auth/Authenticate";
export { default as AuthenticationError } from "#auth/AuthenticationError";
export { default as AuthorisationError } from "#auth/AuthorisationError";
export { default as AuthorisationGate } from "#auth/AuthorisationGate";
export { default as AuthorisationResponse } from "#auth/AuthorisationResponse";
export { default as Authorise } from "#auth/Authorise";
export { default as Gate } from "#auth/Gate";
export { default as Policy } from "#auth/Policy";
export { default as CheckAbilities } from "#auth/CheckAbilities";
export { default as CheckForAnyAbility } from "#auth/CheckForAnyAbility";
export { default as EnsureEmailIsVerified } from "#auth/EnsureEmailIsVerified";
export { default as EnsureGuest } from "#auth/EnsureGuest";
export { default as DatabaseTokenRepository } from "#auth/DatabaseTokenRepository";
export { default as ModelUserProvider } from "#auth/ModelUserProvider";
export { default as Password } from "#auth/Password";
export { default as PasswordBroker } from "#auth/PasswordBroker";
export { default as SessionGuard } from "#auth/SessionGuard";
export { default as Token } from "#auth/Token";
export type { NewAccessToken } from "#auth/Token";
export { default as TokenGuard } from "#auth/TokenGuard";

declare module "@coven-js/http" {
  // A request's user(): the model CovenAuth names.
  interface RequestServices {
    user: AuthUser;
  }
}

// What an AuthorisationGate is made with (H25).
export interface AuthorisationGateOptions {
  // Where a policy bound is made from, outside a request; in one, the request's scope.
  container: Container;
  // The policies by their models, shared by a gate and those forUser() makes of it.
  policies?: Map<unknown, PolicyClass>;
  // Who's asking: the request's user unless said.
  user?: () => Promise<AuthUser | null>;
  // The `before` callbacks (H70), shared as the policies are, so a gate forUser() makes — and one registered after it was made — applies them.
  before?: BeforeCallback[];
  // The abilities defined on no model (H71), shared as the policies are.
  abilities?: Map<string, AbilityCallback>;
}

// What Gate.before() takes (H70), as Laravel's: called with the user, the ability asked for and what it's asked with (the model and any arguments more; for an ability on no model, H71, what that takes), before the policy or the definition is asked. `true` allows and `false` denies (an AuthorisationResponse
// does too, saying why), without asking the policy; nothing — null, undefined, no return — leaves it to the policy, so `user.role == "admin" ? true : null` lets an administrator do anything and no one else's checks
// change. Mind that `false` isn't nothing: `(user) => user.role == "admin"` refuses everyone who isn't one. Never called for a guest, who is refused without asking.
export type BeforeCallback = {
  // A method's shape, so a callback typed for a model (`(user, ability, model: AnyModel) => …`, as it had to be before H71) is still one: what it's given may now be an ability on no model's arguments.
  bivarianceHack(user: AuthUser, ability: string, ...args: unknown[]): PolicyResult | null | undefined | void | Promise<PolicyResult | null | undefined | void>;
}["bivarianceHack"];

// What Gate.define() takes (H71): given the user, and what the ability is asked with — what CovenAuth's `abilities` says that name takes.
export type DefinedAbilityCallback<TAbility extends string = string> = (user: AuthUser, ...args: DefinedArguments<TAbility>) => PolicyResult | Promise<PolicyResult>;

// A defined ability as the gate keeps it, whatever it takes.
export type AbilityCallback = (user: AuthUser, ...args: never[]) => PolicyResult | Promise<PolicyResult>;

// The app's users, declared once (`declare module "@coven-js/coven" { interface CovenAuth { user: User } }`), as
// CovenConfig is: what request.user() and Auth.user() give, and what Auth.attempt() takes the columns of. It's
// the model config/auth.ts's provider names. Its `policies`, the app's policies (H25) — `policies:
// [MembershipPolicy, OrganisationPolicy]` — are what the Gate checks abilities against. Its `abilities`, those on no model (H71), are what
// `Gate.define()` defines and the Gate checks by name.
export interface CovenAuth {}

// The model CovenAuth names; any model while it names none.
export type AuthUser = CovenAuth extends { user: infer TUser } ? TUser : AnyModel;

// The policies CovenAuth names, any of them; never while it names none.
export type AuthPolicy = CovenAuth extends { policies: infer TPolicies extends readonly Policy[] } ? TPolicies[number] : never;

// The abilities CovenAuth names on no model (H71): `abilities: { "view-reports": []; "close-term": [term: Term] }`, each name to what it's asked with after the user, as a policy's method is. Any name, asked with anything,
// while CovenAuth names neither these nor policies; none named but these, once it names either.
export type DefinedAbility = CovenAuth extends { abilities: infer TAbilities } ? keyof TAbilities & string : [AuthPolicy] extends [never] ? string : never;

// What a defined ability is asked with, after the user.
export type DefinedArguments<TAbility extends string> = CovenAuth extends { abilities: infer TAbilities }
  ? TAbility extends keyof TAbilities ? TAbilities[TAbility] extends readonly unknown[] ? TAbilities[TAbility] : never : never
  : unknown[];

// What a policy's ability answers (H25): yes, no, or either saying why (`this.deny("…")`); awaited if it must be.
export type PolicyResult = boolean | AuthorisationResponse;

// What Policy.for(Membership) gives to extend: a policy for that model, the model recorded on the class too.
export type PolicyBase<TModel extends AnyModel> = { readonly model: ModelConstructor<TModel> } & (abstract new () => ModelPolicy<TModel>);

// A policy with its model given, as Policy.for() gives it — an interface, so TypeScript doesn't count `model`
// abstract in the classes that extend it.
export interface ModelPolicy<TModel extends AnyModel> extends Policy<TModel> {
  readonly model: ModelConstructor<TModel>;
}

// A policy class, as Gate.policies() takes it: one CovenAuth names, made with nothing unless the container has it
// bound; any policy while CovenAuth names none.
export type PolicyClass = { readonly model: ModelConstructor<AnyModel> }
  & (new () => [AuthPolicy] extends [never] ? Policy : AuthPolicy);

// The policy CovenAuth names for a model: the one whose model it is (or extends). Models' types carry their
// table's name, so two are told apart however alike their columns.
export type PolicyOf<TModel extends AnyModel> = PolicyFor<AuthPolicy, TModel>;

type PolicyFor<TPolicy, TModel> = TPolicy extends Policy<infer TPolicyModel> ? TModel extends TPolicyModel ? TPolicy : never : never;

// A function as a policy's ability is: given the user, the model, and anything more.
type AbilityFunction<TModel, TRest extends readonly unknown[]> = (user: AuthUser, model: TModel, ...rest: TRest) => PolicyResult | Promise<PolicyResult>;

// The abilities Gate.authorise() and its kin may ask of a model: its policy's methods given the user and it —
// `"update" | "remove"` for a membership; none for a model with no policy; any name while CovenAuth names no
// policies.
export type AbilityOf<TModel extends AnyModel> = [AuthPolicy] extends [never]
  ? string
  : [PolicyOf<TModel>] extends [never]
    ? never
    : {
      [TKey in Exclude<keyof PolicyOf<TModel>, keyof Policy> & string]: PolicyOf<TModel>[TKey] extends AbilityFunction<TModel, infer _TRest> ? TKey : never;
    }[Exclude<keyof PolicyOf<TModel>, keyof Policy> & string];

// What an ability takes after the user and the model: `[organisation: Organisation]` if its method takes one.
export type AbilityArguments<TModel extends AnyModel, TAbility extends string> = [AuthPolicy] extends [never]
  ? unknown[]
  : TAbility extends keyof PolicyOf<TModel>
    ? PolicyOf<TModel>[TAbility] extends AbilityFunction<TModel, infer TRest> ? TRest : never
    : never;

// What finds a user: their columns' values (`{ email }`), the password aside.
export type UserLookup = {
  readonly [TColumn in Exclude<AuthUser extends AnyModel ? ColumnOfModel<AuthUser> : string, "password">]?: string | number;
};

// What Auth.attempt() and validate() take: the password, and the columns that find the user (`email`).
export type Credentials = { readonly password: string } & UserLookup;

// What Password.reset() takes: what finds the user, the token their link carried, and the new password.
export type ResetCredentials = UserLookup & { readonly token: string; readonly password: string };

// What a password broker says it did (H22), as Laravel's: a link sent; asked again too soon; no such user; a token
// that isn't theirs, or has expired; the password reset.
export type PasswordStatus = "passwords.sent" | "passwords.throttled" | "passwords.user" | "passwords.token" | "passwords.reset";

// A model class, as a provider is given it: one with Model's statics.
export type UserModelClass = ModelConstructor<AnyModel> & Omit<typeof Model, "prototype">;

// Authentication, as `config/auth.ts` gives it, Laravel's config/auth.php's (H20):
// - `defaults.guard`: the guard used unless another is named;
// - `guards`: each guard's driver ("session" or "token", H66) and the provider of its users;
// - `providers`: each provider's driver ("model"), the model and the column of its password hash (`passwordColumn`,
//   "password");
// - `rehashOnLogin`: whether a password hashed at an old cost is hashed again as its user signs in (true);
// - `passwords`: each password broker's provider, its tokens' table, the minutes a token lasts (60) and the seconds
//   before another can be asked for (60); `defaults.passwords`, the one used unless another is named.
export interface AuthConfig {
  defaults: { guard: string; passwords: string | null };
  guards: Readonly<Record<string, GuardConfig>>;
  providers: Readonly<Record<string, ProviderConfig>>;
  passwords: Readonly<Record<string, PasswordsConfig>>;
  rehashOnLogin: boolean;
}

export interface PasswordsConfig {
  provider: string;
  table: string;
  connection: string | null;
  expire: number;
  throttle: number;
}

// A guard, as `config/auth.ts` gives it (H20, H66): by the session — the front end on the app's own domain, with its cookie and CSRF token — or by a personal access token, which a client on another
// domain, or an app that isn't a browser, sends as `Authorization: Bearer <token>`.
// - `driver`: "session" or "token";
// - `provider`: the provider of its users;
// - a token guard's `table`: where its tokens are kept ("personal_access_tokens", which `make:token-table` makes); `connection`: the database connection it's on, null for the default;
//   `expire`: the whole minutes a token lasts from when it was made, whatever its own end, or null.
export type GuardConfig = SessionGuardConfig | TokenGuardConfig;

export interface SessionGuardConfig {
  driver: "session";
  provider: string;
}

export interface TokenGuardConfig {
  driver: "token";
  provider: string;
  table: string;
  connection: string | null;
  expire: number | null;
}

// What a guard is: signs in by the session or by a token. Both read their user once a request; only a session guard signs one in and out, and only a token guard has the token.
export type Guard = SessionGuard | TokenGuard;

export interface ProviderConfig {
  driver: "model";
  model: UserModelClass;
  // The column holding a user's password hash ("password"): `password_hash` when the table calls it that. What
  // Auth.attempt() is given stays `password`; only where it is read from, and a rehash written to, changes.
  passwordColumn: string;
}

// A user that says whether its email is confirmed, for the `verified` middleware, as Laravel's
// MustVerifyEmail; a user without it is confirmed when its `email_verified_at` is set.
export interface MustVerifyEmail {
  hasVerifiedEmail(): boolean;
}
