import { Migration, Schema } from "@hex-js/database";

export default class extends Migration {
  async up() {
    await Schema.create("hex_m_contacts", (table) => {
      table.id();
      table.string("name", 100);
      table.string("email").nullable().unique();
      table.timestamps();
    });
  }

  async down() {
    await Schema.dropIfExists("hex_m_contacts");
  }
}
