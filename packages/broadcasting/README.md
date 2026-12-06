# @coven-js/broadcasting

Broadcasting, as Laravel's: what happens in the app is pushed to the pages that are open, over a WebSocket server of Coven's own. Apps install
[`@coven-js/coven`](../coven/README.md), which includes this package.

```ts
// routes/channels.ts: who may listen to which private channel
export default function(broadcast: BroadcastManager) {
  broadcast.channel("user.{id}", (user: User, id) => String(user.id) === id);
}

// routes/api.ts: where a page asks to listen
Broadcast.routes();                                  // POST /broadcasting/auth

// anywhere: pushed through the queue, to everyone listening
await Broadcast.event(["private-user.7"], "InvoicePaid", { id: 4 });
```

- `coven websockets:start` is the server, a process of its own; pages connect to it at `/ws`. `BROADCAST_CONNECTION` (the default connection, `null` until it
  says otherwise) is `websockets`, `log`, `array` or `null`.
- An event class with `broadcastOn()` is pushed whenever it's dispatched; a notification by `broadcast` is pushed to its notifiable.
- `Broadcast.fake()` keeps what's pushed and asserts on it: `assertBroadcast("InvoicePaid")`, `assertBroadcastOn("private-user.7")`.

See [Broadcasting](../coven/README.md#broadcasting) for more.
