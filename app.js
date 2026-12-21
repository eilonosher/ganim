'use strict';
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const I = {
  bus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="13.5" rx="4" fill="currentColor" fill-opacity=".16"/><path d="M3.5 11h17M7.5 17.5v2.5M16.5 17.5v2.5M9 7.5h6"/><circle cx="7.8" cy="14.2" r="1" fill="currentColor"/><circle cx="16.2" cy="14.2" r="1" fill="currentColor"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z" fill="currentColor" fill-opacity=".16"/><circle cx="12" cy="9.2" r="2.6" fill="currentColor" fill-opacity=".3"/></svg>',
  kid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6.5" r="3.2" fill="currentColor" fill-opacity=".18"/><path d="M7.5 20.5v-4.8l-1.8-2.6a2 2 0 011.6-3.1h9.4a2 2 0 011.6 3.1l-1.8 2.6v4.8" fill="currentColor" fill-opacity=".12"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5" fill="currentColor" fill-opacity=".18"/><path d="M2.5 20a6.5 6.5 0 0113 0" fill="currentColor" fill-opacity=".12"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14a5.5 5.5 0 013.5 6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".14"/><path d="M12 7.2V12l3.2 2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2" fill="currentColor" fill-opacity=".18"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2a8.2 8.2 0 01-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 01-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.3 2.2 2.2 0 00.2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4.5" y="10.5" width="15" height="10.5" rx="3" fill="currentColor" fill-opacity=".16"/><path d="M8 10.5V7.5a4 4 0 018 0v3"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2.5" fill="currentColor" fill-opacity=".16"/><path d="M5 15V5a2 2 0 012-2h10"/></svg>',
  swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16l-4-4 4-4M3 12h14M17 8l4 4-4 4"/></svg>',
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9" fill="currentColor" fill-opacity=".16"/><path d="M10.3 21a1.9 1.9 0 003.4 0"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="3" fill="currentColor" fill-opacity=".14"/><path d="M3 9.5h18M8 3v3M16 3v3"/></svg>',
  radar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".12"/><path d="M7.5 12a4.5 4.5 0 019 0"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 12l4.5-5.2"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7"/></svg>',
  hist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".12" stroke="none"/><path d="M3 12a9 9 0 103-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.4 4.2a1.8 1.8 0 013.2 0l8 14.3A1.8 1.8 0 0120 21H4a1.8 1.8 0 01-1.6-2.5z" fill="currentColor" fill-opacity=".16"/><path d="M12 10v4M12 17.3v.5"/></svg>',
};
const COLORS = ['#e06b50', '#d9538f', '#d98a1c', '#2a9d6f', '#1d84a6', '#7e63d6', '#c95c3c', '#3c8d89'];
const color = s => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

// ---------- local state (falls back to memory when storage is blocked or full) ----------
const mem = {};
// the live demo (demo.html): three phones on one page, each with its own storage, and a made-up database
const DEMO = (() => { try { const d = new URLSearchParams(location.search).get('demo'); return /^[kmt]$/.test(d) && window.top !== window && top.ganimDemo ? d : ''; } catch { return ''; } })();
// DEV-only multi-device QA (?devslot=...&devuser=...): isolated in-memory storage & auth per frame/window; never active on PROD hosts
const PROD_HOSTS = ['ganim-app.web.app', 'ganim-app.firebaseapp.com', 'gan-tiyulim-db.web.app', 'gan-tiyulim-db.firebaseapp.com'];
const DEV_SLOT = (() => {
  if (DEMO || PROD_HOSTS.includes(location.hostname.toLowerCase())) return '';
  try { const s = new URLSearchParams(location.search).get('devslot') || ''; return /^[a-z0-9_-]{1,40}$/i.test(s) ? s : ''; } catch { return ''; }
})();
const DEV_USER = (() => {
  if (!DEV_SLOT) return '';
  try { const u = new URLSearchParams(location.search).get('devuser') || ''; return /^[a-z0-9_-]{1,32}$/i.test(u) ? u : ''; } catch { return ''; }
})();
let devBooting = !!(DEV_SLOT && DEV_USER);
const NS = DEMO ? 'demo-' + DEMO + ':' : DEV_SLOT ? 'devqa-' + DEV_SLOT + ':' : '';
// the demo shows a daycare's groups, a real place may call them gans
const GW = DEMO ? {sec: 'המעון והקבוצות', many: 'הקבוצות במעון', sub: 'לא חובה. שם הקבוצה והגיל', name: 'שם הקבוצה, למשל: בוגרים', add: 'הוספת קבוצה', pick: 'ליד כל גננת בוחרים את הקבוצה שלה', of: 'הקבוצה של', which: 'איזו קבוצה?', ask: 'מה שם הקבוצה?', out: 'איזו קבוצה יוצאת?'} : {sec: 'המעון והגנים', many: 'הגנים במעון', sub: 'לא חובה. שם הגן והגיל', name: 'שם הגן, למשל: גן חצב', add: 'הוספת גן', pick: 'ליד כל גננת בוחרים את הגן שלה', of: 'הגן של', which: 'איזה גן?', ask: 'מה שם הגן?', out: 'איזה גן יוצא?'};
const bag = () => DEV_SLOT ? sessionStorage : localStorage;
const store = {
  get(k) { try { const v = bag().getItem(NS + k); if (v != null) return v; } catch { /* blocked */ } return k in mem ? mem[k] : null; },
  set(k, v) { mem[k] = v; try { bag().setItem(NS + k, v); } catch { /* blocked or full */ } },
  del(k) { delete mem[k]; try { bag().removeItem(NS + k); } catch { /* blocked */ } },
};
const LS = { get: k => { try { return JSON.parse(store.get(k)); } catch { return null; } }, set: (k, v) => v == null ? store.del(k) : store.set(k, JSON.stringify(v)) };

const NAME_MAX = 30;
const GROUPS_MAX = 100;
// a kindergarten (class) inside the daycare, with its age group
// the age is isolated left-to-right so "2–3" is not shown as "3–2" in Hebrew text
const grpLabel = (n, a) => n ? (a ? `${n} (\u2066${a}\u2069)` : n) : '';
const cleanName = n => typeof n === 'string' ? [...n.replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('') : '';
function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('9720')) d = '972' + d.slice(4);
  if (d.startsWith('0')) d = '972' + d.slice(1);
  else if (/^5\d{8}$/.test(d)) d = '972' + d;
  return d;
}
const telShow = d => d.startsWith('972') ? '0' + d.slice(3) : d;
const phoneOk = d => d.length >= 11 && d.length <= 15 && (!d.startsWith('972') || d.length === 11 || d.length === 12);

const extras = () => (LS.get('extraTeachers') || []).map(cleanName).filter(Boolean);
const teachers = () => [...new Set([...(cfg?.teachers || []), ...extras()])];
const me = () => store.get('me');
const setMe = n => n ? store.set('me', n) : store.del('me');
function getTrip(expectedOid = oid) {
  const t = LS.get('trip');
  if (!t || typeof t !== 'object' || !(+t.start > 0)) return null;
  const tripOid = typeof t.oid === 'string' ? t.oid : '';
  if (tripOid && expectedOid && tripOid !== expectedOid) return null;
  return { id: typeof t.id === 'string' ? t.id : '', oid: tripOid, start: +t.start, dest: String(t.dest ?? ''), kids: Math.max(0, Math.round(+t.kids) || 0), staff: Math.max(0, Math.round(+t.staff) || 0), eta: +t.eta > 0 ? +t.eta : null, by: typeof t.by === 'string' && t.by ? t.by : me() || '', grp: cleanName(t.grp), age: cleanName(t.age).slice(0, 20), edits: Array.isArray(t.edits) ? t.edits : [] };
}
const sameDay = (a, b = Date.now()) => new Date(a).toDateString() === new Date(b).toDateString();
const hhmm = d => new Date(d).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
const when = (d, ref) => sameDay(d, ref) ? hhmm(d) : new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' }) + ' ' + hhmm(d);
const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60); return h ? `${h} שע' ${m % 60} דק'` : `${m} דק'`; };
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':'); };

// in the demo nothing leaves the page: WhatsApp, calls and other apps are only shown
const go = u => DEMO ? top.ganimDemo.open(u, DEMO) : (location.href = u);
if (DEMO) document.addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (a && !a.download && (a.target === '_blank' || !a.href.startsWith(location.origin))) { e.preventDefault(); go(a.href); } }, true);
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2600); }
function sendWhatsApp(text, to) {
  const phone = to || normPhone(cfg?.phone);
  if (cfg?.ch === 'sms' && !to) { go('sms:' + (phoneOk(phone) ? '+' + phone : '') + '?&body=' + encodeURIComponent(text.replace(/\*/g, ''))); return; }
  go((phoneOk(phone) ? `https://wa.me/${phone}` : 'https://wa.me/') + '?text=' + encodeURIComponent(text));
}
// the report is already on the boards: a message is only for a teacher who wants one, to the manager or to the report number
function pickWhatsApp(text) {
  const mp = normPhone(cfg?.mph), ph = normPhone(cfg?.phone);
  // the report number goes through sendWhatsApp's own route (SMS when chosen); none set: she picks a contact
  const to = [...(phoneOk(mp) && mp !== ph ? [['m', 'למנהלת', mp]] : []), ['k', !phoneOk(ph) ? 'לאיש קשר שאבחר' : cfg.kabat ? 'לקב"ט' : 'למספר הדיווחים', '']];
  if (to.length < 2) return sendWhatsApp(text);
  const sheet = openSheet(`<h2 class="sh">למי לשלוח הודעה?</h2><p class="sp">הדיווח כבר מופיע בלוח. ההודעה היא רק תוספת</p>
    ${to.map(([k, l]) => `<button class="btn ok" data-to="${k}">${I.wa}${l}</button>`).join('')}<button class="btn sec" id="sheetNo">לא עכשיו</button>`, 'למי לשלוח הודעה?');
  sheet.querySelector('#sheetNo').onclick = () => sheet.close();
  sheet.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { const t = to.find(x => x[0] === b.dataset.to); sheet.remove(); sendWhatsApp(text, t[2]); });
  sheet.querySelector('[data-to]').focus();
}
function copyText(text, okMsg) {
  const fallback = () => {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* unsupported */ }
    ta.remove(); toast(ok ? okMsg : 'לא הצלחתי להעתיק');
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => toast(okMsg), fallback); else fallback();
}
const RECHECK = 15000;
// ---------- the daycare's settings and trips live in the database (fb.js); the phone keeps a copy for weak signal ----------
let fb = null;
const fbReady = import(DEMO ? './fb-demo.js' : './fb.js').then(async m => { await m.init(); fb = m; return m; });
fbReady.catch(() => {});
const POL = globalThis.GanimPolicies;
let oid = store.get('oid') || '';
const role = () => store.get('role') || '';
const setRole = r => r ? store.set('role', r) : store.del('role');
const LOGO_MAX_FILE = 5 * 1024 * 1024;
const LOGO_MAX_DIM = 256;
const LOGO_MAX_BYTES = 60000;
const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;
const isSafeLogo = v => typeof v === 'string' && v.length > 0 && v.length <= LOGO_MAX_BYTES && LOGO_RE.test(v);
const councilLogoHtml = (url, cls = '') => isSafeLogo(url)
  ? `<span class="clogo${cls ? ' ' + cls : ''}" data-council-logo="img"><img src="${esc(url)}" alt="לוגו המועצה"></span>`
  : `<span class="clogo fallback${cls ? ' ' + cls : ''}" data-council-logo="fallback" role="img" aria-label="סמל המועצה">${I.bus}</span>`;
