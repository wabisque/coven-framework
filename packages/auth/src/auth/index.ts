import type { AnyModel, ColumnOfModel, Model, ModelConstructor } from "@hex-js/database";

export { default as Auth } from "#auth/Auth";
export { default as AuthManager } from "#auth/AuthManager";
export { default as AuthServiceProvider } from "#auth/AuthServiceProvider";
export { default as Authenticate } from "#auth/Authenticate";
export { default as AuthenticationError } from "#auth/AuthenticationError";
export { default as EnsureEmailIsVerified } from "#auth/EnsureEmailIsVerified";
export { default as EnsureGuest } from "#auth/EnsureGuest";
export { default as ModelUserProvider } from "#auth/ModelUserProvider";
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

// What Auth.attempt() and validate() take: the password, and the columns that find the user (`email`).
export type Credentials = { readonly password: string }
  & { readonly [TColumn in Exclude<AuthUser extends AnyModel ? ColumnOfModel<AuthUser> : string, "password">]?: string | number };

// A model class, as a provider is given it: one with Model's statics.
export type UserModelClass = ModelConstructor<AnyModel> & Omit<typeof Model, "prototype">;

// Authentication, as `config/auth.ts` gives it, Laravel's config/auth.php's (H20):
// - `defaults.guard`: the guard used unless another is named;
// - `guards`: each guard's driver ("session", the one there is) and the provider of its users;
// - `providers`: each provider's driver ("model") and the model;
// - `rehashOnLogin`: whether a password hashed at an old cost is hashed again as its user signs in (true).
export interface AuthConfig {
  defaults: { guard: string };
  guards: Readonly<Record<string, GuardConfig>>;
  providers: Readonly<Record<string, ProviderConfig>>;
  rehashOnLogin: boolean;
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
