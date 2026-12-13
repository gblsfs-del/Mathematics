/**
 * ============================================================================
 * MathPlay ป.4–ป.6 — Google Apps Script Backend สำหรับจัดเก็บข้อมูลนักเรียนอัตโนมัติ
 * ผูกกับ Google Sheet ID: 12tLQadd2IHCf0IxpRKmj2ZBmMhxLAbYFIaBD8yotNzc
 * ============================================================================
 *
 * วิธีติดตั้ง (ทำเพียงครั้งเดียว):
 * 1. เปิด Google Sheet:
 *    https://docs.google.com/spreadsheets/d/12tLQadd2IHCf0IxpRKmj2ZBmMhxLAbYFIaBD8yotNzc/edit
 * 2. เมนูด้านบนเลือก "ส่วนขยาย (Extensions)" -> "Apps Script"
 * 3. ลบโค้ดเดิมออกทั้งหมด แล้ววางโค้ดไฟล์นี้ลงไป -> กดบันทึก (Ctrl+S)
 * 4. กด "การทำให้ใช้งานได้ (Deploy)" -> "การทำให้ใช้งานได้รายการใหม่ (New deployment)"
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 *    - กด "ทำให้ใช้งานได้ (Deploy)" และอนุญาตสิทธิ์เข้าถึง Google Sheets
 * 5. คัดลอก Web App URL (ลงท้ายด้วย /exec) ไปวางในไฟล์ assets/js/sheets-config.js
 *    (หรือวางในปุ่ม "ตั้งค่า Google Sheet" บนหน้าเว็บไซต์เพื่อทดสอบได้ทันที)
 */

const SPREADSHEET_ID = '12tLQadd2IHCf0IxpRKmj2ZBmMhxLAbYFIaBD8yotNzc';
const TIMEZONE = 'Asia/Bangkok';

const SHEETS_SCHEMA = {
  Students: [
    'รหัสนักเรียน / เลขที่',
    'ชื่อ-นามสกุล',
    'ระดับชั้น',
    'ห้อง',
    'บทที่เรียนจบ (บท)',
    'รายชื่อบทที่เรียนจบ',
    'ดาวสะสม',
    'จำนวนครั้งที่ทำแบบทดสอบ',
    'คะแนนเต็ม 100% (ครั้ง)',
    'อัปเดตล่าสุด'
  ],
  QuizLogs: [
    'วัน-เวลา',
    'รหัสนักเรียน / เลขที่',
    'ชื่อ-นามสกุล',
    'ระดับชั้น',
    'ห้อง',
    'หมวดข้อสอบ',
    'คะแนนที่ได้',
    'คะแนนเต็ม',
    'ร้อยละ (%)',
    'เวลาที่ใช้ (วินาที)',
    'ดาวที่ได้รับ'
  ],
  ActivityLogs: [
    'วัน-เวลา',
    'รหัสนักเรียน / เลขที่',
    'ชื่อ-นามสกุล',
    'ระดับชั้น',
    'ห้อง',
    'ประเภทกิจกรรม',
    'รายละเอียด',
    'ดาวรวมหลังทำกิจกรรม'
  ],
  ChatbotLogs: [
    'วัน-เวลา',
    'รหัสนักเรียน / เลขที่',
    'ชื่อ-นามสกุล',
    'ระดับชั้น',
    'ห้อง',
    'หน้าที่ใช้งาน',
    'คำถามของนักเรียน',
    'คำตอบของแชตบอต',
    'ประเภทการตอบ'
  ],
  SystemLogs: [
    'วัน-เวลา',
    'Session ID',
    'รหัสนักเรียน / เลขที่',
    'ชื่อ-นามสกุล',
    'ระดับชั้น',
    'ห้อง',
    'หน้าที่ใช้งาน',
    'หมวดหมู่',
    'กิจกรรมที่เลือก',
    'เป้าหมาย',
    'รายละเอียด'
  ]
};

/**
 * เตรียมแท็บทั้ง 3 ชีตพร้อมหัวตารางอัตโนมัติ (สร้างให้ถ้ายังไม่มี)
 */