function replaceWithFallback(el) {
  if (!el) return;
  const cls = [...el.classList].filter(c => c !== 'clogo' && c !== 'fallback').join(' ');
  el.outerHTML = councilLogoHtml('', cls);
  quiet(app);
}
function bindLogoFallbacks(root = app) {
  root.querySelectorAll('.clogo img').forEach(img => {
    if (img.dataset.fbBound) return;
    img.dataset.fbBound = '1';
    img.addEventListener('error', () => replaceWithFallback(img.closest('.clogo')));
    if (img.complete && !img.naturalWidth) replaceWithFallback(img.closest('.clogo'));
  });
}
function syncLogo(url) {
  const slot = app.querySelector('.topbar .clogo');
  if (!slot) return;
  const cls = [...slot.classList].filter(c => c !== 'clogo' && c !== 'fallback').join(' ');
  slot.outerHTML = councilLogoHtml(url, cls);
  quiet(app);
  bindLogoFallbacks(app);
}
async function processLogoFile(file) {
  if (!file) throw new Error('לא נבחרה תמונה');
  if (!LOGO_TYPES.includes(file.type)) throw new Error('אפשר להעלות רק תמונת PNG, JPG או WebP');
  if (file.size > LOGO_MAX_FILE) throw new Error('התמונה גדולה מדי (עד 5MB)');
  const blobUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error('לא הצלחתי לקרוא את התמונה. כדאי לנסות קובץ אחר'));
      i.src = blobUrl;
    });
    const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    if (!sw || !sh) throw new Error('לא הצלחתי לקרוא את התמונה. כדאי לנסות קובץ אחר');
    if (sw > 8192 || sh > 8192) throw new Error('ממדי התמונה גדולים מדי');
    const encode = (maxDim, mime, quality, bg) => {
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const w = Math.max(1, Math.round(sw * scale)), h = Math.max(1, Math.round(sh * scale));
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d');
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0, w, h);
      return cv.toDataURL(mime, quality);
    };
    const tries = [
      [LOGO_MAX_DIM, 'image/webp', 0.85, null],
      [LOGO_MAX_DIM, 'image/webp', 0.7, null],
      [LOGO_MAX_DIM, 'image/webp', 0.55, null],
      [192, 'image/webp', 0.65, null],
      [128, 'image/webp', 0.65, null],
      [LOGO_MAX_DIM, 'image/jpeg', 0.8, '#ffffff'],
      [192, 'image/jpeg', 0.7, '#ffffff'],
      [128, 'image/jpeg', 0.65, '#ffffff'],
      [128, 'image/png', undefined, null],
      [96, 'image/png', undefined, null],
    ];
    for (const [dim, mime, q, bg] of tries) {
      const out = encode(dim, mime, q, bg);
      if (isSafeLogo(out)) return out;
    }
    throw new Error('התמונה גדולה מדי גם אחרי כיווץ. כדאי לבחור לוגו פשוט יותר');
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
const toCfg = o => o ? { gan: o.name || '', g: Array.isArray(o.groups) ? o.groups : [], teachers: Array.isArray(o.teachers) ? o.teachers : [], phone: o.phone || '', emergency: o.emergency || '', mph: o.mph || '', kabat: !!o.owner, logo: isSafeLogo(o.logo) ? o.logo : '', ch: o.ch || '', remind: o.remind || 120, alerts: POL.normalizePolicies(o.alerts), t: o.nt || '', u: o.u || 0 } : null;
let org = oid ? LS.get('org:' + oid) : null;
let cfg = toCfg(org);
const appLink = () => location.origin + location.pathname;
const alertClickUrl = (targetOid = '', tid = '') => appLink() + '#open=board' + (targetOid ? '&oid=' + encodeURIComponent(targetOid) : '') + (tid ? '&tid=' + encodeURIComponent(tid) : '');
let openFromNotif = null;
const inviteLink = (key, who) => appLink() + '#' + ({ m: 'm', v: 'v' }[who] || 'j') + '=' + oid + '.' + key;
const monthOf = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const dayKey = (ms = Date.now()) => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const grpKey = (g = '') => { const s = cleanName(g); return s ? 'g_' + [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, '0')).join('') : 'g_default'; };
const attId = (day, g = '') => `${day}_${grpKey(g)}`;
const kidId = () => 'k' + Date.now().toString(36) + [...crypto.getRandomValues(new Uint8Array(4))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const attActor = () => role() === 'teacher' ? (me() || 'גננת') : 'מנהלת';
function attStats(roster, att) {
  const kids = Array.isArray(roster?.kids) ? roster.kids.filter(k => k && typeof k.id === 'string' && typeof k.n === 'string' && k.n) : [];
  const raw = att?.marks && typeof att.marks === 'object' ? att.marks : {};
  const marks = {};
  let present = 0, absent = 0;
  for (const k of kids) {
    if (raw[k.id] === 'in') { marks[k.id] = 'in'; present++; }
    else if (raw[k.id] === 'out') { marks[k.id] = 'out'; absent++; }
  }
  const total = kids.length, unmarked = Math.max(0, total - present - absent);
  return { kids, marks, present, absent, unmarked, total, done: total > 0 && unmarked === 0, by: att?.by || '', at: att?.at || 0 };
}
const attSending = new Set();
function getAttQueue(forOid = null) {
  const q = LS.get('attq') || [];
  return forOid ? q.filter(x => x && x.oid === forOid) : q.filter(Boolean);
}
function clearAttQueue(forOid = null) {
  if (!forOid) { LS.set('attq', null); return; }
  const left = (LS.get('attq') || []).filter(x => x && x.oid !== forOid);
  LS.set('attq', left.length ? left : null);
}
function hasPendingAtt(forOid, day, grp) {
  if (!forOid || !day) return false;
  const aid = attId(day, grp);
  return getAttQueue(forOid).some(x => x.aid === aid && x.patch && Object.keys(x.patch).length > 0);
}
function enqueueAttMarks(targetOid, day, grp, roster, patch) {
  const gid = grpKey(grp), aid = `${day}_${gid}`, now = Date.now();
  const q = LS.get('attq') || [];
  const idx = q.findIndex(x => x && x.oid === targetOid && x.aid === aid);
  const nextItem = idx >= 0
    ? { ...q[idx], patch: { ...(q[idx].patch || {}), ...patch }, roster: roster || q[idx].roster, by: attActor(), at: now }
    : { oid: targetOid, day, grp: cleanName(grp), gid, aid, patch: { ...patch }, roster: roster || null, by: attActor(), at: now };
  const updated = idx >= 0 ? q.map((x, i) => i === idx ? nextItem : x) : [...q, nextItem].slice(-80);
  LS.set('attq', updated);
  return nextItem;
}
function applyAttQueue(targetOid, day, docs = [], rosters = []) {
  const pending = getAttQueue(targetOid).filter(x => x.day === day);
  if (!pending.length) return docs;
  const byId = new Map((docs || []).map(d => [d.id, d]));
  for (const it of pending) {
    const cur = byId.get(it.aid) || null;
    const roster = (rosters || []).find(r => r.id === it.gid) || it.roster || null;
    const st = attStats(roster, { marks: { ...(cur?.marks || {}), ...(it.patch || {}) } });
    byId.set(it.aid, {
      id: it.aid, day: it.day, grp: it.grp, marks: st.marks, present: st.present, absent: st.absent,
      total: st.total, done: st.done, by: it.by || cur?.by || '', at: Math.max(it.at || 0, cur?.at || 0), _pending: true,
    });
  }
  return [...byId.values()];
}
async function attFlush() {
  if (attFlush.busy) return { synced: 0, pending: getAttQueue().length };
  const f = fb || await fbReady.catch(() => null);
  if (!f || !f.user?.()) return { synced: 0, pending: getAttQueue().length };
  clearTimeout(attFlush.t);
  attFlush.busy = true;
  let synced = 0, failed = false;
  try {
    for (const it of getAttQueue()) {
      const k = `${it.oid}:${it.aid}`;
      if (attSending.has(k)) continue;
      attSending.add(k);
      const snapPatch = { ...(it.patch || {}) };
      const snapAt = it.at;
      try {
        const doc = await f.mergeAttendance(it.oid, it.aid, it.gid, (cur, latestRoster) => {
          const st = attStats(latestRoster || it.roster, { marks: { ...(cur?.marks || {}), ...snapPatch } });
          return { day: it.day, grp: cleanName(it.grp), marks: st.marks, present: st.present, absent: st.absent, total: st.total, done: st.done, by: it.by || attActor(), at: Date.now(), uid: f.user().uid };
        });
        const curQ = LS.get('attq') || [];
        const nextQ = [];
        for (const x of curQ) {
          if (!x || x.oid !== it.oid || x.aid !== it.aid) { nextQ.push(x); continue; }
          if (x.at > snapAt) {
            const rem = {};
            for (const [kid, val] of Object.entries(x.patch || {})) if (snapPatch[kid] !== val) rem[kid] = val;
            if (Object.keys(rem).length) nextQ.push({ ...x, patch: rem });
          }
        }
        LS.set('attq', nextQ.length ? nextQ : null);
        synced++;
        if (doc?.done) cancelAttendance(it.grp, it.day);
      } catch (e) {
        if (e?.code === 'permission-denied' || e?.code === 'invalid-argument') {
          LS.set('attq', (LS.get('attq') || []).filter(x => !(x && x.oid === it.oid && x.aid === it.aid)));
        } else {
          failed = true;
        }
      } finally {
        attSending.delete(k);
      }
    }
  } finally {
    attFlush.busy = false;
  }
  if (synced) {
    attScreen.onFlush?.();
    homeScreen.onFlush?.();
    if (screen === 'dash') dashScreen.draw?.();
  }
  const left = getAttQueue().length;
  if (failed && left) attFlush.t = setTimeout(attFlush, RECHECK);
  else if (left && !failed) attFlush.t = setTimeout(attFlush, 200);
  return { synced, pending: left };
}
async function saveAttDoc(grp, roster, patch, day = dayKey()) {
  if (!fb?.user() || !oid) return { ok: false, queued: false };
  const mine = oid;
  enqueueAttMarks(mine, day, grp, roster, patch);
  const res = await attFlush();
  const stillPending = hasPendingAtt(mine, day, grp);
  return { ok: !stillPending, queued: stillPending, synced: res.synced };
}
function clearAttCache(id) {
  if (!id) return;
  store.del('rosters:' + id);
  clearAttQueue(id);
  const pfx = 'att:' + id + ':';
  for (const k of Object.keys(mem)) if (k.startsWith(pfx)) delete mem[k];
  try {
    const b = bag(), keys = [];
    for (let i = 0; i < b.length; i++) { const k = b.key(i); if (k?.startsWith(NS + pfx)) keys.push(k); }
    keys.forEach(k => b.removeItem(k));
  } catch { /* blocked */ }
}
function clearAllAttCaches() {
  clearAttQueue(null);
  for (const k of Object.keys(mem)) {
    if (k.startsWith('rosters:') || k.startsWith('att:')) delete mem[k];
  }
  try {
    const b = bag(), keys = [];
    for (let i = 0; i < b.length; i++) {
      const k = b.key(i);
      if (k && (k.startsWith(NS + 'rosters:') || k.startsWith(NS + 'att:'))) keys.push(k);
    }
    keys.forEach(k => b.removeItem(k));
  } catch { /* blocked */ }
}
const newTripId = () => Date.now().toString(36) + [...crypto.getRandomValues(new Uint8Array(8))].map(b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
function setOrg(o, r) {
  if (o !== oid) { oid = o; store.set('oid', o); org = LS.get('org:' + o); cfg = toCfg(org); }
  if (r) setRole(r);
  watch();
}
function watch() {
  watch.off?.(); watch.off = null;
  if (!fb || !oid) return;
  const mine = oid;
  watch.off = fb.watchOrg(oid, o => {
    if (oid !== mine || !o) return;
    const prevOrg = org ? { ...org, oid: mine } : null;
    org = o; LS.set('org:' + oid, o); cfg = toCfg(o);
    // council logo updates reach every open screen immediately without disturbing inputs or timers
    syncLogo(cfg.logo);
    if (role() === 'teacher' || role() === 'manager') {
      const alertsChanged = prevOrg && JSON.stringify(POL.normalizePolicies(prevOrg.alerts)) !== JSON.stringify(POL.normalizePolicies(o.alerts));
      if (alertsChanged) replanPolicies(prevOrg, orgForPolicies());
      else armAttendance(orgForPolicies());
    }
    // the security officer's number reaches the manager's settings by itself
    if (screen === 'setup' && $('#phone')?.disabled) $('#phone').value = telShow(o.phone || '');
    if (screen === 'setup' && $('#emergency')?.disabled) $('#emergency').value = telShow(o.emergency || '');
    if (screen === 'trip' && $('#emergencySlot')) $('#emergencySlot').innerHTML = emergencyButton();
    // a manager's change shows on the teachers' phones by itself; never while someone is typing
    if (document.activeElement?.matches?.('input, textarea')) return;
    if (screen === 'dash') dashScreen.draw?.();
    else if (['pick', 'home', 'orgs', 'loading'].includes(screen)) render();
  }, e => {
    // the manager disconnected the teachers' phones, or the security officer took this manager out
    if (e?.code !== 'permission-denied' || oid !== mine) return;
    clearAttCache(mine);
    const wasTeacher = role() === 'teacher';
    if (wasTeacher) {
      const curTrip = LS.get('trip');
      if (curTrip && (!curTrip.oid || curTrip.oid === mine)) LS.set('trip', null);
      const nextQ = (LS.get('fbq') || []).filter(x => x && x.oid !== mine);
      LS.set('fbq', nextQ);
      const wasNative = geo.native;
      geoStop(false, mine);
      if (!wasNative && nativeGeo()) {
        try { nativeGeo().stopTrip(JSON.stringify({ oid: mine, tripId: curTrip?.id || '', drop: false })); } catch {}
      }
    }
    store.del('oid'); LS.set('org:' + mine, null); oid = ''; org = null; cfg = null; mtab = 'dash';
    if (wasTeacher) { setRole(null); joinErr = store.get('myCode') ? 'הקוד שלך כבר לא פעיל. אם זו טעות, מבקשים מהמנהלת לשלוח אותו שוב' : 'הגישה לגן הוחלפה. צריך לפתוח את הקישור החדש שהמנהלת שלחה'; store.del('myCode'); }
    else toast('אין לך יותר גישה למקום הזה');
    render();
  });
}
const KEEP_H = 24;
const NTFY = 'https://ntfy.sh/';
const tripId = t => String(t.start) + '-' + [...String(t.by || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const fbqItems = (tid = '') => (LS.get('fbq') || []).filter(x => x && x.oid === oid && (!tid || x.tid === tid));
const fbqState = (tid = '') => {
  const items = fbqItems(tid);
  return { pending: items.length > 0, err: items.find(x => x.err)?.err || '', count: items.length };
};
function syncPendingUI() {
  if (screen === 'done') doneScreen.sync?.();
  else if (screen === 'trip') tripScreen.sync?.();
  else if (screen === 'home') homeScreen.syncQ?.();
}
function syncBannerHtml(tid = '') {
  const q = fbqState(tid);
  if (!q.pending && !q.err) return '';
  const isErr = !!q.err;
  return `<section class="sync-bar ${isErr ? 'err' : 'wait'}" id="syncBanner" role="status">
    <span class="si">${isErr ? I.alert : I.clock}</span>
    <div><b>${isErr ? 'שגיאה בשליחת הדיווח' : 'נשמר בטלפון, עדיין לא הגיע'}</b>
      <span>${isErr ? 'הדיווח נשמר בטלפון ולא נמחק. לוחצים לנסות שוב' : 'יישלח ללוח אוטומטית כשיחזור החיבור'}</span></div>
    <button type="button" class="btn soft sm" id="retrySend">לנסות שוב</button>
  </section>`;
}
function bindSyncRetry(root = app) {
  const b = root.querySelector('#retrySend');
  if (b) b.onclick = async () => {
    b.disabled = true;
    await fbFlush(true);
    if (document.body.contains(b)) b.disabled = false;
  };
}
// every report waits on the phone until the database has it, also across a closed app or no signal
function report(k, t, extra = {}) {
  if (!oid || !t.id) return;
  const at = extra.at || Date.now();
  let item;
  if (k === 'out') {
    item = { op: 'put', data: { by: t.by || me() || '', grp: t.grp || '', age: t.age || '', dest: t.dest, kids: t.kids, staff: t.staff, start: t.start, eta: t.eta || null, r: remindAt(t), status: 'out', back: null, at, month: monthOf(t.start) } };
  } else if (k === 'edit') {
    item = { op: 'patch', data: { dest: t.dest, kids: t.kids, staff: t.staff, eta: t.eta || null, r: remindAt(t), at, ...(extra.edits ? { edits: extra.edits } : {}) } };
  } else if (k === 'fix_back') {
    item = { op: 'patch', data: { back: extra.back, at, edits: extra.edits } };
  } else if (k === 'undo_back') {
    item = { op: 'patch', data: { status: 'out', back: null, at, edits: extra.edits } };
  } else if (k === 'undo_cancel') {
    item = { op: 'patch', data: { status: 'out', at, edits: extra.edits } };
  } else {
    item = { op: 'patch', data: { status: k, at, ...(k === 'back' ? { back: extra.back } : {}) } };
  }
  LS.set('fbq', [...(LS.get('fbq') || []), { oid, tid: t.id, n: at + Math.random(), ...item }].slice(-50));
  syncPendingUI();
  return fbFlush();
}
// give the database a moment to have the report before the phone moves on to another place
const settle = (...ps) => Promise.race([Promise.allSettled(ps), new Promise(r => setTimeout(r, 3000))]);
const sent = new Set();
const flushTid = new Set();
async function fbFlush(retryErr = false) {
  if (retryErr) {
    const q = (LS.get('fbq') || []).map(x => x ? { ...x, err: '' } : x);
    LS.set('fbq', q);
    syncPendingUI();
  }
  if (!DEMO && navigator.onLine === false) return;
  const f = fb || await fbReady.catch(() => null);
  if (!f) return;
  try { await f.anon(); } catch { return; }
  const tids = [...new Set((LS.get('fbq') || []).filter(Boolean).map(x => x.tid))];
  await Promise.all(tids.map(async tid => {
    if (flushTid.has(tid)) return;
    flushTid.add(tid);
    try {
      while (true) {
        if (!DEMO && navigator.onLine === false) break;
        const it = (LS.get('fbq') || []).find(x => x && x.tid === tid && !sent.has(x.n) && !x.err);
        if (!it) break;
        sent.add(it.n);
        try {
          if (it.op === 'put') await f.putTrip(it.oid, it.tid, { ...it.data, uid: f.user().uid });
          else await f.patchTrip(it.oid, it.tid, it.data);
          LS.set('fbq', (LS.get('fbq') || []).filter(x => x && x.n !== it.n));
          sent.delete(it.n);
          syncPendingUI();
        } catch (e) {
          sent.delete(it.n);
          // never drop a report silently: mark the error and keep it queued for retry
          const code = e?.code || 'error';
          LS.set('fbq', (LS.get('fbq') || []).map(x => x && x.n === it.n ? { ...x, err: code } : x));
          syncPendingUI();
          break;
        }
      }
    } finally {
      flushTid.delete(tid);
    }
  }));
}
// ---------- where a group on a trip is: the teacher's phone sends it while the app is open, the boards show it on a map ----------
// A web app gets the place only while it is on the screen, so the screen is kept on during a trip; a locked phone leaves its last place, greyed.
const GEO_EVERY = DEMO ? 3000 : 60000;
const geo = { tid: null, off: null, pingOff: null, pingSeen: 0, hb: null, last: null, prev: null, sent: 0, fail: 0, re: null, st: '', lock: null, native: false };
const nativeGeo = () => !DEMO && window.GanimAndroid && typeof window.GanimAndroid.startTrip === 'function' ? window.GanimAndroid : null;
window.__ganimAndroidGeo = st => {
  if (!geo.native || !geo.tid) return;
  if (['wait', 'on', 'weak', 'off', 'none'].includes(st)) {
    geo.st = st;
    geoPaint();
    if (st === 'off' || st === 'none') {
      const t = getTrip();
      if (t && t.id === geo.tid) rearmStaleGps(t, t.start || Date.now(), Date.now(), true);
    }
  }
};
const metres = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) * r / 2), y = (b.lat - a.lat) * r; return Math.hypot(x, y) * 6371000; };
// the live demo walks the group away from its place instead of asking the phone
const demoGeo = () => ({
  watchPosition(ok) {
    const step = () => { const t = getTrip(); if (!t) return; const [latitude, longitude] = top.ganimDemo.walk(oid, t.id, t.start, Date.now(), 8); ok({ coords: { latitude, longitude, accuracy: 14 }, timestamp: Date.now() }); };
    setTimeout(step, 400);
    return setInterval(step, GEO_EVERY);
  },
  clearWatch: id => clearInterval(id),
});
function geoSend(force) {
  const t = getTrip(), now = Date.now();
  if (!t || t.id !== geo.tid || !geo.last || !fb?.user() || !oid) return;
  // a fix the phone has not renewed keeps its own time, so the boards show it as old; a fresh one is asked for
  if (now - geo.last.t > 2 * GEO_EVERY) geo.ask?.();
  const moved = geo.prev && metres(geo.prev, geo.last) > 40 && now - geo.sent > 15000;
  if (!force && now - geo.sent < GEO_EVERY && !moved) return;
  geo.sent = now; geo.prev = { ...geo.last };
  const r = v => Math.round(v * 1e5) / 1e5;
  // the trip itself may not be in the database yet (weak signal): try again soon, then less often
  const again = () => { if (geo.tid !== t.id) return; geo.sent = 0; clearTimeout(geo.re); geo.re = setTimeout(() => geoSend(true), Math.min(60000, 3000 * 2 ** geo.fail++)); };
  if ((LS.get('fbq') || []).some(q => q.tid === t.id && q.op === 'put')) return again();
  fb.putLoc(oid, t.id, { lat: r(geo.last.lat), lng: r(geo.last.lng), acc: Math.min(100000, Math.round(geo.last.acc || 0)), at: Math.min(now, geo.last.t), uid: fb.user().uid }).then(() => { geo.fail = 0; rearmStaleGps(t, Math.min(now, geo.last.t), now); }, again);
}
async function awake(on) {
  try {
    if (!on) { const l = geo.lock; geo.lock = null; await l?.release(); return; }
    if (DEMO || !navigator.wakeLock || document.hidden || geo.lock) return;
    geo.lock = await navigator.wakeLock.request('screen');
    geo.lock.addEventListener('release', () => { geo.lock = null; geoPaint(); });
  } catch { geo.lock = null; }
  geoPaint();
}
function nativeStart(t) {
  const ng = nativeGeo();
  if (!t || !ng || !geo.native || geo.tid !== t.id || document.hidden) return;
  clearTimeout(geo.re);
  const retry = () => {
    if (!geo.native || geo.tid !== t.id || ng.isTracking?.() || document.hidden) return;
    geo.re = setTimeout(() => nativeStart(getTrip()), Math.min(60000, 3000 * 2 ** Math.min(5, geo.fail++)));
  };
  fbReady.then(f => f.authSession?.()).then(s => {
    if (!geo.native || geo.tid !== t.id || document.hidden) return;
    if (!oid || !s) return retry();
    try {
      const staleGpsArm = globalThis.GanimAlerts?.getStaleGpsArmSpec?.(oid, t.id, t.start || Date.now()) || null;
      if (staleGpsArm?.posts?.length) markArmedSids(oid, staleGpsArm.posts.map(p => p.sid));
      ng.startTrip(JSON.stringify({ oid, tripId: t.id, dest: t.dest || '', grp: t.grp || '', ...s, ...(staleGpsArm ? { staleGpsArm } : {}) }));
      geo.fail = 0;
      const st = ng.getStatus?.();
      if (['wait', 'on', 'weak', 'off', 'none'].includes(st)) { geo.st = st; geoPaint(); }
    } catch { geo.st = 'none'; geoPaint(); }
  }, retry);
}
function watchTripPing(t) {
  if (!fb?.watchPing || !oid || !t) return;
  const seenKey = `pingSeen:${oid}:${t.id}`;
  geo.pingSeen = +(LS.get(seenKey) || 0);
  geo.pingOff = fb.watchPing(oid, `${t.id}_teacher`, p => {
    if (!p || !p.at || p.at <= geo.pingSeen) return;
    geo.pingSeen = p.at;
    LS.set(seenKey, p.at);
    toast(`התראה מ${p.by}: נא לחדש עדכון GPS`);
    hasActivePushFor(alertTopic(me())).then(on => { if (!on) showBrowserNotif(`התראה מ${p.by} — נא לפתוח את האפליקציה`, `${p.by} ביקש לחדש שידור GPS — נא לפתוח את האפליקציה כעת`, `ping-${t.id}`); });
    geo.ask?.();
  }, () => {});
}
function geoStart(t) {
  if (!t || geo.tid === t.id) return geoPaint();
  geoStop();
  const ng = nativeGeo();
  if (ng) {
    Object.assign(geo, { tid: t.id, last: null, prev: null, sent: 0, fail: 0, st: 'wait', native: true });
    watchTripPing(t);
    geoPaint();
    nativeStart(t);
    return;
  }
  Object.assign(geo, { tid: t.id, last: null, prev: null, sent: 0, fail: 0, st: 'wait', native: false });
  const src = DEMO ? demoGeo() : navigator.geolocation;
  if (!src) { geo.st = 'none'; return geoPaint(); }
  const opts = { enableHighAccuracy: true, maximumAge: 15000, timeout: 60000 };
  const fix = pos => {
    if (geo.tid !== t.id) return;
    geo.last = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy, t: Date.now() };
    if (geo.st !== 'on') { geo.st = 'on'; geoPaint(); }
    geoSend(!geo.sent);
  };
  const miss = e => {
    if (geo.tid !== t.id) return;
    geo.st = e?.code === 1 ? 'off' : geo.last ? 'on' : 'weak';
    geoPaint();
  };
  // a phone standing still may not report again by itself
  geo.ask = () => { try { src.getCurrentPosition?.(fix, miss, opts); } catch {} };
  try {
    const id = src.watchPosition(fix, miss, opts);
    geo.off = () => src.clearWatch(id);
  } catch { geo.st = 'none'; }
  // listen for manual GPS pings from the officer/manager while the trip is out
  watchTripPing(t);
  geo.hb = setInterval(() => geoSend(false), DEMO ? 1500 : 20000);
  awake(true);
  geoPaint();
}
// drop: the trip ended, its place is taken off the map
function geoStop(drop, stopOid = oid) {
  const tid = geo.tid, wasNative = geo.native;
  geo.off?.(); geo.pingOff?.(); clearInterval(geo.hb); clearTimeout(geo.re);
  Object.assign(geo, { tid: null, off: null, pingOff: null, hb: null, last: null, prev: null, ask: null, st: '', native: false });
  awake(false);
  if (wasNative && nativeGeo()) {
    try { nativeGeo().stopTrip(JSON.stringify({ oid: stopOid || '', tripId: tid || '', drop: !!drop })); } catch {}
  }
  if (drop && tid && stopOid) fbReady.then(f => f.dropLoc(stopOid, tid)).catch(() => {});
}
const GEO_TXT = {
  wait: ['מאתרים את המיקום…', 'אם הטלפון שואל, מאשרים גישה למיקום'],
  on: ['המנהלת והקב"ט רואים אתכם במפה', 'המסך נשאר דלוק עד שחוזרים. האפליקציה צריכה להישאר פתוחה'],
  weak: ['אין קליטת GPS כרגע', 'ממשיכים לנסות לבד'],
  off: ['המיקום כבוי', 'כדי שיראו אתכם במפה: מאשרים גישה למיקום בהגדרות של הדפדפן, ולוחצים "לנסות שוב"'],
  none: ['הטלפון הזה לא שולח מיקום', 'הדיווח על הטיול נשמר כרגיל'],
};
function geoPaint() {
  const el = $('#geo');
  if (!el || !geo.st) return;
  let [b, sub] = GEO_TXT[geo.st];
  if (geo.native) {
    if (geo.st === 'on') sub = 'המיקום נשלח גם כשהמסך נעול (דרך ההתראה הקבועה), ונמחק מיד בחזרה. לא נשמר מסלול';
    else if (geo.st === 'wait') sub = 'אם הטלפון שואל, מאשרים גישה למיקום ולהתראות כדי לשלוח מיקום גם כשהמסך נעול';
    else if (geo.st === 'off') sub = 'כדי שיראו אתכם במפה גם כשהמסך נעול: מאשרים גישה למיקום ולוחצים "לנסות שוב"';
  } else if (geo.st === 'on' && !geo.lock && !DEMO) {
    // without a wake lock the phone may turn the screen off by itself
    sub = 'חשוב: לא לכבות את המסך ולא לסגור את האפליקציה עד שחוזרים';
  }
  el.className = 'geo ' + geo.st;
  el.innerHTML = `<span class="gpin">${I.pin}</span><div><b>${b}</b><span>${sub}</span></div>${geo.st === 'off' ? '<button type="button" class="link" id="geoAgain">לנסות שוב</button>' : ''}`;
  quiet(el);
  if ($('#geoAgain')) $('#geoAgain').onclick = () => { const t = getTrip(); if (geo.native) try { nativeGeo()?.requestPermissions?.(); } catch {} geoStop(); geoStart(t); };
}
// invite links: #j=<daycare>.<teacher key>, #m=<daycare>.<manager key>
const hashArg = (k, h = location.hash) => (h.replace(/^#/, '').split('&').find(x => x.startsWith(k + '=')) || '').slice(k.length + 1);
function takeOpenLink(h = location.hash) {
  const open = hashArg('open', h);
  if (open !== 'board') return false;
  const o = decodeURIComponent(hashArg('oid', h) || ''), tid = decodeURIComponent(hashArg('tid', h) || '');
  openFromNotif = { oid: /^[a-z0-9]{8,40}$/.test(o) ? o : '', tid: /^[a-z0-9_-]{1,64}$/i.test(tid) ? tid : '', at: Date.now() };
  store.set('ktab', 'dash');
  mtab = 'dash';
  if (role() === 'manager' && openFromNotif.oid && openFromNotif.oid !== oid) {
    const cached = LS.get('org:' + openFromNotif.oid);
    if (cached) setOrg(openFromNotif.oid, 'manager');
  }
  if (h === location.hash) try { history.replaceState(null, '', location.pathname + (DEMO || DEV_SLOT ? location.search : '')); } catch { /* ignore */ }
  return true;
}
function takeLink(h = location.hash) {
  if (takeOpenLink(h)) return true;
  const j = hashArg('j', h), m = hashArg('m', h), v = hashArg('v', h), [o, key] = (j || m || v).split('.');
  if (!o || !key || !/^[a-z0-9]{8,40}$/.test(o) || !/^[a-z0-9]{8,64}$/.test(key)) {
    if ((j || m || v) && h === location.hash) { try { history.replaceState(null, '', location.pathname + (DEMO || DEV_SLOT ? location.search : '')); } catch { /* ignore */ } joinErr = 'הקישור לא שלם. צריך לפתוח אותו שוב מההודעה בוואטסאפ, או לבקש מהמנהלת קישור חדש'; }
    return false;
  }
  try { history.replaceState(null, '', location.pathname + (DEMO || DEV_SLOT ? location.search : '')); } catch { /* ignore */ }
  if (j) { store.set('pendingJ', o + '.' + key); store.set('joinLink', appLink() + '#j=' + o + '.' + key); }
  else if (v) { store.set('pendingV', o + '.' + key); setRole('viewer'); }
  else { store.set('pendingM', o + '.' + key); setRole('manager'); }
  return true;
}
let joinErr = '';
async function finishJoin() {
  const f = await fbReady;
  // a link of another place opened during a trip waits until that trip is closed, so the return reaches the place it left from
  if (store.get('nextJ') && !getTrip()) { store.set('pendingJ', store.get('nextJ')); store.del('nextJ'); }
  const pm = store.get('pendingM'), pj = store.get('pendingJ'), pv = store.get('pendingV');
  if (pv && f.isManager() && role() === 'viewer') {
    const [o, key] = pv.split('.');
    try { await f.join(o, key, 'viewer'); store.del('pendingV'); toast('המקום נוסף ללוח שלך'); }
    catch (e) { if (e?.code !== 'unavailable') { store.del('pendingV'); toast('הקישור לא בתוקף. צריך לבקש מהמנהלת קישור חדש'); } }
  }
  if (pm && f.isManager() && role() !== 'viewer') {
    const [o, key] = pm.split('.');
    try { await f.join(o, key, 'manager'); store.del('pendingM'); setOrg(o, 'manager'); mtab = 'dash'; toast('הצטרפת לניהול המעון'); }
    catch (e) { if (e?.code !== 'unavailable') { store.del('pendingM'); toast('הקישור לא בתוקף. צריך לבקש קישור חדש'); } }
  }
  if (pj) {
    const [o, key] = pj.split('.');
    joinErr = '';
    if (oid && o !== oid && getTrip()) { store.set('nextJ', pj); store.del('pendingJ'); toast('יש טיול פתוח. קודם מסמנים שחזרתם, ואז הקישור החדש ייפתח'); }
    else try {
      await f.anon();
      const n = key.length === 8 ? await f.teacherOfCode(o, key) : '';
      await f.join(o, key, 'teacher', n);
      store.del('pendingJ');
      if (o !== oid) { setMe(null); LS.set('extraTeachers', []); LS.set('lastDone', null); LS.set('showDone', null); }
      // her own code: she is that teacher, no picking a name
      if (n) { setMe(n); store.set('myCode', n); } else store.del('myCode');
      const curTrip = getTrip(o);
      if (!curTrip) await restoreOpenTrip(f, o);
      else if (DEV_SLOT) {
        const open = await f.myOpenTrip?.(o).catch(() => undefined);
        if (open) LS.set('trip', tripFromDoc(o, open));
        else if (open === null && !(LS.get('fbq') || []).some(x => x.op === 'put' && x.oid === o && x.tid === curTrip.id)) LS.set('trip', null);
      }
      setOrg(o, 'teacher');
      // reports denied while she was disconnected go out now
      fbFlush(true); attFlush();
    } catch (e) {
      if (e?.code === 'permission-denied') { store.del('pendingJ'); joinErr = 'הקישור לא בתוקף. צריך לבקש מהמנהלת קישור חדש'; }
      else joinErr = 'אין חיבור לאינטרנט. מנסים שוב לבד כשהחיבור חוזר';
    }
  }
}
window.addEventListener('online', () => {
  fbFlush(true); attFlush();
  if (store.get('pendingJ') || store.get('pendingM') || store.get('pendingV')) finishJoin().then(() => render());
  if (geo.native && geo.tid && !nativeGeo()?.isTracking?.()) nativeStart(getTrip());
});

const remindAt = t => t.eta || t.start + (cfg?.remind || 120) * 60000;
function saveFile(name, mime, txt) {
  if (nativeGeo()?.saveFile) { try { nativeGeo().saveFile(name, mime, txt); return; } catch {} }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: mime }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}
function icsFile(t) {
  const f = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const at = Math.max(remindAt(t), Date.now() + 2 * 60000), url = appLink();
  const e = v => String(v).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const fold = l => { const out = []; let cur = '', n = 0; for (const ch of l) { const b = new TextEncoder().encode(ch).length; if (n + b > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += b; } out.push(cur); return out.join('\r\n'); };
  const txt = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//gan-trips//HE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:trip-${t.start}@gan-trips`, `DTSTAMP:${f(Date.now())}`, `DTSTART:${f(at)}`, `DTEND:${f(at + 15 * 60000)}`,
    `SUMMARY:${e('לעדכן חזרה מהטיול – ' + t.dest)}`, `DESCRIPTION:${e('חזרתם? לסמן "חזרנו לגן" באפליקציה: ' + url)}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e('לעדכן חזרה מהטיול – ' + t.dest)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n');
  saveFile('tizkoret-tiyul.ics', 'text/calendar;charset=utf-8', txt);
}
function showBrowserNotif(title, body, tag = 'trip', url = '') {
  if (DEMO || !('Notification' in window) || Notification.permission !== 'granted') return;
  const target = url || alertClickUrl(oid);
  const plain = () => {
    try {
      const n = new Notification(title, { body });
      n.onclick = () => { window.focus(); const u = new URL(target, location.href); if (takeOpenLink(u.hash)) render(); };
    } catch { /* not allowed here */ }
  };
  if (navigator.serviceWorker?.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, icon: 'icon-192.png', tag, requireInteraction: true, data: { url: target } })).catch(plain);
  else plain();
}
let notifTimer;
function scheduleNotif(t) {
  clearTimeout(notifTimer);
  if (DEMO || !('Notification' in window) || Notification.permission !== 'granted') return;
  const p = POL.normalizePolicies(cfg?.alerts).late_return;
  if (!p.enabled) return;
  const step = p.steps.find(s => s.role === 'teacher' && s.channels.includes('browser'));
  if (!step) return;
  const ms = remindAt(t) + step.after * 60000 - Date.now();
  if (ms <= 0 || ms > 2 ** 31 - 1) return;
  notifTimer = setTimeout(() => {
    if (!LS.get('trip')) return;
    showBrowserNotif('תזכורת: לעדכן חזרה מהטיול', `חזרתם מ${t.dest}? לסמן "חזרנו לגן" ולשלוח הודעה`, 'trip');
  }, ms);
}
// ---------- escalation alerts: data-driven policies routed through ntfy + browser notifications.
// Phones get push alerts through the free ntfy app, subscribed once to the teacher's, manager's, or officer's tenant-scoped channel ----------
const GRACE = 15 * 60000;
const graceMs = (o = org) => POL.lateGraceMs(o?.alerts || cfg?.alerts);
const nameKey = POL.nameKey;
const alertTopic = (who, r = who ? 'teacher' : 'manager', nt = cfg?.t) => POL.topicFor(nt, r, who);
const orgForPolicies = () => ({ ...(org || {}), oid, nt: cfg?.t || org?.nt || '', remind: cfg?.remind || org?.remind || 120, alerts: cfg?.alerts || org?.alerts });
function queueAlerts(items, allowAnyTopic = false) {
  if (!allowAnyTopic && !cfg?.t) return;
  const valid = items.filter(a => a && a.tp && a.sid);
  if (!valid.length) return;
  const made = Date.now(), delKeys = new Set(valid.filter(a => a.del).map(a => `${a.tp}:${a.sid}`));
  const newKeys = new Set(valid.map(a => `${a.tp}:${a.sid}:${a.del ? 1 : 0}`));
  const q = (LS.get('alerts') || []).filter(a => !(delKeys.has(`${a.tp}:${a.sid}`) && !a.del) && !newKeys.has(`${a.tp}:${a.sid}:${a.del ? 1 : 0}`) && made - a.made < KEEP_H * 3600000);
  LS.set('alerts', [...q, ...valid.map(a => ({ ...a, oid: a.oid || oid || '', made }))].slice(-300));
  flushAlerts();
}
function armedEntries(pid) {
  if (!pid) return [];
  const raw = LS.get('armed:' + pid) || {};
  const out = [];
  for (const [sid, val] of Object.entries(raw)) {
    if (val && typeof val === 'object' && val.tp) out.push({ sid, tp: val.tp });
  }
  return out;
}
function markArmedSids(pid, addItems = [], dropSids = [], now = Date.now()) {
  if (!pid) return {};
  const key = 'armed:' + pid;
  const cur = {};
  for (const [k, v] of Object.entries(LS.get(key) || {})) {
    const ts = typeof v === 'number' ? v : (v && typeof v.ts === 'number' ? v.ts : 0);
    if (ts && now - ts < 72 * 3600000) cur[k] = v;
  }
  for (const s of dropSids) delete cur[typeof s === 'string' ? s : s?.sid];
  for (const item of addItems) {
    const sid = typeof item === 'string' ? item : item?.sid;
    if (!sid) continue;
    const tp = typeof item === 'object' && item?.tp ? item.tp : (cur[sid]?.tp || '');
    cur[sid] = tp ? { ts: now, tp } : now;
  }
  LS.set(key, cur);
  return cur;
}
function rearmStaleGps(t, refAt, now = Date.now(), force = false) {
  const o = orgForPolicies();
  if (!o.oid || !o.nt || !t || t.status === 'back' || t.status === 'cancel') return { armed: false, throttled: false, ops: [] };
  const trip = { ...t, status: 'out' };
  const armKey = `gpsArm:${o.oid}:${trip.id || POL.tripKey(trip)}`;
  const lastRearmAt = +(LS.get(armKey) || 0);
  const res = POL.rearmStaleGpsDeadman(o, trip, refAt, o.alerts, now, lastRearmAt, { force });
  if (!res.armed) return res;
  LS.set(armKey, now);
  const posts = res.posts.filter(a => a.channels.includes('ntfy') && a.tp);
  const items = [
    ...res.dels,
    ...posts.map(a => ({ tp: a.tp, sid: a.sid, at: a.at, title: a.title, message: a.message, click: alertClickUrl(o.oid, t.id) })),
  ];
  markArmedSids(o.oid, posts.map(a => ({ sid: a.sid, tp: a.tp })), [], now);
  if (items.length) queueAlerts(items);
  return res;
}
function cancelStaleGps(t, targetOrg = orgForPolicies()) {
  const o = targetOrg?.oid ? targetOrg : orgForPolicies();
  if (!o.oid || !t) return [];
  const dels = POL.cancelStaleGpsDeadman(o, t, o.alerts, { all: true, armed: armedEntries(o.oid) });
  LS.set(`gpsArm:${o.oid}:${t.id || POL.tripKey(t)}`, null);
  markArmedSids(o.oid, [], dels.map(d => d.sid));
  if (dels.length) queueAlerts(dels, true);
  return dels;
}
async function fetchCompletedByDate(pid, now = Date.now(), days = 2) {
  const out = {};
  const f = fb || await fbReady.catch(() => null);
  for (let d = 0; d < days; d++) {
    const dKey = POL.dateKey(now + d * 86400000);
    let docs = null;
    if (f?.user?.() && f.getAttendance) {
      docs = await f.getAttendance(pid, dKey).catch(() => null);
    }
    if (!docs) docs = LS.get('att:' + pid + ':' + dKey) || [];
    docs = applyAttQueue(pid, dKey, docs, LS.get('rosters:' + pid) || []);
    const done = docs.filter(x => x && x.done).map(x => cleanName(x.grp));
    if (done.length) out[dKey] = [...new Set(done)].sort();
  }
  return out;
}
const attArmSeq = new Map();
async function armAttendance(targetOrg = orgForPolicies(), now = Date.now(), force = false, completedByDate = null) {
  if (!ATT_ON) return [];
  const pid = targetOrg?.oid || oid, nt = targetOrg?.nt || targetOrg?.t || '';
  if (!pid || !nt) return [];
  const seq = (attArmSeq.get(pid) || 0) + 1;
  attArmSeq.set(pid, seq);
  const doneMap = completedByDate || await fetchCompletedByDate(pid, now, 2);
  if (attArmSeq.get(pid) !== seq) return [];
  if (oid && targetOrg?.oid && oid !== pid) return [];
  const pol = POL.normalizePolicies(targetOrg.alerts);
  const today = POL.dateKey(now);
  const doneSig = Object.keys(doneMap).sort().map(d => `${d}:${[...(doneMap[d] || [])].sort().join(',')}`).join('|');
  const sig = `${today}|${JSON.stringify(pol.attendance)}|${(targetOrg.groups || []).map(g => `${g?.n}:${(g?.t || []).join(',')}`).join(';')}|${(targetOrg.teachers || []).join(',')}|done:${doneSig}`;
  const cacheKey = `attArm:${pid}`;
  if (!force && LS.get(cacheKey) === sig) return [];
  const planned = POL.planAttendanceSchedule({ ...targetOrg, oid: pid, nt }, pol, now, { days: 2, completedByDate: doneMap });
  LS.set(cacheKey, sig);
  const items = planned.map(a => ({ tp: a.tp, sid: a.sid, at: a.at, title: a.title, message: a.message, click: alertClickUrl(pid) }));
  markArmedSids(pid, planned.map(a => ({ sid: a.sid, tp: a.tp })), [], now);
  if (items.length) queueAlerts(items, true);
  return planned;
}
function cancelAttendance(groupName, dateStr = POL.dateKey(Date.now()), targetOrg = orgForPolicies()) {
  const pid = targetOrg?.oid || oid, nt = targetOrg?.nt || targetOrg?.t || '';
  if (!pid || !nt) return [];
  const dels = POL.cancelAttendanceAlerts({ ...targetOrg, oid: pid, nt }, groupName, dateStr, targetOrg.alerts, { all: true, armed: armedEntries(pid) });
  LS.set(`attArm:${pid}`, null);
  markArmedSids(pid, [], dels.map(d => d.sid));
  if (dels.length) queueAlerts(dels, true);
  return dels;
}
function scheduleAlerts(t, now = Date.now(), targetOrg = orgForPolicies()) {
  const o = targetOrg?.oid ? targetOrg : orgForPolicies();
  const planned = POL.planTripLateAlerts(o, t, o.alerts, now);
  const ntfyItems = planned.filter(a => a.channels.includes('ntfy') && a.tp).map(a => ({ tp: a.tp, sid: a.sid, at: a.at, title: a.title, message: a.message, click: alertClickUrl(o.oid, t.id) }));
  if (ntfyItems.length) {
    markArmedSids(o.oid, ntfyItems.map(a => ({ sid: a.sid, tp: a.tp })), [], now);
    queueAlerts(ntfyItems, true);
  }
  // In the Android APK, TripLocationService is the single owner of stale_gps dead-man's switch re-arming.
  if (!nativeGeo()) rearmStaleGps(t, t.start || now, now, true);
}
const cancelAlerts = (t, targetOrg = orgForPolicies()) => {
  const o = targetOrg?.oid ? targetOrg : orgForPolicies();
  const dels = POL.cancelTripLateAlerts(o, t, o.alerts, { all: true, armed: armedEntries(o.oid) });
  markArmedSids(o.oid, [], dels.map(d => d.sid));
  if (dels.length) queueAlerts(dels, true);
  if (nativeGeo() && geo.native && nativeGeo().isTracking?.()) {
    if (o.oid && t) {
      const staleDels = POL.cancelStaleGpsDeadman(o, t, o.alerts, { all: true, armed: armedEntries(o.oid) });
      LS.set(`gpsArm:${o.oid}:${t.id || POL.tripKey(t)}`, null);
      markArmedSids(o.oid, [], staleDels.map(d => d.sid));
    }
    return;
  }
  cancelStaleGps(t, o);
};
async function replanPolicies(prevOrg, nextOrg, now = Date.now()) {
  const pid = nextOrg?.oid || prevOrg?.oid || oid;
  const nt = nextOrg?.nt || nextOrg?.t || prevOrg?.nt || prevOrg?.t || '';
  if (!pid || !nt) return;
  const prevPol = POL.normalizePolicies(prevOrg?.alerts);
  const nextPol = POL.normalizePolicies(nextOrg?.alerts);
  const nextO = { ...nextOrg, oid: pid, nt, alerts: nextPol };
  const attChanged = JSON.stringify(prevPol.attendance) !== JSON.stringify(nextPol.attendance);
  const lateChanged = JSON.stringify(prevPol.late_return) !== JSON.stringify(nextPol.late_return);
  const gpsChanged = JSON.stringify(prevPol.stale_gps) !== JSON.stringify(nextPol.stale_gps);
  if (attChanged) {
    for (let d = 0; d < 2; d++) cancelAttendance('', POL.dateKey(now + d * 86400000), nextO);
    await armAttendance(nextO, now, true);
  }
  if (lateChanged || gpsChanged) {
    const localTrip = getTrip(pid);
    let tripsToReplan = localTrip ? [{ ...localTrip, status: 'out' }] : [];
    if (!tripsToReplan.length && role() === 'manager' && fb?.openTrips) {
      tripsToReplan = await fb.openTrips(pid).catch(() => []);
    }
    for (const t of tripsToReplan) {
      if (lateChanged) {
        const dels = POL.cancelTripLateAlerts(nextO, t, prevPol, { all: true, armed: armedEntries(pid) });
        markArmedSids(pid, [], dels.map(d => d.sid));
        if (dels.length) queueAlerts(dels, true);
        if (nextPol.late_return.enabled) {
          const planned = POL.planTripLateAlerts(nextO, t, nextPol, now);
          const ntfyItems = planned.filter(a => a.channels.includes('ntfy') && a.tp).map(a => ({ tp: a.tp, sid: a.sid, at: a.at, title: a.title, message: a.message, click: alertClickUrl(pid, t.id) }));
          if (ntfyItems.length) {
            markArmedSids(pid, ntfyItems.map(a => ({ sid: a.sid, tp: a.tp })), [], now);
            queueAlerts(ntfyItems, true);
          }
        }
        if (localTrip && t.id === localTrip.id) scheduleNotif(localTrip);
      }
      if (gpsChanged) {
        cancelStaleGps(t, nextO);
        if (nextPol.stale_gps.enabled && localTrip && t.id === localTrip.id && !nativeGeo()) {
          rearmStaleGps(t, geo.last?.at || t.start || now, now, true);
        }
      }
    }
  }
}
// Bridge hook for native Android TripLocationService (PR #11) and attendance completion callers.
// When the WebView is alive, TripLocationService can call onNativeLocationSaved(oid, tripId, locAt);
// when the WebView is killed in background, TripLocationService can read getStaleGpsArmSpec(oid, tripId, locAt)
// on trip start or reproduce the same sequence_ids to DELETE+POST directly to ntfy.
globalThis.GanimAlerts = {
  armAttendance: (now = Date.now(), force = false, completedByDate = null) => armAttendance(orgForPolicies(), now, force, completedByDate),
  cancelAttendance: (groupName, dateStr = POL.dateKey(Date.now())) => cancelAttendance(groupName, dateStr, orgForPolicies()),
  onNativeLocationSaved(targetOid, tripId, locAt, now = Date.now()) {
    const t = getTrip();
    if (!t || (targetOid && targetOid !== oid) || (tripId && t.id !== tripId)) return { armed: false, throttled: false, reason: 'no_matching_trip', ops: [] };
    return rearmStaleGps(t, typeof locAt === 'number' ? locAt : now, now, false);
  },
  getStaleGpsArmSpec(targetOid, tripId, locAt, now = Date.now()) {
    const o = orgForPolicies();
    const t = getTrip();
    if (!o.oid || !o.nt || !t || (targetOid && targetOid !== o.oid) || (tripId && t.id !== tripId)) return null;
    const throttleMs = POL.staleRearmThrottleMs(o.alerts);
    const refAt = locAt || now;
    return {
      ntfyBase: fb?.env?.ntfyRelay || NTFY,
      throttleMs,
      refAt,
      click: alertClickUrl(o.oid, t.id),
      dels: POL.cancelStaleGpsDeadman(o, t, o.alerts, { all: true, armed: armedEntries(o.oid) }),
      posts: POL.planStaleGpsDeadman(o, { ...t, status: 'out' }, refAt, o.alerts, now, { throttleMs }),
    };
  },
  cancelStaleGps: t => cancelStaleGps(t || getTrip()),
};
function triggerFewerChildrenAlerts(t, back, now = Date.now()) {
  const planned = POL.planFewerChildrenAlerts(orgForPolicies(), { ...t, back }, cfg?.alerts, now);
  const ntfyItems = planned.filter(a => a.channels.includes('ntfy') && a.tp).map(a => ({ tp: a.tp, sid: a.sid, ...(a.at ? { at: a.at } : {}), title: a.title, message: a.message, click: alertClickUrl(oid, t.id) }));
  if (ntfyItems.length) queueAlerts(ntfyItems);
  const curRole = role() === 'viewer' ? 'officer' : role();
  for (const a of planned) if (!a.scheduled && a.channels.includes('browser') && a.role === curRole) showBrowserNotif(a.title, a.message, a.sid, alertClickUrl(oid, t.id));
}
const alertNow = (title, message) => queueAlerts([{ tp: alertTopic(), sid: 'n' + Date.now().toString(36), title, message, click: alertClickUrl(oid) }]);
// Tenant-safe deduplicated escalation evaluator for live boards (dedup-safe fallback sharing sequence_ids with dead-man's switch)
function runEscalations(targetOrg, { trips = [], locs = [], attendance = null, now = Date.now(), policies = null, include = ['stale_gps', 'attendance'], armedSids = null, skipNtfyPolicies = [] } = {}) {
  const pid = targetOrg?.oid || oid;
  if (!pid || !targetOrg) return [];
  const key = 'esc:' + pid;
  const rawFired = LS.get(key) || {};
  const fired = {};
  for (const [k, ts] of Object.entries(rawFired)) if (typeof ts === 'number' && now - ts < KEEP_H * 3600000) fired[k] = ts;
  const mergedArmed = armedSids || LS.get('armed:' + pid) || null;
  const res = POL.evaluateEscalations({ org: { ...targetOrg, oid: pid }, trips, locs, attendance, policies: policies || targetOrg.alerts, now, fired, armedSids: mergedArmed });
  const due = res.due.filter(a => !include || include.includes(a.policy));
  const curRole = role() === 'viewer' ? 'officer' : role();
  const browserDue = res.all.filter(a => (!include || include.includes(a.policy)) && a.channels.includes('browser') && a.role === curRole && !fired['b:' + a.dedupKey] && !fired[a.dedupKey]);
  if (!due.length && !browserDue.length) return [];
  for (const a of due) fired[a.dedupKey] = now;
  for (const a of browserDue) fired['b:' + a.dedupKey] = now;
  LS.set(key, fired);
  const skipSet = new Set(skipNtfyPolicies || []);
  const ntfyItems = due.filter(a => !skipSet.has(a.policy) && a.channels.includes('ntfy') && a.tp).map(a => ({ tp: a.tp, sid: a.sid, ...(a.at ? { at: a.at } : {}), title: a.title, message: a.message, click: alertClickUrl(pid, a.tripId || '') }));
  if (ntfyItems.length) queueAlerts(ntfyItems, true);
  for (const a of browserDue) showBrowserNotif(a.title, a.message, a.sid, alertClickUrl(pid, a.tripId || ''));
  return due;
}
// Inside the Android app the alert leaves through the app: ntfy.sh refuses publishes from browsers.
const nativeAlerts = () => !DEMO && window.GanimAndroid && typeof window.GanimAndroid.sendAlert === 'function' ? window.GanimAndroid : null;
const alertWait = {};
window.__ganimAlertDone = (id, code) => { const f = alertWait[id]; if (f) { delete alertWait[id]; f(Number(code)); } };
function nativeSend(n, a) {
  return new Promise(res => {
    const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const t = setTimeout(() => { delete alertWait[id]; res(-1); }, 30000);
    alertWait[id] = c => { clearTimeout(t); res(c); };
    try {
      n.sendAlert(id, JSON.stringify(a.del ? { del: true, tp: a.tp, sid: a.sid }
        : { tp: a.tp, sid: a.sid, title: a.title, message: a.message, click: a.click, ...(a.at ? { delay: Math.round(Math.max(a.at, Date.now() + 15000) / 1000) } : {}) }));
    } catch { clearTimeout(t); delete alertWait[id]; res(-1); }
  });
}
async function flushAlerts() {
  if (DEMO) return;
  if (flushAlerts.busy) return;
  flushAlerts.busy = true;
  clearTimeout(flushAlerts.t);
  try {
    for (let q; (q = LS.get('alerts') || []).length;) {
      const a = q[0];
      // a send still on its way (the page just left for WhatsApp) must land before it is sent again, or the relay keeps both
      if (a.tried && Date.now() - a.tried < RECHECK) { flushAlerts.t = setTimeout(flushAlerts, RECHECK - (Date.now() - a.tried) + 200); break; }
      LS.set('alerts', q.map((x, i) => i ? x : { ...x, tried: Date.now() }));
      // ntfy.sh refuses publishes straight from a browser: alerts go through the alerts service (env ntfyRelay) with the member's sign-in; without it the Android app sends them itself
      const relay = alertsRelay(), n = relay ? null : nativeAlerts(), base = relay || NTFY;
      const tok = relay ? await Promise.resolve(fb?.user?.()?.getIdToken()).catch(() => '') : '';
      if (relay && !tok) { flushAlerts.t = setTimeout(flushAlerts, RECHECK); break; }
      const ao = a.oid || oid, headers = tok ? { Authorization: 'Bearer ' + tok, ...(ao ? { 'X-Ganim-Org': ao } : {}) } : undefined;
      const req = n ? nativeSend(n, a).then(c => ({ ok: c >= 200 && c < 300, status: c })) : a.del ? fetch(base + a.tp + '/' + a.sid, { method: 'DELETE', keepalive: true, headers })
        : fetch(base, { method: 'POST', keepalive: true, headers, body: JSON.stringify({ topic: a.tp, sequence_id: a.sid, title: a.title, message: a.message, click: a.click, tags: ['warning'], priority: 5, ...(a.at ? { delay: String(Math.round(Math.max(a.at, Date.now() + 15000) / 1000)) } : {}) }) });
      const ok = await req.then(r => r.ok || (r.status >= 400 && r.status < 500 && r.status !== 429 && r.status !== 401), () => false);
      if (!ok) { flushAlerts.t = setTimeout(flushAlerts, RECHECK); break; }
      LS.set('alerts', (LS.get('alerts') || []).filter(x => !(x.tp === a.tp && x.sid === a.sid && !x.del === !a.del)));
    }
  } finally { flushAlerts.busy = false; }
}
window.addEventListener('online', flushAlerts);
// Web Push through the alerts service: works on Android/desktop browsers and on an iPhone once the app is on the home screen
const alertsRelay = () => !DEMO ? ((!fb?.isProd && window.GANIM_ALERTS_RELAY) || fb?.env?.ntfyRelay || '') : '';
const hasWebPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushRelay = () => !DEV_SLOT && alertsRelay() && hasWebPush() ? alertsRelay() : '';
const isIOSSafariTab = () => isIOS && !standalone();
const pushReady = () => !!pushRelay() && !isIOSSafariTab();
const keyBytes = k => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(k.length / 4) * 4, '=')), c => c.charCodeAt(0));
async function getPushSub() {
  if (!hasWebPush()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration?.();
    return reg?.pushManager ? await reg.pushManager.getSubscription().catch(() => null) : null;
  } catch { return null; }
}
async function hasActivePushFor(tp) {
  if (!tp || !pushReady() || Notification.permission !== 'granted') return false;
  if (!(LS.get('pushTopics') || []).includes(tp)) return false;
  return !!(await getPushSub());
}
function syncAlertState(topics = []) {
  const list = [...new Set((topics || []).filter(Boolean))];
  if (!list.length) return { code: 'empty', tone: '', via: '', label: 'עוד אין גנים להפעלת התראות' };
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const pushList = LS.get('pushTopics') || [];
  const allPush = pushReady() && perm === 'granted' && list.every(t => pushList.includes(t));
  const allPushVerified = allPush && list.every(t => LS.get('alertVerified:' + t)?.via === 'push');
  const allNtfyVerified = list.every(t => LS.get('alertVerified:' + t)?.via === 'ntfy');
  const anyNtfyPending = list.some(t => !!LS.get('ntfyPending:' + t));
  if (allPushVerified) return { code: 'on', tone: 'ok', via: 'push', label: 'מופעלות בטלפון הזה (אושר)' };
  if (allNtfyVerified) return { code: 'on', tone: 'ok', via: 'ntfy', label: 'מופעלות דרך ntfy (אושר)' };
  if (allPush) return { code: 'untested', tone: 'warn', via: 'push', label: 'הופעלו — נותר לשלוח בדיקה ולאשר קבלה' };
  if (perm === 'denied' && !isIOSSafariTab()) return { code: 'denied', tone: 'bad', via: '', label: 'חסומות בהגדרות הדפדפן' };
  if (isIOSSafariTab()) return { code: 'ios_safari', tone: 'warn', via: '', label: 'באייפון יש להוסיף למסך הבית' };
  if (anyNtfyPending) return { code: 'pending', tone: 'warn', via: 'ntfy', label: 'נפתח ntfy — ממתין לבדיקה ואישור קבלה' };
  return { code: 'off', tone: '', via: '', label: 'לא מופעלות בטלפון הזה' };
}
async function checkDeviceAlerts(topics = []) {
  const list = [...new Set((topics || []).filter(Boolean))];
  const base = syncAlertState(list);
  const sub = pushReady() && 'Notification' in window && Notification.permission === 'granted' ? await getPushSub() : null;
  if ((base.code === 'on' || base.code === 'untested') && base.via === 'push' && !sub) {
    // browser push subscription was revoked or cleared — do not claim active
    const cur = (LS.get('pushTopics') || []).filter(t => !list.includes(t));
    LS.set('pushTopics', cur);
    const next = syncAlertState(list);
    return { ...next, subActive: false, iosTab: isIOSSafariTab(), canPush: pushReady(), hasRelay: !!alertsRelay(), nativeApp: !!nativeAlerts() };
  }
  return { ...base, subActive: !!sub, iosTab: isIOSSafariTab(), canPush: pushReady(), hasRelay: !!alertsRelay(), nativeApp: !!nativeAlerts() };
}
function escalationSummary(r = 'manager', policies = null) {
  const pol = POL.normalizePolicies(policies || cfg?.alerts);
  const stepMin = rule => {
    const s = (rule?.steps || []).find(x => x.role === r);
    return s ? s.after : null;
  };
  const parts = [];
  if (pol.late_return.enabled) {
    const m = stepMin(pol.late_return);
    if (m != null) parts.push(m === 0 ? 'מיד כשעובר זמן החזרה' : `באיחור בחזרה (אחרי ${m} דק')`);
  }
  if (pol.stale_gps.enabled) {
    const m = stepMin(pol.stale_gps);
    if (m != null) {
      const tot = pol.stale_gps.threshold + m;
      parts.push(`כשאין עדכון מיקום מעל ${tot} דק'`);
    }
  }
  if (pol.fewer_children.enabled) {
    const m = stepMin(pol.fewer_children);
    if (m != null) parts.push(m === 0 ? 'מיד אם חזרו פחות ילדים' : `אחרי ${m} דק' אם חזרו פחות ילדים`);
  }
  if (!parts.length) return 'מתי הטלפון מצלצל? לפי כללי ההסלמה שהוגדרו למעון.';
  const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} או ${parts.at(-1)}`;
  return `מתי הטלפון מצלצל? ${joined}.`;
}
async function pushRegister(topics = [], ask = false, targetOid = oid) {
  const relay = pushRelay();
  if (!relay || !pushReady()) return false;
  if (Notification.permission !== 'granted') {
    if (!ask || await Notification.requestPermission() !== 'granted') return false;
  }
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = await (await fetch(relay + 'key')).json();
  if (!publicKey) return false;
  let sub = await reg.pushManager.getSubscription();
  if (sub && LS.get('pushKey') !== publicKey) { await sub.unsubscribe().catch(() => {}); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  LS.set('pushKey', publicKey);
  const tok = await fb?.user?.()?.getIdToken();
  if (!tok) return false;
  const ao = targetOid || oid;
  const post = list => fetch(relay + 'sub', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, ...(ao ? { 'X-Ganim-Org': ao } : {}) }, body: JSON.stringify({ topics: list, sub: sub.toJSON() }) });
  const all = [...new Set([...(LS.get('pushTopics') || []), ...topics])].slice(-12);
  let r = await post(all);
  // a topic this user may no longer follow (left a facility) is dropped, the rest stay
  if (r.status === 403 && topics.length && all.length > topics.length) { r = await post(topics); if (r.ok) LS.set('pushTopics', topics); return r.ok; }
  if (r.ok) LS.set('pushTopics', all);
  return r.ok;
}
const pushRefresh = () => { if ((LS.get('pushTopics') || []).length && pushReady() && Notification.permission === 'granted') pushRegister().catch(() => {}); };
async function sendTestAlert(tp, { oid: targetOid = oid, roleLabel = '' } = {}) {
  const relay = alertsRelay();
  const sid = 'test' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const title = 'בדיקת התראות — יוצאים לטיול';
  const message = `התראת בדיקה${roleLabel ? ' (' + roleLabel + ')' : ''}. אם הודעה זו הגיעה לטלפון, ההתראות פועלות.`;
  const link = appLink();
  const click = link.startsWith('https://') ? link : '';
  if (relay) {
    const tok = await Promise.resolve(fb?.user?.()?.getIdToken()).catch(() => '');
    if (!tok) return { ok: false, reason: 'auth', text: 'צריך להתחבר מחדש כדי לשלוח התראת בדיקה' };
    const ao = targetOid || oid;
    const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok, ...(ao ? { 'X-Ganim-Org': ao } : {}) };
    const body = { topic: tp, sequence_id: sid, title, message, tags: ['warning'], priority: 5, ...(click ? { click } : {}) };
    try {
      const r = await fetch(relay, { method: 'POST', headers, body: JSON.stringify(body) });
      if (r.ok) return { ok: true, via: 'worker' };
      if (r.status === 401 || r.status === 403) return { ok: false, status: r.status, reason: 'auth', text: 'אין הרשאה לשלוח התראה לערוץ הזה' };
      if (r.status === 429) return { ok: false, status: r.status, reason: 'rate', text: 'נשלחו יותר מדי הודעות. מנסים שוב בעוד דקה' };
      return { ok: false, status: r.status, reason: 'server', text: 'שרת ההתראות החזיר שגיאה. מנסים שוב בעוד רגע' };
    } catch {
      return { ok: false, reason: 'network', text: 'אין חיבור לשרת ההתראות. בודקים את האינטרנט ומנסים שוב' };
    }
  }
  const n = nativeAlerts();
  if (n) {
    const code = await nativeSend(n, { tp, sid, title, message, click: click || link });
    return code >= 200 && code < 300 ? { ok: true, via: 'native' } : { ok: false, status: code, reason: 'native', text: 'לא הצלחנו לשלוח התראת בדיקה. בודקים את החיבור' };
  }
  return { ok: false, reason: 'no_relay', text: 'שירות ההתראות אינו מוגדר בסביבה זו' };
}
function alertBtnLabel(st, r = 'manager') {
  if (st.code === 'on') return 'התראות בטלפון הזה: מופעלות';
  if (st.code === 'untested') return 'התראות הופעלו — נדרשת בדיקה';
  if (st.code === 'pending') return 'התראות: ממתין לאישור קבלה';
  if (st.code === 'denied') return 'התראות חסומות בדפדפן הזה';
  if (st.code === 'ios_safari') return 'התראות באייפון: להוסיף למסך הבית';
  if (st.code === 'empty') return 'התראות קב"ט בטלפון הזה';
  return r === 'teacher' ? 'התראה לטלפון אם שכחתי לסמן חזרה' : 'הפעלת התראות בטלפון הזה';
}
function alertsBarHtml(id, topics, r = 'officer') {
  const st = syncAlertState(topics);
  const cls = st.tone === 'ok' ? ' ok' : st.tone === 'bad' ? ' bad' : '';
  const title = r === 'officer' ? 'התראות קב"ט בטלפון הזה' : 'התראות מנהלת בטלפון הזה';
  return `<button type="button" class="al-bar${cls}" id="${id}" data-al-role="${r}"><span class="al-ic">${I.bell}</span><span><b>${title}: ${esc(st.label)}</b><small>${st.code === 'on' ? 'לחיצה לשליחת הודעת בדיקה או רענון' : 'לחיצה להפעלה, בדיקה ואישור קבלה'}</small></span>${I.chev}</button>`;
}
function alertsCardHtml(id, btnId, topics, r = 'manager', policies = null) {
  const st = syncAlertState(topics);
  const tone = st.tone ? ' ' + st.tone : '';
  const title = r === 'officer' ? 'התראות קב"ט בטלפון הזה' : 'התראות בטלפון הזה';
  const sub = r === 'officer' ? 'הסלמות מכל הגנים והמעונות שלך ישירות לטלפון הזה' : 'קבלת התראה לטלפון הזה באיחור, אובדן GPS או חסר ילדים';
  return `<section class="card" id="${id}">
    ${head(I.bell, title, sub, st.tone === 'ok' ? 'g' : st.tone === 'bad' ? 'r' : 'o')}
    <div class="al-st${tone}" data-al-st><div><b>מצב בטלפון הזה: ${esc(st.label)}</b></div></div>
    <p class="al-exp">${esc(escalationSummary(r, policies))}</p>
    <button type="button" class="btn ${st.code === 'on' ? 'sec' : 'ok'}" id="${btnId}">${I.bell}${esc(st.code === 'on' ? 'בדיקת התראה וניהול' : 'הפעלה ובדיקת התראות')}</button>
  </section>`;
}
function refreshAlertEl(el, topics, r = 'manager', kind = 'btn') {
  if (!el) return;
  checkDeviceAlerts(topics).then(st => {
    if (!el.isConnected) return;
    if (kind === 'bar') {
      el.classList.toggle('ok', st.tone === 'ok');
      el.classList.toggle('bad', st.tone === 'bad');
      const b = el.querySelector('b'), sm = el.querySelector('small');
      if (b) b.textContent = `${r === 'officer' ? 'התראות קב"ט בטלפון הזה' : 'התראות מנהלת בטלפון הזה'}: ${st.label}`;
      if (sm) sm.textContent = st.code === 'on' ? 'לחיצה לשליחת הודעת בדיקה או רענון' : 'לחיצה להפעלה, בדיקה ואישור קבלה';
    } else if (kind === 'card') {
      const box = el.querySelector('[data-al-st]');
      if (box) { box.className = 'al-st' + (st.tone ? ' ' + st.tone : ''); box.innerHTML = `<div><b>מצב בטלפון הזה: ${esc(st.label)}</b></div>`; }
      const btn = el.querySelector('button');
      if (btn) { btn.className = 'btn ' + (st.code === 'on' ? 'sec' : 'ok'); btn.innerHTML = I.bell + esc(st.code === 'on' ? 'בדיקת התראה וניהול' : 'הפעלה ובדיקת התראות'); }
    } else {
      el.classList.toggle('on', st.code === 'on');
      el.innerHTML = I.bell + esc(alertBtnLabel(st, r));
    }
  }).catch(() => {});
}
function alertSheet(who, r = who ? 'teacher' : 'manager', nt = cfg?.t, placeName = '', opts = {}) {
  const items = Array.isArray(opts.items) ? opts.items.filter(x => x?.tp) : [];
  const singleTp = !items.length ? alertTopic(who, r, nt) : '';
  const topics = items.length ? items.map(x => x.tp) : (singleTp ? [singleTp] : []);
  const primaryTp = topics[0] || '';
  const primaryOid = items[0]?.oid || opts.oid || oid || '';
  const roleLabel = r === 'officer' ? 'קב"ט' : who ? who : 'מנהלת';
  const mine = r === 'officer' ? `של הקב"ט${placeName ? ' · ' + placeName : items.length > 1 ? ` (${items.length} גנים)` : items[0]?.name ? ' · ' + items[0].name : ''}` : who ? `של ${who}` : 'של המנהלת';
  const subTxt = r === 'officer'
    ? (items.length > 1 ? `הפעלה ובדיקה לכל ${items.length} הגנים והמעונות שלך בטלפון הזה` : `הפעלה ובדיקה בטלפון הזה${placeName ? ' · ' + placeName : ''}`)
    : who ? 'הפעלה ובדיקה בטלפון הזה כדי לקבל תזכורת בזמן' : 'הפעלה ובדיקה בטלפון הזה להתראות מהמעון';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'קבלת התראות');
  let testSent = false;
  let lastVia = '';
  const renderSheet = st => {
    const tone = st.tone ? ' ' + st.tone : '';
    const hasPlaces = topics.length > 0;
    const canTest = hasPlaces && (st.hasRelay || st.nativeApp) && (st.via === 'push' || st.code === 'pending' || st.code === 'on' || !st.canPush);
    const ntfyOpen = !st.canPush && !st.iosTab;
    sheet.innerHTML = `<div class="card"><div class="grab"></div>
      ${head(I.bell, 'התראות לטלפון הזה', subTxt, st.tone === 'ok' ? 'g' : st.tone === 'bad' ? 'r' : 'o')}
      <div class="al-st${tone}" id="alStatus"><div><b>מצב בטלפון הזה: ${esc(st.label)}</b><small>${
        st.code === 'on' ? 'התראות מאושרות ופועלות במכשיר הזה'
          : st.code === 'untested' ? 'שלחו הודעת בדיקה ולחצו "קיבלתי" כדי להשלים את האימות'
          : st.code === 'pending' ? 'לאחר לחיצה על Subscribe ב-ntfy, שלחו הודעת בדיקה ואשרו שקיבלתם'
          : st.code === 'denied' ? 'יש לפתוח את הגדרות האתר בדפדפן ולאפשר התראות (Notifications)'
          : st.code === 'ios_safari' ? 'התראות דחיפה עובדות באייפון רק מתוך האפליקציה במסך הבית'
          : st.code === 'empty' ? 'פתחו גן חדש או קבלו קישור צפייה ממנהלת, ואז הפעילו התראות כאן'
          : 'כדי לקבל התראות במכשיר הזה, מפעילים, שולחים בדיקה ומאשרים קבלה'
      }</small></div></div>
      <p class="al-exp" id="alExp">${esc(escalationSummary(r, opts.policies))}</p>
      ${st.iosTab ? `<div class="al-ios" id="iosGuide">
        <b>בדפדפן Safari באייפון אי אפשר לקבל התראות דחיפה (Web Push).</b>
        <ol class="steps">
          <li><span>לוחצים על כפתור השיתוף (<b>שתף</b>) בתחתית המסך.</span></li>
          <li><span>בוחרים <b>הוספה למסך הבית</b> ולוחצים <b>הוסף</b>.</span></li>
          <li><span>פותחים את האפליקציה מהאייקון במסך הבית וחוזרים לכאן להפעיל התראות.</span></li>
        </ol>
      </div>` : ''}
      ${hasPlaces ? `<div class="al-acts">
        ${st.canPush ? `<button type="button" class="btn ${st.via === 'push' ? 'sec' : 'ok'}" id="push">${I.bell}${st.via === 'push' ? 'רענון חיבור התראות בטלפון הזה' : 'הפעלת התראות בטלפון הזה'}</button>` : ''}
        ${st.hasRelay || st.nativeApp ? `<button type="button" class="btn ${st.code === 'untested' || st.code === 'pending' ? 'ok' : 'sec'}" id="testAlert"${canTest ? '' : ' disabled'}>${I.bell}שליחת התראת בדיקה</button>` : ''}
        ${testSent && st.code !== 'on' ? `<button type="button" class="btn ok" id="confirmAlert">${I.check}קיבלתי את ההתראה</button>` : ''}
      </div>` : ''}
      <div class="al-msg" id="alMsg" hidden></div>
      ${hasPlaces ? `<details class="al-det"${ntfyOpen ? ' open' : ''}><summary>${st.canPush || st.iosTab ? 'או דרך האפליקציה ntfy' : 'הפעלה דרך האפליקציה ntfy'}</summary>
        ${items.length > 1 ? '<p class="hint">לרישום ב-ntfy לכל גן בנפרד, בוחרים גן בלשונית "גנים וקודים". כאן נפתח הערוץ של הגן הראשון.</p>' : ''}
        <ol class="steps">
          <li><span>מתקינים את האפליקציה החינמית <b>ntfy</b>. פעם אחת בלבד.</span>
            <a class="btn soft" id="store" href="${isIOS ? 'https://apps.apple.com/app/ntfy/id1625396347' : 'https://play.google.com/store/apps/details?id=io.heckel.ntfy'}" target="_blank" rel="noopener">${I.plus}התקנת ntfy</a></li>
          <li><span>חוזרים לכאן, נרשמים ב-ntfy, ואז שולחים התראת בדיקה ומאשרים "קיבלתי":</span>
            ${isIOS ? `<button type="button" class="btn soft" id="sub">${I.copy}העתקת שם הערוץ ל-ntfy</button><small class="hint">ב-ntfy לוחצים על <b>+</b>, מדביקים ולוחצים Subscribe — ואז חוזרים לכאן לבדיקה</small>`
              : `<a class="btn soft" id="sub" href="ntfy://ntfy.sh/${esc(encodeURIComponent(primaryTp))}?display=${encodeURIComponent('טיולים ' + mine)}">${I.bell}פתיחת הערוץ ב-ntfy</a>`}</li>
        </ol>
      </details>` : ''}
      <div class="center"><button type="button" class="link" id="subNo">סגירה</button></div></div>`;
    const msgEl = sheet.querySelector('#alMsg');
    const showMsg = (text, cls = '') => { if (!msgEl) return; msgEl.textContent = text; msgEl.className = 'al-msg' + (cls ? ' ' + cls : ''); msgEl.hidden = false; };
    sheet.querySelector('#subNo').onclick = close;
    const subBtn = sheet.querySelector('#sub');
    if (subBtn) subBtn.addEventListener('click', () => {
      // Never mark "מופעלות" just from tapping the ntfy link — wait for test + user confirmation
      for (const t of topics) LS.set('ntfyPending:' + t, Date.now());
      lastVia = 'ntfy';
      if (isIOS) copyText(primaryTp, 'הועתק. מדביקים ב-ntfy, לוחצים Subscribe וחוזרים לבדיקה');
      opts.onUpdate?.();
      checkDeviceAlerts(topics).then(next => {
        renderSheet(next);
        showMsg('נפתח ntfy. אחרי שלוחצים Subscribe באפליקציה, לוחצים כאן על "שליחת התראת בדיקה" ואז "קיבלתי את ההתראה".');
      });
    });
    const pushBtn = sheet.querySelector('#push');
    if (pushBtn) pushBtn.onclick = async () => {
      pushBtn.disabled = true;
      const ok = await pushRegister(topics, true, primaryOid).catch(() => false);
      pushBtn.disabled = false;
      if (ok) {
        lastVia = 'push';
        opts.onUpdate?.();
        const next = await checkDeviceAlerts(topics);
        renderSheet(next);
        showMsg('ההתראות הופעלו בטלפון הזה! עכשיו לוחצים על "שליחת התראת בדיקה" כדי לוודא שההתראה באמת מגיעה.', 'ok');
      } else {
        const denied = 'Notification' in window && Notification.permission === 'denied';
        const next = await checkDeviceAlerts(topics);
        renderSheet(next);
        showMsg(denied ? 'ההתראות חסומות בהגדרות הדפדפן. צריך לאשר אותן שם ולנסות שוב.' : 'לא הצלחנו להפעיל. בודקים את החיבור ומנסים שוב.', 'bad');
      }
    };
    const testBtn = sheet.querySelector('#testAlert');
    if (testBtn) testBtn.onclick = async () => {
      testBtn.disabled = true;
      showMsg('שולח התראת בדיקה דרך השרת…');
      const res = await sendTestAlert(primaryTp, { oid: primaryOid, roleLabel });
      testBtn.disabled = false;
      if (res.ok) {
        testSent = true;
        if (!lastVia) lastVia = st.via || (st.canPush && st.subActive ? 'push' : 'ntfy');
        const next = await checkDeviceAlerts(topics);
        renderSheet(next);
        showMsg('התראת בדיקה נשלחה דרך השרת! היא אמורה להופיע בטלפון תוך שניות. אם הגיעה, לחצו "קיבלתי את ההתראה".', 'ok');
      } else {
        showMsg(res.text || 'שליחת התראת הבדיקה נכשלה.', 'bad');
      }
    };
    const confirmBtn = sheet.querySelector('#confirmAlert');
    if (confirmBtn) confirmBtn.onclick = async () => {
      const via = lastVia || (st.via === 'push' ? 'push' : 'ntfy');
      const at = Date.now();
      for (const t of topics) {
        LS.set('alertVerified:' + t, { via, at });
        LS.set('ntfyPending:' + t, null);
      }
      testSent = false;
      opts.onUpdate?.();
      const next = await checkDeviceAlerts(topics);
      renderSheet(next);
      showMsg('מעולה! ההתראות מאושרות ופועלות בטלפון הזה.', 'ok');
      toast('ההתראות אושרו בטלפון הזה');
    };
  };
  document.body.appendChild(sheet);
  const close = () => { sheet.classList.add('out'); setTimeout(() => sheet.remove(), 200); };
  sheet.onclick = e => { if (e.target === sheet) close(); };
  sheet.onkeydown = e => { if (e.key === 'Escape') close(); };
  renderSheet({ ...syncAlertState(topics), subActive: false, iosTab: isIOSSafariTab(), canPush: pushReady(), hasRelay: !!alertsRelay(), nativeApp: !!nativeAlerts() });
  checkDeviceAlerts(topics).then(st => { if (sheet.isConnected) renderSheet(st); }).catch(() => {});
  (sheet.querySelector('#push') || sheet.querySelector('#testAlert') || sheet.querySelector('#store') || sheet.querySelector('#subNo'))?.focus();
}

