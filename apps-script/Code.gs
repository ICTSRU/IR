/**
 * =====================================================================
 *  نموذج تقرير حادثة تقنية معلومات — ICTD — Google Apps Script Web App
 *  v3.0 — مبني من الصفر على البيانات الفعلية الموجودة مسبقًا
 *  مبني على SRU Secure Access Kit v1.4
 *  الدخول: حسابات Google الجامعية (@sr.edu.sa) + قائمة مصرّح لهم فقط
 * ---------------------------------------------------------------------
 *  الملفات:  Code.gs · Index.html · Logos.html · Denied.html
 *  النشر:    Deploy ▸ New deployment ▸ Web app
 *            Execute as: Me  ·  Who has access: Anyone within Sulaiman Al Rajhi University
 *
 *  مهم جدًا: هذا الإصدار يرتبط مباشرة بالورقة الموجودة فعليًا
 *  "Form responses 1" داخل جدول "سجل تقارير الحوادث - ICTD"،
 *  بنفس ترتيب الأعمدة الحالي تمامًا (23 عمودًا)، ولا يُنشئ ورقة
 *  جديدة ولا يُعدّل أي صف من الـ 19 صفًا التاريخية الموجودة فيها.
 *  أي تقرير جديد يُضاف كصف جديد في نهاية نفس الورقة.
 * =====================================================================
 */

/* ▼▼▼ CONFIG ▼▼▼ */
const APP_NAME       = 'نموذج تقرير حادثة تقنية معلومات';
const APP_NAME_EN    = 'IT Incident Report';
const APP_VERSION    = '4.6';
const ALLOWED_DOMAIN = 'sr.edu.sa';
const FAVICON_URL    = 'https://ictsru.github.io/IR/assets/itoc-logo.png';

/* سجل الدخول */
const LOG_ENABLED        = true;
const LOG_SPREADSHEET_ID = '1NCehfLQXMEzvgSKB8A2Oebtna_zVYwwZvsSFg3sUrmk';
const SHEET_LOG          = 'AccessLog';
const LOG_TIMEZONE       = 'Asia/Riyadh';
const LOG_DEDUP_MINUTES  = 30;
const LOG_RETENTION_DAYS = 180;

/* قائمة الدخول */
const ACCESS_MODE           = 'LIST';
const ACCESS_SPREADSHEET_ID = '1NCehfLQXMEzvgSKB8A2Oebtna_zVYwwZvsSFg3sUrmk';
const SHEET_ACCESS          = 'AllowedUsers';
const OWNER_EMAILS          = ['m.elmahdy@sr.edu.sa'];

const DEFAULT_ALLOWED = [
  ['nabounar@sr.edu.sa',    'Nasser Abounar', 'admin', 'CIO'],
  ['m.elmahdy@sr.edu.sa',   'Mohamed ElMahdy', 'admin', 'Owner — IT Operations Manager'],
  ['n.nawaz@sr.edu.sa',     '', 'user', ''],
  ['m.omar@sr.edu.sa',      '', 'user', ''],
  ['m.saleh@sr.edu.sa',     '', 'user', ''],
  ['a.alrowedan@sr.edu.sa', '', 'user', ''],
  ['n.alrashidi@sr.edu.sa', '', 'user', ''],
  ['a.alawaji@sr.edu.sa',   '', 'user', ''],
  ['a.alaqeel@sr.edu.sa',   '', 'user', ''],
  ['a.alolayan@sr.edu.sa',  '', 'user', ''],
  ['s.albusayli@sr.edu.sa', '', 'user', ''],
  ['i.almutairi@sr.edu.sa', '', 'user', ''],
  ['a.elnadi@sr.edu.sa',    '', 'user', '']
];
const ACCESS_CACHE_SECONDS = 120;

/* ------------------------- التقارير (البيانات الفعلية) ------------------------- */
// نفس الجدول ونفس الورقة الموجودة فعليًا — لا يُنشئ أي منهما إن كانا موجودين
const REPORTS_SPREADSHEET_ID = '1NCehfLQXMEzvgSKB8A2Oebtna_zVYwwZvsSFg3sUrmk';
const SHEET_REPORTS = 'Untitled';
const REPORTS_MAX_LIST = 500;
const FORM_VERSION = '1.7'; // استمرارًا لتسلسل "إصدار النموذج" الحالي في البيانات (آخر قيمة كانت 1.6)

// مجلد المرفقات في Drive (كما في الإصدارات السابقة لهذا النظام)
const ATTACHMENTS_ROOT_FOLDER = 'مرفقات تقارير الحوادث - ICTD';
/* ▲▲▲ CONFIG ▲▲▲ */

const LOG_HEADERS = ['timestamp', 'date', 'time', 'day', 'email', 'result', 'version'];
const DAYS_AR_    = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

// ترتيب الأعمدة الفعلي في الورقة — يجب ألا يتغيّر هذا الترتيب أبدًا
const REPORT_COLS = [
  'timestamp',          // الطابع الزمني
  'title',               // عنوان الحادثة
  'incidentId',          // رقم الحادثة المرجعي
  'department',          // الإدارة / القسم
  'incidentDate',        // تاريخ الحادثة
  'incidentTime',        // وقت الحادثة
  'location',            // الموقع / النظام المتأثر
  'category',            // التصنيف
  'severity',            // مستوى الخطورة
  'reporterName',        // مقدّم البلاغ
  'reporterTitle',       // المسمى الوظيفي
  'reporterContact',     // وسيلة التواصل
  'reportDate',          // تاريخ التقرير
  'description',         // وصف الحادثة
  'actionsTaken',        // الإجراءات الفورية المتخذة
  'rootCause',           // السبب الجذري
  'impact',              // تقييم الأثر
  'recommendations',     // التوصيات / الإجراءات التصحيحية
  'preparedBy',          // أُعد بواسطة
  'approvedBy',          // روجع بواسطة
  'attachmentCount',     // عدد المرفقات
  'attachmentNames',     // أسماء المرفقات
  'formVersion',         // إصدار النموذج
  'extraSections',       // مقاطع إضافية (JSON: [{title, content}]) — عمود يُضاف تلقائيًا
  'photos',              // صور التقرير مع تعليقاتها (JSON: [{id, caption}]) — عمود يُضاف تلقائيًا
  'restoreDate',         // تاريخ رجوع الخدمة — عمود يُضاف تلقائيًا
  'restoreTime',         // وقت رجوع الخدمة — عمود يُضاف تلقائيًا
  'totalDuration'        // إجمالي الوقت المستغرق (يُحسب تلقائيًا) — عمود يُضاف تلقائيًا
];
const TEXT_COLS = ['incidentTime', 'restoreDate', 'restoreTime']; // تُحفظ كنص كي لا يحوّلها Sheets إلى تاريخ/وقت

/* ----------------------------- Web app ------------------------------ */

