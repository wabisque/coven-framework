import { randomBytes, timingSafeEqual } from "node:crypto";
import type { Connection } from "@coven-js/database";
import AccessToken from "#auth/AccessToken";
import { createdAt, hashOf, TOKEN_COLUMNS, utcText } from "#internal/auth";

// The text of a token as a client holds it: the id of its row, `|`, and its secret.
const FORMAT = /^(\d+)\|([A-Za-z0-9_-]{32,})$/;

// Personal access tokens kept in a table (H66), as Laravel Sanctum's: `user_id`, `name`, `token` (the secret's SHA-256), `abilities` (JSON), `last_used_at`, `expires_at` and `created_at`; `make:token-table`
// makes it. The secret is 32 random bytes — too many to guess — so only its hash is kept, and a row read from the table signs in no one. A token is found by its row's id, so the secret is compared
// to one hash, in constant time.
export default class AccessTokenRepository {
  private readonly connection: Connection;
  private readonly table: string;

  constructor(connection: Connection, table: string) {
    this.connection = connection;
    this.table = table;
  }

  // A token for the user, in a row of its own: the token, and its text — which is all there is of the secret, to give once. `attributes` are the app's own columns of the table (H77), written
  // in the same insert; one that names a column of the token's own is refused, and one that's `undefined` is left out.
  async create(userId: number | string, name: string, abilities: readonly string[], expiresAt: Date | null, attributes: Readonly<Record<string, unknown>> = {}): Promise<{ token: AccessToken; plainText: string }> {
    const own = Object.fromEntries(Object.entries(attributes).filter(([, value]) => value !== undefined));
    const taken = Object.keys(own).filter((column) => TOKEN_COLUMNS.includes(column));

    if(taken.length)
      throw new Error(`A token's attributes can't name ${taken.map((column) => `"${column}"`).join(", ")}: ${taken.length == 1 ? "it's" : "they're"} the token table's own (${TOKEN_COLUMNS.join(", ")}).`);

    const secret = randomBytes(32).toString("base64url");
    const now = new Date();
    const id = await this.query().insertGetId({
      ...own,
      user_id: userId,
      name,
      token: hashOf(secret),
      abilities: JSON.stringify(abilities),
      expires_at: expiresAt ? utcText(expiresAt) : null,
      created_at: utcText(now),
    });

    return { token: new AccessToken({ id, userId, name, abilities: [...abilities], lastUsedAt: null, expiresAt, createdAt: now, attributes: own }), plainText: `${id}|${secret}` };
  }

  // The token a client's text is, or null: its row is there, its secret is the one kept, and it hasn't ended.
  async find(plainText: string): Promise<AccessToken | null> {
    const found = FORMAT.exec(plainText);

    if(!found)
      return null;

    const row = await this.query().where("id", Number(found[1])).first();

    if(!row || typeof row.token != "string")
      return null;

    const given = Buffer.from(hashOf(found[2] ?? ""));
    const kept = Buffer.from(row.token);

    if(given.length != kept.length || !timingSafeEqual(given, kept))
      return null;

    const token = this.tokenOf(row);

    return token && (!token.expiresAt || token.expiresAt.getTime() > Date.now()) ? token : null;
  }

  // Notes that the token was used now.
  async touch(token: AccessToken): Promise<void> {
    await this.query().where("id", token.id).update({ last_used_at: utcText(new Date()) });
  }

  // The user's tokens, the newest first.
  async forUser(userId: number | string): Promise<AccessToken[]> {
    const rows = await this.query().where("user_id", userId).orderByDesc("id").get();

    return rows.flatMap(row => this.tokenOf(row) ?? []);
  }

  // Deletes a token of the user's: whether there was one.
  async revoke(userId: number | string, id: number): Promise<boolean> {
    return await this.query().where("user_id", userId).where("id", id).delete() > 0;
  }

  // Deletes all of the user's tokens: how many.
  async revokeAll(userId: number | string): Promise<number> {
    return this.query().where("user_id", userId).delete();
  }

  // Deletes the tokens whose time has gone by: how many.
  async deleteExpired(): Promise<number> {
    return this.query().whereNotNull("expires_at").where("expires_at", "<", utcText(new Date())).delete();
  }

  private query() {
    return this.connection.table(this.table);
  }

  private tokenOf(row: Record<string, unknown>): AccessToken | null {
    const created = createdAt(row.created_at);
    const used = createdAt(row.last_used_at);
    const expires = createdAt(row.expires_at);

    if(typeof row.id != "number" || (typeof row.user_id != "number" && typeof row.user_id != "string") || typeof row.name != "string" || created === null)
      return null;

    return new AccessToken({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      abilities: abilitiesOf(row.abilities),
      lastUsedAt: used === null ? null : new Date(used),
      expiresAt: expires === null ? null : new Date(expires),
      createdAt: new Date(created),
      attributes: Object.fromEntries(Object.entries(row).filter(([column]) => !TOKEN_COLUMNS.includes(column))),
    });
  }
}

function abilitiesOf(value: unknown): string[] {
  try {
    const abilities: unknown = typeof value == "string" ? JSON.parse(value) : value;

    return Array.isArray(abilities) ? abilities.filter((each): each is string => typeof each == "string") : [];
  } catch {
    return [];
  }
}
