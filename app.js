'use strict';
const $=id=>document.getElementById(id), fmt=n=>Number(n).toLocaleString('en-US'), pad=n=>String(n).padStart(2,'0');
const laoFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Vientiane',year:'numeric',month:'2-digit',day:'2-digit'});
const laoDate=()=>laoFormatter.formatToParts(new Date()).reduce((a,p)=>(a[p.type]=p.value,a),{});
const today=()=>{const d=laoDate();return `${d.year}-${d.month}-${d.day}`};
const months=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const storage={get(k){return localStorage.getItem(k)},set(k,v){localStorage.setItem(k,v)}};
// Keep the original data key so V1.4 local entries survive an in-place update.
const LOCAL='mytip.demo.v1', CREDENTIAL='mytip.credential.v15', SESSIONKEY='mytip.session.v15';
let rows=[],mode='locked',busy=false,editId=null,deleteId=null,toastTimer,expiresAt=0,authBusy=false,sessionRevision='';
function credential(){const raw=storage.get(CREDENTIAL);if(!raw)return null;const c=JSON.parse(raw);if(c.version!==1||!/^([0-9a-f]{2}){16}$/.test(c.salt)||!/^([0-9a-f]{2}){32}$/.test(c.hash)||typeof c.revision!=='string')throw Error('ข้อมูลรหัสผ่านผิดรูปแบบ');return c;}
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
async function hashPassword(password,salt){if(!globalThis.crypto?.subtle)throw Error('กรุณาเปิดเว็บผ่าน HTTPS (GitHub Pages) หรือ localhost เพื่อใช้รหัสผ่าน');const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:Uint8Array.from(salt.match(/../g),v=>parseInt(v,16)),iterations:210000},key,256));}
async function makeCredential(password){const salt=hex(crypto.getRandomValues(new Uint8Array(16)));return {version:1,salt,hash:await hashPassword(password,salt),revision:newId()};}
function clearSavedSession(){try{localStorage.removeItem(SESSIONKEY)}catch{}}
function saveSession(remember){clearSavedSession();expiresAt=Date.now()+(remember?7*86400000:12*3600000);if(remember)storage.set(SESSIONKEY,JSON.stringify({revision:sessionRevision,expiresAt}));}
function loginError(message=''){$('loginError').textContent=message;$('loginError').hidden=!message;}
function authControls(value){authBusy=value;for(const id of ['loginButton','loginPassword','confirmPassword','rememberLogin','showPassword'])$(id).disabled=value;}
function updateLoginMode(){const setup=!credential();$('loginIntro').textContent=setup?'ตั้งรหัสผ่านส่วนตัวครั้งแรก (อย่างน้อย 8 ตัว)':'ใส่รหัสผ่านเพื่อเปิดรายได้ของคุณ';$('confirmSetup').hidden=!setup;$('confirmPassword').required=setup;$('loginPassword').autocomplete=setup?'new-password':'current-password';$('loginPassword').minLength=setup?8:0;$('loginButton').textContent=setup?'ตั้งรหัสแล้วเข้าโล้ดจ้ะ →':'เข้าโล้ดจ้ะ →';}
function showLogin(message=''){clearSavedSession();expiresAt=0;sessionRevision='';mode='locked';clearPDF();rows=[];pendingAdd=null;deleteId=null;if(wheelIsOpen())closeWheel();for(const id of ['settingsDialog','deleteDialog','passwordDialog'])if($(id).open)$(id).close();clearTimeout(toastTimer);$('toast').hidden=true;error();resetForm();setViewMonth(today().slice(0,7));render();$('appShell').hidden=true;$('loginScreen').hidden=false;$('loginPassword').value='';$('confirmPassword').value='';$('loginPassword').type='password';$('showPassword').setAttribute('aria-pressed','false');$('rememberLogin').checked=false;updateLoginMode();loginError(message);}
function enterApp(data){rows=data;mode='local';lastCalendarDay=today();setViewMonth(lastCalendarDay.slice(0,7));resetForm();render(lastCalendarDay);$('loginPassword').value='';$('confirmPassword').value='';$('loginScreen').hidden=true;$('appShell').hidden=false;loginError();}
function checkSession(){if(mode==='local'&&Date.now()>=expiresAt){showLogin('เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');return false;}return mode==='local';}

