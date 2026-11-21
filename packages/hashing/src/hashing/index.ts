export { default as Hash } from "#hashing/Hash";

// How hard a hash is to make: scrypt's cost, the power of two its N is (17: N = 131072, 128 MB, as OWASP
// recommends), its block size and its parallelism.
export interface HashOptions {
  readonly cost?: number;
  readonly blockSize?: number;
  readonly parallelism?: number;
}
