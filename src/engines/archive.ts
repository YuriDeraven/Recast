import { unzipSync, zipSync, gunzipSync, gzipSync } from 'fflate';
import { dec, enc } from './types';
type Files = Record<string, Uint8Array>;

function untar(b: Uint8Array): Files {
  const out: Files = {};
  let long = '';
  for (let p = 0; p + 512 <= b.length && b[p];) {
    const field = (at: number, len: number) => dec(b.subarray(p + at, p + at + len)).replace(/\0.*$/s, '');
    const size = parseInt(field(124, 12).trim() || '0', 8);
    const type = field(156, 1);
    const prefix = field(345, 155);
    const name = long || (prefix ? `${prefix}/` : '') + field(0, 100);
    const data = b.subarray(p + 512, p + 512 + size);
    long = type === 'L' ? dec(data).replace(/\0.*$/s, '') : '';
    if (type === '0' || type === '') out[name] = data.slice();
    p += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

function tar(files: Files): Uint8Array {
  const blocks: Uint8Array[] = [];
  const entry = (name: string, data: Uint8Array, type: string) => {
    const h = new Uint8Array(512);
    const put = (s: string, at: number, len: number) => h.set(enc(s).subarray(0, len), at);
    const oct = (n: number, len: number) => n.toString(8).padStart(len - 1, '0');
    put(name, 0, 100); put('0000644', 100, 8); put('0000000', 108, 8); put('0000000', 116, 8);
    put(oct(data.length, 12), 124, 12); put(oct(Math.floor(Date.now() / 1000), 12), 136, 12);
    put('        ', 148, 8); put(type, 156, 1); put('ustar', 257, 6); put('00', 263, 2);
    put(oct(h.reduce((a, c) => a + c, 0), 7) + '\0 ', 148, 8);
    const body = new Uint8Array(Math.ceil(data.length / 512) * 512);
    body.set(data);
    blocks.push(h, body);
  };
  for (const [name, data] of Object.entries(files)) {
    if (enc(name).length > 100) entry('././@LongLink', enc(name + '\0'), 'L');
    entry(name, data, '0');
  }
  blocks.push(new Uint8Array(1024));
  const out = new Uint8Array(blocks.reduce((a, b) => a + b.length, 0));
  let at = 0;
  for (const b of blocks) { out.set(b, at); at += b.length; }
  return out;
}

export function unpack(bytes: Uint8Array, from: string, name: string): Files {
  if (from === 'tar') return untar(bytes);
  if (from === 'tgz' || from === 'gz') {
    const raw = gunzipSync(bytes);
    const isTar = dec(raw.subarray(257, 262)) === 'ustar';
    return from === 'tgz' || isTar ? untar(raw) : { [name.replace(/\.gz$/i, '')]: raw };
  }
  return unzipSync(bytes);
}
export const pack = (files: Files, to: string) =>
  to === 'zip' ? zipSync(files) : to === 'tar' ? tar(files) : gzipSync(tar(files));
export const convertArchive = (b: Uint8Array, from: string, to: string, name: string) => pack(unpack(b, from, name), to);
