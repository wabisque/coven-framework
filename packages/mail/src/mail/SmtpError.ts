// What went wrong sending by SMTP: the server's answer (`code`, 4xx for a failure that may pass, 5xx for one that
// won't) or none, for a connection that failed or took too long.
export default class SmtpError extends Error {
  readonly code: number | null;

  constructor(message: string, code: number | null = null, options?: ErrorOptions) {
    super(message, options);

    this.code = code;
  }

  // Whether trying again later may work: the server said so (4xx), or never answered.
  get temporary(): boolean {
    return this.code === null || this.code < 500;
  }
}