function doGet(e) {
  const email = currentEmail_();
  const status = accessStatus_(email);
  if (status !== 'ok') {
    logAccess_(email || '(unknown)', status === 'list' ? 'not-listed' : 'denied');
    const d = HtmlService.createTemplateFromFile('Denied');
    d.appName = APP_NAME; d.appNameEn = APP_NAME_EN;
    d.userEmail = email || '';
    d.reason = status;
    return d.evaluate().setTitle(APP_NAME + ' | غير مصرح')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  logAccess_(email, 'granted');

  const page = (e && e.parameter && e.parameter.page) || '';
  const role = roleOf_(email);
  if (page === 'users' && role !== 'admin') {
    const d = HtmlService.createTemplateFromFile('Denied');
    d.appName = APP_NAME; d.appNameEn = APP_NAME_EN; d.userEmail = email; d.reason = 'role';
    return d.evaluate().setTitle(APP_NAME + ' | غير مصرح');
  }
  const t = HtmlService.createTemplateFromFile(page === 'reports' ? 'Reports' : page === 'users' ? 'Users' : 'Index');
  t.role      = role;
  t.baseUrl   = ScriptApp.getService().getUrl();
  t.appName   = APP_NAME;
  t.appNameEn = APP_NAME_EN;
  t.version   = APP_VERSION;
  t.userEmail = email;
  const out = t.evaluate().setTitle(APP_NAME_EN + ' | ' + APP_NAME)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  if (FAVICON_URL) out.setFaviconUrl(FAVICON_URL);
  return out;
}

/* ------------------- استدعاءات الصفحة (Reports) ----------------------- */
/*  كل دالة تُستدعى عبر google.script.run يجب أن تبدأ بـ requireSruUser_()  */

/**
 * يحفظ تقريرًا جديدًا (rowNumber=0) أو يُحدّث صفًا موجودًا (rowNumber>0).
 * files: [{name, mimeType, base64}] اختياري — عند التحديث بلا ملفات جديدة
 * تبقى بيانات المرفقات القديمة كما هي دون تغيير.
 * يعيد {ok, id, row}.
 */
function saveReport(data, files, rowNumber) {
  const email = requireRole_(['admin', 'editor']);
  data = data || {};
  files = files || [];
  rowNumber = Number(rowNumber) || 0;
  const sh = reportsSheet_();

  let incidentId = String(data.incidentId || '').trim();
  let timestamp = new Date();
  let attachmentCount = 0;
  let attachmentNames = '';
  let storedPhotos = [];

  if (rowNumber > 0) {
    // تحديث: حافظ على الطابع الزمني الأصلي وبيانات المرفقات إن لم تُرفع ملفات جديدة
    const existing = sh.getRange(rowNumber, 1, 1, REPORT_COLS.length).getValues()[0];
    timestamp = existing[0] instanceof Date ? existing[0] : new Date();
    attachmentCount = existing[REPORT_COLS.indexOf('attachmentCount')] || 0;
    attachmentNames = existing[REPORT_COLS.indexOf('attachmentNames')] || '';
    if (!incidentId) incidentId = existing[REPORT_COLS.indexOf('incidentId')] || '';
    storedPhotos = parsePhotos_(existing[REPORT_COLS.indexOf('photos')]);
  }

  if (!incidentId) {
    incidentId = generateIncidentId_(sh);
  }

  let uploadedLinks = null;
  if (files.length) {
    const uploaded = uploadAttachments_(incidentId, files);
    attachmentCount = uploaded.length;
    attachmentNames = uploaded.map(f => f.name).join(', ');
    uploadedLinks = uploaded; // [{name, url}]
  }

  const photosJson = Array.isArray(data.photos)
    ? JSON.stringify(savePhotos_(incidentId, data.photos, storedPhotos))
    : JSON.stringify(storedPhotos);

  const rowObj = Object.assign({}, data, {
    photos: photosJson,
    timestamp: timestamp,
    incidentId: incidentId,
    attachmentCount: attachmentCount,
    attachmentNames: attachmentNames,
    formVersion: FORM_VERSION,
    extraSections: JSON.stringify(cleanExtra_(data.extraSections)),
    incidentTime: normTime_(data.incidentTime),
    restoreTime: normTime_(data.restoreTime),
    restoreDate: String(data.restoreDate || '').trim(),
    totalDuration: calcDuration_(data.incidentDate, data.incidentTime, data.restoreDate, data.restoreTime)
  });
  const row = REPORT_COLS.map(key => rowObj[key] !== undefined ? rowObj[key] : '');

  let targetRow;
  targetRow = rowNumber > 0 ? rowNumber : sh.getLastRow() + 1;
  TEXT_COLS.forEach(k => sh.getRange(targetRow, REPORT_COLS.indexOf(k) + 1).setNumberFormat('@'));
  sh.getRange(targetRow, 1, 1, REPORT_COLS.length).setValues([row]);

  const result = { ok: true, id: incidentId, row: targetRow };
  if (uploadedLinks) {
    result.attachmentNames = uploadedLinks.map(f => f.name);
    result.attachmentLinks = uploadedLinks.map(f => f.url);
  } else if (attachmentNames) {
    result.attachmentNames = attachmentNames.split(',').map(s => s.trim()).filter(Boolean);
  }
  return result;
}

/** يعيد قائمة مختصرة لكل التقارير (الأحدث أولًا) للقائمة المنسدلة. */
function listReports() {
  requireSruUser_();
  const sh = reportsSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const n = last - 1;
  const values = sh.getRange(2, 1, n, REPORT_COLS.length).getValues();
  const items = [];
  for (let i = 0; i < values.length; i++) {
    const r = values[i];
    const rowNum = i + 2;
    if (!r[REPORT_COLS.indexOf('title')]) continue; // صف فارغ
    items.push({
      row: rowNum,
      id: r[REPORT_COLS.indexOf('incidentId')] || '',
      title: r[REPORT_COLS.indexOf('title')] || '',
      incidentDate: formatMaybeDate_(r[REPORT_COLS.indexOf('incidentDate')]),
      severity: r[REPORT_COLS.indexOf('severity')] || '',
      timestamp: r[REPORT_COLS.indexOf('timestamp')] instanceof Date
        ? r[REPORT_COLS.indexOf('timestamp')].toISOString() : ''
    });
  }
  items.reverse(); // الأحدث أولًا
  return items.slice(0, REPORTS_MAX_LIST);
}

/** يعيد كل التقارير كاملة (الأحدث أولًا) لصفحة الاطلاع والطباعة. */
function listAllReports() {
  requireSruUser_();
  const sh = reportsSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const rngAll = sh.getRange(2, 1, last - 1, REPORT_COLS.length);
  const values = rngAll.getValues();
  const dispAll = rngAll.getDisplayValues();
  const out = [];
  for (let i = 0; i < values.length; i++) {
    const r = values[i];
    if (!r[REPORT_COLS.indexOf('title')]) continue;
    const obj = { row: i + 2 };
    REPORT_COLS.forEach((key, idx) => {
      let v = r[idx];
      if (key.indexOf('Time') !== -1 && TEXT_COLS.indexOf(key) !== -1) { obj[key] = normTime_(dispAll[i][idx]); return; }
      if (v instanceof Date) v = key === 'timestamp' ? Utilities.formatDate(v, LOG_TIMEZONE, 'yyyy-MM-dd HH:mm') : formatMaybeDate_(v);
      obj[key] = (v === null || v === undefined) ? '' : String(v);
    });
    out.push(obj);
  }
  out.reverse();
  return out.slice(0, REPORTS_MAX_LIST);
}

/** يعيد بيانات تقرير كاملة برقم صفه في الورقة. */
function getReport(rowNumber) {
  requireSruUser_();
  rowNumber = Number(rowNumber);
  if (!rowNumber || rowNumber < 2) return null;
  const sh = reportsSheet_();
  if (rowNumber > sh.getLastRow()) return null;
  const rng = sh.getRange(rowNumber, 1, 1, REPORT_COLS.length);
  const values = rng.getValues()[0];
  const disp = rng.getDisplayValues()[0];
  const obj = { row: rowNumber };
  REPORT_COLS.forEach((key, idx) => {
    let v = values[idx];
    if (TEXT_COLS.indexOf(key) !== -1 && key.indexOf('Time') !== -1) { obj[key] = normTime_(disp[idx]); return; }
    if (v instanceof Date) {
      v = key === 'timestamp' ? v.toISOString() : formatMaybeDate_(v);
    }
    obj[key] = v;
  });

  // تحويل أسماء المرفقات المخزنة (نص مفصول بفواصل) إلى قائمة
  const namesRaw = String(obj.attachmentNames || '');
  obj.attachmentNames = namesRaw ? namesRaw.split(',').map(s => s.trim()).filter(Boolean) : [];

  obj.extraSections = parseExtra_(obj.extraSections);
  obj.photos = parsePhotos_(obj.photos);

  // روابط Drive لملفات المرفقات (مرتّبة لتطابق attachmentNames)
  obj.attachmentLinks = obj.attachmentNames.map(() => '');
  try {
    if (obj.attachmentNames.length) {
      const byName = {};
      findAttachmentFiles_(obj.incidentId, obj.attachmentNames).forEach(f => { byName[f.getName()] = f.getUrl(); });
      obj.attachmentLinks = obj.attachmentNames.map(n => byName[n] || '');
    }
  } catch (e) { /* تجاهل أي خطأ في البحث عن المرفقات */ }

  return obj;
}

/* ------------------------- صور المرفقات والشعارات ------------------------- */

/** ملفات مرفقات تقرير: من مجلد الحادثة، وإلا بالبحث عن الأسماء داخل المجلد الجذري (للتقارير القديمة). */
function findAttachmentFiles_(incidentId, names) {
  const files = [];
  try {
    const root = getOrCreateRootAttachmentsFolder_();
    const folder = incidentId ? findIncidentFolder_(incidentId, root) : null;
    if (folder) {
      const it = folder.getFiles();
      while (it.hasNext()) files.push(it.next());
      return files;
    }
    names = (names || []).filter(Boolean);
    if (!names.length) return files;
    const found = {};
    names.forEach(nm => { const it = root.getFilesByName(nm); if (it.hasNext()) found[nm] = it.next(); });
    const folders = root.getFolders();
    let n = 0;
    while (folders.hasNext() && n < 500) {
      const f = folders.next(); n++;
      names.forEach(nm => {
        if (found[nm]) return;
        const it = f.getFilesByName(nm);
        if (it.hasNext()) found[nm] = it.next();
      });
      if (names.every(nm => found[nm])) break;
    }
    names.forEach(nm => { if (found[nm]) files.push(found[nm]); });
  } catch (e) { console.error('findAttachmentFiles_: ' + e); }
  return files;
}

function namesList_(v) {
  if (Array.isArray(v)) return v.map(s => String(s).trim()).filter(Boolean);
  return String(v || '').split(',').map(s => s.trim()).filter(Boolean);
}

/** مرفقات تقرير محفوظ (صور بمحتواها + روابط Drive) للعرض داخل الصفحة والمستندات. */
function getAttachmentImages(rowNumber) {
  requireSruUser_();
  const r = getReport(Number(rowNumber));
  if (!r) return [];
  return getAttachmentImages_(r.incidentId, 10, r.attachmentNames, r.photos);
}

function getAttachmentImages_(incidentId, maxCount, names, photos) {
  const out = [];
  const skip = {}; parsePhotos_(photos).forEach(p => { skip[p.id] = true; });
  try {
    const files = findAttachmentFiles_(incidentId, namesList_(names));
    for (let i = 0; i < files.length && out.length < (maxCount || 10); i++) {
      const f = files[i];
      if (skip[f.getId()]) continue; // صور مقطع «الصور» لا تتكرر في المرفقات
      const mime = f.getMimeType() || '';
      if (mime.indexOf('image/') !== 0) continue;
      let blob;
      if (f.getSize() > 2500000) {
        blob = f.getThumbnail(); // الصور الكبيرة: نسخة مصغّرة لتفادي تضخّم الملف
        if (!blob) continue;
      } else {
        blob = f.getBlob();
      }
      out.push({ name: f.getName(), mime: blob.getContentType() || mime, base64: Utilities.base64Encode(blob.getBytes()), url: f.getUrl() });
    }
  } catch (e) { console.error('getAttachmentImages_: ' + e); }
  return out;
}

/** شعارات SRU و ICTD (data URI) من Logos.html. */
function getLogos_() {
  const res = {};
  try {
    const txt = HtmlService.createHtmlOutputFromFile('Logos').getContent();
    const re = /(sru|ictd)\s*:\s*"(data:image\/[a-z]+;base64,[^"]+)"/g;
    let m;
    while ((m = re.exec(txt)) !== null) res[m[1]] = m[2];
  } catch (e) { console.error('getLogos_: ' + e); }
  return res;
}

