/* ==========================================================================
   MathPlay ป.4–ป.6 — การตั้งค่าการเชื่อมต่อ Google Sheets อัตโนมัติ
   ========================================================================== */

window.MATH_SHEETS_CONFIG = {
  // Google Sheet ID เป้าหมายสำหรับเก็บข้อมูลนักเรียน
  spreadsheetId: '12tLQadd2IHCf0IxpRKmj2ZBmMhxLAbYFIaBD8yotNzc',

  // ลิงก์เปิดดู Google Sheet โดยตรง
  spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/12tLQadd2IHCf0IxpRKmj2ZBmMhxLAbYFIaBD8yotNzc/edit',

  // วาง Web App URL (ลงท้ายด้วย /exec) หลัง Deploy ไฟล์ google-apps-script/Code.gs
  // เมื่อวางที่นี่แล้ว อุปกรณ์ของนักเรียนทุกคนที่เปิดเว็บจะส่งข้อมูลลง Google Sheet อัตโนมัติทันที
  webAppUrl: 'https://script.google.com/macros/s/AKfycbwwmoNcasKcxx2T9YVHMahLqFnIX0k6o_d-W_NeEZvDcZjhdlKPMTrUqrmyrUJnzx8REA/exec',

  // เปิดใช้งานการส่งข้อมูลอัตโนมัติทุกกิจกรรม (ลงชื่อ / เรียนจบบท / ทำแบบทดสอบ / คิดเร็ว)
  autoSync: true
};
