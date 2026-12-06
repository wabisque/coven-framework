export { default as Hash } from "#hashing/Hash";

// How hard a hash is to make: scrypt's cost, the power of two its N is (17: N = 131072, 128 MB, as OWASP
// recommends), its block size and its parallelism; or argon2id's (H56): its `memory` in KiB (19456, OWASP's smallest),
// its `passes` (2) and the parallelism (1). `driver` is the one new hashes are made with — scrypt unless said; a hash
// of either still checks, and needsRehash() says when one was made another way.
export interface HashOptions {
  readonly driver?: "scrypt" | "argon2id";
  readonly cost?: number;
  readonly blockSize?: number;
  readonly parallelism?: number;
  readonly memory?: number;
  readonly passes?: number;
}
