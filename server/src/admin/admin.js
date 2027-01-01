// The admin page. Plain script, no libraries. The token stays in sessionStorage: gone when the tab closes.
'use strict';
const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem('adminToken') || '', timer = null;

async function call(path, body) {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 429) { logout(data.error || 'Log in again.'); throw new Error('login'); }
  if (!res.ok) throw new Error(data.error || 'The server answered ' + res.status + '.');
  return data;
}

function cell(row, text, cls) { const td = row.insertCell(); td.textContent = text; if (cls) td.className = cls; return td; }
function button(text, cls, act) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls; b.addEventListener('click', act); return b; }
function shout(e) { if (e.message !== 'login') $('error').textContent = e.message; }

async function load() {
  try {
    const d = await call('/api/overview');
    $('error').textContent = '';
    $('rooms').textContent = d.now.rooms; $('players').textContent = d.now.players; $('days').textContent = d.inviteDays;
    const stat = Object.fromEntries(d.stats);
    $('records').textContent = stat.records ?? '–'; $('families').textContent = stat.families ?? '–';
    if (!$('uses').options.length) for (let n = d.maxUses; n >= 1; n--) $('uses').add(new Option(String(n), String(n)));
    const list = $('invites'); list.textContent = '';
    if (!d.invites.length) { const r = list.insertRow(); const c = cell(r, 'No invite keys yet.', 'small'); c.colSpan = 6; }
    for (const i of d.invites.slice().reverse()) {
      const r = list.insertRow();
      cell(r, i.family); cell(r, i.usesLeft, 'num'); cell(r, i.validUntil); cell(r, i.records, 'num'); cell(r, i.state, 'state ' + i.state.replace(' ', '-'));
      const act = r.insertCell();
      if (i.state !== 'revoked') act.append(button('Revoke', 'quiet', () => revoke(i.family)));
      else if (i.records > 0) act.append(button('Delete records', 'danger', () => purge(i.family, i.records)));
    }
    const stats = $('stats'); stats.textContent = '';
    for (const [name, value] of d.stats) { const r = stats.insertRow(); cell(r, name); cell(r, name === 'database bytes' ? size(value) : value.toLocaleString(), 'num'); }
    $('updated').textContent = new Date().toLocaleTimeString();
  } catch (e) { shout(e); }
}

function size(n) { return n < 1e6 ? (n / 1e3).toFixed(0) + ' kB' : (n / 1e6).toFixed(1) + ' MB'; }

async function revoke(id) {
  if (!confirm('Revoke family ' + id + '? Their keys stop working for new devices and rooms. Their progress still syncs.')) return;
  try { await call('/api/families/' + id + '/revoke', {}); load(); } catch (e) { shout(e); }
}

async function purge(id, n) {
  if (!confirm('Delete all ' + n + ' progress record(s) of family ' + id + '? This can\'t be undone.')) return;
  try { await call('/api/families/' + id + '/purge', {}); load(); } catch (e) { shout(e); }
}

function logout(why) {
  token = ''; sessionStorage.removeItem('adminToken'); clearInterval(timer); timer = null;
  $('main').hidden = true; $('out').hidden = true; $('login').hidden = false; $('loginError').textContent = why || ''; $('newKey').hidden = true;
}

async function start() {
  $('login').hidden = true; $('main').hidden = false; $('out').hidden = false;
  await load(); if (token && !timer) timer = setInterval(load, 30000);
}

$('login').addEventListener('submit', (e) => { e.preventDefault(); token = $('token').value.trim(); $('token').value = ''; sessionStorage.setItem('adminToken', token); start(); });
$('out').addEventListener('click', () => logout());
$('invite').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const k = await call('/api/invites', { uses: Number($('uses').value) });
    $('keyText').textContent = k.key; $('keyInfo').textContent = 'Family ' + k.family + ', ' + k.uses + ' device(s), valid until ' + k.validUntil + '.'; $('newKey').hidden = false; $('copy').textContent = 'Copy';
    load();
  } catch (err) { shout(err); }
});
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('keyText').textContent); $('copy').textContent = 'Copied'; } catch { getSelection().selectAllChildren($('keyText')); } });
$('backup').addEventListener('click', async () => { try { const b = await call('/api/backup', {}); $('backupDone').textContent = 'Written: ' + b.file; load(); } catch (e) { shout(e); } });

if (token) start();
