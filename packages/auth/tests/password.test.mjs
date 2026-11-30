// Password resets (H22), on a fake database: a token made for the user an email finds, given to the callback to
// send, kept only as its SHA-256; asked for again too soon, refused; no such user, said; the token taken back
// with a new password — the callback changes it, the token's gone — or refused when it isn't theirs, or has
// expired; expired tokens deleted; the configuration.
import { createHash } from "node:crypto";

import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model } = await import("@coven-js/database");
const { Hash } = await import("@coven-js/hashing");
const { AuthServiceProvider, Password } = await import("@coven-js/auth");
const { authConfigOf } = await import("@coven-js/auth/internal/auth");

Hash.configure({ cost: 10 });

// Two tables, as MySQL would answer the queries Coven makes of them: wheres of `=` and `<`, inserts, updates by key.
const tables = {
  users: [{ id: 1, email: "ama@mensah.test", name: "Ama", password: await Hash.make("password") }],
  password_reset_tokens: [],
};
const fake = () => ({
  async query(sql, bindings) {
    const table = tables[/(?:from|into|update) `(\w+)`/.exec(sql)[1]];
    const [head, where = ""] = sql.split(" where ");
    const conditions = [...where.matchAll(/`(\w+)` (=|<) \?/g)].map(([, column, operator]) => ({ column, operator }));
    const values = bindings.slice(bindings.length - conditions.length);
    const matches = row => conditions.every(({ column, operator }, index) => operator == "=" ? String(row[column]) == String(values[index]) : row[column] < values[index]);

    if(sql.startsWith("select"))
      return { rows: table.filter(matches).slice(0, 1).map(row => ({ ...row })) };

    if(sql.startsWith("insert")) {
      const columns = [.../\(([^)]*)\) values/.exec(sql)[1].matchAll(/`(\w+)`/g)].map(match => match[1]);
      table.push(Object.fromEntries(columns.map((column, index) => [column, bindings[index]])));
      return { write: { affectedRows: 1, insertId: 0 } };
    }

    if(sql.startsWith("delete")) {
      const kept = table.filter(row => !matches(row));
      const deleted = table.length - kept.length;
      table.splice(0, table.length, ...kept);
      return { write: { affectedRows: deleted, insertId: 0 } };
    }

    const columns = [...head.matchAll(/`(\w+)` = \?/g)].map(match => match[1]);
    table.filter(matches).forEach(row => columns.forEach((column, index) => row[column] = bindings[index]));
    return { write: { affectedRows: 1, insertId: 0 } };
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});

class User extends Model.table("users", { hidden: ["password"], timestamps: false }) {}

const config = {
  auth: {
    defaults: { guard: "web" },
    guards: { web: { driver: "session", provider: "users" } },
    providers: { users: { driver: "model", model: User } },
    passwords: { users: { provider: "users", expire: 60, throttle: 60 } },
  },
  database: { default: "fake", connections: { fake: { driver: "mysql", host: "h", port: 1, database: "d", username: "u", password: "" } } },
};
const app = new Application({ providers: [DatabaseServiceProvider, AuthServiceProvider], config });
app.instance(DatabaseManager, new DatabaseManager(config.database, { driver: fake }));

const sent = [];
const send = (user, token) => sent.push({ email: user.email, token });

const status = await Password.sendResetLink({ email: "ama@mensah.test" }, send);
const [row] = tables.password_reset_tokens;
check("sendResetLink(): a token for the user the email finds, given to the callback to send", status == "passwords.sent" && sent.length == 1 && sent[0].email == "ama@mensah.test" && /^[0-9a-f]{64}$/.test(sent[0].token), JSON.stringify(sent));
check("…kept only as its SHA-256, with when it was made, in UTC", row.email == "ama@mensah.test" && row.token == createHash("sha256").update(sent[0].token).digest("hex") && row.token != sent[0].token && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(row.created_at), JSON.stringify(row));
check("…asked again within a minute: passwords.throttled, nothing sent", await Password.sendResetLink({ email: "ama@mensah.test" }, send) == "passwords.throttled" && sent.length == 1);
check("…an email no one has: passwords.user, nothing sent", await Password.sendResetLink({ email: "nobody@ledger.test" }, send) == "passwords.user" && sent.length == 1);

const changed = [];
const change = async (user, password) => {
  changed.push(user.email);
  await user.update({ password: await Hash.make(password) });
};
check("reset(): a token that isn't theirs, passwords.token, nothing changed", await Password.reset({ email: "ama@mensah.test", token: "f".repeat(64), password: "new password" }, change) == "passwords.token" && changed.length == 0);
check("…an email no one has, passwords.user", await Password.reset({ email: "kofi@mensah.test", token: sent[0].token, password: "new password" }, change) == "passwords.user");

const now = Date.now;
Date.now = () => now() + 61 * 60_000;
const expired = await Password.reset({ email: "ama@mensah.test", token: sent[0].token, password: "new password" }, change);
Date.now = now;
check("…a token past its 60 minutes, passwords.token", expired == "passwords.token" && changed.length == 0);

const reset = await Password.reset({ email: "ama@mensah.test", token: sent[0].token, password: "new password" }, change);
check("…theirs, in time: the callback changes the password; the token gone; passwords.reset", reset == "passwords.reset" && changed.join() == "ama@mensah.test" && await Hash.check("new password", tables.users[0].password) && tables.password_reset_tokens.length == 0);
check("…the token once only", await Password.reset({ email: "ama@mensah.test", token: sent[0].token, password: "again" }, change) == "passwords.token");

Date.now = () => now() + 2 * 60_000;
const later = await Password.sendResetLink({ email: "ama@mensah.test" }, send);
Date.now = now;
check("a link asked for again after the throttle: a new token, the old one replaced", later == "passwords.sent" && sent.length == 2 && sent[1].token != sent[0].token && tables.password_reset_tokens.length == 1);

tables.password_reset_tokens.push({ email: "old@mensah.test", token: "x", created_at: "2020-01-01 00:00:00" });
await Password.broker().tokens.deleteExpired();
check("deleteExpired(): the expired ones gone, the rest kept", tables.password_reset_tokens.map(token => token.email).join() == "ama@mensah.test");

check("Password.messages: Laravel's words", Password.messages[Password.RESET_LINK_SENT] == "We have emailed your password reset link." && Password.messages["passwords.token"] == "This password reset token is invalid.");

const refusal = value => {
  try {
    authConfigOf(value);
    return null;
  } catch(error) {
    return error.message;
  }
};
check("the configuration: the passwords table and times Laravel's unless said; the broker the default", JSON.stringify(authConfigOf(config.auth).passwords) == '{"users":{"provider":"users","table":"password_reset_tokens","connection":null,"expire":60,"throttle":60}}' && authConfigOf(config.auth).defaults.passwords == "users");
check("…a broker's provider that isn't one: said", refusal({ ...config.auth, passwords: { users: { provider: "admins" } } }) == "The auth configuration's passwords.users.provider must name one of its providers (users).");
