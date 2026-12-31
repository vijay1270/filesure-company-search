const assert = require('assert'), fs = require('fs');
const S = require('./search.js');
const d = S.prepare(S.parseCSV(fs.readFileSync(__dirname + '/companies.csv', 'utf8')));
const find = (q, f) => S.search(d, q, f);
const has = (hits, r) => hits.some(h => h.r === r);
assert.strictEqual(d.length, 600);
// Every record must be findable by CIN, exact name, and previous name.
for (const r of d) {
  assert.strictEqual(find(r.company_number)[0].r, r);
  assert(has(find(r.name), r), r.name);
  assert(has(find(r.name.replace(/Private Limited/, 'Pvt Ltd').replace(/ /g, '')), r), r.name);
  if (r.old_name) assert(has(find(r.old_name), r), r.old_name);
}
// One dropped letter in the first word, for every record.
let miss = d.filter(r => !has(find(r.name.slice(0, 2) + r.name.slice(3)), r));
console.log('typo misses:', miss.length, 'of', d.length);
assert.strictEqual(miss.length, 0, 'every company should match after one dropped letter in its first word');
for (const q of ['', '   ']) assert.strictEqual(find(q).length, 600);
for (const q of ['zzzqqq', '!!!@@@', 'Pvt Ltd', '<script>', 'x'.repeat(5000)]) assert.strictEqual(find(q).length, 0, q.slice(0, 20));
const f = { state: 'Delhi', status: 'Active' };
assert(find('', f).every(h => h.r.state === 'Delhi' && h.r.status === 'Active'));
const tricky = [{ r: { ...d[0], name: 'A, "B"\nC', old_name: '' } }];
assert.strictEqual(S.parseCSV(S.toCSV(tricky))[0].name, 'A, "B"\nC');
assert.strictEqual(S.parseCSV(S.toCSV(find('', f))).length, find('', f).length);
// Interview/demo smoke tests against the supplied dataset.
assert.strictEqual(find('manthanlogistics').length, 7, 'joined-up company name');
assert.strictEqual(find('manthn logistcs').length, 7, 'misspelled company name');
const former = find('Everline Foods');
assert.strictEqual(former.length, 1, 'former name should find one record');
assert.strictEqual(former[0].via, 'previous name', 'former-name match should be labelled');
assert.strictEqual(find('U63241UP2023PTC100000')[0].score, 100, 'exact CIN should rank first');
assert.strictEqual(find('U63241')[0].via, 'CIN', 'partial CIN should be recognised');
assert.strictEqual(find('U63241UP2023PTC10000O')[0].score, 80, 'one-character CIN typo');
assert.strictEqual(find('', { state: 'Karnataka', status: 'Active' }).length, 35, 'combined filters');
for (const q of ['Manthan Logistics', 'manthn logistcs', 'manthanlogistics', 'Infra', 'Indra'])
  console.log(q, '->', find(q).length, [...new Set(find(q).map(h => h.r.name))].slice(0, 4).join(' | '));
console.log('all assertions passed');
