import type { AnyModel, ColumnOfModel, Model, ModelConstructor } from "@hex-js/database";

export { default as Auth } from "#auth/Auth";
export { default as AuthManager } from "#auth/AuthManager";
export { default as AuthServiceProvider } from "#auth/AuthServiceProvider";
export { default as Authenticate } from "#auth/Authenticate";
export { default as AuthenticationError } from "#auth/AuthenticationError";
export { default as EnsureEmailIsVerified } from "#auth/EnsureEmailIsVerified";
export { default as EnsureGuest } from "#auth/EnsureGuest";
export { default as DatabaseTokenRepository } from "#auth/DatabaseTokenRepository";
export { default as ModelUserProvider } from "#auth/ModelUserProvider";
export { default as Password } from "#auth/Password";
export { default as PasswordBroker } from "#auth/PasswordBroker";
export { default as SessionGuard } from "#auth/SessionGuard";

declare module "@hex-js/http" {
  // A request's user(): the model HexAuth names.
  interface RequestServices {
    user: AuthUser;
  }
}

// The app's users, declared once (`declare module "@hex-js/hex" { interface HexAuth { user: User } }`), as
// HexConfig is: what request.user() and Auth.user() give, and what Auth.attempt() takes the columns of. It's
// the model config/auth.ts's provider names.
export interface HexAuth {}

// The model HexAuth names; any model while it names none.
export type AuthUser = HexAuth extends { user: infer TUser } ? TUser : AnyModel;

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
// - `guards`: each guard's driver ("session", the one there is) and the provider of its users;
// - `providers`: each provider's driver ("model") and the model;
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

export interface GuardConfig {
  driver: "session";
  provider: string;
}

export interface ProviderConfig {
  driver: "model";
  model: UserModelClass;
}

// A user that says whether its email is confirmed, for the `verified` middleware, as Laravel's
// MustVerifyEmail; a user without it is confirmed when its `email_verified_at` is set.
export interface MustVerifyEmail {
  hasVerifiedEmail(): boolean;
}
