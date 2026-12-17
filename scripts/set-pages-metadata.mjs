import {readFile,writeFile} from 'node:fs/promises';

const site = new URL(process.env.GENESIS_PAGES_URL);
if (site.protocol !== 'https:' || site.username || site.password || site.search || site.hash) {
  throw new Error('A public HTTPS GitHub Pages URL is required.');
}
if (!site.pathname.endsWith('/')) site.pathname += '/';

const file = 'dist/index.html';
const image = new URL('assets/social.png', site).href;
let html = await readFile(file,'utf8');
const headEnd = '</head>';
for (const attribute of ['property="og:image"','name="twitter:image"']) {
  const relative = `<meta ${attribute} content="./assets/social.png">`;
  if (!html.includes(relative)) throw new Error(`Missing share image metadata for ${attribute}.`);
  html = html.replace(relative, `<meta ${attribute} content="${image}">`);
}
if (!html.includes(headEnd)) throw new Error('Missing HTML head.');
html = html.replace(headEnd, `  <meta property="og:url" content="${site.href}">\n${headEnd}`);
await writeFile(file,html);
