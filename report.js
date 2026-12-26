'use strict';
// Standalone image-based A4 PDF, rendered with device fonts.
window.makeMonthlyPDF=function(month,label,rows){
  // Keep PDF generation in the click event, preserving Safari user activation.
  const f=n=>BigInt(n).toLocaleString('en-US'),per=20,count=Math.max(1,Math.ceil(rows.length/per));
  const total=rows.reduce((a,r)=>a+BigInt(r.amount),0n).toLocaleString('en-US');
  const encoder=new TextEncoder(),pieces=[],offsets=[0];let pos=0;
  const push=x=>{const b=typeof x==='string'?encoder.encode(x):x;pieces.push(b);pos+=b.length;};
  const obj=(id,contents)=>{offsets[id]=pos;push(`${id} 0 obj\n`);for(const x of contents)push(x);push('\nendobj\n');};
  push('%PDF-1.4\n');obj(1,['<< /Type /Catalog /Pages 2 0 R >>']);obj(2,[`<< /Type /Pages /Count ${count} /Kids [${Array.from({length:count},(_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`]);
  for(let p=0;p<count;p++){
    const c=document.createElement('canvas');c.width=1240;c.height=1754;const ctx=c.getContext('2d');if(!ctx)throw Error('อุปกรณ์ไม่รองรับ Canvas');
    ctx.scale(2,2);
    const blue='#17659c',navy='#182d43',muted='#596b7e',line='#dce5ed',pale='#f0f7fc';
    const L=36,R=584,W=548;
    function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
    function round(x,y,w,h,r,color,border){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();ctx.fillStyle=color;ctx.fill();if(border){ctx.strokeStyle=border;ctx.lineWidth=0.8;ctx.stroke();}}
    function text(str,x,y,size=13,color=navy,bold=false,align='left',maxWidth=0){ctx.font=`${bold?'700':'400'} ${size}px -apple-system, "Noto Sans Thai", "Segoe UI", Tahoma, sans-serif`;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';if(maxWidth>0)ctx.fillText(str,x,y,maxWidth);else ctx.fillText(str,x,y);}
    // Compact letterhead, with a wallet mark drawn directly on Canvas.
    rect(0,0,620,877,'#fff');rect(0,0,620,5,blue);
    round(L,30,38,38,9,blue);
    ctx.strokeStyle='#fff';ctx.lineWidth=1.8;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();ctx.moveTo(44,42);ctx.lineTo(44,40);ctx.quadraticCurveTo(44,38,47,38);ctx.lineTo(62,38);ctx.stroke();
    ctx.beginPath();ctx.moveTo(44,43);ctx.lineTo(63,43);ctx.quadraticCurveTo(66,43,66,46);ctx.lineTo(66,57);ctx.quadraticCurveTo(66,60,63,60);ctx.lineTo(47,60);ctx.quadraticCurveTo(44,60,44,57);ctx.closePath();ctx.stroke();
    ctx.beginPath();ctx.moveTo(66,49);ctx.lineTo(60,49);ctx.quadraticCurveTo(56,49,56,53);ctx.quadraticCurveTo(56,56,60,56);ctx.lineTo(66,56);ctx.stroke();
    text('MY-TIP',85,48,21,navy,true);text('บันทึกรายได้จากทิป',86,63,10,muted);
    text('MONTHLY REPORT',R,45,10,blue,true,'right');text(month,R,62,13,muted,false,'right');
    rect(L,81,W,0.8,line);
    text('รายงานรายได้จากทิป',L,112,23,navy,true);text('ประจำเดือน '+label,L,134,14,muted);
    // Monthly total remains clearly labeled on every page.
    round(L,149,W,78,10,pale,line);rect(400,162,0.8,52,'#ccdce9');
    text('รายได้รวมประจำเดือน',52,172,12,blue,true);text(total,52,207,29,navy,true,'left',290);text('LAK',382,205,12,blue,true,'right');
    text('จำนวนรายการทั้งหมด',416,172,11,muted);text(f(rows.length),416,205,25,navy,true);text('รายการ',568,204,12,muted,false,'right');
    const subset=rows.slice(p*per,(p+1)*per), y0=258, head=30,rh=24;
    text('รายละเอียดรายได้',L,247,14,navy,true);
    text(subset.length?'รายการ '+f(p*per+1)+'–'+f(p*per+subset.length)+' / '+f(rows.length):'0 รายการ',R,247,11,muted,false,'right');
    round(L,y0,W,head,5,blue);
    text('ลำดับ',69,y0+19,11,'#fff',true,'center');text('วันที่ได้รับ',117,y0+19,12,'#fff',true);text('จำนวนเงิน (LAK)',568,y0+19,12,'#fff',true,'right');
    subset.forEach((r,i)=>{const y=y0+head+i*rh;if(i%2===1)rect(L,y,W,rh,'#f6f9fc');rect(L,y+rh-0.6,W,0.6,line);const [yy,mm,dd]=r.date.split('-');text(f(p*per+i+1),69,y+16,12,muted,false,'center');text(`${dd}/${mm}/${yy}`,117,y+16,13,navy);text(f(r.amount),568,y+16,13,navy,true,'right',250);});
    let bottom=y0+head+subset.length*rh;
    if(!subset.length){text('ไม่มีรายการรายได้ในเดือนนี้',310,bottom+31,13,muted,false,'center');bottom+=55;rect(L,bottom,W,0.8,line);}
    if(count>1){const pageTotal=subset.reduce((sum,r)=>sum+BigInt(r.amount),0n);text('ยอดรวมเฉพาะหน้านี้',L+12,bottom+23,12,muted,true);text(f(pageTotal)+' LAK',R-16,bottom+23,14,blue,true,'right',280);}
    else{round(L,bottom+9,W,36,5,pale);text('รวมทั้งหมด',L+12,bottom+32,13,blue,true);text(total+' LAK',R-16,bottom+32,15,blue,true,'right',300);}
    // Fixed footer: page number never moves with the table.
    rect(L,819,W,0.8,line);text('MY-TIP  |  รายงานจากข้อมูลที่จัดเก็บในเครื่อง',L,840,10,muted);text('หน้า '+f(p+1)+' / '+f(count),R,840,11,navy,true,'right');
    const raw=atob(c.toDataURL('image/jpeg',0.94).split(',')[1]);const image=Uint8Array.from(raw,s=>s.charCodeAt(0));const page=3+p*3,im=page+1,stream=page+2;
    obj(page,[`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${stream} 0 R >>`]);
    obj(im,[`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,image,'\nendstream']);
    const commands='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';obj(stream,[`<< /Length ${encoder.encode(commands).length} >>\nstream\n`,commands,'endstream']);c.width=c.height=1;
  }
  const xref=pos;push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);for(let i=1;i<offsets.length;i++)push(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);return new Blob(pieces,{type:'application/pdf'});
};
