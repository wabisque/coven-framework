import { Config } from "@coven-js/config";
import { DatabaseManager } from "@coven-js/database";
import type { AuthUser, PasswordStatus, ResetCredentials, UserLookup } from "#auth";
import DatabaseTokenRepository from "#auth/DatabaseTokenRepository";
import ModelUserProvider from "#auth/ModelUserProvider";
import PasswordBroker from "#auth/PasswordBroker";
import { authApplication, authConfigOf } from "#internal/auth";

// The Password facade (H22), as Laravel's: the password broker of the app that last registered
// AuthServiceProvider, from `config("auth").passwords`, and what its statuses say.
//
//   const status = await Password.sendResetLink({ email }, (user, token) => Mail.to(user).send(new ResetPasswordMail(…)));
//   const status = await Password.reset({ email, token, password }, (user, password) => …);
export default class Password {
  static readonly RESET_LINK_SENT = "passwords.sent";
  static readonly RESET_THROTTLED = "passwords.throttled";
  static readonly INVALID_USER = "passwords.user";
  static readonly INVALID_TOKEN = "passwords.token";
  static readonly PASSWORD_RESET = "passwords.reset";

  // What each status says, in Laravel's words.
  static readonly messages: Readonly<Record<PasswordStatus, string>> = {
    "passwords.sent": "We have emailed your password reset link.",
    "passwords.throttled": "Please wait before retrying.",
    "passwords.user": "We can't find a user with that email address.",
    "passwords.token": "This password reset token is invalid.",
    "passwords.reset": "Your password has been reset.",
  };

  static broker(name?: string): PasswordBroker {
    const app = authApplication();
    const config = authConfigOf(app.make(Config).get("auth"));
    const brokerName = name ?? config.defaults.passwords;
    const settings = brokerName === null ? undefined : config.passwords[brokerName];
    const provider = settings ? config.providers[settings.provider] : undefined;

    if(!settings || !provider)
      throw new Error(`There's no password broker${name ? ` named ${name}` : ""}: add passwords to config/auth.ts.`);

    const connection = app.make(DatabaseManager).connection(settings.connection ?? undefined);

    return new PasswordBroker(
      new ModelUserProvider(provider.model, provider.passwordColumn),
      new DatabaseTokenRepository(connection, settings.table, settings.expire, settings.throttle),
    );
  }

  static sendResetLink(credentials: UserLookup, callback: (user: AuthUser, token: string) => unknown): Promise<PasswordStatus> {
    return Password.broker().sendResetLink(credentials, callback);
  }

  static reset(credentials: ResetCredentials, callback: (user: AuthUser, password: string) => unknown): Promise<PasswordStatus> {
    return Password.broker().reset(credentials, callback);
  }
}