const placeLines = t => t.grp ? `מעון: ${cfg.gan}\nגן: ${grpLabel(t.grp, t.age)}` : `גן: ${cfg.gan}`;
const outMsg = t => `🚌 *יציאה לטיול*\n${placeLines(t)}\nגננת: ${t.by || me()}\nיעד: ${t.dest}\nילדים: ${t.kids}\nאנשי צוות: ${t.staff}\nשעת יציאה: ${when(t.start)}` + (t.eta ? `\nחזרה משוערת: ${when(t.eta, t.start)}` : '');

I.x = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
I.search = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
I.share = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/></svg>';
I.home = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11.2L12 4.2l8.5 7v8.3a1.5 1.5 0 01-1.5 1.5h-4.5v-5.5a2.5 2.5 0 00-5 0V21H5a1.5 1.5 0 01-1.5-1.5z" fill="currentColor" fill-opacity=".16"/></svg>';
I.chev = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
I.fwd = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
I.phone = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/></svg>';
I.link = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4.5 4.5 0 006.4 0l3-3a4.5 4.5 0 00-6.4-6.4l-1 1M14 10a4.5 4.5 0 00-6.4 0l-3 3a4.5 4.5 0 006.4 6.4l1-1"/></svg>';

const initial = s => esc([...String(s)][0] || '?');
const avatar = (n, cls = '') => `<span class="av ${cls}" style="--c:${color(n)}">${initial(n)}</span>`;

// one bottom sheet for every question: no browser popups
function openSheet(html, label) {
  document.querySelector('.sheet')?.remove();
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); if (label) sheet.setAttribute('aria-label', label);
  sheet.innerHTML = `<div class="card"><div class="grab"></div>${html}</div>`;
  document.body.appendChild(sheet);
  sheet.close = () => { if (!sheet.isConnected || sheet.classList.contains('out')) return; sheet.classList.add('out'); sheet.dispatchEvent(new Event('closed')); setTimeout(() => sheet.remove(), 200); };
  sheet.onclick = e => { if (e.target === sheet) sheet.close(); };
  sheet.onkeydown = e => {
    if (e.key === 'Escape') return sheet.close();
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('button, a[href], input, select, textarea')].filter(x => !x.disabled && x.offsetParent);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  };
  return sheet;
}
// resolves true (or the typed text) on the main button, false (or null) otherwise
function ask({ title, text = '', ok = 'אישור', no = 'ביטול', danger = false, input = null }) {
  return new Promise(res => {
    const sheet = openSheet(`<h2 class="sh">${title}</h2>${text ? `<p class="sp">${text}</p>` : ''}
      ${input ? inp(input.icon || I.wa, `<input id="sheetIn" ${input.attrs || ''} value="${esc(input.value || '')}" placeholder="${esc(input.ph || '')}">`) : ''}
      <button class="btn${danger ? ' danger' : ''}" id="sheetOk">${ok}</button><button class="btn sec" id="sheetNo">${no}</button>`, title.replace(/<[^>]*>/g, ''));
    let done = false;
    const fin = v => { if (!done) { done = true; res(v); } };
    sheet.addEventListener('closed', () => fin(input ? null : false));
    sheet.querySelector('#sheetOk').onclick = () => { fin(input ? sheet.querySelector('#sheetIn').value : true); sheet.remove(); };
    sheet.querySelector('#sheetNo').onclick = () => sheet.close();
    const i = sheet.querySelector('#sheetIn');
    if (i) { i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); sheet.querySelector('#sheetOk').click(); } }; i.focus(); } else sheet.querySelector('#sheetNo').focus();
  });
}

const stepper = (id, val, label, step = 1) => `
  <div class="field"><label class="lbl" for="${id}">${label}</label>
    <div class="stepper"><button type="button" class="pl" data-step="${id}" data-d="${step}" aria-label="הוספה">${I.plus}</button><input id="${id}" type="number" inputmode="numeric" min="0" value="${esc(val)}" placeholder="0"><button type="button" data-step="${id}" data-d="-${step}" aria-label="הפחתה">−</button></div></div>`;
function bindSteppers(root = app) {
  root.querySelectorAll('[data-step]').forEach(b => b.onclick = () => {
    const i = root.querySelector('#' + b.dataset.step) || $('#' + b.dataset.step); i.value = Math.max(0, (+i.value || 0) + +b.dataset.d);
    i.parentElement.classList.remove('bump'); void i.offsetWidth; i.parentElement.classList.add('bump');
  });
}
const head = (icon, title, sub, tone = 'v') => `<div class="ch"><span class="chi ${tone}">${icon}</span><div><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div></div>`;
const inp = (icon, html) => `<label class="inp"><span class="ii">${icon}</span>${html}</label>`;
// one look for every screen: a white top bar with the title, then plain cards
const backBtn = id => `<button type="button" class="tbk" id="${id}" aria-label="חזרה">${I.fwd}</button>`;
const topbar = (title, sub = '', end = '', back = '', logo = null) => `<header class="topbar dbt">${back}${logo === null ? '' : councilLogoHtml(logo)}<div class="tb"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${end}</header>`;
const pageHead = (sub, title, end = '', logo = null) => topbar(title, sub, end, '', logo);
const page = (sub, title, body, text = '') => `<div class="pg">${pageHead(sub, title)}<div class="body">${text ? `<p class="psub">${text}</p>` : ''}${body}</div></div>`;
const brand = () => `<header class="brand"><span class="logo"><img src="icon.svg?v=3" alt=""></span><b>יוצאים לטיול</b><span>דיווח יציאה וחזרה מטיולים בגן ובמעון</span></header>`;
const opt = (attr, icon, title, sub) => `<button type="button" class="opt" ${attr}><span class="chi">${icon}</span><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${I.chev}</button>`;
const who = n => `<span class="whoami">${avatar(n, 'xs')}${esc(n)}</span>`;
const status = (tone, badge, body) => `<section class="status ${tone}" id="hero"><span class="badge">${badge}</span>${body}</section>`;
const live = (err, at = 0) => {
  const off = err || !navigator.onLine;
  return `<span class="live ${off ? 'off' : ''}"><i></i><span>${off ? 'אין חיבור' : 'מתעדכן לבד'}${at ? ` · <small>עודכן ב-${hhmm(at)}</small>` : ''}</span></span>`;
};
const connErrHtml = err => (err || !navigator.onLine) ? `<div class="conn-err" role="alert"><span>${!navigator.onLine ? 'אין חיבור לאינטרנט. הלוח עלול להיות לא מעודכן' : 'שגיאת חיבור לנתונים. הלוח עלול להיות לא מעודכן'}</span><button type="button" id="connRetry">לנסות שוב</button></div>` : '';
const strip = (theme, icon, title, sub) => `<section class="strip ${theme}" role="status"><span class="si">${icon}</span><div><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div></section>`;
// ---------- screens ----------
let screen = null, mtab = 'dash', fresh = false, attGrp = '';
// Children lists and daily attendance are switched off for now; GANIM_ATTENDANCE = true turns them back on.
const ATT_ON = globalThis.GANIM_ATTENDANCE === true;
const ESC_INCLUDE = ATT_ON ? ['stale_gps', 'attendance'] : ['stale_gps'];
function route() {
  if (devBooting) return 'loading';
  if (store.get('pendingJ') || joinErr) return 'joining';
  if (role() === 'manager') {
    if (!fb) return 'loading';
    if (!fb.isManager()) return 'login';
    if (fresh) return 'setup';
    if (!oid || !org) return 'orgs';
    return mtab;
  }
  if (role() === 'viewer') {
    if (!fb) return 'loading';
    return fb.isManager() ? 'kabat' : 'login';
  }
  if (role() === 'teacher' && cfg) {
    if (getTrip()) return 'trip';
    const d = LS.get('lastDone');
    if (me() && LS.get('showDone') && d && sameDay(d.at)) return 'done';
    return !me() || !teachers().includes(me()) ? 'pick' : 'home';
  }
  if (role() === 'teacher' && oid) return 'loading';
  return 'welcome';
}
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !!nativeGeo();
// Android's Chrome hands over its own install prompt for one tap; Safari has none, so there the button shows the taps
let installAsk = null;
// only phones get the button on every screen; elsewhere the browser keeps showing its own install offer
addEventListener('beforeinstallprompt', e => { if (isIOS || /Android/i.test(navigator.userAgent)) e.preventDefault(); installAsk = e; });
addEventListener('appinstalled', () => { installAsk = null; document.querySelectorAll('#inst').forEach(b => b.remove()); });
const installBtn = () => !DEMO && !standalone() && (installAsk || isIOS || /Android/i.test(navigator.userAgent)) ? `<button type="button" class="link" id="inst">${I.home}שמירה במסך הבית, כמו אפליקציה</button>` : '';
async function install() {
  const e = installAsk;
  if (e) {
    installAsk = null;
    try {
      await e.prompt();
      if ((await e.userChoice)?.outcome === 'accepted') { document.querySelectorAll('#inst').forEach(b => b.remove()); toast('נשמר במסך הבית'); }
      return;
    } catch { /* no prompt after all: the taps below */ }
  }
  const dots = '<b dir="ltr">⋮</b>';
  const sheet = openSheet(`${head(I.home, 'שמירה במסך הבית', 'ואז האפליקציה נפתחת מהאייקון, כמו כל אפליקציה')}
    <ol class="steps">${isIOS
      ? `<li><span>לוחצים על כפתור השיתוף ${I.share} בתחתית המסך. לא רואים אותו? לוחצים קודם על <b>•••</b></span></li>
        <li><span>בוחרים <b>"הוספה למסך הבית"</b>, ואז <b>"הוספה"</b></span></li>
        <li><span>פותחים מהאייקון החדש. בפעם הראשונה נכנסים בו שוב</span></li>`
      : `<li><span>לוחצים על ${dots} בפינה העליונה של הדפדפן</span></li>
        <li><span>בוחרים <b>"הוספה למסך הבית"</b> או <b>"התקנת אפליקציה"</b></span></li>
        <li><span>האתר נפתח בתוך וואטסאפ? קודם ${dots} ואז <b>"פתיחה ב-Chrome"</b></span></li>`}</ol>
    <button class="btn" id="instOk">הבנתי</button>`, 'שמירה במסך הבית');
  sheet.querySelector('#instOk').onclick = sheet.close;
  sheet.querySelector('#instOk').focus();
}
document.addEventListener('click', e => { if (e.target.closest?.('#inst')) install(); });
function iosManifest() {
  // iOS gives the home-screen app separate storage, so a teacher's home-screen app must start from her invite link
  const l = document.querySelector('link[rel=manifest]'), start = role() === 'teacher' && store.get('joinLink');
  if (!isIOS || !l || !start) return;
  const abs = u => new URL(u, location.href).href;
  const m = { name: cfg?.gan || 'יוצאים לטיול', short_name: 'טיול', lang: 'he', dir: 'rtl', start_url: start, scope: abs('./'), display: 'standalone', background_color: '#fdf8f0', theme_color: '#0e7490',
    icons: [{ src: abs('icon-192.png'), sizes: '192x192', type: 'image/png' }, { src: abs('icon-512.png'), sizes: '512x512', type: 'image/png' }] };
  l.href = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(JSON.stringify(m));
}
const quiet = (root = document) => root.querySelectorAll('svg:not([aria-hidden]),.av').forEach(x => x.setAttribute('aria-hidden', 'true'));
new MutationObserver(m => m.forEach(r => r.addedNodes.forEach(n => n.nodeType === 1 && (quiet(n), bindLogoFallbacks(n))))).observe(document.body, { childList: true, subtree: true });
function render(force) {
  clearInterval(render.tick); render.off?.(); render.off = null;
  document.querySelector('.sheet')?.remove();
  screen = force || route();
  if (screen === 'att' && !ATT_ON) { mtab = 'dash'; screen = route(); }
  if (screen === 'trip') geoStart(getTrip());
  else if (geo.tid) geoStop(!getTrip());
  else if (!getTrip() && nativeGeo()?.isTracking?.()) { try { nativeGeo().stopTrip(JSON.stringify({ oid: oid || '', tripId: '', drop: false })); } catch {} }
  iosManifest();
  document.body.dataset.screen = screen;
  ({ loading: loadingScreen, joining: joiningScreen, welcome: welcomeScreen, login: loginScreen, orgs: orgsScreen, setup: setupScreen, hist: histScreen, dash: dashScreen,
    att: attScreen, pick: pickScreen, home: homeScreen, trip: tripScreen, done: doneScreen, kabat: kabatScreen })[screen]();
  quiet();
  bindLogoFallbacks();
  window.scrollTo(0, 0);
}
const tabs = (on, badge = 0) => `<nav class="tabs">${[['dash', I.radar, 'לוח'], ['att', I.check, 'נוכחות'], ['hist', I.hist, 'דוחות'], ['setup', I.gear, 'הגדרות']].filter(([k]) => ATT_ON || k !== 'att').map(([k, ic, t]) => `<button data-tab="${k}"${k === on ? ' class="on" aria-current="page"' : ''}>${ic}<span>${t}</span>${k === 'dash' && badge > 0 ? `<em class="tbadge" aria-label="${badge} דורש טיפול">${badge}</em>` : ''}</button>`).join('')}</nav>`;
const bindTabs = (guard = null) => app.querySelectorAll('[data-tab]').forEach(b => b.onclick = async () => {
  if (b.dataset.tab === mtab) return;
  if (guard && !(await guard())) return;
  mtab = b.dataset.tab; render();
});
function syncEnvBanner(f) {
  if (DEMO || f?.isProd) return;
  if (!$('#devBanner')) {
    const b = document.createElement('div');
    b.id = 'devBanner';
    b.className = 'dev-banner';
    b.setAttribute('role', 'status');
    b.textContent = 'סביבת בדיקות — לא נתוני אמת';
    document.body.prepend(b);
  }
  document.body.classList.add('is-dev');
}

