// A mail server for the tests (H21): speaks enough SMTP to be sent to — greeting, EHLO, STARTTLS, AUTH PLAIN and LOGIN,
// MAIL, RCPT, DATA, QUIT — and keeps what it was given, so a test says what went over the wire. `behave` changes what it
// does: `tls` (TLS from the first byte), `starttls`, `auth` (the methods it offers), `login` ({ username, password }),
// `refuse` (an address RCPT turns down), `greeting` (its first line), `silent` (answers nothing).
import { readFileSync } from "node:fs";
import { createServer } from "node:net";
import { createServer as createTlsServer, TLSSocket } from "node:tls";

const key = readFileSync(new URL("./key.pem", import.meta.url));
const cert = readFileSync(new URL("./cert.pem", import.meta.url));

export async function mailServer(behave = {}) {
  const received = { sessions: [], messages: [] };
  const serve = socket => {
    const session = { commands: [], secure: socket instanceof TLSSocket, user: null, from: null, to: [] };

    received.sessions.push(session);

    let current = socket;
    let buffer = "";
    let data = null;
    let auth = null;

    const say = line => current.write(`${line}\r\n`);
    const listen = connection => connection.on("data", chunk => {
      buffer += chunk.toString("latin1");

      for(;;) {
        if(data !== null) {
          const end = buffer.indexOf("\r\n.\r\n");

          if(end < 0) return;

          const body = buffer.slice(0, end).replace(/^\./gm, "");

          buffer = buffer.slice(end + 5);
          data = null;
          received.messages.push({ from: session.from, to: [...session.to], body, secure: session.secure, user: session.user });
          say("250 2.0.0 Queued");
          continue;
        }

        const end = buffer.indexOf("\r\n");

        if(end < 0) return;

        const line = buffer.slice(0, end);

        buffer = buffer.slice(end + 2);

        if(behave.silent) return;

        if(auth) {
          const step = Buffer.from(line, "base64").toString();

          if(auth.step == "user") {
            auth = { step: "password", username: step };
            say(`334 ${Buffer.from("Password:").toString("base64")}`);
          } else {
            const ok = auth.username == behave.login?.username && step == behave.login?.password;

            auth = null;

            if(ok) {
              session.user = behave.login.username;
              say("235 2.7.0 Authenticated");
            } else
              say("535 5.7.8 Authentication credentials invalid");
          }

          continue;
        }

        session.commands.push(line);

        const [verb = "", ...rest] = line.split(" ");
        const argument = rest.join(" ");

        switch(verb.toUpperCase()) {
          case "EHLO": {
            const offers = ["mail.test", "8BITMIME", ...behave.starttls && !session.secure ? ["STARTTLS"] : [], ...behave.auth && (session.secure || behave.plain) ? [`AUTH ${behave.auth.join(" ")}`] : []];

            offers.slice(0, -1).forEach(offer => say(`250-${offer}`));
            say(`250 ${offers.at(-1)}`);
            break;
          }
          case "STARTTLS": {
            say("220 2.0.0 Ready to start TLS");

            const raw = current;

            raw.removeAllListeners("data");
            current = new TLSSocket(raw, { isServer: true, key, cert });
            session.secure = true;
            buffer = "";
            listen(current);
            return;
          }
          case "AUTH": {
            const [method = "", initial] = argument.split(" ");

            if(method.toUpperCase() == "PLAIN" && initial) {
              const [, username, password] = Buffer.from(initial, "base64").toString().split("\0");
              const ok = username == behave.login?.username && password == behave.login?.password;

              if(ok) {
                session.user = username;
                say("235 2.7.0 Authenticated");
              } else
                say("535 5.7.8 Authentication credentials invalid");
            } else if(method.toUpperCase() == "LOGIN") {
              auth = { step: "user" };
              say(`334 ${Buffer.from("Username:").toString("base64")}`);
            } else
              say("504 5.5.4 Unrecognized authentication type");

            break;
          }
          case "MAIL":
            session.from = /<(.*)>/.exec(argument)?.[1] ?? null;
            say("250 2.1.0 OK");
            break;
          case "RCPT": {
            const address = /<(.*)>/.exec(argument)?.[1] ?? "";

            if(address == behave.refuse)
              say("550 5.1.1 No such user");
            else {
              session.to.push(address);
              say("250 2.1.5 OK");
            }

            break;
          }
          case "DATA":
            data = "";
            say("354 End data with <CR><LF>.<CR><LF>");
            break;
          case "QUIT":
            say("221 2.0.0 Bye");
            current.end();
            return;
          default:
            say("502 5.5.2 Command not recognised");
        }
      }
    });

    listen(socket);

    if(!behave.silent)
      say(behave.greeting ?? "220 mail.test ESMTP ready");
  };
  const server = behave.tls ? createTlsServer({ key, cert }, serve) : createServer(serve);

  await new Promise(resolve => server.listen(behave.port ?? 0, "127.0.0.1", resolve));

  return { port: server.address().port, received, close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections?.(); }) };
}
