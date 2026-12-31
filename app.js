const $ = id => document.getElementById(id), PAGE = 25;
let data = [], hits = [], shown = PAGE, opener;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = v => v === '' ? 'Not recorded' : '₹' + Number(v).toLocaleString('en-IN');
const date = v => v ? new Date(v + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not recorded';
const badge = s => `<span class="badge ${s === 'Active' ? 'ok' : ''}">${esc(s)}</span>`;

function update() {
  shown = PAGE;
  hits = search(data, $('q').value, { state: $('state').value, status: $('status').value });
  render();
}
function render() {
  const filtered = $('state').value || $('status').value;
  $('count').textContent = `${hits.length} of ${data.length} records`;
  $('export').disabled = !hits.length;
  $('clear').hidden = !(filtered || $('q').value);
  $('more').hidden = shown >= hits.length;
  $('list').innerHTML = hits.slice(0, shown).map(({ r, via }) => `<li><button data-id="${esc(r.company_number)}">
    <span class="title"><strong>${esc(r.name)}</strong> ${badge(r.status)}</span>
    ${r.old_name ? `<span class="${via === 'previous name' ? 'hit' : 'sub'}">${via === 'previous name' ? 'Matched previous name: ' : 'Previously: '}${esc(r.old_name)}</span>` : ''}
    <span class="meta"><span class="cin">${esc(r.company_number)}</span><span>${esc(r.state)}</span><span>Inc. ${date(r.incorporated)}</span><span>Paid-up ${money(r.paid_up_capital_inr)}</span></span>
  </button></li>`).join('');
  $('empty').hidden = hits.length > 0;
  if (!hits.length) $('empty').innerHTML = `<strong>No matching companies</strong><ul><li>Check the spelling, or try a shorter part of the name.</li>
    <li>Type a distinctive word, not only “Private Limited”.</li><li>Search by CIN if you have it.</li>${filtered ? '<li>Remove the state or status filter.</li>' : ''}</ul>`;
}
function openPanel(id, from) {
  const r = data.find(x => x.company_number === id); opener = from;
  const same = data.filter(x => x.n.full === r.n.full).length - 1;
  $('details').innerHTML = `<h2>${esc(r.name)}</h2>${badge(r.status)}
    ${same ? `<p class="warn">${same} other record(s) have this same name. Confirm the CIN.</p>` : ''}
    <dl>${[['CIN', r.company_number], ['Previous name', r.old_name || 'None recorded'], ['State', r.state], ['Incorporated', date(r.incorporated)], ['Paid-up capital', money(r.paid_up_capital_inr)]]
      .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <button id="copy">Copy CIN</button>`;
  $('copy').onclick = e => navigator.clipboard.writeText(id).then(() => e.target.textContent = 'Copied', () => e.target.textContent = 'Copy failed');
  $('panel').showModal();
}
$('q').oninput = $('state').onchange = $('status').onchange = update;
$('clear').onclick = () => { $('q').value = $('state').value = $('status').value = ''; update(); };
$('more').onclick = () => { shown += PAGE; render(); };
$('list').onclick = e => { const b = e.target.closest('button'); if (b) openPanel(b.dataset.id, b); };
$('close').onclick = () => $('panel').close();
$('panel').onclose = () => opener?.focus();
$('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + toCSV(hits)], { type: 'text/csv;charset=utf-8' }));
  a.download = 'companies-export.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
fetch('companies.csv').then(res => { if (!res.ok) throw Error(); return res.text(); }).then(text => {
  data = prepare(parseCSV(text));
  for (const k of ['state', 'status'])
    [...new Set(data.map(r => r[k]))].sort().forEach(v => $(k).add(new Option(v, v)));
  update();
}).catch(() => $('count').textContent = 'Could not load companies.csv. Run a local server (see README) and reload.');
