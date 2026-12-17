// Text of the standalone pages. Edit here, then run `npm run build`.
const portfolio = 'https://yurideraven.github.io/';
const whatsapp = 'https://wa.me/2348164655997';
const linkedin = 'https://www.linkedin.com/in/yuri-olorunfemi-35b684173/';
const github = 'https://github.com/YuriDeraven';
const link = (href, text, cls = '') => `<a ${cls && `class="${cls}" `}href="${href}" target="_blank" rel="noopener">${text}</a>`;
const contacts = [link(whatsapp, 'Message on WhatsApp', 'button'), link(linkedin, 'Connect on LinkedIn', 'button'), link(github, 'Visit GitHub', 'button')].join('');

export default {
  about: ['About', 'Who built Recast and why.', `
<img class="portrait" src="/creator.webp" alt="Yuri Olorunfemi" width="220" height="220">
<h1>Hi, I'm Yuri Olorunfemi</h1>
<p>I'm a full-stack developer and digital strategist based in Abuja, Nigeria. I build production-grade web applications and WordPress sites.</p>
<p>Recast is a file converter that does its work on your own device, so your files never have to be uploaded to anyone.</p>
<p>${link(portfolio, 'See my portfolio', 'button')}</p>`],
  contact: ['Contact', 'Get in touch with the maker of Recast.', `
<h1>Contact</h1>
<p>Found a file that won't convert, or have an idea? Tell me the file type you started with and the one you wanted.</p>
<p>${contacts}</p>
<p>Please don't send private files.</p>`],
  faq: ['Questions and answers', 'Common questions about converting files with Recast.', `
<h1>Questions and answers</h1>
<h2>Is it free?</h2><p>Yes. There are no accounts or paid plans.</p>
<h2>Are my files uploaded?</h2><p>No. They are converted inside your browser.</p>
<h2>Why is the first conversion slow?</h2><p>Your browser downloads the converter for that kind of file. The largest, for documents, is about 60 MB before compression.</p>
<h2>How large a file can I convert?</h2><p>It depends on your device's memory. Files over a few hundred megabytes may fail, especially on phones.</p>
<h2>Why does my PDF give no text?</h2><p>A scanned PDF holds pictures of pages. Convert it to PNG or JPG instead.</p>
<h2>Will my document look identical?</h2><p>Text, headings, lists, links and tables carry over. Exact layout and fonts may not.</p>
<h2>Will a PDF look the same in Word?</h2><p>No. Text, headings and bullet lists carry over so you can edit them. Images, tables, columns and exact layout do not.</p>
<h2>What isn't supported?</h2><p>Old Office files (DOC, XLS, PPT), and turning documents into PDF.</p>`],
  privacy: ['Privacy policy', 'How Recast handles your files and data.', `
<h1>Privacy policy</h1><p>Last updated 17 December 2026.</p>
<h2>Your files</h2><p>Files are converted in your browser. They are not sent to us or stored by us.</p>
<h2>What we collect</h2><p>Recast has no accounts, analytics, advertising or tracking cookies.</p>
<h2>Stored on your device</h2><p>Your browser keeps a copy of the site and its converters so they load faster and can work offline. Clearing site data removes them.</p>
<h2>Hosting</h2><p>The site is hosted by Vercel, which processes ordinary web requests, including your IP address, under its own privacy policy.</p>
<h2>Links</h2><p>Links to WhatsApp, LinkedIn, GitHub and other sites follow those services' policies.</p>
<h2>Questions</h2><p><a href="/contact">Contact Yuri Olorunfemi</a>.</p>`],
  terms: ['Terms of use', 'The terms for using Recast.', `
<h1>Terms of use</h1><p>Last updated 17 December 2026.</p>
<p>By using Recast you agree to these terms.</p>
<h2>The service</h2><p>Recast is free and provided as it is, without any warranty. A conversion may fail or produce a result that differs from the original.</p>
<h2>Your files</h2><p>Keep your original files and check converted ones before relying on them. You are responsible for having the right to use and convert them.</p>
<h2>Liability</h2><p>As far as the law allows, the maker of Recast is not liable for loss or damage from using it.</p>
<h2>Source code</h2><p>Recast is open-source software under the GNU General Public License, version 3 or later.</p>
<h2>Changes</h2><p>These terms may change. The date above shows the latest version.</p>`],
};
