import { extensionFor, type Format } from './formats';
import type { Options, Output, Progress } from './engines/types';
import { enc } from './engines/types';

/** Each engine is downloaded only the first time a file needs it. */
export async function convert(file: { name: string; bytes: Uint8Array }, src: Format, to: string, options: Options, progress?: Progress): Promise<Output> {
  const { bytes } = file;
  const stem = file.name.replace(/\.tar\.gz$/i, '').replace(/\.[^.]+$/, '');
  const name = `${stem}.${extensionFor(to)}`;
  const done = (b: Uint8Array, n = name) => ({ name: n, bytes: b });
  const image = () => import('./engines/image');

  if (src.engine === 'pdf') {
    const pdf = await import('./engines/pdf');
    if (to === 'txt') return done(enc(await pdf.pdfText(bytes)));
    if (['docx', 'odt', 'rtf', 'md', 'html', 'epub'].includes(to)) {
      const html = enc(await pdf.pdfHtml(bytes));
      if (to === 'html') return done(html);
      return done(await (await import('./engines/doc')).convertDoc(html, 'html', to));
    }
    const pages = await pdf.pdfPages(bytes, options.width);
    const { convertImage } = await image();
    const made: Uint8Array[] = [];
    for (const [i, p] of pages.entries()) {
      made.push(to === 'png' ? p : await convertImage(p, 'png', to, { ...options, width: 0 }));
      progress?.((i + 1) / pages.length);
    }
    if (made.length === 1) return done(made[0]);
    const { pack } = await import('./engines/archive');
    return done(pack(Object.fromEntries(made.map((b, i) => [`${stem}-page-${i + 1}.${to}`, b])), 'zip'), `${stem}-pages.zip`);
  }

  // Animated images and video targets go through FFmpeg.
  const toVideo = src.family === 'image' && ['mp4', 'webm', 'apng'].includes(to);
  if (src.engine === 'media' || toVideo) {
    const { convertMedia } = await import('./engines/media');
    return done(await convertMedia(bytes, src.id, to, options, progress));
  }

  if (src.engine === 'svg') {
    const m = await image();
    const png = await m.rasterizeSvg(bytes, options.width);
    return done(to === 'png' ? png : await m.convertImage(png, 'png', to, { ...options, width: 0 }));
  }
  if (src.engine === 'image') return done(await (await image()).convertImage(bytes, src.id, to, options));
  if (src.engine === 'doc') return done(await (await import('./engines/doc')).convertDoc(bytes, src.id, to));
  if (src.engine === 'data') return done((await import('./engines/data')).convertData(bytes, src.id, to));
  if (src.engine === 'subtitle') return done((await import('./engines/subtitle')).convertSubtitle(bytes, src.id, to));
  return done((await import('./engines/archive')).convertArchive(bytes, src.id, to, file.name));
}
