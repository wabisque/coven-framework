import { Command } from "@coven-js/console";

export default class Greet extends Command.signature("greet {name : Who to greet} {--Y|yell : Shout it}") {
  description = "Greet someone";

  handle() {
    const text = `Hello, ${this.argument("name")}`;
    this.info(this.option("yell") ? text.toUpperCase() : text);
  }
}
