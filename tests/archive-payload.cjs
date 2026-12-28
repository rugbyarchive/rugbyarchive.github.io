// Compare the entire runtime dataset with the public JSON assignment.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');

const root = path.resolve(__dirname, '..');
function read(name) {
  return fs.readFileSync(path.join(root, 'data', name + '.js'), 'utf8').replace(/\r\n/g, '\n');
}
const canonical = read('archive-data');
const web = read('archive-data-web');
const ctx = { window: {} };
vm.runInNewContext(web, ctx);
const expected = JSON.parse(canonical.slice(canonical.indexOf('=') + 1).trim().replace(/;$/, ''));
// Avoid constructing a multi-megabyte diff if a generated lookup is missing.
const actual = JSON.parse(JSON.stringify(ctx.window.RUGBY_DATA));
const { isDeepStrictEqual } = require('node:util');
assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort());
for (const key of Object.keys(expected)) {
  assert(isDeepStrictEqual(actual[key], expected[key]), 'Mismatch in ' + key);
}
const bytes = s => zlib.gzipSync(s).length;
assert(bytes(web) < bytes(canonical), 'The browser file must transmit fewer bytes');
for (const tool of ['index', 'head-to-head', 'scoring']) {
  const html = fs.readFileSync(path.join(root, tool + '.html'), 'utf8');
  assert.equal((html.match(/src="data\/archive-data-web\.js\?v=[0-9a-f]{16}"/g) || []).length, 1);
  assert(!html.includes('src="data/archive-data.js'));
}
console.log('All', expected.rows.length, 'rows, metadata, lookup tables and scores match.',
  bytes(canonical), 'to', bytes(web), 'gzip bytes');
