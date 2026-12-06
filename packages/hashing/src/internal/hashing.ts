import * as crypto from "node:crypto";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// A hash's parts, as Hash writes them: scrypt's `$scrypt$ln=17,r=8,p=1$<salt>$<key>`, or argon2id's, in the standard form,
// `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<key>` — the salt and key in base64.
export type ParsedHash =
  | { readonly kind: "scrypt"; readonly cost: number; readonly blockSize: number; readonly parallelism: number; readonly salt: Buffer; readonly key: Buffer }
  | { readonly kind: "argon2id"; readonly memory: number; readonly passes: number; readonly parallelism: number; readonly salt: Buffer; readonly key: Buffer };

const KEY_LENGTH = 64;

export function parseHash(hash: string): ParsedHash | null {
  const scryptMatch = /^\$scrypt\$ln=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(hash);

  if(scryptMatch) {
    const [, cost = "", blockSize = "", parallelism = "", salt = "", key = ""] = scryptMatch;

    return { kind: "scrypt", cost: Number(cost), blockSize: Number(blockSize), parallelism: Number(parallelism), salt: Buffer.from(salt, "base64"), key: Buffer.from(key, "base64") };
  }

  const argonMatch = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/.exec(hash);

  if(!argonMatch)
    return null;

  const [, memory = "", passes = "", parallelism = "", salt = "", key = ""] = argonMatch;

  return { kind: "argon2id", memory: Number(memory), passes: Number(passes), parallelism: Number(parallelism), salt: Buffer.from(salt, "base64"), key: Buffer.from(key, "base64") };
}

const unpadded = (bytes: Buffer) => bytes.toString("base64").replace(/=+$/, "");

export function formatHash(hash: ParsedHash) {
  return hash.kind == "scrypt"
    ? `$scrypt$ln=${hash.cost},r=${hash.blockSize},p=${hash.parallelism}$${unpadded(hash.salt)}$${unpadded(hash.key)}`
    : `$argon2id$v=19$m=${hash.memory},t=${hash.passes},p=${hash.parallelism}$${unpadded(hash.salt)}$${unpadded(hash.key)}`;
}

// scrypt's key for the password, by Node, asynchronously, its memory allowed for the cost.
export function derive(password: string, salt: Buffer, cost: number, blockSize: number, parallelism: number): Promise<Buffer> {
  const N = 2 ** cost;

  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFC"), salt, KEY_LENGTH, { N, r: blockSize, p: parallelism, maxmem: 256 * N * blockSize }, (error, key) => error ? reject(error) : resolve(key));
  });
}

type Argon2 = (algorithm: "argon2id", parameters: { message: string; nonce: Buffer; parallelism: number; tagLength: number; memory: number; passes: number }, callback: (error: Error | null, key: Buffer) => void) => void;

// Node's argon2, which is there from Node 24.7: undefined before.
function argon2Of(): Argon2 | null {
  const found: unknown = Reflect.get(crypto, "argon2");

  return typeof found == "function" ? (algorithm, parameters, callback) => Reflect.apply(found, crypto, [algorithm, parameters, callback]) : null;
}

export function hasArgon2() {
  return argon2Of() !== null;
}

// argon2id's key for the password, by Node, asynchronously; `memory` is in KiB.
export function deriveArgon2(password: string, salt: Buffer, memory: number, passes: number, parallelism: number): Promise<Buffer> {
  const argon2 = argon2Of();

  if(!argon2)
    return Promise.reject(new Error(`argon2id needs Node 24.7 or newer; this is Node ${process.versions.node}. Keep the scrypt driver, or move to a newer Node.`));

  return new Promise((resolve, reject) => {
    argon2("argon2id", { message: password.normalize("NFC"), nonce: salt, parallelism, tagLength: KEY_LENGTH, memory, passes }, (error, key) => error ? reject(error) : resolve(key));
  });
}

export function newSalt() {
  return randomBytes(16);
}

export function sameKey(a: Buffer, b: Buffer) {
  return a.length == b.length && timingSafeEqual(a, b);
}
