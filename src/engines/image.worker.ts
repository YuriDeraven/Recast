import { initializeImageMagick, ImageMagick, Magick, MagickImage, MagickImageCollection, MagickReadSettings, MagickColors, AlphaAction, MagickGeometry } from '@imagemagick/magick-wasm';
import wasm from '@imagemagick/magick-wasm/magick.wasm?url';

const ready = initializeImageMagick(new URL(wasm, self.location.href));
const alias: Record<string, string> = { jpg: 'JPEG', jfif: 'JPEG', tif: 'TIFF', dib: 'BMP', htm: 'HTML' };
const noAlpha = new Set(['jpg', 'jpeg', 'jpe', 'jfif', 'pdf', 'ps', 'eps', 'epsf', 'epsi', 'ept', 'pcl', 'pcx', 'ppm']);
const animated = new Set(['gif', 'webp', 'png', 'apng']);
const multipage = new Set(['tif', 'tiff', 'pdf']);

const formatOf = (id: string) => {
  const want = (alias[id] ?? id).toUpperCase();
  return Magick.supportedFormats.find(f => f.format.toUpperCase() === want)?.format;
};

function prepare(img: any, to: string, o: { quality: number; width: number }) {
  img.autoOrient();
  if (o.width && img.width > o.width) img.resize(o.width, 0);
  if (noAlpha.has(to)) { img.backgroundColor = MagickColors.White; img.alpha(AlphaAction.Remove); }
  if (to === 'ico' || to === 'cur') {
    img.resize(256, 256);
    const size = new MagickGeometry(256, 256);
    img.extent(size, 0 as any);
  }
  if (to === 'palm' || to === 'otb' || to === 'mono') img.resize(Math.min(img.width, 640), 0);
  img.quality = o.quality;
}

self.onmessage = async ({ data }) => {
  const { bytes, from, to, options } = data;
  try {
    await ready;
    const out = formatOf(to);
    if (!out) throw new Error(`.${to} can't be written.`);
    const inFmt = formatOf(from);
    const settings = new MagickReadSettings();
    if (inFmt) settings.format = inFmt;
    let result: Uint8Array | undefined;
    const keepFrames = (from === 'gif' || from === 'webp' || from === 'apng' || multipage.has(from)) && (animated.has(to) && to !== 'png' || multipage.has(to));
    if (keepFrames) {
      const frames = MagickImageCollection.create();
      frames.read(bytes, settings);
      if (frames.length > 1) frames.coalesce();
      for (const f of frames) prepare(f, to, options);
      frames.write(out, d => (result = d.slice()));
      frames.dispose();
    } else {
      const img = MagickImage.create();
      try { img.read(bytes, settings); } catch { img.read(bytes); }
      prepare(img, to, options);
      img.write(out, d => (result = d.slice()));
      img.dispose();
    }
    if (!result?.length) throw new Error('The converter produced an empty file.');
    self.postMessage({ result }, { transfer: [result.buffer] });
  } catch (e: any) {
    self.postMessage({ error: String(e?.message ?? e) });
  }
};
