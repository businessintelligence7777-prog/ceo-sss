// ig-mba-saudi -> Google Sheet, through a Google Cloud service account.
// Secret: GOOGLE_SERVICE_ACCOUNT_JSON = the whole JSON key file. The sheet must be shared (Editor) with its client_email.
// GET  -> status (configured or not, the service account email). Never returns a key.
// POST -> one lead. Same columns and rules as server/google-sheet/Code.gs. No duplicate lead_id.
const PAGE = 'ig-mba-saudi';
const SPREADSHEET_ID = '12tkcedMWVVAyVlqfiA72F3VC1nLNbjKaO-DqMcZt4IE';
const SHEET = 'طلبات · ig-mba-saudi';
const TZ = 'Africa/Cairo';
const HEADERS = ['التاريخ والوقت', 'الاسم', 'الموبايل', 'واتساب', 'المسمى الوظيفي', 'سنوات الخبرة',
  'جه منين', 'الحملة', 'الإعلان', 'رقم الطلب', 'الحالة', 'المسؤول', 'ملاحظات', 'الإيميل'];
const EXPERIENCE: Record<string, string> = { lt5: 'أقل من 5', '5-10': '5–10', '10-15': '10–15', gt15: 'أكثر من 15' };
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info',
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

type Key = { client_email: string; private_key: string; secret: string };
function findKey(): Key | null {
  const env = Deno.env.toObject();
  const names = ['GOOGLE_SERVICE_ACCOUNT_JSON', ...Object.keys(env).filter((k) => k !== 'GOOGLE_SERVICE_ACCOUNT_JSON')];
  for (const k of names) {
    const v = env[k];
    if (!v || v.indexOf('private_key') < 0) continue;
    try {
      const j = JSON.parse(v);
      if (j.client_email && j.private_key) return { client_email: j.client_email, private_key: j.private_key, secret: k };
    } catch (_) { /* not JSON */ }
  }
  return null;
}

const b64url = (b: Uint8Array | string) => {
  const bytes = typeof b === 'string' ? new TextEncoder().encode(b) : b;
  let s = ''; bytes.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
let cached: { token: string; exp: number } | null = null;
let emailHeaderOk = false;
async function accessToken(key: Key): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;
  const pem = key.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const ck = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }));
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', ck, new TextEncoder().encode(head + '.' + claim)));
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + claim + '.' + b64url(sig) }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error('google auth failed: ' + (j.error_description || j.error || r.status));
  cached = { token: j.access_token, exp: now + (j.expires_in || 3600) };
  return j.access_token;
}

async function sheets(token: string, path: string, init: RequestInit = {}) {
  const r = await fetch('https://sheets.googleapis.com/v4/spreadsheets/' + SPREADSHEET_ID + path, {
    ...init, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, body: j as any };
}
const range = (a1: string) => encodeURIComponent("'" + SHEET + "'!" + a1);

// Same text rules as the Apps Script. Values are written RAW, so nothing is ever read as a formula.
const clean = (v: unknown) => (v == null ? '' : String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300));
function localPhone(p: string) {
  let d = p.replace(/\D/g, '');
  if (d.startsWith('966')) d = d.slice(3);
  if (!d.startsWith('0')) d = '0' + d;
  return d.length === 10 ? d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6) : d;
}
function waLink(p: string) {
  let d = p.replace(/\D/g, '');
  if (d.startsWith('0')) d = '966' + d.slice(1);
  if (!d.startsWith('966')) d = '966' + d;
  return 'https://wa.me/' + d;
}
function source(b: Record<string, string>) {
  if (b.utm_source) return b.utm_source;
  const m = String(b.page_referrer || '').match(/^https?:\/\/([^\/?#]+)/i);
  return m ? m[1].replace(/^www\./, '') : 'مباشر';
}
function cairoNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} · ${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}

// WhatsApp cell (D): plain text with a link (no formula, so no locale issues)
async function waCell(token: string, sheetId: number, rowNo: number, phone: string) {
  await sheets(token, ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ updateCells: {
    range: { sheetId, startRowIndex: rowNo - 1, endRowIndex: rowNo, startColumnIndex: 3, endColumnIndex: 4 },
    rows: [{ values: [{ userEnteredValue: { stringValue: 'فتح واتساب' }, textFormatRuns: [{ startIndex: 0, format: { link: { uri: waLink(phone) } } }] }] }],
    fields: 'userEnteredValue,textFormatRuns',
  } }] }) });
}

