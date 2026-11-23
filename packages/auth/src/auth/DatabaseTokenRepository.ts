import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Connection } from "@hex-js/database";

// Password reset tokens kept in a table (H22), as Laravel's DatabaseTokenRepository: one an email, `email`,
// `token` and `created_at`. The token itself is 32 random bytes — too many to guess — so only its SHA-256 is
// kept, and a row read from the table resets no one's password.
export default class DatabaseTokenRepository {
  private readonly connection: Connection;
  private readonly table: string;
  private readonly expire: number;
  private readonly throttle: number;

  // `expire`: the minutes a token lasts; `throttle`: the seconds before another can be made for the email.
  constructor(connection: Connection, table: string, expire: number, throttle: number) {
    this.connection = connection;
    this.table = table;
    this.expire = expire;
    this.throttle = throttle;
  }

  // A new token for the email, in place of any it had: 64 hex digits, given once, kept only as its hash.
  async create(email: string): Promise<string> {
    const token = randomBytes(32).toString("hex");

    await this.delete(email);
    await this.query().insert({ email, token: hashOf(token), created_at: utcText(new Date()) });

    return token;
  }

  // Whether the token is the email's, and hasn't expired.
  async exists(email: string, token: string): Promise<boolean> {
    const row = await this.query().where("email", email).first();
    const created = createdAt(row?.created_at);

    if(typeof row?.token != "string" || created === null || created + this.expire * 60_000 <= Date.now())
      return false;

    const given = Buffer.from(hashOf(token));
    const kept = Buffer.from(row.token);

    return given.length == kept.length && timingSafeEqual(given, kept);
  }

  // Whether the email's token was made less than `throttle` seconds ago.
  async recentlyCreated(email: string): Promise<boolean> {
    const created = createdAt((await this.query().where("email", email).first())?.created_at);

    return created !== null && created + this.throttle * 1000 > Date.now();
  }

  async delete(email: string): Promise<void> {
    await this.query().where("email", email).delete();
  }

  // Deletes every token that has expired.
  async deleteExpired(): Promise<void> {
    await this.query().where("created_at", "<", utcText(new Date(Date.now() - this.expire * 60_000))).delete();
  }

  private query() {
    return this.connection.table(this.table);
  }
}

function hashOf(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// A time as a DATETIME or TIMESTAMP holds it: the session's time zone is UTC (H9).
function utcText(date: Date) {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function createdAt(value: unknown): number | null {
  const time = typeof value == "string" ? Date.parse(`${value.replace(" ", "T")}Z`) : Number.NaN;

  return Number.isNaN(time) ? null : time;
}
