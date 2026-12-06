import { DB, Seeder } from "@coven-js/database";

export default class ContactSeeder extends Seeder {
  async run() {
    await DB.table("coven_m_contacts").insert([{ name: "Ama", email: "ama@example.com" }, { name: "Kofi" }]);
  }
}
