'use strict';
// Standalone image-based A4 PDF, rendered with device fonts.
window.makeMonthlyPDF=function(month,label,rows){
  // Keep PDF generation in the click event, preserving Safari user activation.
  const f=n=>Number(n).toLocaleString('en-US'),per=28,count=Math.max(1,Math.ceil(rows.length/per));
  const total=rows.reduce((a,r)=>a+BigInt(r.amount),0n).toLocaleString('en-US');
  const encoder=new TextEncoder(),pieces=[],offsets=[0];let pos=0;
  const push=x=>{const b=typeof x==='string'?encoder.encode(x):x;pieces.push(b);pos+=b.length;};
  const obj=(id,contents)=>{offsets[id]=pos;push(`${id} 0 obj\n`);for(const x of contents)push(x);push('\nendobj\n');};
  push('%PDF-1.4\n');obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);obj(2,[`<< /Type /Pages /Count ${count} /Kids [${Array.from({length:count},(_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`]);
  for(let p=0;p<count;p++){
    const c=document.createElement('canvas');c.width=1240;c.height=1754;const ctx=c.getContext('2d');if(!ctx)throw Error('อุปกรณ์ไม่รองรับ Canvas');
    ctx.scale(2,2);const blue='#0284c7',navy='#16273b',muted='#637488';
    function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
    function text(str,x,y,size=13,color=navy,bold=false,align='left'){ctx.font=`${bold?'700':'400'} ${size}px -apple-system, "Noto Sans Thai", "Segoe UI", Tahoma, sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(str,x,y);}
    rect(0,0,620,877,'#fff');rect(0,0,620,7,blue);text('MY-TIP',36,48,25,blue,true);text('MONTHLY REPORT',584,45,10,muted,true,'right');text('รายงานรายได้จากทิป',36,78,21,navy,true);text('ประจำเดือน '+label,36,100,14,muted);
    rect(36,116,548,71,'#eaf8ff');text('รายได้รวมประจำเดือน',50,137,12,blue);text(total+' LAK',50,169,24,blue,true);text(f(rows.length)+' รายการ',570,163,13,muted,false,'right');
    const y0=201;rect(36,y0,548,28,'#eef3f8');text('ลำดับ',48,y0+18,11,muted,true);text('วันที่',116,y0+18,11,muted,true);text('จำนวนเงิน (LAK)',570,y0+18,11,muted,true,'right');
    const subset=rows.slice(p*per,(p+1)*per);subset.forEach((r,i)=>{const y=y0+28+i*20;if(i%2===1)rect(36,y,548,20,'#f8fafc');const [yy,mm,dd]=r.date.split('-');text(f(p*per+i+1),48,y+14,12);text(`${dd}/${mm}/${yy}`,116,y+14,12);text(f(r.amount),570,y+14,12,navy,false,'right');});
    if(!subset.length)text('ไม่มีรายการรายได้ในเดือนนี้',310,y0+65,13,muted,false,'center');
    rect(36,803,548,1,'#e4eaf0');text('MY-TIP • '+month,36,826,10,muted);text('หน้า '+(p+1)+' / '+count,584,826,10,muted,false,'right');text('รายงานจากข้อมูลที่จัดเก็บในเครื่อง',36,845,10,muted);
    const raw=atob(c.toDataURL('image/jpeg',0.94).split(',')[1]);const image=Uint8Array.from(raw,s=>s.charCodeAt(0));const page=3+p*3,im=page+1,stream=page+2;
    obj(page,[`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${stream} 0 R >>`]);
    obj(im,[`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,image,'\nendstream']);
    const commands='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';obj(stream,[`<< /Length ${encoder.encode(commands).length} >>\nstream\n`,commands,'endstream']);c.width=c.height=1;
  }
  const xref=pos;push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);for(let i=1;i<offsets.length;i++)push(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);return new Blob(pieces,{type:'application/pdf'});
};