/* ------------------------- تصدير PDF من الخادم ------------------------- */

/** يعيد PDF (base64) لتقرير واحد (rowNumber) أو لكل التقارير (rowNumber = 0). */
function exportReportsPdf(rowNumber) {
  requireSruUser_();
  const o = buildReportPdf_(rowNumber);
  return { name: o.name, base64: Utilities.base64Encode(o.blob.getBytes()) };
}

function buildReportPdf_(rowNumber) {
  rowNumber = Number(rowNumber) || 0;
  let items;
  if (rowNumber > 0) {
    const r = getReport(rowNumber);
    items = r ? [r] : [];
  } else {
    items = listAllReports();
  }
  if (!items.length) throw new Error('لا توجد تقارير للتصدير.');
  const perReport = rowNumber > 0 ? 10 : 3;
  items.forEach(d => { d._images = getAttachmentImages_(d.incidentId, perReport, d.attachmentNames, d.photos); d._photos = getPhotos_(d.photos, rowNumber > 0 ? PHOTO_MAX : 6); });
  const html = buildPdfHtml_(items);
  const blob = Utilities.newBlob(html, 'text/html', 'report.html').getAs('application/pdf');
  const name = rowNumber > 0
    ? 'تقرير_حادثة_' + (items[0].incidentId || ('صف' + rowNumber)) + '.pdf'
    : 'سجل_تقارير_الحوادث.pdf';
  blob.setName(name);
  return { name: name, blob: blob };
}

