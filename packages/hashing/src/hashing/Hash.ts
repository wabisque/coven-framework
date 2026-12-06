import type { HashOptions } from "#hashing";
import { derive, deriveArgon2, formatHash, hasArgon2, newSalt, parseHash, sameKey } from "#internal/hashing";

// Hashing passwords (H14), as Laravel's Hash facade: `await Hash.make(password)`, kept in a user's row, and
// `await Hash.check(password, hash)` when they sign in. It's scrypt, Node's own, unless `Hash.configure({ driver:
// "argon2id" })` says argon2id (H56, Node 24.7 or newer); the salt is random, the cost in the hash, so a hash made
// at one cost — or by the other driver — still checks after a change; needsRehash() says when to make it again
// the current way, as the auth package does when someone signs in. configure() changes the cost — lower in tests
// and seeders, which make many.
export default class Hash {
  private static options: Required<HashOptions> = { driver: "scrypt", cost: 17, blockSize: 8, parallelism: 1, memory: 19456, passes: 2 };

  // Changes how hashes are made from here on.
  static configure(options: HashOptions) {
    const merged = { ...Hash.options, ...options };

    if(merged.driver !== "scrypt" && merged.driver !== "argon2id")
      throw new RangeError(`A hash's driver is "scrypt" or "argon2id"; it was ${String(merged.driver)}.`);

    if(!Number.isInteger(merged.cost) || merged.cost < 10 || merged.cost > 20)
      throw new RangeError(`A hash's cost is a whole number from 10 to 20; it was ${merged.cost}.`);

    if(!Number.isInteger(merged.memory) || merged.memory < 8 * merged.parallelism || merged.memory > 4_194_304)
      throw new RangeError(`argon2id's memory is a whole number of KiB, from 8 times its parallelism to 4194304; it was ${merged.memory}.`);

    if(!Number.isInteger(merged.passes) || merged.passes < 1 || merged.passes > 100)
      throw new RangeError(`argon2id's passes are a whole number from 1 to 100; it was ${merged.passes}.`);

    if(merged.driver == "argon2id" && !hasArgon2())
      throw new Error(`argon2id needs Node 24.7 or newer; this is Node ${process.versions.node}. Keep the scrypt driver, or move to a newer Node.`);

    Hash.options = merged;
  }

  // The password's hash.
  static async make(password: string): Promise<string> {
    const { driver, cost, blockSize, parallelism, memory, passes } = Hash.options;
    const salt = newSalt();

    if(driver == "argon2id")
      return formatHash({ kind: "argon2id", memory, passes, parallelism, salt, key: await deriveArgon2(password, salt, memory, passes, parallelism) });

    return formatHash({ kind: "scrypt", cost, blockSize, parallelism, salt, key: await derive(password, salt, cost, blockSize, parallelism) });
  }

  // Whether the password is the one the hash was made of; false for a hash that isn't one of Hash's.
  static async check(password: string, hash: string): Promise<boolean> {
    const parsed = parseHash(hash);

    if(!parsed)
      return false;

    if(parsed.kind == "argon2id")
      return sameKey(await deriveArgon2(password, parsed.salt, parsed.memory, parsed.passes, parsed.parallelism), parsed.key);

    return sameKey(await derive(password, parsed.salt, parsed.cost, parsed.blockSize, parsed.parallelism), parsed.key);
  }

  // Whether the text is a hash of Hash's — what the `hashed` cast looks at, to hash what isn't one and leave what is.
  static isHashed(value: unknown): value is string {
    return typeof value == "string" && parseHash(value) !== null;
  }

  // Whether the hash was made another way than the current one — the other driver, another cost — or isn't one of Hash's.
  static needsRehash(hash: string): boolean {
    const parsed = parseHash(hash);
    const { driver, cost, blockSize, parallelism, memory, passes } = Hash.options;

    if(!parsed || parsed.kind != driver || parsed.parallelism != parallelism)
      return true;

    return parsed.kind == "scrypt" ? parsed.cost != cost || parsed.blockSize != blockSize : parsed.memory != memory || parsed.passes != passes;
  }
}
