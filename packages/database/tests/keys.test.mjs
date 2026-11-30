// UUID and ULID keys (H37): a model whose key is one is made one when it's created — an ordered UUID (version 7) or a ULID — kept if it has
// one, not incrementing, found by it; foreign keys of either kind; checked on a fake driver (the SQL) and, when there's MySQL at DB_HOST,
// for real: made in order they sort in order, a child's foreign key holds and cascades.
import { test } from "node:test";
import { check } from "@coven-js/suite/check";

const { Application } = await import("@coven-js/foundation");
const { DatabaseManager, DatabaseServiceProvider, Model } = await import("@coven-js/database");
const { Str } = await import("@coven-js/support");

class Post extends Model.table("coven_keys_posts", { keyType: "uuid" }) {}
class Tag extends Model.table("coven_keys_tags", { keyType: "ulid", timestamps: false }) {}
class Plain extends Model.table("coven_keys_plain") {}

// ---------- On a fake driver ----------
const log = [];
const fake = () => ({
  async query(sql, bindings) {
    log.push({ sql, bindings });

    return sql.startsWith("insert") ? { write: { affectedRows: 1, insertId: 41 } } : { rows: [] };
  },
  async acquire() { return { query: this.query, release() {} }; },
  async close() {},
});
const app = new Application({ providers: [DatabaseServiceProvider], config: {} });

app.instance(DatabaseManager, new DatabaseManager({ default: "x", connections: { x: { driver: "mysql", host: "127.0.0.1", port: 3306, database: "ledger", username: "root", password: "" } } }, { driver: fake }));

const post = await Post.create({ title: "First" });
const insertedPost = log.find(entry => entry.sql.startsWith("insert into `coven_keys_posts`"));
check("a model with keyType uuid is given an ordered UUID when it's created, and inserted with it — not asked of the database", Str.isUuid(post.id) && post.id[14] == "7" && insertedPost?.sql.includes("`id`") && insertedPost.bindings.includes(post.id) && post.exists, JSON.stringify(insertedPost));
const tag = await Tag.create({ name: "urgent" });
check("…a ULID for keyType ulid", Str.isUlid(tag.id) && log.at(-1).bindings.includes(tag.id) && !log.at(-1).sql.includes("created_at"));
const given = await Post.create({ id: "11111111-1111-7111-8111-111111111111", title: "Chosen" });
check("…a key it's given is kept", given.id == "11111111-1111-7111-8111-111111111111" && log.at(-1).bindings.includes(given.id));
const plain = await Plain.create({ name: "counted" });
check("…a model with no keyType is as it was: the database's counter, its insertId the key", plain.id === 41);
check("…each one made has its own", new Set([post.id, (await Post.create({ title: "x" })).id, (await Post.create({ title: "y" })).id]).size == 3);

// ---------- On MySQL, when there's MySQL at DB_HOST ----------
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

if(reachable !== true) {
  test(`MySQL: skipped, as it can't be reached: ${reachable.message}`, { skip: true }, () => {});
} else {
  const live = new Application({ providers: [DatabaseServiceProvider], config: { database: { default: "mysql", connections: { mysql: connection } } } });
  const db = live.make(DatabaseManager);
  const schema = db.connection().schema();

  class Comment extends Model.table("coven_keys_comments", { keyType: "ulid", timestamps: false }) {}
  class Article extends Model.table("coven_keys_articles", { keyType: "uuid", timestamps: false }) {}

  for(const table of ["coven_keys_comments", "coven_keys_articles"])
    await schema.dropIfExists(table);

  await schema.create("coven_keys_articles", table => {
    table.uuid("id").primary();
    table.string("title");
  });
  await schema.create("coven_keys_comments", table => {
    table.ulid("id").primary();
    table.foreignUuid("article_id").constrained("coven_keys_articles").cascadeOnDelete();
    table.string("body");
  });

  try {
    const articles = [];

    for(let index = 0; index < 60; index++)
      articles.push(await Article.create({ title: `Article ${index}` }));

    const found = await Article.findOrFail(articles[7].id);
    check("MySQL: a UUID-keyed model is made, kept in a column of char(36), and found by its key", found.title == "Article 7" && Str.isUuid(found.id) && found.id == articles[7].id);
    check("…ordered UUIDs sort as they were made: ordered by key, the articles come back in the order they were created", (await Article.query().orderBy("id").get()).map(article => article.title).join() == articles.map(article => article.title).join());

    const comments = [];

    for(let index = 0; index < 40; index++)
      comments.push(await Comment.create({ article_id: articles[index % 3].id, body: `Comment ${index}` }));

    check("a ULID-keyed model, its foreign key a UUID: ordered by key, the comments come back in the order created", Str.isUlid(comments[0].id) && (await Comment.query().orderBy("id").get()).map(comment => comment.body).join() == comments.map(comment => comment.body).join());
    check("…the foreign key holds: a comment of an article that isn't there is refused", await db.table("coven_keys_comments").insert({ id: Str.ulid(), article_id: Str.uuid(), body: "orphan" }).then(() => null, error => error.message).then(message => typeof message == "string" && /foreign key/i.test(message)));
    await db.table("coven_keys_articles").where("id", articles[0].id).delete();
    check("…and cascades: deleting an article takes its comments", await db.table("coven_keys_comments").where("article_id", articles[0].id).count() == 0 && await db.table("coven_keys_comments").count() == 40 - comments.filter((_, index) => index % 3 == 0).length);

    class Reply extends Model.table("coven_keys_replies", { keyType: "ulid", timestamps: false }) {}

    await schema.dropIfExists("coven_keys_replies");
    await schema.create("coven_keys_replies", table => {
      table.ulid("id").primary();
      table.foreignUlid("comment_id").constrained("coven_keys_comments").cascadeOnDelete();
    });

    const reply = await Reply.create({ comment_id: comments[1].id });

    check("foreignUlid(): a column of char(26) that references a ULID key", Str.isUlid(reply.comment_id) && (await db.select("show columns from coven_keys_replies like 'comment_id'"))[0]?.Type == "char(26)");
    await schema.dropIfExists("coven_keys_replies");
  } finally {
    for(const table of ["coven_keys_comments", "coven_keys_articles"])
      await schema.dropIfExists(table);

    await db.disconnect();
  }
}
