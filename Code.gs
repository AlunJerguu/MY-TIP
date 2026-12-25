// MY-TIP V1.4 — bind this script to a private Google Spreadsheet.
const SHEET_NAME = 'Income';
const HEADERS = ['ID','Date','Amount','Created At'];
const MAX_AMOUNT = 999999999999;

// Run once manually in the Apps Script editor. Keep the generated password private.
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
  props.setProperty('SPREADSHEET_ID', ss.getId());
  if (!props.getProperty('PASSWORD_HASH')) setNewPassword_(props);
  else console.log('MY-TIP already configured. Use rotatePassword to generate a new password if needed.');
  props.deleteProperty('ACCESS_TOKEN'); // Retire V1.3 credentials in the new deployment.
}
// Run manually in the editor to issue a new high-entropy password and revoke every session.
function rotatePassword() {
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try { const props=PropertiesService.getScriptProperties();if(!props.getProperty('SPREADSHEET_ID'))throw new Error('Run setup first.');setNewPassword_(props); }
  finally {lock.releaseLock();}
}
function randomSecret_(){return Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');}
function hash_(text){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,text,Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');}
function setNewPassword_(props){const password=randomSecret_(),salt=randomSecret_();props.setProperties({PASSWORD_SALT:salt,PASSWORD_HASH:hash_(salt+':'+password),SESSIONS:'[]',LOGIN_FAILURES:'0',LOGIN_BLOCK_UNTIL:'0'});console.log('MY-TIP LOGIN PASSWORD: '+password);}
function denied_(){return json_({ok:false,code:'AUTH',error:'เซสชันไม่ถูกต้องหรือหมดอายุ กรุณาเข้าสู่ระบบใหม่'});}
function activeSessions_(props,now){return JSON.parse(props.getProperty('SESSIONS')||'[]').filter(s=>s.expiresAt>now);}
function login_(body,props,now){
  if(Number(props.getProperty('LOGIN_BLOCK_UNTIL')||0)>now)return json_({ok:false,code:'RATE_LIMIT',error:'ลองรหัสผิดหลายครั้ง กรุณารอ 1 นาทีแล้วลองอีกครั้ง'});
  const password=body.password;
  if(typeof password!=='string'||password.length>128||!sameToken_(hash_(props.getProperty('PASSWORD_SALT')+':'+password),props.getProperty('PASSWORD_HASH'))){
    let failures=Number(props.getProperty('LOGIN_FAILURES')||0)+1;
    if(failures>=5){props.setProperty('LOGIN_BLOCK_UNTIL',String(now+60000));failures=0;}
    props.setProperty('LOGIN_FAILURES',String(failures));return json_({ok:false,code:'BAD_PASSWORD',error:'รหัสผ่านไม่ถูกต้อง'});
  }
  const token=randomSecret_(), expiresAt=now+(body.remember===true?7*24:12)*60*60*1000;
  const sessions=activeSessions_(props,now).slice(-19);sessions.push({hash:hash_(token),expiresAt});
  props.setProperties({SESSIONS:JSON.stringify(sessions),LOGIN_FAILURES:'0',LOGIN_BLOCK_UNTIL:'0'});
  return json_({ok:true,token,expiresAt});
}
function doGet() { return json_({ok:true,message:'MY-TIP V1.4 API — POST required'}); }
function doPost(e) {
  let lock;
  try {
    const raw=e&&e.postData&&e.postData.contents;
    if(!raw||raw.length>4096)return json_({ok:false,error:'Invalid request'});
    const body=JSON.parse(raw);
    if(!body||typeof body!=='object'||!['login','logout','list','add','update','delete'].includes(body.action))return json_({ok:false,error:'Invalid action'});
    const props=PropertiesService.getScriptProperties(),ssId=props.getProperty('SPREADSHEET_ID');
    if(!ssId||!props.getProperty('PASSWORD_HASH')||!props.getProperty('PASSWORD_SALT'))return json_({ok:false,error:'กรุณารัน setup ก่อน'});
    lock=LockService.getScriptLock();if(!lock.tryLock(10000))return json_({ok:false,error:'ระบบกำลังทำงาน กรุณาลองใหม่'});
    const now=Date.now();
    if(body.action==='login')return login_(body,props,now);
    if(typeof body.token!=='string'||! /^[a-f0-9]{64}$/i.test(body.token))return denied_();
    const hash=hash_(body.token),sessions=activeSessions_(props,now),session=sessions.find(s=>sameToken_(hash,s.hash));
    if(!session)return denied_();
    if(body.action==='logout'){props.setProperty('SESSIONS',JSON.stringify(sessions.filter(s=>s!==session)));return json_({ok:true});}
    if (body.action !== 'list' && (typeof body.id !== 'string' || !/^[a-zA-Z0-9-]{8,80}$/.test(body.id))) return json_({ok:false,error:'Invalid ID'});
    if (['add','update'].includes(body.action) && (!validDate_(body.date) || !Number.isSafeInteger(body.amount) || body.amount < 1 || body.amount > MAX_AMOUNT)) return json_({ok:false,error:'วันที่หรือจำนวนเงินไม่ถูกต้อง'});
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
