/**
 * Household Finance: shared storage in your Google Sheet.
 * Paste this into Extensions > Apps Script of your Google Sheet, set SECRET, then deploy as a web app.
 * The app's data is kept in a tab called "_app_data" (JSON, split over several rows).
 */
const SECRET = 'change-me-to-a-long-random-phrase';
const TAB = '_app_data';
const CHUNK = 40000; // a cell holds at most 50,000 characters

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(TAB);
  if (!sh) { sh = ss.insertSheet(TAB); sh.getRange('A1:B1').setValues([['updated (server ms)', 'json chunks below']]); sh.getRange('A2').setValue(0); sh.hideSheet(); }
  return sh;
}
function read_() {
  const sh = sheet_();
  const updated = Number(sh.getRange('A2').getValue()) || 0;
  const n = sh.getLastRow() - 2;
  if (n < 1) return { updated: 0, data: null };
  const json = sh.getRange(3, 1, n, 1).getValues().map(function (r) { return r[0]; }).join('');
  return { updated: updated, data: json ? JSON.parse(json) : null };
}
function write_(obj) {
  const sh = sheet_();
  const json = JSON.stringify(obj);
  const parts = [];
  for (let i = 0; i < json.length; i += CHUNK) parts.push([json.substr(i, CHUNK)]);
  if (sh.getLastRow() > 2) sh.getRange(3, 1, sh.getLastRow() - 2, 1).clearContent();
  sh.getRange(3, 1, parts.length, 1).setValues(parts);
  const now = Date.now();
  sh.getRange('A2').setValue(now);
  return now;
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function authorised_(t) { return SECRET !== 'change-me-to-a-long-random-phrase' && t === SECRET; }

function doGet(e) {
  if (!authorised_(e.parameter.token)) return out_({ ok: false, error: 'Wrong secret, or the secret in Code.gs was not changed.' });
  const r = read_();
  return out_({ ok: true, data: r.data, serverUpdated: r.updated });
}
function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Bad request' }); }
  if (!authorised_(body.token)) return out_({ ok: false, error: 'Wrong secret' });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const cur = read_();
    if (!body.force && cur.data && cur.updated > (body.base || 0)) return out_({ ok: true, conflict: true, data: cur.data, serverUpdated: cur.updated });
    const t = write_(body.data);
    return out_({ ok: true, serverUpdated: t });
  } finally { lock.releaseLock(); }
}
