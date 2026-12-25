# MY-TIP V1.0
เว็บบันทึกรายได้จากทิป (LAK) — HTML / CSS / JavaScript / GitHub Pages / Google Apps Script / Google Sheets

## 1. ทดลอง UI ก่อน (ยังไม่ต้องตั้งฐานข้อมูล)
1. แตก ZIP แล้วเข้าโฟลเดอร์ MY-TIP
2. เปิด index.html ใน Chrome/Edge หรือเปิดโฟลเดอร์ผ่าน VS Code + Live Server (แนะนำ เพราะ file:// อาจจำกัด LocalStorage ในบางเบราว์เซอร์)
3. เลือกวันที่ กรอกเงิน เช่น 20,000 แล้วกดบันทึก ลองเพิ่ม แก้ไข ลบ และเลื่อนเดือน
4. โหมดทดลองเก็บใน LocalStorage ของเบราว์เซอร์นั้น ไม่ใช่ Google Sheets และไม่มีการย้ายข้อมูลทดลองไปฐานจริงอัตโนมัติ

## 2. สร้างฐานข้อมูล Google Sheets
1. เข้า https://sheets.google.com แล้วสร้าง Spreadsheet เปล่าชื่อ MY-TIP Database
2. ไม่ต้องเปิดการแชร์สาธารณะ และไม่ต้องสร้างหัวตารางเอง
3. เลือก Extensions > Apps Script (ส่วนขยาย > Apps Script)
4. ลบโค้ดตัวอย่างใน Code.gs แล้วคัดลอกเนื้อหาทั้งหมดจาก google-apps-script/Code.gs ไปวาง กด Save
5. ที่ dropdown เลือกฟังก์ชัน setup แล้วกด Run ให้สิทธิ์ตามบัญชีของคุณ (ตรวจสอบว่าเป็นโครงการที่คุณสร้างเอง)
6. ดู Execution log ด้านล่าง คัดลอกค่าหลัง MY-TIP ACCESS TOKEN: เก็บไว้ส่วนตัว เช่นในตัวจัดการรหัสผ่าน ห้ามโพสต์ขึ้น GitHub หรือส่งให้ผู้อื่น
7. กลับ Google Sheets จะมีแท็บ Income พร้อม ID, Date, Amount, Created At และ timezone ลาว
   - setup รันซ้ำได้โดยไม่ลบข้อมูลเดิมและใช้ token เดิม
   - หากต้องการเปลี่ยน token ให้ไปที่ Apps Script > Project Settings > Script properties แล้วลบ ACCESS_TOKEN เท่านั้น จากนั้นรัน setup ใหม่ เก็บรหัสใหม่

## 3. Deploy Backend
1. ใน Apps Script เลือก Deploy > New deployment > Select type > Web app
2. Description: MY-TIP V1.0
3. Execute as: Me
4. Who has access: Anyone (ไม่ใช่ Anyone with Google account)
5. Deploy และคัดลอก Web app URL ที่ลงท้าย /exec (ไม่ใช่ /dev)
6. เปิด URL ในเบราว์เซอร์ จะเห็นข้อความ JSON ของ API ไม่ใช่รายการรายได้

สำคัญ: endpoint ต้องเปิดให้เรียกข้ามโดเมนได้ แต่ทุกคำสั่งอ่าน/เพิ่ม/แก้ไข/ลบจะตรวจรหัสเข้าถึงส่วนตัวฝั่ง Apps Script เสมอ ไม่ได้ใช้ Google login เป็นระบบล็อกอินในเวอร์ชันนี้ อย่าแชร์รหัสกับผู้อื่น อย่าเปิด Sheet สาธารณะ หากบัญชี Workspace ไม่อนุญาต Anyone จะต้องใช้บัญชีหรือสถาปัตยกรรมที่รองรับ ไม่ควรลดความปลอดภัยเพื่อแก้ปัญหา

## 4. อัปโหลด GitHub Pages
1. เข้า https://github.com/new สร้าง repository ชื่อ my-tip (Public สำหรับ GitHub Pages ฟรีตามปกติ)
2. อัปโหลดไฟล์หน้าเว็บ 5 ไฟล์ที่อยู่ระดับบนสุด: index.html, style.css, app.js, config.js, favicon.svg ไม่ต้องอัปโหลดไฟล์ Code.gs หรือ README ก็ได้
3. ตรวจสอบ index.html อยู่ใน root ของ repository ไม่ใช่โฟลเดอร์ซ้อน MY-TIP
4. Commit changes > Settings > Pages > Source: Deploy from a branch > main > /(root) > Save
5. หลัง GitHub แสดงลิงก์เว็บไซต์ ให้เปิด เช่น https://YOUR-USERNAME.github.io/my-tip/ (แทน YOUR-USERNAME ด้วยบัญชีจริง)
6. เปิดปุ่มตั้งค่า (เฟือง) ในเว็บ วาง Web App URL และรหัสส่วนตัวจากขั้นตอน setup กดเชื่อมต่อ Google Sheets
7. เมื่อเชื่อมสำเร็จ ด้านล่างเว็บจะขึ้นสถานะเชื่อม Google Sheets เพิ่มรายการจริง 20,000 กีบ แล้วตรวจสอบในแท็บ Income จากนั้นลองรีเฟรช/แก้ไข/ลบ

เว็บจดจำ URL แต่ไม่เก็บรหัสไว้ถาวร รหัสอยู่ในหน่วยความจำของหน้าเว็บเท่านั้น เปิดหน้าใหม่ต้องกรอกอีกครั้ง และข้อมูลจริงจะไม่ถูกเก็บใน LocalStorage สามารถตั้งค่า apiUrl ใน config.js ได้หากต้องการให้ URL เหมือนกันทุกเครื่อง (URL ไม่ใช่รหัสลับ)

## 5. การแก้ปัญหา
- เปิดเว็บแล้วขึ้นโหมดทดลอง: ต้องกดตั้งค่าเพื่อเชื่อม Google Sheets ก่อนบันทึกข้อมูลจริง
- รหัสไม่ถูกต้อง: ตรวจสอบ ACCESS_TOKEN ใน Script properties หรือรัน setup อีกครั้งเพื่อดูรหัสเดิม
- เชื่อมไม่ได้: ตรวจสอบ URL /exec, สิทธิ์ Anyone, การอนุญาต Apps Script, อินเทอร์เน็ต และข้อจำกัด CORS ของเบราว์เซอร์
- เมื่อแก้ Code.gs ต้อง Deploy > Manage deployments > Edit > New version > Deploy จึงจะใช้โค้ดใหม่
- ถ้าบันทึกหมดเวลาหรือเกิด network error ให้กดรีเฟรชตรวจสอบก่อนลองบันทึกใหม่ ระบบใช้ ID เดิมสำหรับการลองส่งรายการเดิมซ้ำในหน้าเดียว แต่ไม่รับประกันเมื่อเปลี่ยนหน้า
- อย่าลบหัวตารางหรือแก้ ID ใน Sheet เพราะใช้เป็นตัวอ้างอิงรายการ
- ทดสอบการใช้งานบน iPhone: เปิด URL ใน Safari และใช้ Share > Add to Home Screen ได้ (เป็นทางลัด ไม่ใช่ PWA offline)
- Google Apps Script มีโควตา และ endpoint สาธารณะอาจถูกเรียกจนโควตาหมดได้ แม้ไม่มีรหัส จึงเหมาะกับการใช้งานส่วนตัวขนาดเล็ก

เอกสารอ้างอิงทางการ:
- https://developers.google.com/apps-script/guides/web
- https://developers.google.com/apps-script/guides/content
- https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site

## โครงสร้าง
MY-TIP/
  index.html
  style.css
  app.js
  config.js
  favicon.svg
  README.md
  google-apps-script/Code.gs