/* --------------------------- إرسال التقرير بالبريد --------------------------- */
const EMAIL_ALLOWED_DOMAINS = ['sr.edu.sa'];   // اتركها [] للسماح بأي نطاق
const EMAIL_MAX_RECIPIENTS  = 10;

function parseRecipients_(s) {
  const list = String(s || '').split(/[,;\s\n،؛]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
  const seen = {}; const out = [];
  list.forEach(e => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Error('بريد غير صالح: ' + e);
    if (EMAIL_ALLOWED_DOMAINS.length && EMAIL_ALLOWED_DOMAINS.indexOf(e.split('@')[1]) === -1)
      throw new Error('الإرسال مسموح فقط إلى نطاقات: ' + EMAIL_ALLOWED_DOMAINS.join(', ') + ' — ' + e);
    if (!seen[e]) { seen[e] = 1; out.push(e); }
  });
  return out;
}

/** opts: {row, to, cc, subject, message, includePdf, word:{name, base64}} */
function emailReport(opts) {
  const me = requireSruUser_();
  opts = opts || {};
  const to = parseRecipients_(opts.to), cc = parseRecipients_(opts.cc);
  if (!to.length) throw new Error('أدخل بريد مستلم واحدًا على الأقل');
  if (to.length + cc.length > EMAIL_MAX_RECIPIENTS) throw new Error('الحد الأقصى ' + EMAIL_MAX_RECIPIENTS + ' مستلمين');
  const row = Number(opts.row) || 0;
  const attachments = [];
  let r = null;
  if (row > 0) { r = getReport(row); if (!r) throw new Error('التقرير غير موجود'); }
  if (opts.includePdf) {
    if (!row) throw new Error('احفظ التقرير أولًا لإرفاق PDF');
    attachments.push(buildReportPdf_(row).blob);
  }
  if (opts.word && opts.word.base64) {
    const nm = String(opts.word.name || 'تقرير_حادثة.docx').replace(/[\\/:*?"<>|]+/g, '_');
    attachments.push(Utilities.newBlob(Utilities.base64Decode(opts.word.base64), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', nm));
  }
  if (!attachments.length) throw new Error('اختر مرفقًا واحدًا على الأقل (PDF أو Word)');
  const subject = String(opts.subject || '').trim().slice(0, 200) || ('تقرير حادثة تقنية معلومات' + (r ? ' — ' + (r.incidentId || '') : ''));
  const msg = String(opts.message || '').trim().slice(0, 3000);
  const esc = pdfEsc_;
  const html = '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:14px;line-height:1.9;color:#241436;text-align:right;">' +
    (msg ? '<p>' + esc(msg).replace(/\n/g, '<br>') + '</p>' : '<p>السلام عليكم ورحمة الله وبركاته،<br>مرفق تقرير الحادثة التقنية للاطلاع.</p>') +
    (r ? '<table dir="rtl" style="border-collapse:collapse;margin:8px 0;"><tr><td style="padding:3px 10px;background:#f0ebf8;font-weight:bold;">رقم الحادثة</td><td style="padding:3px 10px;">' + esc(r.incidentId) + '</td></tr>' +
         '<tr><td style="padding:3px 10px;background:#f0ebf8;font-weight:bold;">العنوان</td><td style="padding:3px 10px;">' + esc(r.title) + '</td></tr>' +
         '<tr><td style="padding:3px 10px;background:#f0ebf8;font-weight:bold;">الخطورة</td><td style="padding:3px 10px;">' + esc(r.severity) + '</td></tr></table>' : '') +
    '<p style="color:#6b5a80;font-size:12px;">أُرسل من منصة تقارير الحوادث — الإدارة التنفيذية للاتصالات وتقنية المعلومات، جامعة سليمان الراجحي. مستند داخلي — سري.</p></div>';
  MailApp.sendEmail({ to: to.join(','), cc: cc.join(','), subject: subject, htmlBody: html, body: msg || 'مرفق تقرير الحادثة.', attachments: attachments, replyTo: me, name: 'ICTD — تقارير الحوادث' });
  logAccess_(me, 'email-sent:' + (r ? r.incidentId : 'unsaved') + ':' + to.length + ' to');
  return { ok: true, sent: to.length + cc.length };
}

function arNum_(n) {
  return String(n).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'.charAt(Number(d)));
}

function pdfEsc_(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}

function buildPdfHtml_(items) {
  const LOGO = getLogos_();
  const TH = 'width:28%;background:#f0ebf8;color:#000000;border:1px solid #bfb2d6;padding:5px 9px;text-align:right;font-weight:bold;';
  const TD = 'border:1px solid #bfb2d6;padding:5px 9px;text-align:right;color:#000000;';
  const H2 = 'color:#000000;font-weight:bold;font-size:13.5pt;border-right:6px solid #501e8c;border-bottom:1px solid #501e8c;padding:4px 10px 4px 0;margin:16px 0 7px;text-align:right;';
  const BOX = 'border:1px solid #bfb2d6;padding:8px 10px;text-align:right;line-height:1.7;color:#000000;';
  const row = (l, v) => '<tr><td style="' + TH + '">' + l + '</td><td style="' + TD + '">' + (pdfEsc_(v) || '—') + '</td></tr>';
  const tbl = rows => '<table style="width:100%;border-collapse:collapse;" dir="rtl">' + rows + '</table>';
  const sec = (t, n) => '<div style="' + H2 + '">' + n + ' — ' + t + '</div>';
  const box = t => '<div style="' + BOX + '">' + (pdfEsc_(t) || '—') + '</div>';
  const SEV = { 'حرجة': '#8a1f1f', 'عالية': '#8a4b10', 'متوسطة': '#3a1464', 'منخفضة': '#1f6b37' };
  const gen = Utilities.formatDate(new Date(), LOG_TIMEZONE, 'dd/MM/yyyy');
  const logoImg = (k, h) => LOGO[k] ? '<img src="' + LOGO[k] + '" height="' + h + '">' : '';

  const pages = items.map((d, i) => {
    const names = Array.isArray(d.attachmentNames) ? d.attachmentNames : String(d.attachmentNames || '').split(',').map(s => s.trim()).filter(Boolean);
    const extras = parseExtra_(d.extraSections);
    const imgs = (d._images || []).map(im =>
      '<div style="margin:10px 0;text-align:center;"><div style="font-weight:bold;text-align:right;color:#000000;font-size:9.5pt;margin-bottom:3px;">' + pdfEsc_(im.name) + '</div>' +
      '<img src="data:' + im.mime + ';base64,' + im.base64 + '" style="max-width:520px;max-height:640px;border:1px solid #bfb2d6;"></div>').join('');
    const photos = d._photos || [];
    const photoBlock = photos.map(p =>
      '<div style="margin:10px 0;text-align:center;page-break-inside:avoid;"><img src="data:' + p.mime + ';base64,' + p.base64 + '" style="max-width:520px;max-height:560px;border:1px solid #bfb2d6;">' +
      '<div style="font-size:10pt;color:#000000;text-align:center;margin-top:4px;">' + (pdfEsc_(p.caption) || '') + '</div></div>').join('');
    const ph = photos.length ? 1 : 0;
    const attBlock = (names.length || imgs) ? (names.length ? tbl(names.map((n, k) => row('مرفق ' + (k + 1), n)).join('')) : '') + imgs : box('');
    return '<div dir="rtl" style="' + (i < items.length - 1 ? 'page-break-after:always;' : '') + '">' +
      '<table style="width:100%;border-bottom:2px solid #501e8c;" dir="rtl"><tr>' +
        '<td style="text-align:right;">' + logoImg('sru', 44) + '</td>' +
        '<td style="text-align:left;" dir="ltr">' + logoImg('ictd', 48) + '</td></tr></table>' +
      '<div style="border-top:3px solid #501e8c;border-bottom:3px solid #501e8c;padding:10px 4px;margin-top:8px;text-align:right;">' +
        '<div style="font-size:19pt;font-weight:bold;color:#000000;">تقرير حادثة تقنية معلومات</div>' +
        '<div style="font-size:11.5pt;font-weight:bold;color:#222222;">' + pdfEsc_(d.title || 'حادثة بدون عنوان') + '</div>' +
        '<div style="font-size:9.5pt;margin-top:6px;font-weight:bold;color:#000000;">رقم الحادثة: ' + (pdfEsc_(d.incidentId) || '—') + ' &nbsp;|&nbsp; تاريخ الإنشاء: ' + gen + '</div></div>' +
      '<div style="margin:8px 0;padding:6px 12px;border:1px solid #bfb2d6;font-weight:bold;text-align:right;color:' + (SEV[d.severity] || '#3a1464') + ';">مستوى الخطورة: ' + (pdfEsc_(d.severity) || '—') + '</div>' +
      sec('بيانات الحادثة', '١') + tbl(row('الإدارة / القسم', d.department) + row('تاريخ الحادثة', d.incidentDate) + row('وقت الحادثة', d.incidentTime) + row('تاريخ رجوع الخدمة', d.restoreDate) + row('وقت رجوع الخدمة', d.restoreTime) + row('إجمالي الوقت المستغرق', d.totalDuration) + row('الموقع / النظام المتأثر', d.location) + row('التصنيف', d.category)) +
      sec('بيانات مقدّم البلاغ', '٢') + tbl(row('مقدّم البلاغ', d.reporterName) + row('المسمى الوظيفي', d.reporterTitle) + row('وسيلة التواصل', d.reporterContact) + row('تاريخ التقرير', d.reportDate)) +
      sec('وصف الحادثة', '٣') + box(d.description) +
      sec('الإجراءات الفورية المتخذة', '٤') + box(d.actionsTaken) +
      sec('السبب الجذري', '٥') + box(d.rootCause) +
      sec('تقييم الأثر', '٦') + box(d.impact) +
      sec('التوصيات / الإجراءات التصحيحية', '٧') + box(d.recommendations) +
      extras.map((s, k) => sec(pdfEsc_(s.title || 'مقطع إضافي'), arNum_(8 + k)) + box(s.content)).join('') +
      (ph ? sec('الصور', arNum_(8 + extras.length)) + photoBlock : '') +
      sec('الاعتماد', arNum_(8 + extras.length + ph)) + tbl(row('أُعد بواسطة', d.preparedBy) + row('روجع بواسطة', d.approvedBy)) +
      sec('المرفقات', arNum_(9 + extras.length + ph)) + attBlock +
      '<div style="margin-top:10px;border-top:1px solid #bfb2d6;font-size:8pt;color:#444444;text-align:right;">مستند داخلي — سري</div></div>';
  }).join('');

  return '<html dir="rtl"><head><meta charset="utf-8"></head><body dir="rtl" style="font-family:Arial,Tahoma,sans-serif;font-size:10.5pt;color:#000000;direction:rtl;">' + pages + '</body></html>';
}

/** يحوّل أي صيغة وقت ("9:30 AM" / "09:30:00" / "٠٩:٣٠") إلى HH:mm؛ وإلا يعيد فارغًا. */
function normTime_(s) {
  s = String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const m = s.match(/(\d{1,2})\s*:\s*(\d{2})(?::\d{2})?\s*([AaPp][Mm]|ص|م)?/);
  if (!m) return '';
  let h = parseInt(m[1], 10); const ap = (m[3] || '').toLowerCase();
  if ((ap === 'pm' || ap === 'م') && h < 12) h += 12;
  if ((ap === 'am' || ap === 'ص') && h === 12) h = 0;
  if (h > 23) return '';
  return ('0' + h).slice(-2) + ':' + m[2];
}

/** إجمالي الوقت بين بداية الحادثة ورجوع الخدمة، نصًا بالعربية (فارغ إن نقصت البيانات أو كان الفرق سالبًا). */
function calcDuration_(d1, t1, d2, t2) {
  const p = (d, t) => {
    const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const tm = normTime_(t) || '00:00';
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +tm.slice(0, 2), +tm.slice(3, 5));
  };
  const a = p(d1, t1), b = p(d2, t2);
  if (a === null || b === null || b < a) return '';
  let mins = Math.round((b - a) / 60000);
  const days = Math.floor(mins / 1440); mins -= days * 1440;
  const hrs = Math.floor(mins / 60); mins -= hrs * 60;
  const parts = [];
  if (days) parts.push(days + ' يوم');
  if (hrs) parts.push(hrs + ' ساعة');
  if (mins) parts.push(mins + ' دقيقة');
  return parts.length ? parts.join(' و ') : 'أقل من دقيقة';
}

function formatMaybeDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, LOG_TIMEZONE, 'yyyy-MM-dd');
  return v || '';
}

function generateIncidentId_(sh) {
  const year = new Date().getFullYear();
  const prefix = 'INC-' + year + '-';
  let max = 0;
  const last = sh.getLastRow();
  if (last > 1) {
    const idCol = REPORT_COLS.indexOf('incidentId') + 1;
    const ids = sh.getRange(2, idCol, last - 1, 1).getValues();
    ids.forEach(r => {
      const s = String(r[0] || '');
      if (s.indexOf(prefix) === 0) {
        const n = parseInt(s.slice(prefix.length), 10);
        if (!isNaN(n) && n > max) max = n;
      }
    });
  }
  return prefix + String(max + 1).padStart(3, '0');
}

/* ------------------------- صور التقرير + التعليقات ------------------------- */
const PHOTO_MAX = 30;

function parsePhotos_(v) {
  let arr = v;
  if (!Array.isArray(arr)) { try { arr = JSON.parse(String(v || '[]')); } catch (e) { arr = []; } }
  return (Array.isArray(arr) ? arr : []).filter(p => p && p.id)
    .map(p => ({ id: String(p.id), caption: String(p.caption || '') })).slice(0, PHOTO_MAX);
}

/** photos من الصفحة: [{id?, caption, base64?, mime?}] — القديمة تُقبل فقط إن كانت ضمن صور هذا التقرير. */
function savePhotos_(incidentId, photos, stored) {
  const allowed = {}; (stored || []).forEach(p => { allowed[p.id] = true; });
  const out = [];
  let folder = null;
  photos.slice(0, PHOTO_MAX).forEach((p, i) => {
    p = p || {};
    let id = '';
    if (p.id && allowed[String(p.id)]) id = String(p.id);
    else if (p.base64) {
      try {
        if (!folder) folder = getOrCreateIncidentFolder_(incidentId);
        const blob = Utilities.newBlob(Utilities.base64Decode(p.base64), 'image/jpeg', 'photo_' + Date.now() + '_' + (i + 1) + '.jpg');
        id = folder.createFile(blob).getId();
      } catch (e) { console.error('savePhotos_ failed: ' + e); }
    }
    if (id) out.push({ id: id, caption: String(p.caption || '').slice(0, 500) });
  });
  // الصور المحذوفة من التقرير تُنقل إلى سلة Drive حتى لا تظهر ضمن المرفقات
  const keep = {}; out.forEach(p => { keep[p.id] = true; });
  (stored || []).forEach(p => {
    if (keep[p.id]) return;
    try { DriveApp.getFileById(p.id).setTrashed(true); } catch (e) { console.error('trash photo failed: ' + e); }
  });
  return out;
}

function getPhotos_(photos, maxCount) {
  const out = [];
  parsePhotos_(photos).slice(0, maxCount || PHOTO_MAX).forEach(p => {
    try {
      const f = DriveApp.getFileById(p.id);
      let blob = f.getSize() > 2500000 ? f.getThumbnail() : f.getBlob();
      if (!blob) return;
      out.push({ id: p.id, caption: p.caption, mime: blob.getContentType() || 'image/jpeg', base64: Utilities.base64Encode(blob.getBytes()) });
    } catch (e) { console.error('getPhotos_ failed ' + p.id + ': ' + e); }
  });
  return out;
}

function getPhotos(rowNumber) {
  requireSruUser_();
  const r = getReport(Number(rowNumber));
  return r ? getPhotos_(r.photos, PHOTO_MAX) : [];
}

function cleanExtra_(v) {
  if (!Array.isArray(v)) return [];
  return v.map(s => ({ title: String((s && s.title) || '').trim(), content: String((s && s.content) || '').trim() }))
          .filter(s => s.title || s.content).slice(0, 20);
}
function parseExtra_(v) {
  if (Array.isArray(v)) return cleanExtra_(v);
  try { return cleanExtra_(JSON.parse(String(v || '[]'))); } catch (e) { return []; }
}

/** يتأكد من وجود أعمدة الجدول الحالية (يضيف عمود «مقاطع إضافية» عند أول استخدام دون المساس بالبيانات). */
function ensureColumns_(sh) {
  const need = REPORT_COLS.length;
  if (sh.getMaxColumns() < need) sh.insertColumnsAfter(sh.getMaxColumns(), need - sh.getMaxColumns());
  const extraHeaders = { extraSections: 'مقاطع إضافية', photos: 'صور التقرير', restoreDate: 'تاريخ رجوع الخدمة', restoreTime: 'وقت رجوع الخدمة', totalDuration: 'إجمالي الوقت المستغرق' };
  Object.keys(extraHeaders).forEach(k => {
    const hc = sh.getRange(1, REPORT_COLS.indexOf(k) + 1);
    if (!String(hc.getValue() || '').trim()) hc.setValue(extraHeaders[k]);
  });
  return sh;
}

function reportsSheet_() {
  return ensureColumns_(findReportsSheet_());
}

function findReportsSheet_() {
  const ss = SpreadsheetApp.openById(REPORTS_SPREADSHEET_ID);
  // 1) بالاسم المحدد (إن وُجد)
  let sh = SHEET_REPORTS ? ss.getSheetByName(SHEET_REPORTS) : null;
  if (sh) return sh;
  // 2) بالتعرّف على ترويسة الأعمدة الفعلية (لا يعتمد على اسم التبويب)
  const sheets = ss.getSheets();
  for (let i = 0; i < sheets.length; i++) {
    const s = sheets[i];
    if (s.getLastColumn() < 3 || s.getLastRow() < 1) continue;
    const head = s.getRange(1, 1, 1, 3).getValues()[0].map(v => String(v).trim());
    if (head[1] === 'عنوان الحادثة' && head[2] === 'رقم الحادثة المرجعي') return s;
  }
  // 3) لا يوجد: لا ننشئ تبويبًا جديدًا حمايةً للبيانات
  throw new Error('تعذّر إيجاد ورقة التقارير. التبويبات الموجودة: ' + sheets.map(s => '"' + s.getName() + '"').join('، '));
}

/* ---------------------------- المرفقات (Drive) ---------------------------- */

function uploadAttachments_(incidentId, files) {
  const folder = getOrCreateIncidentFolder_(incidentId);
  const uploaded = [];
  files.forEach(f => {
    try {
      const bytes = Utilities.base64Decode(f.base64);
      const blob = Utilities.newBlob(bytes, f.mimeType || 'application/octet-stream', f.name || 'ملف');
      const file = folder.createFile(blob);
      uploaded.push({ name: file.getName(), url: file.getUrl() });
    } catch (e) {
      console.error('uploadAttachments_ failed for ' + f.name + ': ' + e);
    }
  });
  return uploaded;
}

function getOrCreateIncidentFolder_(incidentId) {
  const root = getOrCreateRootAttachmentsFolder_();
  const existing = findIncidentFolder_(incidentId, root);
  if (existing) return existing;
  return root.createFolder(incidentId);
}

function findIncidentFolder_(incidentId, rootOpt) {
  const root = rootOpt || getOrCreateRootAttachmentsFolder_();
  const it = root.getFoldersByName(incidentId);
  return it.hasNext() ? it.next() : null;
}

function getOrCreateRootAttachmentsFolder_() {
  const it = DriveApp.getFoldersByName(ATTACHMENTS_ROOT_FOLDER);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(ATTACHMENTS_ROOT_FOLDER);
}

/* ------------------------------ Access ------------------------------ */

function currentEmail_() {
  return String(Session.getActiveUser().getEmail() || '').toLowerCase();
}
function isAllowed_(email) {
  return !!email && email.endsWith('@' + ALLOWED_DOMAIN);
}
function requireSruUser_() {
  const email = currentEmail_();
  const status = accessStatus_(email);
  if (status === 'domain') throw new Error('غير مصرح — الدخول لمنسوبي الجامعة فقط');
  if (status === 'list') throw new Error('غير مصرح — حسابك غير مضاف إلى قائمة المصرّح لهم');
  return email;
}

/* ---------------------------- Access list --------------------------- */

const ACCESS_HEADERS = ['email', 'name', 'role', 'active', 'notes'];

function accessStatus_(email) {
  if (!isAllowed_(email)) return 'domain';
  if (ACCESS_MODE !== 'LIST') return 'ok';
  if (OWNER_EMAILS.map(e => e.toLowerCase()).indexOf(email) !== -1) return 'ok';
  return allowedEmails_().indexOf(email) !== -1 ? 'ok' : 'list';
}

/* ------------------------------ Roles ------------------------------- */
const ROLES = ['admin', 'editor', 'viewer'];
const ROLE_LABELS = { admin: 'مدير النظام', editor: 'محرّر', viewer: 'مطّلع' };

function normRole_(r) {
  r = String(r || '').trim().toLowerCase();
  if (ROLES.indexOf(r) !== -1) return r;
  return 'editor'; // قيم قديمة مثل user / owner
}
function isOwner_(email) {
  return OWNER_EMAILS.map(e => e.toLowerCase()).indexOf(String(email).toLowerCase()) !== -1;
}
function roleMap_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('acl_roles_v1');
  if (hit) return JSON.parse(hit);
  const map = {};
  try {
    const sh = accessSheet_(false);
    if (sh && sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach(r => {
        const e = String(r[0]).trim().toLowerCase();
        if (e && r[3] !== false && String(r[3]).toUpperCase() !== 'FALSE') map[e] = normRole_(r[2]);
      });
    }
  } catch (err) { console.error('roleMap_ failed: ' + err); }
  cache.put('acl_roles_v1', JSON.stringify(map), ACCESS_CACHE_SECONDS);
  return map;
}
function roleOf_(email) {
  email = String(email || '').toLowerCase();
  if (isOwner_(email)) return 'admin';
  if (ACCESS_MODE !== 'LIST') return 'editor';
  return roleMap_()[email] || 'viewer';
}
function requireRole_(roles) {
  const email = requireSruUser_();
  if (roles.indexOf(roleOf_(email)) === -1) throw new Error('غير مصرح — صلاحيتك لا تسمح بهذا الإجراء');
  return email;
}
function clearAccessCache_() {
  const c = CacheService.getScriptCache();
  c.remove('acl_v1'); c.remove('acl_roles_v1');
}

