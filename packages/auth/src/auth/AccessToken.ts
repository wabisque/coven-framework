// A personal access token (H66), as Laravel Sanctum's PersonalAccessToken: what a token is allowed to do (`abilities`, `*` for anything), when it was last used and when it ends. The secret
// itself isn't here — only its hash is kept, and it's shown once, when the token is made.
export default class AccessToken {
  readonly id: number;
  readonly userId: number | string;
  readonly name: string;
  readonly abilities: readonly string[];
  readonly lastUsedAt: Date | null;
  readonly expiresAt: Date | null;
  readonly createdAt: Date;
  // The row's columns that aren't the token's own (H77): what the app added to its table (`school_id`, `device`) and `Token.create()` was given, as the database gave them, not cast.
  // Not in `toJSON()`: they're the app's to tell a client, or not.
  readonly attributes: Readonly<Record<string, unknown>>;

  constructor(attributes: { id: number; userId: number | string; name: string; abilities: readonly string[]; lastUsedAt: Date | null; expiresAt: Date | null; createdAt: Date; attributes?: Readonly<Record<string, unknown>> }) {
    this.id = attributes.id;
    this.userId = attributes.userId;
    this.name = attributes.name;
    this.abilities = attributes.abilities;
    this.lastUsedAt = attributes.lastUsedAt;
    this.expiresAt = attributes.expiresAt;
    this.createdAt = attributes.createdAt;
    this.attributes = attributes.attributes ?? {};
  }

  // Whether the token may do this: it has the ability, or `*`.
  can(ability: string): boolean {
    return this.abilities.includes("*") || this.abilities.includes(ability);
  }

  cant(ability: string): boolean {
    return !this.can(ability);
  }

  // What to tell a client about a token it has (its list of devices): never the secret, which isn't kept.
  toJSON() {
    return {
      id: this.id,
      name: this.name,
      abilities: this.abilities,
      last_used_at: this.lastUsedAt,
      expires_at: this.expiresAt,
      created_at: this.createdAt,
    };
  }
}
