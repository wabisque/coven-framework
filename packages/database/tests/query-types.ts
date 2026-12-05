// What TypeScript makes of the query builder (H9): tables and columns checked against the tables an app
// declares, values of their columns' types, rows typed by what's selected and joined, and inserts and updates
// by the columns' markers. Checked by `tsc -p packages/database/tests`, never run.
import type { Default, Generated, Json } from "@coven-js/database";
import { DB } from "@coven-js/database";

declare module "@coven-js/database" {
  interface CovenTables {
    students: { id: string; public_id: string; name: string };
    invoices: {
      id: Generated<number>;
      number: string;
      contact_id: number;
      status: "draft" | "sent" | "paid";
      total: number;
      rate: string | null;
      meta: Json;
      sent_at: string | null;
      created_at: Default<string>;
    };
    contacts: {
      id: Generated<number>;
      name: string;
      email: string | null;
      parent_id: number | null;
    };
    invoice_lines: {
      id: Generated<number>;
      invoice_id: number;
      account_id: number;
      amount: number;
    };
    accounts: {
      id: Generated<number>;
      code: string;
    };
    organisations: {
      id: Generated<number>;
      name: string;
    };
    users: {
      id: Generated<number>;
      email: string;
    };
    organisation_user: {
      organisation_id: number;
      user_id: number;
      role: "owner" | "member";
    };
  }
}

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

export async function reading() {
  // Without a select(), a row is the table's, its markers read.
  const all = await DB.table("invoices").where("status", "sent").get();
  same<typeof all, { id: number; number: string; contact_id: number; status: "draft" | "sent" | "paid"; total: number; rate: string | null; meta: Json; sent_at: string | null; created_at: string }[]>(true);

  // select() narrows it; aliases rename; a table's star spreads it.
  const picked = await DB.table("invoices")
    .join("contacts", "contacts.id", "invoices.contact_id")
    .where("invoices.total", ">", 100_00)
    .select("invoices.id", "contacts.name as customer", "status")
    .orderBy("invoices.sent_at", "desc")
    .get();
  same<typeof picked, { id: number; customer: string; status: "draft" | "sent" | "paid" }[]>(true);

  const starred = await DB.table("invoices as i").join("contacts as c", "c.id", "i.contact_id").select("c.*", "i.total").first();
  same<typeof starred, { id: number; name: string; email: string | null; parent_id: number | null; total: number } | null>(true);

  // A left join's columns may be null.
  const left = await DB.table("invoices").leftJoin("contacts", "contacts.id", "invoices.contact_id").select("contacts.name").get();
  same<typeof left, { name: string | null }[]>(true);

  // Joined without a select(), a row has both tables' columns, the later one's winning a name both have.
  const joined = await DB.table("invoices").join("contacts", "contacts.id", "invoices.contact_id").first();
  same<NonNullable<typeof joined>["name"], string>(true);
  same<NonNullable<typeof joined>["total"], number>(true);

  // addSelect() and selectRaw() add to it.
  const added = await DB.table("invoices").select("id").addSelect("number").selectRaw<{ lines: number }>("(select 1) as lines").get();
  same<typeof added, { id: number; number: string; lines: number }[]>(true);

  // Values, plucks and aggregates are typed by their columns.
  const number = await DB.table("invoices").value("number");
  same<typeof number, string | null>(true);
  const ids = await DB.table("invoices").pluck("id");
  same<typeof ids, number[]>(true);
  const total = await DB.table("invoices").sum("total");
  same<typeof total, number>(true);
  const rates = await DB.table("invoices").sum("rate");
  same<typeof rates, string>(true);
  const latest = await DB.table("invoices").max("sent_at");
  same<typeof latest, string | null>(true);
  const found = await DB.table("invoices").find(4);
  same<typeof found, Awaited<ReturnType<ReturnType<typeof DB.table<"invoices">>["first"]>>>(true);

  // Grouped, with what's selected ordered by.
  await DB.table("invoices").select("contact_id").selectRaw<{ owed: string }>("sum(total) as owed").groupBy("contact_id").having("owed", ">", 0).orderBy("owed", "desc").get();

  // Wheres of every kind.
  await DB.table("invoices")
    .where({ status: "sent", contact_id: 4 })
    .where((query) => query.where("total", ">", 0).orWhereNull("sent_at"))
    .whereIn("status", ["sent", "paid"])
    .whereBetween("total", [0, 100])
    .whereColumn("total", ">", "contact_id")
    .whereNot((query) => query.where("number", "like", "VOID%"))
    .whereDate("created_at", ">=", "2026-01-01")
    .whereYear("sent_at", 2026)
    .when("INV", (query, search) => query.where("number", "like", `${search}%`))
    .where("sent_at", null)
    .where("total", DB.raw("contact_id * 2"))
    .lockForUpdate()
    .get();
}

export async function mistakes() {
  // @ts-expect-error: there's no such table.
  DB.table("invoice");
  // @ts-expect-error: there's no such column.
  DB.table("invoices").where("totl", 1);
  // @ts-expect-error: a value of another type than its column's.
  DB.table("invoices").where("total", "abc");
  // @ts-expect-error: a value an enum column doesn't have.
  DB.table("invoices").where("status", "void");
  // @ts-expect-error: null for a column that can't hold it.
  DB.table("invoices").where("total", null);
  // @ts-expect-error: an operator there isn't.
  DB.table("invoices").where("total", "=>", 1);
  // @ts-expect-error: a table the query hasn't joined.
  DB.table("invoices").where("contacts.name", "Ama");
  // @ts-expect-error: a column the joined table hasn't.
  DB.table("invoices").join("contacts", "contacts.number", "invoices.number");
  // @ts-expect-error: whereIn() takes the column's values.
  DB.table("invoices").whereIn("id", ["4"]);
  // @ts-expect-error: increment() takes a column of numbers.
  DB.table("invoices").increment("number");

  const rows = await DB.table("invoices").select("id", "total").get();
  // @ts-expect-error: a column the query didn't select.
  rows[0]?.number;
}

export async function writing() {
  // Generated and defaulted columns may be left out, and those that may be null.
  await DB.table("invoices").insert({ number: "INV-9", contact_id: 4, status: "draft", total: 125000, meta: { lines: 2 } });
  await DB.table("invoices").insert([{ number: "INV-9", contact_id: 4, status: "draft", total: 1, meta: null, rate: "0.5", sent_at: DB.raw("now()") }]);
  const id: number = await DB.table("contacts").insertGetId({ name: "Ama" });
  await DB.table("contacts").upsert([{ id, name: "Ama" }], ["name"]);

  // @ts-expect-error: a column it can't leave out.
  await DB.table("invoices").insert({ number: "INV-9" });
  // @ts-expect-error: a column there isn't.
  await DB.table("contacts").insert({ name: "Ama", phone: "024" });

  const changed: number = await DB.table("invoices").where("id", id).update({ status: "paid", sent_at: DB.raw("now()") });
  await DB.table("invoices").where("id", id).increment("total", 500, { status: "sent" });
  await DB.table("invoices").delete(id);

  // @ts-expect-error: a generated column isn't updated.
  await DB.table("invoices").update({ id: 5 });
  // @ts-expect-error: a value of another type than its column's.
  await DB.table("invoices").update({ total: "5" });

  return changed;
}