/* ---------------------- لوحة المستخدمين (admin) ---------------------- */

function listUsers() {
  requireRole_(['admin']);
  const sh = accessSheet_(true);
  const out = [];
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues().forEach(r => {
      const e = String(r[0]).trim().toLowerCase();
      if (!e) return;
      out.push({ email: e, name: String(r[1] || ''), role: isOwner_(e) ? 'admin' : normRole_(r[2]),
        active: r[3] === true || String(r[3]).toUpperCase() === 'TRUE', notes: String(r[4] || ''), owner: isOwner_(e) });
    });
  }
  OWNER_EMAILS.forEach(o => {
    if (!out.some(u => u.email === o.toLowerCase()))
      out.unshift({ email: o.toLowerCase(), name: '', role: 'admin', active: true, notes: 'owner (من الكود)', owner: true });
  });
  return out;
}

function saveUser(u) {
  const me = requireRole_(['admin']);
  u = u || {};
  const email = String(u.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('بريد إلكتروني غير صالح');
  if (!isAllowed_(email)) throw new Error('يجب أن يكون البريد ضمن نطاق @' + ALLOWED_DOMAIN);
  const role = normRole_(u.role);
  if (ROLES.indexOf(String(u.role)) === -1) throw new Error('دور غير صالح');
  const active = u.active !== false;
  if (isOwner_(email) && (role !== 'admin' || !active)) throw new Error('لا يمكن تغيير صلاحية مالك النظام');
  if (email === me && (role !== 'admin' || !active)) throw new Error('لا يمكنك إنزال صلاحيتك أو إيقاف حسابك');

  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = accessSheet_(true);
    const n = Math.max(sh.getLastRow() - 1, 0);
    const emails = n ? sh.getRange(2, 1, n, 1).getValues().map(r => String(r[0]).trim().toLowerCase()) : [];
    let idx = emails.indexOf(email);
    const row = [email, String(u.name || '').trim(), role, active, String(u.notes || '').trim()];
    let created = false;
    if (idx === -1) {
      let target = emails.indexOf('');
      target = target === -1 ? n + 2 : target + 2;
      sh.getRange(target, 4).insertCheckboxes();
      sh.getRange(target, 1, 1, 5).setValues([row]);
      created = true;
    } else {
      sh.getRange(idx + 2, 4).insertCheckboxes();
      sh.getRange(idx + 2, 1, 1, 5).setValues([row]);
    }
    SpreadsheetApp.flush();
    clearAccessCache_();
    logAccess_(me, (created ? 'user-added:' : 'user-updated:') + email + ':' + role + (active ? '' : ':inactive'));
  } finally { lock.releaseLock(); }
  return listUsers();
}

