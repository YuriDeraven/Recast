/** Runs one request at a time in a worker; restarts the worker if it crashes. */
export function client(make: () => Worker) {
  let worker: Worker | null = null;
  let chain: Promise<unknown> = Promise.resolve();
  return <T>(msg: unknown): Promise<T> => {
    const run = () => new Promise<T>((resolve, reject) => {
      worker ??= make();
      const fail = (m: string) => { worker?.terminate(); worker = null; reject(new Error(m)); };
      const timer = setTimeout(() => fail('This file took too long to convert.'), 180_000);
      worker.onmessage = e => { clearTimeout(timer); e.data.error ? reject(new Error(e.data.error)) : resolve(e.data.result); };
      worker.onerror = e => { clearTimeout(timer); fail(e.message || 'The converter ran out of memory.'); };
      worker.postMessage(msg);
    });
    const next = chain.then(run, run);
    chain = next.catch(() => {});
    return next;
  };
}
