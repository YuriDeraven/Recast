import Papa from 'papaparse';
import * as yaml from 'js-yaml';
import { XMLParser, XMLBuilder } from 'fast-xml-parser';
import * as toml from 'smol-toml';
import { dec, enc } from './types';

function parse(text: string, from: string): any {
  switch (from) {
    case 'json': return JSON.parse(text);
    case 'yaml': case 'yml': return yaml.load(text);
    case 'toml': return toml.parse(text);
    case 'xml': {
      const o = new XMLParser({ ignoreAttributes: false, ignoreDeclaration: true }).parse(text);
      return o;
    }
    case 'ndjson': case 'jsonl': return text.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
    default: return Papa.parse(text.trim(), { header: true, delimiter: from === 'tsv' ? '\t' : ',', dynamicTyping: true, skipEmptyLines: true }).data;
  }
}

/** Finds the list of records inside a parsed document, for table-shaped outputs. */
function rows(v: any): Record<string, unknown>[] {
  let x = v;
  while (x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === 1 && typeof Object.values(x)[0] === 'object') x = Object.values(x)[0];
  const list = Array.isArray(x) ? x : [x];
  return list.map(r => r && typeof r === 'object' && !(r instanceof Date)
    ? Object.fromEntries(Object.entries(r).map(([k, c]) => [k, c && typeof c === 'object' ? JSON.stringify(c) : c]))
    : { value: r });
}
const columns = (r: Record<string, unknown>[]) => [...new Set(r.flatMap(Object.keys))];
const html = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function write(v: any, to: string): string {
  switch (to) {
    case 'json': return JSON.stringify(v, null, 2);
    case 'yaml': case 'yml': return yaml.dump(v);
    case 'toml': return toml.stringify(Array.isArray(v) || typeof v !== 'object' ? { items: v } : v);
    case 'xml': {
      const single = v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && !Array.isArray(Object.values(v)[0]);
      const tree = single ? v : { root: Array.isArray(v) ? { item: v } : v };
      return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLBuilder({ ignoreAttributes: false, format: true }).build(tree);
    }
    case 'ndjson': case 'jsonl': return (Array.isArray(v) ? v : [v]).map(r => JSON.stringify(r)).join('\n') + '\n';
  }
  const r = rows(v), c = columns(r);
  if (to === 'csv' || to === 'tsv') return Papa.unparse({ fields: c, data: r.map(x => c.map(k => x[k])) }, { delimiter: to === 'tsv' ? '\t' : ',' });
  if (to === 'mdtable') {
    const cell = (s: unknown) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
    return [c, c.map(() => '---'), ...r.map(x => c.map(k => x[k]))].map(l => `| ${l.map(cell).join(' | ')} |`).join('\n') + '\n';
  }
  if (to === 'htmltable') return `<table>\n<tr>${c.map(k => `<th>${html(k)}</th>`).join('')}</tr>\n${r.map(x => `<tr>${c.map(k => `<td>${html(x[k])}</td>`).join('')}</tr>`).join('\n')}\n</table>\n`;
  const q = (s: unknown) => s == null ? 'NULL' : typeof s === 'number' ? String(s) : `'${String(s).replace(/'/g, "''")}'`;
  return r.map(x => `INSERT INTO data (${c.map(k => `"${k.replace(/"/g, '""')}"`).join(', ')}) VALUES (${c.map(k => q(x[k])).join(', ')});`).join('\n') + '\n';
}

export const convertData = (bytes: Uint8Array, from: string, to: string) => {
  const value = parse(dec(bytes), from);
  if (value == null) throw new Error('This file has no data in it.');
  return enc(write(value, to));
};
