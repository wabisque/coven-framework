import type { AnyModel } from "@coven-js/database";
import { Hash } from "@coven-js/hashing";
import type { Credentials, UserLookup, UserModelClass } from "#auth";
import { dummyHash, passwordOf } from "#internal/auth";

// Finds users through a model (the "model" driver, H20), as Laravel's EloquentUserProvider: by key, for a
// session; by the credentials' columns other than the password, for signing in; and checks a password against
// the user's hash.
export default class ModelUserProvider {
  readonly model: UserModelClass;

  constructor(model: UserModelClass) {
    this.model = model;
  }

  async retrieveById(id: number | string): Promise<AnyModel | null> {
    const query = this.model.query();

    Reflect.apply(query.where, query, [new this.model().getKeyName(), id]);

    return query.first();
  }

  // The user whose columns are the credentials' (all but the password): `{ email }` finds by email.
  async retrieveByCredentials(credentials: UserLookup & { readonly password?: string }): Promise<AnyModel | null> {
    const columns = Object.entries(credentials).filter(([key]) => key != "password");

    if(!columns.length)
      return null;

    const query = this.model.query();

    for(const [column, value] of columns)
      Reflect.apply(query.where, query, [column, value]);

    return query.first();
  }

  // Whether the credentials' password is the user's; with no user, a hash is checked all the same.
  async validateCredentials(user: AnyModel | null, credentials: Credentials): Promise<boolean> {
    const hash = user ? passwordOf(user) : null;

    if(hash === null) {
      await Hash.check(credentials.password, await dummyHash());

      return false;
    }

    return Hash.check(credentials.password, hash);
  }

  // Hashes the user's password again when its hash was made at another cost, as Laravel 11 does on signing in.
  async rehashPasswordIfRequired(user: AnyModel, credentials: Credentials): Promise<void> {
    const hash = passwordOf(user);

    if(hash !== null && Hash.needsRehash(hash))
      await user.update({ password: await Hash.make(credentials.password) });
  }
}