function deleteUser(email) {
  const me = requireRole_(['admin']);
  email = String(email || '').trim().toLowerCase();
  if (isOwner_(email)) throw new Error('لا يمكن حذف مالك النظام');
  if (email === me) throw new Error('لا يمكنك حذف حسابك');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = accessSheet_(true);
    const n = Math.max(sh.getLastRow() - 1, 0);
    const emails = n ? sh.getRange(2, 1, n, 1).getValues().map(r => String(r[0]).trim().toLowerCase()) : [];
    const idx = emails.indexOf(email);
    if (idx !== -1) sh.getRange(idx + 2, 1, 1, 5).clearContent();
    SpreadsheetApp.flush();
    clearAccessCache_();
    logAccess_(me, 'user-deleted:' + email);
  } finally { lock.releaseLock(); }
  return listUsers();
}

function allowedEmails_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('acl_v1');
  if (hit) return JSON.parse(hit);
  let list = [];
  try {
    const sh = accessSheet_(false);
    if (sh && sh.getLastRow() > 1) {
      list = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues()
        .filter(r => r[0] && r[3] !== false && String(r[3]).toUpperCase() !== 'FALSE')
        .map(r => String(r[0]).trim().toLowerCase());
    }
  } catch (e) { console.error('allowedEmails_ failed: ' + e); }
  cache.put('acl_v1', JSON.stringify(list), ACCESS_CACHE_SECONDS);
  return list;
}

