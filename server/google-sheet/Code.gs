/**
 * Innovation Gate · MBA Saudi landing page -> Google Sheet for sales.
 * Paste this whole file into a NEW project at script.google.com (standalone, so it never clashes with other pages' scripts).
 * Run setup() once, then Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * The page sends each lead here directly (not through the database).
 */
var PAGE = 'ig-mba-saudi';   // this sheet takes leads from this page only
var SHEET_NAME = 'طلبات · ig-mba-saudi';
var SPREADSHEET_ID = '12tkcedMWVVAyVlqfiA72F3VC1nLNbjKaO-DqMcZt4IE'; // standalone script: works even if the sheet already has another page's script
var TZ = 'Africa/Cairo';
var HEADERS = ['التاريخ والوقت', 'الاسم', 'الموبايل', 'واتساب', 'المسمى الوظيفي', 'سنوات الخبرة',
  'جه منين', 'الحملة', 'الإعلان', 'رقم الطلب', 'الحالة', 'المسؤول', 'ملاحظات', 'الإيميل'];
var COL = { date: 1, name: 2, phone: 3, wa: 4, job: 5, exp: 6, source: 7, campaign: 8, ad: 9, leadId: 10, status: 11, owner: 12, notes: 13, email: 14 };
var STATUSES = ['جديد', 'اتكلمنا', 'ماردش', 'عرض متحدد', 'اتباع', 'مش مهتم'];
var EXPERIENCE = { lt5: 'أقل من 5', '5-10': '5–10', '10-15': '10–15', gt15: 'أكثر من 15' };

function sheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) setupSheet_(sh);
  return sh;
}

function setup() { setupSheet_(sheet_()); }

function setupSheet_(sh) {
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#1B3563').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  sh.setRightToLeft(true);
  // text columns: date, phone, lead id (keeps the leading zero and the exact format)
  [COL.date, COL.phone, COL.leadId].forEach(function (c) { sh.getRange(2, c, sh.getMaxRows() - 1, 1).setNumberFormat('@'); });
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build();
  sh.getRange(2, COL.status, sh.getMaxRows() - 1, 1).setDataValidation(rule);
}

// Anything starting with = + - @ is written as text, never as a formula.
function safe_(v) {
  var s = v == null ? '' : String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

// +9665XXXXXXXX -> 055 123 4567 (text, keeps the zero)
function localPhone_(p) {
  var d = String(p || '').replace(/\D/g, '');
  if (d.indexOf('966') === 0) d = d.slice(3);
  if (d.charAt(0) !== '0') d = '0' + d;
  return d.length === 10 ? d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6) : d;
}
function waLink_(p) {
  var d = String(p || '').replace(/\D/g, '');
  if (d.charAt(0) === '0') d = '966' + d.slice(1);
  if (d.indexOf('966') !== 0) d = '966' + d;
  return 'https://wa.me/' + d;
}
function source_(b) {
  if (b.utm_source) return b.utm_source;
  if (b.page_referrer) { var m = String(b.page_referrer).match(/^https?:\/\/([^\/?#]+)/i); if (m) return m[1].replace(/^www\./, ''); }
  return 'مباشر';
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  var b = {};
  try {
    var raw = e && e.postData && e.postData.contents;
    if (raw && raw.trim().charAt(0) === '{') b = JSON.parse(raw); else b = (e && e.parameter) || {};
  } catch (err) { b = (e && e.parameter) || {}; }

  if (String(b.page || '') !== PAGE) return out_({ ok: false, rejected: true, error: 'wrong page for this sheet' });
  var name = safe_(b.name), phone = String(b.phone || '').replace(/[^\d+]/g, '');
  if (!name || !phone) return out_({ ok: false, rejected: true, error: 'name and phone are required' });
  var leadId = String(b.lead_id || '').toLowerCase();
  if (!/^[0-9a-f-]{36}$/.test(leadId)) leadId = Utilities.getUuid();

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = sheet_();
    var last = sh.getLastRow();
    if (last > 1) {
      var found = sh.getRange(2, COL.leadId, last - 1, 1).createTextFinder(leadId).matchEntireCell(true).findNext();
      if (found) return out_({ ok: true, lead_id: leadId, duplicate: true });
    }
    var row = [];
    row[COL.date - 1] = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd · HH:mm');
    row[COL.name - 1] = name;
    row[COL.phone - 1] = localPhone_(phone);
    row[COL.wa - 1] = '';
    row[COL.job - 1] = safe_(b.job_title);
    row[COL.exp - 1] = EXPERIENCE[b.experience] || safe_(b.experience);
    row[COL.source - 1] = safe_(source_(b));
    row[COL.campaign - 1] = safe_(b.utm_campaign);
    row[COL.ad - 1] = safe_(b.utm_content);
    row[COL.leadId - 1] = leadId;
    row[COL.status - 1] = 'جديد';
    row[COL.owner - 1] = '';
    row[COL.notes - 1] = '';
    row[COL.email - 1] = safe_(b.email);
    var r = last + 1;
    if (r > sh.getMaxRows()) { sh.insertRowsAfter(sh.getMaxRows(), 500); setupSheet_(sh); }
    sh.getRange(r, 1, 1, HEADERS.length).setNumberFormat('@').setValues([row]);
    sh.getRange(r, COL.wa).setRichTextValue(
      SpreadsheetApp.newRichTextValue().setText('فتح واتساب').setLinkUrl(waLink_(phone)).build());
    SpreadsheetApp.flush();
    return out_({ ok: true, lead_id: leadId, duplicate: false });
  } finally {
    lock.releaseLock();
  }
}

// Opening the Web app URL in a browser shows this: a quick way to check the deployment is public.
function doGet() { return out_({ ok: true, page: PAGE, sheet: SHEET_NAME }); }
