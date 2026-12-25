'use strict';
const $=id=>document.getElementById(id), fmt=n=>Number(n).toLocaleString('en-US'), pad=n=>String(n).padStart(2,'0');
const laoFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Vientiane',year:'numeric',month:'2-digit',day:'2-digit'});
const laoDate=()=>laoFormatter.formatToParts(new Date()).reduce((a,p)=>(a[p.type]=p.value,a),{});
const today=()=>{const d=laoDate();return `${d.year}-${d.month}-${d.day}`};
const months=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const storage={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){localStorage.setItem(k,v)}};
const LOCAL='mytip.demo.v1', URLKEY='mytip.url.v1';
let rows=[], mode='demo', apiUrl=storage.get(URLKEY)||(window.MY_TIP_CONFIG||{}).apiUrl||'', token='', busy=false, editId=null, deleteId=null, toastTimer;
// Follow the Lao calendar only while the user is viewing/entering current dates.
let followDate=true, followMonth=true, lastCalendarDay='';
function setViewMonth(value, currentDay=today()){
  $('month').value=value;
  followMonth=value===currentDay.slice(0,7);
}
function syncCalendar(){
  if(busy)return; // Do not change form values during an in-flight save.
  const day=today(), month=day.slice(0,7);
  let changed=day!==lastCalendarDay;
  lastCalendarDay=day;
  if(!editId){
    if(followDate&&$('date').value!==day){$('date').value=day;}
    if(followMonth&&$('month').value!==month){$('month').value=month;changed=true;}
  }
  if(changed)render(day);
}
function readDemo(){const raw=storage.get(LOCAL);if(!raw)return [];const data=JSON.parse(raw);if(!Array.isArray(data))throw Error('ข้อมูลในเครื่องผิดรูปแบบ');return data;}
function error(message=''){ $('error').textContent=message;$('error').hidden=!message; }
function toast(message){clearTimeout(toastTimer);$('toastText').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2500);}
function setBusy(value){busy=value;for(const id of ['save','refresh','settings','connect','demo','confirmDelete','manualMode','wheelMode'])$(id).disabled=value;document.querySelectorAll('.rowtools button').forEach(b=>b.disabled=value);}
function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s.slice(0,4)<'1900'||s.slice(0,4)>'9999')return false;const d=new Date(s+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===s;}
function displayDate(s){const [y,m,d]=s.split('-');return `${d}/${m}/${y}`;}
function safeURL(s){const u=new URL(s);if(u.origin!=='https://script.google.com'||!/^\/macros\/s\/[\w-]+\/exec$/.test(u.pathname)||u.search||u.hash)throw Error('กรุณาใช้ URL ของ Google Apps Script ที่ลงท้าย /exec');return u.href;}
async function request(action,payload={},url=apiUrl,key=token){const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),20000);try{const res=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,token:key,...payload}),redirect:'follow',credentials:'omit',signal:controller.signal});if(!res.ok)throw Error('Google ตอบกลับ HTTP '+res.status);const result=await res.json().catch(()=>{throw Error('ไม่ได้รับ JSON จาก Google กรุณาตรวจสอบ Deployment และสิทธิ์เข้าถึง')});if(!result.ok)throw Error(result.error||'เชื่อมต่อไม่สำเร็จ');if(!Array.isArray(result.rows))throw Error('ข้อมูลจาก Google ผิดรูปแบบ');return result.rows;}catch(e){if(e.name==='AbortError')throw Error('หมดเวลารอ Google กรุณารีเฟรชตรวจสอบก่อนบันทึกซ้ำ');if(e instanceof TypeError)throw Error('เชื่อมต่อ Google ไม่ได้ ตรวจสอบอินเทอร์เน็ต, URL และการ Deploy');throw e;}finally{clearTimeout(timeout);}}
function render(currentDay=today()){const month=$('month').value;const [y,m]=month.split('-');$('monthLabel').textContent=months[Number(m)-1]+' '+y;const filtered=rows.filter(r=>r.date.startsWith(month+'-')).sort((a,b)=>b.date.localeCompare(a.date)||String(b.createdAt).localeCompare(String(a.createdAt)));const total=filtered.reduce((sum,r)=>sum+r.amount,0);$('total').textContent=fmt(total);$('tableTotal').textContent=fmt(total)+' ₭';$('todayTotal').textContent=fmt(rows.filter(r=>r.date===currentDay).reduce((s,r)=>s+r.amount,0))+' ₭';$('count').replaceChildren(document.createTextNode(fmt(filtered.length)+' '),Object.assign(document.createElement('small'),{textContent:'ครั้ง'}));$('historyCount').textContent=fmt(filtered.length)+' รายการ';$('empty').hidden=filtered.length>0;$('rows').replaceChildren();for(const r of filtered){const tr=document.createElement('tr');const date=document.createElement('td');date.textContent=displayDate(r.date);const money=document.createElement('td');money.className='right income';money.textContent='+'+fmt(r.amount);const actions=document.createElement('td'), group=document.createElement('div');group.className='rowtools';for(const [kind,label,path] of [['edit','แก้ไข','M13 5l6 6M4 20l4-1 13-13-4-4L4 15v5Z'],['remove','ลบ','M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6']]){const b=document.createElement('button');b.type='button';b.className='icon '+kind;b.title=label;b.setAttribute('aria-label',label+' '+displayDate(r.date)+' '+fmt(r.amount));b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>';b.disabled=busy;b.addEventListener('click',()=>kind==='edit'?startEdit(r):startDelete(r));group.append(b);}actions.append(group);tr.append(date,money,actions);$('rows').append(tr);}const status=$('status');status.classList.toggle('online',mode==='cloud');status.innerHTML='<i></i> '+(mode==='cloud'?'เชื่อม Google Sheets':'โหมดทดลอง · บันทึกในเครื่อง');}
function resetForm(){editId=null;followDate=true;$('date').value=today();$('amount').value='';$('saveLabel').textContent='บันทึกรายได้';$('cancel').hidden=true;}
function startEdit(r){if(busy)return;editId=r.id;$('date').value=r.date;$('amount').value=fmt(r.amount);$('saveLabel').textContent='บันทึกการแก้ไข';$('cancel').hidden=false;$('amount').focus();$('entryForm').scrollIntoView({block:'nearest',behavior:'smooth'});}
function startDelete(r){if(busy)return;deleteId=r.id;$('deleteText').textContent=displayDate(r.date)+' · '+fmt(r.amount)+' ₭';$('deleteDialog').showModal();}
function newId(){return globalThis.crypto?.randomUUID?.()||'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
let pendingAdd=null;
async function mutate(action,data){if(mode==='cloud'){rows=await request(action,data);}else{let next=readDemo();if(action==='add'){if(!next.some(r=>r.id===data.id))next.push({...data,createdAt:new Date().toISOString()});}else if(action==='update'){if(!next.some(r=>r.id===data.id))throw Error('ไม่พบรายการ');next=next.map(r=>r.id===data.id?{...r,date:data.date,amount:data.amount}:r);}else if(action==='delete'){next=next.filter(r=>r.id!==data.id);}storage.set(LOCAL,JSON.stringify(next));rows=next;}}
$('entryForm').addEventListener('submit',async e=>{e.preventDefault();if(busy)return;syncCalendar();error();const date=$('date').value,amount=Number($('amount').value.replace(/,/g,''));if(!validDate(date)||!Number.isSafeInteger(amount)||amount<1||amount>999999999999){error('กรุณาเลือกวันที่และกรอกจำนวนเงินเต็มบวกไม่เกิน 999,999,999,999 กีบ');return;}const action=editId?'update':'add';const stayCurrent=action==='add'&&followDate&&followMonth;if(!editId&&(!pendingAdd||pendingAdd.date!==date||pendingAdd.amount!==amount||pendingAdd.mode!==mode))pendingAdd={id:newId(),date,amount,mode};const data={id:editId||pendingAdd.id,date,amount};setBusy(true);try{await mutate(action,data);pendingAdd=null;setViewMonth(stayCurrent?today().slice(0,7):date.slice(0,7));resetForm();render();toast(action==='add'?'บันทึกรายได้สำเร็จ':'แก้ไขสำเร็จ');}catch(e){if(action==='add'&&$('date').value===date&&date!==today())followDate=false;error(e.message);}finally{setBusy(false);syncCalendar();}});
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
$('confirmDelete').addEventListener('click',async()=>{if(busy||!deleteId)return;setBusy(true);error();try{await mutate('delete',{id:deleteId});if(editId===deleteId)resetForm();deleteId=null;$('deleteDialog').close();render();toast('ลบรายการสำเร็จ');}catch(e){$('deleteDialog').close();error(e.message);}finally{setBusy(false);syncCalendar();}});
function shiftMonth(delta){syncCalendar();const [y,m]=$('month').value.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+delta,1));setViewMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}`);render();} $('prev').onclick=()=>shiftMonth(-1);$('next').onclick=()=>shiftMonth(1);$('current').onclick=()=>{setViewMonth(today().slice(0,7));render();};$('month').onchange=()=>{setViewMonth($('month').value||today().slice(0,7));render();};
$('refresh').onclick=async()=>{if(busy)return;setBusy(true);error();try{rows=mode==='cloud'?await request('list'):readDemo();render();toast('อัปเดตข้อมูลแล้ว');}catch(e){error(e.message);}finally{setBusy(false);syncCalendar();}};
$('settings').onclick=()=>{$('apiUrl').value=apiUrl;$('token').value='';$('settingsDialog').showModal();};document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{if(!busy){if(b.dataset.close==='wheelDialog')closeWheel();else $(b.dataset.close).close();}});
$('settingsForm').onsubmit=async e=>{e.preventDefault();if(busy)return;const key=$('token').value.trim();let url;try{url=safeURL($('apiUrl').value.trim());if(key.length<32)throw Error('กรุณากรอกรหัสเข้าถึงจาก setup ให้ครบ');}catch(e){$('settingsDialog').close();error(e.message);return;}setBusy(true);error();try{const result=await request('list',{},url,key);apiUrl=url;token=key;mode='cloud';rows=result;try{storage.set(URLKEY,url)}catch{}pendingAdd=null;resetForm();$('settingsDialog').close();render();toast('เชื่อมต่อ Google Sheets สำเร็จ');}catch(e){$('settingsDialog').close();error(e.message);}finally{$('token').value='';setBusy(false);syncCalendar();}};
$('demo').onclick=()=>{if(busy)return;try{rows=readDemo();mode='demo';token='';pendingAdd=null;resetForm();$('settingsDialog').close();error();render();toast('ใช้โหมดทดลองแล้ว');}catch(e){$('settingsDialog').close();error(e.message);}};
lastCalendarDay=today();setViewMonth(lastCalendarDay.slice(0,7),lastCalendarDay);resetForm();try{rows=readDemo();}catch(e){error(e.message);}render(lastCalendarDay);
// Background timers may pause on iOS; reconcile immediately on return.
setInterval(syncCalendar,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncCalendar();});
window.addEventListener('focus',syncCalendar);
window.addEventListener('pageshow',syncCalendar);
if(apiUrl){$('apiUrl').value=apiUrl;$('settingsDialog').showModal();}