function accessSheet_(create) {
  const ss = ACCESS_SPREADSHEET_ID ? SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_ACCESS);
  if (!sh && create) {
    sh = ss.insertSheet(SHEET_ACCESS);
    sh.getRange(1, 1, 1, ACCESS_HEADERS.length).setValues([ACCESS_HEADERS])
      .setFontWeight('bold').setFontColor('#ffffff').setBackground('#501e8c');
    sh.setFrozenRows(1);
    sh.setRightToLeft(true);
    [260, 200, 100, 70, 260].forEach((w, i) => sh.setColumnWidth(i + 1, w));
    sh.getRange(2, 4, 300, 1).insertCheckboxes();
    sh.getRange('A1').setNote('البريد الجامعي كاملًا — name@sr.edu.sa');
    sh.getRange('C1').setNote('admin = مدير | editor = محرّر (يكتب ويعدّل) | viewer = مطّلع (قراءة وطباعة فقط)');
    sh.getRange('D1').setNote('ألغِ العلامة لإيقاف الوصول دون حذف الصف');
  }
  return sh;
}

function setupAccessList() {
  const sh = accessSheet_(true);
  const n = Math.max(sh.getLastRow() - 1, 0);
  const data = n ? sh.getRange(2, 1, n, 5).getValues() : [];

  const kept = data.filter(r => String(r[0]).trim())
    .map(r => [String(r[0]).trim(), r[1], r[2], r[3] === true || String(r[3]).toUpperCase() === 'TRUE', r[4]]);
  const have = kept.map(r => r[0].toLowerCase());

  const seed = OWNER_EMAILS.map(e => [e, 'Owner', 'admin', 'owner'])
    .concat(typeof DEFAULT_ALLOWED !== 'undefined' ? DEFAULT_ALLOWED : []);
  let added = 0;
  seed.forEach(r => {
    const e = String(r[0]).trim().toLowerCase();
    if (e && have.indexOf(e) === -1) {
      kept.push([e, r[1] || '', r[2] || 'editor', true, r[3] || 'added by setupAccessList']);
      have.push(e); added++;
    }
  });

  if (n) sh.getRange(2, 1, n, 5).clearContent();
  const rows = Math.max(n, kept.length, 50);
  sh.getRange(2, 4, rows, 1).insertCheckboxes();
  if (kept.length) sh.getRange(2, 1, kept.length, 5).setValues(kept);

  clearAccessCache_();
  console.log('AllowedUsers ready: ' + kept.length + ' entries (' + added + ' added).');
  try { SpreadsheetApp.getActive().toast('قائمة المصرّح لهم جاهزة: ' + kept.length + ' بريدًا (أُضيف ' + added + ').', SHEET_ACCESS, 8); } catch (e) {}
}

