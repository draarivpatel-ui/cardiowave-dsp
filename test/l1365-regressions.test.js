const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('L1365: demo checker parses ffprobe frame rates without eval', () => {
  const src = fs.readFileSync('scripts/record-demo.mjs', 'utf8');
  assert.doesNotMatch(src, /\beval\s*\(/);
  assert.match(src, /function frameRateNumber/);
  assert.match(src, /frameRateNumber\(v\.r_frame_rate\)/);
});
