# MY-TIP V1.4 — Login & Security
เว็บบันทึกรายได้จากทิป (LAK) — HTML / CSS / JavaScript / GitHub Pages / Google Apps Script / Google Sheets

## 1. ทดลองหน้าล็อกอินก่อนเชื่อมฐานข้อมูล
1. แตก ZIP แล้วเปิดโฟลเดอร์ MY-TIP ใน VS Code + Live Server (แนะนำ) หรือ Chrome/Edge
2. เปิด index.html เว้นช่อง Google Apps Script URL ว่าง
3. ใส่รหัสทดลอง `123456` แล้วกด “เข้าโล้ดจ้ะ”
4. ทดลองใส่รหัสผิด, เปิด/ปิดประวัติ, สไลด์เลย, เพิ่ม/แก้ไข/ลบรายการ และตั้งค่า (เฟือง) > ออกจากระบบ
5. โหมดทดลองใช้ LocalStorage คีย์เดิมของ V1.3 จึงเก็บข้อมูลเดิมเมื่ออยู่บน origin เดิม (URL/พอร์ตเดิม) ไม่ได้ย้ายข้อมูลทดลองเข้า Google Sheets อัตโนมัติ

**สำคัญ:** รหัส 123456 เปิดได้เฉพาะโหมดทดลอง ไม่มีความปลอดภัยจริงสำหรับข้อมูลในเครื่อง ผู้ที่ใช้เบราว์เซอร์เครื่องเดียวกันอาจเปิดดู LocalStorage ได้ ไม่ควรใช้บันทึกรายได้จริงในโหมดนี้ การเปิดด้วย file:// อาจมีข้อจำกัด LocalStorage ขึ้นกับเบราว์เซอร์

## 2. สิ่งที่เพิ่มใน V1.4
- หน้า Login แยกออกจากหน้าเว็บเดิม ไม่เปลี่ยน layout ของ Dashboard / ฟอร์ม / ประวัติ / วงล้อ / ระบบวันเดือนปี
- รหัสจริงสร้างจาก Apps Script โดยอัตโนมัติ ไม่เก็บรหัสจริงไว้ใน GitHub, config.js หรือ LocalStorage
- Backend เก็บ hash ของรหัสสุ่มยาวและ salt พร้อมตรวจ session token ทุกคำสั่ง list/add/update/delete/logout ไม่รองรับ access token รุ่นเก่าอีกต่อไป
- Session ปกติหมดอายุ 12 ชั่วโมง และเก็บในหน่วยความจำของหน้าเว็บเท่านั้น รีเฟรชต้องเข้าสู่ระบบใหม่
- ติ๊ก “จดจำการเข้าสู่ระบบ (7 วัน)” เพื่อเก็บ session token ชั่วคราวใน LocalStorage และยืนยัน token กับ Backend ก่อนแสดงข้อมูลหลังเปิดเว็บใหม่ ใช้เฉพาะอุปกรณ์ส่วนตัวที่ไว้ใจได้ (ปิดเป็นค่าเริ่มต้น)
- เมื่อออกจากระบบ ล้าง session ในเครื่องและส่งคำขอให้ Backend ยกเลิก token นั้น หากเครือข่ายขัดข้องจะแจ้งเตือนว่าเซิร์ฟเวอร์ยังยกเลิกไม่สำเร็จ
- ลองรหัสผิด 5 ครั้ง หยุดรับการลองรหัสใหม่ 1 นาที (จำกัดร่วมกันทั้งระบบเพราะเป็นเว็บผู้ใช้คนเดียว)
- เปลี่ยนรหัสด้วย rotatePassword ใน Apps Script; ยกเลิกทุกเซสชันเดิมทันทีสำหรับการเรียก API ครั้งถัดไป
- ข้อมูลออนไลน์ไม่บันทึกลง LocalStorage ข้อมูลที่โหลดอยู่ในหน้าเว็บจะถูกล้างเมื่อออกจากระบบหรือหมดอายุ

ข้อจำกัด: ผู้ใช้ที่มีสิทธิ์เข้าถึงอุปกรณ์หรือสคริปต์จาก origin เดียวกันอาจขโมย session token ที่จดจำไว้ได้ ไม่ใช่ระบบล็อกอิน Google หรือ MFA อย่าใช้เครื่องสาธารณะ และควรใช้รหัสที่สร้างให้เท่านั้น (ระบบ hash นี้ออกแบบสำหรับรหัสสุ่มยาว ไม่ใช่รหัสผ่านสั้นที่ผู้ใช้ตั้งเอง) ผู้ที่รู้ URL สามารถยิงคำขอจนโควตา Apps Script หมดหรือทำให้เกิด cooldown ได้ แม้จะอ่านข้อมูลไม่ได้ ถ้าต้องการความปลอดภัยสูงขึ้นในอนาคตควรใช้ผู้ให้บริการยืนยันตัวตนโดยเฉพาะ

