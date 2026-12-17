import './style.css';
import { formats, families, sourceFor, targetsFor, untested, type Format, type Family } from './formats';
import { convert } from './convert';
import { defaults, type Output } from './engines/types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag); Object.assign(n, props); n.append(...kids); return n;
}
const labels: Record<string, string> = { mdtable: 'Markdown table', htmltable: 'HTML table', tgz: 'TAR.GZ' };
const label = (id: string) => labels[id] ?? id.toUpperCase();
const size = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;
const popular: Record<Family, string[]> = {
  image: ['png', 'jpg', 'webp', 'avif', 'pdf'], video: ['mp4', 'mp3', 'gif', 'webm'], audio: ['mp3', 'wav', 'm4a', 'flac'],
  document: ['docx', 'md', 'html', 'txt', 'png'], data: ['json', 'csv', 'yaml'], subtitle: ['srt', 'vtt', 'txt'], archive: ['zip', 'tgz', 'tar'],
};

interface Item { file: File; src: Format; to: string; out?: Output; error?: string; busy?: boolean; progress?: number; row: HTMLLIElement }
let items: Item[] = [];
let running = false;
const preset = document.body.dataset.to;

function download(name: string, bytes: Uint8Array) {
  const a = el('a', { href: URL.createObjectURL(new Blob([bytes as BlobPart])), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

function select(ids: string[], family: Family, current: string) {
  const s = el('select');
  const top = popular[family].filter(i => ids.includes(i));
  const group = (name: string, list: string[]) => el('optgroup', { label: name }, ...list.map(i => el('option', { value: i }, label(i))));
  if (top.length) s.append(group('Popular', top));
  s.append(group('All formats', ids.filter(i => !top.includes(i)).sort()));
  s.value = current;
  return s;
}

function draw(it: Item) {
  const ids = targetsFor(it.src).map(t => t.id);
  const sel = select(ids, it.src.family, it.to);
  sel.ariaLabel = `Convert ${it.file.name} to`;
  sel.disabled = !!it.busy;
  sel.onchange = () => { it.to = sel.value; it.out = it.error = undefined; draw(it); refresh(); };
  const info = el('div', {}, el('div', { className: 'name', title: it.file.name }, it.file.name));
  if (it.busy) info.append(it.progress ? el('progress', { value: it.progress, max: 1 }) : el('progress'), el('div', { className: 'status' }, 'Converting. The first one also downloads the converter.'));
  else if (it.error) info.append(el('div', { className: 'status error' }, it.error));
  else info.append(el('div', { className: 'status' }, it.out ? `Done: ${size(it.file.size)} became ${size(it.out.bytes.length)}` : size(it.file.size)));
  const actions = el('div', { className: 'actions' }, sel);
  if (it.out) actions.append(el('button', { className: 'button', onclick: () => download(it.out!.name, it.out!.bytes) }, 'Download'));
  actions.append(el('button', { className: 'x', ariaLabel: `Remove ${it.file.name}`, disabled: !!it.busy, onclick: () => { items = items.filter(x => x !== it); it.row.remove(); refresh(); } }, '×'));
  const chip = el('div', { className: 'chip' }, it.src.id.toUpperCase());
  chip.style.setProperty('--c', `var(--${it.src.family})`);
  it.row.replaceChildren(chip, info, actions);
}

function refresh() {
  $('queue').hidden = !items.length;
  document.querySelector('.stage')!.classList.toggle('busy', !!items.length);
  const sets = items.map(i => targetsFor(i.src).map(t => t.id));
  const common = sets.length ? sets.reduce((a, b) => a.filter(x => b.includes(x))) : [];
  const all = $<HTMLSelectElement>('all');
  const current = items.every(i => i.to === items[0]?.to) ? items[0]?.to : '';
  const built = items.length ? select(common, items[0].src.family, current && common.includes(current) ? current : '') : el('select');
  built.prepend(el('option', { value: '', hidden: true }, common.length ? 'Choose format' : 'Mixed file types'));
  if (!current || !common.includes(current)) built.value = '';
  all.replaceChildren(...built.childNodes); all.value = built.value; all.disabled = !common.length;
  $('zip').hidden = items.filter(i => i.out).length < 2;
  $('merge').hidden = items.length < 2 || !items.every(i => i.src.family === 'image');
  $<HTMLButtonElement>('go').disabled = running || !items.some(i => !i.out);
}

function addFiles(list: Iterable<File>) {
  const rejected: string[] = [];
  for (const file of list) {
    const src = sourceFor(file.name);
    const targets = src ? targetsFor(src).map(t => t.id) : [];
    if (!src || !targets.length) { rejected.push(file.name); continue; }
    const to = [preset, ...popular[src.family], targets[0]].find(t => t && t !== src.id && targets.includes(t))!;
    const it: Item = { file, src, to, row: el('li') };
    items.push(it); $('files').append(it.row); draw(it);
  }
  $('notice').textContent = rejected.length ? `Can't convert ${rejected.join(', ')}. The list below shows every supported format.` : '';
  refresh();
}

const options = () => ({ ...defaults, quality: +$<HTMLInputElement>('quality').value, width: Math.max(0, +$<HTMLInputElement>('width').value || 0), bitrate: +$<HTMLSelectElement>('bitrate').value });
const read = async (f: File) => new Uint8Array(await f.arrayBuffer());

$('go').onclick = async () => {
  running = true; refresh();
  for (const it of [...items]) {
    if (it.out || !items.includes(it)) continue;
    it.busy = true; it.error = undefined; draw(it);
    try {
      const to = it.to;
      it.out = await convert({ name: it.file.name, bytes: await read(it.file) }, it.src, to, options(), r => { it.progress = r; const p = it.row.querySelector('progress'); if (p) p.value = r; });
    } catch (e: any) {
      it.error = navigator.onLine ? String(e?.message ?? e).slice(0, 220) : 'The converter could not download. Check your connection and try again.';
    }
    it.busy = false; it.progress = 0; draw(it); refresh();
  }
  running = false; refresh();
};
$('all').onchange = e => { const to = (e.target as HTMLSelectElement).value; for (const it of items) { if (it.busy) continue; it.to = to; it.out = it.error = undefined; draw(it); } refresh(); };
$('clear').onclick = () => { if (running) return; items = []; $('files').replaceChildren(); $('notice').textContent = ''; refresh(); };
$('zip').onclick = async () => {
  const { pack } = await import('./engines/archive');
  const files: Record<string, Uint8Array> = {};
  for (const { out } of items) if (out) { let n = out.name; for (let i = 2; files[n]; i++) n = out.name.replace(/(\.[^.]*)?$/, `-${i}$1`); files[n] = out.bytes; }
  download('recast-files.zip', pack(files, 'zip'));
};
$('merge').onclick = async () => {
  const b = $<HTMLButtonElement>('merge'); b.disabled = true;
  try {
    const { PDFDocument } = await import('pdf-lib');
    const pdf = await PDFDocument.create();
    for (const it of items) {
      const file = { name: it.file.name, bytes: await read(it.file) };
      const bytes = it.src.id === 'png' ? file.bytes : (await convert(file, it.src, 'png', options())).bytes;
      const img = await pdf.embedPng(bytes);
      pdf.addPage([img.width, img.height]).drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
    }
    download('recast-combined.pdf', await pdf.save());
  } catch (e: any) { $('notice').textContent = `Couldn't combine these images: ${e.message}`; }
  b.disabled = false;
};
$<HTMLInputElement>('quality').oninput = e => ($('qv').textContent = (e.target as HTMLInputElement).value);
for (const id of ['quality', 'width', 'bitrate']) $(id).addEventListener('change', () => { for (const it of items) if (!it.busy) { it.out = undefined; draw(it); } refresh(); });

const picker = $<HTMLInputElement>('picker');
picker.onchange = () => { addFiles(picker.files!); picker.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); addFiles(e.dataTransfer?.files ?? []); });
addEventListener('paste', e => addFiles(e.clipboardData?.files ?? []));

// Format board
const readable = formats.filter(f => f.read && targetsFor(f).length);
const pairs = readable.filter(f => !untested.has(f.id)).reduce((n, f) => n + targetsFor(f).length, 0);
const unique = new Set(formats.map(f => f.id)).size;
$('count').textContent = `${unique} file types and ${pairs.toLocaleString('en')} conversions.`;
function show(f: Format, button: HTMLButtonElement) {
  document.querySelectorAll('.tile[aria-pressed=true]').forEach(t => t.setAttribute('aria-pressed', 'false'));
  button.setAttribute('aria-pressed', 'true');
  const targets = targetsFor(f).map(t => t.id).sort();
  const box = $('result');
  box.style.setProperty('--c', `var(--${f.family})`);
  box.replaceChildren(
    el('h3', {}, `${label(f.id)} converts to ${targets.length} ${targets.length === 1 ? 'format' : 'formats'}`),
    el('ul', {}, ...targets.map(t => el('li', {}, label(t)))),
    ...(untested.has(f.id) ? [el('p', {}, `We haven't been able to test ${label(f.id)} files yet, so results may vary.`)] : []),
    el('button', { className: 'button', onclick: () => picker.click() }, `Choose ${label(f.id)} files`),
  );
}
function board(query = '') {
  $('tiles').replaceChildren(...families.flatMap(fam => {
    const list = readable.filter(f => f.family === fam.id && f.id.includes(query));
    if (!list.length) return [];
    const group = el('div', { className: 'group' }, el('h3', {}, fam.name), el('div', { className: 'tiles' }, ...list.map(f => {
      const b = el('button', { className: 'tile', type: 'button' }, label(f.id));
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => show(f, b);
      return b;
    })));
    group.style.setProperty('--c', `var(--${fam.id})`);
    return [group];
  }));
  if (!$('tiles').childElementCount) $('tiles').append(el('p', {}, `No format matches “${query}”.`));
}
$<HTMLInputElement>('search').oninput = e => board((e.target as HTMLInputElement).value.trim().toLowerCase().replace(/^\./, ''));
board();
refresh();

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
