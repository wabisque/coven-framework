// The service container (H1): bindings by class or key, made each time, once, once per scope, or bound as
// they are; scopes over a container; and what it says when it can't make something.
import { check } from "@coven-js/suite/check";

const { bindingKey, Container, ContainerError } = await import("@coven-js/container");

const failure = run => {
  try {
    run();
    return null;
  } catch(error) {
    return error;
  }
};

class Transport {}
class Mailer {
  constructor(transport) {
    this.transport = transport;
  }
}

// ---------- Binding and making ----------
let container = new Container();
let made = 0;

container.bind(Transport, () => (made++, new Transport()));
container.singleton(Mailer, app => new Mailer(app.make(Transport)));

const first = container.make(Mailer), second = container.make(Mailer);
check("bind(): made each time it's asked for", container.make(Transport) != container.make(Transport) && made == 3, made);
check("singleton(): made once, its factory given the container to make what it needs", first === second && first.transport instanceof Transport);

const CONFIG = bindingKey("config");
const OTHER = bindingKey("config");
container.instance(CONFIG, { debug: true });
check("instance(): bound as it is, by a key", container.make(CONFIG).debug === true);
check("…two keys are two bindings, whatever their descriptions", !container.has(OTHER) && container.has(CONFIG));
check("has(): whether anything is bound to it", container.has(Mailer) && !container.has(class Missing {}));

// An abstract class bound to one that extends it.
class Cache {}
class MemoryCache extends Cache {}
container.singleton(Cache, () => new MemoryCache());
check("a class bound to one that extends it", container.make(Cache) instanceof MemoryCache);

// ---------- Binding again ----------
const before = container.make(Mailer);
const fake = { transport: null, fake: true };
container.instance(Mailer, fake);
check("binding a key again replaces its binding, and what was made from the old one: a test swaps it", container.make(Mailer) === fake && before !== fake);
container.singleton(Mailer, () => new Mailer(null));
check("…and back to a factory, made afresh", container.make(Mailer) instanceof Mailer && container.make(Mailer) !== before);

// ---------- Scopes ----------
container = new Container();
class Request {}
class User {
  constructor(request) {
    this.request = request;
  }
}
class Clock {}
container.singleton(Clock, () => new Clock());
container.scoped(User, app => new User(app.make(Request)));

const one = container.scope(), two = container.scope();
const requestOne = new Request();
one.instance(Request, requestOne);
two.instance(Request, new Request());

check("scoped(): made once per scope", one.make(User) === one.make(User) && one.make(User) !== two.make(User));
check("…by the scope, so it gets what the scope has bound (the request it's for)", one.make(User).request === requestOne);
check("…a scope's own bindings aren't its parent's, or another scope's", !container.has(Request) && one.make(Request) !== two.make(Request));
check("a singleton is kept by the container it's bound in: every scope gets the same", one.make(Clock) === two.make(Clock) && one.make(Clock) === container.make(Clock));
check("a scope binds over its parent, for itself", (one.instance(Clock, "a clock of its own"), one.make(Clock) == "a clock of its own" && two.make(Clock) instanceof Clock));
check("a scope of a scope reads both", one.scope().make(User) !== one.make(User) && one.scope().make(Request) === requestOne);

// ---------- What it can't make ----------
let error = failure(() => container.make(Request));
check("nothing bound: a ContainerError, naming the class", error instanceof ContainerError && error.message == "Nothing is bound to Request.", error?.message);
error = failure(() => container.make(bindingKey("mailer.transport")));
check("…or the key, by its description", error?.message == "Nothing is bound to mailer.transport.", error?.message);
error = failure(() => container.make(User));
check("a scoped binding outside a scope", error instanceof ContainerError && error.message == "User is scoped, so it's made in a scope (from scope()), not here.", error?.message);

class Session {}
container.singleton(Session, app => ({ user: app.make(User) }));
error = failure(() => one.make(Session));
check("…so a singleton can't hold on to a scope's values: it's made by the container it's bound in", error?.message == "User is scoped, so it's made in a scope (from scope()), not here.", error?.message);

class A {}
class B {}
class C {}
container.bind(A, app => app.make(B));
container.bind(B, app => app.make(C));
container.singleton(C, app => app.make(B));
error = failure(() => container.make(A));
check("a binding that needs itself: the cycle, from where it starts", error instanceof ContainerError && error.message == "B needs itself to be made: B → C → B.", error?.message);
check("…and nothing is left half made: the next make() starts afresh", failure(() => container.make(C))?.message == "C needs itself to be made: C → B → C.");

const failing = new Container();
failing.bind(A, () => {
  throw new Error("no connection");
});
failing.bind(B, app => app.make(A));
check("a factory's own error passes through as it is", failure(() => failing.make(B))?.message == "no connection" && failure(() => failing.make(B))?.message == "no connection");
