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
