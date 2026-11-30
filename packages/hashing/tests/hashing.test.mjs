// Hashing passwords (H14): scrypt's hash, salted, checked, its cost kept in it.
import { check } from "@coven-js/suite/check";

const { Hash } = await import("@coven-js/hashing");

Hash.configure({ cost: 12 });
const hash = await Hash.make("password");
const again = await Hash.make("password");

check("make(): scrypt's hash, its cost and salt in it", /^\$scrypt\$ln=12,r=8,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{86}$/.test(hash), hash);
check("…salted: the same password twice, two hashes", hash != again);
check("check(): the password, not another, nor a hash that isn't one", await Hash.check("password", hash) && await Hash.check("password", again) && !await Hash.check("Password", hash) && !await Hash.check("password", "$2y$10$notscrypt"));
check("…a password's Unicode forms the same", await Hash.check("café", await Hash.make("café")));
Hash.configure({ cost: 13 });
check("needsRehash() after the cost changes; the old hash still checks", Hash.needsRehash(hash) && !Hash.needsRehash(await Hash.make("x")) && await Hash.check("password", hash));
let refused = null;
try {
  Hash.configure({ cost: 4 });
} catch(error) {
  refused = error.message;
}
check("a cost outside 10 to 20: an error", refused == "A hash's cost is a whole number from 10 to 20; it was 4.");
