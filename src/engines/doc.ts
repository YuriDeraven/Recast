import { client } from './worker-client';
const call = client(() => new Worker(new URL('./doc.worker.ts', import.meta.url), { type: 'module' }));
export const convertDoc = (bytes: Uint8Array, from: string, to: string) => call<Uint8Array>({ bytes, from, to });
