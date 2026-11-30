import type { AnyModel } from "@coven-js/database";
import type { AuthUser, PasswordStatus, ResetCredentials, UserLookup } from "#auth";
import type DatabaseTokenRepository from "#auth/DatabaseTokenRepository";
import type ModelUserProvider from "#auth/ModelUserProvider";
import { emailOf, isAuthUser } from "#internal/auth";

// Resets passwords (H22), as Laravel's PasswordBroker: a token made for a user found by what's given, which the
// app sends them in a link; then, given the token back with a new password, the password changed — by the app,
// as it likes — and the token gone. Each says what it did, a PasswordStatus.
export default class PasswordBroker {
  readonly provider: ModelUserProvider;
  readonly tokens: DatabaseTokenRepository;

  constructor(provider: ModelUserProvider, tokens: DatabaseTokenRepository) {
    this.provider = provider;
    this.tokens = tokens;
  }

  // Makes a token for the user `credentials` finds, and gives it to the callback, which sends it: "passwords.sent",
  // or "passwords.user" with no such user, or "passwords.throttled" when one was made too recently.
  async sendResetLink(credentials: UserLookup, callback: (user: AuthUser, token: string) => unknown): Promise<PasswordStatus> {
    const user = await this.provider.retrieveByCredentials(credentials);

    if(!user || !isAuthUser(user))
      return "passwords.user";

    if(await this.tokens.recentlyCreated(emailOf(user)))
      return "passwords.throttled";

    await callback(user, await this.tokens.create(emailOf(user)));

    return "passwords.sent";
  }

  // Gives the callback the user and the new password, to change it, when the token is theirs and hasn't expired,
  // then deletes the token: "passwords.reset", or "passwords.user", or "passwords.token".
  async reset(credentials: ResetCredentials, callback: (user: AuthUser, password: string) => unknown): Promise<PasswordStatus> {
    const { token, password, ...lookup } = credentials;
    const user = await this.provider.retrieveByCredentials(lookup);

    if(!user || !isAuthUser(user))
      return "passwords.user";

    if(!await this.tokens.exists(emailOf(user), token))
      return "passwords.token";

    await callback(user, password);
    await this.tokens.delete(emailOf(user));

    return "passwords.reset";
  }

  // A token for the user, as sendResetLink() makes one, without its callback.
  createToken(user: AuthUser & AnyModel): Promise<string> {
    return this.tokens.create(emailOf(user));
  }
}