async function readBody(req: Request): Promise<Record<string, string>> {
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('multipart/form-data')) {
    const f = await req.formData(); const o: Record<string, string> = {};
    f.forEach((v, k) => { if (typeof v === 'string') o[k] = v; }); return o;
  }
  const raw = await req.text();
  if (raw.trim().startsWith('{')) { try { return JSON.parse(raw); } catch (_) { return {}; } }
  return Object.fromEntries(new URLSearchParams(raw));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const key = findKey();
  if (req.method === 'GET') {
    return json({ ok: true, page: PAGE, sheet: SHEET, configured: !!key, service_account: key ? key.client_email : null, secret_name: key ? key.secret : null });
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'method not allowed' }, 405);
  if (!key) return json({ ok: false, error: 'not configured' }, 503);

  const b = await readBody(req);
  if (String(b.page || '') !== PAGE) return json({ ok: false, rejected: true, error: 'wrong page for this sheet' }, 400);
  const name = clean(b.name), phone = String(b.phone || '').replace(/[^\d+]/g, '');
  if (!name || !phone) return json({ ok: false, rejected: true, error: 'name and phone are required' }, 400);
  let leadId = String(b.lead_id || '').toLowerCase();
  if (!/^[0-9a-f-]{36}$/.test(leadId)) leadId = crypto.randomUUID();

  try {
    const token = await accessToken(key);
    // the tab exists? create it with headers if not
    let ids = await sheets(token, '/values/' + range('J2:J'));
    if (ids.status === 400) {
      await sheets(token, ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ addSheet: { properties: { title: SHEET, rightToLeft: true, gridProperties: { frozenRowCount: 1 } } } }] }) });
      await sheets(token, '/values/' + range('A1:N1') + '?valueInputOption=RAW', { method: 'PUT', body: JSON.stringify({ values: [HEADERS] }) });
      ids = await sheets(token, '/values/' + range('J2:J'));
    }
    if (ids.status !== 200) return json({ ok: false, error: 'sheet read failed', status: ids.status, detail: ids.body?.error?.message }, 502);
    // email column (N) was added later: write its header once if the tab has none
    if (!emailHeaderOk) {
      const h = await sheets(token, '/values/' + range('N1'));
      if (h.status === 200 && !(h.body.values && h.body.values[0] && h.body.values[0][0])) {
        await sheets(token, '/values/' + range('N1') + '?valueInputOption=RAW', { method: 'PUT', body: JSON.stringify({ values: [['الإيميل']] }) });
      }
      if (h.status === 200) emailHeaderOk = true;
    }
    const seen = ((ids.body.values || []) as string[][]).some((r) => (r[0] || '').toLowerCase() === leadId);
    if (seen) return json({ ok: true, lead_id: leadId, duplicate: true });

    const row = [cairoNow(), name, localPhone(phone), '', clean(b.job_title), EXPERIENCE[b.experience] || clean(b.experience),
      clean(source(b)), clean(b.utm_campaign), clean(b.utm_content), leadId, 'جديد', '', '', clean(b.email).slice(0, 200)];
    // Next row = after the last row that has anything in A:AA (never writes over an existing row).
    // Written at an exact A:N range: no "append", whose table detection once drifted to column N.
    const colA = await sheets(token, '/values/' + range('A1:AA'));
    const rowNo = ((colA.body.values || []) as string[][]).length + 1;
    const meta = await sheets(token, '?fields=sheets.properties(sheetId,title,gridProperties)');
    const props = (meta.body.sheets || []).map((x: any) => x.properties).find((x: any) => x.title === SHEET);
    if (props && rowNo > (props.gridProperties?.rowCount || 0)) {
      await sheets(token, ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: [{ appendDimension: { sheetId: props.sheetId, dimension: 'ROWS', length: 500 } }] }) });
    }
    const add = await sheets(token, '/values/' + range('A' + rowNo + ':N' + rowNo) + '?valueInputOption=RAW',
      { method: 'PUT', body: JSON.stringify({ values: [row] }) });
    if (add.status !== 200) return json({ ok: false, error: 'sheet write failed', status: add.status, detail: add.body?.error?.message }, 502);
    if (props) await waCell(token, props.sheetId, rowNo, phone);
    return json({ ok: true, lead_id: leadId, duplicate: false });
  } catch (e) {
    return json({ ok: false, error: String((e as Error).message || e) }, 502);
  }
});
