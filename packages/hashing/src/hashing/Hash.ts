import type { HashOptions } from "#hashing";
import { derive, formatHash, newSalt, parseHash, sameKey } from "#internal/hashing";

// Hashing passwords (H14), as Laravel's Hash facade: `await Hash.make(password)`, kept in a user's row, and
// `await Hash.check(password, hash)` when they sign in. It's scrypt, Node's own, its salt random, its cost in
// the hash, so a hash made at one cost still checks after the cost changes; needsRehash() says when to make it
// again at the current one. configure() changes the cost — lower in tests and seeders, which make many.
export default class Hash {
  private static options: Required<HashOptions> = { cost: 17, blockSize: 8, parallelism: 1 };

  // Changes the cost hashes are made at from here on.
  static configure(options: HashOptions) {
    const merged = { ...Hash.options, ...options };

    if(!Number.isInteger(merged.cost) || merged.cost < 10 || merged.cost > 20)
      throw new RangeError(`A hash's cost is a whole number from 10 to 20; it was ${merged.cost}.`);

    Hash.options = merged;
  }

  // The password's hash.
  static async make(password: string): Promise<string> {
    const { cost, blockSize, parallelism } = Hash.options;
    const salt = newSalt();

    return formatHash({ cost, blockSize, parallelism, salt, key: await derive(password, salt, cost, blockSize, parallelism) });
  }

  // Whether the password is the one the hash was made of; false for a hash that isn't one of Hash's.
  static async check(password: string, hash: string): Promise<boolean> {
    const parsed = parseHash(hash);

    if(!parsed)
      return false;

    return sameKey(await derive(password, parsed.salt, parsed.cost, parsed.blockSize, parsed.parallelism), parsed.key);
  }

  // Whether the text is a hash of Hash's — what the `hashed` cast looks at, to hash what isn't one and leave what is.
  static isHashed(value: unknown): value is string {
    return typeof value == "string" && parseHash(value) !== null;
  }

  // Whether the hash was made at another cost than the current one (or isn't one of Hash's).
  static needsRehash(hash: string): boolean {
    const parsed = parseHash(hash);

    return !parsed || parsed.cost != Hash.options.cost || parsed.blockSize != Hash.options.blockSize || parsed.parallelism != Hash.options.parallelism;
  }
}
