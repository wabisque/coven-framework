import { Migration, Schema } from "@coven-js/database";

export default class extends Migration {
  async up() {
    await Schema.create("coven_m_contacts", (table) => {
      table.id();
      table.string("name", 100);
      table.string("email").nullable().unique();
      table.timestamps();
    });
  }

  async down() {
    await Schema.dropIfExists("coven_m_contacts");
  }
}
