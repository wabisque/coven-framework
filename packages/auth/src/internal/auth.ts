import { createHash } from "node:crypto";
import type { Container } from "@coven-js/container";
import type { AnyModel } from "@coven-js/database";
import { Model } from "@coven-js/database";
import { Hash } from "@coven-js/hashing";
import { currentRequest } from "@coven-js/http/internal/http";
import type { AuthConfig, AuthUser, GuardConfig, PasswordsConfig, ProviderConfig, UserModelClass } from "#auth";
import AuthManager from "#auth/AuthManager";
import AuthorisationGate from "#auth/AuthorisationGate";

// The user a provider found, as the app's type (CovenAuth): the provider's model is the one CovenAuth names, as
// config/auth.ts and the declaration name the same class — the one thing TypeScript can't see across them.
export function isAuthUser(_user: AnyModel): _user is AuthUser & AnyModel {
  return true;
}

let dummy: Promise<string> | null = null;

// A hash nothing matches, checked when no user has the credentials, so a wrong email takes as long to refuse as
// a wrong password — how long it takes doesn't say whether there's an account. Made once.
export function dummyHash(): Promise<string> {
  dummy ??= Hash.make("not anyone's password");

  return dummy;
}

// A model class: one extending Model, so it has Model's statics.
export function isUserModelClass(value: unknown): value is UserModelClass {
  return typeof value == "function" && value.prototype instanceof Model;
}

// A user's password hash: its `password` attribute, as Laravel's getAuthPassword(), or the provider's
// `passwordColumn` when the table names it otherwise (`password_hash`).
export function passwordOf(user: AnyModel, column = "password"): string | null {
  const password = user.getAttributes()[column];

  return typeof password == "string" ? password : null;
}

// What a session keeps of the password it was signed in with (H20): a SHA-256 of its hash — so a password
// changed since signs the session out, and the hash itself isn't kept in the session.
export function fingerprintOf(user: AnyModel, column = "password"): string {
  return createHash("sha256").update(passwordOf(user, column) ?? "").digest("hex");
}

// Whether a user's email is confirmed: its own hasVerifiedEmail(), as Laravel's MustVerifyEmail, or else its
// `email_verified_at` set.
export function isVerified(user: AnyModel): boolean {
  const method: unknown = Reflect.get(user, "hasVerifiedEmail");

  if(typeof method == "function")
    return Reflect.apply(method, user, []) === true;

  return user.getAttributes().email_verified_at != null;
}

// The authentication configuration, checked: one guard and one provider at least, each guard's provider
// among them.
export function authConfigOf(value: unknown): AuthConfig {
  if(!isRecord(value))
    throw new Error("The auth configuration is missing: add config/auth.ts, exporting its guards and providers.");

  const { defaults, guards, providers, rehashOnLogin = true } = value;

  if(!isRecord(providers) || !Object.keys(providers).length)
    throw new Error("The auth configuration's providers must be an object of each provider's settings.");

  const checkedProviders: Record<string, ProviderConfig> = {};

  for(const [name, settings] of Object.entries(providers))
    checkedProviders[name] = providerConfigOf(name, settings);

  if(!isRecord(guards) || !Object.keys(guards).length)
    throw new Error("The auth configuration's guards must be an object of each guard's settings.");

  const checkedGuards: Record<string, GuardConfig> = {};

  for(const [name, settings] of Object.entries(guards))
    checkedGuards[name] = guardConfigOf(name, settings, checkedProviders);

  const checkedPasswords: Record<string, PasswordsConfig> = {};

  for(const [name, settings] of Object.entries(isRecord(value.passwords) ? value.passwords : {}))
    checkedPasswords[name] = passwordsConfigOf(name, settings, checkedProviders);

  const guard = isRecord(defaults) ? defaults.guard : undefined;
  const passwords = isRecord(defaults) ? defaults.passwords ?? Object.keys(checkedPasswords)[0] ?? null : null;

  if(passwords !== null && (typeof passwords != "string" || !(passwords in checkedPasswords)))
    throw new Error("The auth configuration's defaults.passwords must name one of its password brokers.");

  if(typeof guard != "string" || !(guard in checkedGuards))
    throw new Error("The auth configuration's defaults.guard must name one of its guards "
      + `(${Object.keys(checkedGuards).join(", ")}).`);

  if(typeof rehashOnLogin != "boolean")
    throw new Error("The auth configuration's rehashOnLogin must be true or false.");

  return {
    defaults: { guard, passwords },
    guards: checkedGuards,
    providers: checkedProviders,
    passwords: checkedPasswords,
    rehashOnLogin,
  };
}

function providerConfigOf(name: string, value: unknown): ProviderConfig {
  const at = `The auth configuration's providers.${name}`;

  if(!isRecord(value) || value.driver !== "model")
    throw new Error(`${at} must be { driver: "model", model }, the model its users are.`);

  if(!isUserModelClass(value.model))
    throw new Error(`${at}.model must be a model class, as User.`);

  const { passwordColumn = "password" } = value;

  if(typeof passwordColumn != "string" || !passwordColumn)
    throw new Error(`${at}.passwordColumn must name the column holding the password hash ("password").`);

  return { driver: "model", model: value.model, passwordColumn };
}

