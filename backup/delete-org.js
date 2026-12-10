// Deletes one daycare (orgs/{oid}) and all its subcollections (keys, members, trips) plus its manager code lookup.
// Runs in dry-run mode unless --confirm is passed. Needs an owner's token (e.g. `gcloud auth print-access-token`).
// Usage: GOOGLE_TOKEN=<token> node backup/delete-org.js <daycare-id> [--confirm]
const PROJECT = process.env.PROJECT || 'gan-tiyulim-db';
const DB = `projects/${PROJECT}/databases/(default)`;
const BASE = (process.env.FIRESTORE_URL || 'https://firestore.googleapis.com') + `/v1/${DB}`;
const H = { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.GOOGLE_TOKEN || 'owner') };

const val = v => 'stringValue' in v ? v.stringValue : null;

async function listDocs(path) {
  const out = [];
  let page = '';
  do {
    const r = await fetch(`${BASE}/documents/${path}?pageSize=300${page ? '&pageToken=' + page : ''}`, { headers: H });
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
    const j = await r.json();
    out.push(...(j.documents || []));
    page = j.nextPageToken || '';
  } while (page);
  return out;
}

(async () => {
  const oid = process.argv[2];
  const confirm = process.argv.includes('--confirm');
  if (!oid || !/^[a-z0-9]{8,40}$/.test(oid)) throw new Error('Usage: node backup/delete-org.js <daycare-id> [--confirm]');

  const orgRes = await fetch(`${BASE}/documents/orgs/${oid}`, { headers: H });
  if (orgRes.status === 404) throw new Error(`daycare not found: ${oid}`);
  if (!orgRes.ok) throw new Error(`orgs/${oid}: ${orgRes.status} ${await orgRes.text()}`);

  const [keys, members, trips] = await Promise.all([
    listDocs(`orgs/${oid}/keys`),
    listDocs(`orgs/${oid}/members`),
    listDocs(`orgs/${oid}/trips`),
  ]);

  const names = [...trips, ...members, ...keys].map(d => d.name);
  for (const k of keys) {
    const mk = k.fields?.mk ? val(k.fields.mk) : null;
    if (mk) names.push(`${DB}/documents/codes/${mk}`);
  }
  names.push(`${DB}/documents/orgs/${oid}`);

  if (!confirm) {
    console.error(`[dry-run] would delete ${names.length} documents for ${oid} (${trips.length} trips, ${members.length} members, ${keys.length} keys). Pass --confirm to delete.`);
    return;
  }

  for (let i = 0; i < names.length; i += 400) {
    const writes = names.slice(i, i + 400).map(name => ({ delete: name }));
    const r = await fetch(`${BASE}/documents:commit`, { method: 'POST', headers: H, body: JSON.stringify({ writes }) });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  }
  console.error(`deleted ${names.length} documents for ${oid}`);
})().catch(e => { console.error(e.message); process.exit(1); });
