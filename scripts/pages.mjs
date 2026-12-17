// Creates one search-friendly page per popular conversion, e.g. /png-to-webp
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import content from './content.mjs';
const pairs = `png-jpg jpg-png png-webp jpg-webp webp-png webp-jpg heic-jpg heic-png svg-png avif-jpg jpg-pdf png-pdf gif-mp4 png-ico
mp4-mp3 mp4-gif mov-mp4 mkv-mp4 webm-mp4 avi-mp4 wav-mp3 m4a-mp3 flac-mp3 ogg-mp3
docx-md md-docx md-html docx-html html-docx docx-txt epub-txt odt-docx pdf-docx pdf-jpg pdf-png pdf-txt
csv-json json-csv json-yaml yaml-json xml-json srt-vtt vtt-srt zip-tgz`.split(/\s+/);
const links = pairs.map(p => { const [a, b] = p.split('-'); return `<a href="/${a}-to-${b}">${a.toUpperCase()} to ${b.toUpperCase()}</a>`; });
const html = readFileSync('dist/index.html', 'utf8').replace('<!--conversions-->', links.join(''));
writeFileSync('dist/index.html', html);
for (const pair of pairs) {
  const [from, to] = pair.split('-');
  const name = `${from.toUpperCase()} to ${to.toUpperCase()}`;
  const page = html
    .replace(/<title>.*<\/title>/, `<title>Convert ${name} free and privately | Recast</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1Convert ${name} in your browser. Free, no sign-up, batch conversion, and your files are never uploaded.`)
    .replace(/(<h1 id="headline">)[^<]*/, `$1Convert ${name}`)
    .replace('<body>', `<body data-to="${to}">`);
  mkdirSync(`dist/${from}-to-${to}`, { recursive: true });
  writeFileSync(`dist/${from}-to-${to}/index.html`, page);
}
console.log(`${pairs.length} conversion pages written`);

// Standalone pages share the header and footer but load no converter code.
const shell = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link rel="modulepreload"[^>]*>/g, '');
const render = (title, description, body) => shell
  .replace(/<title>.*<\/title>/, `<title>${title} | Recast</title>`)
  .replace(/(<meta name="description" content=")[^"]*/, `$1${description}`)
  .replace(/<main>[\s\S]*<\/main>/, () => `<main><article class="prose page">${body}</article></main>`);
for (const [slug, [title, description, body]] of Object.entries(content)) {
  mkdirSync(`dist/${slug}`, { recursive: true });
  writeFileSync(`dist/${slug}/index.html`, render(title, description, body));
}
writeFileSync('dist/404.html', render('Page not found', 'This page does not exist.',
  '<h1>Page not found</h1><p>The address may be mistyped, or the page has moved.</p><p><a class="button" href="/">Go to the converter</a></p>'));

// Vercel supplies the live domain at build time; a sitemap needs full addresses.
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
let robots = 'User-agent: *\nAllow: /\n';
if (domain) {
  const urls = ['', ...Object.keys(content), ...pairs.map(p => p.replace('-', '-to-'))];
  writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>https://${domain}/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  robots += `Sitemap: https://${domain}/sitemap.xml\n`;
}
writeFileSync('dist/robots.txt', robots);
