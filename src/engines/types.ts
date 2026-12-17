export interface Options { quality: number; width: number; bitrate: number }
export interface Output { name: string; bytes: Uint8Array }
export type Progress = (ratio: number) => void;
export const defaults: Options = { quality: 85, width: 0, bitrate: 192 };
export const enc = (s: string) => new TextEncoder().encode(s);
export const dec = (b: Uint8Array) => new TextDecoder().decode(b);
