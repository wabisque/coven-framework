// A token's own attributes (H77), on MySQL when there's MySQL at DB_HOST: columns the app added to the token table, written by `Token.create(user, name, { attributes })` in the one insert that makes the
// token, and read back as `token.attributes` — by find, by a request's `Token.current()` and by `Token.for()`; the table's own columns refused as attributes, an `undefined` one left out, a column
// the table hasn't or one that needs a value and has none a failure with no token made; not in toJSON(); and a composite foreign key from the table (`user_id`, `school_id`) to the user's.
import { test } from "node:test";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model, Schema } = await import("@coven-js/database");
const { Route, RoutingServiceProvider } = await import("@coven-js/routing");
const { AccessToken, AccessTokenRepository, AuthServiceProvider, Token } = await import("@coven-js/auth");
const { TOKEN_COLUMNS } = await import("@coven-js/auth/internal/auth");
const { createTestClient } = await import("@coven-js/testing");

const connection = {
  driver: "mysql",
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: process.env.DB_PORT ?? "3306",
  database: process.env.DB_DATABASE ?? "coven_test",
  username: process.env.DB_USERNAME ?? "root",
  password: process.env.DB_PASSWORD ?? "",
};
const probe = new DatabaseManager({ default: "mysql", connections: { mysql: connection } });
const reachable = await probe.select("select 1").then(() => true, error => error);
await probe.disconnect();

const failure = async run => {
  try {
    await run();
    return null;
  } catch(error) {
    return error;
  }
};

