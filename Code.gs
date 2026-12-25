// MY-TIP V1.0 — bind this script to a private Google Spreadsheet.
const SHEET_NAME = 'Income';
const HEADERS = ['ID','Date','Amount','Created At'];
const MAX_AMOUNT = 999999999999;

// Run once manually in the Apps Script editor. Keep the access token private.
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Open Apps Script from your Google Sheet first.');
  const props = PropertiesService.getScriptProperties();
  const existing = props.getProperty('SPREADSHEET_ID');
  if (existing && existing !== ss.getId()) throw new Error('Spreadsheet ID already configured.');
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) sh.getRange(1,1,1,4).setValues([HEADERS]);
  if (sh.getRange(1,1,1,4).getValues()[0].join('|') !== HEADERS.join('|')) throw new Error('Income headers do not match. Use a fresh sheet or correct the headers.');
  sh.setFrozenRows(1);
  sh.getRange('A:B').setNumberFormat('@');
  sh.getRange('C:C').setNumberFormat('#,##0');
  sh.getRange('D:D').setNumberFormat('@');
  sh.getRange('A1:D1').setFontWeight('bold').setBackground('#e6f6ff');
  sh.setColumnWidths(1,4,180);
  ss.setSpreadsheetTimeZone('Asia/Vientiane');
  const token = props.getProperty('ACCESS_TOKEN') || Utilities.getUuid().replace(/-/g,'') + Utilities.getUuid().replace(/-/g,'');
  props.setProperties({SPREADSHEET_ID:ss.getId(), ACCESS_TOKEN:token});
  console.log('MY-TIP ACCESS TOKEN: ' + token);
}

function doGet() { return json_({ok:true,message:'MY-TIP API — POST required'}); }
function doPost(e) {
  let lock;
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > 4096) return json_({ok:false,error:'Invalid request'});
    const body = JSON.parse(raw);
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('ACCESS_TOKEN');
    const ssId = props.getProperty('SPREADSHEET_ID');
    if (!secret || !ssId) return json_({ok:false,error:'กรุณารัน setup ก่อน'});
    if (!sameToken_(body.token,secret)) return json_({ok:false,error:'รหัสเข้าถึงไม่ถูกต้อง'});
    if (!['list','add','update','delete'].includes(body.action)) return json_({ok:false,error:'Invalid action'});
    if (body.action !== 'list' && (typeof body.id !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(body.id))) return json_({ok:false,error:'Invalid ID'});
    if (['add','update'].includes(body.action) && (!validDate_(body.date) || !Number.isSafeInteger(body.amount) || body.amount < 1 || body.amount > MAX_AMOUNT)) return json_({ok:false,error:'วันที่หรือจำนวนเงินไม่ถูกต้อง'});
    lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return json_({ok:false,error:'ระบบกำลังทำงาน กรุณาลองใหม่'});
    const sh = SpreadsheetApp.openById(ssId).getSheetByName(SHEET_NAME);
    if (!sh) throw new Error('Missing Income sheet');
    const records = rows_(sh);
    const record = records.find(r=>r.id===body.id);
    switch(body.action) {
      case 'add':
        if (record) {
          if (record.date !== body.date || record.amount !== body.amount) return json_({ok:false,error:'ID already exists'});
        } else sh.appendRow([body.id,body.date,body.amount,new Date().toISOString()]);
        break;
      case 'update':
        if (!record) return json_({ok:false,error:'ไม่พบรายการที่ต้องการแก้ไข'});
        sh.getRange(record.row,2,1,2).setValues([[body.date,body.amount]]);
        break;
      case 'delete':
        if (record) sh.deleteRow(record.row);
        break;
    }
    SpreadsheetApp.flush();
    return json_({ok:true,rows:rows_(sh).map(({id,date,amount,createdAt})=>({id,date,amount,createdAt}))});
  } catch (err) {
    console.error(String(err && err.message || err));
    return json_({ok:false,error:'ระบบ Google Sheets ขัดข้อง กรุณาตรวจสอบ Apps Script และรีเฟรชก่อนลองใหม่'});
  } finally { if (lock && lock.hasLock()) lock.releaseLock(); }
}
function rows_(sh) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2,1,last-1,4).getValues().map((r,i)=>{
    const date = r[1] instanceof Date ? Utilities.formatDate(r[1],'Asia/Vientiane','yyyy-MM-dd') : String(r[1]);
    return {row:i+2,id:String(r[0]),date,amount:Number(r[2]),createdAt:r[3] instanceof Date ? r[3].toISOString() : String(r[3])};
  }).filter(r=>r.id && validDate_(r.date) && Number.isSafeInteger(r.amount) && r.amount>0 && r.amount<=MAX_AMOUNT);
}
function validDate_(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) || s.slice(0,4)<'1900') return false;
  const d = new Date(s+'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0,10)===s;
}
function sameToken_(input,secret) {
  if (typeof input !== 'string' || input.length !== secret.length) return false;
  let diff=0; for(let i=0;i<secret.length;i++) diff |= input.charCodeAt(i)^secret.charCodeAt(i);
  return diff===0;
}
function json_(data) { return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON); }