function guardConfigOf(name: string, value: unknown, providers: Readonly<Record<string, ProviderConfig>>): GuardConfig {
  const at = `The auth configuration's guards.${name}`;

  if(!isRecord(value) || (value.driver !== "session" && value.driver !== "token"))
    throw new Error(`${at} must be { driver: "session" or "token", provider }.`);

  if(typeof value.provider != "string" || !(value.provider in providers))
    throw new Error(`${at}.provider must name one of its providers (${Object.keys(providers).join(", ")}).`);

  if(value.driver == "session")
    return { driver: "session", provider: value.provider };

  const { table = "personal_access_tokens", connection = null, expire = null } = value;

  if(typeof table != "string" || !table)
    throw new Error(`${at}.table must name the table its tokens are kept in.`);

  if(connection !== null && (typeof connection != "string" || !connection))
    throw new Error(`${at}.connection must name a database connection, or be null.`);

  if(expire !== null && (typeof expire != "number" || !Number.isInteger(expire) || expire < 1))
    throw new Error(`${at}.expire must be the whole minutes a token lasts, or null.`);

  return { driver: "token", provider: value.provider, table, connection, expire };
}

function passwordsConfigOf(name: string, value: unknown, providers: Readonly<Record<string, ProviderConfig>>): PasswordsConfig {
  const at = `The auth configuration's passwords.${name}`;

  if(!isRecord(value))
    throw new Error(`${at} must be { provider, table, expire, throttle }.`);

  const { provider, table = "password_reset_tokens", connection = null, expire = 60, throttle = 60 } = value;

  if(typeof provider != "string" || !(provider in providers))
    throw new Error(`${at}.provider must name one of its providers (${Object.keys(providers).join(", ")}).`);

  if(typeof table != "string" || !table)
    throw new Error(`${at}.table must name the table its tokens are kept in.`);

  if(connection !== null && (typeof connection != "string" || !connection))
    throw new Error(`${at}.connection must name a database connection, or be null.`);

  if(typeof expire != "number" || !Number.isInteger(expire) || expire < 1)
    throw new Error(`${at}.expire must be the whole minutes a token lasts.`);

  if(typeof throttle != "number" || !Number.isInteger(throttle) || throttle < 0)
    throw new Error(`${at}.throttle must be the whole seconds before another token can be asked for.`);

  return { provider, table, connection, expire, throttle };
}

// A user's email, for their reset token: their `email` attribute, as Laravel's getEmailForPasswordReset().
export function emailOf(user: AnyModel): string {
  const email = user.getAttributes().email;

  if(typeof email != "string")
    throw new Error("A user's password is reset by their email, and this one has none.");

  return email;
}

let facadeApp: Container | null = null;

// The app the Password facade resets passwords for: the one that last registered AuthServiceProvider.
export function setAuthApplication(app: Container) {
  facadeApp = app;
}

export function authApplication() {
  if(!facadeApp)
    throw new Error("Password and Gate have no app to answer for: register AuthServiceProvider with the app first.");

  return facadeApp;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value == "object" && value !== null && !Array.isArray(value);
}

export function manager() {
  const current = currentRequest();

  if(!current)
    throw new Error("Auth answers for the request being answered, and there's none here: "
      + "use it in a route, a controller or middleware.");

  return current.scope.make(AuthManager);
}

export function hashOf(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// A time as a DATETIME or TIMESTAMP holds it: the session's time zone is UTC (H9).
export function utcText(date: Date) {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

export function createdAt(value: unknown): number | null {
  const time = typeof value == "string" ? Date.parse(`${value.replace(" ", "T")}Z`) : Number.NaN;

  return Number.isNaN(time) ? null : time;
}

export function gate() {
  return authApplication().make(AuthorisationGate);
}

// A user's key, as the session keeps it.
export function keyOf(user: AnyModel): number | string {
  const key = user.getKey();

  if(typeof key != "number" && typeof key != "string")
    throw new TypeError("A user's key must be a number or a string to sign them in.");

  return key;
}

// The columns the token table is made of (H66), which a token's own attributes (H77) can't name: they're the token's, and a column of the app's own is anything else.
export const TOKEN_COLUMNS: readonly string[] = ["id", "user_id", "name", "token", "abilities", "last_used_at", "expires_at", "created_at"];

// The migration `make:token-table` writes (H66): personal access tokens, as Sanctum's table — the user's key, the token's name and its secret's SHA-256, what it may do, and when it was last used and ends.
export const STUB = `import { Migration, Schema } from "@coven-js/coven";

export default class extends Migration {
  async up() {
    await Schema.create("personal_access_tokens", (table) => {
      table.id();
      table.foreignId("user_id").index();
      table.string("name");
      table.string("token", 64).unique();
      table.text("abilities").nullable();
      table.timestamp("last_used_at").nullable();
      table.timestamp("expires_at").nullable().index();
      table.timestamp("created_at").nullable();
    });
  }

  async down() {
    await Schema.dropIfExists("personal_access_tokens");
  }
}
`;
