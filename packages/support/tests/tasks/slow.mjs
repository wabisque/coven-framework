// Busy for `ms`, as a PDF being laid out is; answers when it started and ended.
export default async function({ ms }) {
  const started = Date.now();

  while(Date.now() - started < ms)
    Math.sqrt(Math.random());

  return { started, ended: Date.now() };
}
