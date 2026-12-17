import { createPandocInstance } from 'pandoc-wasm/core';
import wasm from 'pandoc-wasm/pandoc.wasm?url';

const ready = fetch(wasm).then(r => r.arrayBuffer()).then(createPandocInstance);
const reader: Record<string, string> = { md: 'markdown', htm: 'html', tex: 'latex', wiki: 'mediawiki', bib: 'biblatex', typ: 'typst' };
const writer: Record<string, string> = { md: 'markdown', tex: 'latex', txt: 'plain', typ: 'typst', docbook: 'docbook5', jats: 'jats' };
const binary = new Set(['docx', 'odt', 'epub', 'epub2', 'pptx']);

self.onmessage = async ({ data }) => {
  const { bytes, from, to } = data;
  try {
    const pandoc: any = await ready;
    const input = `input.${from}`;
    const output = `output.${to}`;
    const options: Record<string, unknown> = {
      from: reader[from] ?? from, to: writer[to] ?? to,
      'input-files': [input], 'output-file': output, standalone: true,
    };
    if (['html', 'html4', 'revealjs', 'slidy', 'slideous', 's5', 'dzslides'].includes(to)) options.variables = { pagetitle: 'Converted document' };
    const files: Record<string, any> = { [input]: new Blob([bytes]) };
    const res = await pandoc.convert(options, null, files);
    const made = res.files[output];
    const result = made ? new Uint8Array(await made.arrayBuffer()) : new TextEncoder().encode(res.stdout);
    if (!result.length) throw new Error(res.stderr?.trim() || 'The converter produced an empty file.');
    if (binary.has(to) && result.length < 100) throw new Error(res.stderr || 'Conversion failed.');
    self.postMessage({ result }, { transfer: [result.buffer] });
  } catch (e: any) {
    self.postMessage({ error: String(e?.message ?? e) });
  }
};