function ensureSheetsReady() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const result = {};

  Object.keys(SHEETS_SCHEMA).forEach(function (sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    const headers = SHEETS_SCHEMA[sheetName];
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(headers);
      const headerRange = sheet.getRange(1, 1, 1, headers.length);
      headerRange
        .setFontWeight('bold')
        .setBackground('#1d4ed8')
        .setFontColor('#ffffff')
        .setHorizontalAlignment('center');
      sheet.setFrozenRows(1);
      sheet.autoResizeColumns(1, headers.length);
    }
    result[sheetName] = sheet;
  });

  return result;
}

/**
 * เรียกรันฟังก์ชันนี้ใน Apps Script เพื่อสร้างหัวตารางล่วงหน้าได้ทันที (หรือปล่อยให้สร้างอัตโนมัติเมื่อมีข้อมูลเข้า)
 */
function setupSheets() {
  ensureSheetsReady();
  return 'Setup completed for Spreadsheet ID: ' + SPREADSHEET_ID;
}

function formatThaiTimestamp(isoOrDate) {
  const d = isoOrDate ? new Date(isoOrDate) : new Date();
  return Utilities.formatDate(d, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

function cleanStr(val) {
  return val === null || val === undefined ? '' : String(val).trim();
}

/**
 * อัปเดตแถวนักเรียนเดิม หรือเพิ่มแถวใหม่ในแท็บ Students (ป้องกันข้อมูลซ้ำ)
 */
function upsertStudentRow(sheet, student, progress, ts) {
  const code = cleanStr(student.studentCode);
  const name = cleanStr(student.fullName);
  const grade = cleanStr(student.grade);
  const classroom = cleanStr(student.classroom);
  const completedList = Array.isArray(progress.completedLessons) ? progress.completedLessons : [];

  const rowValues = [
    code,
    name,
    grade,
    classroom,
    completedList.length,
    completedList.join(', '),
    Number(progress.stars || 0),
    Number(progress.quizAttempts || 0),
    Number(progress.perfectQuizzes || 0),
    ts
  ];

  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const existing = sheet.getRange(2, 1, lastRow - 1, 4).getValues();
    for (let i = 0; i < existing.length; i++) {
      const exCode = cleanStr(existing[i][0]);
      const exName = cleanStr(existing[i][1]);
      const exGrade = cleanStr(existing[i][2]);
      const exRoom = cleanStr(existing[i][3]);
      // จับคู่ด้วย (รหัส/เลขที่ + ชั้น + ห้อง) หรือ (ชื่อ-นามสกุล + ชั้น + ห้อง)
      const matchByCode = code && exCode === code && exGrade === grade && exRoom === classroom;
      const matchByName = name && exName === name && exGrade === grade && exRoom === classroom;
      if (matchByCode || matchByName) {
        sheet.getRange(i + 2, 1, 1, rowValues.length).setValues([rowValues]);
        return 'updated';
      }
    }
  }

  sheet.appendRow(rowValues);
  return 'inserted';
}

/**
 * รับข้อมูลอัตโนมัติจากเว็บไซต์ MathPlay ป.4–ป.6 (POST JSON)
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const payload = JSON.parse(rawBody);
    const sheets = ensureSheetsReady();

    const student = payload.student || {};
    const progress = payload.progress || {};
    const eventType = cleanStr(payload.eventType || 'อัปเดตข้อมูล');
    const detail = cleanStr(payload.detail || '');
    const ts = formatThaiTimestamp(payload.timestamp);
    const isGuest = Boolean(payload.isGuest) || cleanStr(student.fullName) === 'ผู้เยี่ยมชม (ยังไม่ลงชื่อ)';
    const hasBatchLogs = Array.isArray(payload.logs) && payload.logs.length > 0;

    if (!cleanStr(student.fullName) && !payload.chat && !hasBatchLogs) {
      return jsonResponse({ ok: false, error: 'Missing student.fullName' });
    }

    const displayName = cleanStr(student.fullName) || 'ผู้เยี่ยมชม (ยังไม่ลงชื่อ)';
    const displayCode = cleanStr(student.studentCode) || '-';
    const displayGrade = cleanStr(student.grade) || '-';
    const displayRoom = cleanStr(student.classroom) || '-';

    // 1. อัปเดตทะเบียนและสรุปความคืบหน้าใน Students (เฉพาะนักเรียนที่ลงชื่อแล้ว และไม่ใช่ batch log ล้วน)
    let studentAction = 'skipped-guest';
    if (!isGuest && cleanStr(student.fullName) && !payload.logsOnly) {
      studentAction = upsertStudentRow(sheets.Students, student, progress, ts);
    }

    // 2. บันทึกกิจกรรมหลักลง ActivityLogs (ยกเว้นกรณีส่งเป็น batch SystemLogs อย่างเดียว)
    if (!payload.logsOnly) {
      sheets.ActivityLogs.appendRow([
        ts,
        displayCode,
        displayName,
        displayGrade,
        displayRoom,
        eventType,
        detail,
        Number(progress.stars || 0)
      ]);
    }

    // 3. หากเป็นผลสอบ ให้บันทึกรายละเอียดลง QuizLogs ด้วย
    if (payload.quiz) {
      const q = payload.quiz;
      sheets.QuizLogs.appendRow([
        ts,
        displayCode,
        displayName,
        displayGrade,
        displayRoom,
        cleanStr(q.scope || ''),
        Number(q.score || 0),
        Number(q.total || 0),
        Number(q.percent || 0),
        Number(q.elapsedSec || 0),
        Number(q.earnedStars || 0)
      ]);
    }

    // 4. หากเป็นการถาม-ตอบแชตบอต ให้บันทึกลงแท็บ ChatbotLogs แยกคอลัมน์คำถาม-คำตอบชัดเจน
    if (payload.chat) {
      const c = payload.chat;
      sheets.ChatbotLogs.appendRow([
        ts,
        displayCode,
        displayName,
        displayGrade,
        displayRoom,
        cleanStr(c.page || ''),
        cleanStr(c.question || ''),
        cleanStr(c.answer || ''),
        cleanStr(c.status || 'ตอบจากเนื้อหาเว็บ')
      ]);
    }

    // 5. หากมีชุด Logfile กิจกรรม (payload.logs) ให้เขียนลงแท็บ SystemLogs แบบ Batch ในครั้งเดียว
    let writtenLogs = 0;
    if (hasBatchLogs) {
      const batchRows = payload.logs.map(function (lg) {
        return [
          formatThaiTimestamp(lg.timestamp),
          cleanStr(lg.sessionId || ''),
          cleanStr(lg.studentCode || displayCode),
          cleanStr(lg.fullName || displayName),
          cleanStr(lg.grade || displayGrade),
          cleanStr(lg.classroom || displayRoom),
          cleanStr(lg.page || ''),
          cleanStr(lg.category || ''),
          cleanStr(lg.action || ''),
          cleanStr(lg.target || ''),
          cleanStr(lg.detail || '')
        ];
      });
      const startRow = sheets.SystemLogs.getLastRow() + 1;
      sheets.SystemLogs.getRange(startRow, 1, batchRows.length, batchRows[0].length).setValues(batchRows);
      writtenLogs = batchRows.length;
    }

    return jsonResponse({
      ok: true,
      spreadsheetId: SPREADSHEET_ID,
      studentAction: studentAction,
      writtenLogs: writtenLogs,
      timestamp: ts
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * สำหรับทดสอบสถานะการเชื่อมต่อผ่านเบราว์เซอร์ (GET)
 */
function doGet() {
  ensureSheetsReady();
  return jsonResponse({
    ok: true,
    service: 'MathPlay ป.4–ป.6 Student Data Collector',
    spreadsheetId: SPREADSHEET_ID,
    sheets: Object.keys(SHEETS_SCHEMA),
    time: formatThaiTimestamp()
  });
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
