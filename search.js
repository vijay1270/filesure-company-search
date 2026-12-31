// Pure search logic: no DOM, so it runs in the browser and in Node tests.
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c !== '"') f += c; else if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = rows.shift();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
}
// "Foo PvtLtd." -> ["foo","private","limited"]
const words = s => s.toLowerCase().replace(/&/g, ' and ')
  .replace(/(private|limited|pvt|ltd)/g, ' $1 ').replace(/[^a-z0-9]+/g, ' ')
  .trim().split(' ').filter(Boolean)
  .map(w => w === 'pvt' ? 'private' : w === 'ltd' ? 'limited' : w);
const LEGAL = new Set(['private', 'limited']);
function prepName(s) {
  const all = words(s), core = all.filter(w => !LEGAL.has(w));
  return { all, core, full: all.join(''), squash: core.join('') };
}
const prepare = rows => rows.map(r => ({ ...r, n: prepName(r.name), o: r.old_name ? prepName(r.old_name) : null }));

// Bounded edit distance. We only need to know whether a candidate is within
// the small typo allowance, so avoid building a full matrix for distant words.
// A swap of two neighbouring letters counts as one edit.
function distanceWithin(a, b, limit) {
  const over = limit + 1;
  if (Math.abs(a.length - b.length) > limit) return over;
  let prevPrev = null;
  let prev = Array(b.length + 1).fill(over);
  for (let j = 0; j <= Math.min(b.length, limit); j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    const curr = Array(b.length + 1).fill(over);
    if (i <= limit) curr[0] = i;
    const start = Math.max(1, i - limit);
    const end = Math.min(b.length, i + limit);
    let rowMin = curr[0];
    for (let j = start; j <= end; j++) {
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      if (i > 1 && j > 1 && prevPrev && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        curr[j] = Math.min(curr[j], prevPrev[j - 2] + 1);
      }
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > limit) return over;
    prevPrev = prev;
    prev = curr;
  }
  return prev[b.length] <= limit ? prev[b.length] : over;
}
// Typos allowed: none for short words, so unrelated names don't creep in.
const allowed = len => len < 4 ? 0 : len < 8 ? 1 : 2;

function scoreName(q, n) {
  if (!q.squash) return 0;                       // "pvt ltd" alone matches nothing
  if (q.full === n.full) return 95;
  if (q.squash === n.squash) return 92;
  if (n.squash.startsWith(q.squash) && q.squash.length >= 2) return 85;
  if (q.core.every(w => n.core.some(t => t.startsWith(w)))) return 78;
  if (q.squash.length >= 4 && n.squash.includes(q.squash)) return 70;
  // Fuzzy, word by word: EVERY typed word must match some word in the name.
  // Stop as soon as a word cannot fit the typo allowance; this keeps typing responsive.
  let edits = 0;
  let every = true;
  for (const w of q.core) {
    const limit = allowed(w.length);
    let best = limit + 1;
    for (const t of n.core) {
      if (t.startsWith(w)) { best = 0; break; }
      const whole = distanceWithin(w, t, limit);
      if (whole < best) best = whole;
      if (w.length >= 5) {
        const prefix = distanceWithin(w, t.slice(0, w.length), limit);
        if (prefix < best) best = prefix;
      }
      if (best === 0) break;
    }
    if (best > limit) { every = false; break; }
    edits += best;
  }
  if (every) return 65 - edits * 5;
  // Fuzzy on the joined string: missing spaces combined with a typo.
  const len = q.squash.length;
  if (len >= 8) {
    const limit = allowed(len);
    let best = limit + 1;
    for (const targetLength of [len - 1, len, len + 1]) {
      const d = distanceWithin(q.squash, n.squash.slice(0, targetLength), limit);
      if (d < best) best = d;
      if (best === 0) break;
    }
    if (best <= limit) return 55 - best * 5;
  }
  return 0;
}
function search(data, raw, filters = {}) {
  const text = raw.trim().slice(0, 100);
  const pool = data.filter(r => (!filters.state || r.state === filters.state) && (!filters.status || r.status === filters.status));
  const byName = (a, b) => (b.score - a.score) || ((b.r.status === 'Active') - (a.r.status === 'Active'))
    || a.r.name.localeCompare(b.r.name) || a.r.company_number.localeCompare(b.r.company_number);
  if (!text) return pool.map(r => ({ r, score: 0 })).sort(byName);
  const cin = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const isCin = /^[LU]?\d{5}/.test(cin) || /^\d{4}[A-Z]{3}/.test(cin) || /^\d{6}$/.test(cin);
  const q = prepName(text);
  // Match against ALL records first, so filters never change what counts as a match.
  let hits = [];
  for (const r of data) {
    let score = 0, via = 'name';
    if (isCin) {
      via = 'CIN';
      if (r.company_number === cin) score = 100;
      else if (r.company_number.includes(cin)) score = 90;
      else if (cin.length >= 20 && distanceWithin(cin, r.company_number, 1) <= 1) score = 80;
    } else {
      score = scoreName(q, r.n);
      const old = r.o ? scoreName(q, r.o) - 3 : 0;
      if (old > score) { score = old; via = 'previous name'; }
    }
    if (score > 0) hits.push({ r, score, via });
  }
  // If anything matched without a typo, hide the guesses.
  if (hits.some(h => h.score >= 67)) hits = hits.filter(h => h.score >= 67);
  const inPool = new Set(pool);
  return hits.filter(h => inPool.has(h.r)).sort(byName);
}
const COLS = ['company_number','name','old_name','state','incorporated','status','paid_up_capital_inr'];
const cell = v => {
  v = String(v ?? '');
  if (/^[=+\-@]/.test(v)) v = "'" + v;            // stop spreadsheet formula injection
  return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
};
const toCSV = hits => [COLS.join(','), ...hits.map(h => COLS.map(c => cell(h.r[c])).join(','))].join('\r\n');
if (typeof module !== 'undefined') module.exports = { parseCSV, prepare, search, toCSV, words };
