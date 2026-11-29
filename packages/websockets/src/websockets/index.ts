export { default as WebSocketConnection } from "#websockets/WebSocketConnection";
export { default as WebSocketServer } from "#websockets/WebSocketServer";

// How a WebSocketServer is set up (H38): the largest message it takes, in bytes; the origins a browser may connect from — none listed, any; and
// whether to let a connection in at all, asked with the request that asks (its headers, cookies and address), which may say no.
export interface WebSocketServerOptions {
  readonly maxPayload?: number;
  readonly allowedOrigins?: readonly string[];
  readonly accept?: (request: import("node:http").IncomingMessage) => boolean;
}
