import { FFmpeg } from '@ffmpeg/ffmpeg';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import type { Options, Progress } from './types';

let ffmpeg: FFmpeg | null = null;
let runs = 0;
let chain: Promise<unknown> = Promise.resolve();
const abs = (u: string) => new URL(u, location.href).href;

async function load() {
  if (ffmpeg) return ffmpeg;
  const f = new FFmpeg();
  await f.load({ coreURL: abs(coreURL), wasmURL: abs(wasmURL) });
  return (ffmpeg = f);
}
function reset() { ffmpeg?.terminate(); ffmpeg = null; }

const audioOnly: Record<string, string> = {
  mp3: '-c:a libmp3lame', wav: '-c:a pcm_s16le', aac: '-c:a aac', m4a: '-c:a aac', m4r: '-c:a aac -f ipod',
  mka: '-c:a libvorbis', oga: '-c:a libvorbis', ogg: '-c:a libvorbis', opus: '-c:a libopus -ar 48000',
  flac: '-c:a flac', aiff: '-c:a pcm_s16be', aif: '-c:a pcm_s16be -f aiff', au: '-c:a pcm_s16be',
  wma: '-c:a wmav2 -f asf', ac3: '-c:a ac3', eac3: '-c:a eac3', mp2: '-c:a mp2', caf: '-c:a pcm_s16le',
  w64: '-c:a pcm_s16le', voc: '-c:a pcm_u8', wv: '-c:a wavpack', tta: '-c:a tta',
  dts: '-c:a dca -strict -2 -ar 48000 -ac 2', alac: '-c:a alac -f ipod', adx: '-c:a adpcm_adx',
  sox: '-c:a pcm_s32le', ircam: '-c:a pcm_s16le -f ircam',
};
const lossy = new Set(['mp3', 'aac', 'm4a', 'm4r', 'opus', 'wma', 'ac3', 'eac3', 'mp2']);

function videoArgs(to: string, o: Options): string[] {
  const crf = String(Math.round(40 - (o.quality / 100) * 22));
  const width = o.width ? `'min(${o.width},iw)'` : 'iw';
  const scale = `scale=trunc(${width}/2)*2:-2`;
  const h264 = `-c:v libx264 -preset ultrafast -crf ${crf} -pix_fmt yuv420p -c:a aac`;
  const table: Record<string, string> = {
    mp4: h264, m4v: `${h264} -f mp4`, mov: h264, mkv: h264, flv: `${h264} -ar 44100`, f4v: `${h264} -f f4v`,
    ts: `${h264} -f mpegts`, '3gp': `${h264} -profile:v baseline -f 3gp`, '3g2': `${h264} -profile:v baseline -f 3g2`,
    webm: '-c:v libvpx -b:v 1M -deadline realtime -cpu-used 8 -c:a libvorbis',
    ogv: '-c:v libtheora -q:v 6 -c:a libvorbis',
    avi: '-c:v mpeg4 -q:v 5 -c:a libmp3lame',
    wmv: '-c:v wmv2 -q:v 5 -c:a wmav2 -f asf', asf: '-c:v wmv2 -q:v 5 -c:a wmav2',
    mpg: '-c:v mpeg2video -q:v 5 -r 25 -c:a mp2 -ar 44100', mpeg: '-c:v mpeg2video -q:v 5 -r 25 -c:a mp2 -ar 44100 -f mpeg',
    vob: '-c:v mpeg2video -q:v 5 -r 25 -c:a mp2 -ar 48000 -f vob',
    mxf: '-c:v mpeg2video -q:v 5 -r 25 -pix_fmt yuv422p -c:a pcm_s16le -ar 48000',
    swf: '-c:v flv1 -q:v 5 -c:a libmp3lame -ar 44100', nut: '-c:v mpeg4 -q:v 5 -c:a mp2',
  };
  return ['-vf', scale, ...table[to].split(' ')];
}

export function outputArgs(to: string, o: Options): string[] {
  if (audioOnly[to]) {
    const a = ['-vn', ...audioOnly[to].split(' ')];
    if (lossy.has(to)) a.push('-b:a', `${o.bitrate}k`);
    return a;
  }
  const w = o.width || 640;
  const small = `fps=12,scale='min(${w},iw)':-1:flags=lanczos`;
  if (to === 'gif') return ['-vf', `${small},split[a][b];[a]palettegen[p];[b][p]paletteuse`, '-loop', '0'];
  if (to === 'apng') return ['-vf', small, '-plays', '0', '-f', 'apng'];
  if (to === 'webp') return ['-vf', small, '-c:v', 'libwebp_anim', '-quality', String(o.quality), '-loop', '0', '-an'];
  if (to === 'png' || to === 'jpg') return ['-frames:v', '1', '-update', '1'];
  return videoArgs(to, o);
}

export function convertMedia(bytes: Uint8Array, from: string, to: string, o: Options, progress?: Progress) {
  const run = async () => {
    if (++runs % 10 === 0) reset(); // FFmpeg's memory grows with each run
    const f = await load();
    const input = `input.${from}`;
    const output = `output.${to === 'alac' ? 'm4a' : to}`;
    const log: string[] = [];
    const onLog = (e: { message: string }) => { log.push(e.message); if (log.length > 30) log.shift(); };
    const onProgress = (e: { progress: number }) => progress?.(Math.max(0, Math.min(1, e.progress)));
    f.on('log', onLog); f.on('progress', onProgress);
    try {
      await f.writeFile(input, bytes.slice());
      const code = await f.exec(['-i', input, ...outputArgs(to, o), '-y', output], 600_000);
      if (code !== 0) throw new Error(log.join('\n'));
      const data = (await f.readFile(output)) as Uint8Array;
      if (!data.length) throw new Error('The converter produced an empty file.');
      await f.deleteFile(input); await f.deleteFile(output);
      f.off('log', onLog); f.off('progress', onProgress);
      return data;
    } catch (e: any) {
      reset(); // a failed run can leave FFmpeg unusable
      const text = String(e?.message ?? e);
      if (/does not contain any stream/i.test(text)) throw new Error('This file has no audio track to extract.');
      throw new Error(text.split('\n').filter(l => /error|invalid|not /i.test(l)).pop() || 'This file could not be converted. It may be damaged or too large.');
    }
  };
  const next = chain.then(run, run);
  chain = next.catch(() => {});
  return next;
}
