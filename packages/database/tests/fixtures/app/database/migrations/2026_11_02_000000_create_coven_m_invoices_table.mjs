import { Migration, Schema } from "@coven-js/database";

export default class extends Migration {
  async up() {
    await Schema.create("coven_m_invoices", (table) => {
      table.id();
      table.string("number", 20).unique();
      table.foreignId("contact_id").constrained("coven_m_contacts").cascadeOnDelete();
      table.enum("status", ["draft", "sent", "paid"]).default("draft");
      table.bigInteger("total");
      table.decimal("rate", 8, 4).nullable();
      table.json("meta").nullable();
      table.timestamp("issued_at").useCurrent();
      table.index(["status", "issued_at"]);
    });
  }

  async down() {
    await Schema.dropIfExists("coven_m_invoices");
  }
}
