import { dec, enc } from './types';
interface Cue { start: number; end: number; text: string }

const secs = (t: string) => t.trim().replace(',', '.').split(':').reduce((a, p) => a * 60 + parseFloat(p), 0);
const stamp = (s: number, sep: string, digits = 3, pad = 2) => {
  const unit = 10 ** digits, total = Math.round(s * unit);
  const whole = Math.floor(total / unit);
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(Math.floor(whole / 3600), pad)}:${p(Math.floor(whole / 60) % 60)}:${p(whole % 60)}${sep}${p(total % unit, digits)}`;
};

export function parseCues(text: string, from: string): Cue[] {
  const t = text.replace(/^\uFEFF/, '').replace(/\r/g, '');
  let cues: Cue[] = [];
  if (from === 'ass' || from === 'ssa') {
    cues = t.split('\n').filter(l => l.startsWith('Dialogue:')).map(l => {
      const p = l.slice(9).split(',');
      return { start: secs(p[1]), end: secs(p[2]), text: p.slice(9).join(',').replace(/\{[^}]*\}/g, '').replace(/\\N/gi, '\n') };
    });
  } else if (from === 'lrc') {
    const m = [...t.matchAll(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/gm)].map(x => ({ start: +x[1] * 60 + +x[2], end: 0, text: x[3].trim() }));
    cues = m.map((c, i) => ({ ...c, end: m[i + 1]?.start ?? c.start + 4 })).filter(c => c.text);
  } else if (from === 'ttml') {
    const doc = new DOMParser().parseFromString(t, 'application/xml');
    cues = [...doc.getElementsByTagName('p')].map(p => {
      p.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
      return { start: secs(p.getAttribute('begin') ?? '0'), end: secs(p.getAttribute('end') ?? '0'), text: (p.textContent ?? '').trim() };
    });
  } else {
    for (const block of t.split(/\n\s*\n/)) {
      const lines = block.split('\n');
      const i = lines.findIndex(l => /\d:\d\d[.,]\d+\s*(-->|,)\s*\d/.test(l));
      if (i < 0) continue;
      const [a, b] = lines[i].includes('-->') ? lines[i].split('-->') : lines[i].split(/,(?=\d+:)/);
      cues.push({ start: secs(a), end: secs(b.trim().split(/\s/)[0]), text: lines.slice(i + 1).join('\n').trim() });
    }
  }
  if (!cues.length) throw new Error('No subtitle lines were found in this file.');
  return cues;
}

export function writeCues(c: Cue[], to: string): string {
  const xml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br/>');
  switch (to) {
    case 'srt': case 'sub': return c.map((x, i) => `${i + 1}\n${stamp(x.start, ',')} --> ${stamp(x.end, ',')}\n${x.text}\n`).join('\n');
    case 'vtt': return 'WEBVTT\n\n' + c.map(x => `${stamp(x.start, '.')} --> ${stamp(x.end, '.')}\n${x.text}\n`).join('\n');
    case 'sbv': return c.map(x => `${stamp(x.start, '.', 3, 1)},${stamp(x.end, '.', 3, 1)}\n${x.text}\n`).join('\n');
    case 'lrc': return c.map(x => `[${String(Math.floor(x.start / 60)).padStart(2, '0')}:${(x.start % 60).toFixed(2).padStart(5, '0')}]${x.text.replace(/\n/g, ' ')}`).join('\n') + '\n';
    case 'ttml': return `<?xml version="1.0" encoding="UTF-8"?>\n<tt xmlns="http://www.w3.org/ns/ttml"><body><div>\n${c.map(x => `<p begin="${stamp(x.start, '.')}" end="${stamp(x.end, '.')}">${xml(x.text)}</p>`).join('\n')}\n</div></body></tt>\n`;
    case 'ass': case 'ssa': return '[Script Info]\nScriptType: v4.00+\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour\nStyle: Default,Arial,20,&H00FFFFFF\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n' +
      c.map(x => `Dialogue: 0,${stamp(x.start, '.', 2, 1)},${stamp(x.end, '.', 2, 1)},Default,,0,0,0,,${x.text.replace(/\n/g, '\\N')}`).join('\n') + '\n';
    default: return c.map(x => x.text).join('\n') + '\n';
  }
}
export const convertSubtitle = (b: Uint8Array, from: string, to: string) => enc(writeCues(parseCues(dec(b), from), to));
