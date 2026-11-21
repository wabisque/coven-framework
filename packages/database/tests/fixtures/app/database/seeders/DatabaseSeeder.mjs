import { Seeder } from "@hex-js/database";
import ContactSeeder from "./ContactSeeder.mjs";

export default class DatabaseSeeder extends Seeder {
  async run() {
    await this.call(ContactSeeder);
  }
}
