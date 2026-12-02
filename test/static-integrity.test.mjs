import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = ['test', 'tests'].includes(path.basename(here)) ? path.resolve(here, '..') : here;
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

function printBlocks(css) {
  const blocks = [];
  const re = /@media\s+(?:only\s+)?print\b[^{]*\{/gi;
  for (const match of css.matchAll(re)) {
    const start = match.index + match[0].length;
    let depth = 1;
    let end = start;
    while (end < css.length && depth > 0) {
      if (css[end] === '{') depth += 1;
      if (css[end] === '}') depth -= 1;
      end += 1;
    }
    blocks.push(css.slice(start, end - 1));
  }
  return blocks.join('\n');
}

test('static accessibility and print integrity', () => {
  const sources = [
  "style.css"
  ].map(read);
  const printCss = printBlocks(sources.join('\n'));
  assert.notEqual(printCss, '', 'an @media print block is present');
  assert.match(printCss, /@page/, 'print block defines page margins');
  assert.match(printCss, /background:\s*(?:#fff|#ffffff|white)\b/, 'print resets ink-heavy surfaces to white paper');
  assert.match(printCss, /color:\s*(?:#111|#111111|black)\b/, 'print resets text to dark ink');
  assert.match(printCss, /button[\s\S]*display:\s*none !important/, 'print hides interactive buttons');
  assert.match(printCss, /max-height:\s*none !important/, 'print keeps scrollable content unclipped');
  assert.match(printCss, /overflow:\s*visible !important/, 'print makes clipped overflow visible');

});

test('educational text export is not presented as native WFDB interoperability', () => {
  const readme = read('README.md');
  const html = read('index.html');
  assert.match(readme, /not native WFDB-compatible files/);
  assert.match(readme, /not a native WFDB header/);
  assert.match(html, /not native WFDB-compatible headers, binary signals or binary annotations/);
  assert.match(html, /WFDB-inspired educational text\/CSV/);

  const userFacing = [readme, html, read('package.json')].join('\n');
  assert.ok(!userFacing.includes('PhysioNet WFDB text export'));
  const withoutNegations = userFacing.replace(/not\s+native\s+WFDB-compatible/gi, '');
  assert.doesNotMatch(
    withoutNegations,
    /native\s+WFDB-compatible|WFDB[-\s]compatible|compatible\s+(?:with|to)\s+(?:the\s+)?WFDB|interoperable\s+with\s+WFDB/i
  );
});

test('verification documentation separates Node DOM tests from real-browser evidence', () => {
  const readme = read('README.md');
  assert.match(readme, /DOM and Canvas doubles in `test\/helpers\.js`, not a real browser/);
  assert.match(readme, /`npm run audit` is separate real-browser evidence and is not part of\s+`npm test`/);
  assert.match(readme, /npm install --no-save --no-audit --no-fund playwright@1\.65\.1/);
  assert.match(readme, /optional maintainer workstation tools, not clean-clone reproduction requirements/);
  assert.match(readme, /untracked local `scripts\/omnivoice_say\.py` helper/);
  assert.match(readme, /Node 18\.1 or newer is required for `node --test`/);
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.engines.node, '>=18.1');
  const audit = read('scripts/browser-audit.mjs');
  assert.match(audit, /npm install --no-save --no-audit --no-fund playwright@1\.65\.1/);
  assert.doesNotMatch(audit, /omniroute|npm\s+root|createRequire/);
});
