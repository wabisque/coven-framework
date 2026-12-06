import { HttpError } from "@coven-js/http";
import type { Request } from "@coven-js/http";
import { Route } from "@coven-js/routing";
import type { ChannelAuthoriser } from "#broadcasting";
import type { Broadcaster } from "#broadcasting";
import BroadcastFake from "#broadcasting/BroadcastFake";
import BroadcastManager from "#broadcasting/BroadcastManager";
import { broadcastApplication } from "#internal/broadcasting";

// The Broadcast facade (H38), as Laravel's: the broadcasting of the app that last registered BroadcastServiceProvider.
//
//   Broadcast.channel("user.{id}", (user, id) => user.id == Number(id));   // routes/channels.ts: who may listen to `private-user.7`
//   Broadcast.routes();                                                       // POST /broadcasting/auth, where a browser asks to
//   await Broadcast.event(["private-user.7"], "InvoicePaid", { id: 4 });      // pushed by a worker
//
// and `Broadcast.fake()`, for a test.
export default class Broadcast {
  static channel(pattern: string, authorise: ChannelAuthoriser): BroadcastManager {
    return broadcastApplication().make(BroadcastManager).channel(pattern, authorise);
  }

  // `private-` and a name: the channel only those `channel()` allows may listen to.
  static private(name: string): string {
    return `private-${name}`;
  }

  // Where a browser asks to listen to a private channel (H38): `POST /broadcasting/auth` with its `socket_id` and `channel_name`, answered with a signature
  // the server accepts, if the signed-in user may listen (`channel()`), else 403; 401 for no one signed in. Through `middleware` — `auth` unless said — so a session
  // and a user are there. Call it in the routes that have the app's session (`routes/api.ts`).
  static routes(options: { middleware?: readonly string[] } = {}) {
    return Route.post("/broadcasting/auth", Broadcast.authenticate).name("broadcasting.auth").middleware(...options.middleware ?? ["auth"]);
  }

  // The handler of Broadcast.routes().
  static async authenticate(request: Request) {
    const user = await request.user();

    if(!user)
      throw new HttpError(401, "Unauthenticated.");

    const socketId = request.string("socket_id");
    const channel = request.string("channel_name");

    if(!/^\d+\.\d+$/.test(socketId))
      throw new HttpError(422, "socket_id isn't a socket's id.");

    if(!channel.startsWith("private-"))
      throw new HttpError(403, "Only a private channel needs authorising.");

    const manager = broadcastApplication().make(BroadcastManager);

    if(!await manager.authorise(user, channel))
      throw new HttpError(403, "You can't listen to that channel.");

    return { auth: manager.signature(socketId, channel) };
  }

  // Has a worker push an event to channels.
  static event(channels: readonly string[], event: string, data: unknown, socketId: string | null = null): Promise<void> {
    return broadcastApplication().make(BroadcastManager).queue(channels, event, data, socketId);
  }

  static connection(name?: string): Broadcaster {
    return broadcastApplication().make(BroadcastManager).connection(name);
  }

  // Keeps what the app broadcasts from now on instead of sending it, and gives what keeps it, to assert on.
  static fake(): BroadcastFake {
    const app = broadcastApplication();
    const fake = new BroadcastFake(app, app.make(BroadcastManager));

    app.instance(BroadcastManager, fake);

    return fake;
  }
}
