import * as pdfjs from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjs.GlobalWorkerOptions.workerSrc = worker;

export async function pdfText(bytes: Uint8Array): Promise<string> {
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const pages: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    pages.push(content.items.map((i: any) => i.str + (i.hasEOL ? '\n' : '')).join(''));
  }
  const text = pages.join('\n\n').trim();
  if (!text) throw new Error('This PDF has no selectable text. It may be a scan.');
  return text;
}

export async function pdfPages(bytes: Uint8Array, width: number): Promise<Uint8Array[]> {
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const out: Uint8Array[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, 200); n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width ? width / base.width : 2 });
    const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(viewport.width), height: Math.ceil(viewport.height) });
    await page.render({ canvas, viewport }).promise;
    const blob = await new Promise<Blob>(r => canvas.toBlob(b => r(b!), 'image/png'));
    out.push(new Uint8Array(await blob.arrayBuffer()));
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Rebuilds headings, paragraphs and bullet lists from the PDF's text positions. */
export async function pdfHtml(bytes: Uint8Array): Promise<string> {
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const lines: { text: string; size: number; gap: number; page: number }[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    let text = '', size = 0, y = 0, lastY: number | null = null;
    const end = () => {
      if (text.trim()) {
        lines.push({ text: text.replace(/\s+/g, ' ').trim(), size: Math.round(size * 2) / 2, gap: lastY === null ? 0 : lastY - y, page: n });
        lastY = y;
      }
      text = ''; size = 0;
    };
    for (const i of content.items as any[]) {
      if (!('str' in i)) continue;
      if (text && i.str.trim() && Math.abs(i.transform[5] - y) > (size || 10) * 0.5) end();
      if (i.str.trim()) { y = i.transform[5]; size = Math.max(size, Math.hypot(i.transform[2], i.transform[3])); }
      text += i.str;
      if (i.hasEOL) end();
    }
    end();
  }
  if (!lines.length) throw new Error('This PDF has no selectable text. It may be a scan.');

  // The size that covers the most characters is the body text.
  const weight = new Map<number, number>();
  for (const l of lines) weight.set(l.size, (weight.get(l.size) ?? 0) + l.text.length);
  const body = [...weight].sort((a, b) => b[1] - a[1])[0][0];

  const blocks: { tag: string; text: string; size: number; page: number }[] = [];
  for (const l of lines) {
    const bullet = /^[•●▪‣◦*-]\s+/.test(l.text);
    const tag = l.size >= body * 1.5 ? 'h1' : l.size >= body * 1.15 ? 'h2' : bullet ? 'li' : 'p';
    const text = tag === 'li' ? l.text.replace(/^\S\s+/, '') : l.text;
    const prev = blocks[blocks.length - 1];
    const continues = prev && prev.size === l.size && prev.page === l.page && l.gap > 0 && l.gap < l.size * 1.7 && !bullet && (tag === prev.tag || (prev.tag === 'li' && tag === 'p'));
    if (continues) prev.text = /[a-z]-$/.test(prev.text) ? prev.text.slice(0, -1) + text : `${prev.text} ${text}`;
    else blocks.push({ tag, text, size: l.size, page: l.page });
  }
  let html = '', inList = false;
  for (const b of blocks) {
    if ((b.tag === 'li') !== inList) { html += inList ? '</ul>\n' : '<ul>\n'; inList = !inList; }
    html += `<${b.tag}>${esc(b.text)}</${b.tag}>\n`;
  }
  return `<!doctype html><meta charset="utf-8">\n${html}${inList ? '</ul>\n' : ''}`;
}