// Follow the Lao calendar only while the user is viewing/entering current dates.
let followDate=true, followMonth=true, lastCalendarDay='';
function setViewMonth(value, currentDay=today()){
  $('month').value=value;
  followMonth=value===currentDay.slice(0,7);
}
function syncCalendar(){
  if(!checkSession()||busy)return; // Do not change form values during an in-flight save.
  const day=today(), month=day.slice(0,7);
  let changed=day!==lastCalendarDay;
  lastCalendarDay=day;
  if(!editId){
    if(followDate&&$('date').value!==day){$('date').value=day;}
    if(followMonth&&$('month').value!==month){$('month').value=month;changed=true;}
  }
  if(changed)render(day);
}
function validateRows(data){if(!Array.isArray(data)||data.length>100000)throw Error('ข้อมูลรายการผิดรูปแบบหรือมากเกินไป');const seen=new Set();return data.map(r=>{if(!r||typeof r.id!=='string'||!r.id||r.id.length>200||seen.has(r.id)||typeof r.date!=='string'||!validDate(r.date)||!Number.isSafeInteger(r.amount)||r.amount<1||r.amount>999999999999||typeof r.createdAt!=='string'||!Number.isFinite(Date.parse(r.createdAt)))throw Error('พบรายการที่ผิดรูปแบบหรือ ID ซ้ำ');seen.add(r.id);return {id:r.id,date:r.date,amount:r.amount,createdAt:r.createdAt};});}
function readDemo(){const raw=storage.get(LOCAL);return raw?validateRows(JSON.parse(raw)):[];}
function error(message=''){ $('error').textContent=message;$('error').hidden=!message; }
function toast(message){clearTimeout(toastTimer);$('toastText').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2500);}
function setBusy(value){busy=value;for(const id of ['save','refresh','settings','logout','confirmDelete','manualMode','wheelMode','exportPDF'])$(id).disabled=value;document.querySelectorAll('.rowtools button').forEach(b=>b.disabled=value);}
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.slice(0,4)<'1900'||s.slice(0,4)>'9999')return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;}
function displayDate(s){const [y,m,d]=s.split('-');return `${d}/${m}/${y}`;}
function render(currentDay=today()){const month=$('month').value;const [y,m]=month.split('-');$('monthLabel').textContent=months[Number(m)-1]+' '+y;const filtered=rows.filter(r=>r.date.startsWith(month+'-')).sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt).localeCompare(String(a.createdAt)));const total=filtered.reduce((sum,r)=>sum+r.amount,0);$('total').textContent=fmt(total);$('tableTotal').textContent=fmt(total)+' ₭';$('todayTotal').textContent=fmt(rows.filter(r=>r.date===currentDay).reduce((s,r)=>s+r.amount,0))+' ₭';$('count').replaceChildren(document.createTextNode(fmt(filtered.length)+' '),Object.assign(document.createElement('small'),{textContent:'ครั้ง'}));$('historyCount').textContent=fmt(filtered.length)+' รายการ';$('empty').hidden=filtered.length>0;$('rows').replaceChildren();for(const r of filtered){const tr=document.createElement('tr');const date=document.createElement('td');date.textContent=displayDate(r.date);const money=document.createElement('td');money.className='right income';money.textContent='+'+fmt(r.amount);const actions=document.createElement('td'), group=document.createElement('div');group.className='rowtools';for(const [kind,label,path] of [['edit','แก้ไข','M13 5l6 6M4 20l4-1 13-13-4-4L4 15v5Z'],['remove','ลบ','M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6']]){const b=document.createElement('button');b.type='button';b.className='icon '+kind;b.title=label;b.setAttribute('aria-label',label+' '+displayDate(r.date)+' '+fmt(r.amount));b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>';b.disabled=busy;b.addEventListener('click',()=>kind==='edit'?startEdit(r):startDelete(r));group.append(b);}actions.append(group);tr.append(date,money,actions);$('rows').append(tr);}const status=$('status');status.classList.toggle('online',mode==='local');status.innerHTML='<i></i> บันทึกในเครื่อง';}
function resetForm(){editId=null;followDate=true;$('date').value=today();$('amount').value='';$('saveLabel').textContent='บันทึกรายได้';$('cancel').hidden=true;}
function startEdit(r){if(busy)return;editId=r.id;$('date').value=r.date;$('amount').value=fmt(r.amount);$('saveLabel').textContent='บันทึกการแก้ไข';$('cancel').hidden=false;$('amount').focus();$('entryForm').scrollIntoView({block:'nearest',behavior:'smooth'});}
function startDelete(r){if(busy)return;deleteId=r.id;$('deleteText').textContent=displayDate(r.date)+' · '+fmt(r.amount)+' ₭';$('deleteDialog').showModal();}
function newId(){return globalThis.crypto?.randomUUID?.()||'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
let pendingAdd=null;
async function mutate(action,data){if(!checkSession())throw Error('กรุณาเข้าสู่ระบบ');if(mode==='local'){let next=readDemo();if(action==='add'){if(!next.some(r=>r.id===data.id))next.push({...data,createdAt:new Date().toISOString()});}else if(action==='update'){if(!next.some(r=>r.id===data.id))throw Error('ไม่พบรายการ');next=next.map(r=>r.id===data.id?{...r,date:data.date,amount:data.amount}:r);}else if(action==='delete'){next=next.filter(r=>r.id!==data.id);}storage.set(LOCAL,JSON.stringify(next));rows=next;}}
$('entryForm').addEventListener('submit',async e=>{e.preventDefault();if(busy||!checkSession())return;syncCalendar();error();const date=$('date').value,amount=Number($('amount').value.replace(/,/g,''));if(!validDate(date)||!Number.isSafeInteger(amount)||amount<1||amount>999999999999){error('กรุณาเลือกวันที่และกรอกจำนวนเงินเต็มบวกไม่เกิน 999,999,999,999 กีบ');return;}const action=editId?'update':'add';const stayCurrent=action==='add'&&followDate&&followMonth;if(!editId&&(!pendingAdd||pendingAdd.date!==date||pendingAdd.amount!==amount||pendingAdd.mode!==mode))pendingAdd={id:newId(),date,amount,mode};const data={id:editId||pendingAdd.id,date,amount};setBusy(true);try{await mutate(action,data);pendingAdd=null;setViewMonth(stayCurrent?today().slice(0,7):date.slice(0,7));resetForm();render();toast(action==='add'?'บันทึกรายได้สำเร็จ':'แก้ไขสำเร็จ');}catch(e){if(action==='add'&&$('date').value===date&&date!==today())followDate=false;error(e.message);}finally{setBusy(false);syncCalendar();}});
$('date').addEventListener('input',()=>{if(!editId)followDate=$('date').value===today();});
$('date').addEventListener('change',()=>{if(!editId)followDate=$('date').value===today();});
$('amount').addEventListener('input',()=>{const v=$('amount').value.replace(/[^0-9]/g,'').slice(0,12);$('amount').value=v?fmt(Number(v)):'';});// Modal scroll-snap picker: draft selection is committed only by confirmation.
const WHEEL_STEP=20000, WHEEL_COUNT=25, WHEEL_ROW=44;
let wheelIndex=0, audioContext=null, lastTick=-Infinity;
const wheel=$('amountWheel'), wheelDialog=$('wheelDialog'), wheelOverlay=$('wheelOverlay');
const wheelIsOpen=()=>!wheelOverlay.hidden;
let wheelPreviousOverflow='';
function unlockAudio(){
  try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
    if(!audioContext)audioContext=new Audio();
    if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
  }catch{}
}
function wheelTick(){
  try{if(!audioContext||audioContext.state!=='running')return;
    const now=audioContext.currentTime;if(now-lastTick<0.035)return;lastTick=now;
    const oscillator=audioContext.createOscillator(), gain=audioContext.createGain();
    oscillator.type='sine';oscillator.frequency.setValueAtTime(950,now);oscillator.frequency.exponentialRampToValueAtTime(430,now+0.035);
    gain.gain.setValueAtTime(0.0001,now);gain.gain.exponentialRampToValueAtTime(0.12,now+0.003);gain.gain.exponentialRampToValueAtTime(0.0001,now+0.045);
    oscillator.connect(gain);gain.connect(audioContext.destination);oscillator.start(now);oscillator.stop(now+0.05);
  }catch{} // Audio is optional; selection always works without it.
}
for(let i=0;i<WHEEL_COUNT;i++){
  const option=document.createElement('div');option.className='wheelOption';option.id='wheel-option-'+i;
  option.setAttribute('role','option');option.setAttribute('aria-selected','false');option.textContent=fmt((i+1)*WHEEL_STEP);
  option.addEventListener('click',()=>selectWheel(i,true,true));wheel.append(option);
}
function selectWheel(index,move=true,sound=false){
  const next=Math.max(0,Math.min(WHEEL_COUNT-1,index));
  if(sound&&next!==wheelIndex)wheelTick();wheelIndex=next;
  if(move)wheel.scrollTop=wheelIndex*WHEEL_ROW;
  for(let i=0;i<WHEEL_COUNT;i++)wheel.children[i].setAttribute('aria-selected',String(i===wheelIndex));
  wheel.setAttribute('aria-activedescendant','wheel-option-'+wheelIndex);
  $('wheelPreview').textContent=fmt((wheelIndex+1)*WHEEL_STEP);
}
function syncWheel(sound=true){if(wheelIsOpen())selectWheel(Math.round(wheel.scrollTop/WHEEL_ROW),false,sound);}
$('manualMode').addEventListener('click',()=>{$('amount').focus();});
function closeWheel(){
  if(!wheelIsOpen())return;
  wheelOverlay.hidden=true;document.body.style.overflow=wheelPreviousOverflow;
  $('wheelMode').setAttribute('aria-expanded','false');
  try{$('wheelMode').focus({preventScroll:true});}catch{$('wheelMode').focus();}
}
function openWheel(){
  if(busy||wheelIsOpen())return;
  const previous=Number($('amount').value.replace(/,/g,''));
  $('amount').blur();wheelPreviousOverflow=document.body.style.overflow;
  wheelOverlay.hidden=false;document.body.style.overflow='hidden';
  $('wheelMode').setAttribute('aria-expanded','true');
  selectWheel(Math.round(previous/WHEEL_STEP)-1,true,false);
  try{wheelDialog.focus({preventScroll:true});}catch{wheelDialog.focus();}
  unlockAudio();
}
$('wheelMode').setAttribute('aria-expanded','false');
$('wheelMode').addEventListener('click',openWheel);
$('wheelConfirm').addEventListener('click',()=>{syncWheel(false);$('amount').value=fmt((wheelIndex+1)*WHEEL_STEP);closeWheel();});
wheel.addEventListener('scroll',()=>syncWheel(true),{passive:true});
wheel.addEventListener('keydown',e=>{if(!wheelIsOpen())return;let next=wheelIndex;switch(e.key){case 'ArrowUp':next--;break;case 'ArrowDown':next++;break;case 'PageUp':next-=3;break;case 'PageDown':next+=3;break;case 'Home':next=0;break;case 'End':next=WHEEL_COUNT-1;break;default:return;}e.preventDefault();selectWheel(next,true,true);});
wheelOverlay.addEventListener('click',e=>{if(e.target===wheelOverlay)closeWheel();});
document.addEventListener('keydown',e=>{
  if(!wheelIsOpen())return;
  if(e.key==='Escape'){e.preventDefault();closeWheel();return;}
  if(e.key==='Tab'){
    const nodes=[...wheelDialog.querySelectorAll('button:not([disabled]), [tabindex="0"]')];
    const first=nodes[0], last=nodes[nodes.length-1];
    if(e.shiftKey&&(document.activeElement===first||!nodes.includes(document.activeElement))){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&(document.activeElement===last||!nodes.includes(document.activeElement))){e.preventDefault();first.focus();}
  }
});
$('historyToggle').addEventListener('click',()=>{const open=$('historyBody').hidden;$('historyBody').hidden=!open;$('historyToggle').setAttribute('aria-expanded',String(open));});
$('cancel').addEventListener('click',()=>{resetForm();syncCalendar();});
$('confirmDelete').addEventListener('click',async()=>{if(busy||!deleteId||!checkSession())return;setBusy(true);error();try{await mutate('delete',{id:deleteId});if(editId===deleteId)resetForm();deleteId=null;$('deleteDialog').close();render();toast('ลบรายการสำเร็จ');}catch(e){$('deleteDialog').close();error(e.message);}finally{setBusy(false);syncCalendar();}});
function shiftMonth(delta){syncCalendar();const [y,m]=$('month').value.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+delta,1));setViewMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}`);render();} $('prev').onclick=()=>shiftMonth(-1);$('next').onclick=()=>shiftMonth(1);$('current').onclick=()=>{setViewMonth(today().slice(0,7));render();};$('month').onchange=()=>{setViewMonth($('month').value||today().slice(0,7));render();};
$('refresh').onclick=async()=>{if(busy||!checkSession())return;setBusy(true);error();try{rows=readDemo();render();toast('อัปเดตข้อมูลแล้ว');}catch(e){error(e.message);}finally{setBusy(false);syncCalendar();}};
function settingsError(message=''){$('settingsError').textContent=message;$('settingsError').hidden=!message;}
$('settings').onclick=()=>{if(!checkSession())return;settingsError();$('accountStatus').textContent='LocalStorage · ข้อมูลอยู่ในเครื่องนี้';$('sessionStatus').textContent='ล็อกหน้าเว็บไว้ถึง '+new Date(expiresAt).toLocaleString('th-TH',{timeZone:'Asia/Vientiane'});$('settingsDialog').showModal();};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{if(!busy){if(b.dataset.close==='wheelDialog')closeWheel();else $(b.dataset.close).close();}});
$('showPassword').onclick=()=>{const visible=$('loginPassword').type==='password';$('loginPassword').type=visible?'text':'password';$('showPassword').setAttribute('aria-pressed',String(visible));$('showPassword').setAttribute('aria-label',visible?'ซ่อนรหัสผ่าน':'แสดงรหัสผ่าน');};
$('loginForm').onsubmit=async e=>{e.preventDefault();if(authBusy)return;loginError();const password=$('loginPassword').value, remember=$('rememberLogin').checked;authControls(true);try{let c=credential();const data=readDemo();if(!c){if(password.length<8)throw Error('รหัสผ่านต้องมีอย่างน้อย 8 ตัว');if(password!==$('confirmPassword').value)throw Error('รหัสผ่านทั้งสองช่องไม่ตรงกัน');c=await makeCredential(password);if(credential())throw Error('มีการตั้งรหัสผ่านจากอีกแท็บแล้ว กรุณาเข้าสู่ระบบใหม่');storage.set(CREDENTIAL,JSON.stringify(c));}else if(await hashPassword(password,c.salt)!==c.hash)throw Error('รหัสผ่านไม่ถูกต้อง');if(credential()?.revision!==c.revision)throw Error('รหัสผ่านถูกเปลี่ยน กรุณาเข้าสู่ระบบใหม่');sessionRevision=c.revision;saveSession(remember);enterApp(data);}catch(e){loginError(e.message);}finally{$('loginPassword').value='';$('confirmPassword').value='';authControls(false);try{updateLoginMode()}catch(e){loginError(e.message);}}};
$('logout').onclick=()=>{if(!busy&&!authBusy)showLogin();};
$('changePassword').onclick=()=>{if(!checkSession())return;$('settingsDialog').close();$('passwordForm').reset();$('passwordError').hidden=true;$('passwordDialog').showModal();};
$('passwordForm').onsubmit=async e=>{e.preventDefault();if(authBusy||!checkSession())return;const err=$('passwordError');err.hidden=true;authBusy=true;const submit=e.target.querySelector('button[type=submit]');submit.disabled=true;try{const c=credential(), next=$('newPassword').value;if(next.length<8||next!==$('repeatPassword').value)throw Error('รหัสใหม่ต้องมีอย่างน้อย 8 ตัว และตรงกันทั้งสองช่อง');if(await hashPassword($('oldPassword').value,c.salt)!==c.hash)throw Error('รหัสผ่านปัจจุบันไม่ถูกต้อง');const newC=await makeCredential(next);if(!checkSession()||credential()?.revision!==c.revision)throw Error('กรุณาเข้าสู่ระบบใหม่');storage.set(CREDENTIAL,JSON.stringify(newC));$('passwordForm').reset();showLogin('เปลี่ยนรหัสผ่านแล้ว กรุณาเข้าสู่ระบบใหม่');}catch(e){err.textContent=e.message;err.hidden=false;}finally{authBusy=false;submit.disabled=false;}};
// Safari may ignore a synthetic download or open PDFs in its viewer. Keep a real
// link and use the native file share sheet when available, without a server.
let activePDF=null;
const ua=navigator.userAgent||'';
const appleMobile=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1);
const safariLike=(/Safari/i.test(ua)||navigator.standalone===true)&&!/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg\/|OPR\/|Android/i.test(ua);
function clearPDF(){if(activePDF){URL.revokeObjectURL(activePDF.url);activePDF=null;}$('pdfFallback').hidden=true;$('pdfDownload').removeAttribute('href');$('pdfPreview').removeAttribute('href');$('pdfFilename').textContent='';}
function canSharePDF(file){try{return !!(file&&navigator.share&&navigator.canShare&&navigator.canShare({files:[file]}));}catch{return false;}}
function sharePDF(report){if(!report||report!==activePDF||!checkSession())return;if(!canSharePDF(report.file)){$('pdfHelp').textContent='เลือกดาวน์โหลดไฟล์ หรือเปิด PDF แล้วกดแชร์ > บันทึกไปยังไฟล์';return;}
  const fail=e=>{if(report!==activePDF)return;$('pdfHelp').textContent=e?.name==='AbortError'?'ยังไม่ได้เลือกบันทึกไฟล์ คุณสามารถกดบันทึกไปยังไฟล์อีกครั้ง':'เปิดเมนูบันทึกไม่ได้ ให้ลองกดบันทึกไปยังไฟล์อีกครั้ง หรือเปิด PDF แล้วกดแชร์';};
  try{Promise.resolve(navigator.share({files:[report.file]})).then(()=>{if(report===activePDF)$('pdfHelp').textContent='หากยังไม่ได้บันทึก สามารถเลือกวิธีด้านล่างได้';},fail);}catch(e){fail(e);}
}
function preparePDF(blob,name){clearPDF();const url=URL.createObjectURL(blob);let file=null;try{file=new File([blob],name,{type:'application/pdf'});}catch{}activePDF={url,file};$('pdfFilename').textContent=name;$('pdfDownload').href=url;$('pdfDownload').download=name;$('pdfPreview').href=url;$('sharePDF').hidden=!canSharePDF(file);$('pdfHelp').textContent='หากยังไม่ได้บันทึก ให้เลือกวิธีด้านล่าง หรือเปิด PDF แล้วกดแชร์ > บันทึกไปยังไฟล์';$('pdfFallback').hidden=false;return activePDF;}
$('closePDF').onclick=clearPDF;
$('sharePDF').onclick=()=>sharePDF(activePDF);
for(const id of ['pdfDownload','pdfPreview'])$(id).addEventListener('click',e=>{if(!activePDF||!checkSession())e.preventDefault();});
function downloadFile(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';document.body.append(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(url);},120000);}
$('exportPDF').onclick=()=>{if(busy||!checkSession())return;syncCalendar();const month=$('month').value;setBusy(true);error();try{const data=readDemo().filter(r=>r.date.startsWith(month+'-')).sort((a,b)=>a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt));const blob=window.makeMonthlyPDF(month,months[Number(month.slice(5))-1]+' '+month.slice(0,4),data);if(!checkSession())return;const name='MY-TIP-'+month+'.pdf';if(safariLike){const report=preparePDF(blob,name);if(appleMobile&&canSharePDF(report.file)){sharePDF(report);}else{$('pdfDownload').click();}}else{clearPDF();downloadFile(blob,name);toast('ส่งคำสั่งดาวน์โหลด PDF แล้ว');}}catch(e){error('สร้าง PDF ไม่สำเร็จ: '+e.message);toast('สร้าง PDF ไม่สำเร็จ');}finally{setBusy(false);syncCalendar();}};
function resumeSession(){const c=credential();let saved;try{saved=JSON.parse(storage.get(SESSIONKEY)||'null')}catch{}if(c&&saved?.revision===c.revision&&Number.isFinite(saved.expiresAt)&&saved.expiresAt>Date.now()&&saved.expiresAt<=Date.now()+7*86400000){expiresAt=saved.expiresAt;sessionRevision=c.revision;enterApp(readDemo());}else clearSavedSession();}
lastCalendarDay=today();setViewMonth(lastCalendarDay.slice(0,7),lastCalendarDay);resetForm();render(lastCalendarDay);try{updateLoginMode();resumeSession();}catch(e){loginError('เปิดข้อมูลในเครื่องไม่ได้: '+e.message);}
setInterval(syncCalendar,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncCalendar();});window.addEventListener('focus',syncCalendar);window.addEventListener('pageshow',syncCalendar);
window.addEventListener('storage',e=>{if(mode!=='local')return;if(e.key===CREDENTIAL||e.key===null){showLogin('รหัสผ่านหรือข้อมูลการเข้าสู่ระบบถูกเปลี่ยน');return;}if(e.key===SESSIONKEY&&e.oldValue&&!e.newValue){showLogin('ออกจากระบบจากอีกแท็บ');return;}if(e.key===LOCAL){try{rows=readDemo();render();}catch(err){error(err.message);}}});
