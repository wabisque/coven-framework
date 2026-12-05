// What TypeScript makes of models (H10): attributes typed by their table (declared in query-types.ts) and
// casts, statics giving back the model's own class, queries typed by its table, creates by its columns'
// markers, events and observers by the model, and collections by its attributes. Checked by
// `tsc -p packages/database/tests`, never run.
import type { Cast, Collection } from "@coven-js/database";
import { Model, ModelQuery } from "@coven-js/database";

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

const cents: Cast<{ amount: number }> = {
  get: (value) => ({ amount: Number(value) }),
  set: (value) => value.amount,
};

export class Invoice extends Model.table("invoices", {
  casts: { sent_at: "datetime", total: cents, meta: "json" },
  hidden: ["meta"],
  appends: ["late"],
}) {
  get late() {
    return this.status == "sent" && (this.sent_at?.getTime() ?? 0) < Date.now();
  }

  static override booted() {
    this.creating((invoice) => {
      invoice.number ||= "INV-NEW";
    });
  }
}

export class Contact extends Model.table("contacts", { timestamps: false }) {}

export async function models() {
  const invoice = await Invoice.findOrFail(4);
  same<typeof invoice, Invoice>(true);

  // Attributes, typed by their columns and casts; created_at a Date, as timestamps are on.
  same<typeof invoice.status, "draft" | "sent" | "paid">(true);
  same<typeof invoice.sent_at, Date | null>(true);
  same<typeof invoice.total, { amount: number }>(true);
  same<typeof invoice.created_at, Date>(true);
  same<typeof invoice.late, boolean>(true);
  invoice.status = "paid";
  // @ts-expect-error: a value the enum hasn't.
  invoice.status = "void";
  // @ts-expect-error: a column the table hasn't.
  invoice.totl;

  // A model without timestamps keeps its columns as they are.
  const contact = await Contact.find(1);
  same<typeof contact, Contact | null>(true);
  same<NonNullable<typeof contact>["email"], string | null>(true);

  // Queries: typed by the table, giving back models in a collection.
  const sent = await Invoice.where("status", "sent").where("total", ">", 0).orderBy("number").get();
  same<typeof sent, Collection<Invoice>>(true);
  same<typeof sent[number], Invoice>(true);
  const numbers = sent.pluck("number");
  same<typeof numbers, Collection<string>>(true);
  const byStatus = sent.groupBy("status");
  same<typeof byStatus, Map<"draft" | "sent" | "paid", Collection<Invoice>>>(true);
  const query = Invoice.query();
  same<typeof query, ModelQuery<Invoice>>(true);
  const first = await Invoice.whereIn("status", ["sent", "paid"]).latest().first();
  same<typeof first, Invoice | null>(true);
  // @ts-expect-error: a value the column hasn't.
  Invoice.where("status", "void");
  // @ts-expect-error: a key of another type than the table's id.
  Invoice.find("4");

  // A select gives rows, as its type says.
  const rows = await Invoice.query().select("id", "number").get();
  same<typeof rows, { id: number; number: string }[]>(true);

  // Creating: the columns it can't leave out, typed by casts.
  const made = await Invoice.create({ number: "INV-9", contact_id: 4, status: "draft", total: { amount: 1250 }, meta: { lines: 2 } });
  same<typeof made, Invoice>(true);
  // @ts-expect-error: total is missing.
  await Invoice.create({ number: "INV-9", contact_id: 4, status: "draft", meta: null });
  // @ts-expect-error: total is cast, so it's written as the cast takes it.
  await Invoice.create({ number: "INV-9", contact_id: 4, status: "draft", total: 1250, meta: null });

  await invoice.update({ status: "paid", sent_at: new Date() });
  // @ts-expect-error: a Date for a cast datetime, not text.
  await invoice.update({ sent_at: "2026-11-21" });
  const again = await Invoice.firstOrCreate({ number: "INV-9" }, { contact_id: 4 });
  same<typeof again, Invoice>(true);

  // Events and observers, typed by the model.
  Invoice.saving((saving) => saving.status != "paid");
  Invoice.observe({ created: (created) => created.number.length, deleted: (deleted) => deleted.id });
  // @ts-expect-error: an Invoice's listener isn't given a Contact.
  Invoice.updated((updated: Contact) => updated.email);

  return [invoice.isDirty("status"), invoice.toJSON()];
}

// A key and other columns the model makes (keyType, uniqueIds): create() doesn't ask for them, and takes them when given.
class Student extends Model.table("students", { keyType: "ulid", uniqueIds: { public_id: "ulid" }, timestamps: false }) {}

export async function madeColumns() {
  const student = await Student.create({ name: "Ama" });

  await Student.create({ id: "01J", public_id: "01K", name: "Kojo" });
  same<typeof student.public_id, string>(true);
  // @ts-expect-error — a column the model doesn't make is still asked for.
  await Student.create({});
}
