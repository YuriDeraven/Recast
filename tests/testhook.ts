import { convert } from '../src/convert';
import { formats, sourceFor, candidates } from '../src/formats';
import { defaults } from '../src/engines/types';
const store = new Map<string, Uint8Array>();
(window as any).T = {
  formats, candidates, sourceFor, store,
  async run(from: string, to: string, key: string, save?: string) {
    try {
      const out = await convert({ name: 'a.' + from, bytes: store.get(key)! }, sourceFor('a.' + from)!, to, defaults);
      if (save) store.set(save, out.bytes);
      return { size: out.bytes.length };
    } catch (e: any) { return { error: String(e.message).slice(0, 200) }; }
  },
};