function loadingScreen() {
  app.innerHTML = `<div class="pg">${topbar('יוצאים לטיול')}<div class="body"><p class="hint center">מתחברים…</p></div></div>`;
}
function joiningScreen() {
  app.innerHTML = page('', 'מצטרפים למעון', joinErr ? (store.get('pendingJ') ? `<button class="btn soft" id="again">${I.refresh}לנסות שוב</button>` : `<button class="btn soft" id="ok">${I.check}הבנתי</button>`) : '', esc(joinErr || 'רגע אחד…'));
  if ($('#again')) $('#again').onclick = () => { joinErr = ''; render(); finishJoin().then(() => render()); };
  if ($('#ok')) $('#ok').onclick = () => { joinErr = ''; render(); };
}
function welcomeScreen() {
  app.innerHTML = `<div class="pg welcome"><div class="body">${brand()}
      <h1 class="pt">איך נכנסים?</h1>
      <div class="opts">
        ${opt('id="asM"', I.home, 'אני מנהלת', 'מקימה את המעון, הגנים והגננות')}
        ${opt('id="asV"', I.radar, 'אני קב"ט', 'רואה את כל הגנים בלוח אחד')}
        ${opt('id="asT"', I.users, 'אני גננת', 'מדווחת על יציאה וחזרה מטיול')}
      </div>
      ${installBtn() ? `<div class="center">${installBtn()}</div>` : ''}
      <p class="priv">${I.lock}שמות הילדים נשמרים רק במעון. במפה ובדיווחי הטיול: מספרים בלבד</p>
    </div></div>`;
  $('#asM').onclick = () => { setRole('manager'); render(); };
  $('#asV').onclick = () => { setRole('viewer'); render(); };
  $('#asT').onclick = () => {
    const sheet = openSheet(`${head(I.lock, 'כניסת גננת', 'מקלידים את הקוד שהמנהלת שלחה בוואטסאפ')}
      ${inp(I.lock, '<input id="paste" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="xxxx-xxxx">')}
      <p class="ferr" id="pasteErr" role="alert" hidden></p>
      <button class="btn" id="pasteOk">כניסה</button><button class="btn sec" id="pasteNo">סגירה</button>`, 'כניסת גננת');
    $('#pasteNo').onclick = sheet.close;
    const pasteErr = msg => { const el = $('#pasteErr'); if (el) { el.textContent = msg; el.hidden = false; } $('#paste')?.closest('.inp')?.classList.add('bad'); toast(msg); };
    $('#paste').oninput = () => { const el = $('#pasteErr'); if (el) el.hidden = true; $('#paste')?.closest('.inp')?.classList.remove('bad'); };
    const go = async () => {
      const v = $('#paste').value.trim();
      // the whole link pasted still works
      if (v.includes('#')) {
        if (!takeLink(v.slice(v.indexOf('#')))) return pasteErr('זה לא הקישור מהמנהלת. בקשי ממנה לשלוח שוב');
        sheet.remove(); render(); return finishJoin().then(() => render());
      }
      const c = v.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (c.length !== 8) return pasteErr('הקוד לא שלם: 8 אותיות ומספרים. בודקים בהודעה מהמנהלת');
      $('#pasteOk').disabled = true;
      try {
        const f = fb || await fbReady;
        await f.anon();
        const { oid: o } = await f.placeOfTeacherCode(c);
        store.set('pendingJ', o + '.' + c); store.set('joinLink', appLink() + '#j=' + o + '.' + c);
        sheet.remove(); render(); finishJoin().then(() => render());
      } catch (e) {
        $('#pasteOk').disabled = false;
        pasteErr(e?.code === 'not-found' || e?.code === 'permission-denied' ? 'הקוד לא נמצא, בדקו ונסו שוב' : 'אין חיבור לאינטרנט');
      }
    };
    $('#pasteOk').onclick = go;
    $('#paste').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    $('#paste').focus();
  };
}
const authMsg = e => ({
  'auth/invalid-credential': 'המייל או הסיסמה לא נכונים', 'auth/wrong-password': 'המייל או הסיסמה לא נכונים', 'auth/user-not-found': 'אין חשבון עם המייל הזה. לוחצים "הרשמה"',
  'auth/email-already-in-use': 'כבר יש חשבון עם המייל הזה. לוחצים "כניסה"', 'auth/weak-password': 'סיסמה של 6 תווים לפחות', 'auth/invalid-email': 'המייל לא תקין',
  'auth/missing-password': 'מה הסיסמה?', 'auth/network-request-failed': 'אין חיבור לאינטרנט', 'auth/too-many-requests': 'יותר מדי ניסיונות. לנסות שוב בעוד כמה דקות',
}[e?.code] || 'משהו לא עבד. לנסות שוב');
function loginScreen() {
  let mode = (store.get('pendingM') || store.get('pendingV')) ? 'up' : 'in';
  const draw = () => {
    app.innerHTML = `
      <div class="pg">${topbar(role() === 'viewer' ? 'כניסת קב"ט' : 'כניסת מנהלת', '', '', backBtn('notM'))}
      <div class="body">
        <div class="seg2" role="tablist">${[['in', 'כניסה'], ['up', 'הרשמה']].map(([k, l]) => `<button type="button" role="tab"${k === mode ? ' class="on" aria-selected="true"' : ' id="mode" aria-selected="false"'}>${l}</button>`).join('')}</div>
        <p class="psub">${mode === 'in' ? 'אותו מייל וסיסמה בכל טלפון ומחשב' : 'נרשמים פעם אחת, ואחר כך נכנסים מכל טלפון ומחשב'}</p>
        ${store.get('pendingM') ? `<div class="warn soft">${I.users}<span>קיבלת הזמנה לנהל מעון. נכנסים או נרשמים, וההצטרפות תהיה לבד</span></div>` : ''}
        ${store.get('pendingV') ? `<div class="warn soft">${I.radar}<span>קיבלת קישור ללוח הטיולים. נכנסים או נרשמים, והמקום יתווסף ללוח שלך לבד</span></div>` : ''}
        <section class="card">
          <div class="field"><label class="lbl" for="em">מייל</label>${inp(I.link, '<input id="em" type="email" dir="ltr" autocomplete="email" inputmode="email" placeholder="name@example.com">')}</div>
          <div class="field"><label class="lbl" for="pw">סיסמה</label>${inp(I.lock, `<input id="pw" type="password" dir="ltr" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}" placeholder="${mode === 'in' ? '' : '6 תווים לפחות'}"><button type="button" class="pw-tog" id="pwTog" aria-label="הצגת סיסמה" aria-pressed="false">הצג</button>`)}</div>
          <p class="ferr" id="loginErr" role="alert" hidden></p>
          <button class="btn" id="go">${mode === 'in' ? 'כניסה' : 'הרשמה'}</button>
          ${mode === 'in' ? '<div class="center"><button class="link" id="forgot">שכחתי סיסמה</button></div>' : ''}
        </section>
      </div></div>`;
    const em = $('#em'), pw = $('#pw'), errEl = $('#loginErr');
    const clearErr = () => { errEl.hidden = true; em.closest('.inp')?.classList.remove('bad'); pw.closest('.inp')?.classList.remove('bad'); };
    const showErr = (msg, target = null) => {
      clearErr();
      errEl.textContent = msg;
      errEl.hidden = false;
      if (target) target.closest('.inp')?.classList.add('bad');
      toast(msg);
    };
    em.value = draw.em || '';
    em.oninput = clearErr;
    pw.oninput = clearErr;
    $('#pwTog').onclick = () => {
      const show = pw.type === 'password';
      pw.type = show ? 'text' : 'password';
      $('#pwTog').textContent = show ? 'הסתר' : 'הצג';
      $('#pwTog').setAttribute('aria-label', show ? 'הסתרת סיסמה' : 'הצגת סיסמה');
      $('#pwTog').setAttribute('aria-pressed', String(show));
    };
    $('#mode').onclick = () => { draw.em = em.value; mode = mode === 'in' ? 'up' : 'in'; draw(); };
    $('#notM').onclick = () => { setRole(null); render(); };
    if ($('#forgot')) $('#forgot').onclick = async () => {
      if (!em.value.trim()) return showErr('כותבים את המייל ולוחצים שוב', em);
      try { clearErr(); await fb.reset(em.value.trim()); toast('נשלח מייל לאיפוס הסיסמה'); } catch (e) { showErr(authMsg(e), em); }
    };
    const go = async () => {
      const e = em.value.trim(), p = pw.value;
      if (!e) return showErr('מה המייל?', em);
      if (!p) return showErr('מה הסיסמה?', pw);
      clearErr();
      $('#go').disabled = true;
      try { await (mode === 'in' ? fb.signIn(e, p) : fb.signUp(e, p)); }
      catch (err) {
        $('#go').disabled = false;
        const badField = err?.code === 'auth/invalid-email' || err?.code === 'auth/email-already-in-use' || err?.code === 'auth/user-not-found' ? em : err?.code === 'auth/weak-password' || err?.code === 'auth/missing-password' ? pw : null;
        return showErr(authMsg(err), badField);
      }
      await afterSignIn();
    };
    $('#go').onclick = go;
    pw.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  };
  draw();
}
async function afterSignIn() {
  if (role() === 'viewer') { await finishJoin(); return render(); }
  setRole('manager');
  if (store.get('pendingM')) await finishJoin();
  if (!oid || !org) {
    const list = await fb.myOrgs().catch(() => []);
    if (list.length === 1) { org = list[0]; LS.set('org:' + list[0].oid, list[0]); setOrg(list[0].oid, 'manager'); cfg = toCfg(org); }
  }
  render();
}
const fmtCode = c => (c.match(/.{1,4}/g) || []).join('-');
// a teacher's code is read aloud and typed on a phone: capitals are easier to tell apart
const tcFmt = c => fmtCode(c).toUpperCase();
function orgsScreen() {
  app.innerHTML = `<div class="pg">${pageHead(esc(fb.email()), 'הגנים שלי')}<div class="body"><div id="list"><p class="hint">טוען…</p></div>
    <h2 class="sec-t">גן חדש</h2><section class="card">${head(I.lock, 'יש לי קוד מהקב"ט', 'מקלידים את הקוד, והגן נפתח אצלך')}
      <div class="addrow">${inp(I.lock, '<input id="code" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="xxxx-xxxx-xxxx">')}<button type="button" class="sq" id="codeOk" aria-label="כניסה">${I.check}</button></div>
      <p class="ferr" id="codeErr" role="alert" hidden></p>
    </section>
    <button class="btn sec" id="new">${I.plus}אין לי קוד: פתיחת גן או מעון</button>
    <div class="foot"><button class="link" id="out">יציאה מהחשבון</button></div></div></div>`;
  $('#new').onclick = () => { fresh = true; render(); };
  $('#out').onclick = signOutAll;
  const showCodeErr = msg => { const el = $('#codeErr'); if (el) { el.textContent = msg; el.hidden = false; } $('#code')?.closest('.inp')?.classList.add('bad'); toast(msg); };
  $('#code').oninput = () => { const el = $('#codeErr'); if (el) el.hidden = true; $('#code')?.closest('.inp')?.classList.remove('bad'); };
  const go = async () => {
    const c = $('#code').value.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (c.length < 10) return showCodeErr('הקוד לא שלם. בודקים בהודעה מהקב"ט');
    $('#codeOk').disabled = true;
    try {
      const o = await fb.joinCode(c);
      org = o; LS.set('org:' + o.oid, o); setOrg(o.oid, 'manager'); cfg = toCfg(o); mtab = 'setup';
      toast('הצטרפת. עכשיו מוסיפים גננות וגנים'); render();
    } catch (e) { $('#codeOk').disabled = false; showCodeErr(e?.code === 'unavailable' ? 'אין חיבור לאינטרנט' : 'הקוד לא נכון. בודקים שוב, או מבקשים מהקב"ט קוד חדש'); }
  };
  $('#codeOk').onclick = go;
  $('#code').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  fb.myOrgs().then(list => {
    if (screen !== 'orgs') return;
    $('#list').innerHTML = list.length ? `<h2 class="sec-t">הגנים שלי</h2><div class="opts">${list.map((o, i) => isSafeLogo(o.logo)
      ? `<button type="button" class="opt" data-o="${i}">${councilLogoHtml(o.logo, 'opt-logo')}<span><b>${esc(o.name)}</b><small>${(o.groups || []).length ? (o.groups || []).length + ' גנים · ' : ''}${(o.teachers || []).length} גננות</small></span>${I.chev}</button>`
      : opt(`data-o="${i}"`, I.home, esc(o.name), `${(o.groups || []).length ? (o.groups || []).length + ' גנים · ' : ''}${(o.teachers || []).length} גננות`)).join('')}</div>` : '';
    app.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const o = list[+b.dataset.o]; org = o; LS.set('org:' + o.oid, o); setOrg(o.oid, 'manager'); cfg = toCfg(o); mtab = 'dash'; render(); });
  }, () => { $('#list').innerHTML = '<p class="hint">אין חיבור לאינטרנט</p>'; });
}
async function signOutAll() {
  if (!await ask({ title: 'לצאת מהחשבון?', text: 'רק בטלפון הזה. אפשר להיכנס שוב עם המייל והסיסמה', ok: 'יציאה מהחשבון' })) return;
  watch.off?.(); await fb.signOut().catch(() => {});
  if (oid) store.del('org:' + oid);
  clearAllAttCaches();
  store.del('oid'); store.del('ktab'); oid = ''; org = null; cfg = null; setRole(null); fresh = false; mtab = 'dash';
  Object.assign(kabatScreen, { uid: null, logo: '', logoLoaded: false, f: null, pf: null, rep: null });
  render();
}

const REMIND = [[60, 'שעה'], [90, 'שעה וחצי'], [120, 'שעתיים'], [180, '3 שעות'], [240, '4 שעות']];
function setupScreen() {
  const isNew = fresh || !org;
  const c = isNew ? { name: '', phone: '', emergency: '', teachers: [], groups: [], remind: 120, ch: '', alerts: POL.defaultPolicies() } : org;
  let ch = c.ch || '', remind = c.remind || 120, list = [...(c.teachers || [])], groups = (c.groups || []).map(g => ({ n: g.n, a: g.a || '' }));
  let alerts = POL.normalizePolicies(c.alerts);
  // which gan each teacher goes out with; she can still pick another one on a given day
  const tg = {};
  for (const g of c.groups || []) for (const t of g.t || []) tg[t] = g.n;
  // the security officer opened this place: he sets where the reports go
  const locked = !isNew && !!org.owner && org.owner !== fb.user()?.uid;
  app.innerHTML = `
    <div class="pg">${pageHead(isNew ? 'מעון חדש' : esc(c.name), isNew ? 'פתיחת מעון' : 'הגדרות', '', isNew ? null : (cfg?.logo || ''))}
    <p class="psub">${isNew ? 'ממלאים פעם אחת. כל שינוי אחר כך מגיע לגננות לבד' : 'כל שינוי מגיע לגננות לבד, בלי קישור חדש'}</p>
    <div class="body">
      <div id="setupChecklist"></div>
      ${isNew ? '' : '<h2 class="sec-t">שיתוף</h2><div id="invite"></div>'}
      <h2 class="sec-t">${GW.sec}</h2>
      <section class="card">
        ${head(I.home, 'שם הגן או המעון')}
        ${inp(I.bus, `<input id="gan" maxlength="60" value="${esc(c.name)}" placeholder="למשל: גן החצב, או מעון השקד">`)}
      </section>
      <section class="card">
        ${head(I.kid, GW.many, GW.sub)}
        <div class="chips" id="gChips"></div>
        <div class="addrow">${inp(I.home, `<input id="gName" maxlength="40" placeholder="${GW.name}">`)}<button type="button" class="sq" id="gAdd" aria-label="${GW.add}">${I.plus}</button></div>
        ${inp(I.kid, '<input id="gAge" maxlength="20" placeholder="גיל, לא חובה. למשל: 2–3">')}
      </section>
      <h2 class="sec-t">גננות ודיווחים</h2>
      <section class="card">
        ${head(I.users, 'הגננות', groups.length ? GW.pick : 'גננת חדשה יכולה גם להוסיף את עצמה')}
        <div class="chips" id="chips"></div>
        <p class="chip-warn" id="chipWarn" hidden></p>
        <div class="addrow">${inp(I.plus, '<input id="teachers" placeholder="שם של גננת">')}<button type="button" class="sq" id="tAdd" aria-label="הוספה">${I.plus}</button></div>
      </section>
      <section class="card">
        ${head(I.wa, 'לאן נשלחות ההודעות', locked ? 'הקב"ט קובע את המספר' : 'מספר הקב"ט או המנהלת. ריק: הגננת בוחרת')}
        <div class="seg" id="chSeg" style="margin-bottom:12px"><button type="button" data-ch=""${locked ? ' disabled' : ''}>וואטסאפ</button><button type="button" data-ch="sms"${locked ? ' disabled' : ''}>הודעה רגילה (SMS)</button></div>
        ${inp(I.wa, `<input id="phone" inputmode="tel" dir="ltr" value="${esc(telShow(c.phone || ''))}" placeholder="${locked ? 'עוד אין מספר' : '050-1234567'}"${locked ? ' disabled' : ''}>`)}
      </section>
      <section class="card">
        ${head(I.phone, 'שיחת חירום', locked ? 'הקב"ט קובע למי הגננת תחייג בזמן טיול' : 'המספר שאליו הגננת תחייג בלחיצה אחת בזמן טיול')}
        ${inp(I.phone, `<input id="emergency" inputmode="tel" dir="ltr" value="${esc(telShow(c.emergency || ''))}" placeholder="${locked ? 'עוד אין מספר חירום' : '050-1234567'}"${locked ? ' disabled' : ''}>`)}
      </section>
      <section class="card">
        ${head(I.users, 'הוואטסאפ שלך', 'לא חובה. כך הקב"ט יוכל לפנות אלייך כשקבוצה מאחרת')}
        ${inp(I.wa, `<input id="mph" inputmode="tel" dir="ltr" value="${esc(telShow((!isNew && org?.mph) || ''))}" placeholder="050-1234567">`)}
      </section>
      <section class="card">
        ${head(I.bell, 'תזכורת לגננת', 'אחרי כמה זמן להזכיר לסמן "חזרנו"')}
        <div class="seg" id="seg">${REMIND.map(([m, t]) => `<button type="button" data-r="${m}">${t}</button>`).join('')}</div>
        <div class="hint">אם הגננת רושמת שעת חזרה משוערת, התזכורת תגיע בשעה הזו.</div>
      </section>
      <h2 class="sec-t">מדיניות התראות והסלמה (למעון הזה בלבד)</h2>
      <section class="card" id="policiesCard">
        ${head(I.alert, 'כללי התראה והסלמה', c.name ? `הכללים חלים על ${esc(c.name)} בלבד, ואינם משפיעים על גנים אחרים במועצה` : 'הכללים חלים על המעון הזה בלבד, ואינם משפיעים על גנים אחרים במועצה', 'o')}
        <div class="pol-list" id="polList"></div>
        <div class="pol-reset"><button type="button" class="link" id="polReset">${I.refresh}איפוס לברירת מחדל</button></div>
      </section>
      <div class="savebar"><button class="btn" id="save">${isNew ? 'פתיחת המעון' : 'שמירת השינויים'}</button></div>
      ${!isNew && cfg?.t ? alertsCardHtml('mgrAlertsCard', 'alerts', [alertTopic()], 'manager', alerts) : ''}
      <div class="foot">
        ${installBtn()}
        ${isNew && oid && org ? '<button class="link" id="cancelNew">ביטול</button>' : ''}
        ${isNew ? '' : '<button class="link" id="orgs">מעון אחר</button>'}
        <button class="link" id="out">יציאה מהחשבון (${esc(fb.email())})</button>
      </div>
    </div></div>
    ${isNew ? '' : tabs('setup')}`;
  let joinedList = [];
  const snap = () => JSON.stringify({
    name: $('#gan')?.value || '',
    ...(locked ? {} : { phone: $('#phone')?.value || '', emergency: $('#emergency')?.value || '', ch }),
    mph: $('#mph')?.value || '',
    remind, list, groups, tg, alerts, pendingG: ($('#gName')?.value || '').trim(), pendingAge: ($('#gAge')?.value || '').trim(), pendingT: ($('#teachers')?.value || '').trim(),
  });
  const drawChecklist = () => {
    const box = $('#setupChecklist');
    if (!box) return;
    const hasName = !!$('#gan')?.value.trim();
    const hasTeachers = list.length > 0;
    const hasContact = !!($('#phone')?.value.trim() || $('#emergency')?.value.trim());
    const joinedCnt = list.filter(n => joinedList.includes(n)).length;
    const items = [
      { id: 'name', done: hasName, label: 'שם הגן או המעון', meta: hasName ? 'בוצע' : 'חובה', target: '#gan' },
      { id: 'teachers', done: hasTeachers, label: 'הוספת גננות', meta: hasTeachers ? `${list.length} גננות` : 'חובה', target: '#teachers' },
      { id: 'contact', done: hasContact, label: 'מספר לדיווחים או חירום', meta: hasContact ? 'מוגדר' : 'מומלץ', target: '#phone' },
      ...(isNew ? [] : [{ id: 'joined', done: hasTeachers && joinedCnt > 0, label: 'הצטרפות גננות עם הקוד האישי', meta: `${joinedCnt}/${list.length} הצטרפו`, target: '#invite' }]),
    ];
    const doneCnt = items.filter(x => x.done).length;
    const allDone = !isNew && doneCnt === items.length;
    box.innerHTML = `<section class="chk-card${allDone ? ' all-done' : ''}" aria-label="רשימת הקמת מעון">
      <div class="chk-hd"><b>${allDone ? 'המעון מוכן לטיולים' : 'צ\'קליסט הקמת מעון'}</b><span>${doneCnt}/${items.length}</span></div>
      ${allDone ? '' : `<ul class="chk-list">${items.map(x => `<li><button type="button" class="chk-item${x.done ? ' done' : ''}" data-chk-go="${x.target}"><span class="ci">${I.check}</span><span>${x.label}</span><small>${x.meta}</small></button></li>`).join('')}</ul>`}
    </section>`;
    box.querySelectorAll('[data-chk-go]').forEach(b => b.onclick = () => {
      const t = $(b.dataset.chkGo);
      if (!t) return;
      t.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (typeof t.focus === 'function' && !t.disabled) t.focus({ preventScroll: true });
    });
  };
  setupScreen.setJoined = arr => { joinedList = arr || []; if ($('#setupChecklist')?.isConnected) drawChecklist(); };
  let initialSnap = '';
  const confirmLeave = async () => snap() === initialSnap || await ask({ title: 'יש שינויים שלא נשמרו', text: 'לצאת בלי לשמור?', ok: 'לצאת בלי לשמור', no: 'להישאר', danger: true });
  setupScreen.confirmLeave = confirmLeave;
  bindTabs(confirmLeave);
  const drawChips = () => {
    $('#chips').innerHTML = list.length ? list.map((n, i) => `<span class="chipx" style="--c:${color(n)}">${avatar(n, 'xs')}${esc(n)}${groups.length ? `<select data-tg="${i}" aria-label="${GW.of} ${esc(n)}"><option value="">${GW.which}</option>${groups.map(g => `<option value="${esc(g.n)}"${tg[n] === g.n ? ' selected' : ''}>${esc(g.n)}</option>`).join('')}</select>` : ''}<button type="button" data-rm="${i}" aria-label="הסרת ${esc(n)}">${I.x}</button></span>`).join('') : '<span class="empty">עוד לא נוספו גננות</span>';
    const removed = !isNew ? (org?.teachers || []).filter(t => !list.includes(t)) : [];
    const cw = $('#chipWarn');
    if (cw) { cw.hidden = !removed.length; cw.textContent = removed.length ? `בשמירה יבוטל הקוד האישי של: ${removed.join(', ')}` : ''; }
    app.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
      const idx = +b.dataset.rm, n = list[idx];
      if (!isNew && (org?.teachers || []).includes(n)) {
        if (!await ask({ title: `להסיר את ${esc(n)}?`, text: 'בשמירה, הקוד האישי שלה יפסיק לעבוד והטלפון שלה יתנתק. שאר הגננות ממשיכות כרגיל', ok: 'הסרה', danger: true })) return;
      }
      list.splice(idx, 1); drawChips(); drawChecklist();
    });
    app.querySelectorAll('[data-tg]').forEach(s => s.onchange = () => { if (s.value) tg[list[+s.dataset.tg]] = s.value; else delete tg[list[+s.dataset.tg]]; });
  };
  const drawGroups = () => {
    $('#gChips').innerHTML = groups.length ? groups.map((g, i) => `<span class="chipx" style="--c:${color(g.n)}">${esc(grpLabel(g.n, g.a))}<button type="button" data-grm="${i}" aria-label="הסרת ${esc(g.n)}">${I.x}</button></span>`).join('') : '<span class="empty">אין חלוקה לגנים</span>';
    app.querySelectorAll('[data-grm]').forEach(b => b.onclick = () => { groups.splice(+b.dataset.grm, 1); drawGroups(); drawChips(); });
  };
  const addGroup = () => {
    const n = cleanName($('#gName').value), a = cleanName($('#gAge').value).slice(0, 20);
    if (!n) return false;
    const i = groups.findIndex(g => g.n === n);
    if (i >= 0) groups[i] = { n, a: a || groups[i].a }; else if (groups.length < GROUPS_MAX) groups.push({ n, a });
    $('#gName').value = ''; $('#gAge').value = ''; drawGroups(); drawChips(); return true;
  };
  const addNames = (text = $('#teachers').value) => {
    const v = text.split(/[\r\n,;]/).map(cleanName).filter(Boolean);
    v.forEach(n => { if (!list.includes(n) && list.length < 100) list.push(n); });
    $('#teachers').value = ''; drawChips(); drawChecklist(); return v.length;
  };
  const drawSeg = () => {
    app.querySelectorAll('[data-r]').forEach(b => b.classList.toggle('on', +b.dataset.r === remind));
    app.querySelectorAll('[data-ch]').forEach(b => b.classList.toggle('on', b.dataset.ch === ch));
  };
  const drawPolicies = () => {
    const box = $('#polList');
    if (!box) return;
    box.innerHTML = POL.POLICY_ORDER.filter(id => ATT_ON || id !== 'attendance').map(id => {
      const meta = POL.POLICY_META[id], rule = alerts[id];
      const param = (meta.hasCutoff
        ? `<div class="pol-param"><label for="pol-at-${id}">שעת יעד</label><input id="pol-at-${id}" type="time" dir="ltr" data-pol-at="${id}" value="${esc(rule.at)}"${rule.enabled ? '' : ' disabled'}></div>`
        : '') + (meta.hasThreshold
        ? `<div class="pol-param"><label for="pol-th-${id}">ללא עדכון מעל (דקות)</label><input id="pol-th-${id}" type="number" inputmode="numeric" min="${POL.MIN_THRESHOLD_MIN}" max="${POL.MAX_THRESHOLD_MIN}" data-pol-th="${id}" value="${esc(rule.threshold)}"${rule.enabled ? '' : ' disabled'}></div>`
        : '') + (meta.hasPingCooldown
        ? `<div class="pol-param"><label for="pol-cd-${id}">השהיה בין התראות ידניות (דקות)</label><input id="pol-cd-${id}" type="number" inputmode="numeric" min="${POL.MIN_COOLDOWN_MIN}" max="${POL.MAX_COOLDOWN_MIN}" data-pol-cd="${id}" value="${esc(rule.pingCooldown)}"${rule.enabled ? '' : ' disabled'}></div>`
        : '');
      const stepsHtml = rule.steps.map((s, i) => `<div class="pol-step" data-step-row="${id}:${i}">
        <span class="p-idx">${i + 1}.</span>
        <select data-pol-role="${id}:${i}" aria-label="תפקיד לשלב ${i + 1}"${rule.enabled ? '' : ' disabled'}>${POL.ROLES.map(r => `<option value="${r}"${s.role === r ? ' selected' : ''}>${esc(POL.ROLE_LABELS[r])}</option>`).join('')}</select>
        <label class="p-after"><span>אחרי</span><input type="number" inputmode="numeric" min="0" max="${POL.MAX_AFTER_MIN}" data-pol-after="${id}:${i}" value="${esc(s.after)}" aria-label="השהיה בדקות לשלב ${i + 1}"${rule.enabled ? '' : ' disabled'}><span>דק'</span></label>
        <span class="p-chs">${POL.CHANNELS.map(c => `<button type="button" class="p-ch${s.channels.includes(c) ? ' on' : ''}" data-pol-ch="${id}:${i}:${c}" aria-pressed="${s.channels.includes(c)}"${rule.enabled ? '' : ' disabled'}>${esc(POL.CHANNEL_LABELS[c])}</button>`).join('')}</span>
        <button type="button" class="p-rm" data-pol-rm="${id}:${i}" aria-label="הסרת שלב ${i + 1}"${rule.enabled ? '' : ' disabled'}>${I.x}</button>
      </div>`).join('');
      return `<div class="pol${rule.enabled ? '' : ' off'}" data-pol="${id}">
        <div class="pol-hd"><div><b>${esc(meta.label)}</b><small>${esc(meta.desc)}</small></div>
          <label class="pol-tog"><input type="checkbox" data-pol-en="${id}"${rule.enabled ? ' checked' : ''}><span>${rule.enabled ? 'פעיל' : 'כבוי'}</span></label></div>
        ${param}
        <div class="pol-steps">${stepsHtml || '<span class="empty">אין שלבי הסלמה</span>'}</div>
        ${rule.enabled && rule.steps.length < POL.MAX_STEPS ? `<div class="pol-foot"><button type="button" class="pol-add" data-pol-add="${id}">${I.plus}הוספת שלב</button></div>` : ''}
      </div>`;
    }).join('');
    box.querySelectorAll('[data-pol-en]').forEach(el => el.onchange = () => { alerts[el.dataset.polEn].enabled = el.checked; drawPolicies(); });
    box.querySelectorAll('[data-pol-at]').forEach(el => el.onchange = () => { if (POL.isValidHHMM(el.value)) alerts[el.dataset.polAt].at = el.value; else el.value = alerts[el.dataset.polAt].at; });
    box.querySelectorAll('[data-pol-th]').forEach(el => el.onchange = () => { const n = Math.round(+el.value); alerts[el.dataset.polTh].threshold = Number.isFinite(n) ? Math.min(POL.MAX_THRESHOLD_MIN, Math.max(POL.MIN_THRESHOLD_MIN, n)) : alerts[el.dataset.polTh].threshold; el.value = alerts[el.dataset.polTh].threshold; });
    box.querySelectorAll('[data-pol-cd]').forEach(el => el.onchange = () => { const n = Math.round(+el.value); alerts[el.dataset.polCd].pingCooldown = Number.isFinite(n) ? Math.min(POL.MAX_COOLDOWN_MIN, Math.max(POL.MIN_COOLDOWN_MIN, n)) : alerts[el.dataset.polCd].pingCooldown; el.value = alerts[el.dataset.polCd].pingCooldown; });
    box.querySelectorAll('[data-pol-role]').forEach(el => el.onchange = () => { const [id, i] = el.dataset.polRole.split(':'); alerts[id].steps[+i].role = el.value; });
    box.querySelectorAll('[data-pol-after]').forEach(el => el.onchange = () => { const [id, i] = el.dataset.polAfter.split(':'); const n = Math.round(+el.value); alerts[id].steps[+i].after = Number.isFinite(n) ? Math.min(POL.MAX_AFTER_MIN, Math.max(0, n)) : 0; el.value = alerts[id].steps[+i].after; });
    box.querySelectorAll('[data-pol-ch]').forEach(el => el.onclick = () => {
      const [id, i, c] = el.dataset.polCh.split(':');
      const cur = alerts[id].steps[+i].channels;
      if (cur.includes(c)) { if (cur.length === 1) return toast('חייב לבחור לפחות ערוץ אחד'); alerts[id].steps[+i].channels = cur.filter(x => x !== c); }
      else alerts[id].steps[+i].channels = [...cur, c];
      drawPolicies();
    });
    box.querySelectorAll('[data-pol-rm]').forEach(el => el.onclick = () => { const [id, i] = el.dataset.polRm.split(':'); alerts[id].steps.splice(+i, 1); drawPolicies(); });
    box.querySelectorAll('[data-pol-add]').forEach(el => el.onclick = () => {
      const id = el.dataset.polAdd, steps = alerts[id].steps;
      if (steps.length >= POL.MAX_STEPS) return;
      const last = steps.at(-1);
      const nextRole = !last ? 'manager' : last.role === 'teacher' ? 'manager' : 'officer';
      const nextAfter = last ? Math.min(POL.MAX_AFTER_MIN, last.after + 15) : 0;
      steps.push({ role: nextRole, after: nextAfter, channels: ['ntfy', 'browser'] });
      drawPolicies();
    });
  };
  drawChips(); drawGroups(); drawSeg(); drawPolicies(); drawChecklist();
  initialSnap = snap();
  ['#gan', '#phone', '#emergency'].forEach(sel => $(sel)?.addEventListener('input', drawChecklist));
  $('#polReset').onclick = () => { alerts = POL.defaultPolicies(); drawPolicies(); toast('מדיניות ההתראות אופסה לברירת מחדל'); };
  app.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { remind = +b.dataset.r; drawSeg(); });
  app.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { ch = b.dataset.ch; drawSeg(); });
  $('#gAdd').onclick = () => { if (!addGroup()) toast(GW.ask); $('#gName').focus(); };
  ['#gName', '#gAge'].forEach(id => $(id).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!addGroup()) toast(GW.ask); $('#gName').focus(); } });
  $('#tAdd').onclick = () => { addNames(); $('#teachers').focus(); };
  $('#teachers').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addNames(); } };
  $('#teachers').addEventListener('paste', e => { const t = e.clipboardData?.getData('text') || ''; if (/[\r\n]/.test(t)) { e.preventDefault(); addNames(t); } });
  $('#out').onclick = signOutAll;
  if ($('#alerts')) {
    const syncMgrCard = () => refreshAlertEl($('#mgrAlertsCard'), [alertTopic()], 'manager', 'card');
    syncMgrCard();
    $('#alerts').onclick = () => alertSheet('', 'manager', cfg?.t, cfg?.gan, { oid, policies: alerts, onUpdate: syncMgrCard });
  }
  if ($('#orgs')) $('#orgs').onclick = async () => { if (!(await confirmLeave())) return; watch.off?.(); store.del('oid'); oid = ''; org = null; cfg = null; render(); };
  if ($('#cancelNew')) $('#cancelNew').onclick = () => { fresh = false; render(); };
  $('#save').onclick = async () => {
    addNames(); addGroup();
    const name = $('#gan').value.replace(/\s+/g, ' ').trim().slice(0, 60), ph = normPhone($('#phone').value), emergency = normPhone($('#emergency').value);
    if (!name) return toast('מה שם המעון?');
    if (!locked && $('#phone').value.trim() && !phoneOk(ph)) return toast('מספר הטלפון לא תקין');
    if (!locked && $('#emergency').value.trim() && !phoneOk(emergency)) return toast('מספר החירום לא תקין');
    const mp = normPhone($('#mph').value);
    if ($('#mph').value.trim() && !phoneOk(mp)) return toast('מספר הוואטסאפ שלך לא תקין');
    if (!list.length) return toast('מוסיפים לפחות גננת אחת');
    const normAlerts = POL.normalizePolicies(alerts);
    const vAlerts = POL.validatePolicies(normAlerts);
    if (!vAlerts.ok) return toast('מדיניות ההתראות לא תקינה');
    // a locked number is left out, so a later change by the officer never rejects this save
    const data = { name, ...(locked ? {} : { phone: $('#phone').value.trim() ? ph : '', emergency: $('#emergency').value.trim() ? emergency : '', ch }), mph: $('#mph').value.trim() ? mp : '', remind, alerts: normAlerts, groups: groups.map(g => ({ ...g, t: list.filter(t => tg[t] === g.n) })), teachers: list };
    $('#save').disabled = true;
    try {
      if (isNew) {
        const o = await fb.createOrg(data);
        fresh = false; setOrg(o, 'manager'); mtab = 'setup';
        render(); toast('המעון נפתח. עכשיו שולחים לכל גננת את הקוד שלה');
      } else {
        const place = oid, prevOrg = org ? { ...org, oid: place } : null, w = fb.saveOrg(place, data);
        org = { ...org, ...data, u: Date.now() }; cfg = toCfg(org); LS.set('org:' + oid, org);
        if (prevOrg && JSON.stringify(POL.normalizePolicies(prevOrg.alerts)) !== JSON.stringify(normAlerts)) {
          replanPolicies(prevOrg, { ...org, oid: place });
        }
        toast(navigator.onLine ? 'נשמר. הגננות יקבלו את השינוי לבד' : 'נשמר בטלפון. יישלח כשיחזור החיבור');
        $('#save').disabled = false;
        initialSnap = snap();
        drawChips(); drawChecklist();
        await w;
        // codes follow the saved list even if she has left the settings by now: a teacher taken out loses her code here
        await fb.teacherCodes(place, data.teachers).catch(() => {});
        inviteCard();
      }
    } catch { $('#save').disabled = false; toast('לא נשמר. לבדוק את החיבור ולנסות שוב'); }
  };
  if (!isNew) inviteCard();
}
async function inviteCard() {
  const box = $('#invite');
  let k = null;
  try { k = await fb.getKeys(oid); } catch { /* offline */ }
  if (!box?.isConnected) return;
  if (!k) { box.innerHTML = `<section class="card">${head(I.link, 'קישור לגננות', 'אין חיבור. הקישור יופיע כשיחזור')}</section>`; return; }
  const [codes, shared, joined] = await Promise.all([
    fb.teacherCodes(oid, org.teachers || []).catch(() => null),
    fb.sharedPhones(oid).catch(() => 0),
    fb.joinedTeachers ? fb.joinedTeachers(oid).catch(() => []) : Promise.resolve([]),
  ]);
  if (!box?.isConnected) return;
  setupScreen.setJoined?.(joined);
  const ml = inviteLink(k.mk, 'm');
  box.innerHTML = `<section class="card">
      ${head(I.link, 'קוד אישי לכל גננת', 'שולחים לכל גננת את הקוד שלה. גננת שעזבה מוציאים, והשאר ממשיכות כרגיל')}
      <div class="tcl" id="tcodes">${!codes ? '<span class="empty">אין חיבור. הקודים יופיעו כשיחזור</span>' : codes.length ? codes.map(([n, c], i) => `<div class="tcr">${avatar(n, 'xs')}<span class="tw"><span class="tc-top"><b>${esc(n)}</b><span class="tc-st${joined.includes(n) ? ' on' : ''}" data-tjoined="${esc(n)}">${joined.includes(n) ? 'הצטרפה' : 'טרם הצטרפה'}</span></span><span class="code-row"><code dir="ltr" data-tcode="${esc(n)}">••••-••••</code><button type="button" class="code-tog" data-trev="${i}" aria-label="הצגת הקוד של ${esc(n)}" aria-pressed="false">הצג קוד</button></span></span><button type="button" class="sq ok" data-tw="${i}" aria-label="שליחה ל${esc(n)} בוואטסאפ">${I.wa}</button><button type="button" class="sq danger" data-tx="${i}" aria-label="הוצאה של ${esc(n)}">${I.x}</button></div>`).join('') : '<span class="empty">מוסיפים גננות למטה, וכל אחת מקבלת קוד</span>'}</div>
    </section>
    ${shared || k.tc ? `<section class="card">
      ${head(I.lock, 'הקישור המשותף הישן', shared ? `${shared} ${shared === 1 ? 'טלפון עוד מחובר' : 'טלפונים עוד מחוברים'} בקישור או בקוד המשותף. אחרי שכל גננת קיבלה את הקוד שלה, סוגרים אותו` : 'אחרי שכל גננת קיבלה את הקוד שלה, סוגרים אותו')}
      <div class="acts"><button class="link danger" id="rotT">${I.lock}סגירת הקישור המשותף</button></div>
    </section>` : ''}
    ${org.owner ? '' : `<section class="card">
      ${head(I.radar, 'קישור לקב"ט', 'הקב"ט רואה את הטיולים בלוח שלו, בלי לשנות')}
      <div class="acts"><button class="link" id="waV">${I.wa}שליחה בוואטסאפ</button><button class="link" id="cpV">${I.copy}העתקה</button></div>
    </section>
    <section class="card">
      ${head(I.users, 'עוד מנהלת', 'מנהלת נוספת נרשמת ורואה את אותו לוח')}
      <div class="acts"><button class="link" id="waM">${I.wa}שליחת הזמנה בוואטסאפ</button><button class="link" id="cpM">${I.copy}העתקה</button></div>
    </section>`}`;
  if ($('#rotT')) $('#rotT').onclick = async () => {
    if (!await ask({ title: 'לסגור את הקישור המשותף?', text: 'הטלפונים שנכנסו בו יתנתקו. כל גננת נכנסת שוב עם הקוד האישי שלה', ok: 'סגירה', danger: true })) return;
    try { await fb.kickTeachers(oid); inviteCard(); toast('הקישור המשותף נסגר'); } catch { toast('אין חיבור'); }
  };
  const msgT = (n, c) => `שלום ${n}! זה הקישור האישי שלך לדיווח על טיולים ב${org.name}. פותחים פעם אחת, ומאז האפליקציה זוכרת:\n${inviteLink(c, 't')}\n\nהקישור לא נפתח? נכנסים ל-${appLink()} , לוחצים "אני גננת" ומקלידים את הקוד שלך: ${tcFmt(c)}`;
  app.querySelectorAll('[data-trev]').forEach(b => b.onclick = () => {
    const [n, c] = codes[+b.dataset.trev];
    const show = b.getAttribute('aria-pressed') !== 'true';
    const el = b.parentElement?.querySelector('[data-tcode]');
    if (el) el.textContent = show ? tcFmt(c) : '••••-••••';
    b.textContent = show ? 'הסתר' : 'הצג קוד';
    b.setAttribute('aria-label', show ? `הסתרת הקוד של ${n}` : `הצגת הקוד של ${n}`);
    b.setAttribute('aria-pressed', String(show));
  });
  app.querySelectorAll('[data-tw]').forEach(b => b.onclick = () => { const [n, c] = codes[+b.dataset.tw]; go('https://wa.me/?text=' + encodeURIComponent(msgT(n, c))); });
  app.querySelectorAll('[data-tx]').forEach(b => b.onclick = async () => {
    if (setupScreen.confirmLeave && !(await setupScreen.confirmLeave())) return;
    const [n] = codes[+b.dataset.tx];
    if (!await ask({ title: `להוציא את ${esc(n)}?`, text: 'הקוד שלה יפסיק לעבוד והטלפון שלה יתנתק. שאר הגננות ממשיכות כרגיל, בלי קוד חדש', ok: 'הוצאה', danger: true })) return;
    const teachers = (org.teachers || []).filter(t => t !== n), groups = (org.groups || []).map(g => ({ ...g, t: (g.t || []).filter(t => t !== n) }));
    try {
      await fb.saveOrg(oid, { teachers, groups });
      org = { ...org, teachers, groups, u: Date.now() }; cfg = toCfg(org); LS.set('org:' + oid, org);
      await fb.teacherCodes(oid, teachers);
      render(); toast(`${n} הוצאה. שאר הגננות ממשיכות כרגיל`);
    } catch { toast('אין חיבור'); }
  });
  // a place the security officer opened: he already sees it, and only he lets managers in
  if (org.owner) return;
  $('#waM').onclick = () => { go('https://wa.me/?text=' + encodeURIComponent(`הזמנה לנהל את ${org.name} באפליקציית הטיולים:\n${ml}`)); };
  $('#cpM').onclick = () => copyText(ml, 'ההזמנה הועתקה');
  // places opened before the security officer's link have no viewer key yet: it is made on first use
  const vl = async () => { if (!k.vk) { await fb.newKey(oid, 'vk'); k = await fb.getKeys(oid); } return inviteLink(k.vk, 'v'); };
  $('#waV').onclick = async () => { try { const l = await vl(); go('https://wa.me/?text=' + encodeURIComponent(`קישור ללוח הטיולים של ${org.name}. פותחים, נרשמים פעם אחת, ורואים מי בטיול ומי מאחר:\n${l}`)); } catch { toast('אין חיבור'); } };
  $('#cpV').onclick = async () => { try { copyText(await vl(), 'הקישור הועתק'); } catch { toast('אין חיבור'); } };
}

function pickScreen() {
  app.innerHTML = `<div class="pg">${topbar(esc(cfg?.gan || 'יוצאים לטיול'), 'גננת', '', '', cfg?.logo || '')}
    <div class="body">
      <h1 class="pt">מי את?</h1><p class="psub">בוחרים פעם אחת, והאפליקציה זוכרת</p>
      <div class="names">
        ${teachers().map((t, i) => `<button class="name" data-i="${i}" style="--c:${color(t)}">${avatar(t, 'lg')}<b>${esc(t)}</b>${(cfg?.g || []).find(g => (g.t || []).includes(t)) ? `<small>${esc((cfg.g.find(g => (g.t || []).includes(t))).n)}</small>` : ''}${extras().includes(t) && !(cfg?.teachers || []).includes(t) ? `<span class="del" data-del="${i}" role="button" aria-label="מחיקה">${I.x}</span>` : ''}</button>`).join('')}
        <button class="name add" id="add"><span class="av lg">${I.plus}</span><b>אני חדשה</b></button>
      </div>
    </div></div>`;
  app.querySelectorAll('[data-del]').forEach(x => x.onclick = async e => {
    e.stopPropagation();
    const n = teachers()[+x.dataset.del];
    if (!await ask({ title: `למחוק את ${esc(n)} מהרשימה?`, text: 'רק מהטלפון הזה', ok: 'מחיקה', danger: true })) return;
    LS.set('extraTeachers', extras().filter(t => t !== n));
    render();
  });
  app.querySelectorAll('[data-i]').forEach(b => b.onclick = async () => { setMe(teachers()[+b.dataset.i]); await restoreOpenTrip(fb); render(); });
  $('#add').onclick = () => {
    const sheet = openSheet(`${head(I.plus, 'הוספת השם שלך', 'השם יישמר בטלפון הזה')}
      ${inp(I.users, `<input id="newName" maxlength="${NAME_MAX}" placeholder="השם שלך" autocomplete="given-name">`)}
      <button class="btn" id="addOk">הוספה</button><button class="btn sec" id="addNo">ביטול</button>`, 'הוספת השם שלך');
    $('#newName').focus();
    $('#addNo').onclick = sheet.close;
    const ok = () => {
      if (!sheet.isConnected) return;
      const n = cleanName($('#newName').value);
      if (!n) return toast('מה השם שלך?');
      if (!teachers().includes(n)) LS.set('extraTeachers', [...extras(), n]);
      setMe(n); sheet.remove(); render();
    };
    $('#addOk').onclick = ok;
    $('#newName').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } };
  };
}

const UNDO_WINDOW_MS = 10 * 60000;
const tripFromDoc = (o, open) => ({ id: open.id, oid: o, start: open.start, dest: open.dest, kids: open.kids, staff: open.staff, eta: open.eta || null, by: open.by, ...(open.grp ? { grp: open.grp, age: open.age || '' } : {}), ...(Array.isArray(open.edits) && open.edits.length ? { edits: open.edits } : {}) });
const pendingCloseIds = o => new Set((LS.get('fbq') || []).filter(x => x && x.oid === o && (x.kind === 'back' || x.kind === 'cancel' || x.data?.status === 'back' || x.data?.status === 'cancel')).map(x => x.tid));
async function restoreOpenTrip(f, targetOid = oid) {
  if (!f || !targetOid || getTrip(targetOid)) return false;
  const list = await f.openTrips?.(targetOid).catch(() => null);
  if (!Array.isArray(list) || !list.length) return false;
  const closing = pendingCloseIds(targetOid);
  const myUid = f.user()?.uid, myName = me();
  const active = list.filter(t => t && t.status === 'out' && !closing.has(t.id)).sort((a, b) => (b.start || 0) - (a.start || 0));
  const open = (myUid ? active.find(t => t.uid === myUid) : null) || (myName ? active.find(t => t.by === myName) : null);
  if (!open) return false;
  LS.set('trip', tripFromDoc(targetOid, open));
  if (!myName && open.by) setMe(open.by);
  return true;
}
function findDupTrip(list, grpName, hasGroups, targetOid = oid) {
  if (!Array.isArray(list) || !list.length) return null;
  const closing = pendingCloseIds(targetOid);
  const active = list.filter(t => t && t.status === 'out' && !closing.has(t.id)).sort((a, b) => (b.start || 0) - (a.start || 0));
  if (!hasGroups) return active[0] || null;
  const target = cleanName(grpName);
  return target ? active.find(t => cleanName(t.grp) === target) || null : null;
}
function makeEditEntry(act, from, to, at = Date.now()) {
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  return { act, by: cleanName(me() || '') || 'גננת', at, from: clean(from), to: clean(to) };
}
function deviceReadyInfo() {
  if (nativeGeo()) return { ok: true, label: 'אפליקציית האנדרואיד', sub: 'המיקום עובד גם כשהמסך נעול', btn: '' };
  if (standalone()) return { ok: true, label: 'מותקן במסך הבית', sub: isIOS ? 'באייפון משאירים את המסך פתוח בטיול' : 'האפליקציה פתוחה ממסך הבית', btn: '' };
  if (isIOS) return { ok: false, label: 'אייפון — הוספה למסך הבית', sub: 'שיתוף ← הוספה למסך הבית. בטיול משאירים מסך פתוח', btn: 'איך מוסיפים' };
  if (/Android/i.test(navigator.userAgent)) return { ok: false, label: 'אנדרואיד — הוספה למסך הבית', sub: 'תפריט ⋮ ← הוספה למסך הבית, או התקנת האפליקציה', btn: 'איך מוסיפים' };
  return { ok: true, label: 'דפדפן מחשב', sub: 'בטיולים מומלץ לדווח מהטלפון', btn: '' };
}
function homeScreen() {
  const last = LS.get('last') || {};
  const today = dayKey();
  const h = new Date().getHours();
  const greet = h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : 'ערב טוב';
  const gs = cfg?.g || [];
  const myGroups = gs.filter(g => (g.t || []).includes(me()));
  const allowedGs = myGroups.length ? myGroups : gs;
  let grp = allowedGs.length === 1 ? allowedGs[0].n : (allowedGs.some(g => g.n === store.get('grp')) ? store.get('grp') : '');
  let liveOpen = [];
  let rosters = LS.get('rosters:' + oid) || [], atts = LS.get('att:' + oid + ':' + today) || [];
  let kidsEdited = false, kidsPrefilled = false;
  let showReady = !DEMO && !LS.get('readyDone') && !LS.get('lastDone');
  let geoReady = nativeGeo() ? 'native' : (LS.get('geoReady') || 'unknown');
  const lc = LS.get('lastCancel');
  const canUndoCancel = !!(lc && lc.trip && lc.trip.oid === oid && Date.now() - lc.at <= UNDO_WINDOW_MS);
  const devInfo = deviceReadyInfo();
  const alertsReady = !!(cfg?.t && (LS.get('alertsOn:' + alertTopic(me())) || (!DEMO && 'Notification' in window && Notification.permission === 'granted')));
  const readyHtml = () => {
    const gState = geoReady === 'ok' ? ['ok', 'מוכן', 'המיקום מאושר ועובד בטלפון הזה']
      : geoReady === 'denied' ? ['bad', 'חסום', 'מאשרים גישה למיקום בהגדרות הטלפון/דפדפן']
      : geoReady === 'native' ? ['warn', 'לבדוק', 'לוחצים לבדיקה ולאישור מיקום והתראות גם במסך נעול']
      : ['warn', 'לבדוק', 'בודקים עכשיו שהמיקום מאושר לפני היציאה הראשונה'];
    return `<section class="card ready-card" id="readyCard">
      <div class="ready-head"><b>בדיקת מוכנות לפני טיול ראשון</b><button type="button" class="link sm" id="hideReady">להסתיר</button></div>
      <div class="ready-row"><span class="rtag ${gState[0]}">${gState[1]}</span><div><b>מיקום (GPS)</b><span>${gState[2]}</span></div><button type="button" class="btn soft sm" id="checkGeo">בדיקה</button></div>
      ${cfg?.t ? `<div class="ready-row"><span class="rtag ${alertsReady ? 'ok' : 'warn'}">${alertsReady ? 'מופעל' : 'כבוי'}</span><div><b>התראות איחור</b><span>${alertsReady ? 'מופעלות בטלפון הזה' : 'כדי לקבל תזכורת אם שכחת לסמן חזרה'}</span></div><button type="button" class="btn soft sm" id="checkAlerts">${alertsReady ? 'בדיקה' : 'הפעלה'}</button></div>` : ''}
      <div class="ready-row"><span class="rtag ${devInfo.ok ? 'ok' : 'warn'}">${devInfo.ok ? 'מוכן' : 'מומלץ'}</span><div><b>${devInfo.label}</b><span>${devInfo.sub}</span></div>${devInfo.btn ? `<button type="button" class="btn soft sm" id="checkInst">${devInfo.btn}</button>` : ''}</div>
    </section>`;
  };
  app.innerHTML = `
    <div class="pg">${topbar(esc(cfg?.gan || ''), 'דיווח טיול', store.get('myCode') === me() ? `<span class="whoami">${avatar(me(), 'xs')}${esc(me())}</span>` : `<button type="button" class="whoami" id="switch" aria-label="החלפת גננת">${avatar(me(), 'xs')}${esc(me())}</button>`, '', cfg?.logo || '')}
    <div class="body">
      <p class="hello">${greet},</p><h1 class="pt">${esc(me())}</h1>
      <div id="homeSync">${syncBannerHtml()}</div>
      <div id="dupSlot"></div>
      ${canUndoCancel ? `<section class="sync-bar undo" id="undoCancelBar" role="status"><span class="si">${I.refresh}</span><div><b>הטיול ל${esc(lc.trip.dest)} בוטל</b><span>לחצת בטעות? אפשר להחזיר אותו ללוח</span></div><button type="button" class="btn soft sm" id="undoCancel">החזרת הטיול</button></section>` : ''}
      <div id="readySlot">${showReady ? readyHtml() : ''}</div>
      ${ATT_ON ? '' : '<!--'}<button type="button" class="att-card" id="openAtt"><span class="chi">${I.check}</span><span><b>נוכחות יומית</b><small>סימון מי הגיע היום</small></span>${I.chev}</button>${ATT_ON ? '' : '-->'}
      <section class="card">
        ${allowedGs.length ? `<div class="field"><span class="lbl" id="grpL">${GW.out}</span><div class="seg quick" id="grps" role="group" aria-labelledby="grpL">${allowedGs.map(g => `<button type="button" data-grp="${esc(g.n)}" aria-pressed="${g.n === grp}"${g.n === grp ? ' class="on"' : ''}>${esc(grpLabel(g.n, g.a))}</button>`).join('')}</div>${myGroups.length && gs.length > myGroups.length ? `<p class="hint" id="grpLock">משויכת ל${esc(myGroups.map(g => g.n).join(', '))} · לשינוי כיתה פונים למנהלת</p>` : ''}</div>` : ''}
        <div class="field"><label class="lbl" for="dest">לאן יוצאים?</label>${inp(I.pin, `<input id="dest" maxlength="80" placeholder="למשל: הגינה הציבורית" value="${esc(last.dest || '')}">`)}
          ${dests().length ? `<div class="seg quick" id="dests">${dests().map(d => `<button type="button" data-dest="${esc(d)}"${d === last.dest ? ' class="on"' : ''}>${esc(d)}</button>`).join('')}</div>` : ''}</div>
        <div class="grid2">
          ${stepper('kids', '', `<span class="tag p">${I.kid}</span>ילדים`)}
          ${stepper('staff', last.staff || '', `<span class="tag v">${I.users}</span>אנשי צוות`)}
        </div>
        <p class="att-note" id="kidsHint" aria-live="polite" hidden></p>
        <div class="field"><label class="lbl" for="eta">חוזרים בעוד… <small>לא חובה</small></label>
          <div class="seg quick" id="etas">${[60, 120, 180].map(m => `<button type="button" data-in="${m}">${m === 60 ? 'שעה' : m === 120 ? 'שעתיים' : '3 שעות'}</button>`).join('')}</div>
          ${inp(I.clock, '<input id="eta" type="text" inputmode="numeric" maxlength="5" dir="ltr" autocomplete="off" placeholder="או שעה מדויקת, למשל 15:30">')}</div>
      </section>
      <div class="foot">
        ${!DEMO ? `<button type="button" class="link" id="openReady">${I.pin}בדיקת מוכנות (מיקום והתראות)</button>` : ''}
        ${cfg?.t ? (() => { const st = syncAlertState([alertTopic(me())]); return `<button class="link bell${st.code === 'on' ? ' on' : ''}" id="alerts">${I.bell}${esc(alertBtnLabel(st, 'teacher'))}</button>`; })() : ''}${installBtn()}
      </div>
    </div></div>
    <div class="dock"><button class="btn big go" id="go"><span class="bi">${I.bus}</span>יוצאים לטיול</button></div>`;
  bindSteppers();
  bindSyncRetry($('#homeSync'));
  homeScreen.syncQ = () => {
    if (screen !== 'home' || !$('#homeSync')) return;
    $('#homeSync').innerHTML = syncBannerHtml();
    bindSyncRetry($('#homeSync'));
  };
  const paintReady = () => {
    if (screen !== 'home' || !$('#readySlot')) return;
    $('#readySlot').innerHTML = showReady ? readyHtml() : '';
    if (!showReady) return;
    if ($('#hideReady')) $('#hideReady').onclick = () => { showReady = false; LS.set('readyDone', true); paintReady(); };
    if ($('#checkAlerts')) $('#checkAlerts').onclick = () => alertSheet(me());
    if ($('#checkInst')) $('#checkInst').onclick = () => install();
    if ($('#checkGeo')) $('#checkGeo').onclick = () => {
      if (nativeGeo()) {
        try { nativeGeo().requestPermissions?.(); } catch {}
        geoReady = 'ok'; LS.set('geoReady', 'ok'); paintReady();
        return toast('הרשאות המיקום נבדקו — המיקום יפעל גם כשהמסך נעול');
      }
      if (!navigator.geolocation) { geoReady = 'denied'; paintReady(); return toast('הטלפון הזה לא תומך במיקום'); }
      toast('בודקים מיקום…');
      navigator.geolocation.getCurrentPosition(
        () => { geoReady = 'ok'; LS.set('geoReady', 'ok'); paintReady(); toast('המיקום עובד ומוכן לטיול'); },
        e => { geoReady = e?.code === 1 ? 'denied' : 'unknown'; paintReady(); toast(e?.code === 1 ? 'המיקום חסום בהגדרות הדפדפן' : 'אין קליטת GPS כרגע, לנסות שוב ליד חלון'); },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    };
  };
  paintReady();
  if (!DEMO && !nativeGeo() && navigator.permissions?.query) {
    navigator.permissions.query({ name: 'geolocation' }).then(st => {
      if (screen !== 'home') return;
      if (st.state === 'granted') { geoReady = 'ok'; LS.set('geoReady', 'ok'); }
      else if (st.state === 'denied') geoReady = 'denied';
      if (showReady) paintReady();
    }).catch(() => {});
  }
  if ($('#openReady')) $('#openReady').onclick = () => { showReady = !showReady; paintReady(); if (showReady) $('#readyCard')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
  if ($('#undoCancel')) $('#undoCancel').onclick = async () => {
    const cur = LS.get('lastCancel');
    if (!cur?.trip || cur.trip.oid !== oid) return;
    if (Date.now() - cur.at > UNDO_WINDOW_MS) { LS.set('lastCancel', null); return render('home'); }
    const now = Date.now();
    const edits = [...(cur.trip.edits || []), makeEditEntry('undo_cancel', 'בוטל', 'בטיול', now)];
    const restored = { ...cur.trip, edits };
    LS.set('trip', restored);
    LS.set('lastCancel', null);
    report('undo_cancel', restored, { at: now, edits });
    scheduleAlerts(restored);
    toast('הטיול הוחזר ללוח');
    render('trip');
  };
  const syncAtt = () => {
    if (screen !== 'home') return;
    const btn = $('#openAtt'), hint = $('#kidsHint'), kidsIn = $('#kids');
    if (!btn || !kidsIn) return;
    const target = gs.length ? grp : '';
    const roster = rosters.find(r => r.id === grpKey(target));
    const effAtts = applyAttQueue(oid, today, atts, rosters);
    const att = effAtts.find(a => a.id === attId(today, target));
    const st = attStats(roster, att);
    const pending = hasPendingAtt(oid, today, target);
    const hasGrp = !gs.length || !!grp;
    let tone = '', title = 'נוכחות יומית', sub = 'בוחרים קבוצה ומסמנים מי הגיע היום';
    if (hasGrp) {
      const gPrefix = grp ? `${esc(grp)} · ` : '';
      if (!st.total) { title = `${gPrefix}נוכחות יומית`; sub = 'מוסיפים רשימת ילדים ומסמנים מי הגיע היום'; }
      else if (st.done) { tone = 'ok'; title = `${gPrefix}נוכחות היום הושלמה`; sub = `${st.present} נוכחים · ${st.absent} חסרים${st.at ? ` · עודכן ב-${hhmm(st.at)}` : ''}`; }
      else if (st.present + st.absent > 0) { tone = 'warn'; title = `${gPrefix}נוכחות היום (${st.present + st.absent}/${st.total})`; sub = `${st.present} נוכחים · ${st.absent} חסרים · נותרו ${st.unmarked}`; }
      else { tone = 'warn'; title = `${gPrefix}נוכחות היום טרם סומנה`; sub = `${st.total} ילדים ברשימה · לוחצים לסימון`; }
      if (pending) sub += ' · נשמר בטלפון, יישלח כשיחזור החיבור';
    }
    btn.className = 'att-card' + (tone ? ' ' + tone : '');
    btn.innerHTML = `<span class="chi ${tone === 'ok' ? 'g' : tone === 'warn' ? 'o' : ''}">${I.check}</span><span><b>${title}</b><small>${sub}</small></span>${I.chev}`;
    quiet(btn);
    const hasToday = hasGrp && (st.present > 0 || (st.done && st.total > 0));
    if (hasToday && !kidsEdited) { kidsIn.value = String(st.present); kidsPrefilled = true; }
    else if (!hasToday && kidsPrefilled && !kidsEdited) { kidsIn.value = ''; kidsPrefilled = false; }
    if (hasToday) {
      const cur = count(kidsIn.value);
      hint.textContent = cur === st.present ? `לפי נוכחות היום (${st.present} נוכחים) — אפשר לתקן אם מישהו נשאר בגן` : `נוכחות היום: ${st.present} נוכחים · עודכן ליציאה זו`;
      hint.hidden = false;
    } else {
      hint.textContent = ''; hint.hidden = true;
    }
  };
  syncAtt();
  let alive = true, offs = [];
  const openExistingTrip = dup => {
    LS.set('trip', tripFromDoc(oid, dup));
    render('trip');
  };
  const syncDup = () => {
    if (screen !== 'home' || !$('#dupSlot')) return;
    const dup = findDupTrip(liveOpen, grp, gs.length > 0);
    $('#dupSlot').innerHTML = dup ? `<section class="sync-bar" id="dupBar" role="status"><span class="si">${I.alert}</span><div><b>כבר יש טיול פעיל${dup.grp ? ` (${esc(dup.grp)})` : ''}</b><span>${esc(dup.by)} בטיול ל${esc(dup.dest)} · ${dup.kids} ילדים</span></div><button type="button" class="btn soft sm" id="openActiveTrip">לטיול הפעיל</button></section>` : '';
    if (dup && $('#openActiveTrip')) $('#openActiveTrip').onclick = () => openExistingTrip(dup);
  };
  const loadOpenTrips = f => {
    if (!alive || !f?.openTrips || !oid) return;
    f.openTrips(oid).then(list => {
      if (!alive || screen !== 'home') return;
      liveOpen = Array.isArray(list) ? list : [];
      syncDup();
    }).catch(() => {});
  };
  const startWatch = f => {
    loadOpenTrips(f);
    if (!ATT_ON || !alive || !f?.user() || !oid) return;
    const mine = oid, onErr = e => { if (e?.code === 'permission-denied') clearAttCache(mine); };
    offs = [
      f.watchRosters(oid, l => { rosters = l; LS.set('rosters:' + mine, l); syncAtt(); }, onErr),
      f.watchAttendance(oid, today, l => { atts = l; LS.set('att:' + mine + ':' + today, l); syncAtt(); }, onErr),
    ];
  };
  if (fb?.user()) startWatch(fb); else fbReady.then(startWatch).catch(() => {});
  homeScreen.onFlush = syncAtt;
  render.off = () => { alive = false; homeScreen.onFlush = null; offs.forEach(x => x()); };
  if ($('#openAtt')) $('#openAtt').onclick = () => { attGrp = grp; render('att'); };
  $('#kids').addEventListener('input', () => { kidsEdited = true; kidsPrefilled = false; syncAtt(); });
  app.querySelectorAll('[data-step="kids"]').forEach(b => b.addEventListener('click', () => { kidsEdited = true; kidsPrefilled = false; syncAtt(); }));
  if ($('#switch')) $('#switch').onclick = () => { setMe(null); render(); };
  if ($('#alerts')) {
    const syncTeacherBtn = () => refreshAlertEl($('#alerts'), [alertTopic(me())], 'teacher', 'btn');
    syncTeacherBtn();
    $('#alerts').onclick = () => alertSheet(me(), 'teacher', cfg?.t, cfg?.gan, { oid, onUpdate: syncTeacherBtn });
  }
  const pick = (box, b) => { box.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); };
  app.querySelectorAll('[data-grp]').forEach(b => b.onclick = () => { grp = b.dataset.grp; store.set('grp', grp); kidsEdited = false; pick($('#grps'), b); syncAtt(); syncDup(); });
  app.querySelectorAll('[data-dest]').forEach(b => b.onclick = () => { $('#dest').value = b.dataset.dest; pick($('#dests'), b); });
  $('#dest').oninput = () => $('#dests') && pick($('#dests'), [...$('#dests').children].find(b => b.dataset.dest === $('#dest').value.trim()));
  app.querySelectorAll('[data-in]').forEach(b => b.onclick = () => {
    const d = new Date(Date.now() + +b.dataset.in * 60000); d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
    $('#eta').value = hhmm(d); pick($('#etas'), b);
  });
  $('#eta').oninput = e => {
    pick($('#etas'), null);
    let v = e.target.value.replace(/[^\d:]/g, '');
    if (!v.includes(':') && v.length > 2) v = v.length === 3 && +v[0] > 2 ? v[0] + ':' + v.slice(1) : v.slice(0, 2) + ':' + v.slice(2, 4);
    e.target.value = v.slice(0, 5);
  };
  $('#go').onclick = async () => {
    if (getTrip()) return render();
    const kids = count($('#kids').value), staff = count($('#staff').value), dest = $('#dest').value.replace(/\s+/g, ' ').trim().slice(0, 80), etaV = $('#eta').value;
    if (gs.length && !grp) return toast(GW.out);
    if (myGroups.length && !myGroups.some(x => x.n === grp)) return toast('אין הרשאה להוציא טיול לכיתה שלא שויכת אליה');
    if (!dest) return toast('לאן יוצאים?');
    if (!(kids > 0)) return toast(kids === 0 ? 'כמה ילדים יוצאים?' : 'מספר הילדים צריך להיות מספר שלם');
    if (kids > MAX_COUNT) return toast('מספר הילדים גדול מדי');
    if (!(staff > 0)) return toast(staff === 0 ? 'כמה אנשי צוות?' : 'מספר אנשי הצוות צריך להיות מספר שלם');
    if (staff > MAX_COUNT) return toast('מספר אנשי הצוות גדול מדי');
    const freshOpen = await fb?.openTrips?.(oid).catch(() => liveOpen);
    if (Array.isArray(freshOpen)) { liveOpen = freshOpen; syncDup(); }
    const dup = findDupTrip(liveOpen, grp, gs.length > 0);
    if (dup) {
      const sheet = openSheet(`
        <h2 class="sh">כבר יש טיול פעיל</h2>
        <p class="sp">${dup.grp ? esc(dup.grp) + ' · ' : ''}${esc(dup.by)} בטיול ל${esc(dup.dest)} (${dup.kids} ילדים). לא ניתן לפתוח טיול שני במקביל לאותה כיתה</p>
        <button type="button" class="btn" id="goActiveTrip">מעבר לטיול הפעיל</button>
        <button type="button" class="btn sec" id="dupNo">סגירה</button>`, 'כבר יש טיול פעיל');
      sheet.querySelector('#dupNo').onclick = sheet.close;
      sheet.querySelector('#goActiveTrip').onclick = () => { sheet.close(); openExistingTrip(dup); };
      return;
    }
    let eta = null;
    if (etaV.trim()) {
      const m = etaV.trim().match(/^([01]?\d|2[0-3]):?([0-5]\d)$/);
      if (!m) return toast('שעת החזרה צריכה להיות כמו 15:30');
      const [, hh, mm] = m; const d = new Date(); d.setHours(+hh, +mm, 0, 0);
      if (isNaN(d)) return toast('שעת החזרה לא תקינה');
      // an earlier hour is tomorrow only when it is late in the day (a trip that crosses midnight); otherwise it is a typo
      if (d <= Date.now()) { if (Date.now() - d < 12 * 3600000) return toast('שעת החזרה כבר עברה. לתקן או להשאיר ריק'); d.setDate(d.getDate() + 1); }
      eta = d.getTime();
    }
    const g = gs.find(x => x.n === grp);
    const etaTxt = eta ? `חזרה משוערת ב-${hhmm(eta)}` : 'בלי שעת חזרה משוערת';
    if (!await ask({ title: `יוצאים ל${esc(dest)} עם ${kids} ילדים ו${staff} צוות?`, text: `${g ? esc(g.n) + ' · ' : ''}${etaTxt}`, ok: 'כן, יוצאים לטיול', no: 'חזרה לתיקון' })) return;
    if (getTrip()) return render();
    const t = { id: newTripId(), oid, start: Date.now(), dest, kids, staff, eta, by: me(), ...(g ? { grp: g.n, age: g.a } : {}), edits: [] };
    if (g) store.set('grp', g.n);
    LS.set('last', { dest, staff });
    LS.set('dests', [dest, ...dests().filter(d => d !== dest)].slice(0, 4));
    LS.set('trip', t);
    LS.set('showDone', null);
    LS.set('lastCancel', null);
    report('out', t);
    scheduleAlerts(t);
    render();
  };
}

function attScreen() {
  const isT = role() === 'teacher', today = dayKey(), gs = cfg?.g || [];
  const mine = isT ? gs.find(g => (g.t || []).includes(me()))?.n : '';
  let grp = gs.length ? (gs.some(g => g.n === attGrp) ? attGrp : mine || (gs.some(g => g.n === store.get('grp')) ? store.get('grp') : gs[0].n)) : '';
  let rosters = LS.get('rosters:' + oid) || [], atts = LS.get('att:' + oid + ':' + today) || [];
  let editKids = false, saving = false, kidDraft = '';
  const dateLabel = new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  const getRoster = g => rosters.find(r => r.id === grpKey(g)) || { id: grpKey(g), grp: g, kids: [] };
  const getAtt = g => applyAttQueue(oid, today, atts, rosters).find(a => a.id === attId(today, g)) || null;
  const upsertLocal = (arr, item) => { const i = arr.findIndex(x => x.id === item.id); return i >= 0 ? arr.map((x, j) => j === i ? item : x) : [...arr, item]; };
  const draw = () => {
    if (screen !== 'att') return;
    const y = scrollY, roster = getRoster(grp), att = getAtt(grp), st = attStats(roster, att);
    const pending = hasPendingAtt(oid, today, grp);
    const showEdit = editKids || !st.total;
    const doneOf = g => attStats(getRoster(g), getAtt(g)).done;
    redraw(() => app.innerHTML = `<div class="pg">${topbar('נוכחות יומית', esc(cfg?.gan || ''), isT ? who(me()) : '', isT ? backBtn('attBack') : '', cfg?.logo || '')}
      <div class="body">
        <p class="psub">${esc(dateLabel)}</p>
        ${gs.length > 1 ? `<div class="seg quick att-grps" id="attGrps" role="group" aria-label="בחירת קבוצה">${gs.map(g => `<button type="button" data-ag="${esc(g.n)}" class="${g.n === grp ? 'on' : ''}" aria-pressed="${g.n === grp}">${doneOf(g.n) ? '<i class="adot" aria-hidden="true"></i>' : ''}${esc(grpLabel(g.n, g.a))}</button>`).join('')}</div>` : ''}
        <section class="card att-sum${st.done ? ' done' : ''}" id="attSum">
          <div class="att-counts">
            <div class="ac in"><b id="attPresent">${st.present}</b><span>נוכחים</span></div>
            <div class="ac out"><b id="attAbsent">${st.absent}</b><span>חסרים</span></div>
            <div class="ac left"><b id="attLeft">${st.unmarked}</b><span>טרם סומנו</span></div>
          </div>
          <p class="att-st">${st.done ? `${I.check}<span>נוכחות היום הושלמה${st.by ? ` · ${esc(st.by)} (${hhmm(st.at)})` : ''}</span>` : st.total ? '<span>מסמנים מי הגיע ומי חסר היום</span>' : '<span>מוסיפים את שמות הילדים בקבוצה כדי להתחיל לסמן נוכחות</span>'}</p>
          ${pending ? '<p class="att-st att-pending" id="attPending"><span>נשמר בטלפון — יישלח כשיחזור החיבור</span></p>' : ''}
          ${st.total && st.present < st.total ? `<button type="button" class="btn soft att-all" id="markAllIn">${I.check}כולם הגיעו (${st.total})</button>` : ''}
        </section>
        ${st.total ? `<section class="rl att-list" id="attList">${st.kids.map(k => {
          const m = st.marks[k.id] || '';
          return `<div class="att-row${m ? ' m-' + m : ''}" data-krow="${esc(k.id)}">
            ${avatar(k.n, 'xs')}<span class="att-name">${esc(k.n)}</span>
            <div class="att-btns">
              <button type="button" class="att-b in${m === 'in' ? ' on' : ''}" data-kid="${esc(k.id)}" data-val="in" aria-pressed="${m === 'in'}">${I.check}<span>הגיע</span></button>
              <button type="button" class="att-b out${m === 'out' ? ' on' : ''}" data-kid="${esc(k.id)}" data-val="out" aria-pressed="${m === 'out'}">${I.x}<span>חסר</span></button>
              ${showEdit ? `<button type="button" class="att-rm" data-rmkid="${esc(k.id)}" aria-label="הסרת ${esc(k.n)}">${I.x}</button>` : ''}
            </div>
          </div>`;
        }).join('')}</section>` : ''}
        ${showEdit ? `<section class="card" id="rosterBox">
          ${head(I.kid, st.total ? 'הוספת ילד או ילדה לרשימה' : 'רשימת הילדים' + (grp ? ' · ' + esc(grp) : ''), 'מוסיפים פעם אחת. אפשר גם להדביק כמה שמות בשורות')}
          <div class="addrow">${inp(I.plus, `<input id="kidName" maxlength="2000" placeholder="שם הילד/ה" value="${esc(kidDraft)}">`) }<button type="button" class="sq" id="kidAdd" aria-label="הוספת ילד">${I.plus}</button></div>
        </section>` : ''}
        ${st.total ? `<div class="foot"><button type="button" class="link" id="toggleEditKids">${editKids ? 'סיום עריכת רשימת הילדים' : 'עריכת רשימת הילדים'}</button></div>` : ''}
      </div></div>
      ${isT ? `<div class="dock"><button class="btn big ok" id="attDone">${I.check}חזרה לדיווח טיול${st.present > 0 ? ` (${st.present} נוכחים)` : ''}</button></div>` : tabs('att')}`);
    if (!isT) bindTabs();
    if ($('#attBack')) $('#attBack').onclick = () => { if (grp) store.set('grp', grp); attGrp = grp; render('home'); };
    if ($('#attDone')) $('#attDone').onclick = () => { if (grp) store.set('grp', grp); attGrp = grp; render('home'); };
    app.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => { grp = b.dataset.ag; attGrp = grp; if (isT) store.set('grp', grp); draw(); });
    if ($('#toggleEditKids')) $('#toggleEditKids').onclick = () => { editKids = !editKids; draw(); };
    const commitMarks = async patch => {
      if (dayKey() !== today) return render('att');
      const targetGrp = grp, r = getRoster(targetGrp), cur = attStats(r, getAtt(targetGrp)).marks;
      const st2 = attStats(r, { marks: { ...cur, ...patch } });
      const optimistic = { id: attId(today, targetGrp), day: today, grp: cleanName(targetGrp), marks: st2.marks, present: st2.present, absent: st2.absent, total: st2.total, done: st2.done, by: attActor(), at: Date.now() };
      atts = upsertLocal(atts, optimistic); LS.set('att:' + oid + ':' + today, atts);
      const p = saveAttDoc(targetGrp, r, patch, today);
      draw();
      const res = await p.catch(() => ({ ok: false, queued: hasPendingAtt(oid, today, targetGrp) }));
      if (res?.queued) toast('נשמר בטלפון — יישלח כשיחזור החיבור');
      draw();
    };
    app.querySelectorAll('[data-kid]').forEach(b => b.onclick = () => {
      commitMarks({ [b.dataset.kid]: b.dataset.val });
    });
    if ($('#markAllIn')) $('#markAllIn').onclick = () => {
      const r = getRoster(grp), all = {};
      for (const k of r.kids || []) all[k.id] = 'in';
      commitMarks(all);
    };
    const saveRoster = async (targetGrp, nextKids) => {
      if (saving) return;
      saving = true;
      try {
        const doc = { grp: cleanName(targetGrp), kids: nextKids, at: Date.now(), by: attActor(), uid: fb.user().uid };
        rosters = upsertLocal(rosters, { id: grpKey(targetGrp), ...doc }); LS.set('rosters:' + oid, rosters);
        await fb.putRoster(oid, grpKey(targetGrp), doc);
        const existingAtt = getAtt(targetGrp);
        if (existingAtt && dayKey() === today) await saveAttDoc(targetGrp, doc, {}, today);
        draw();
      } catch { toast('לא נשמר. לבדוק את החיבור'); }
      finally { saving = false; }
    };
    const addKids = (text = $('#kidName')?.value || '') => {
      const targetGrp = grp;
      const names = text.split(/[\r\n,;]/).map(cleanName).filter(Boolean);
      if (!names.length) return toast('כותבים שם של ילד או ילדה');
      const r = getRoster(targetGrp), next = [...(r.kids || [])];
      let added = 0;
      for (const n of names) {
        if (next.length >= 100) break;
        if (next.some(k => k.n === n)) continue;
        next.push({ id: kidId(), n }); added++;
      }
      kidDraft = '';
      if ($('#kidName')) $('#kidName').value = '';
      if (!added) return toast('השם כבר נמצא ברשימה');
      saveRoster(targetGrp, next);
    };
    if ($('#kidAdd')) $('#kidAdd').onclick = () => { addKids(); $('#kidName')?.focus(); };
    if ($('#kidName')) {
      $('#kidName').oninput = e => { kidDraft = e.target.value; };
      $('#kidName').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addKids(); } };
      $('#kidName').addEventListener('paste', e => { const t = e.clipboardData?.getData('text') || ''; if (/[\r\n]/.test(t)) { e.preventDefault(); addKids(t); } });
    }
    app.querySelectorAll('[data-rmkid]').forEach(b => b.onclick = async () => {
      const targetGrp = grp, r = getRoster(targetGrp), k = (r.kids || []).find(x => x.id === b.dataset.rmkid);
      if (!k || !await ask({ title: `להסיר את ${esc(k.n)} מהרשימה?`, ok: 'הסרה', danger: true })) return;
      saveRoster(targetGrp, (getRoster(targetGrp).kids || []).filter(x => x.id !== k.id));
    });
    scrollTo(0, y);
  };
  draw();
  let alive = true, offs = [];
  const startWatch = f => {
    if (!alive || !f?.user() || !oid) return;
    const mine = oid, onErr = e => { if (e?.code === 'permission-denied') clearAttCache(mine); };
    offs = [
      f.watchRosters(oid, l => { rosters = l; LS.set('rosters:' + mine, l); draw(); }, onErr),
      f.watchAttendance(oid, today, l => { atts = l; LS.set('att:' + mine + ':' + today, l); draw(); }, onErr),
    ];
  };
  if (fb?.user()) startWatch(fb); else fbReady.then(startWatch).catch(() => {});
  attScreen.onFlush = draw;
  render.off = () => { alive = false; attScreen.onFlush = null; offs.forEach(x => x()); };
}

const dests = () => (LS.get('dests') || []).filter(d => typeof d === 'string' && d).slice(0, 4);
const MAX_COUNT = 300;
// '' -> 0, anything that is not a whole number -> NaN
const count = v => { v = String(v).trim(); return v === '' ? 0 : /^\d+$/.test(v) ? +v : NaN; };
const emergencyButton = () => phoneOk(normPhone(cfg?.emergency)) ? `<a class="btn emergency" id="emergencyCall" href="tel:+${esc(normPhone(cfg.emergency))}">${I.phone}<span><b>שיחת חירום</b><small>חיוג מיידי למספר שהקב"ט הגדיר</small></span></a>` : '';

function tripScreen() {
  const t = getTrip(oid);
  if (!t) return render('home');
  let countedAll = false;
  app.innerHTML = `
    <div class="pg">${topbar(esc(cfg?.gan || ''), 'בטיול', who(t.by), '', cfg?.logo || '')}
    <div class="body">
      ${status('out', `${I.bus}${t.grp ? esc(t.grp) + ' · ' : ''}בטיול עכשיו`, `
        <h1 class="dest">${esc(t.dest)}</h1>
        <p class="meta">${t.kids} ילדים · ${t.staff} אנשי צוות</p>
        <div class="times"><div><span>יצאתם</span><b>${when(t.start)}</b></div><div><span>${t.eta ? 'חוזרים' : 'תזכורת'}</span><b>${when(remindAt(t), t.start)}</b></div><div><span>בחוץ כבר</span><b class="timer" id="timer">${clock(Date.now() - t.start)}</b></div></div>
        <div id="late"></div>`)}
      <div id="syncSlot">${syncBannerHtml(t.id)}</div>
      <section class="geo wait" id="geo" role="status"></section>
      <div id="emergencySlot">${emergencyButton()}</div>
      <section class="card">
        ${stepper('kidsBack', '', `<span class="tag g">${I.kid}</span>כשחוזרים: כמה ילדים חזרו?`)}
        <button type="button" class="btn soft count-ok" id="countedAll">${I.check}ספרתי, חזרו כל ${t.kids} הילדים</button>
        <p class="hint" id="miss" aria-live="polite"></p>
      </section>
      <div class="foot">
        <button type="button" class="btn sec sm" id="editTrip">${I.gear}עריכת פרטי הטיול</button>
        <button class="link" id="cal">${I.bell}תזכורת ביומן ל-${when(remindAt(t))}</button>
        <button class="link" id="resend">${I.wa}שליחת הודעה ב${cfg?.ch === 'sms' ? 'SMS' : 'וואטסאפ'} (לא חובה)</button>
        <button class="link danger" id="cancel">ביטול הטיול</button>
      </div>
    </div></div>
    <div class="dock"><button class="btn big ok" id="back"><span class="bi">${I.check}</span><span id="backL">חזרנו לגן</span></button></div>`;
  bindSteppers();
  bindSyncRetry($('#syncSlot'));
  tripScreen.sync = () => {
    if (screen !== 'trip' || !$('#syncSlot')) return;
    $('#syncSlot').innerHTML = syncBannerHtml(t.id);
    bindSyncRetry($('#syncSlot'));
  };
  geoPaint();
  const backLabel = () => {
    const raw = String($('#kidsBack').value).trim();
    const n = raw === '' ? NaN : count(raw);
    const short = !isNaN(n) && n < t.kids;
    const over = !isNaN(n) && n > t.kids;
    $('#countedAll').classList.toggle('on', countedAll && n === t.kids);
    $('#backL').textContent = raw === '' ? 'חזרנו לגן' : n === t.kids ? `חזרנו לגן, כל ${t.kids} הילדים` : !isNaN(n) ? `חזרנו לגן עם ${n} ילדים` : 'חזרנו לגן';
    $('#back').classList.toggle('warnb', short || over);
    $('#miss').textContent = short ? `יצאו ${t.kids}. חסרים ${t.kids - n}` : over ? `יצאו ${t.kids}, הוזנו ${n} (יותר מהיוצאים — יש לוודא)` : '';
  };
  backLabel();
  $('#countedAll').onclick = () => { countedAll = true; $('#kidsBack').value = String(t.kids); backLabel(); };
  $('#kidsBack').addEventListener('input', () => { countedAll = false; backLabel(); });
  app.querySelectorAll('[data-step="kidsBack"]').forEach(b => b.addEventListener('click', () => { countedAll = false; backLabel(); }));
  $('#editTrip').onclick = () => {
    const cur = getTrip(oid);
    if (!cur || cur.id !== t.id) return render();
    const sheet = openSheet(`
      <h2 class="sh">עריכת פרטי הטיול</h2>
      <p class="sp">העדכון יופיע מיד בלוח עם תיעוד של השינוי</p>
      <div class="field"><label class="lbl" for="edDest">יעד</label>${inp(I.pin, `<input id="edDest" maxlength="80" value="${esc(cur.dest)}">`)}</div>
      <div class="grid2">
        ${stepper('edKids', cur.kids, `<span class="tag p">${I.kid}</span>ילדים`)}
        ${stepper('edStaff', cur.staff, `<span class="tag v">${I.users}</span>אנשי צוות`)}
      </div>
      <div class="field"><label class="lbl" for="edEta">שעת חזרה משוערת <small>לא חובה</small></label>${inp(I.clock, `<input id="edEta" type="text" inputmode="numeric" maxlength="5" dir="ltr" autocomplete="off" placeholder="למשל 15:30" value="${cur.eta ? hhmm(cur.eta) : ''}">`)}</div>
      <button type="button" class="btn" id="edSave">שמירת עדכון</button>
      <button type="button" class="btn sec" id="edNo">ביטול</button>`, 'עריכת פרטי הטיול');
    bindSteppers(sheet);
    sheet.querySelector('#edNo').onclick = sheet.close;
    sheet.querySelector('#edSave').onclick = () => {
      const dest = sheet.querySelector('#edDest').value.replace(/\s+/g, ' ').trim().slice(0, 80);
      const kids = count(sheet.querySelector('#edKids').value);
      const staff = count(sheet.querySelector('#edStaff').value);
      const etaV = sheet.querySelector('#edEta').value.trim();
      if (!dest) return toast('לאן יוצאים?');
      if (!(kids > 0)) return toast('כמה ילדים יוצאים?');
      if (kids > MAX_COUNT) return toast('מספר הילדים גדול מדי');
      if (!(staff > 0)) return toast('כמה אנשי צוות?');
      if (staff > MAX_COUNT) return toast('מספר אנשי הצוות גדול מדי');
      let eta = null;
      if (etaV) {
        const m = etaV.match(/^([01]?\d|2[0-3]):?([0-5]\d)$/);
        if (!m) return toast('שעת החזרה צריכה להיות כמו 15:30');
        const [, hh, mm] = m; const d = new Date(); d.setHours(+hh, +mm, 0, 0);
        if (d <= Date.now()) { if (Date.now() - d < 12 * 3600000) return toast('שעת החזרה כבר עברה. לתקן או להשאיר ריק'); d.setDate(d.getDate() + 1); }
        eta = d.getTime();
      }
      const changed = dest !== cur.dest || kids !== cur.kids || staff !== cur.staff || eta !== cur.eta;
      if (!changed) { sheet.close(); return; }
      const now = Date.now();
      const from = `${cur.dest} · ${cur.kids} ילדים · ${cur.staff} צוות${cur.eta ? ' · ' + hhmm(cur.eta) : ''}`;
      const to = `${dest} · ${kids} ילדים · ${staff} צוות${eta ? ' · ' + hhmm(eta) : ''}`;
      const edits = [...(cur.edits || []), makeEditEntry('edit_trip', from, to, now)];
      const next = { ...cur, dest, kids, staff, eta, edits };
      LS.set('trip', next);
      report('edit', next, { at: now, edits });
      if (eta !== cur.eta) { cancelAlerts(cur); scheduleAlerts(next); scheduleNotif(next); }
      sheet.remove();
      toast('פרטי הטיול עודכנו');
      render('trip');
    };
  };
  const tick = () => {
    const now = Date.now();
    $('#timer').textContent = clock(now - t.start);
    const late = now > remindAt(t);
    $('#hero').classList.toggle('late', late);
    $('#late').innerHTML = late ? `<div class="warn">${I.alert}<span>${t.eta ? 'עברה שעת החזרה המשוערת' : 'הגיע הזמן לעדכן על חזרה'}. חזרתם? לסמן למטה</span></div>` : '';
  };
  tick(); render.tick = setInterval(tick, 1000);
  scheduleNotif(t);
  $('#cal').onclick = () => {
    icsFile(t); toast('פותחים את הקובץ ומאשרים הוספה ליומן');
    if (!DEMO && 'Notification' in window && Notification.permission === 'default') Promise.resolve(Notification.requestPermission()).then(() => scheduleNotif(t)).catch(() => {});
  };
  $('#back').onclick = async () => {
    if (!getTrip() || getTrip().start !== t.start) return render();
    const v = $('#kidsBack').value, back = count(v);
    if (String(v).trim() === '') return toast('כמה ילדים חזרו? סופרים ומזינים מספר');
    if (isNaN(back)) return toast('מספר הילדים צריך להיות מספר שלם');
    if (back > MAX_COUNT) return toast('מספר הילדים גדול מדי');
    if (back < t.kids && !await ask({ title: `חזרו ${back} מתוך ${t.kids} ילדים?`, text: `חסרים ${t.kids - back}. הדיווח יופיע מיד באדום בלוח של המנהלת והקב"ט`, ok: `כן, חזרו ${back} ילדים`, no: 'רגע, סופרים שוב', danger: true })) return;
    else if (back > t.kids && !await ask({ title: `חזרו ${back} ילדים, אבל יצאו ${t.kids}?`, text: `יש ${back - t.kids} יותר ממה שדווח ביציאה. לאשר את המספר הזה?`, ok: `כן, חזרו ${back} ילדים`, no: 'רגע, מתקנים', danger: true })) return;
    else if (back === t.kids && !countedAll && !await ask({ title: `ספרתי, חזרו כל ${back} הילדים?`, text: `${esc(t.dest)} · יצאו ${t.kids} ילדים`, ok: `כן, ספרתי (${back} ילדים)`, no: 'חזרה' })) return;
    if (!getTrip() || getTrip().start !== t.start) return render();
    const now = Date.now();
    const warn = back !== t.kids ? `\n⚠️ *שימו לב: יצאו ${t.kids} ילדים וחזרו ${back}*` : '';
    const msg = `✅ *חזרנו מהטיול*\n${placeLines(t)}\nגננת: ${me() || t.by}\nיעד: ${t.dest}\nילדים שחזרו: ${back} מתוך ${t.kids}\nשעת חזרה: ${when(now, t.start)} (משך הטיול: ${dur(now - t.start)})` + warn;
    LS.set('trip', null);
    LS.set('lastDone', { tid: t.id, trip: t, dest: t.dest, back, kids: t.kids, at: now, took: now - t.start, msg, edits: t.edits || [] });
    LS.set('showDone', true);
    const saved = report('back', t, { back, at: now });
    cancelAlerts(t);
    if (back < t.kids) triggerFewerChildrenAlerts(t, back, now);
    render();
    await settle(saved);
    if (store.get('nextJ')) finishJoin().then(() => render());
  };
  $('#resend').onclick = () => pickWhatsApp(outMsg(t));
  $('#cancel').onclick = async () => {
    if (await ask({ title: 'לבטל את הטיול?', text: 'הטיול יימחק מהלוח ולא תישלח הודעה. משתמשים בזה רק אם לא יצאתם בפועל', ok: 'ביטול הטיול', no: 'השארת הטיול', danger: true }) && getTrip()?.start === t.start) {
      const now = Date.now();
      LS.set('lastCancel', { trip: t, at: now });
      report('cancel', t, { at: now });
      cancelAlerts(t);
      LS.set('trip', null);
      render('home');
      if (store.get('nextJ')) finishJoin().then(() => render());
    }
  };
}

function doneScreen() {
  const d = LS.get('lastDone') || {};
  const miss = d.kids != null && d.back !== d.kids;
  const short = d.kids != null && d.back < d.kids;
  const q = fbqState(d.tid || '');
  const tone = miss ? 'bad' : (q.pending || q.err) ? 'out' : 'ok';
  const badge = q.err ? `${I.alert}שגיאה בשליחה`
    : q.pending ? `${I.clock}נשמר בטלפון, עדיין לא הגיע`
    : miss ? `${I.alert}דורש טיפול` : `${I.check}הגיע ללוח`;
  const over = d.kids != null && d.back > d.kids;
  const meta = miss
    ? `יצאו ${d.kids} ילדים וחזרו ${d.back}${short ? '. מתקשרים מיד למנהלת' : over ? ' (יותר מהיוצאים)' : ''}${q.err ? ' · שגיאה בשליחה ללוח' : q.pending ? ' · נשמר בטלפון, עדיין לא הגיע ללוח' : ''}`
    : q.err ? 'הדיווח נשמר בטלפון אך לא הגיע ללוח. לוחצים לנסות שוב'
    : q.pending ? 'נשמר בטלפון, עדיין לא הגיע ללוח — יישלח אוטומטית כשיחזור החיבור'
    : 'החזרה הגיעה ומופיעה בלוח של המנהלת והקב"ט';
  const mgrPh = phoneOk(normPhone(cfg?.mph)) ? normPhone(cfg.mph) : phoneOk(normPhone(cfg?.phone)) ? normPhone(cfg.phone) : '';
  const emPh = phoneOk(normPhone(cfg?.emergency)) ? normPhone(cfg.emergency) : '';
  const canUndo = !!(d.trip && d.tid && d.at && Date.now() - d.at <= UNDO_WINDOW_MS);
  const lastFix = [...(d.edits || [])].reverse().find(e => e.act === 'fix_back');
  app.innerHTML = `<div class="pg">${topbar(esc(cfg?.gan || ''), 'סיום טיול', me() ? who(me()) : '', '', cfg?.logo || '')}
    <div class="body">
      ${status(tone, badge, `<h1>${short ? 'חזרתם עם פחות ילדים' : over ? 'חזרתם עם יותר ילדים' : 'חזרתם בשלום'}</h1>
        <p class="meta">${meta}</p>`)}
      ${(q.pending || q.err) ? syncBannerHtml(d.tid || '') : ''}
      ${short && mgrPh ? `<a class="btn emergency" id="callManager" href="tel:+${esc(mgrPh)}">${I.phone}<span><b>חיוג מיידי למנהלת</b><small>${esc(telShow(mgrPh))}</small></span></a>` : ''}
      ${short && emPh && emPh !== mgrPh ? emergencyButton() : ''}
      <section class="card sum">
        <div><span>יעד</span><b>${esc(d.dest || '')}</b></div>
        <div><span>ילדים</span><b>${d.back ?? ''}${d.kids != null ? ` / ${d.kids}` : ''}</b></div>
        <div><span>משך</span><b>${d.took ? dur(d.took) : ''}</b></div>
      </section>
      ${lastFix ? `<p class="hint center" id="fixAudit">תוקן על ידי ${esc(lastFix.by)} ב-${hhmm(lastFix.at)} (${esc(lastFix.from)} ← ${esc(lastFix.to)})</p>` : ''}
      ${d.tid && d.kids != null ? `<button type="button" class="btn ${miss ? 'soft' : 'sec'} sm" id="fixCount">${I.gear}טעיתי במספר — לתקן</button>` : ''}
      ${canUndo ? `<button type="button" class="btn sec sm" id="undoBack">${I.refresh}לחצתי בטעות — עדיין בטיול</button>` : ''}
      <div class="foot"><button class="link" id="resend">${I.wa}שליחת הודעה ב${cfg?.ch === 'sms' ? 'SMS' : 'וואטסאפ'} (לא חובה)</button></div>
    </div></div>
    <div class="dock"><button class="btn big go" id="new"><span class="bi">${I.bus}</span>טיול חדש</button></div>`;
  bindSyncRetry(app);
  doneScreen.sync = () => { if (screen === 'done') doneScreen(); };
  $('#new').onclick = () => { LS.set('showDone', null); render(); };
  $('#resend').onclick = () => d.msg && pickWhatsApp(d.msg);
  if ($('#fixCount')) $('#fixCount').onclick = () => {
    const sheet = openSheet(`
      <h2 class="sh">תיקון מספר הילדים שחזרו</h2>
      <p class="sp">יצאו ${d.kids} ילדים. התיקון יישמר בלוח עם השם שלך והשעה</p>
      ${stepper('fixKids', d.back, `<span class="tag g">${I.kid}</span>כמה ילדים חזרו בפועל?`)}
      <button type="button" class="btn" id="fixSave">שמירת תיקון</button>
      <button type="button" class="btn sec" id="fixNo">ביטול</button>`, 'תיקון מספר הילדים שחזרו');
    bindSteppers(sheet);
    sheet.querySelector('#fixNo').onclick = sheet.close;
    sheet.querySelector('#fixSave').onclick = () => {
      const raw = String(sheet.querySelector('#fixKids').value).trim(), newBack = count(raw);
      if (raw === '' || isNaN(newBack)) return toast('מספר הילדים צריך להיות מספר שלם');
      if (newBack > MAX_COUNT) return toast('מספר הילדים גדול מדי');
      if (newBack === d.back) { sheet.close(); return; }
      const now = Date.now();
      const edits = [...(d.edits || []), makeEditEntry('fix_back', `${d.back} ילדים`, `${newBack} ילדים`, now)];
      const prevBack = d.back;
      const warn = newBack !== d.kids ? `\n⚠️ *שימו לב: יצאו ${d.kids} ילדים וחזרו ${newBack}*` : '';
      const msg = d.trip ? `✅ *תיקון דיווח חזרה*\n${placeLines(d.trip)}\nגננת: ${me() || d.trip.by}\nיעד: ${d.dest}\nילדים שחזרו: ${newBack} מתוך ${d.kids}` + warn : d.msg;
      const nextDone = { ...d, back: newBack, edits, msg };
      LS.set('lastDone', nextDone);
      report('fix_back', { id: d.tid }, { back: newBack, at: now, edits });
      if (newBack < d.kids && prevBack >= d.kids && d.trip) triggerFewerChildrenAlerts(d.trip, newBack, now);
      sheet.remove();
      toast('מספר הילדים עודכן בלוח');
      doneScreen();
    };
  };
  if ($('#undoBack')) $('#undoBack').onclick = async () => {
    if (!d.trip || !d.tid || Date.now() - d.at > UNDO_WINDOW_MS) return toast('עבר הזמן לביטול החזרה');
    if (!await ask({ title: 'לחזור לטיול פעיל?', text: 'החזרה תבוטל והטיול יחזור להופיע כפעיל בלוח (עם תיעוד של הביטול)', ok: 'כן, עדיין בטיול', no: 'להישאר כאן' })) return;
    const now = Date.now();
    const edits = [...(d.edits || []), makeEditEntry('undo_back', `חזרו ${d.back}`, 'בטיול', now)];
    const restored = { ...d.trip, edits };
    LS.set('trip', restored);
    LS.set('showDone', null);
    report('undo_back', restored, { at: now, edits });
    scheduleAlerts(restored);
    toast('החזרה בוטלה — חזרתם לטיול פעיל');
    render('trip');
  };
}

const isLate = (t, now = Date.now(), gMs = graceMs()) => t.status === 'out' ? !!t.r && now > t.r : t.status === 'back' && !!t.r && t.at > t.r + gMs;
const missing = t => t.status === 'back' && t.back != null && t.back < t.kids;
const moreKids = t => t.status === 'back' && t.back != null && t.back > t.kids;
const countDiff = t => missing(t) || moreKids(t);
const tripAuditTxt = t => [t.closedBy ? `נסגר ע"י ${t.closedBy} (${hhmm(t.closedAt || t.at)})` : '', t.ackBy ? `אושר ע"י ${t.ackBy} (${hhmm(t.ackAt || t.at)})` : ''].filter(Boolean).join(' · ');
const tripCard = (t, now = Date.now(), l, targetOid = '') => `<article class="gc ${isLate(t, now) ? 'late' : ''}">
    <div class="gh">${avatar(t.grp || t.by)}<div><b>${esc(t.grp ? grpLabel(t.grp, t.age) : t.by)}</b><span>${t.grp ? esc(t.by) + ' · ' : ''}${esc(t.dest)}</span></div><em>${t.kids} ילדים</em></div>
    <div class="gw">${isLate(t, now) ? `${I.alert}<b>מאחרים ${dur(now - t.r)}</b><span>היו אמורים לחזור ב-${hhmm(t.r)}</span>`
      : `${I.clock}<span>יצאו ב-${when(t.start)}</span><b>חוזרים ב-${hhmm(t.r)}</b>`}</div>
    ${l === undefined ? '' : l ? (f => `<div class="gl ${f.old ? 'old' : ''}">${I.pin}<span>${f.txt}</span></div>`)(locAge(l.at, now)) : `<div class="gl none">${I.pin}<span>עוד אין מיקום מהטלפון</span></div>`}
    ${targetOid ? `<div class="gc-acts"><button type="button" class="u-btn sec" data-uclose="back" data-oid="${esc(targetOid)}" data-tid="${esc(t.id)}">${I.check}סגירת טיול</button><button type="button" class="u-btn sec" data-uclose="cancel" data-oid="${esc(targetOid)}" data-tid="${esc(t.id)}">${I.x}ביטול טיול</button></div>` : ''}
  </article>`;
const backRow = t => `<div class="rr ${countDiff(t) && !t.ackAt ? 'bad' : ''}"><span class="rk">${countDiff(t) && !t.ackAt ? I.alert : I.check}</span><div><b>${esc(t.grp ? t.grp + ' · ' + t.by : t.by)}</b><span>${missing(t) ? `חזרו ${t.back} מתוך ${t.kids} ילדים` : moreKids(t) ? `חזרו ${t.back} מתוך ${t.kids} ילדים (יותר מהיוצאים)` : `חזרו כל ${t.kids} הילדים`} · ${esc(t.dest)}${tripAuditTxt(t) ? ` · ${esc(tripAuditTxt(t))}` : ''}</span></div><time>${hhmm(t.at)}</time></div>`;
// ---------- dashboards: numbers, filters and a colored tile for every class ----------
const RANK = { miss: 0, more: 0, late: 1, stale: 1, out: 2, in: 3 };
const ST_TXT = { late: 'מאחרים', miss: 'חזרו עם פחות ילדים', more: 'חזרו עם יותר ילדים', stale: 'מיקום לא מתעדכן', out: 'בטיול', in: 'במעון' };
// one unit per class of a place (or the place itself when it has none), with its open trips and today's abnormal returns
function unitsOf(p, ts, now, ls = []) {
  const gs = (p.groups || []).filter(g => g && typeof g.n === 'string'), known = new Set(gs.map(g => g.n));
  const locMap = new Map((ls || []).map(l => [l.id, l])), staleMs = staleMsOf(p);
  const mk = (n, a, mine) => {
    const out = ts.filter(t => t.status === 'out' && mine(t)).sort((x, y) => x.start - y.start);
    const miss = ts.filter(t => mine(t) && missing(t) && sameDay(t.at, now) && !t.ackAt);
    const more = ts.filter(t => mine(t) && moreKids(t) && sameDay(t.at, now) && !t.ackAt);
    const hasLate = out.some(t => isLate(t, now) && !t.ackAt);
    const hasStale = out.some(t => { const l = locMap.get(t.id); return l && now - l.at > staleMs && !t.ackAt; });
    const st = miss.length ? 'miss' : more.length ? 'more' : hasLate ? 'late' : hasStale ? 'stale' : out.length ? 'out' : 'in';
    return { pid: p.oid, place: p.name || '', n, a, out, miss, more, st, kids: out.reduce((s, t) => s + (t.kids || 0), 0) };
  };
  const list = gs.map(g => mk(g.n, g.a || '', t => t.grp === g.n));
  const stray = t => !known.has(t.grp) && (t.status === 'out' || (countDiff(t) && sameDay(t.at, now) && !t.ackAt));
  for (const s of [...new Set(ts.filter(stray).map(t => t.grp || t.by))]) list.push(mk(s, '', t => stray(t) && (t.grp || t.by) === s));
  if (!list.length) list.push(mk('', '', () => false));
  return list;
}
const unitName = u => u.n ? grpLabel(u.n, u.a) : u.place;
const unitText = u => u.st === 'miss' ? 'חזרו עם פחות ילדים' : u.st === 'more' ? 'חזרו עם יותר ילדים' : u.st === 'late' ? 'מאחרים לחזור' : u.st === 'stale' ? 'מיקום לא מתעדכן'
  : u.st === 'out' ? `בטיול, ${u.kids} ילדים · ${esc(u.out.map(t => t.dest).join(', '))}` : 'במעון';
const bad = u => u.st === 'late' || u.st === 'miss' || u.st === 'more' || u.st === 'stale';
const FS = [['all', 'הכל'], ['bad', 'דורש טיפול'], ['out', 'בטיול'], ['in', 'במעון']];
const fsOk = (s, u) => s === 'all' || (s === 'bad' ? bad(u) : s === 'out' ? u.out.length > 0 : u.st === 'in');
const fits = (f, u) => fsOk(f.s, u) && (!f.p || u.pid === f.p) && (!f.a || u.a === f.a)
  && (!f.q || [u.n, u.a, u.place, ...[...u.out, ...u.miss, ...(u.more || [])].flatMap(t => [t.by, t.dest])].join(' ').toLowerCase().includes(f.q.trim().toLowerCase()));
const unitRow = (u, i) => `<div class="rr ${bad(u) ? 'bad' : ''}" id="u${i}"><span class="rk ${u.st === 'out' ? 'away' : ''}">${bad(u) ? I.alert : u.st === 'out' ? I.bus : I.check}</span><div><b>${esc(unitName(u))}</b><span>${unitText(u)}</span></div></div>`;
const kpi = (k, v, l, ic, f, cls = '') => `<button type="button" class="kpi ${cls} ${f.s === k ? 'on' : ''}" data-kf="${k}" aria-pressed="${f.s === k}"><i>${ic}</i><span><b>${v}</b>${l}</span></button>`;
function kpisHtml(us, ts, f, now, urgentN = null) {
  const out = us.filter(u => u.out.length).length, kids = us.reduce((s, u) => s + u.kids, 0), b = urgentN ?? us.filter(bad).length;
  return `<section class="kpis">${kpi('bad', b, 'דורש טיפול', I.alert, f, b ? 'red' : '')}${kpi('out', out, 'כיתות בטיול', I.bus, f, out ? 'amb' : '')}${kpi('kids', kids, 'ילדים בחוץ', I.kid, f)}</section>`;
}
// search, status chips, and for many places or ages: a place and an age list
function filterHtml(us, f, places) {
  const ages = [...new Set(us.map(u => u.a).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'he'));
  const n = s => us.filter(u => fsOk(s, u) && (!f.p || u.pid === f.p) && (!f.a || u.a === f.a)).length;
  return `<section class="flt">
    ${inp(I.search, `<input id="q" type="search" placeholder="חיפוש: גן, גננת או יעד" value="${esc(f.q)}" aria-label="חיפוש">`)}
    <div class="seg quick" role="group" aria-label="סינון לפי מצב">${FS.map(([k, l]) => `<button type="button" data-fs="${k}" class="${f.s === k ? 'on' : ''}" aria-pressed="${f.s === k}">${l} <small>${n(k)}</small></button>`).join('')}</div>
    ${places && places.length > 1 || ages.length > 1 ? `<div class="sels">
      ${places && places.length > 1 ? `<select id="fp" aria-label="סינון לפי גן או מעון"><option value="">כל הגנים והמעונות (${places.length})</option>${places.map(p => `<option value="${esc(p.oid)}"${f.p === p.oid ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : ''}
      ${ages.length > 1 ? `<select id="fa" aria-label="סינון לפי גיל"><option value="">כל הגילאים</option>${ages.map(a => `<option${f.a === a ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>` : ''}
    </div>` : ''}
    ${f.s !== 'all' || f.q || f.p || f.a ? '<button type="button" class="link" id="fx">ניקוי הסינון</button>' : ''}
  </section>`;
}
// every class as one colored square: the whole council at a glance
const tile = (u, i, f, mini) => { const t = esc((u.n ? u.place + ' · ' : '') + unitName(u) + ' · ' + ST_TXT[u.st]); return `<button type="button" class="tile ${u.st}${fits(f, u) ? '' : ' dim'}" data-u="${i}"${mini ? ` data-p="${esc(u.pid)}" aria-label="${t}"` : ''} title="${t}">${mini ? '' : esc(u.n || 'כל הגן')}</button>`; };
const legend = () => `<div class="lgd">${['in', 'out', 'late'].map(s => `<span><i class="tile ${s}"></i>${s === 'late' ? 'דורש טיפול' : ST_TXT[s]}</span>`).join('')}</div>`;
function tilesHtml(us, f, multi) {
  if (!multi) return `<section class="tg">${us.map((u, i) => tile(u, i, f)).join('')}</section>${legend()}`;
  // many classes: a small square per class, the places needing attention first; tapping one opens that place
  const by = new Map(), mini = us.length > 12;
  us.forEach((u, i) => { if (!by.has(u.pid)) by.set(u.pid, []); by.get(u.pid).push(i); });
  const worst = ix => Math.min(...ix.map(i => RANK[us[i].st]));
  return `<div class="tgs${mini ? ' mini' : ''}">${[...by.values()].sort((a, b) => worst(a) - worst(b)).map(ix => `<section class="tg${f.p && f.p !== us[ix[0]].pid ? ' dim' : ''}"><small>${esc(us[ix[0]].place)}</small>${ix.map(i => tile(us[i], i, f, mini)).join('')}</section>`).join('')}</div>${legend()}`;
}
// keeps the search box focused while the board redraws around it
function redraw(fn) {
  const a = document.activeElement, id = a?.id, s = a?.selectionStart;
  fn();
  const b = id && document.getElementById(id);
  if (b && ['q', 'fp', 'fa', 'pq', 'hq', 'hg', 'rp', 'kidName'].includes(id)) { b.focus(); if (s != null && b.setSelectionRange) b.setSelectionRange(s, s); }
}
function bindFilters(f, draw) {
  const set = p => { Object.assign(f, p); draw(); };
  if ($('#q')) $('#q').oninput = e => set({ q: e.target.value });
  app.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => set({ s: b.dataset.fs }));
  app.querySelectorAll('[data-kf]').forEach(b => b.onclick = () => { const s = { out: 'out', kids: 'out', bad: 'bad', today: 'all' }[b.dataset.kf]; set({ s: f.s === b.dataset.kf ? 'all' : s }); });
  if ($('#fp')) $('#fp').onchange = e => set({ p: e.target.value });
  if ($('#fa')) $('#fa').onchange = e => set({ a: e.target.value });
  if ($('#fx')) $('#fx').onclick = () => set({ s: 'all', q: '', p: '', a: '' });
  app.querySelectorAll('[data-u]').forEach(b => b.onclick = () => {
    if (b.dataset.p) set({ p: b.dataset.p, s: 'all', q: '', a: '' });
    let r = $('#u' + b.dataset.u);
    if (!r) { set({ s: 'all', q: '', p: '', a: '' }); r = $('#u' + b.dataset.u); }
    if (!r) return;
    r.scrollIntoView({ behavior: 'smooth', block: 'center' });
    r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash');
  });
}
const sortUnits = us => us.map((u, i) => [u, i]).sort(([a], [b]) => RANK[a.st] - RANK[b.st]);

// ---------- the boards' map: every group on a trip where its phone last was ----------
const STALE = 10 * 60000;
const staleMsOf = (o = org) => POL.staleThresholdMs(o?.alerts || cfg?.alerts);
let LF = null;
const leaflet = () => LF ||= new Promise((ok, no) => {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet.css'; document.head.appendChild(css);
  const js = document.createElement('script'); js.src = 'vendor/leaflet.js';
  js.onload = () => ok(window.L); js.onerror = () => { LF = null; css.remove(); js.remove(); no(new Error('map')); };
  document.head.appendChild(js);
});
const ago = (at, now = Date.now()) => { const m = Math.floor((now - at) / 60000); return m < 1 ? 'עכשיו' : m === 1 ? 'לפני דקה' : m < 60 ? `לפני ${m} דקות` : m < 120 ? 'לפני שעה' : `לפני ${Math.floor(m / 60)} שעות`; };
const accNote = acc => !(acc > 0) ? '' : acc >= 1000 ? `דיוק מיקום נמוך מאוד (±${(acc / 1000).toFixed(1)} ק"מ)` : acc >= 100 ? `דיוק מיקום נמוך (±${Math.round(acc)} מ')` : '';
// how fresh a group's place is: always shows relative age ("לפני 47 דקות"), plus exact time once stale
const locAge = (at, now = Date.now(), staleMs = staleMsOf()) => now - at > staleMs
  ? { old: true, txt: `המיקום לא מתעדכן · מיקום ${ago(at, now)} (${hhmm(at)})`, short: `מיקום ${ago(at, now)}` }
  : { old: false, txt: `המיקום עודכן ${ago(at, now)}`, short: ago(at, now) };
// the open trips of one place, with where they are and those whose phone sent nothing yet
function spots(p, ts, ls, now, ps = [], canPing = false) {
  const at = new Map((ls || []).map(l => [l.id, l])), pingMap = new Map((ps || []).map(x => [x.id, x]));
  const out = (ts || []).filter(t => t.status === 'out'), staleMs = staleMsOf(p), cdMs = POL.pingCooldownMs(p?.alerts);
  const name = t => t.grp ? grpLabel(t.grp, t.age) : t.by;
  const one = t => ({
    id: p.oid + '/' + t.id, oid: p.oid, tid: t.id, trip: t, org: p,
    name: name(t), place: p.name || '', by: t.by, dest: t.dest,
    late: isLate(t, now, graceMs(p)), staleMs, cdMs, canPing,
    pingTeacher: pingMap.get(`${t.id}_teacher`) || null,
    pingManager: pingMap.get(`${t.id}_manager`) || null,
  });
  return {
    on: out.filter(t => at.has(t.id)).map(t => { const l = at.get(t.id); return { ...one(t), noLoc: false, lat: l.lat, lng: l.lng, acc: l.acc, at: l.at, old: now - l.at > staleMs }; }),
    none: out.filter(t => !at.has(t.id)).map(t => ({ ...one(t), noLoc: true, old: false })),
  };
}
async function sendManualPing(targetOid, tid, recipientRole, now = Date.now()) {
  const item = (MAP.all || []).find(x => x.oid === targetOid && x.tid === tid) || MAP.items.find(x => x.oid === targetOid && x.tid === tid);
  if (!item) return { ok: false, reason: 'not_found' };
  const last = recipientRole === 'manager' ? item.pingManager : item.pingTeacher;
  const email = fb.user()?.email || '';
  const isMgr = role() === 'manager';
  const whoLbl = isMgr ? 'המנהלת' : 'הקב"ט';
  const sender = email ? `${whoLbl} (${email.split('@')[0]})` : whoLbl;
  const plan = POL.planManualPing(item.org, item.trip, recipientRole, item.org?.alerts, now, last?.at || 0, sender);
  if (!plan.ok) {
    if (plan.reason === 'cooldown') toast(`נשלחה התראה לאחרונה — ניתן לשלוח שוב בעוד ${Math.ceil(plan.retryAfterSec / 60)} דק'`);
    return plan;
  }
  try {
    await fb.putPing(targetOid, plan.pingId, { ...plan.audit, byUid: fb.user().uid });
  } catch {
    toast('לא ניתן לשמור תיעוד התראה. לבדוק חיבור');
    return { ok: false, reason: 'write_failed' };
  }
  if (plan.alert.tp) queueAlerts([{ tp: plan.alert.tp, sid: plan.alert.sid, title: plan.alert.title, message: plan.alert.message, click: alertClickUrl(targetOid, tid) }], true);
  toast(recipientRole === 'manager' ? 'התראה נשלחה למנהלת המעון' : isMgr ? `בקשת עדכון מיקום נשלחה לגננת (${item.by})` : `התראה נשלחה לגננת (${item.by})`);
  return plan;
}
// a manager tidies what a closed trip left behind (a phone that ended its trip without signal)
const sweep = (pid, ts, ls) => { for (const l of ls || []) { const t = (ts || []).find(x => x.id === l.id); if (t ? t.status !== 'out' : Date.now() - l.at > KEEP_H * 3600000) fb.dropLoc(pid, l.id).catch(() => {}); } };
const uPingBtn = (x, recipientRole, label, last, now, cls = 'red') => {
  const waitMs = last && now - last.at < x.cdMs ? x.cdMs - (now - last.at) : 0;
  const waitMin = Math.ceil(waitMs / 60000);
  return `<button type="button" class="u-btn ${cls}" data-ping="${recipientRole}" data-oid="${esc(x.oid)}" data-tid="${esc(x.tid)}"${waitMs ? ' disabled' : ''}>${I.bell}${waitMs ? `${label} (${waitMin} דק')` : label}</button>`;
};
// Single source of truth for manager & officer board counts, urgent events, and handled audit trail
function boardSummary(allPlaces, now) {
  const us = allPlaces.flatMap(x => unitsOf(x.p, x.ts, now, x.locs)).map(u => ({ ...u, phone: allPlaces.find(x => x.p.oid === u.pid)?.p?.phone }));
  const sp = allPlaces.reduce((a, x) => { const s = spots(x.p, x.ts, x.locs, now, x.pings || [], true); return { on: [...a.on, ...s.on], none: [...a.none, ...s.none] }; }, { on: [], none: [] });
  const missList = allPlaces.flatMap(x => x.ts.filter(t => missing(t) && sameDay(t.at, now) && !t.ackAt).map(t => ({ kind: 'miss', p: x.p, t })));
  const moreList = allPlaces.flatMap(x => x.ts.filter(t => moreKids(t) && sameDay(t.at, now) && !t.ackAt).map(t => ({ kind: 'more', p: x.p, t })));
  const activeAbn = [...sp.on.filter(x => (x.late || x.old) && !x.trip.ackAt), ...sp.none.filter(x => x.late && !x.trip.ackAt)]
    .sort((a, b) => (b.late - a.late) || (b.noLoc - a.noLoc) || (b.old - a.old))
    .map(x => ({ kind: x.late ? 'late' : 'stale', x }));
  const urgentItems = [...missList, ...moreList, ...activeAbn];
  const handled = allPlaces.flatMap(x => x.ts.filter(t => (t.ackAt || t.closedAt) && sameDay(t.ackAt || t.closedAt || t.at, now)).map(t => ({ p: x.p, t })))
    .sort((a, b) => (b.t.ackAt || b.t.closedAt || b.t.at) - (a.t.ackAt || a.t.closedAt || a.t.at));
  return {
    us, sp, urgentItems, handled,
    urgentCount: urgentItems.length,
    missN: missList.length, moreN: moreList.length,
    lateN: activeAbn.filter(it => it.kind === 'late').length,
    staleN: activeAbn.filter(it => it.kind === 'stale').length,
  };
}
const boardActor = () => {
  const email = fb.user()?.email || '', isMgr = role() === 'manager';
  const lbl = isMgr ? 'המנהלת' : 'הקב"ט';
  return { by: email ? `${lbl} (${email.split('@')[0]})` : lbl, role: isMgr ? 'manager' : 'officer' };
};
async function closeOrCancelTrip(targetOid, tid, mode = 'back') {
  const item = (MAP.all || []).find(x => x.oid === targetOid && x.tid === tid) || MAP.items.find(x => x.oid === targetOid && x.tid === tid);
  if (!item) return false;
  const ok = await ask(mode === 'cancel'
    ? { title: 'לבטל את הטיול הפעיל?', text: `הטיול של ${item.name} (${item.by}) ל${item.dest} יבוטל עם תיעוד מי ביטל ומתי, וכל ההתראות המתוזמנות יבוטלו.`, ok: 'ביטול טיול', no: 'חזרה', danger: true }
    : { title: 'לסגור את הטיול הפעיל?', text: `הטיול של ${item.name} (${item.by}) ל${item.dest} ייסגר כ"חזרו כל ${item.trip.kids} הילדים" עם תיעוד מי סגר ומתי, וכל ההתראות המתוזמנות יבוטלו.`, ok: 'סגירת טיול', no: 'חזרה' });
  if (!ok) return false;
  const now = Date.now(), actor = boardActor();
  const patch = mode === 'cancel'
    ? { status: 'cancel', at: now, closedBy: actor.by, closedAt: now, closedRole: actor.role }
    : { status: 'back', back: item.trip.kids, at: now, closedBy: actor.by, closedAt: now, closedRole: actor.role };
  try {
    await fb.patchTrip(targetOid, tid, patch);
    fb.delLoc(targetOid, tid).catch(() => {});
    cancelAlerts(item.trip, item.org);
    toast(mode === 'cancel' ? 'הטיול בוטל וכל ההתראות בוטלו' : 'הטיול נסגר וכל ההתראות בוטלו');
    return true;
  } catch { toast('לא הצלחנו לעדכן. לבדוק חיבור ולנסות שוב'); return false; }
}
async function ackTripEvent(targetOid, tid) {
  const now = Date.now(), actor = boardActor();
  try {
    await fb.patchTrip(targetOid, tid, { ackBy: actor.by, ackAt: now, ackRole: actor.role });
    toast('האירוע אושר ונסגר');
    return true;
  } catch { toast('לא הצלחנו לאשר. לבדוק חיבור ולנסות שוב'); return false; }
}
function urgentHtml(sum, isOfficer, now, waMap, many = false) {
  const { urgentItems, handled, urgentCount: total } = sum;
  const fromNotif = !!(openFromNotif && now - openFromNotif.at < 120000);
  if (!total && !fromNotif && !handled.length) return '';
  const cards = [];
  for (const it of urgentItems) {
    if (it.kind === 'miss' || it.kind === 'more') {
      const { p, t } = it, isMore = it.kind === 'more';
      const key = `m:${p.oid}:${t.id}`;
      const grp = t.grp ? grpLabel(t.grp, t.age) : t.by;
      const msg = isOfficer
        ? `שלום, כאן הקב"ט. ב${p.name} — ${grp} (${t.by}) חזרו מ${t.dest} עם ${t.back} מתוך ${t.kids} ילדים. נא לבדוק ולעדכן מיד.`
        : `שלום ${t.by}, נרשמה חזרה מ${t.dest} עם ${t.back} מתוך ${t.kids} ילדים. נא ליצור קשר מיד.`;
      waMap[key] = { to: isOfficer ? normPhone(p.mph || '') : '', msg };
      const callTo = isOfficer ? normPhone(p.mph || p.phone || '') : normPhone(p.emergency || '');
      const callLbl = isOfficer ? (p.mph ? 'חיוג למנהלת' : 'חיוג לגן') : 'שיחת חירום';
      const focusCls = openFromNotif?.tid === t.id ? ' flash' : '';
      cards.push(`<article class="uc${isMore ? ' warn' : ''}${focusCls}" data-utid="${esc(t.id)}">
        <div class="uc-top"><div class="uc-who"><b>${esc(many && p.name ? `${p.name} · ${grp}` : grp)}</b><small>גננת: ${esc(t.by)} · יעד: ${esc(t.dest)}</small></div><span class="uc-tag">${isMore ? 'יותר ילדים' : 'פחות ילדים'}</span></div>
        <p class="uc-meta">חזרו ${t.back} מתוך ${t.kids} ילדים · דווח ב-${hhmm(t.at)} (${ago(t.at, now)})</p>
        <div class="uc-acts">
          ${callTo ? `<a class="u-btn sec" href="tel:+${esc(callTo)}">${I.phone}${callLbl}</a>` : ''}
          <button type="button" class="u-btn ok" data-uwa="${esc(key)}">${I.wa}${isOfficer && p.mph ? 'וואטסאפ למנהלת' : isOfficer ? 'וואטסאפ' : 'וואטסאפ לגננת'}</button>
          <button type="button" class="u-btn sec" data-uack="1" data-oid="${esc(p.oid)}" data-tid="${esc(t.id)}">${I.check}אישור וסגירת אירוע</button>
        </div>
      </article>`);
      continue;
    }
    const x = it.x;
    const key = `t:${x.oid}:${x.tid}`;
    const reasons = [x.late ? `מאחרים ${dur(now - x.trip.r)}` : '', x.noLoc ? 'אין מיקום GPS' : x.old ? `מיקום ${ago(x.at, now)}` : ''].filter(Boolean);
    const tag = x.late ? (x.noLoc ? 'מאחרים · אין מיקום' : 'מאחרים לחזור') : 'מיקום לא מתעדכן';
    const since = x.late ? `היו אמורים לחזור ב-${hhmm(x.trip.r)}${x.noLoc ? ' · לא התקבל מיקום מהטלפון' : ''}` : `${locAge(x.at, now, x.staleMs).txt}`;
    const acc = !x.noLoc ? accNote(x.acc) : '';
    const msg = isOfficer
      ? `שלום, כאן הקב"ט. ב${x.place} — ${x.name} (${x.by}), יעד: ${x.dest}. ${reasons.join(', ')}. אפשר לבדוק ולעדכן?`
      : `שלום ${x.by}, בטיול ל${x.dest} (${reasons.join(', ')}). אפשר לפתוח את האפליקציה לעדכון מיקום ולעדכן שהכל בסדר?`;
    waMap[key] = { to: isOfficer ? normPhone(x.org?.mph || '') : '', msg };
    const callTo = isOfficer ? normPhone(x.org?.mph || x.org?.phone || '') : normPhone(x.org?.emergency || '');
    const callLbl = isOfficer ? (x.org?.mph ? 'חיוג למנהלת' : 'חיוג לגן') : 'שיחת חירום';
    const focusCls = openFromNotif?.tid === x.tid ? ' flash' : '';
    cards.push(`<article class="uc${!x.late ? ' warn' : ''}${focusCls}" data-utid="${esc(x.tid)}">
      <div class="uc-top"><div class="uc-who"><b>${esc(many && x.place ? `${x.place} · ${x.name}` : x.name)}</b><small>גננת: ${esc(x.by)} · יעד: ${esc(x.dest)} · ${x.trip.kids} ילדים</small></div><span class="uc-tag">${tag}</span></div>
      <p class="uc-meta">${since}${acc ? ` · ${acc}` : ''}</p>
      <div class="uc-acts">
        ${x.canPing ? uPingBtn(x, 'teacher', isOfficer ? 'התראה / בקש מיקום' : 'בקשת עדכון מיקום', x.pingTeacher, now, 'red') : ''}
        ${isOfficer && x.canPing ? uPingBtn(x, 'manager', 'התראה למנהלת', x.pingManager, now, 'brand') : ''}
        ${callTo ? `<a class="u-btn sec" href="tel:+${esc(callTo)}">${I.phone}${callLbl}</a>` : ''}
        <button type="button" class="u-btn ok" data-uwa="${esc(key)}">${I.wa}${isOfficer && x.org?.mph ? 'וואטסאפ למנהלת' : isOfficer ? 'וואטסאפ' : 'וואטסאפ לגננת'}</button>
        <button type="button" class="u-btn sec" data-uclose="back" data-oid="${esc(x.oid)}" data-tid="${esc(x.tid)}">${I.check}סגירת טיול</button>
        <button type="button" class="u-btn sec" data-uclose="cancel" data-oid="${esc(x.oid)}" data-tid="${esc(x.tid)}">${I.x}ביטול טיול</button>
        <button type="button" class="u-btn sec" data-uack="1" data-oid="${esc(x.oid)}" data-tid="${esc(x.tid)}">${I.check}אישור התראה</button>
      </div>
    </article>`);
  }
  const handledHtml = handled.length ? `<details class="handled-box"><summary>טופל היום (${handled.length})</summary><div class="rl">${handled.map(({ p, t }) => `<div class="rr"><span class="rk">${I.check}</span><div><b>${esc(many && p.name ? `${p.name} · ${t.grp || t.by}` : (t.grp || t.by))}</b><span>${esc(t.dest)} · ${esc(tripAuditTxt(t))}</span></div><time>${hhmm(t.ackAt || t.closedAt || t.at)}</time></div>`).join('')}</div></details>` : '';
  return `<section class="urgent-sec" id="urgentSec">
    ${total || fromNotif ? `<div class="urgent-hd"><h2>${I.alert}דורש טיפול עכשיו${total ? ` (${total})` : ''}</h2>${fromNotif ? '<span class="nbadge" id="notifBadge">נפתח מהתראה</span>' : ''}</div>` : ''}
    ${cards.length ? cards.join('') : fromNotif ? '<p class="hint">אין כרגע אירועים פתוחים לטיפול</p>' : ''}
    ${handledHtml}
  </section>`;
}
function bindBoardActions(waMap, retryFn) {
  app.querySelectorAll('[data-ping]').forEach(b => {
    if (b.closest('#mapSlot')) return;
    b.onclick = () => { if (!b.disabled) sendManualPing(b.dataset.oid, b.dataset.tid, b.dataset.ping); };
  });
  app.querySelectorAll('[data-uwa]').forEach(b => b.onclick = () => {
    const it = waMap[b.dataset.uwa];
    if (!it) return;
    go(it.to ? `https://wa.me/${it.to}?text=${encodeURIComponent(it.msg)}` : `https://wa.me/?text=${encodeURIComponent(it.msg)}`);
  });
  app.querySelectorAll('[data-uclose]').forEach(b => b.onclick = () => closeOrCancelTrip(b.dataset.oid, b.dataset.tid, b.dataset.uclose));
  app.querySelectorAll('[data-uack]').forEach(b => b.onclick = () => ackTripEvent(b.dataset.oid, b.dataset.tid));
  if ($('#connRetry')) $('#connRetry').onclick = retryFn;
  if (openFromNotif?.tid && !openFromNotif.scrolled) {
    const el = app.querySelector(`[data-utid="${CSS.escape(openFromNotif.tid)}"]`);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); openFromNotif = { ...openFromNotif, scrolled: true }; }
  }
}
function mapHtml(sp, many, staleMin, isOfficer = false, waMap = null) {
  const n = sp.on.length + sp.none.length;
  if (!n) return '';
  const allSp = [...sp.on, ...sp.none];
  const sMin = staleMin ?? Math.round(Math.min(...allSp.map(x => x.staleMs || staleMsOf())) / 60000);
  const noLocRow = x => {
    const key = `nl:${x.oid}:${x.tid}`;
    if (waMap) waMap[key] = { to: isOfficer ? normPhone(x.org?.mph || '') : '', msg: isOfficer ? `שלום, כאן הקב"ט. ב${x.place} — ${x.name} (${x.by}) בטיול ל${x.dest} בלי מיקום GPS. אפשר לבדוק?` : `שלום ${x.by}, בטיול ל${x.dest} אין כרגע מיקום GPS. אפשר לפתוח את האפליקציה?` };
    const callTo = isOfficer ? normPhone(x.org?.mph || x.org?.phone || '') : normPhone(x.org?.emergency || '');
    return `<div class="rr bad mapno-row" data-noloc="${esc(x.tid)}"><span class="rk">${I.pin}</span><div style="flex:1"><b>${esc(many ? x.place + ' · ' + x.name : x.name)}</b><span>עוד אין מיקום מהטלפון של ${esc(x.by)}</span><div class="uc-acts" style="margin-top:8px">
      ${x.canPing ? `<button type="button" class="u-btn red" data-ping="teacher" data-oid="${esc(x.oid)}" data-tid="${esc(x.tid)}">${I.bell}${isOfficer ? 'התראה / בקש מיקום' : 'בקשת עדכון מיקום'}</button>` : ''}
      ${isOfficer && x.canPing ? `<button type="button" class="u-btn brand" data-ping="manager" data-oid="${esc(x.oid)}" data-tid="${esc(x.tid)}">${I.bell}התראה למנהלת</button>` : ''}
      ${callTo ? `<a class="u-btn sec" href="tel:+${esc(callTo)}">${I.phone}${isOfficer ? (x.org?.mph ? 'חיוג למנהלת' : 'חיוג לגן') : 'שיחת חירום'}</a>` : ''}
      ${waMap ? `<button type="button" class="u-btn ok" data-uwa="${esc(key)}">${I.wa}וואטסאפ</button>` : ''}
      <button type="button" class="u-btn sec" data-uclose="back" data-oid="${esc(x.oid)}" data-tid="${esc(x.tid)}">${I.check}סגירת טיול</button>
    </div></div></div>`;
  };
  return `<h2 class="dh2">איפה הקבוצות עכשיו <small>${sp.on.length === n ? (n === 1 ? 'קבוצה אחת בטיול' : `${n} קבוצות בטיול`) : `${sp.on.length} מתוך ${n} על המפה`}</small></h2>
    ${sp.on.length ? `<div class="mapslot" id="mapSlot"></div><div class="lgd mlgd"><span><i class="mdot"></i>בטיול</span><span><i class="mdot late"></i>מאחרים</span><span><i class="mdot old"></i>לא התעדכן מעל ${sMin} דקות</span></div>` : ''}
    ${sp.none.length ? `<section class="rl mapno">${sp.none.map(noLocRow).join('')}</section>` : ''}`;
}
const MAP = { el: null, m: null, L: null, mk: new Map(), keys: '', items: [], all: [], many: false };
const mTone = x => x.late ? 'late' : x.old ? 'old' : 'out';
const pingBtn = (x, recipientRole, label, last, now) => {
  const waitMs = last && now - last.at < x.cdMs ? x.cdMs - (now - last.at) : 0;
  const waitMin = Math.ceil(waitMs / 60000);
  return `<button type="button" class="lpop-ping" data-ping="${recipientRole}" data-oid="${esc(x.oid)}" data-tid="${esc(x.tid)}"${waitMs ? ' disabled' : ''}>${I.bell}${waitMs ? `${label} (${waitMin} דק')` : label}</button>`;
};
const mPop = (x, now) => {
  const showPing = x.canPing && (x.old || x.late);
  const isOfficer = role() === 'viewer';
  const acc = accNote(x.acc);
  const audits = [
    x.pingTeacher ? `<small class="lpop-audit">לגננת: ${hhmm(x.pingTeacher.at)} · ${esc(x.pingTeacher.by)}</small>` : '',
    x.pingManager ? `<small class="lpop-audit">למנהלת: ${hhmm(x.pingManager.at)} · ${esc(x.pingManager.by)}</small>` : '',
  ].filter(Boolean).join('');
  return `<div class="lpop" dir="rtl"><b>${esc(x.name)}</b>${x.place && x.place !== x.name ? `<small>${esc(x.place)}</small>` : ''}
  <span>גננת: ${esc(x.by)}</span><span>יעד: ${esc(x.dest)}</span>
  <span class="t ${mTone(x)}">${x.late ? 'מאחרים לחזור · ' : ''}${locAge(x.at, now, x.staleMs).txt}</span>
  ${acc ? `<span class="t acc">${acc}</span>` : ''}
  ${showPing ? `<div class="lpop-acts">${pingBtn(x, 'teacher', isOfficer ? 'שלח התראה לגננת' : 'בקשת עדכון מיקום', x.pingTeacher, now)}${isOfficer ? pingBtn(x, 'manager', 'שלח התראה למנהלת', x.pingManager, now) : ''}</div>${audits}` : ''}
  <button type="button" class="link" data-nav="${x.lat},${x.lng}">${I.pin}ניווט לשם</button></div>`;
};
function mapFit() {
  const { m, L, items } = MAP;
  if (!m || !items.length) return;
  MAP.moved = false;
  if (items.length === 1) m.setView([items[0].lat, items[0].lng], 16);
  else m.fitBounds(L.latLngBounds(items.map(x => [x.lat, x.lng])), { paddingTopLeft: [40, 70], paddingBottomRight: [40, 20], maxZoom: 16 });
}
async function mapMount(items, many) {
  MAP.items = items; MAP.many = many;
  const slot = $('#mapSlot');
  if (!slot) return;
  if (!MAP.el) { MAP.el = document.createElement('div'); MAP.el.className = 'lmap'; MAP.el.dir = 'ltr'; }
  slot.appendChild(MAP.el);
  let L;
  try { L = await leaflet(); } catch { if (slot.isConnected) slot.innerHTML = '<p class="hint">המפה לא נטענה. לבדוק את החיבור</p>'; return; }
  if (!MAP.el.isConnected) return;
  if (!MAP.m) {
    MAP.L = L;
    MAP.m = L.map(MAP.el, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
    MAP.m.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(MAP.m);
    const Fit = L.Control.extend({ onAdd() { const b = L.DomUtil.create('button', 'lfit'); b.type = 'button'; b.textContent = 'כל הקבוצות'; L.DomEvent.disableClickPropagation(b); b.onclick = mapFit; return b; } });
    new Fit({ position: 'topright' }).addTo(MAP.m);
    // many groups far apart: only their icons, the late ones keep their names; closer in, every name
    const dense = () => MAP.el.classList.toggle('dense', MAP.items.length > 8 && MAP.m.getZoom() < 15);
    MAP.m.on('zoomend', dense); MAP.dense = dense;
    // until she moves the map herself, it keeps every group in sight
    MAP.m.on('dragstart', () => { MAP.moved = true; });
    const onMapAct = e => {
      const b = e.target.closest?.('[data-nav]'); if (b) { e.stopPropagation(); go('https://www.google.com/maps/dir/?api=1&destination=' + b.dataset.nav); return; }
      const p = e.target.closest?.('[data-ping]'); if (p && !p.disabled) { e.stopPropagation(); sendManualPing(p.dataset.oid, p.dataset.tid, p.dataset.ping); }
    };
    MAP.el.addEventListener('click', onMapAct, true);
    MAP.m.on('popupopen', ({ popup }) => { const el = popup?.getElement?.(); if (el && !el.__ganimBound) { el.__ganimBound = true; el.addEventListener('click', onMapAct); } });
  }
  MAP.m.invalidateSize();
  const now = Date.now(), seen = new Set(), at = new Map();
  for (const x of MAP.items) {
    seen.add(x.id);
    // groups in the same spot are stacked one above the other, so each can be tapped
    const spot = x.lat.toFixed(4) + ',' + x.lng.toFixed(4), o = at.get(spot) || 0; at.set(spot, o + 1);
    const placeLine = x.place && x.place !== x.name ? `<em class="lpl">${esc(x.place)}</em>` : '';
    const html = `<div class="lmk ${mTone(x)}"${o ? ` style="--o:${o}"` : ''}><i>${I.bus}</i><span class="lt">${placeLine}<b>${esc(x.name)}</b><small>${locAge(x.at, now, x.staleMs).short}${x.acc >= 150 ? ' · דיוק נמוך' : ''}</small></span></div>`;
    let k = MAP.mk.get(x.id);
    if (!k) {
      k = { m: L.marker([x.lat, x.lng], { icon: L.divIcon({ className: 'lmk-w', html, iconSize: [0, 0] }), title: x.place ? `${x.place} · ${x.name}` : x.name, riseOnHover: true }).addTo(MAP.m).bindPopup('', { closeButton: true, autoPanPadding: [20, 20] }),
        c: L.circle([x.lat, x.lng], { radius: x.acc || 0, stroke: false, fillOpacity: 0.12, interactive: false }).addTo(MAP.m) };
      MAP.mk.set(x.id, k);
    }
    if (k.html !== html) { k.m.setIcon(L.divIcon({ className: 'lmk-w', html, iconSize: [0, 0] })); k.html = html; }
    k.m.setLatLng([x.lat, x.lng]).setZIndexOffset(x.late ? 1000 : x.old ? -100 : 0).setPopupContent(mPop(x, now));
    k.c.setLatLng([x.lat, x.lng]).setRadius(x.acc > 25 ? Math.min(x.acc, 3000) : 0).setStyle({ fillColor: x.late ? '#be123c' : x.old ? '#78716c' : '#b45309' });
  }
  for (const [id, k] of MAP.mk) if (!seen.has(id)) { k.m.remove(); k.c.remove(); MAP.mk.delete(id); }
  const keys = [...seen].sort().join('|');
  if (keys !== MAP.keys || (!MAP.moved && !MAP.items.every(x => MAP.m.getBounds().pad(-0.1).contains([x.lat, x.lng])))) { MAP.keys = keys; mapFit(); }
  MAP.dense();
}
function buildAttendanceEval(day, attDocs = [], targetOrg = org) {
  const gs = Array.isArray(targetOrg?.groups) && targetOrg.groups.length
    ? targetOrg.groups.filter(g => g && typeof g.n === 'string' && g.n).map(g => g.n)
    : [''];
  const doneSet = new Set((attDocs || []).filter(a => a && a.done && (!a.day || a.day === day)).map(a => cleanName(a.grp)));
  const completedGroups = gs.filter(g => g && doneSet.has(g));
  const completed = gs.length > 0 && gs.every(g => doneSet.has(g));
  return { date: day, completed, completedGroups };
}
function dashScreen() {
  const today = dayKey();
  let trips = null, locs = [], pings = [], updatedAt = 0, rosters = LS.get('rosters:' + oid) || [], atts = LS.get('att:' + oid + ':' + today) || [], attsLoaded = false;
  const errs = new Set();
  const f = dashScreen.f ||= { s: 'all', q: '', p: '', a: '' };
  const attBoardHtml = () => {
    const gs = (cfg?.g || []).length ? cfg.g : [{ n: '', a: '' }];
    const effAtts = applyAttQueue(oid, today, atts, rosters);
    const rows = gs.map(g => {
      const st = attStats(rosters.find(r => r.id === grpKey(g.n)), effAtts.find(a => a.id === attId(today, g.n)));
      return { g, st };
    });
    const doneN = rows.filter(x => x.st.done).length, presN = rows.reduce((a, x) => a + x.st.present, 0), absN = rows.reduce((a, x) => a + x.st.absent, 0), totN = rows.reduce((a, x) => a + x.st.total, 0);
    return `<h2 class="dh2">נוכחות היום <small>${totN ? `${doneN} מתוך ${rows.length} הושלמו · ${presN} נוכחים · ${absN} חסרים` : 'עוד לא הוגדרו רשימות ילדים'}</small></h2>
      <section class="rl" id="attBoard">${rows.map(({ g, st }) => {
        const nm = g.n ? grpLabel(g.n, g.a) : (cfg?.gan || 'כל הגן');
        const sub = !st.total ? 'אין רשימת ילדים · לוחצים להוספה'
          : st.done ? `הושלמה · ${st.present} נוכחים, ${st.absent} חסרים${st.by ? ` · ${esc(st.by)} (${hhmm(st.at)})` : ''}`
          : st.present + st.absent > 0 ? `בתהליך · ${st.present} נוכחים, ${st.absent} חסרים, נותרו ${st.unmarked}`
          : `טרם סומנה · ${st.total} ילדים ברשימה`;
        const rkCls = st.done ? '' : st.present + st.absent > 0 ? 'away' : 'muted';
        return `<button type="button" class="rr att-mgr" data-attg="${esc(g.n)}"><span class="rk ${rkCls}">${st.done ? I.check : st.total ? I.clock : I.users}</span><div><b>${esc(nm)}</b><span>${sub}</span></div>${st.total ? `<em class="att-pill${st.done ? ' ok' : ''}">${st.present}/${st.total}</em>` : I.chev}</button>`;
      }).join('')}</section>`;
  };
  const draw = () => {
    if (screen !== 'dash') return;
    const now = Date.now(), y = scrollY, ts = trips || [], hasErr = errs.size > 0;
    const out = ts.filter(t => t.status === 'out').sort((a, b) => a.start - b.start);
    const back = ts.filter(t => t.status === 'back' && sameDay(t.at)).sort((a, b) => b.at - a.at);
    const curOrg = { ...(org || {}), oid, name: cfg?.gan || 'המעון', groups: cfg?.g || [], alerts: cfg?.alerts, nt: cfg?.t || org?.nt || '', emergency: cfg?.emergency || '', mph: cfg?.mph || '' };
    const sum = boardSummary([{ p: curOrg, ts, locs, pings }], now);
    const { us, sp, urgentCount, missN, moreN, lateN } = sum, many = us.length > 6;
    const shown = sortUnits(us).filter(([u]) => fits(f, u)), shownOut = out.filter(t => shown.some(([u]) => u.out.includes(t)));
    MAP.all = [...sp.on, ...sp.none];
    const waMap = {};
    const lateTrips = out.filter(t => isLate(t, now) && !t.ackAt);
    const effAtts = applyAttQueue(oid, today, atts, rosters);
    const attEval = attsLoaded ? buildAttendanceEval(today, effAtts, org) : null;
    if (trips && org) runEscalations({ ...org, oid }, { trips: ts, locs, attendance: attEval, now, include: ESC_INCLUDE, skipNtfyPolicies: ['stale_gps', 'attendance'] });
    const hasRed = lateN || missN || moreN;
    const theme = !trips ? 'wait' : hasRed ? 'red' : out.length ? 'amber' : 'green';
    const title = !trips ? 'טוען…' : missN ? (missN === 1 ? 'קבוצה חזרה עם פחות ילדים' : `${missN} קבוצות חזרו עם פחות ילדים`) : moreN ? (moreN === 1 ? 'קבוצה חזרה עם יותר ילדים' : `${moreN} קבוצות חזרו עם יותר ילדים`) : lateN ? (lateN === 1 ? (lateTrips[0]?.grp ? `${esc(lateTrips[0].grp)} עוד לא חזרו` : `${esc(lateTrips[0]?.by || '')} עוד לא חזרה`) : `${lateN} קבוצות עוד לא חזרו`)
      : !out.length ? 'כל הקבוצות במעון' : out.length === 1 ? 'קבוצה אחת בטיול' : `${out.length} קבוצות בטיול`;
    const sub = !trips ? '' : (missN || moreN) ? 'כדאי לבדוק מיד עם הגננת' : lateN ? 'עבר הזמן שבו הן היו אמורות לחזור. כדאי להתקשר' : out.length ? `${out.reduce((a, t) => a + (t.kids || 0), 0)} ילדים מחוץ למעון` : 'אין כרגע אף קבוצה בחוץ';
    redraw(() => app.innerHTML = `<div class="db">${topbar(esc(cfg?.gan || 'המעון'), 'לוח מנהלת', live(hasErr, updatedAt), '', cfg?.logo || '')}
      ${strip(theme, hasRed ? I.alert : out.length ? I.bus : I.check, title, sub)}
      ${connErrHtml(hasErr)}
      ${cfg?.t ? alertsBarHtml('mgrDashAlerts', [alertTopic()], 'manager') : ''}
      ${trips ? `${kpisHtml(us, ts, f, now, urgentCount)}
      ${urgentHtml(sum, false, now, waMap, false)}
      ${mapHtml(sp, false, undefined, false, waMap)}
      ${ATT_ON ? attBoardHtml() : ''}
      ${us.length > 4 ? `<h2 class="dh2">כל הכיתות במבט אחד</h2>${tilesHtml(us, f, false)}` : ''}
      ${many ? filterHtml(us, f) : ''}
      <div class="cols"><div>
      <h2 class="dh2">${(cfg?.g || []).length ? GW.many : 'מצב'}</h2>${shown.length ? `<section class="rl" id="grpBoard">${shown.map(([u, i]) => unitRow(u, i)).join('')}</section>` : '<p class="hint" id="grpBoard">אין כיתות שמתאימות לסינון</p>'}
      </div><div>
      ${shownOut.length ? `<h2 class="dh2">בטיול עכשיו</h2>${shownOut.sort((a, b) => isLate(b, now) - isLate(a, now)).map(t => tripCard(t, now, (locs || []).find(l => l.id === t.id) || null, oid)).join('')}` : ''}
      ${back.length ? `<h2 class="dh2">חזרו היום</h2><section class="rl">${back.map(backRow).join('')}</section>` : ''}
      </div></div>` : ''}
    </div>${tabs('dash', urgentCount)}`);
    bindTabs();
    bindFilters(f, draw);
    bindBoardActions(waMap, () => render('dash'));
    if ($('#mgrDashAlerts')) {
      const syncBar = () => refreshAlertEl($('#mgrDashAlerts'), [alertTopic()], 'manager', 'bar');
      syncBar();
      $('#mgrDashAlerts').onclick = () => alertSheet('', 'manager', cfg?.t, cfg?.gan, { oid, onUpdate: syncBar });
    }
    app.querySelectorAll('[data-attg]').forEach(b => b.onclick = () => { attGrp = b.dataset.attg; mtab = 'att'; render(); });
    mapMount(sp.on, false);
    scrollTo(0, y);
  };
  draw();
  const mine = oid, onAttErr = e => { if (e?.code === 'permission-denied') clearAttCache(mine); };
  const seenMgrKey = `mgrPingSeen:${oid}`;
  let seenMgrAt = +(LS.get(seenMgrKey) || 0);
  const onNet = () => { if (screen !== 'dash') return; if (navigator.onLine && errs.size) render('dash'); else draw(); };
  const onVis = () => { if (!document.hidden && screen === 'dash') { if (navigator.onLine && errs.size) render('dash'); else draw(); } };
  window.addEventListener('online', onNet);
  window.addEventListener('offline', onNet);
  document.addEventListener('visibilitychange', onVis);
  const offs = [
    () => { window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet); document.removeEventListener('visibilitychange', onVis); },
    fb.watchTrips(oid, Date.now() - KEEP_H * 3600000, list => { trips = list; errs.delete('trips'); updatedAt = Date.now(); draw(); sweep(oid, trips, locs); }, () => { errs.add('trips'); draw(); }),
    fb.watchLocs(oid, l => { locs = l; errs.delete('locs'); updatedAt = Date.now(); draw(); if (trips) sweep(oid, trips, locs); }, () => { errs.add('locs'); draw(); }),
    ...(ATT_ON ? [fb.watchRosters(oid, l => { rosters = l; LS.set('rosters:' + mine, l); draw(); }, onAttErr),
    fb.watchAttendance(oid, today, l => { atts = l; attsLoaded = true; LS.set('att:' + mine + ':' + today, l); draw(); }, onAttErr)] : []),
    fb.watchPings(oid, list => {
      pings = list || [];
      errs.delete('pings');
      const fresh = pings.filter(p => p.role === 'manager' && p.at > seenMgrAt).sort((a, b) => a.at - b.at);
      if (fresh.length) {
        const latest = fresh.at(-1);
        seenMgrAt = latest.at;
        LS.set(seenMgrKey, seenMgrAt);
        toast(`התראה מ${latest.by}: מיקום GPS לא מתעדכן`);
        hasActivePushFor(alertTopic()).then(on => { if (!on) showBrowserNotif('התראה מהקב"ט — מיקום GPS לא מתעדכן', 'הקב"ט ביקש לבדוק קבוצה שמיקומה לא מתעדכן. הפרטים באפליקציה', `mping-${latest.tripId}`, alertClickUrl(oid, latest.tripId)); });
      }
      draw();
    }, () => { errs.add('pings'); draw(); })];
  render.off = () => offs.forEach(x => x());
  render.tick = setInterval(() => { if (!document.hidden) draw(); }, 60000);
  dashScreen.draw = draw;
}

// the security officer (קב"ט): every place he opened or got a link to, on one live board, with its numbers, filters and reports
const sendCode = (name, c) => { go('https://wa.me/?text=' + encodeURIComponent(`שלום! פתחתי את ${name} באפליקציית הטיולים.\nנכנסים ל-${appLink()} , לוחצים "אני מנהלת", נרשמים עם מייל וסיסמה ומקלידים את הקוד:\n${fmtCode(c)}`)); };
function placeSheet(logo = '') {
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'גן או מעון חדש');
  sheet.innerHTML = `<div class="card"><div class="grab"></div>
    ${head(I.home, 'גן או מעון חדש', 'אחרי הפתיחה מקבלים קוד, ושולחים אותו למנהלת. היא מוסיפה את הגננות והגנים', 'o')}
    ${inp(I.bus, '<input id="placeName" maxlength="60" placeholder="למשל: גן החצב, או מעון השקד">')}
    ${inp(I.wa, '<input id="placePhone" inputmode="tel" dir="ltr" placeholder="הוואטסאפ שלך לדיווחים: 050-1234567">')}
    ${inp(I.phone, '<input id="placeEmergency" inputmode="tel" dir="ltr" placeholder="מספר לשיחות חירום: 050-1234567">')}
    <button class="btn" id="placeOk">${I.check}פתיחה</button>
    <div class="center"><button class="link" id="placeNo">ביטול</button></div></div>`;
  document.body.appendChild(sheet);
  const close = () => { sheet.classList.add('out'); setTimeout(() => { sheet.remove(); render(); }, 200); };
  sheet.onclick = e => { if (e.target === sheet) close(); };
  $('#placeNo').onclick = close;
  $('#placeOk').onclick = async () => {
    const name = $('#placeName').value.trim().slice(0, 60);
    if (!name) return toast('מה שם הגן או המעון?');
    const ph = normPhone($('#placePhone').value);
    if ($('#placePhone').value.trim() && !phoneOk(ph)) return toast('מספר הטלפון לא תקין');
    const emergency = normPhone($('#placeEmergency').value);
    if ($('#placeEmergency').value.trim() && !phoneOk(emergency)) return toast('מספר החירום לא תקין');
    $('#placeOk').disabled = true;
    try {
      const id = await fb.createOrg({ name, phone: $('#placePhone').value.trim() ? ph : '', emergency: $('#placeEmergency').value.trim() ? emergency : '', ch: '', remind: 120, groups: [], teachers: [], ...(isSafeLogo(logo) ? { logo } : {}) }, true), c = (await fb.getKeys(id)).mk;
      store.set('ktab', 'places');
      sheet.querySelector('.card').innerHTML = `<div class="grab"></div>${head(I.check, `${esc(name)} נפתח`, 'זה הקוד למנהלת. היא נרשמת באפליקציה ומקלידה אותו', 'g')}
        <p class="center"><b dir="ltr" id="placeCode" style="font-size:1.6em;letter-spacing:.08em">••••-••••-••••</b></p>
        <div class="center" style="margin-bottom:10px"><button type="button" class="code-tog" id="placeRev" aria-pressed="false">הצג קוד</button></div>
        <button class="btn ok" id="placeSend">${I.wa}שליחת הקוד בוואטסאפ</button>
        <div class="center"><button class="link" id="placeNo">סגירה</button></div>`;
      $('#placeRev').onclick = () => {
        const show = $('#placeRev').getAttribute('aria-pressed') !== 'true';
        $('#placeCode').textContent = show ? fmtCode(c) : '••••-••••-••••';
        $('#placeRev').textContent = show ? 'הסתר' : 'הצג קוד';
        $('#placeRev').setAttribute('aria-pressed', String(show));
      };
      $('#placeSend').onclick = () => sendCode(name, c);
      $('#placeNo').onclick = close;
    } catch { $('#placeOk').disabled = false; toast('לא נפתח. לבדוק את החיבור ולנסות שוב'); }
  };
  $('#placeName').focus();
}
const ktabs = (on, badge = 0) => `<nav class="tabs">${[['dash', I.radar, 'לוח'], ['places', I.home, 'גנים וקודים'], ['rep', I.hist, 'דוחות'], ['settings', I.gear, 'הגדרות']].map(([k, ic, t]) => `<button data-ktab="${k}"${k === on ? ' class="on" aria-current="page"' : ''}>${ic}<span>${t}</span>${k === 'dash' && badge > 0 ? `<em class="tbadge" aria-label="${badge} דורש טיפול">${badge}</em>` : ''}</button>`).join('')}</nav>`;
function kabatScreen() {
  let places = null, updatedAt = 0;
  const errs = new Set();
  const today = dayKey();
  const trips = {}, locs = {}, pings = {}, atts = {}, offs = [], codes = {}, shownCodes = new Set(), mmsg = {}, uid = fb.user().uid;
  let spNow = { on: [], none: [] }, waMap = {}, urgentCount = 0;
  if (kabatScreen.uid !== uid) Object.assign(kabatScreen, { uid, f: null, pf: null, rep: null, logo: '', logoLoaded: false });
  const f = kabatScreen.f ||= { s: 'all', q: '', p: '', a: '' }, pf = kabatScreen.pf ||= { q: '' };
  const rep = kabatScreen.rep ||= { m: monthOf(Date.now()), rows: null, err: false, p: '', day: 0, issue: 'all', at: 0 };
  if (rep.day == null) rep.day = 0;
  if (!rep.issue) rep.issue = 'all';
  const tab = () => ['dash', 'places', 'rep', 'settings'].includes(store.get('ktab')) ? store.get('ktab') : 'dash';
  const officerLogo = () => isSafeLogo(kabatScreen.logo) ? kabatScreen.logo : '';
  const officerItems = () => (places || []).filter(p => p?.nt).map(p => ({ tp: alertTopic('', 'officer', p.nt), oid: p.oid, name: p.name, alerts: p.alerts }));
  const officerTopics = () => officerItems().map(x => x.tp);
  const loadRep = async () => {
    const want = rep.m, list = places || [];
    rep.rows = null; rep.err = false; draw();
    try {
      const all = await Promise.all(list.map(p => fb.monthTrips(p.oid, want).then(l => l.map(t => ({ ...t, place: p.name, pid: p.oid })))));
      if (want === rep.m) { rep.rows = all.flat(); rep.at = Date.now(); draw(); }
    } catch { if (want === rep.m) { rep.err = true; rep.loading = null; draw(); } }
  };
  const board = now => {
    const hasErr = errs.size > 0;
    const all = (places || []).map(p => ({ p, ts: trips[p.oid] || [], locs: locs[p.oid] || [], pings: pings[p.oid] || [], loaded: !!trips[p.oid] }));
    const sum = boardSummary(all, now);
    const { us, missN: miss, moreN: more, lateN: late } = sum;
    spNow = sum.sp;
    MAP.all = [...spNow.on, ...spNow.none];
    waMap = {};
    urgentCount = sum.urgentCount;
    const ts = all.flatMap(x => x.ts);
    const out = us.filter(u => u.out.length).length, kids = us.reduce((a, u) => a + u.kids, 0);
    // no all-clear until every place's trips arrived, nor once a place's live updates stopped
    const unsure = !places || hasErr || all.some(x => !x.loaded);
    const hasRed = late || miss || more;
    const theme = unsure && !hasRed ? 'wait' : hasRed ? 'red' : out ? 'amber' : 'green';
    const title = unsure && !hasRed ? (hasErr ? 'אין חיבור. הלוח לא מעודכן' : 'טוען…') : !places.length ? 'עוד אין גנים בלוח' : miss ? (miss === 1 ? 'קבוצה חזרה עם פחות ילדים' : `${miss} קבוצות חזרו עם פחות ילדים`) : more ? (more === 1 ? 'קבוצה חזרה עם יותר ילדים' : `${more} קבוצות חזרו עם יותר ילדים`) : late ? (late === 1 ? 'קבוצה אחת מאחרת לחזור' : `${late} קבוצות מאחרות לחזור`)
      : out ? (out === 1 ? 'קבוצה אחת בטיול' : `${out} קבוצות בטיול`) : 'כולם בגן';
    const sub = unsure && !hasRed ? (hasErr ? 'לרענן את הדף כשהחיבור חוזר' : '') : !places.length ? 'פותחים גן או מעון ושולחים למנהלת את הקוד, או מקבלים קישור ממנהלת' : (miss || more) ? 'כדאי לבדוק מיד עם המנהלת' : late ? 'עבר הזמן שבו הן היו אמורות לחזור. כדאי להתקשר'
      : out ? `${kids} ילדים מחוץ לגן` : `${places.length} גנים ומעונות, ${us.length} כיתות, אף קבוצה לא בחוץ`;
    for (const x of all) if (x.loaded) {
      const attEval = x.p.owner === uid && atts[x.p.oid] ? buildAttendanceEval(today, atts[x.p.oid], x.p) : null;
      runEscalations(x.p, { trips: x.ts, locs: locs[x.p.oid] || [], attendance: attEval, now, include: ESC_INCLUDE, skipNtfyPolicies: ['stale_gps', 'attendance'] });
    }
    const shown = sortUnits(us).filter(([u]) => fits(f, u)), pids = [...new Set(shown.map(([u]) => u.pid))];
    // with many classes, the list shows only what is out or needs attention; the squares above show the rest
    const compact = us.length > 12 && !f.p && !f.q && f.s !== 'in';
    const order = pids.map(pid => places.find(p => p.oid === pid)).sort((a, b) => {
      const r = p => Math.min(...shown.filter(([u]) => u.pid === p.oid).map(([u]) => RANK[u.st]));
      return r(a) - r(b) || a.name.localeCompare(b.name, 'he');
    });
    const list = compact ? order.filter(p => shown.some(([u]) => u.pid === p.oid && u.st !== 'in')) : order, calm = order.length - list.length;
    return `${strip(theme, hasRed ? I.alert : out ? I.bus : I.check, title, sub)}
      ${connErrHtml(hasErr)}
      ${alertsBarHtml('kabatDashAlerts', officerTopics(), 'officer')}
      ${!places ? '' : !places.length ? `<button class="btn soft" id="toPlaces">${I.plus}פתיחת גן או מעון חדש</button>` : `
      ${kpisHtml(us, ts, f, now, urgentCount)}
      ${urgentHtml(sum, true, now, waMap, places.length > 1)}
      ${mapHtml(spNow, places.length > 1, undefined, true, waMap)}
      ${liveRings(us, places)}
      <h2 class="dh2">כל הכיתות במבט אחד <small>${places.length} גנים ומעונות · ${us.length} כיתות</small></h2>
      ${tilesHtml(us, f, true)}
      ${filterHtml(us, f, places)}
      ${!shown.length ? '<p class="hint">אין כיתות שמתאימות לסינון</p>' : `<div class="cols">${list.map(p => { const mine = shown.filter(([u]) => u.pid === p.oid && (!compact || u.st !== 'in')), x = all.find(y => y.p === p);
        return `<div class="pl"><h2 class="dh2">${esc(p.name)}${p.phone && p.owner !== uid ? ` <small>טלפון: <span dir="ltr">${esc(telShow(p.phone))}</span></small>` : ''}</h2>
          ${!x.loaded ? '<p class="hint">טוען…</p>' : `<section class="rl">${mine.map(([u, i]) => unitRow(u, i)).join('')}</section>${mine.flatMap(([u]) => u.out).filter(t => !compact || isLate(t, now)).sort((a, b) => isLate(b, now) - isLate(a, now)).map(t => tripCard(t, now, (locs[p.oid] || []).find(l => l.id === t.id) || null, p.oid)).join('')}${mine.some(([u]) => u.miss.length || (u.more && u.more.length)) ? `<section class="rl">${mine.flatMap(([u]) => [...u.miss, ...(u.more || [])]).map(backRow).join('')}</section>` : ''}${mgrWa(p, mine.map(([u]) => u), now)}`}</div>`; }).join('')}</div>
      ${calm ? `<section class="rl"><div class="rr"><span class="rk">${I.check}</span><div><b>${calm === 1 ? 'עוד גן אחד: כולם בגן' : `עוד ${calm} גנים ומעונות: כולם בגן`}</b><span>לוחצים על ריבוע ירוק, או על "במעון", כדי לראות אותם</span></div></div></section>` : ''}`}`}`;
  };
  // a class is late or came back short: one tap opens WhatsApp to the place's manager, with what happened
  const mgrWa = (p, us, now) => {
    const nm = t => (t.grp ? grpLabel(t.grp, t.age) : t.by) + (t.grp ? ` (${t.by})` : '');
    const lines = us.flatMap(u => [...u.out.filter(t => isLate(t, now)).map(t => `• ${nm(t)}: היו אמורים לחזור ב-${hhmm(t.r)}, מאחרים ${dur(now - t.r)}. יעד: ${t.dest}`),
      ...u.miss.map(t => `• ${nm(t)}: חזרו ${t.back} מתוך ${t.kids} ילדים`)]);
    if (!lines.length) return '';
    mmsg[p.oid] = `שלום, כאן הקב"ט. ב${p.name}:\n${lines.join('\n')}\nאפשר לעדכן מה קורה?`;
    return p.mph ? `<div class="acts2"><a class="btn sec" href="tel:+${esc(p.mph)}">${I.phone}חיוג למנהלת</a><button type="button" class="btn ok" data-mwa="${p.oid}">${I.wa}וואטסאפ</button></div>`
      : '<p class="hint">כדי לשלוח וואטסאפ למנהלת, היא צריכה להוסיף את המספר שלה בהגדרות</p>';
  };
  const placeAlertBtn = p => {
    if (!p?.nt) return '';
    const st = syncAlertState([alertTopic('', 'officer', p.nt)]);
    return `<button class="link${st.code === 'on' ? ' on' : ''}" data-kalert="${p.oid}">${I.bell}${st.code === 'on' ? 'התראות קב"ט: מופעלות' : 'התראות קב"ט'}</button>`;
  };
  const ownerRow = p => `<section class="rl"><div class="rr"><span class="rk">${I.lock}</span><div><b>קוד למנהלת: <span dir="ltr" data-code="${p.oid}">${codes[p.oid] ? (shownCodes.has(p.oid) ? esc(fmtCode(codes[p.oid])) : '••••-••••-••••') : '…'}</span>${codes[p.oid] ? ` <button type="button" class="code-tog" data-crev="${p.oid}" aria-pressed="${shownCodes.has(p.oid)}">${shownCodes.has(p.oid) ? 'הסתר' : 'הצג קוד'}</button>` : ''}</b><span>${(p.admins || []).length > 1 ? `${p.admins.length - 1} מנהלות` : 'עוד אין מנהלת'}</span></div></div>
        <div class="rr"><span class="rk">${I.wa}</span><div><b>הדיווחים נשלחים אל: <span dir="ltr" data-ph="${p.oid}">${p.phone ? esc(telShow(p.phone)) : 'עוד אין מספר'}</span></b><span>כשמשנים, השינוי מגיע לכל הגננות והמנהלות לבד</span></div></div>
        <div class="rr"><span class="rk">${I.phone}</span><div><b>מספר לשיחות חירום: <span dir="ltr" data-em="${p.oid}">${p.emergency ? esc(telShow(p.emergency)) : 'עוד אין מספר'}</span></b><span>מופיע בכפתור החירום אצל הגננות בטיול</span></div></div></section>
      <div class="acts"><button class="link" data-send="${p.oid}">${I.wa}שליחת הקוד בוואטסאפ</button><button class="link" data-tel="${p.oid}">${I.wa}שינוי מספר דיווחים</button><button class="link" data-em-edit="${p.oid}">${I.phone}שינוי מספר חירום</button>${placeAlertBtn(p)}<button class="link danger" data-drop="${p.oid}">${I.refresh}קוד חדש והוצאת המנהלות</button></div>`;
  const placesHtml = () => {
    const q = pf.q.trim().toLowerCase(), list = (places || []).filter(p => !q || p.name.toLowerCase().includes(q) || (p.groups || []).some(g => String(g?.n).toLowerCase().includes(q)))
      .sort((a, b) => (b.owner === uid) - (a.owner === uid) || a.name.localeCompare(b.name, 'he'));
    return `<button class="btn soft" id="newPlace">${I.plus}פתיחת גן או מעון חדש</button>
      ${(places || []).length > 3 ? `<section class="flt">${inp(I.search, `<input id="pq" type="search" placeholder="חיפוש גן או מעון" value="${esc(pf.q)}" aria-label="חיפוש גן או מעון">`)}</section>` : ''}
      ${!places ? '<p class="hint">טוען…</p>' : `<div class="cols">${list.map(p => `<div class="pl"><h2 class="dh2">${esc(p.name)} <small>${(p.groups || []).length ? `${p.groups.length} כיתות` : 'בלי חלוקה לכיתות'}${p.owner === uid ? '' : ' · צפייה בלבד'}</small></h2>
        ${p.owner === uid ? ownerRow(p) : `<section class="rl"><div class="rr"><span class="rk">${I.users}</span><div><b>קיבלת קישור צפייה מהמנהלת</b><span>${p.phone ? 'טלפון: <span dir="ltr">' + esc(telShow(p.phone)) + '</span>' : 'אין מספר טלפון'}</span></div></div></section>${p.nt ? `<div class="acts">${placeAlertBtn(p)}</div>` : ''}`}</div>`).join('')}</div>`}`;
  };
  const repHtml = () => {
    const list = (rep.rows || []).filter(t => t.status !== 'cancel' && (!rep.p || t.pid === rep.p)).sort((a, b) => b.start - a.start);
    return `<div class="seg monb"><button type="button" id="prev">› הקודם</button><b class="mon">${esc(monthName(rep.m))}</b><button type="button" id="next"${rep.m >= monthOf(Date.now()) ? ' disabled' : ''}>הבא ‹</button></div>
      ${(places || []).length > 1 ? `<section class="flt"><div class="sels"><select id="rp" aria-label="דוח של גן אחד"><option value="">כל הגנים והמעונות</option>${places.map(p => `<option value="${esc(p.oid)}"${rep.p === p.oid ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div></section>` : ''}
      ${rep.err ? `<div class="rep-err" role="alert"><p>לא ניתן לטעון את הדוח — אין חיבור לאינטרנט</p><button type="button" id="repRetry">לנסות שוב</button></div>` : !rep.rows ? '<p class="hint">טוען…</p>' : `${monthCharts(list, rep.m, rep.day)}${statsHtml(list, rep.p ? t => t.grp || t.by : t => t.place, rep.p ? 'לפי כיתה' : 'לפי גן או מעון', rep.all ? 0 : 8)}
      ${repTripsHtml(list, { withPlace: !rep.p, day: rep.day, issue: rep.issue, prefix: 'k' })}
      ${list.length ? `<button class="btn soft" id="csv">${I.copy}הורדת הדוח לאקסל</button>` : '<p class="hint">אין טיולים בחודש הזה</p>'}`}`;
  };
  const settingsHtml = () => {
    const logo = officerLogo(), ownedCount = (places || []).filter(p => p.owner === uid).length;
    const items = officerItems();
    return `<h2 class="sec-t">התראות בטלפון הזה</h2>
      ${alertsCardHtml('kabatAlertsCard', 'kabatAlertsBtn', items.map(x => x.tp), 'officer', items[0]?.alerts)}
      <h2 class="sec-t">מיתוג המועצה</h2>
      <section class="card" id="logoCard">
        ${head(I.home, 'לוגו המועצה', 'הלוגו מופיע בכל מסכי המועצה, המנהלות והגננות בגנים שפתחת')}
        <div class="clogo-row">
          ${councilLogoHtml(logo, 'lg')}
          <div class="clogo-meta">
            <b>${logo ? 'לוגו המועצה פעיל' : 'סמל ברירת מחדל'}</b>
            <span>${logo ? (ownedCount ? `מוצג כעת ב-${ownedCount} גנים ומעונות שפתחת` : 'יופיע אוטומטית בכל גן ומעון שתפתח') : 'עוד לא הועלה לוגו מועצה'}</span>
          </div>
        </div>
        <input type="file" id="logoFile" accept="image/png,image/jpeg,image/webp" hidden>
        ${logo ? `<div class="acts2"><button type="button" class="btn" id="logoPick">${I.plus}החלפת לוגו</button><button type="button" class="btn sec danger-txt" id="logoDel">${I.x}הסרת הלוגו</button></div>`
          : `<button type="button" class="btn" id="logoPick" style="margin:0">${I.plus}העלאת לוגו</button>`}
        <p class="hint">PNG, JPG או WebP (עד 5MB). התמונה מוקטנת ונדחסת אוטומטית.</p>
      </section>`;
  };
  const draw = () => {
    if (screen !== 'kabat') return;
    const now = Date.now(), y = scrollY, t = tab(), hasErr = errs.size > 0;
    if (t === 'rep' && !rep.rows && !rep.err && places && rep.m !== rep.loading) { rep.loading = rep.m; loadRep(); return; }
    const bodyHtml = t === 'dash' ? board(now) : t === 'places' ? placesHtml() : t === 'rep' ? repHtml() : settingsHtml();
    redraw(() => app.innerHTML = `<div class="db wide">${topbar({ dash: 'כל הגנים והמעונות', places: 'גנים וקודים', rep: 'דוחות', settings: 'הגדרות' }[t], 'לוח קב"ט', live(hasErr, updatedAt), '', officerLogo())}
      ${bodyHtml}
      <div class="foot">${(() => { const st = syncAlertState(officerTopics()); return `<button type="button" class="link bell${st.code === 'on' ? ' on' : ''}" id="alerts">${I.bell}${esc(alertBtnLabel(st, 'officer'))}</button>`; })()}${installBtn()}<button class="link" id="out">יציאה מהחשבון</button></div>
    </div>${ktabs(t, urgentCount)}`);
    $('#out').onclick = signOutAll;
    const openOfficerAlerts = () => {
      const items = officerItems();
      alertSheet('', 'officer', '', '', { items, policies: items[0]?.alerts, onUpdate: draw });
    };
    if ($('#alerts')) { refreshAlertEl($('#alerts'), officerTopics(), 'officer', 'btn'); $('#alerts').onclick = openOfficerAlerts; }
    if ($('#kabatDashAlerts')) { refreshAlertEl($('#kabatDashAlerts'), officerTopics(), 'officer', 'bar'); $('#kabatDashAlerts').onclick = openOfficerAlerts; }
    if ($('#kabatAlertsBtn')) { refreshAlertEl($('#kabatAlertsCard'), officerTopics(), 'officer', 'card'); $('#kabatAlertsBtn').onclick = openOfficerAlerts; }
    app.querySelectorAll('[data-ktab]').forEach(b => b.onclick = () => { store.set('ktab', b.dataset.ktab); if (b.dataset.ktab === 'rep') Object.assign(rep, { rows: null, err: false, loading: null, day: 0, issue: 'all' }); scrollTo(0, 0); draw(); });
    if ($('#toPlaces')) $('#toPlaces').onclick = () => { store.set('ktab', 'places'); draw(); };
    if (t === 'dash') { bindFilters(f, draw); bindBoardActions(waMap, () => render('kabat')); mapMount(spNow.on, places && places.length > 1); }
    if ($('#pq')) $('#pq').oninput = e => { pf.q = e.target.value; draw(); };
    if ($('#newPlace')) $('#newPlace').onclick = () => placeSheet(officerLogo());
    app.querySelectorAll('[data-crev]').forEach(b => b.onclick = () => { const id = b.dataset.crev; if (shownCodes.has(id)) shownCodes.delete(id); else shownCodes.add(id); draw(); });
    if (t === 'settings') {
      const fileIn = $('#logoFile'), pickBtn = $('#logoPick'), delBtn = $('#logoDel');
      if (pickBtn && fileIn) pickBtn.onclick = () => fileIn.click();
      if (fileIn) fileIn.onchange = async e => {
        const file = e.target.files?.[0];
        fileIn.value = '';
        if (!file) return;
        if (pickBtn) pickBtn.disabled = true;
        try {
          const dataUrl = await processLogoFile(file);
          const allPlaces = places || await fb.viewOrgs().catch(() => []);
          const owned = allPlaces.filter(p => p.owner === uid);
          await fb.saveCouncilLogo(dataUrl, owned.map(p => p.oid));
          kabatScreen.logo = dataUrl;
          for (const p of owned) p.logo = dataUrl;
          draw();
          toast('לוגו המועצה נשמר ומופיע בכל המסכים');
        } catch (err) {
          if (pickBtn) pickBtn.disabled = false;
          toast(err?.message && !err?.code ? err.message : 'לא נשמר. לבדוק את החיבור ולנסות שוב');
        }
      };
      if (delBtn) delBtn.onclick = async () => {
        if (!await ask({ title: 'להסיר את לוגו המועצה?', text: 'יוצג שוב סמל ברירת המחדל בכל מסכי המועצה, המנהלות והגננות', ok: 'הסרת הלוגו', danger: true })) return;
        delBtn.disabled = true;
        try {
          const allPlaces = places || await fb.viewOrgs().catch(() => []);
          const owned = allPlaces.filter(p => p.owner === uid);
          await fb.saveCouncilLogo('', owned.map(p => p.oid));
          kabatScreen.logo = '';
          for (const p of owned) p.logo = '';
          draw();
          toast('לוגו המועצה הוסר');
        } catch {
          delBtn.disabled = false;
          toast('לא נשמר. לבדוק את החיבור ולנסות שוב');
        }
      };
    }
    if (t === 'rep') {
      $('#prev').onclick = () => { rep.m = shiftMonth(rep.m, -1); rep.day = 0; rep.loading = rep.m; loadRep(); };
      $('#next').onclick = () => { rep.m = shiftMonth(rep.m, 1); rep.day = 0; rep.loading = rep.m; loadRep(); };
      if ($('#rp')) $('#rp').onchange = e => { rep.p = e.target.value; rep.day = 0; draw(); };
      if ($('#repRetry')) $('#repRetry').onclick = () => { rep.loading = rep.m; loadRep(); };
      app.querySelectorAll('[data-rday]').forEach(b => b.onclick = () => { const d = +b.dataset.rday; if (!b.classList.contains('z')) { rep.day = rep.day === d ? 0 : d; draw(); $('#krows')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } });
      if ($('#kday')) $('#kday').onchange = e => { rep.day = +e.target.value || 0; draw(); };
      if ($('#kdayClear')) $('#kdayClear').onclick = () => { rep.day = 0; draw(); };
      app.querySelectorAll('[data-rissue]').forEach(b => b.onclick = () => { rep.issue = b.dataset.rissue; draw(); });
      if ($('#more')) $('#more').onclick = () => { rep.all = true; draw(); };
      if ($('#csv')) $('#csv').onclick = () => csvDownload((rep.rows || []).filter(x => x.status !== 'cancel' && (!rep.p || x.pid === rep.p)).sort((a, b) => a.start - b.start), rep.m, true);
    }
    app.querySelectorAll('[data-mwa]').forEach(b => b.onclick = () => { const p = places.find(q => q.oid === b.dataset.mwa); if (p?.mph && mmsg[p.oid]) go('https://wa.me/' + p.mph + '?text=' + encodeURIComponent(mmsg[p.oid])); });
    app.querySelectorAll('[data-kalert]').forEach(b => {
      const p = places.find(q => q.oid === b.dataset.kalert);
      if (!p?.nt) return;
      refreshAlertEl(b, [alertTopic('', 'officer', p.nt)], 'officer', 'btn');
      b.onclick = () => alertSheet('', 'officer', p.nt, p.name, { oid: p.oid, policies: p.alerts, onUpdate: draw });
    });
    app.querySelectorAll('[data-send]').forEach(b => b.onclick = () => { const p = places.find(q => q.oid === b.dataset.send); if (codes[p.oid]) sendCode(p.name, codes[p.oid]); });
    app.querySelectorAll('[data-tel]').forEach(b => b.onclick = async () => {
      const p = places.find(q => q.oid === b.dataset.tel), v = await ask({ title: 'לאן נשלחים הדיווחים?', text: `של ${esc(p.name)}. השינוי מגיע לכל הגננות והמנהלות לבד`, ok: 'שמירת המספר', input: { value: p.phone ? telShow(p.phone) : '', ph: '050-1234567', attrs: 'inputmode="tel" dir="ltr"' } });
      if (v === null) return;
      const ph = v.trim() ? normPhone(v) : '';
      if (v.trim() && !phoneOk(ph)) return toast('מספר הטלפון לא תקין');
      try { await fb.saveOrg(p.oid, { phone: ph }); p.phone = ph; draw(); toast('המספר עודכן אצל כולם'); } catch { toast('לא נשמר. לבדוק את החיבור'); }
    });
    app.querySelectorAll('[data-em-edit]').forEach(b => b.onclick = async () => {
      const p = places.find(q => q.oid === b.dataset.emEdit), v = await ask({ title: 'מספר לשיחות חירום', text: `של ${esc(p.name)}. מופיע בכפתור החירום אצל הגננות בטיול`, ok: 'שמירת המספר', input: { value: p.emergency ? telShow(p.emergency) : '', ph: '050-1234567', attrs: 'inputmode="tel" dir="ltr"' } });
      if (v === null) return;
      const em = v.trim() ? normPhone(v) : '';
      if (v.trim() && !phoneOk(em)) return toast('מספר החירום לא תקין');
      try { await fb.saveOrg(p.oid, { emergency: em }); p.emergency = em; draw(); toast('מספר החירום עודכן אצל כולם'); } catch { toast('לא נשמר. לבדוק את החיבור'); }
    });
    app.querySelectorAll('[data-drop]').forEach(b => b.onclick = async () => {
      const p = places.find(q => q.oid === b.dataset.drop);
      if (!await ask({ title: 'להוציא את כל המנהלות?', text: `של ${esc(p.name)}. הקוד הישן יפסיק לעבוד, ונוצר קוד חדש לשלוח למנהלת`, ok: 'הוצאה וקוד חדש', danger: true })) return;
      try { codes[p.oid] = await fb.dropManagers(p.oid); shownCodes.delete(p.oid); p.admins = [uid]; draw(); toast('המנהלות הוצאו. נוצר קוד חדש'); } catch { toast('אין חיבור'); }
    });
    scrollTo(0, y);
  };
  draw();
  const onNet = () => { if (screen !== 'kabat') return; if (navigator.onLine && errs.size) render('kabat'); else draw(); };
  const onVis = () => { if (!document.hidden && screen === 'kabat') { if (navigator.onLine && errs.size) render('kabat'); else draw(); } };
  window.addEventListener('online', onNet);
  window.addEventListener('offline', onNet);
  document.addEventListener('visibilitychange', onVis);
  offs.push(() => { window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet); document.removeEventListener('visibilitychange', onVis); });
  offs.push(fb.watchOfficerProfile(d => {
    if (screen !== 'kabat') return;
    kabatScreen.logo = isSafeLogo(d?.logo) ? d.logo : '';
    kabatScreen.logoLoaded = true;
    draw();
  }, () => {}));
  fb.viewOrgs().then(list => {
    if (screen !== 'kabat') return;
    places = list;
    errs.delete('places');
    updatedAt = Date.now();
    for (const p of list) if (p.owner === uid) fb.getKeys(p.oid).then(k => { codes[p.oid] = k?.mk; draw(); }, () => {});
    // a gan the manager adds, or a new number, shows here by itself
    for (const p of list) offs.push(fb.watchOrg(p.oid, o => { errs.delete('org:' + p.oid); if (o) { Object.assign(p, o); updatedAt = Date.now(); draw(); } }, () => { errs.add('org:' + p.oid); draw(); }));
    for (const p of list) offs.push(fb.watchTrips(p.oid, Date.now() - KEEP_H * 3600000, l => { trips[p.oid] = l; errs.delete('trips:' + p.oid); updatedAt = Date.now(); draw(); }, () => { errs.add('trips:' + p.oid); draw(); }));
    for (const p of list) offs.push(fb.watchLocs(p.oid, l => { locs[p.oid] = l; errs.delete('locs:' + p.oid); updatedAt = Date.now(); if (p.owner === uid && trips[p.oid]) sweep(p.oid, trips[p.oid], l); if (tab() === 'dash') draw(); }, () => { errs.add('locs:' + p.oid); draw(); }));
    for (const p of list) offs.push(fb.watchPings(p.oid, l => { pings[p.oid] = l; errs.delete('pings:' + p.oid); if (tab() === 'dash') draw(); }, () => { errs.add('pings:' + p.oid); draw(); }));
    for (const p of list) if (p.owner === uid) offs.push(fb.watchAttendance(p.oid, today, l => { atts[p.oid] = l; if (tab() === 'dash') draw(); }, () => {}));
    rep.rows = null; rep.loading = null;
    draw();
  }, () => { errs.add('places'); draw(); });
  render.off = () => offs.forEach(f => f());
  render.tick = setInterval(() => { if (!document.hidden && tab() !== 'rep') draw(); }, 60000);
}

const monthName = m => { const [y, mo] = m.split('-'); return new Date(+y, +mo - 1, 1).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' }); };
const shiftMonth = (m, d) => { const [y, mo] = m.split('-'); return monthOf(new Date(+y, +mo - 1 + d, 1).getTime()); };
const csvCell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const dayOf = ms => new Date(ms).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });
function csvDownload(list, m, withPlace = false) {
  const head = [...(withPlace ? ['מקום'] : []), 'תאריך', 'גן', 'גיל', 'גננת', 'יעד', 'ילדים שיצאו', 'ילדים שחזרו', 'אנשי צוות', 'שעת יציאה', 'שעת חזרה', 'חזרה מתוכננת', 'באיחור', 'מצב'];
  const lines = [head, ...list.map(t => [...(withPlace ? [t.place] : []), dayOf(t.start), t.grp, t.age, t.by, t.dest, t.kids, t.back ?? '', t.staff, hhmm(t.start), t.status === 'back' ? hhmm(t.at) : '', hhmm(t.r), isLate(t) ? 'כן' : 'לא', t.status === 'back' ? 'חזרו' : 'בחוץ'])];
  saveFile(`tiyulim-${m}.csv`, 'text/csv;charset=utf-8', '\ufeff' + lines.map(r => r.map(csvCell).join(',')).join('\r\n'));
}
// a month in numbers: totals, trips per gan, the usual destinations, and which weekdays they go out
function bars(rows) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<section class="rl bars">${rows.map(([l, v, sub, warn]) => `<div class="br"><b title="${esc(l)}">${esc(l)}</b><i style="--w:${Math.round(v / max * 100)}%"></i><span>${sub ?? v}${warn ? ` · <em>${warn}</em>` : ''}</span></div>`).join('')}</section>`;
}
// the officer's charts: a ring per breakdown, a column per day of the month
const C3 = { in: 'var(--ok)', out: 'var(--warn)', bad: 'var(--bad)' }, PAL = ['#0e7490', '#e06b50', '#7e63d6', '#d9538f', '#4d9a3d', '#9a8b7a'];
function ring(title, segs, big, small) {
  const on = segs.filter(s => s[1] > 0), tot = on.reduce((a, s) => a + s[1], 0), C = 2 * Math.PI * 40, gap = on.length > 1 ? 1.2 : 0;
  let off = 0;
  const arcs = on.map(([, v, c]) => { const len = v / tot * C, a = `<circle r="40" cx="50" cy="50" style="stroke:${c}" stroke-dasharray="${Math.max(0.1, len - gap).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`; off += len; return a; }).join('');
  return `<figure class="ring" role="img" aria-label="${esc(title)}: ${segs.map(([l, v]) => `${esc(l)} ${v}`).join(', ')}">
    <div class="rw"><svg viewBox="0 0 100 100" aria-hidden="true"><circle r="40" cx="50" cy="50" class="rt"/><g transform="rotate(-90 50 50)">${arcs}</g></svg><span><b>${big}</b><small>${small}</small></span></div>
    <figcaption><b>${esc(title)}</b>${segs.map(([l, v, c]) => `<span><i style="background:${c}"></i>${esc(l)}<em>${v}</em></span>`).join('')}</figcaption></figure>`;
}
// the biggest five, and the rest together
const topSegs = m => { const all = [...m].sort((a, b) => b[1] - a[1]), top = all.slice(0, all.length > 6 ? 5 : 6); if (all.length > top.length) top.push(['אחר', all.slice(top.length).reduce((a, x) => a + x[1], 0)]); return top.map(([l, v], i) => [l, v, PAL[i]]); };
const ltr = a => a ? `\u2066${a}\u2069` : '';
const tally = (list, key, val = () => 1) => { const m = new Map(); for (const t of list) { const k = key(t); m.set(k, (m.get(k) || 0) + val(t)); } return m; };
function liveRings(us, places) {
  const n = s => us.filter(u => s === 'bad' ? bad(u) : u.st === s).length;
  const pst = p => { const m = us.filter(u => u.pid === p.oid); return m.some(bad) ? 'bad' : m.some(u => u.out.length) ? 'out' : 'in'; };
  const pn = s => places.filter(p => pst(p) === s).length;
  const outs = us.flatMap(u => u.out.map(t => ({ ...t, ua: u.a }))), kids = outs.reduce((a, t) => a + (t.kids || 0), 0);
  return `<section class="rings">
    ${ring('הכיתות עכשיו', [['במעון', n('in'), C3.in], ['בטיול', n('out'), C3.out], ['דורש טיפול', n('bad'), C3.bad]], us.length, 'כיתות')}
    ${places.length > 1 ? ring('הגנים והמעונות', [['כולם בפנים', pn('in'), C3.in], ['יש קבוצה בטיול', pn('out'), C3.out], ['דורש טיפול', pn('bad'), C3.bad]], places.length, 'גנים ומעונות') : ''}
    ${ring('ילדים בחוץ לפי גיל', kids ? topSegs(tally(outs, t => ltr(t.age || t.ua) || 'בלי גיל', t => t.kids || 0)) : [['אין ילדים בחוץ', 0, 'var(--line)']], kids, 'ילדים בחוץ')}
  </section>`;
}
const WD = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
function monthCharts(list, m, selectedDay = 0) {
  if (!list.length) return '';
  const ms = list.filter(missing).length, lt = list.filter(t => !missing(t) && isLate(t)).length, op = list.filter(t => t.status === 'out' && !isLate(t)).length, ok = list.length - ms - lt - op;
  const part = h => h < 10 ? 'עד 10:00' : h < 13 ? '10:00–13:00' : 'אחרי 13:00';
  const [y, mo] = m.split('-').map(Number), nd = new Date(y, mo, 0).getDate();
  const days = Array.from({ length: nd }, (_, i) => { const l = list.filter(t => new Date(t.start).getDate() === i + 1); return { n: l.length, p: l.filter(t => missing(t) || isLate(t)).length }; });
  const max = Math.max(1, ...days.map(d => d.n));
  const staffed = list.filter(t => t.staff > 0), back = list.filter(t => t.status === 'back' && t.at > t.start);
  const ratio = staffed.length ? (staffed.reduce((a, t) => a + (t.kids || 0), 0) / staffed.reduce((a, t) => a + t.staff, 0)).toFixed(1) : '–';
  const avg = back.length ? dur(back.reduce((a, t) => a + t.at - t.start, 0) / back.length) : '–';
  const wd = tally(list, t => new Date(t.start).getDay());
  const stat = (v, l, c = '') => `<div class="stat ${c}"><b>${v}</b><span>${l}</span></div>`;
  return `<h2 class="dh2">תמונת החודש</h2>
    <section class="rings">
      ${ring('עמידה בזמנים', [['בזמן ובמלואם', ok, C3.in], ['באיחור', lt, C3.out], ['חזרו עם פחות ילדים', ms, C3.bad], ...(op ? [['עדיין בטיול', op, PAL[5]]] : [])], Math.round(ok / list.length * 100) + '%', 'בלי בעיה')}
      ${ring('טיולים לפי גיל', topSegs(tally(list, t => ltr(t.age) || 'בלי גיל')), list.length, 'טיולים')}
      ${ring('שעת היציאה', topSegs(tally(list, t => part(new Date(t.start).getHours()))), list.length, 'טיולים')}
    </section>
    <h2 class="dh2">טיולים לפי יום בחודש <small>לחיצה על יום מציגה את הטיולים שלו</small></h2>
    <section class="card cc" aria-label="טיולים לפי יום בחודש: ${days.map((d, i) => d.n ? `${i + 1} בחודש ${d.n}${d.p ? ` (${d.p} עם בעיה)` : ''}` : '').filter(Boolean).join(', ')}">
      <div class="ccb">${days.map((d, i) => `<button type="button" class="ccb-d${d.n ? '' : ' z'}${selectedDay === i + 1 ? ' on' : ''}" data-rday="${i + 1}" aria-pressed="${selectedDay === i + 1}" style="--h:${Math.round(d.n / max * 100)}%;--p:${d.n ? Math.round(d.p / d.n * 100) : 0}%" title="${i + 1}: ${d.n} טיולים${d.p ? `, ${d.p} עם בעיה` : ''}" aria-label="יום ${i + 1}: ${d.n} טיולים${d.p ? `, ${d.p} עם בעיה` : ''}"></button>`).join('')}</div>
      <div class="ccx"><span>1</span><span>${Math.ceil(nd / 2)}</span><span>${nd}</span></div>
      <div class="lgd"><span><i class="tile" style="background:var(--brand)"></i>טיולים</span><span><i class="tile late"></i>באיחור או עם פחות ילדים</span></div>
    </section>
    <section class="card sum4">${stat(ratio, 'ילדים לכל איש צוות')}${stat(avg, 'משך טיול ממוצע')}${stat(new Set(list.map(t => `${t.pid || ''}|${t.by}`)).size, 'גננות שדיווחו')}${stat(new Set(list.map(t => String(t.dest || '').trim()).filter(Boolean)).size, 'יעדים שונים')}</section>
    <h2 class="dh2">לפי יום בשבוע</h2>${bars(WD.map((l, i) => [l, wd.get(i) || 0, `${wd.get(i) || 0} טיולים`]).filter(r => r[1] || r[0] !== 'שבת'))}
    <h2 class="dh2">סיכום החודש</h2>`;
}
const REP_ISSUES = [['all', 'הכל'], ['bad', 'עם בעיה'], ['late', 'באיחור'], ['miss', 'פחות ילדים'], ['more', 'יותר ילדים']];
const repIssueOk = (k, t) => k === 'all' || (k === 'bad' ? (isLate(t) || countDiff(t)) : k === 'late' ? isLate(t) : k === 'more' ? moreKids(t) : missing(t));
function repTripsHtml(list, { withPlace = false, day = 0, issue = 'all', prefix = '' } = {}) {
  const days = [...new Set(list.map(t => new Date(t.start).getDate()))].sort((a, b) => b - a);
  const byDay = day ? list.filter(t => new Date(t.start).getDate() === day) : list;
  const shown = byDay.filter(t => repIssueOk(issue, t));
  const row = t => {
    const title = [withPlace ? t.place : '', t.grp, t.by].filter(Boolean).join(' · ');
    const aud = tripAuditTxt(t);
    return `<div class="rr ${countDiff(t) || isLate(t) ? 'bad' : ''}"><span class="rk ${t.status === 'out' ? 'away' : ''}">${countDiff(t) || isLate(t) ? I.alert : t.status === 'out' ? I.bus : I.check}</span><div><b>${esc(title)}</b><span>${esc(t.dest)} · ${t.status === 'back' ? `${t.back}/${t.kids} ילדים · ${hhmm(t.start)}–${hhmm(t.at)}` : `${t.kids} ילדים · עוד בחוץ`}${missing(t) ? ' · פחות ילדים' : ''}${moreKids(t) ? ' · יותר ילדים' : ''}${isLate(t) ? ' · באיחור' : ''}${aud ? ` · ${esc(aud)}` : ''}</span></div><time>${dayOf(t.start)}</time></div>`;
  };
  return `<h2 class="dh2">רשימת טיולים${day ? ` · יום ${day} בחודש` : ''} <small>${shown.length} מתוך ${list.length}</small></h2>
    ${list.length ? `<section class="flt">
      <div class="seg quick" role="group" aria-label="סינון לפי אירוע">${REP_ISSUES.map(([k, l]) => `<button type="button" data-rissue="${k}" class="${issue === k ? 'on' : ''}" aria-pressed="${issue === k}">${l} <small>${byDay.filter(t => repIssueOk(k, t)).length}</small></button>`).join('')}</div>
      ${days.length > 1 || day ? `<div class="sels"><select id="${prefix}day" aria-label="סינון לפי יום בחודש"><option value="0">כל הימים בחודש</option>${days.map(d => `<option value="${d}"${day === d ? ' selected' : ''}>יום ${d} בחודש</option>`).join('')}</select></div>` : ''}
      ${day ? `<button type="button" class="rep-chip" id="${prefix}dayClear">יום ${day} בחודש ✕</button>` : ''}
    </section>` : ''}
    ${shown.length ? `<section class="rl" id="${prefix}rows">${shown.map(row).join('')}</section>` : `<p class="hint" id="${prefix}rows">${list.length ? 'אין טיולים שמתאימים לסינון' : 'אין טיולים בחודש הזה'}</p>`}`;
}
function statsHtml(list, by, byTitle, top = 0) {
  const stat = (v, l, c = '') => `<div class="stat ${c}"><b>${v}</b><span>${l}</span></div>`;
  const count = (key) => { const m = new Map(); for (const t of list) { const k = key(t); if (k) { const x = m.get(k) || []; x.push(t); m.set(k, x); } } return [...m].sort((a, b) => b[1].length - a[1].length); };
  const per = count(by), dests = count(t => String(t.dest || '').trim()).slice(0, 6);
  return `<section class="card sum4">${stat(list.length, 'טיולים')}${stat(list.reduce((a, t) => a + (t.kids || 0), 0), 'ילדים יצאו')}${stat(list.filter(t => isLate(t)).length, 'חזרו באיחור', 'o')}${stat(list.filter(missing).length, 'חזרו עם פחות ילדים', 'r')}</section>
    ${per.length > 1 || (per.length && by(per[0][1][0]) !== list[0]?.by) ? `<h2 class="dh2">${byTitle}</h2>${bars((top ? per.slice(0, top) : per).map(([k, l]) => { const lt = l.filter(t => isLate(t)).length, ms = l.filter(missing).length;
      return [k, l.length, `${l.length} טיולים · ${l.reduce((a, t) => a + (t.kids || 0), 0)} ילדים`, [lt && `${lt} באיחור`, ms && `${ms} עם פחות ילדים`].filter(Boolean).join(', ')]; }))}${top && per.length > top ? `<div class="center"><button type="button" class="link" id="more">כל ה-${per.length}</button></div>` : ''}` : ''}
    ${dests.length ? `<h2 class="dh2">יעדים נפוצים</h2>${bars(dests.map(([k, l]) => [k, l.length, `${l.length} טיולים`]))}` : ''}`;
}
function histScreen() {
  let m = histScreen.m || monthOf(Date.now()), rows = null, err = false;
  if (histScreen.oid !== oid) Object.assign(histScreen, { oid, f: null });
  const f = histScreen.f ||= { g: '', q: '', day: 0, issue: 'all' };
  if (f.day == null) f.day = 0;
  if (!f.issue) f.issue = 'all';
  const draw = () => {
    const all = (rows || []).filter(t => t.status !== 'cancel').sort((a, b) => b.start - a.start);
    const gs = [...new Set([...(cfg?.g || []).map(g => g.n), ...all.map(t => t.grp), f.g].filter(Boolean))];
    const q = f.q.trim().toLowerCase();
    const list = all.filter(t => (!f.g || t.grp === f.g) && (!q || [t.grp, t.by, t.dest].join(' ').toLowerCase().includes(q)));
    redraw(() => app.innerHTML = `<div class="pg">${topbar('דוחות', esc(cfg?.gan || ''), '', '', cfg?.logo || '')}
      <div class="body">
        <div class="seg monb"><button type="button" id="prev">› הקודם</button><b class="mon">${esc(monthName(m))}</b><button type="button" id="next"${m >= monthOf(Date.now()) ? ' disabled' : ''}>הבא ‹</button></div>
        ${err ? `<div class="rep-err" role="alert"><p>לא ניתן לטעון את הדוח — אין חיבור לאינטרנט</p><button type="button" id="repRetry">לנסות שוב</button></div>` : !rows ? '<p class="hint">טוען…</p>' : `
        ${all.length > 5 || gs.length > 1 || f.q || f.g ? `<section class="flt">${inp(I.search, `<input id="hq" type="search" placeholder="חיפוש: גננת או יעד" value="${esc(f.q)}" aria-label="חיפוש">`)}
          ${gs.length > 1 || f.g ? `<div class="sels"><select id="hg" aria-label="סינון לפי גן"><option value="">כל הגנים</option>${gs.map(g => `<option${f.g === g ? ' selected' : ''}>${esc(g)}</option>`).join('')}</select></div>` : ''}</section>` : ''}
        ${statsHtml(list, t => t.grp, 'לפי גן')}
        ${repTripsHtml(list, { withPlace: false, day: f.day, issue: f.issue, prefix: '' })}
        ${list.length ? `<button class="btn soft" id="csv">${I.copy}הורדת הדוח לאקסל</button>` : ''}`}
      </div></div>${tabs('hist')}`);
    bindTabs();
    $('#prev').onclick = () => { m = histScreen.m = shiftMonth(m, -1); f.day = 0; load(); };
    $('#next').onclick = () => { m = histScreen.m = shiftMonth(m, 1); f.day = 0; load(); };
    if ($('#repRetry')) $('#repRetry').onclick = load;
    if ($('#hq')) $('#hq').oninput = e => { f.q = e.target.value; draw(); };
    if ($('#hg')) $('#hg').onchange = e => { f.g = e.target.value; f.day = 0; draw(); };
    if ($('#day')) $('#day').onchange = e => { f.day = +e.target.value || 0; draw(); };
    if ($('#dayClear')) $('#dayClear').onclick = () => { f.day = 0; draw(); };
    app.querySelectorAll('[data-rissue]').forEach(b => b.onclick = () => { f.issue = b.dataset.rissue; draw(); });
    if ($('#csv')) $('#csv').onclick = () => csvDownload(list.slice().reverse(), m);
  };
  const load = async () => {
    const want = m; rows = null; err = false; draw();
    try { const r = await fb.monthTrips(oid, want); if (want === m && screen === 'hist') { rows = r; draw(); } }
    catch { if (want === m && screen === 'hist') { err = true; draw(); } }
  };
  load();
}

async function devAutoSignIn(f) {
  if (!DEV_SLOT || !DEV_USER || f.isProd) { devBooting = false; return; }
  try {
    const mod = await import('./dev-qa-personas.js');
    if (!mod.isDevQaAllowed()) { devBooting = false; return; }
    const p = mod.getPersona(DEV_USER);
    if (!p) { devBooting = false; return; }
    if (p.kind === 'officer') {
      await f.signIn(p.email, p.password);
      setRole('viewer');
    } else if (p.kind === 'manager') {
      await f.signIn(p.email, p.password);
      const mine = await f.myOrgs().catch(() => []);
      const found = mine.find(x => x.oid === p.oid);
      if (found) LS.set('org:' + p.oid, found);
      setOrg(p.oid, 'manager');
      mtab = 'dash';
    } else if (p.kind === 'teacher') {
      store.set('pendingJ', p.oid + '.' + p.code);
      store.set('joinLink', appLink() + '#j=' + p.oid + '.' + p.code);
    }
  } catch {
    joinErr = 'משתמש הבדיקה לא נמצא בסביבת DEV. יש להריץ seed:dev ואז לרענן';
  } finally {
    devBooting = false;
  }
}

// ---------- start ----------
takeLink();
render();
fbReady.then(async f => {
  syncEnvBanner(f);
  if (DEV_SLOT && DEV_USER) await devAutoSignIn(f);
  await finishJoin();
  if (role() === 'teacher' && oid && !getTrip(oid)) await restoreOpenTrip(f, oid);
  watch(); fbFlush(); attFlush(); flushAlerts(); pushRefresh();
  if (!['home', 'trip', 'welcome'].includes(screen) || route() !== screen) render();
}, () => { devBooting = false; if (['loading', 'joining'].includes(screen)) { joinErr = 'אין חיבור לאינטרנט. מנסים שוב כשהחיבור חוזר'; render(); } });
// a link opened while the app is already open in this tab
window.addEventListener('hashchange', () => { if (takeLink()) { render(); fbReady.then(finishJoin).then(() => render(), () => {}); } else if (joinErr) render(); });
navigator.serviceWorker?.addEventListener?.('message', e => {
  if (e.data?.type === 'ganim-open' && e.data.url) {
    try { const u = new URL(e.data.url, location.href); if (takeOpenLink(u.hash)) render(); } catch { /* ignore */ }
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    fbFlush(); attFlush(); flushAlerts();
    if (geo.tid) {
      if (geo.native) {
        if (!nativeGeo()?.isTracking?.()) nativeStart(getTrip());
        else fbReady.then(f => f.authSession?.()).then(s => { if (s && geo.native && geo.tid) try { nativeGeo()?.updateAuth?.(JSON.stringify(s)); } catch {} }).catch(() => {});
      } else { awake(true); geoSend(true); }
    }
  }
});
if (!DEMO && !DEV_SLOT && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
