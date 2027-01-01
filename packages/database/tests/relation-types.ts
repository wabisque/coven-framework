// What TypeScript makes of relations (H10): declared in a model's `relations`, loaded by with() and load() and
// typed only when loaded, paths checked three deep, constraints and whereHas() given the related model's
// query, withCount() adding counts, and related() giving each kind's query. Checked by
// `tsc -p packages/database/tests`, never run.
import type { BelongsTo, BelongsToMany, Collection, HasOneOrMany, ModelQuery } from "@coven-js/database";
import { Model } from "@coven-js/database";

type Equal<TFirst, TSecond> = (<T>() => T extends TFirst ? 1 : 2) extends (<T>() => T extends TSecond ? 1 : 2) ? true : false;
const same = <TFirst, TSecond>(_check: Equal<TFirst, TSecond>) => {};

class Account extends Model.table("accounts", { timestamps: false }) {}

class Line extends Model.table("invoice_lines", { timestamps: false }) {
  readonly relations = {
    account: this.belongsTo(() => Account),
    invoice: this.belongsTo(() => Bill),
  };
}

class Customer extends Model.table("contacts", { timestamps: false }) {
  readonly relations = {
    bills: this.hasMany(() => Bill, { foreignKey: "contact_id" }),
    parent: this.belongsTo(() => Customer),
  };
}

class Bill extends Model.table("invoices") {
  readonly relations = {
    contact: this.belongsTo(() => Customer),
    lines: this.hasMany(() => Line, { foreignKey: "invoice_id" }),
  };
}

class User extends Model.table("users", { timestamps: false }) {}

// Keys given are checked against the tables they're columns of: a belongsTo()'s foreign key against the
// declaring model's, its owner key against the related one's; a hasOne()'s and hasMany()'s the other way round;
// a belongsToMany()'s pivot keys and columns against its pivot table.
class Checked extends Model.table("invoices") {
  readonly relations = {
    contact: this.belongsTo(() => Customer, { foreignKey: "contact_id", ownerKey: "id" }),
    lines: this.hasMany(() => Line, { foreignKey: "invoice_id", localKey: "id" }),
    // @ts-expect-error: invoices hasn't a customer_id.
    customer: this.belongsTo(() => Customer, { foreignKey: "customer_id" }),
    // @ts-expect-error: contacts hasn't a code.
    owner: this.belongsTo(() => Customer, { ownerKey: "code" }),
    // @ts-expect-error: invoice_lines hasn't a bill_id.
    items: this.hasMany(() => Line, { foreignKey: "bill_id" }),
    // @ts-expect-error: invoices hasn't a uuid.
    rows: this.hasOne(() => Line, { localKey: "uuid" }),
  };
}

class Team extends Model.table("organisations", { timestamps: false }) {
  readonly relations = {
    members: this.belongsToMany(() => User, {
      table: "organisation_user",
      foreignPivotKey: "organisation_id",
      relatedPivotKey: "user_id",
      parentKey: "id",
      relatedKey: "id",
      pivot: ["role"],
    }),
    // @ts-expect-error: organisation_user hasn't a team_id.
    staff: this.belongsToMany(() => User, { table: "organisation_user", foreignPivotKey: "team_id" }),
    // @ts-expect-error: organisation_user hasn't a joined_on.
    people: this.belongsToMany(() => User, { table: "organisation_user", pivot: ["joined_on"] }),
    // Unnamed, the pivot table can't be checked.
    guests: this.belongsToMany(() => User, { foreignPivotKey: "team_id" }),
  };
}

class Organisation extends Model.table("organisations", { timestamps: false }) {
  readonly relations = {
    members: this.belongsToMany(() => User, { table: "organisation_user", pivot: ["role"] }),
  };
}

// A pivot model (H76): `using` names it, and each related model's pivot is one of its instances.
class Membership extends Model.pivot("organisation_user") {}

class Company extends Model.table("organisations", { timestamps: false }) {
  readonly relations = {
    members: this.belongsToMany(() => User, { using: () => Membership, pivot: ["role"] }),
  };
}

export async function relations() {
  // Checked keys keep their relations typed.
  const checked = await Checked.with("contact.parent", "lines").findOrFail(4);
  same<NonNullable<typeof checked.contact>["parent"], Customer | null>(true);
  const team = await Team.with("members").findOrFail(1);
  same<typeof team.members[number]["pivot"]["role"], "owner" | "member">(true);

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

  // A pivot model: the pivot is one of its instances, and what it's written with is its attributes.
  const company = await Company.with("members").findOrFail(1);
  same<typeof company.members[number]["pivot"], Membership>(true);
  same<typeof company.members[number]["pivot"]["role"], "owner" | "member">(true);
  const pivoted = company.related("members");
  await pivoted.attach(2, { role: "member" });
  await pivoted.sync({ 2: { role: "owner" } });
  await pivoted.updateExistingPivot(2, { role: "owner" });
  // @ts-expect-error: a role the pivot model hasn't.
  await pivoted.attach(4, { role: "admin" });
  // @ts-expect-error: a column the pivot model hasn't.
  await pivoted.attach(4, { rank: 1 });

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
  // firstOrNew(), firstOrCreate() and updateOrCreate() on a query, a relation's too: the model, found by the first object.
  same<Awaited<ReturnType<typeof lines.firstOrCreate>>, Line>(true);
  same<Awaited<ReturnType<typeof lines.updateOrCreate>>, Line>(true);
  same<Awaited<ReturnType<typeof lines.firstOrNew>>, Line>(true);
  await lines.updateOrCreate({ account_id: 3 }, { amount: 500 });
  await Line.where("amount", ">", 0).firstOrCreate({ account_id: 3 });
  // @ts-expect-error: a column the lines haven't.
  await lines.firstOrCreate({ code: "x" });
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