## 3. ขั้นตอนถัดไป: เชื่อมฐานข้อมูลจริง (ยังไม่ต้องทำจนกว่าจะพร้อม)
### Google Sheets
1. เข้า https://sheets.google.com แล้วสร้าง Spreadsheet เปล่าชื่อ MY-TIP Database ตั้งการแชร์เป็น Restricted (ส่วนตัว)
2. Extensions > Apps Script แล้วคัดลอกโค้ดจาก google-apps-script/Code.gs ไปวางแทนทั้งหมด กด Save
3. เลือกฟังก์ชัน setup แล้วกด Run ให้สิทธิ์ในบัญชี Google ของตัวเอง
4. ดู Execution log ด้านล่าง คัดลอกค่าหลัง `MY-TIP LOGIN PASSWORD:` (64 ตัวอักษร) เก็บในตัวจัดการรหัสผ่านส่วนตัว อย่าส่งให้ผู้อื่นหรือโพสต์ภาพ log
5. setup สร้างแท็บ Income พร้อมหัวคอลัมน์ ID, Date, Amount, Created At และ timezone Asia/Vientiane รันซ้ำไม่ลบข้อมูลเดิมและไม่แสดงรหัสเดิมซ้ำ
6. หากลืมรหัสหรือสงสัยว่ารหัสรั่ว ให้เลือกฟังก์ชัน rotatePassword แล้ว Run คัดลอกรหัสใหม่จาก Execution log เซสชันทุกเครื่องจะใช้เรียก API ไม่ได้อีก

### Deploy Apps Script
1. Deploy > New deployment > Select type > Web app
2. Description: MY-TIP V1.4 / Execute as: Me / Who has access: Anyone
3. Deploy และคัดลอก Web app URL ที่ลงท้าย /exec (ไม่ใช่ /dev)
4. URL เป็นสาธารณะสำหรับเรียก API แต่ข้อมูลจะตอบกลับเฉพาะเมื่อผ่านการยืนยันตัวตน; อย่าตั้ง Google Sheets เป็นสาธารณะ
5. หากเคย Deploy รุ่นเก่า: ใช้ Manage deployments > Edit > New version > Deploy และยกเลิก deployment เก่าที่ไม่ใช้งาน รัน setup รุ่นใหม่เพื่อยกเลิก access token รุ่นเก่า ไม่ต้องลบหรือสร้าง Sheet ใหม่

### GitHub Pages
1. เข้า https://github.com/new สร้าง repository ชื่อ my-tip หรือใช้ repository เดิม
2. ใส่เฉพาะ Web App URL ใน config.js เช่น `window.MY_TIP_CONFIG = { apiUrl: 'https://script.google.com/macros/s/REPLACE_ME/exec' };` (แทนด้วย URL จริง) **ห้ามใส่รหัสผ่านหรือ session token** เมื่อตั้ง URL ใน config.js หน้าล็อกอินจะไม่แสดงช่อง URL และโหมดทดลอง
3. อัปโหลดไฟล์ index.html, style.css, app.js, config.js, favicon.svg ที่ root ของ repository (ไม่ต้องอัปโหลด Code.gs)
4. Commit changes > Settings > Pages > Source: Deploy from a branch > main > /(root) > Save
5. เปิด URL ที่ GitHub แสดง ใช้รหัสจริงจาก setup เข้าสู่ระบบ ตรวจสอบสถานะด้านล่างว่าขึ้น “เชื่อม Google Sheets”
6. ลองเพิ่ม 20,000 กีบ ตรวจสอบแท็บ Income แล้วลองแก้ไข ลบ ออกจากระบบ และยืนยันว่ารหัสผิดเข้าไม่ได้

## 4. การแก้ปัญหา
- รหัสจริงใช้ไม่ได้กับโหมดทดลอง: ต้องกำหนด Web App URL ให้ถูกต้องก่อน
- ลืมรหัสจริง: ใช้ rotatePassword ใน Apps Script (ไม่ต้องแก้ GitHub)
- ลองผิดหลายครั้ง: รอให้ cooldown 1 นาทีหมด
- เชื่อมไม่ได้: ตรวจ URL /exec, deployment version, สิทธิ์ Anyone, การอนุญาต Apps Script, CORS/อินเทอร์เน็ต หากบัญชี Workspace ไม่อนุญาต Anyone ให้เปลี่ยนไปใช้สถาปัตยกรรมที่รองรับ อย่าเปิดแชร์ Sheet เพื่อแก้ปัญหา
- เมื่อแก้ Code.gs ต้อง Deploy เวอร์ชันใหม่ด้วย
- เมื่อหมดเวลาบันทึกให้รีเฟรชตรวจสอบรายการก่อนบันทึกซ้ำ ระบบใช้ ID เดิมเมื่อลองส่งซ้ำในหน้าเดียว
- หากออกจากระบบขณะไม่มีอินเทอร์เน็ตและเห็นคำเตือน เซสชันบนเซิร์ฟเวอร์อาจยังไม่หมดอายุ ให้เปลี่ยนรหัสด้วย rotatePassword หากสงสัยว่าถูกขโมย
- ทดสอบโหมดจริงบน Safari/iPhone และทดสอบ API จริงก่อนใช้เก็บรายได้จริง

## 5. ผลตรวจในสภาพแวดล้อมพัฒนา
- JavaScript และ Apps Script syntax ผ่าน Node.js
- Backend จำลองผ่าน: anonymous/legacy token ถูกปฏิเสธ, รหัสผิด/cooldown, ออก token, CRUD, logout, expiry และ rotatePassword
- Chromium หน้าจอมือถือจำลองและ desktop ผ่าน: login ผิด/ถูก, popup, CRUD, เปลี่ยนปี, โหมดออนไลน์จำลอง, กลับเข้าเซสชันที่จดจำไว้ และ logout
- การทดสอบใช้ Apps Script services, fetch และ storage จำลอง ไม่ได้ Deploy หรือเชื่อมบัญชี Google/GitHub จริง ยังไม่ได้ทดสอบ Safari จริงหรือยืนยันการสื่อสาร CORS ผ่าน Google

เอกสารทางการ:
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
