# @coven-js/websockets

WebSockets (RFC 6455) on Node's own `net` and `crypto`, with nothing else installed. Apps install [`@coven-js/coven`](../coven/README.md), which includes this
package; most use it through [`@coven-js/broadcasting`](../broadcasting/README.md).

```ts
const sockets = new WebSocketServer({ maxPayload: 65_536, allowedOrigins: ["https://ledger.example"] });

http.on("upgrade", (request, socket, head) => {
  const connection = sockets.upgrade(request, socket, head);   // answers the handshake, or refuses it (400, 403, 426) and returns null

  if(connection)
    connection.onMessage = (text) => connection.send(text.toUpperCase());
});
```

- The handshake checks the version, the key and, if there are `allowedOrigins`, the origin.
- A `WebSocketConnection` answers pings, reassembles fragments, refuses what breaks the protocol (1002, 1003 binary, 1007 not UTF-8, 1009 too big) and
  tells `onClose(code, reason)` once, whoever closed it. `close()` asks the client to, and ends the connection if it doesn't answer; `terminate()` ends it now.
