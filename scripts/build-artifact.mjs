// Builds dist/learn-poker.html: the whole app as one self-contained page
// fragment (styles and script inlined), for hosts that serve a single file.
//   npm run build:artifact
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const index = await readFile(`${root}index.html`, 'utf8');
// The fonts go into the page itself (about 150 KB as text), so the one file needs nothing else.
const sheet = await readFile(`${root}css/app.css`, 'utf8');
const fontFiles = [...new Set([...sheet.matchAll(/url\("\.\.\/(fonts\/[^"]+\.woff2)"\)/g)].map((m) => m[1]))];
let css = sheet;
for (const file of fontFiles) {
  const data = (await readFile(`${root}${file}`)).toString('base64');
  css = css.replaceAll(`url("../${file}")`, `url("data:font/woff2;base64,${data}")`);
}
if (/url\("\.\.\//.test(css)) throw new Error('css/app.css refers to a file the single page cannot carry');

// The licences of what is bundled: the two libraries (MIT asks for the notice to travel with the code) and the fonts.
const notice = (name, text) => `/*! ${name}\n${text.trim().replace(/\*\//g, '* /')}\n*/`;
const notices = [
  notice('@hivetech/poker-engine 1.0.1 (js/game/vendor/poker-engine)', await readFile(`${root}js/game/vendor/poker-engine/LICENSE`, 'utf8')),
  notice('holdem-core 0.4.0 (js/game/vendor/holdem-core)', await readFile(`${root}js/game/vendor/holdem-core/LICENSE`, 'utf8')),
  '/*! The fonts Barlow and Barlow Condensed: Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow), SIL Open Font License 1.1, https://openfontlicense.org */',
].join('\n');

const bundle = await build({
  entryPoints: [`${root}js/app.js`],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  write: false,
  legalComments: 'none',
});
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

// Reuse the title from index.html so the two shells cannot drift.
const title = index.match(/<title>[^<]*<\/title>/)[0];

const page = `${title}
<meta name="claude:viewport-fit-sides" content="cover">
<style>
${css}</style>
<div id="app"></div>
<script>
${notices}
${js}</script>
`;

await mkdir(`${root}dist`, { recursive: true });
await writeFile(`${root}dist/learn-poker.html`, page);
console.log(`dist/learn-poker.html  ${(page.length / 1024).toFixed(1)} KB`);