check("an AccessToken made without attributes has none, and the table's own columns are the eight H66 made", new AccessToken({ id: 1, userId: 1, name: "a", abilities: [], lastUsedAt: null, expiresAt: null, createdAt: new Date() }).attributes != null
  && Object.keys(new AccessToken({ id: 1, userId: 1, name: "a", abilities: [], lastUsedAt: null, expiresAt: null, createdAt: new Date() }).attributes).length == 0
  && TOKEN_COLUMNS.join() == "id,user_id,name,token,abilities,last_used_at,expires_at,created_at");

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  const tables = ["coven_tkattr_nullable", "coven_tkattr_scoped", "coven_tkattr_required", "coven_tkattr_tokens", "coven_tkattr_plain", "coven_tkattr_users"];
  const User = class extends Model.table("coven_tkattr_users", { timestamps: false }) {};
  const config = {
    auth: {
      defaults: { guard: "web" },
      guards: {
        web: { driver: "session", provider: "users" },
        api: { driver: "token", provider: "users", table: "coven_tkattr_tokens" },
        plain: { driver: "token", provider: "users", table: "coven_tkattr_plain" },
        scoped: { driver: "token", provider: "users", table: "coven_tkattr_scoped" },
      },
      providers: { users: { driver: "model", model: User } },
    },
    session: { driver: "array" },
    database: { default: "mysql", connections: { mysql: connection } },
  };
  const app = new Application({ providers: [RoutingServiceProvider, DatabaseServiceProvider, AuthServiceProvider], config });
  const db = app.make(DatabaseManager);
  const own = table => {
    table.id();
    table.foreignId("user_id").index();
    table.string("name");
    table.string("token", 64).unique();
    table.text("abilities").nullable();
    table.timestamp("last_used_at").nullable();
    table.timestamp("expires_at").nullable().index();
    table.timestamp("created_at").nullable();
  };

  for(const table of tables)
    await Schema.dropIfExists(table);

  await Schema.create("coven_tkattr_users", table => {
    table.id();
    table.bigInteger("school_id").unsigned();
    table.string("email");
    table.unique(["id", "school_id"]);
  });
  await Schema.create("coven_tkattr_plain", own);
  await Schema.create("coven_tkattr_tokens", table => {
    own(table);
    table.bigInteger("school_id").unsigned().nullable();
    table.string("device").default("unknown");
  });
  await Schema.create("coven_tkattr_required", table => {
    own(table);
    table.bigInteger("school_id").unsigned();
  });
  await Schema.create("coven_tkattr_scoped", table => {
    own(table);
    table.bigInteger("school_id").unsigned();
    table.foreign(["user_id", "school_id"]).references("id", "school_id").on("coven_tkattr_users").cascadeOnDelete();
  });

  await Schema.create("coven_tkattr_nullable", table => {
    own(table);
    table.bigInteger("school_id").unsigned().nullable();
    table.foreign(["user_id", "school_id"]).references("id", "school_id").on("coven_tkattr_users").cascadeOnDelete();
  });

  try {
    const ama = await User.create({ school_id: 3, email: "ama@example.test" });
    const kofi = await User.create({ school_id: 4, email: "kofi@example.test" });
    const repository = table => new AccessTokenRepository(db.connection(), table);
    const rows = table => db.table(table).count();
    const tokens = repository("coven_tkattr_tokens");

    // Written, in the one insert, and read back.
    const made = await tokens.create(ama.id, "phone", ["*"], null, { school_id: 3, device: "iPhone" });
    const row = await db.table("coven_tkattr_tokens").where("id", made.token.id).first();

    check("MySQL: create() with attributes writes them in the token's own row, and the token has them", row.school_id == 3 && row.device == "iPhone" && row.name == "phone" && row.user_id == ama.id
      && made.token.attributes.school_id == 3 && made.token.attributes.device == "iPhone" && await rows("coven_tkattr_tokens") == 1);

    const found = await tokens.find(made.plainText);

    check("MySQL: …find() has them back, and only them: none of the token's own columns, no secret", found !== null && JSON.stringify(Object.keys(found.attributes).sort()) == '["device","school_id"]'
      && found.attributes.school_id == 3 && found.attributes.device == "iPhone");
    const sparseMade = await tokens.create(ama.id, "only school", ["*"], null, { school_id: 3 });
    const sparseFound = await tokens.find(sparseMade.plainText);

    check("MySQL: the token create() gives back has what it was given, and column defaults show when it's read: `device` isn't on the one made, and is `unknown` on the one found", !("device" in sparseMade.token.attributes)
      && sparseMade.token.attributes.school_id == 3 && sparseFound.attributes.device == "unknown" && sparseFound.attributes.school_id == 3);
    check("MySQL: a bigint column is read as the driver gives it, a number here", typeof sparseFound.attributes.school_id == "number");

    check("MySQL: …Token's list for the user has them too, and toJSON() doesn't: they're the app's to tell a client", (await tokens.forUser(ama.id)).find(listed => listed.id == made.token.id).attributes.device == "iPhone"
      && !("attributes" in found.toJSON()) && !JSON.stringify(found.toJSON()).includes("iPhone"));

    const left = await tokens.create(ama.id, "left out", ["*"], null, { school_id: undefined, device: null }).catch(error => error);

    check("MySQL: an attribute that's `undefined` is left out (the column's own default applies), and a `null` is written as null (here the column refuses it)", left instanceof Error && /device/.test(left.message)
      && (await tokens.create(ama.id, "undefined", ["*"], null, { device: undefined })).token.attributes.device === undefined
      && (await db.table("coven_tkattr_tokens").where("name", "undefined").first()).device == "unknown");

    const sparse = await tokens.create(ama.id, "sparse", ["*"], null, { device: undefined, school_id: 5, token: undefined });

    check("MySQL: …an `undefined` isn't an attribute of the token that's made, nor does it count as naming a column of the token's own", Object.keys(sparse.token.attributes).join() == "school_id");

    // The table's own columns are refused.
    const before = await rows("coven_tkattr_tokens");
    const refused = await Promise.all(TOKEN_COLUMNS.map(column => failure(() => tokens.create(ama.id, "bad", ["*"], null, { [column]: "x" }))));

    check("MySQL: each of the table's own columns, as an attribute, is refused, naming it, and no token is made", refused.every((error, index) => error instanceof Error && error.message.includes(`"${TOKEN_COLUMNS[index]}"`) && error.message.startsWith("A token's attributes can't name"))
      && await rows("coven_tkattr_tokens") == before);
    check("MySQL: …two at once are both named", (await failure(() => tokens.create(ama.id, "bad", ["*"], null, { token: "x", user_id: 9 }))).message.includes('"token", "user_id"'));

    // One insert: a failure leaves nothing.
    const unknown = await failure(() => tokens.create(ama.id, "none", ["*"], null, { nope: 1 }));

    check("MySQL: a column the table hasn't fails, and leaves no token (it is the one insert)", unknown instanceof Error && /nope/.test(unknown.message) && await rows("coven_tkattr_tokens") == before);

    const required = repository("coven_tkattr_required");
    const needed = await failure(() => required.create(ama.id, "none", ["*"], null));

    check("MySQL: a NOT NULL column with no default and no attribute for it fails, naming it, and no token is made", needed instanceof Error && /school_id/.test(needed.message) && await rows("coven_tkattr_required") == 0);
    check("MySQL: …given it, it works", (await required.create(ama.id, "ok", ["*"], null, { school_id: 3 })).token.attributes.school_id == 3);

    // A table with no extra columns is as it was.
    const plain = repository("coven_tkattr_plain");
    const bare = await plain.create(ama.id, "bare", ["*"], null);

    check("MySQL: a table with no columns of the app's own: attributes is empty, and nothing else changed", Object.keys(bare.token.attributes).length == 0 && Object.keys((await plain.find(bare.plainText)).attributes).length == 0
      && (await plain.find(bare.plainText)).can("x"));

    // A composite foreign key: a token's school is its user's.
    const scoped = repository("coven_tkattr_scoped");
    const mine = await scoped.create(ama.id, "school", ["*"], null, { school_id: 3 });
    const wrong = await failure(() => scoped.create(ama.id, "school", ["*"], null, { school_id: 4 }));

    check("MySQL: a foreign key (user_id, school_id) to the user's (id, school_id): the user's own school is accepted, another school's refused by MySQL, with no token made", mine.token.attributes.school_id == 3
      && wrong instanceof Error && /foreign key/i.test(wrong.message) && await rows("coven_tkattr_scoped") == 1);
    const nullable = repository("coven_tkattr_nullable");
    const unchecked = await nullable.create(ama.id, "no school", ["*"], null);
    const mismatch = await failure(() => nullable.create(ama.id, "other school", ["*"], null, { school_id: 4 }));

    check("MySQL: a composite foreign key isn't checked while one of its columns is NULL: with a nullable school_id, a token with none is accepted, and one with another school's is still refused", unchecked.token.attributes.school_id === undefined
      && (await nullable.find(unchecked.plainText)).attributes.school_id === null && mismatch instanceof Error && /foreign key/i.test(mismatch.message));
    await db.table("coven_tkattr_users").where("id", ama.id).delete();
    check("MySQL: …and deleting the user takes the token with it (cascade)", await rows("coven_tkattr_scoped") == 0);

    // Through a request: Token.create() with attributes, and Token.current() reading them.
    Route.post("/issue/{user}", async (request, params) => {
      const user = await User.findOrFail(Number(params.user));
      const made = await Token.create(user, "phone", { attributes: { school_id: user.school_id, device: request.input("device") }, guard: request.input("guard") ?? undefined });

      return { plain: made.plainText, attributes: made.token.attributes };
    });
    Route.get("/me", async request => ({ attributes: (await Token.current())?.attributes ?? null, listed: (await Token.for(await request.user())).length })).middleware("auth:api");

    const client = await createTestClient(app);

    try {
      const issued = (await client.postJson(`/issue/${kofi.id}`, { device: "Pixel" })).json();
      const me = await client.getJson("/me", { headers: { authorization: `Bearer ${issued.plain}` } });

      check("MySQL: Token.create(user, name, { attributes }) in the app's own endpoint, and the request's Token.current() has them", issued.attributes.school_id == 4 && issued.attributes.device == "Pixel"
        && me.status == 200 && me.json("attributes.school_id") == 4 && me.json("attributes.device") == "Pixel" && me.json("listed") == 1, JSON.stringify([issued, me.json()]));

      const silence = console.error;

      console.error = () => {};

      const none = (await client.postJson(`/issue/${kofi.id}`, { device: "x", guard: "plain" }));

      console.error = silence;

      check("MySQL: …a column the guard's table hasn't is an error, not a token", none.status >= 400 && await rows("coven_tkattr_plain") == 1);
    } finally {
      await client.close();
    }
  } finally {
    for(const table of tables)
      await Schema.dropIfExists(table);

    await app.terminate();
  }
}
