import { Migration, Schema } from "@hex-js/database";

export default class extends Migration {
  async up() {
    await Schema.table("hex_m_invoices", (table) => {
      table.date("due_on").nullable().after("total");
      table.string("number", 30).change();
    });
  }

  async down() {
    await Schema.table("hex_m_invoices", (table) => {
      table.dropColumn("due_on");
      table.string("number", 20).change();
    });
  }
}
