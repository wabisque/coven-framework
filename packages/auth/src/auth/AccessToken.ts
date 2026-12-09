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

  constructor(attributes: { id: number; userId: number | string; name: string; abilities: readonly string[]; lastUsedAt: Date | null; expiresAt: Date | null; createdAt: Date }) {
    this.id = attributes.id;
    this.userId = attributes.userId;
    this.name = attributes.name;
    this.abilities = attributes.abilities;
    this.lastUsedAt = attributes.lastUsedAt;
    this.expiresAt = attributes.expiresAt;
    this.createdAt = attributes.createdAt;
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
