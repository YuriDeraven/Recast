import { client } from './worker-client';
import type { Options } from './types';

const call = client(() => new Worker(new URL('./image.worker.ts', import.meta.url), { type: 'module' }));
export const convertImage = (bytes: Uint8Array, from: string, to: string, options: Options) =>
  call<Uint8Array>({ bytes, from, to, options });

/** SVG is drawn by the browser, which renders it far better than ImageMagick does. */
export async function rasterizeSvg(bytes: Uint8Array, width: number): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode().catch(() => { throw new Error('This SVG file could not be drawn.'); });
    const w = width || img.naturalWidth || 1024;
    const h = Math.round(w * ((img.naturalHeight || 1) / (img.naturalWidth || 1)));
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob>(r => canvas.toBlob(b => r(b!), 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  } finally { URL.revokeObjectURL(url); }
}
