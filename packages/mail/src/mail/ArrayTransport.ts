import type { MailTransport, Message } from "#mail";

// Keeps what's sent (the "array" transport, H21), as Laravel's ArrayTransport: for tests, which read `messages`.
export default class ArrayTransport implements MailTransport {
  readonly messages: Message[] = [];

  async send(message: Message): Promise<void> {
    this.messages.push(message);
  }

  flush(): void {
    this.messages.length = 0;
  }
}
