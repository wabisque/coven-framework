import { DB, Seeder } from "@hex-js/database";

export default class ContactSeeder extends Seeder {
  async run() {
    await DB.table("hex_m_contacts").insert([{ name: "Ama", email: "ama@example.com" }, { name: "Kofi" }]);
  }
}