/* ---------------------------- Access log ---------------------------- */

function logAccess_(email, result) {
  if (!LOG_ENABLED) return;
  try {
    if (LOG_DEDUP_MINUTES > 0 && result === 'granted') {
      const cache = CacheService.getScriptCache();
      const key = 'log_' + email;
      if (cache.get(key)) return;
      cache.put(key, '1', LOG_DEDUP_MINUTES * 60);
    }
    const now = new Date();
    const f = p => Utilities.formatDate(now, LOG_TIMEZONE, p);
    getLogSheet_().appendRow([now, f('yyyy-MM-dd'), f('HH:mm:ss'), DAYS_AR_[Number(f('u')) % 7],
      email, result === 'granted' ? 'دخول' : (result === 'not-listed' ? 'غير مدرج' : 'مرفوض'), APP_VERSION]);
  } catch (e) {
    console.error('logAccess_ failed: ' + e);
  }
}

function getLogSheet_() {
  const ss = LOG_SPREADSHEET_ID ? SpreadsheetApp.openById(LOG_SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('No spreadsheet: bind the script to a Sheet or set LOG_SPREADSHEET_ID');
  let sh = ss.getSheetByName(SHEET_LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET_LOG);
    sh.getRange(1, 1, 1, LOG_HEADERS.length).setValues([LOG_HEADERS])
      .setFontWeight('bold').setFontColor('#ffffff').setBackground('#3a1464');
    sh.setFrozenRows(1);
    sh.setRightToLeft(true);
    sh.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
    [170, 100, 80, 80, 260, 80, 70].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  }
  return sh;
}

function showLogSummary() {
  const sh = getLogSheet_();
  const ui = SpreadsheetApp.getUi();
  const last = sh.getLastRow();
  if (last < 2) { ui.alert('سجل الدخول', 'لا توجد سجلات بعد.', ui.ButtonSet.OK); return; }
  const since = new Date(Date.now() - 30 * 864e5);
  const rows = sh.getRange(2, 1, last - 1, LOG_HEADERS.length).getValues()
    .filter(r => r[0] instanceof Date && r[0] >= since && r[5] === 'دخول');
  const users = {};
  rows.forEach(r => { users[r[4]] = (users[r[4]] || 0) + 1; });
  const top = Object.keys(users).sort((a, b) => users[b] - users[a]).slice(0, 10)
    .map((u, i) => (i + 1) + '. ' + u + ' — ' + users[u]).join('\n');
  ui.alert('سجل الدخول — آخر 30 يومًا — ' + APP_NAME,
    'عدد الزيارات: ' + rows.length + '\nعدد المستخدمين: ' + Object.keys(users).length + '\n\nالأكثر دخولًا:\n' + (top || '—'),
    ui.ButtonSet.OK);
}

function purgeOldLogs() {
  const sh = getLogSheet_();
  const last = sh.getLastRow();
  let removed = 0;
  if (last > 1) {
    const cutoff = new Date(Date.now() - LOG_RETENTION_DAYS * 864e5);
    const stamps = sh.getRange(2, 1, last - 1, 1).getValues();
    for (let i = stamps.length - 1; i >= 0; i--) {
      if (stamps[i][0] instanceof Date && stamps[i][0] < cutoff) { sh.deleteRow(i + 2); removed++; }
    }
  }
  SpreadsheetApp.getActive().toast('حُذف ' + removed + ' سجل أقدم من ' + LOG_RETENTION_DAYS + ' يومًا.', APP_NAME_EN, 6);
}

function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu(APP_NAME_EN)
      .addItem('إعداد قائمة المصرّح لهم (AllowedUsers)', 'setupAccessList')
      .addSeparator()
      .addItem('ملخص سجل الدخول (30 يومًا)', 'showLogSummary')
      .addItem('حذف سجلات الدخول القديمة', 'purgeOldLogs')
      .addSeparator()
      .addItem('عرض رابط المنصة', 'showWebAppUrl')
      .addToUi();
  } catch (e) { /* standalone script: no sheet UI */ }
}

function showWebAppUrl() {
  const ui = SpreadsheetApp.getUi();
  ui.alert('رابط ' + APP_NAME, ScriptApp.getService().getUrl() || 'لم يُنشر بعد: Deploy ▸ New deployment ▸ Web app', ui.ButtonSet.OK);
}

/* ----------------------------- Helpers ------------------------------ */

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}
