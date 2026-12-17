import excluded from './excluded.json';

export type Family = 'image' | 'video' | 'audio' | 'document' | 'data' | 'subtitle' | 'archive';
export interface Format { id: string; family: Family; read: boolean; write: boolean; engine: string; codec?: string }

export const families: { id: Family; name: string }[] = [
  { id: 'image', name: 'Images' }, { id: 'video', name: 'Video' }, { id: 'audio', name: 'Audio' },
  { id: 'document', name: 'Documents' }, { id: 'data', name: 'Data' },
  { id: 'subtitle', name: 'Subtitles' }, { id: 'archive', name: 'Archives' },
];

const list = (s: string) => s.trim().split(/\s+/);
const map = new Map<string, Format>();
function add(family: Family, engine: string, ids: string, read: boolean, write: boolean) {
  for (const id of list(ids)) map.set(id, { id, family, engine, read, write });
}

// Images (ImageMagick)
add('image', 'image', 'png jpg jpeg jpe jfif webp avif gif bmp tiff tif ico tga dds psd psb exr hdr qoi jp2 j2k j2c jpc jpm jxl pcx dcx ppm pgm pbm pnm pam pfm phm xbm xpm xv dpx cin fits fts fl32 ff sgi sun ras viff vips miff mng jng pict pct cals cal pcd pcds picon wpg sf3 dib bmp2 bmp3 png8 png24 png32', true, true);
add('image', 'image', 'pdf eps ps epsf epsi ept wbmp cur otb pal palm pdb pcl mono hrz vicar fax g3 g4 sixel uil brf ubrl isobrl', false, true);
add('image', 'image', 'heic heif 3fr arw cr2 cr3 crw dcr dng erf iiq k25 kdc mdc mef mos mrw nef nrw orf pef raf raw rw2 rwl sr2 srf srw x3f xcf dcm', true, false);
add('image', 'svg', 'svg', true, false); // no SVG output: a traced photo would not be a real vector

// Video and audio (FFmpeg)
add('video', 'media', 'mp4 m4v mov mkv webm avi flv f4v wmv asf mpg mpeg vob ts mxf 3gp 3g2 ogv swf nut apng', true, true);
add('video', 'media', 'm2ts mts divx rm rmvb dv mjpeg h264 hevc y4m ivf wtv', true, false);
add('audio', 'media', 'mp3 wav aac m4a m4r mka oga ogg opus flac aiff aif au wma ac3 eac3 mp2 caf w64 voc wv tta dts alac adx sox ircam', true, true);
add('audio', 'media', 'amr ape mpc spx ra gsm', true, false);

// Documents (Pandoc and PDF.js)
add('document', 'doc', 'md docx odt epub html tex rst org rtf ipynb pptx textile opml fb2 docbook jats typ man djot t2t muse fodt', true, true);
add('document', 'doc', 'mediawiki dokuwiki jira', true, true);
add('document', 'doc', 'htm markdown wiki latex xlsx bib ris csljson vimwiki creole tikiwiki twiki endnotexml bits mdoc', true, false);
add('document', 'doc', 'gfm commonmark asciidoc txt icml tei texinfo ms context xwiki zimwiki bbcode haddock revealjs slidy slideous s5 dzslides beamer markua vimdoc epub2 html4 docbook4 ansi', false, true);
map.set('pdf-doc', { id: 'pdf', family: 'document', engine: 'pdf', read: true, write: false });

// Data, subtitles, archives
add('data', 'data', 'json yaml yml toml xml csv tsv ndjson jsonl', true, true);
add('data', 'data', 'mdtable htmltable sql', false, true);
add('subtitle', 'subtitle', 'srt vtt ass ssa sbv lrc ttml sub', true, true);
add('archive', 'archive', 'zip tar tgz gz', true, true);
add('archive', 'archive', 'cbz jar apk ipa xpi whl vsix nupkg kmz war', true, false);

export const formats = [...map.values()];

/** Looks a format up by extension, preferring the readable entry. */
export function sourceFor(name: string): Format | undefined {
  const n = name.toLowerCase();
  if (n.endsWith('.tar.gz')) return map.get('tgz');
  const ext = n.slice(n.lastIndexOf('.') + 1);
  if (ext === 'pdf') return map.get('pdf-doc');
  const f = map.get(ext);
  return f?.read ? f : undefined;
}

const writable = (family: Family) => formats.filter(f => f.family === family && f.write);
const pick = (ids: string) => list(ids).map(id => map.get(id)!);

export function candidates(src: Format): Format[] {
  let out: Format[] = [];
  switch (src.family) {
    case 'image': out = writable('image');
      if (src.id === 'gif' || src.id === 'webp') out = out.concat(pick('mp4 webm apng'));
      break;
    case 'video': out = [...writable('video'), ...writable('audio'), ...pick('gif webp png jpg')]; break;
    case 'audio': out = writable('audio'); break;
    case 'document': out = src.engine === 'pdf' ? pick('docx odt rtf md html epub txt png jpg webp tiff') : writable('document'); break;
    case 'data': out = writable('data'); break;
    case 'subtitle': out = [...writable('subtitle'), map.get('txt')!]; break;
    case 'archive': out = pick('zip tar tgz'); break;
  }
  return out.filter(f => f.id !== src.id);
}

const bad = new Set<string>(excluded as string[]);
/** Conversions that failed the browser test run are removed from the menu. */
export const targetsFor = (src: Format) => candidates(src).filter(t => !bad.has(`${src.id}>${t.id}`));

export const extensionFor = (id: string) =>
  ({ mdtable: 'md', htmltable: 'html', docbook: 'xml', docbook4: 'xml', jats: 'xml', tgz: 'tar.gz',
     alac: 'm4a', mediawiki: 'wiki', gfm: 'md', commonmark: 'md', revealjs: 'html', slidy: 'html',
     slideous: 'html', s5: 'html', dzslides: 'html', beamer: 'tex', html4: 'html', epub2: 'epub' } as Record<string, string>)[id] ?? id;

/** Readable by the engine, but we had no sample file to test them with. */
export const untested = new Set(list('3fr arw cr2 cr3 crw dcr dng erf iiq k25 kdc mdc mef mos mrw nef nrw orf pef raf raw rw2 rwl sr2 srf srw x3f xcf dcm amr ape mpc rmvb dv'));
