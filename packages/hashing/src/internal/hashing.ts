import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// A hash's parts, as Hash writes them: `$scrypt$ln=17,r=8,p=1$<salt>$<key>`, the salt and key in base64.
export interface ParsedHash {
  readonly cost: number;
  readonly blockSize: number;
  readonly parallelism: number;
  readonly salt: Buffer;
  readonly key: Buffer;
}

const KEY_LENGTH = 64;

export function parseHash(hash: string): ParsedHash | null {
  const match = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(hash);

  if(!match)
    return null;

  const [, cost = "", blockSize = "", parallelism = "", salt = "", key = ""] = match;

  return { cost: Number(cost), blockSize: Number(blockSize), parallelism: Number(parallelism), salt: Buffer.from(salt, "base64"), key: Buffer.from(key, "base64") };
}

export function formatHash(hash: ParsedHash) {
  return `$scrypt$ln=${hash.cost},r=${hash.blockSize},p=${hash.parallelism}$${hash.salt.toString("base64").replace(/=+$/, "")}$${hash.key.toString("base64").replace(/=+$/, "")}`;
}

// scrypt's key for the password, by Node, asynchronously, its memory allowed for the cost.
export function derive(password: string, salt: Buffer, cost: number, blockSize: number, parallelism: number): Promise<Buffer> {
  const N = 2 ** cost;

  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFC"), salt, KEY_LENGTH, { N, r: blockSize, p: parallelism, maxmem: 256 * N * blockSize }, (error, key) => error ? reject(error) : resolve(key));
  });
}

export function newSalt() {
  return randomBytes(16);
}

export function sameKey(a: Buffer, b: Buffer) {
  return a.length == b.length && timingSafeEqual(a, b);
}
