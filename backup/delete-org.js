// Deletes one daycare (orgs/{oid}), every one of its subcollections (keys, members, trips, rosters, attendance, locs, pings, and any added later)
// plus its manager and teacher code lookups.
// Runs in dry-run mode unless --confirm is passed. Needs an owner's token (e.g. `gcloud auth print-access-token`).
// Usage: GOOGLE_TOKEN=<token> node backup/delete-org.js <daycare-id> [--confirm]
const PROJECT = process.env.PROJECT || 'gan-tiyulim-db';
const DB = `projects/${PROJECT}/databases/(default)`;
const BASE = (process.env.FIRESTORE_URL || 'https://firestore.googleapis.com') + `/v1/${DB}`;
const H = { 'content-type': 'application/json', authorization: 'Bearer ' + (process.env.GOOGLE_TOKEN || 'owner') };

const val = v => 'stringValue' in v ? v.stringValue : null;

async function subcollections(path) {
  const out = [];
  let pageToken = '';
  do {
    const r = await fetch(`${BASE}/documents/${path}:listCollectionIds`, { method: 'POST', headers: H, body: JSON.stringify({ pageSize: 100, ...(pageToken ? { pageToken } : {}) }) });
    if (!r.ok) throw new Error(`${path}:listCollectionIds: ${r.status} ${await r.text()}`);
    const j = await r.json();
    out.push(...(j.collectionIds || []));
    pageToken = j.nextPageToken || '';
  } while (pageToken);
  return out;
}

async function teacherCodes(oid) {
  const r = await fetch(`${BASE}/documents:runQuery`, { method: 'POST', headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'tcodes' }], where: { fieldFilter: { field: { fieldPath: 'oid' }, op: 'EQUAL', value: { stringValue: oid } } } } }) });
  if (!r.ok) throw new Error(`tcodes: ${r.status} ${await r.text()}`);
  return (await r.json()).filter(x => x.document).map(x => x.document.name);
}

async function childDocs(oid) {
  const ids = (await subcollections(`orgs/${oid}`)).filter(c => c !== 'keys');
  const lists = await Promise.all(ids.map(c => listDocs(`orgs/${oid}/${c}`).then(ds => [c, ds])));
  return { counts: lists.map(([c, ds]) => `${ds.length} ${c}`), names: lists.flatMap(([, ds]) => ds.map(d => d.name)) };
}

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

  const keys = await listDocs(`orgs/${oid}/keys`);
  const lockNames = keys.map(d => d.name);
  for (const k of keys) {
    const mk = k.fields?.mk ? val(k.fields.mk) : null;
    if (mk) lockNames.push(`${DB}/documents/codes/${mk}`);
  }
  lockNames.push(`${DB}/documents/orgs/${oid}`);

  const tcodes = await teacherCodes(oid);
  lockNames.push(...tcodes);

  if (!confirm) {
    const kids = await childDocs(oid);
    const total = lockNames.length + kids.names.length;
    console.error(`[dry-run] would delete ${total} documents for ${oid} (${kids.counts.join(', ') || 'no subcollection documents'}, ${keys.length} keys, ${tcodes.length} teacher codes). Pass --confirm to delete.`);
    return;
  }

  const commitDeletes = async names => {
    for (let i = 0; i < names.length; i += 400) {
      const writes = names.slice(i, i + 400).map(name => ({ delete: name }));
      const r = await fetch(`${BASE}/documents:commit`, { method: 'POST', headers: H, body: JSON.stringify({ writes }) });
      if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    }
  };

  // Delete keys, manager code lookup, and org doc first so no new member can join while subcollections are scanned
  await commitDeletes(lockNames);
  const childNames = (await childDocs(oid)).names;
  await commitDeletes(childNames);
  console.error(`deleted ${lockNames.length + childNames.length} documents for ${oid}`);
})().catch(e => { console.error(e.message); process.exit(1); });
