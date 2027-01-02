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
// Every second-listed host needs a matching explanation in rankings and its CSV.
const rankings = fs.readFileSync(path.join(root, 'assets', 'rankings.js'), 'utf8');
const hosts = rankings.match(/var hostContexts\s*=\s*(\[[\s\S]*?\])\.map\(/);
assert(hosts, 'Could not locate ranking host contexts');
const contexts = JSON.parse(hosts[1]);
assert.deepEqual(contexts.map(([id]) => id).sort(), [...expected.second_listed_hosts].sort(),
  'Rankings host explanations must match the archive');
const field = name => expected.fields.indexOf(name);
for (const [id, first, host, through] of contexts) {
  const matches = expected.rows.filter(row => row[field('match_id')] === id);
  assert.equal(matches.length, 1, id);
  const [match] = matches;
  const teams = expected.lookups.teams;
  assert.deepEqual([teams[match[field('home')]], teams[match[field('away')]]], [first, host], id);
  assert.equal(match[field('date')], id.slice(-14, -4), id);
  assert.equal(match[field('neutral')], 0, id);
  assert.match(through, /^\d{4}-\d\d-\d\d$/);
  assert(through >= match[field('date')], id);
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
