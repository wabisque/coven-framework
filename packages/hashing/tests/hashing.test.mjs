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

// argon2id (H56): Node 24.7's own, in the standard form; a hash of either driver checks whichever is in use, and needsRehash() moves one to the other.

if(typeof (await import("node:crypto")).argon2 != "function")
  check("argon2id: refused, with Node's version, where Node hasn't it", (() => { try { Hash.configure({ driver: "argon2id" }); return null; } catch(error) { return error.message.startsWith("argon2id needs Node 24.7 or newer"); } })() === true);
else {
  Hash.configure({ cost: 12, driver: "scrypt" });
  const old = await Hash.make("password");
  Hash.configure({ driver: "argon2id", memory: 1024, passes: 1 });
  const argon = await Hash.make("password");

  check("argon2id: make() writes the standard form, its parameters in it, salted", /^\$argon2id\$v=19\$m=1024,t=1,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{86}$/.test(argon) && argon != await Hash.make("password"), argon);
  check("…check(): the password, not another, a Unicode form the same", await Hash.check("password", argon) && !await Hash.check("Password", argon) && await Hash.check("café", await Hash.make("café")));
  check("…isHashed() knows it", Hash.isHashed(argon) && Hash.isHashed(old) && !Hash.isHashed("$argon2id$v=19$m=1,t=1,p=1$x$y!"));
  check("the scrypt hash made before still checks, and needsRehash() says to make it again; the new one needs none", await Hash.check("password", old) && Hash.needsRehash(old) && !Hash.needsRehash(argon));
  Hash.configure({ memory: 2048 });
  check("…and an argon2id hash made at other parameters needs it too", Hash.needsRehash(argon) && await Hash.check("password", argon));
  Hash.configure({ driver: "scrypt", cost: 12 });
  check("going back to scrypt: the argon2id hash still checks, and needs a rehash", await Hash.check("password", argon) && Hash.needsRehash(argon) && !Hash.needsRehash(old));
  const refusals = [{ driver: "bcrypt" }, { memory: 4 }, { passes: 0 }].map(options => { try { Hash.configure(options); return null; } catch(error) { return error.message; } });
  check("a driver that isn't one, memory or passes out of range: errors", refusals.every(Boolean) && refusals[0] == 'A hash\'s driver is "scrypt" or "argon2id"; it was bcrypt.', refusals.join("|"));
}

