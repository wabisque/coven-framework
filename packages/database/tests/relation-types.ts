// What TypeScript makes of relations (H10): declared in a model's `relations`, loaded by with() and load() and
// typed only when loaded, paths checked three deep, constraints and whereHas() given the related model's
// query, withCount() adding counts, and related() giving each kind's query. Checked by
// `tsc -p packages/database/tests`, never run.
import type { BelongsTo, BelongsToMany, Collection, HasOneOrMany, ModelQuery } from "@hex-js/database";
import { belongsTo, belongsToMany, hasMany, Model } from "@hex-js/database";

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

class Account extends Model.table("accounts", { timestamps: false }) {}

class Line extends Model.table("invoice_lines", { timestamps: false }) {
  readonly relations = {
    account: belongsTo(() => Account),
    invoice: belongsTo(() => Bill),
  };
}

class Customer extends Model.table("contacts", { timestamps: false }) {
  readonly relations = {
    bills: hasMany(() => Bill, { foreignKey: "contact_id" }),
    parent: belongsTo(() => Customer),
  };
}

class Bill extends Model.table("invoices") {
  readonly relations = {
    contact: belongsTo(() => Customer),
    lines: hasMany(() => Line, { foreignKey: "invoice_id" }),
  };
}

class User extends Model.table("users", { timestamps: false }) {}

class Organisation extends Model.table("organisations", { timestamps: false }) {
  readonly relations = {
    members: belongsToMany(() => User, { table: "organisation_user", pivot: ["role"] }),
  };
}

export async function relations() {
  // Loaded by with(), typed as each kind reads.
  const bill = await Bill.with("contact", "lines.account").findOrFail(4);
  same<typeof bill.contact, (Customer) | null>(true);
  same<typeof bill.lines, Collection<Line & { account: Account | null }>>(true);
  same<NonNullable<typeof bill.lines[number]["account"]>["code"], string>(true);
  bill.lines.sum("amount");

  // Not loaded: a type error.
  const plain = await Bill.findOrFail(4);
  // @ts-expect-error: contact isn't loaded.
  plain.contact;
  const loaded = await plain.load("lines");
  same<typeof loaded.lines, Collection<Line>>(true);

  // Paths are checked, three deep; a model's relation to itself too.
  await Bill.with("contact.parent.parent").get();
  // @ts-expect-error: a relation the model hasn't.
  await Bill.with("payments").get();
  // @ts-expect-error: a relation the related model hasn't.
  await Bill.with("lines.contact").get();

  // Constraints are given the related model's query.
  const constrained = await Bill.with({ lines: (query) => query.where("amount", ">", 0), "lines.account": (query) => query.where("code", "like", "4%") }).get();
  same<typeof constrained[number]["lines"], Collection<Line & { account: Account | null }>>(true);
  // @ts-expect-error: a column the related table hasn't.
  Bill.with({ lines: (query) => query.where("code", "x") });

  // Belongs-to-many: each related model with its pivot, typed by the pivot table.
  const organisation = await Organisation.with("members").findOrFail(1);
  same<typeof organisation.members[number]["pivot"]["role"], "owner" | "member">(true);

  // Querying by relations.
  const customers = await Customer.whereHas("bills", (query) => query.where("status", "sent")).withCount("bills").get();
  same<typeof customers[number]["bills_count"], number>(true);
  // @ts-expect-error: a value the related column hasn't.
  Customer.whereHas("bills", (query) => query.where("status", "void"));
  await Customer.has("bills", ">", 2).doesntHave("parent").get();

  // related(): each kind's query.
  same<ReturnType<typeof bill.related<Bill, "lines">>, HasOneOrMany<Line, "invoice_id">>(true);
  const lines = bill.related("lines");
  const line = await lines.create({ account_id: 3, amount: 500 });
  same<typeof line, Line>(true);
  // @ts-expect-error: amount is missing; invoice_id is filled in.
  await lines.create({ account_id: 3 });
  const contact: BelongsTo<Customer> = bill.related("contact");
  contact.associate(new Customer({ name: "Ama" }));
  const members: BelongsToMany<User, { readonly role: "owner" | "member" } & Readonly<Record<string, unknown>>> = organisation.related("members");
  await members.attach([2, 3], { role: "member" });
  await members.sync({ 2: { role: "owner" } });
  // @ts-expect-error: a role the pivot hasn't.
  await members.attach(4, { role: "admin" });
  const sentLines: ModelQuery<Line> = bill.related("lines").where("amount", ">", 0);

  return [sentLines];
}
