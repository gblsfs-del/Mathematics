/* ==========================================================================
   MathPlay ป.4–ป.6 — ระบบโต้ตอบหลัก (Home / Lessons / Quiz / Formulas Lab)
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'mathplay_progress_v1';
  const STUDENT_KEY = 'mathplay_student_v1';
  const SYNC_QUEUE_KEY = 'mathplay_sync_queue_v1';
  const SYNC_HISTORY_KEY = 'mathplay_sync_history_v1';
  const CHATBOT_LOGS_KEY = 'mathplay_chatbot_logs_v1';
  const ACTIVITY_LOGFILE_KEY = 'mathplay_activity_logfile_v1';
  const LOG_BATCH_KEY = 'mathplay_log_batch_v1';
  const SESSION_ID_KEY = 'mathplay_session_id_v1';
  const WEBAPP_OVERRIDE_KEY = 'mathplay_sheets_webapp_url_v1';
  const DATA = window.MATH_DATA;
  const SHEETS_CFG = window.MATH_SHEETS_CONFIG || {
    spreadsheetId: '12tLQadd2IHCf0IxpRKmj2ZBmMhxLAbYFIaBD8yotNzc',
    spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/12tLQadd2IHCf0IxpRKmj2ZBmMhxLAbYFIaBD8yotNzc/edit',
    webAppUrl: '',
    autoSync: true
  };

  /* ---------- Progress & Storage ---------- */
  function defaultProgress() {
    return {
      completedLessons: [],
      stars: 0,
      quizAttempts: 0,
      perfectQuizzes: 0,
      bestScores: {}
    };
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProgress();
      return Object.assign(defaultProgress(), JSON.parse(raw));
    } catch (e) {
      return defaultProgress();
    }
  }

  function saveProgress(progress) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (e) {
      /* ignore storage errors in restricted modes */
    }
    updateHeaderStars(progress);
  }

  function updateHeaderStars(progress) {
    const p = progress || loadProgress();
    document.querySelectorAll('[data-star-count]').forEach((el) => {
      el.textContent = p.stars;
    });
  }

  function getQueryParam(key) {
    try {
      return new URLSearchParams(window.location.search).get(key);
    } catch (e) {
      return null;
    }
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- Student Profile & Google Sheets Auto-Sync Engine ---------- */
  function loadStudent() {
    try {
      const raw = localStorage.getItem(STUDENT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.fullName ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function saveStudent(student) {
    try {
      if (student) {
        localStorage.setItem(STUDENT_KEY, JSON.stringify(student));
      } else {
        localStorage.removeItem(STUDENT_KEY);
      }
    } catch (e) {
      /* ignore */
    }
    updateStudentIndicators();
  }

  function getActiveWebAppUrl() {
    try {
      const override = (localStorage.getItem(WEBAPP_OVERRIDE_KEY) || '').trim();
      if (override) return override;
    } catch (e) {
      /* ignore */
    }
    return (SHEETS_CFG.webAppUrl || '').trim();
  }

  function loadSyncQueue() {
    try {
      const raw = localStorage.getItem(SYNC_QUEUE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveSyncQueue(arr) {
    try {
      localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(arr.slice(-100)));
    } catch (e) {
      /* ignore */
    }
  }

  function appendLocalSyncHistory(payload) {
    try {
      const raw = localStorage.getItem(SYNC_HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      arr.push(payload);
      localStorage.setItem(SYNC_HISTORY_KEY, JSON.stringify(arr.slice(-100)));
    } catch (e) {
      /* ignore */
    }
  }

  function loadLocalSyncHistory() {
    try {
      const raw = localStorage.getItem(SYNC_HISTORY_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function loadChatbotLogs() {
    try {
      const raw = localStorage.getItem(CHATBOT_LOGS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function appendChatbotLog(entry) {
    try {
      const arr = loadChatbotLogs();
      arr.push(entry);
      localStorage.setItem(CHATBOT_LOGS_KEY, JSON.stringify(arr.slice(-300)));
    } catch (e) {
      /* ignore */
    }
  }

  function htmlToPlainText(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = String(html || '');
    tmp.querySelectorAll('.chat-link-row').forEach((el) => el.remove());
    tmp.querySelectorAll('li').forEach((li) => {
      li.textContent = '• ' + li.textContent.trim();
    });
    tmp.querySelectorAll('p, li, br').forEach((el) => {
      el.insertAdjacentText('afterend', '\n');
    });
    return (tmp.textContent || '')
      .replace(/\n{2,}/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .trim();
  }

  function getCurrentPageThaiName() {
    const map = {
      home: 'หน้าหลัก',
      lessons: 'บทเรียน',
      quiz: 'แบบทดสอบ',
      formulas: 'คลังสูตร & ทดลอง'
    };
    return map[document.body.dataset.page] || 'หน้าหลัก';
  }

  /* ---------- Comprehensive Activity Logfile Engine (All Selections) ---------- */
  function getSessionId() {
    try {
      let sid = sessionStorage.getItem(SESSION_ID_KEY);
      if (!sid) {
        sid = 'S-' + Math.random().toString(36).slice(2, 8).toUpperCase();
        sessionStorage.setItem(SESSION_ID_KEY, sid);
      }
      return sid;
    } catch (e) {
      return 'S-LOCAL';
    }
  }

  function formatLocalTimestamp(dateObj) {
    const d = dateObj || new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function loadActivityLogfile() {
    try {
      const raw = localStorage.getItem(ACTIVITY_LOGFILE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveActivityLogfile(arr) {
    try {
      localStorage.setItem(ACTIVITY_LOGFILE_KEY, JSON.stringify(arr.slice(-1000)));
    } catch (e) {
      /* ignore */
    }
  }

  function loadLogBatch() {
    try {
      const raw = localStorage.getItem(LOG_BATCH_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveLogBatch(arr) {
    try {
      localStorage.setItem(LOG_BATCH_KEY, JSON.stringify(arr.slice(-200)));
    } catch (e) {
      /* ignore */
    }
  }

  let logBatchTimer = null;

  function buildBatchPayload(entries) {
    const registered = loadStudent();
    const student = registered || {
      fullName: 'ผู้เยี่ยมชม (ยังไม่ลงชื่อ)',
      studentCode: '-',
      grade: '-',
      classroom: '-'
    };
    const summaryList = entries
      .slice(0, 6)
      .map((e) => `${e.action}${e.target ? ':' + e.target : ''}`)
      .join(' | ');
    return {
      spreadsheetId: SHEETS_CFG.spreadsheetId,
      timestamp: new Date().toISOString(),
      eventType: `บันทึก Logfile (${entries.length} กิจกรรม)`,
      detail: summaryList + (entries.length > 6 ? ` (+อีก ${entries.length - 6} รายการ)` : ''),
      isGuest: !registered,
      logsOnly: true,
      student: student,
      progress: loadProgress(),
      quiz: null,
      chat: null,
      logs: entries
    };
  }

  async function flushLogBatch(useBeacon, showFeedback) {
    const url = getActiveWebAppUrl();
    const batch = loadLogBatch();
    if (!url || !navigator.onLine || batch.length === 0) {
      return 0;
    }

    const payload = buildBatchPayload(batch);
    const bodyStr = JSON.stringify(payload);

    if (useBeacon && navigator.sendBeacon) {
      try {
        const blob = new Blob([bodyStr], { type: 'text/plain;charset=utf-8' });
        if (navigator.sendBeacon(url, blob)) {
          saveLogBatch([]);
          return batch.length;
        }
      } catch (e) {
        /* fallback below */
      }
    }

    try {
      await postPayloadToSheets(url, payload);
      saveLogBatch([]);
      if (showFeedback) {
        showSyncToast(`☁️ ซิงก์ Logfile ${batch.length} กิจกรรมเข้า Google Sheet แล้ว`);
      }
      return batch.length;
    } catch (err) {
      return 0;
    }
  }

  function logActivity(category, action, target, detail) {
    const registered = loadStudent();
    const student = registered || {
      fullName: 'ผู้เยี่ยมชม (ยังไม่ลงชื่อ)',
      studentCode: '-',
      grade: '-',
      classroom: '-'
    };
    const now = new Date();
    const entry = {
      timestamp: now.toISOString(),
      timeThai: formatLocalTimestamp(now),
      sessionId: getSessionId(),
      studentCode: student.studentCode || '-',
      fullName: student.fullName,
      grade: student.grade || '-',
      classroom: student.classroom || '-',
      page: getCurrentPageThaiName(),
      category: category || 'ทั่วไป',
      action: action || 'เลือกใช้งาน',
      target: target ? String(target).slice(0, 140) : '',
      detail: detail ? String(detail).slice(0, 220) : ''
    };

    const all = loadActivityLogfile();
    all.push(entry);
    saveActivityLogfile(all);

    const batch = loadLogBatch();
    batch.push(entry);
    saveLogBatch(batch);

    if (batch.length >= 12) {
      if (logBatchTimer) {
        clearTimeout(logBatchTimer);
        logBatchTimer = null;
      }
      flushLogBatch(false, false);
    } else if (!logBatchTimer) {
      logBatchTimer = setTimeout(() => {
        logBatchTimer = null;
        flushLogBatch(false, false);
      }, 15000);
    }

    return entry;
  }

  function formatLogLine(entry) {
    const room = entry.classroom && entry.classroom !== '-' ? '/' + entry.classroom : '';
    const userTag = `${entry.studentCode}|${entry.fullName}|${entry.grade}${room}`;
    return `[${entry.timeThai || entry.timestamp}] [${entry.sessionId}] [${userTag}] [${entry.page}] [${entry.category}] ${entry.action}${entry.target ? ' -> ' + entry.target : ''}${entry.detail ? ' (' + entry.detail + ')' : ''}`;
  }

  function triggerDownloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportActivityLogfile(format) {
    const logs = loadActivityLogfile();
    if (logs.length === 0) {
      showSyncToast('ยังไม่มีข้อมูล Logfile ในเครื่องนี้');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);

    if (format === 'log') {
      const header = [
        `# MathPlay ป.4–ป.6 Activity Logfile`,
        `# Exported: ${formatLocalTimestamp(new Date())}`,
        `# Total Events: ${logs.length}`,
        `# Google Sheet ID: ${SHEETS_CFG.spreadsheetId}`,
        `# ------------------------------------------------------------------`
      ].join('\r\n');
      const lines = logs.map(formatLogLine).join('\r\n');
      triggerDownloadFile('\uFEFF' + header + '\r\n' + lines + '\r\n', `MathPlay-Activity-${today}.log`, 'text/plain;charset=utf-8;');
      showSyncToast(`📄 ดาวน์โหลดไฟล์ .log (${logs.length} กิจกรรม) แล้ว`);
    } else if (format === 'json') {
      const jsonObj = {
        service: 'MathPlay ป.4–ป.6',
        exportedAt: new Date().toISOString(),
        spreadsheetId: SHEETS_CFG.spreadsheetId,
        totalEvents: logs.length,
        logs: logs
      };
      triggerDownloadFile(JSON.stringify(jsonObj, null, 2), `MathPlay-Activity-Logfile-${today}.json`, 'application/json;charset=utf-8;');
      showSyncToast(`🧾 ดาวน์โหลดไฟล์ .json (${logs.length} กิจกรรม) แล้ว`);
    } else {
      const rows = [
        ['วัน-เวลา', 'Session ID', 'รหัสนักเรียน/เลขที่', 'ชื่อ-นามสกุล', 'ระดับชั้น', 'ห้อง', 'หน้าที่ใช้งาน', 'หมวดหมู่', 'กิจกรรมที่เลือก', 'เป้าหมาย', 'รายละเอียด']
      ];
      logs.forEach((lg) => {
        rows.push([
          lg.timeThai || lg.timestamp || '',
          lg.sessionId || '',
          lg.studentCode || '-',
          lg.fullName || '',
          lg.grade || '-',
          lg.classroom || '-',
          lg.page || '',
          lg.category || '',
          lg.action || '',
          lg.target || '',
          lg.detail || ''
        ]);
      });
      const csv =
        '\uFEFF' +
        rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
      triggerDownloadFile(csv, `MathPlay-Activity-Logfile-${today}.csv`, 'text/csv;charset=utf-8;');
      showSyncToast(`📊 ดาวน์โหลดไฟล์ .csv (${logs.length} กิจกรรม) แล้ว`);
    }
  }

  function initGlobalActivityTracker() {
    // 1. บันทึกการเข้าชมหน้าเว็บ
    logActivity('นำทาง/เข้าชม', 'เข้าชมหน้าเว็บ', getCurrentPageThaiName(), window.location.search || 'หน้าปกติ');

    // 2. ดักคลิกลิงก์นำทาง การ์ด และปุ่มดาวน์โหลดสำคัญทั่วทั้งเว็บ
    document.addEventListener('click', (e) => {
      const link = e.target.closest('a.nav-link, .footer-links a, a.brand, .grade-footer a, .hero-actions a, .feature-card a, .chat-link-btn, a[download]');
      if (link) {
        const label = (link.textContent || '').replace(/\s+/g, ' ').trim();
        const href = link.getAttribute('href') || '';
        const isDownload = link.hasAttribute('download');
        logActivity(
          isDownload ? 'QR/ระบบ' : 'นำทาง/เข้าชม',
          isDownload ? 'ดาวน์โหลดไฟล์' : 'คลิกลิงก์นำทาง',
          label || href,
          href
        );
      }
    });

    // 3. ส่ง Batch Logfile อัตโนมัติเมื่อสลับแท็บหรือออกจากหน้าเว็บ
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushLogBatch(true, false);
      }
    });
    window.addEventListener('pagehide', () => {
      flushLogBatch(true, false);
    });
    window.addEventListener('online', () => {
      flushLogBatch(false, false);
    });
  }

  async function recordChatbotQA(questionText, answerHtml, isOffTopic) {
    const registered = loadStudent();
    const student = registered || {
      fullName: 'ผู้เยี่ยมชม (ยังไม่ลงชื่อ)',
      studentCode: '-',
      grade: '-',
      classroom: '-'
    };
    const plainAnswer = htmlToPlainText(answerHtml);
    const pageName = getCurrentPageThaiName();
    const status = isOffTopic ? 'ปฏิเสธ (นอกเนื้อหาเว็บ)' : 'ตอบจากเนื้อหาเว็บ';
    const tsIso = new Date().toISOString();

    const logEntry = {
      timestamp: tsIso,
      studentCode: student.studentCode || '-',
      fullName: student.fullName,
      grade: student.grade || '-',
      classroom: student.classroom || '-',
      page: pageName,
      question: questionText,
      answer: plainAnswer,
      status: status
    };
    appendChatbotLog(logEntry);

    const progress = loadProgress();
    const shortAns = plainAnswer.length > 260 ? plainAnswer.slice(0, 260) + '…' : plainAnswer;
    const payload = {
      spreadsheetId: SHEETS_CFG.spreadsheetId,
      timestamp: tsIso,
      eventType: 'ถาม-ตอบแชตบอต',
      detail: `[${pageName}] ถาม: ${questionText} | ตอบ: ${shortAns}`,
      isGuest: !registered,
      student: student,
      progress: {
        completedLessons: progress.completedLessons,
        stars: progress.stars,
        quizAttempts: progress.quizAttempts,
        perfectQuizzes: progress.perfectQuizzes
      },
      quiz: null,
      chat: {
        page: pageName,
        question: questionText,
        answer: plainAnswer,
        status: status
      }
    };

    appendLocalSyncHistory(payload);

    const url = getActiveWebAppUrl();
    if (SHEETS_CFG.autoSync !== false && url && navigator.onLine) {
      try {
        await postPayloadToSheets(url, payload);
        if (loadSyncQueue().length > 0) flushSyncQueue(true);
        return true;
      } catch (err) {
        const q = loadSyncQueue();
        q.push(payload);
        saveSyncQueue(q);
        updateStudentIndicators();
        return false;
      }
    } else {
      const q = loadSyncQueue();
      q.push(payload);
      saveSyncQueue(q);
      updateStudentIndicators();
      return false;
    }
  }

  function exportChatbotLogsCsv() {
    const logs = loadChatbotLogs();
    if (logs.length === 0) {
      showSyncToast('ยังไม่มีประวัติคำถาม-คำตอบแชตบอตในเครื่องนี้');
      return;
    }
    const rows = [
      ['วัน-เวลา', 'รหัสนักเรียน/เลขที่', 'ชื่อ-นามสกุล', 'ระดับชั้น', 'ห้อง', 'หน้าที่ใช้งาน', 'คำถามของนักเรียน', 'คำตอบของแชตบอต', 'ประเภทการตอบ']
    ];
    logs.forEach((item) => {
      rows.push([
        item.timestamp || '',
        item.studentCode || '-',
        item.fullName || '',
        item.grade || '-',
        item.classroom || '-',
        item.page || '',
        item.question || '',
        item.answer || '',
        item.status || ''
      ]);
    });

    const csvContent =
      '\uFEFF' +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MathPlay-Chatbot-QA-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showSyncToast(`📥 ส่งออกประวัติแชตบอต ${logs.length} รายการเป็น CSV แล้ว`);
  }

  let toastTimer = null;
  function showSyncToast(msg) {
    let el = document.getElementById('sync-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sync-toast';
      el.className = 'sync-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 3400);
  }

  async function postPayloadToSheets(url, payload) {
    // ใช้ text/plain + mode: no-cors เพื่อส่ง JSON ถึง Google Apps Script doPost() โดยไม่ติด CORS preflight
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    return true;
  }

  async function flushSyncQueue(silent) {
    const url = getActiveWebAppUrl();
    const queue = loadSyncQueue();
    if (!url || !navigator.onLine || queue.length === 0) {
      updateStudentIndicators();
      return { sent: 0, remaining: queue.length };
    }

    let sent = 0;
    const remaining = [];
    for (let i = 0; i < queue.length; i++) {
      try {
        await postPayloadToSheets(url, queue[i]);
        sent += 1;
      } catch (err) {
        remaining.push(queue[i]);
      }
    }
    saveSyncQueue(remaining);
    updateStudentIndicators();
    if (!silent && sent > 0) {
      showSyncToast(`☁️ ซิงก์ข้อมูลค้างส่ง ${sent} รายการเข้า Google Sheet แล้ว`);
    }
    return { sent, remaining: remaining.length };
  }

  async function recordStudentEvent(eventType, detail, quizPayload) {
    const student = loadStudent();
    if (!student || !student.fullName) return false;

    const progress = loadProgress();
    const payload = {
      spreadsheetId: SHEETS_CFG.spreadsheetId,
      timestamp: new Date().toISOString(),
      eventType: eventType,
      detail: detail || '',
      student: student,
      progress: {
        completedLessons: progress.completedLessons,
        stars: progress.stars,
        quizAttempts: progress.quizAttempts,
        perfectQuizzes: progress.perfectQuizzes
      },
      quiz: quizPayload || null
    };

    appendLocalSyncHistory(payload);

    const url = getActiveWebAppUrl();
    if (SHEETS_CFG.autoSync !== false && url && navigator.onLine) {
      try {
        await postPayloadToSheets(url, payload);
        showSyncToast(`☁️ บันทึก "${eventType}" ลง Google Sheet อัตโนมัติแล้ว`);
        if (loadSyncQueue().length > 0) flushSyncQueue(true);
        return true;
      } catch (err) {
        const q = loadSyncQueue();
        q.push(payload);
        saveSyncQueue(q);
        showSyncToast('📦 เก็บข้อมูลไว้ในคิวออฟไลน์แล้ว (จะส่งอัตโนมัติเมื่อเชื่อมต่อ)');
        updateStudentIndicators();
        return false;
      }
    } else {
      const q = loadSyncQueue();
      q.push(payload);
      saveSyncQueue(q);
      if (!url) {
        showSyncToast('💾 บันทึกข้อมูลนักเรียนในเครื่องแล้ว (รอครูเชื่อมต่อ Web App URL)');
      } else {
        showSyncToast('📦 ออฟไลน์ — เก็บเข้าคิวซิงก์ Google Sheet อัตโนมัติแล้ว');
      }
      updateStudentIndicators();
      return false;
    }
  }

  function updateStudentIndicators() {
    const student = loadStudent();
    const connected = Boolean(getActiveWebAppUrl());
    const pending = loadSyncQueue().length;

    const navBtn = document.getElementById('nav-student-btn');
    if (navBtn) {
      navBtn.classList.toggle('signed-in', Boolean(student));
      if (student) {
        const roomTxt = student.classroom ? `/${student.classroom}` : '';
        navBtn.innerHTML = `<span class="sync-dot ${connected ? 'connected' : ''}"></span><span>👤 ${escapeHtml(student.fullName)} (${escapeHtml(student.grade)}${escapeHtml(roomTxt)})</span>`;
      } else {
        navBtn.innerHTML = `<span>👤 ลงชื่อนักเรียน</span>`;
      }
    }

    const homeBar = document.getElementById('home-student-bar');
    if (homeBar) {
      homeBar.classList.toggle('unsigned', !student);
      if (student) {
        const roomTxt = student.classroom ? `/${student.classroom}` : '';
        homeBar.innerHTML = `
          <div>
            <strong>👤 ${escapeHtml(student.fullName)}</strong> (${escapeHtml(student.grade)}${escapeHtml(roomTxt)} • เลขที่/รหัส ${escapeHtml(student.studentCode || '-')})
            <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">
              ${connected ? '🟢 เชื่อมต่อ Google Sheet อัตโนมัติแล้ว' : '🟡 เก็บข้อมูลลงคิวอัตโนมัติ (รอครูวาง Web App URL)'}
              ${pending > 0 ? ` • ค้างส่ง ${pending} รายการ` : ''}
            </div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-open-student-modal>จัดการ / Sheet</button>
        `;
      } else {
        homeBar.innerHTML = `
          <div>
            <strong>👤 ยังไม่ได้ลงชื่อนักเรียน</strong>
            <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">ลงชื่อเพื่อบันทึกความคืบหน้าและคะแนนสอบลง Google Sheet อัตโนมัติ</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-open-student-modal>ลงชื่อนักเรียน</button>
        `;
      }
    }

    const quizBar = document.getElementById('quiz-student-bar');
    if (quizBar) {
      quizBar.classList.toggle('unsigned', !student);
      if (student) {
        const roomTxt = student.classroom ? `/${student.classroom}` : '';
        quizBar.innerHTML = `
          <div>
            <strong>👤 ผู้เข้าสอบ: ${escapeHtml(student.fullName)}</strong> (${escapeHtml(student.grade)}${escapeHtml(roomTxt)} • รหัส/เลขที่ ${escapeHtml(student.studentCode || '-')})
            <div style="font-size:0.82rem; color:var(--text-muted);">ผลสอบจะถูกบันทึกอัตโนมัติไปยัง Google Sheet เมื่อส่งข้อสอบเสร็จ</div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-open-student-modal>เปลี่ยนชื่อ / ตั้งค่า</button>
        `;
      } else {
        quizBar.innerHTML = `
          <div>
            <strong>📌 แนะนำให้ลงชื่อนักเรียนก่อนเริ่มทำแบบทดสอบ</strong>
            <div style="font-size:0.82rem; color:var(--text-muted);">เพื่อให้ระบบบันทึกคะแนนสอบของคุณลง Google Sheet ของครูผู้สอนโดยอัตโนมัติ</div>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-open-student-modal>👤 ลงชื่อนักเรียน</button>
        `;
      }
    }
  }

  function exportLocalCsvBackup() {
    const history = loadLocalSyncHistory();
    const student = loadStudent();
    const progress = loadProgress();
    const rows = [
      ['วัน-เวลา', 'รหัสนักเรียน/เลขที่', 'ชื่อ-นามสกุล', 'ระดับชั้น', 'ห้อง', 'ประเภทกิจกรรม', 'รายละเอียด', 'คะแนน', 'เต็ม', 'ร้อยละ', 'ดาวรวม']
    ];

    if (history.length === 0 && student) {
      rows.push([
        new Date().toLocaleString('th-TH'),
        student.studentCode || '',
        student.fullName || '',
        student.grade || '',
        student.classroom || '',
        'สรุปความคืบหน้าปัจจุบัน',
        `เรียนจบ ${progress.completedLessons.length} บท`,
        '',
        '',
        '',
        progress.stars
      ]);
    } else {
      history.forEach((h) => {
        const s = h.student || {};
        const q = h.quiz || {};
        rows.push([
          h.timestamp || '',
          s.studentCode || '',
          s.fullName || '',
          s.grade || '',
          s.classroom || '',
          h.eventType || '',
          h.detail || '',
          q.score !== undefined ? q.score : '',
          q.total !== undefined ? q.total : '',
          q.percent !== undefined ? q.percent : '',
          h.progress ? h.progress.stars : ''
        ]);
      });
    }

    const csvContent =
      '\uFEFF' +
      rows
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MathPlay-Student-Data-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function initStudentModal() {
    // ฉีดปุ่มลงชื่อนักเรียนในแถบ Header ของทุกหน้า
    const headerStars = document.querySelector('.nav-stars');
    if (headerStars && !document.getElementById('nav-student-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'nav-student-btn';
      btn.className = 'nav-student-btn';
      btn.setAttribute('data-open-student-modal', '');
      headerStars.parentNode.insertBefore(btn, headerStars);
    }

    let modalEl = null;
    let activeTab = 'student';

    function renderModalBody() {
      if (!modalEl) return;
      const student = loadStudent() || { fullName: '', studentCode: '', grade: 'ป.4', classroom: '' };
      const activeUrl = getActiveWebAppUrl();
      const pending = loadSyncQueue().length;
      const historyCount = loadLocalSyncHistory().length;

      const bodyEl = modalEl.querySelector('#student-modal-body');
      modalEl.querySelectorAll('[data-smodal-tab]').forEach((b) => {
        b.classList.toggle('active', b.dataset.smodalTab === activeTab);
      });

      if (activeTab === 'student') {
        bodyEl.innerHTML = `
          <form id="student-profile-form">
            <div class="student-form-grid">
              <div class="form-group full">
                <label for="st-fullname">ชื่อ-นามสกุล นักเรียน *</label>
                <input type="text" id="st-fullname" class="form-input" required placeholder="เช่น เด็กหญิงน้ำใส ใจดี" value="${escapeHtml(student.fullName)}">
              </div>
              <div class="form-group">
                <label for="st-code">เลขที่ / รหัสนักเรียน *</label>
                <input type="text" id="st-code" class="form-input" required placeholder="เช่น 12 หรือ 660412" value="${escapeHtml(student.studentCode)}">
              </div>
              <div class="form-group">
                <label for="st-grade">ระดับชั้น *</label>
                <select id="st-grade" class="form-select">
                  <option value="ป.4" ${student.grade === 'ป.4' ? 'selected' : ''}>ประถมศึกษาปีที่ 4 (ป.4)</option>
                  <option value="ป.5" ${student.grade === 'ป.5' ? 'selected' : ''}>ประถมศึกษาปีที่ 5 (ป.5)</option>
                  <option value="ป.6" ${student.grade === 'ป.6' ? 'selected' : ''}>ประถมศึกษาปีที่ 6 (ป.6)</option>
                </select>
              </div>
              <div class="form-group full">
                <label for="st-room">ห้องเรียน (ถ้ามี)</label>
                <input type="text" id="st-room" class="form-input" placeholder="เช่น 1 หรือ 2" value="${escapeHtml(student.classroom || '')}">
              </div>
            </div>

            <div class="sync-info-card">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                <strong>สถานะการจัดเก็บอัตโนมัติ (Google Sheet)</strong>
                <span class="sync-pill ${activeUrl ? 'ok' : 'wait'}">${activeUrl ? '🟢 เชื่อมต่อแล้ว' : '🟡 รอวาง Web App URL'}</span>
              </div>
              <div>บันทึกอัตโนมัติทุกครั้งที่: ลงชื่อ, เรียนจบบทเรียน, ตอบโจทย์คิดเร็ว และทำแบบทดสอบเสร็จ</div>
              <div style="margin-top:4px; font-size:0.82rem;">บันทึกในเครื่อง: ${historyCount} รายการ | คิวรอซิงก์: ${pending} รายการ</div>
            </div>

            <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:space-between; align-items:center;">
              <button type="submit" class="btn btn-primary">💾 บันทึกและเปิดเก็บข้อมูลอัตโนมัติ</button>
              <div style="display:flex; gap:8px;">
                ${pending > 0 ? `<button type="button" id="btn-flush-queue" class="btn btn-soft btn-sm">🔄 ซิงก์ (${pending})</button>` : ''}
                ${loadStudent() ? `<button type="button" id="btn-signout-student" class="btn btn-outline btn-sm">สลับนักเรียน</button>` : ''}
              </div>
            </div>
          </form>
        `;

        bodyEl.querySelector('#student-profile-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const profile = {
            fullName: bodyEl.querySelector('#st-fullname').value.trim(),
            studentCode: bodyEl.querySelector('#st-code').value.trim(),
            grade: bodyEl.querySelector('#st-grade').value,
            classroom: bodyEl.querySelector('#st-room').value.trim(),
            registeredAt: new Date().toISOString()
          };
          if (!profile.fullName || !profile.studentCode) return;
          const isUpdate = Boolean(loadStudent());
          saveStudent(profile);
          await recordStudentEvent(
            isUpdate ? 'อัปเดตข้อมูลนักเรียน' : 'ลงทะเบียนนักเรียน',
            `${profile.fullName} (${profile.grade}${profile.classroom ? '/' + profile.classroom : ''})`
          );
          modalEl.classList.add('hidden');
        });

        const flushBtn = bodyEl.querySelector('#btn-flush-queue');
        if (flushBtn) {
          flushBtn.addEventListener('click', async () => {
            await flushSyncQueue(false);
            renderModalBody();
          });
        }

        const signOutBtn = bodyEl.querySelector('#btn-signout-student');
        if (signOutBtn) {
          signOutBtn.addEventListener('click', () => {
            logActivity('QR/ระบบ', 'สลับผู้ใช้นักเรียน', loadStudent() ? loadStudent().fullName : '', '');
            saveStudent(null);
            renderModalBody();
          });
        }
      } else if (activeTab === 'teacher') {
        bodyEl.innerHTML = `
          <div class="sync-info-card" style="margin-top:0;">
            <div><strong>📊 Google Sheet ID เป้าหมาย:</strong></div>
            <div style="font-family:monospace; font-size:0.84rem; word-break:break-all; color:var(--primary-dark); margin:4px 0 8px;">${escapeHtml(SHEETS_CFG.spreadsheetId)}</div>
            <a href="${escapeHtml(SHEETS_CFG.spreadsheetUrl)}" target="_blank" rel="noopener" class="btn btn-soft btn-sm">🔗 เปิดดู Google Sheet</a>
          </div>

          <div class="form-group" style="margin-bottom:12px;">
            <label for="teacher-webapp-url">Google Apps Script Web App URL (ลงท้ายด้วย /exec)</label>
            <input type="url" id="teacher-webapp-url" class="form-input" placeholder="https://script.google.com/macros/s/.../exec" value="${escapeHtml(activeUrl)}">
            <div style="font-size:0.8rem; color:var(--text-light); margin-top:5px;">
              วางลิงก์หลัง Deploy ไฟล์ <code>google-apps-script/Code.gs</code> ใน Google Sheet เพื่อส่งข้อมูลอัตโนมัติ (และนำไปวางใน <code>assets/js/sheets-config.js</code> เพื่อให้เครื่องนักเรียนทุกคนเชื่อมต่ออัตโนมัติ)
            </div>
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
            <button type="button" id="btn-save-webapp" class="btn btn-primary btn-sm">💾 บันทึก URL &amp; ซิงก์คิว (${pending})</button>
            <button type="button" id="btn-test-webapp" class="btn btn-outline btn-sm">🧪 ทดสอบส่งข้อมูล</button>
            <button type="button" id="btn-export-csv" class="btn btn-soft btn-sm">📥 ส่งออกกิจกรรม CSV</button>
            <button type="button" id="btn-export-chat-csv" class="btn btn-soft btn-sm">💬 ส่งออกแชตบอต CSV (${loadChatbotLogs().length})</button>
          </div>

          <div class="sync-info-card" style="margin-bottom:0; font-size:0.82rem;">
            <strong>โครงสร้างชีตที่จะสร้างอัตโนมัติใน Google Sheet:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              <li><strong>Students</strong> — ทะเบียนนักเรียนและสรุปความคืบหน้าล่าสุด (อัปเดตแถวเดิมไม่ซ้ำ)</li>
              <li><strong>QuizLogs</strong> — ประวัติคะแนนสอบทุกครั้งพร้อมเวลาและเปอร์เซ็นต์</li>
              <li><strong>ActivityLogs</strong> — บันทึกกิจกรรมการเรียนหลักทั้งหมดเรียงตามเวลา</li>
              <li><strong>ChatbotLogs</strong> — บันทึกคำถามของนักเรียนและคำตอบของแชตบอตทุกครั้ง</li>
              <li><strong>SystemLogs</strong> — Logfile ทุกกิจกรรมและการคลิกเลือกใช้งานในเว็บไซต์ (ส่งแบบ Batch อัตโนมัติ)</li>
            </ul>
          </div>
        `;

        bodyEl.querySelector('#btn-save-webapp').addEventListener('click', async () => {
          const val = bodyEl.querySelector('#teacher-webapp-url').value.trim();
          try {
            if (val) localStorage.setItem(WEBAPP_OVERRIDE_KEY, val);
            else localStorage.removeItem(WEBAPP_OVERRIDE_KEY);
          } catch (e) {
            /* ignore */
          }
          updateStudentIndicators();
          if (val) {
            const res = await flushSyncQueue(false);
            if (res.sent === 0) showSyncToast('✅ บันทึก Web App URL เรียบร้อยแล้ว');
          } else {
            showSyncToast('ล้างการตั้งค่า Web App URL ในเครื่องนี้แล้ว');
          }
          renderModalBody();
        });

        bodyEl.querySelector('#btn-test-webapp').addEventListener('click', async () => {
          const url = bodyEl.querySelector('#teacher-webapp-url').value.trim();
          if (!url) {
            showSyncToast('กรุณาวาง Google Apps Script Web App URL ก่อนทดสอบ');
            return;
          }
          try {
            localStorage.setItem(WEBAPP_OVERRIDE_KEY, url);
          } catch (e) {
            /* ignore */
          }
          const testPayload = {
            spreadsheetId: SHEETS_CFG.spreadsheetId,
            timestamp: new Date().toISOString(),
            eventType: 'ทดสอบการเชื่อมต่อ',
            detail: 'ส่งข้อมูลทดสอบจากเว็บไซต์ MathPlay ป.4–ป.6',
            student: loadStudent() || { fullName: 'นักเรียนทดสอบ ระบบ', studentCode: 'TEST-01', grade: 'ป.6', classroom: '1' },
            progress: loadProgress(),
            quiz: null
          };
          try {
            await postPayloadToSheets(url, testPayload);
            showSyncToast('🧪 ส่งข้อมูลทดสอบแล้ว! กรุณาตรวจสอบแท็บ Students / ActivityLogs ใน Google Sheet');
          } catch (err) {
            showSyncToast('❌ ส่งข้อมูลทดสอบไม่สำเร็จ กรุณาตรวจสอบ Web App URL และการเชื่อมต่ออินเทอร์เน็ต');
          }
        });

        bodyEl.querySelector('#btn-export-csv').addEventListener('click', exportLocalCsvBackup);
        bodyEl.querySelector('#btn-export-chat-csv').addEventListener('click', exportChatbotLogsCsv);
      } else {
        // แท็บที่ 3: Logfile กิจกรรมทั้งหมดในเว็บไซต์
        const allLogs = loadActivityLogfile();
        const pendingBatch = loadLogBatch().length;
        const selectedCat = bodyEl.dataset.logCat || 'all';
        const filtered = selectedCat === 'all' ? allLogs : allLogs.filter((l) => l.category === selectedCat);
        const recent = filtered.slice(-80).reverse();

        bodyEl.innerHTML = `
          <div class="logfile-toolbar">
            <div style="font-size:0.84rem; color:var(--text-muted);">
              บันทึกทั้งหมด <strong>${allLogs.length}</strong> กิจกรรม • รอซิงก์ Sheet: <strong>${pendingBatch}</strong>
            </div>
            <select id="logfile-cat-filter" class="form-select" style="width:auto; padding:6px 10px; font-size:0.84rem;">
              <option value="all" ${selectedCat === 'all' ? 'selected' : ''}>ทุกหมวดหมู่ (${allLogs.length})</option>
              <option value="นำทาง/เข้าชม" ${selectedCat === 'นำทาง/เข้าชม' ? 'selected' : ''}>นำทาง/เข้าชม</option>
              <option value="บทเรียน" ${selectedCat === 'บทเรียน' ? 'selected' : ''}>บทเรียน</option>
              <option value="แบบทดสอบ" ${selectedCat === 'แบบทดสอบ' ? 'selected' : ''}>แบบทดสอบ</option>
              <option value="คลังสูตร/ทดลอง" ${selectedCat === 'คลังสูตร/ทดลอง' ? 'selected' : ''}>คลังสูตร/ทดลอง</option>
              <option value="แชตบอต" ${selectedCat === 'แชตบอต' ? 'selected' : ''}>แชตบอต</option>
              <option value="QR/ระบบ" ${selectedCat === 'QR/ระบบ' ? 'selected' : ''}>QR/ระบบ</option>
            </select>
          </div>

          <div class="logfile-viewer" id="logfile-viewer">
            ${
              recent.length === 0
                ? '<div style="color:#94a3b8;">ยังไม่มีบันทึกกิจกรรมในหมวดหมู่นี้</div>'
                : recent
                    .map(
                      (lg) => `
                  <div class="logfile-line">
                    <span class="logfile-ts">[${escapeHtml(lg.timeThai || lg.timestamp)}]</span>
                    <span class="logfile-cat">[${escapeHtml(lg.category)}]</span>
                    <span class="logfile-act">${escapeHtml(lg.action)}</span>
                    ${lg.target ? `→ ${escapeHtml(lg.target)}` : ''}
                    ${lg.detail ? `<span style="color:#94a3b8;">(${escapeHtml(lg.detail)})</span>` : ''}
                  </div>
                `
                    )
                    .join('')
            }
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
            <button type="button" id="btn-dl-log" class="btn btn-primary btn-sm">📄 ดาวน์โหลด .log</button>
            <button type="button" id="btn-dl-log-csv" class="btn btn-soft btn-sm">📊 ดาวน์โหลด .csv</button>
            <button type="button" id="btn-dl-log-json" class="btn btn-outline btn-sm">🧾 ดาวน์โหลด .json</button>
            <button type="button" id="btn-sync-log-now" class="btn btn-soft btn-sm">☁️ ซิงก์เข้า Sheet</button>
            <button type="button" id="btn-clear-logfile" class="btn btn-outline btn-sm" style="margin-left:auto; color:var(--danger);">🗑 ล้าง Log</button>
          </div>
          <p style="font-size:0.78rem; color:var(--text-light); margin:0;">
            * ระบบเก็บทุกกิจกรรมที่คลิก/เลือกใช้งานในเว็บลง <code>localStorage</code> (สูงสุด 1,000 รายการ) และส่งเข้าแท็บ <code>SystemLogs</code> ใน Google Sheet อัตโนมัติแบบ Batch ทุก 15 วินาทีหรือเมื่อเปลี่ยนหน้า
          </p>
        `;

        bodyEl.querySelector('#logfile-cat-filter').addEventListener('change', (e) => {
          bodyEl.dataset.logCat = e.target.value;
          renderModalBody();
        });
        bodyEl.querySelector('#btn-dl-log').addEventListener('click', () => exportActivityLogfile('log'));
        bodyEl.querySelector('#btn-dl-log-csv').addEventListener('click', () => exportActivityLogfile('csv'));
        bodyEl.querySelector('#btn-dl-log-json').addEventListener('click', () => exportActivityLogfile('json'));
        bodyEl.querySelector('#btn-sync-log-now').addEventListener('click', async () => {
          const sent = await flushLogBatch(false, true);
          if (sent === 0) showSyncToast('ไม่มี Logfile ค้างส่ง (หรือยังไม่ได้ตั้งค่า Web App URL)');
          renderModalBody();
        });
        bodyEl.querySelector('#btn-clear-logfile').addEventListener('click', () => {
          if (window.confirm('ต้องการล้างข้อมูล Logfile ที่เก็บไว้ในเครื่องนี้ทั้งหมดใช่หรือไม่?')) {
            saveActivityLogfile([]);
            saveLogBatch([]);
            renderModalBody();
          }
        });
      }
    }

    function openModal(tab) {
      activeTab = tab || 'student';
      if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.className = 'qr-modal-backdrop';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.setAttribute('aria-label', 'ระบบจัดเก็บข้อมูลนักเรียน Google Sheet');
        modalEl.innerHTML = `
          <div class="student-modal">
            <button type="button" class="qr-modal-close" aria-label="ปิดหน้าต่าง">✕</button>
            <h3 style="margin-bottom:2px;">📋 ระบบจัดเก็บข้อมูลนักเรียนอัตโนมัติ</h3>
            <p style="font-size:0.84rem; color:var(--text-muted); margin-bottom:0;">บันทึกความคืบหน้าและคะแนนสอบลง Google Sheet อัตโนมัติ</p>
            <div class="student-modal-tabs">
              <button type="button" class="tab-btn active" data-smodal-tab="student">👤 ข้อมูลนักเรียน</button>
              <button type="button" class="tab-btn" data-smodal-tab="teacher">⚙️ ตั้งค่า Sheet</button>
              <button type="button" class="tab-btn" data-smodal-tab="logfile">📜 Logfile</button>
            </div>
            <div id="student-modal-body"></div>
          </div>
        `;
        modalEl.addEventListener('click', (e) => {
          if (e.target === modalEl || e.target.closest('.qr-modal-close')) {
            modalEl.classList.add('hidden');
            return;
          }
          const tabBtn = e.target.closest('[data-smodal-tab]');
          if (tabBtn) {
            activeTab = tabBtn.dataset.smodalTab;
            logActivity('QR/ระบบ', 'สลับแท็บหน้าต่างข้อมูล', activeTab, '');
            renderModalBody();
          }
        });
        document.body.appendChild(modalEl);
      } else {
        modalEl.classList.remove('hidden');
      }
      renderModalBody();
    }

    document.addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-open-student-modal]');
      if (openBtn) {
        const targetTab = openBtn.dataset.openStudentModal || 'student';
        logActivity('QR/ระบบ', 'เปิดหน้าต่างระบบเก็บข้อมูล', targetTab, '');
        openModal(targetTab);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalEl && !modalEl.classList.contains('hidden')) {
        modalEl.classList.add('hidden');
      }
    });

    window.addEventListener('online', () => {
      flushSyncQueue(false);
    });

    updateStudentIndicators();
    flushSyncQueue(true);
  }

  /* ---------- Shared Navigation ---------- */
  function initNav() {
    updateHeaderStars();
    const toggle = document.getElementById('menu-toggle');
    const nav = document.getElementById('nav-links');
    if (toggle && nav) {
      toggle.addEventListener('click', () => {
        const isOpen = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(isOpen));
      });
    }
  }

  /* ========================================================================
     1. HOME PAGE (index.html)
     ======================================================================== */
  function initHomePage() {
    const progress = loadProgress();
    const totalLessons = DATA.lessons.length;
    const completedCount = progress.completedLessons.length;
    const percent = Math.round((completedCount / totalLessons) * 100);

    const elCompleted = document.getElementById('stat-lessons');
    const elStars = document.getElementById('stat-stars');
    const elQuizzes = document.getElementById('stat-quizzes');
    const elPct = document.getElementById('progress-percent');
    const elBar = document.getElementById('progress-fill');

    if (elCompleted) elCompleted.textContent = `${completedCount}/${totalLessons}`;
    if (elStars) elStars.textContent = progress.stars;
    if (elQuizzes) elQuizzes.textContent = progress.quizAttempts;
    if (elPct) elPct.textContent = `${percent}%`;
    if (elBar) elBar.style.width = `${percent}%`;

    // อัปเดตความคืบหน้ารายชั้นในการ์ด ป.4-ป.6
    ['p4', 'p5', 'p6'].forEach((grade) => {
      const gradeLessons = DATA.lessons.filter((l) => l.grade === grade);
      const doneInGrade = gradeLessons.filter((l) => progress.completedLessons.includes(l.id)).length;
      const badgeEl = document.getElementById(`grade-progress-${grade}`);
      if (badgeEl) {
        badgeEl.textContent = `เรียนแล้ว ${doneInGrade}/${gradeLessons.length} บท`;
      }
    });

    // แสดงเหรียญรางวัล (Badges)
    const badgesContainer = document.getElementById('badges-container');
    if (badgesContainer) {
      badgesContainer.innerHTML = DATA.badges
        .map((b) => {
          const unlocked = b.check(progress);
          return `
            <div class="badge-card ${unlocked ? 'unlocked' : 'locked'}">
              <div class="badge-emoji">${b.emoji}</div>
              <div class="badge-name">${escapeHtml(b.name)}</div>
              <div class="badge-desc">${escapeHtml(b.desc)}</div>
            </div>
          `;
        })
        .join('');
    }

    // โจทย์ท้าทายประจำวัน (Quick Challenge)
    initQuickChallenge();

    // ปุ่มรีเซ็ตความคืบหน้า
    const resetBtn = document.getElementById('reset-progress-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (window.confirm('ต้องการล้างสถิติการเรียน ดาวสะสม และเหรียญรางวัลทั้งหมดใช่หรือไม่?')) {
          saveProgress(defaultProgress());
          window.location.reload();
        }
      });
    }
  }

  function initQuickChallenge() {
    const qText = document.getElementById('quick-question');
    const qGrade = document.getElementById('quick-grade-tag');
    const qChoices = document.getElementById('quick-choices');
    const qFeedback = document.getElementById('quick-feedback');
    const nextBtn = document.getElementById('quick-next-btn');
    if (!qText || !qChoices) return;

    let currentIndex = Math.floor(Math.random() * DATA.quizzes.length);

    function renderQuick() {
      const item = DATA.quizzes[currentIndex];
      const gradeObj = DATA.grades[item.grade];
      qGrade.textContent = `โจทย์ท้าทาย ${gradeObj.short}`;
      qText.textContent = item.question;
      qFeedback.textContent = '';
      qFeedback.style.color = '';

      const letters = ['ก', 'ข', 'ค', 'ง'];
      qChoices.innerHTML = item.choices
        .map(
          (choice, idx) => `
          <button type="button" class="quick-choice" data-idx="${idx}">
            <strong>${letters[idx]}.</strong> ${escapeHtml(choice)}
          </button>
        `
        )
        .join('');

      qChoices.querySelectorAll('.quick-choice').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = Number(btn.dataset.idx);
          const buttons = qChoices.querySelectorAll('.quick-choice');
          buttons.forEach((b) => (b.disabled = true));

          if (picked === item.answer) {
            btn.classList.add('correct');
            qFeedback.textContent = `เก่งมาก! ถูกต้อง (+1 ดาว) — ${item.explanation}`;
            qFeedback.style.color = '#15803d';
            const p = loadProgress();
            p.stars += 1;
            saveProgress(p);
            const statStars = document.getElementById('stat-stars');
            if (statStars) statStars.textContent = p.stars;
            logActivity('แบบทดสอบ', 'ตอบโจทย์คิดเร็ว (ถูก)', `${gradeObj.short}: ${item.question}`, `เลือก: ${item.choices[picked]}`);
            recordStudentEvent('ตอบโจทย์คิดเร็วถูก', `${gradeObj.short}: ${item.question}`);
          } else {
            btn.classList.add('wrong');
            buttons[item.answer].classList.add('correct');
            qFeedback.textContent = `ยังไม่ถูกนะ — ${item.explanation}`;
            qFeedback.style.color = '#b91c1c';
            logActivity('แบบทดสอบ', 'ตอบโจทย์คิดเร็ว (ผิด)', `${gradeObj.short}: ${item.question}`, `เลือก: ${item.choices[picked]} | เฉลย: ${item.choices[item.answer]}`);
          }
        });
      });
    }

    renderQuick();
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        let nextIdx = Math.floor(Math.random() * DATA.quizzes.length);
        if (nextIdx === currentIndex) nextIdx = (nextIdx + 1) % DATA.quizzes.length;
        currentIndex = nextIdx;
        logActivity('แบบทดสอบ', 'สุ่มโจทย์คิดเร็วข้อใหม่', DATA.quizzes[currentIndex].id, '');
        renderQuick();
      });
    }
  }

  /* ========================================================================
     2. LESSONS PAGE (lessons.html)
     ======================================================================== */
  function initLessonsPage() {
    const paramGrade = getQueryParam('grade');
    const paramLesson = getQueryParam('lesson');

    let activeGrade = ['p4', 'p5', 'p6'].includes(paramGrade) ? paramGrade : 'p4';
    let activeLessonId = null;

    if (paramLesson) {
      const found = DATA.lessons.find((l) => l.id === paramLesson);
      if (found) {
        activeGrade = found.grade;
        activeLessonId = found.id;
      }
    }

    let revealedSteps = 0;

    const tabBtns = document.querySelectorAll('[data-grade-tab]');
    const sidebarList = document.getElementById('lesson-list');
    const sidebarTitle = document.getElementById('lesson-sidebar-title');
    const viewer = document.getElementById('lesson-viewer');

    function getGradeLessons() {
      return DATA.lessons.filter((l) => l.grade === activeGrade);
    }

    function renderTabs() {
      tabBtns.forEach((btn) => {
        const g = btn.dataset.gradeTab;
        btn.classList.toggle('active', g === activeGrade);
      });
      const bannerImg = document.getElementById('lessons-banner-img');
      if (bannerImg) {
        bannerImg.src = `assets/images/grade-${activeGrade}.jpg`;
        bannerImg.alt = `ภาพประกอบบทเรียนคณิตศาสตร์ ${DATA.grades[activeGrade].name}`;
      }
    }

    function renderSidebar() {
      const progress = loadProgress();
      const gradeLessons = getGradeLessons();
      if (!activeLessonId || !gradeLessons.some((l) => l.id === activeLessonId)) {
        activeLessonId = gradeLessons[0].id;
      }

      if (sidebarTitle) {
        sidebarTitle.textContent = `สารบัญบทเรียน ${DATA.grades[activeGrade].name}`;
      }

      sidebarList.innerHTML = gradeLessons
        .map((lesson, idx) => {
          const isDone = progress.completedLessons.includes(lesson.id);
          const isActive = lesson.id === activeLessonId;
          return `
            <button type="button" class="lesson-item-btn ${isActive ? 'active' : ''}" data-lesson-id="${lesson.id}">
              <div>
                <div class="lesson-item-title">${idx + 1}. ${escapeHtml(lesson.title)}</div>
                <div class="lesson-item-sub">${escapeHtml(lesson.subtitle)}</div>
              </div>
              <span class="done-dot ${isDone ? 'completed' : ''}" title="${isDone ? 'เรียนจบแล้ว' : 'ยังไม่เสร็จ'}">✓</span>
            </button>
          `;
        })
        .join('');

      sidebarList.querySelectorAll('[data-lesson-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeLessonId = btn.dataset.lessonId;
          revealedSteps = 0;
          const pickedLesson = DATA.lessons.find((l) => l.id === activeLessonId);
          if (pickedLesson) {
            logActivity('บทเรียน', 'เลือกบทเรียน', `${pickedLesson.code}: ${pickedLesson.title}`, '');
          }
          renderSidebar();
          renderLessonContent();
        });
      });
    }

    function renderWalkthroughSteps(lesson) {
      const stepsContainer = document.getElementById('steps-list');
      const nextStepBtn = document.getElementById('btn-next-step');
      const showAllBtn = document.getElementById('btn-show-all-steps');
      const resetStepsBtn = document.getElementById('btn-reset-steps');
      if (!stepsContainer) return;

      const total = lesson.example.steps.length;
      if (revealedSteps === 0) {
        stepsContainer.innerHTML = `<p style="color: var(--text-light); margin: 4px 0;">ลองคิดคำตอบด้วยตัวเองก่อน แล้วกดปุ่ม <strong>"ดูขั้นถัดไป"</strong> เพื่อตรวจทีละขั้นตอน</p>`;
      } else {
        stepsContainer.innerHTML = lesson.example.steps
          .slice(0, revealedSteps)
          .map((step, i) => {
            const isLast = i === total - 1;
            return `
              <div class="step-card ${isLast ? 'answer-step' : ''}">
                <div class="step-num">${isLast ? '✓' : i + 1}</div>
                <div>${escapeHtml(step)}</div>
              </div>
            `;
          })
          .join('');
      }

      if (nextStepBtn) {
        nextStepBtn.disabled = revealedSteps >= total;
        nextStepBtn.textContent = revealedSteps >= total ? 'แสดงครบทุกขั้นแล้ว' : `ดูขั้นถัดไป (${revealedSteps}/${total})`;
      }
      if (showAllBtn) showAllBtn.classList.toggle('hidden', revealedSteps >= total);
      if (resetStepsBtn) resetStepsBtn.classList.toggle('hidden', revealedSteps === 0);
    }

    function renderLessonContent() {
      const progress = loadProgress();
      const gradeLessons = getGradeLessons();
      const idx = gradeLessons.findIndex((l) => l.id === activeLessonId);
      const lesson = gradeLessons[idx] || gradeLessons[0];
      const isDone = progress.completedLessons.includes(lesson.id);
      const prevLesson = idx > 0 ? gradeLessons[idx - 1] : null;
      const nextLesson = idx < gradeLessons.length - 1 ? gradeLessons[idx + 1] : null;

      viewer.innerHTML = `
        <div class="lesson-header">
          <div>
            <span class="grade-pill pill-${lesson.grade}">${escapeHtml(lesson.code)}</span>
            <h2>${escapeHtml(lesson.title)}</h2>
            <p style="color: var(--text-muted); margin: 0;">${escapeHtml(lesson.subtitle)}</p>
          </div>
          <button type="button" id="btn-toggle-complete" class="btn ${isDone ? 'btn-success' : 'btn-outline'}">
            ${isDone ? '✓ เรียนจบบทนี้แล้ว' : 'ทำเครื่องหมายว่าเรียนจบ (+2 ดาว)'}
          </button>
        </div>

        <div class="lesson-summary">
          <strong>สรุปใจความสำคัญ:</strong> ${escapeHtml(lesson.summary)}
        </div>

        <div class="key-points">
          ${lesson.keyPoints
            .map(
              (kp) => `
            <div class="key-point-card">
              <strong>${escapeHtml(kp.title)}</strong>
              <span>${escapeHtml(kp.text)}</span>
            </div>
          `
            )
            .join('')}
        </div>

        <figure class="visual-diagram">
          ${lesson.svg}
          <figcaption>${escapeHtml(lesson.svgCaption)}</figcaption>
        </figure>

        <div class="tip-box">
          💡 <strong>เทคนิคจำง่าย:</strong> ${escapeHtml(lesson.tip)}
        </div>

        <div class="walkthrough-box">
          <h3 style="margin-bottom: 10px;">📝 ตัวอย่างโจทย์และวิธีคิดทีละขั้น</h3>
          <div class="walkthrough-problem">โจทย์: ${escapeHtml(lesson.example.problem)}</div>
          <div class="steps-list" id="steps-list"></div>
          <div class="walkthrough-controls">
            <button type="button" id="btn-next-step" class="btn btn-primary btn-sm">ดูขั้นถัดไป</button>
            <button type="button" id="btn-show-all-steps" class="btn btn-soft btn-sm">แสดงทุกขั้น</button>
            <button type="button" id="btn-reset-steps" class="btn btn-outline btn-sm">ซ่อนเฉลย</button>
          </div>
        </div>

        <div class="lesson-actions-footer">
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            ${prevLesson ? `<button type="button" class="btn btn-outline btn-sm" id="btn-prev-lesson">← บทก่อนหน้า</button>` : ''}
            ${nextLesson ? `<button type="button" class="btn btn-outline btn-sm" id="btn-next-lesson">บทถัดไป →</button>` : ''}
          </div>
          <a href="quiz.html?grade=${lesson.grade}&lesson=${lesson.id}" class="btn btn-accent">
            🎯 ทำแบบฝึกหัดบทนี้
          </a>
        </div>
      `;

      renderWalkthroughSteps(lesson);

      document.getElementById('btn-next-step').addEventListener('click', () => {
        if (revealedSteps < lesson.example.steps.length) {
          revealedSteps += 1;
          logActivity('บทเรียน', 'เปิดดูวิธีทำทีละขั้น', `${lesson.code}`, `ขั้นที่ ${revealedSteps}/${lesson.example.steps.length}`);
          renderWalkthroughSteps(lesson);
        }
      });

      document.getElementById('btn-show-all-steps').addEventListener('click', () => {
        revealedSteps = lesson.example.steps.length;
        logActivity('บทเรียน', 'แสดงวิธีทำทุกขั้น', `${lesson.code}`, '');
        renderWalkthroughSteps(lesson);
      });

      document.getElementById('btn-reset-steps').addEventListener('click', () => {
        revealedSteps = 0;
        logActivity('บทเรียน', 'ซ่อนเฉลยวิธีทำ', `${lesson.code}`, '');
        renderWalkthroughSteps(lesson);
      });

      document.getElementById('btn-toggle-complete').addEventListener('click', () => {
        const p = loadProgress();
        const exists = p.completedLessons.includes(lesson.id);
        if (exists) {
          p.completedLessons = p.completedLessons.filter((id) => id !== lesson.id);
        } else {
          p.completedLessons.push(lesson.id);
          p.stars += 2;
        }
        saveProgress(p);
        logActivity('บทเรียน', exists ? 'ยกเลิกสถานะเรียนจบ' : 'ทำเครื่องหมายเรียนจบ', `${lesson.code}: ${lesson.title}`, `รวม ${p.completedLessons.length}/15 บท`);
        if (!exists) {
          recordStudentEvent('เรียนจบบทเรียน', `${lesson.code}: ${lesson.title}`);
        }
        renderSidebar();
        renderLessonContent();
      });

      const btnPrev = document.getElementById('btn-prev-lesson');
      if (btnPrev && prevLesson) {
        btnPrev.addEventListener('click', () => {
          activeLessonId = prevLesson.id;
          revealedSteps = 0;
          renderSidebar();
          renderLessonContent();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      }

      const btnNext = document.getElementById('btn-next-lesson');
      if (btnNext && nextLesson) {
        btnNext.addEventListener('click', () => {
          activeLessonId = nextLesson.id;
          revealedSteps = 0;
          renderSidebar();
          renderLessonContent();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      }
    }

    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeGrade = btn.dataset.gradeTab;
        activeLessonId = null;
        revealedSteps = 0;
        logActivity('บทเรียน', 'เลือกแท็บระดับชั้น', DATA.grades[activeGrade].name, '');
        renderTabs();
        renderSidebar();
        renderLessonContent();
      });
    });

    renderTabs();
    renderSidebar();
    renderLessonContent();
  }

  /* ========================================================================
     3. QUIZ PAGE (quiz.html)
     ======================================================================== */
  function initQuizPage() {
    const setupEl = document.getElementById('quiz-setup');
    const stageEl = document.getElementById('quiz-stage');
    const resultEl = document.getElementById('quiz-result');

    const gradeSelect = document.getElementById('quiz-grade-select');
    const lessonSelect = document.getElementById('quiz-lesson-select');
    const countSelect = document.getElementById('quiz-count-select');
    const timerCheck = document.getElementById('quiz-timer-check');
    const startBtn = document.getElementById('btn-start-quiz');

    if (!setupEl || !gradeSelect) return;

    function populateLessonSelect() {
      const selectedGrade = gradeSelect.value;
      const lessons = selectedGrade === 'all' ? DATA.lessons : DATA.lessons.filter((l) => l.grade === selectedGrade);
      lessonSelect.innerHTML =
        `<option value="all">ทุกบทเรียน (${selectedGrade === 'all' ? 'รวม ป.4–ป.6' : DATA.grades[selectedGrade].short})</option>` +
        lessons.map((l) => `<option value="${l.id}">${escapeHtml(l.code)}: ${escapeHtml(l.title)}</option>`).join('');
    }

    // รองรับลิงก์ตรงจากหน้าบทเรียน
    const paramGrade = getQueryParam('grade');
    const paramLesson = getQueryParam('lesson');
    if (['p4', 'p5', 'p6'].includes(paramGrade)) {
      gradeSelect.value = paramGrade;
    }
    populateLessonSelect();
    if (paramLesson && Array.from(lessonSelect.options).some((o) => o.value === paramLesson)) {
      lessonSelect.value = paramLesson;
      countSelect.value = 'all';
    }

    gradeSelect.addEventListener('change', () => {
      populateLessonSelect();
      logActivity('แบบทดสอบ', 'เลือกตัวกรองระดับชั้นสอบ', gradeSelect.options[gradeSelect.selectedIndex].textContent, '');
    });
    lessonSelect.addEventListener('change', () => {
      logActivity('แบบทดสอบ', 'เลือกหัวข้อ/บทเรียนสอบ', lessonSelect.options[lessonSelect.selectedIndex].textContent, '');
    });
    countSelect.addEventListener('change', () => {
      logActivity('แบบทดสอบ', 'เลือกจำนวนข้อสอบ', countSelect.options[countSelect.selectedIndex].textContent, '');
    });
    timerCheck.addEventListener('change', () => {
      logActivity('แบบทดสอบ', 'ตั้งค่าตัวจับเวลา', timerCheck.checked ? 'เปิดจับเวลา' : 'ปิดจับเวลา', '');
    });

    let state = {
      questions: [],
      index: 0,
      score: 0,
      answers: [],
      useTimer: true,
      elapsedSec: 0,
      timerId: null
    };

    function stopTimer() {
      if (state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
      }
    }

    function formatTime(sec) {
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return `${m}:${s}`;
    }

    function startQuiz() {
      const g = gradeSelect.value;
      const l = lessonSelect.value;
      const c = countSelect.value;

      let pool = DATA.quizzes.filter((q) => {
        if (g !== 'all' && q.grade !== g) return false;
        if (l !== 'all' && q.lessonId !== l) return false;
        return true;
      });

      pool = shuffleArray(pool);
      if (c !== 'all') {
        pool = pool.slice(0, Number(c));
      }

      if (pool.length === 0) {
        window.alert('ไม่พบข้อสอบในหมวดที่เลือก กรุณาลองเลือกใหม่อีกครั้ง');
        return;
      }

      stopTimer();
      state = {
        questions: pool,
        index: 0,
        score: 0,
        answers: [],
        useTimer: timerCheck.checked,
        elapsedSec: 0,
        timerId: null
      };

      setupEl.classList.add('hidden');
      resultEl.classList.add('hidden');
      stageEl.classList.remove('hidden');
      logActivity(
        'แบบทดสอบ',
        'เริ่มทำแบบทดสอบ',
        `${gradeSelect.options[gradeSelect.selectedIndex].textContent} / ${lessonSelect.options[lessonSelect.selectedIndex].textContent}`,
        `${pool.length} ข้อ | จับเวลา: ${state.useTimer ? 'เปิด' : 'ปิด'}`
      );

      const timerPill = document.getElementById('quiz-timer-pill');
      if (state.useTimer) {
        timerPill.classList.remove('hidden');
        timerPill.textContent = '⏱ 00:00';
        state.timerId = setInterval(() => {
          state.elapsedSec += 1;
          timerPill.textContent = `⏱ ${formatTime(state.elapsedSec)}`;
        }, 1000);
      } else {
        timerPill.classList.add('hidden');
      }

      renderQuestion();
    }

    function renderQuestion() {
      const q = state.questions[state.index];
      const total = state.questions.length;
      const gradeObj = DATA.grades[q.grade];

      document.getElementById('quiz-counter-pill').textContent = `ข้อที่ ${state.index + 1} / ${total}`;
      document.getElementById('quiz-score-pill').textContent = `คะแนน: ${state.score}`;
      document.getElementById('quiz-progress-fill').style.width = `${((state.index + 1) / total) * 100}%`;

      const gradeBadge = document.getElementById('quiz-question-grade');
      gradeBadge.className = `grade-pill pill-${q.grade}`;
      gradeBadge.textContent = gradeObj.name;

      document.getElementById('quiz-question-text').textContent = q.question;

      const expBox = document.getElementById('quiz-explanation');
      expBox.classList.add('hidden');
      expBox.innerHTML = '';

      const nextBtn = document.getElementById('btn-next-question');
      nextBtn.classList.add('hidden');
      nextBtn.textContent = state.index === total - 1 ? 'ดูสรุปคะแนน 🏆' : 'ข้อถัดไป →';

      const choicesEl = document.getElementById('quiz-choices');
      const letters = ['ก', 'ข', 'ค', 'ง'];
      choicesEl.innerHTML = q.choices
        .map(
          (ch, idx) => `
          <button type="button" class="choice-btn" data-idx="${idx}">
            <span class="choice-letter">${letters[idx]}</span>
            <span>${escapeHtml(ch)}</span>
          </button>
        `
        )
        .join('');

      choicesEl.querySelectorAll('.choice-btn').forEach((btn) => {
        btn.addEventListener('click', () => handleAnswer(Number(btn.dataset.idx)));
      });
    }

    function handleAnswer(picked) {
      const q = state.questions[state.index];
      const isCorrect = picked === q.answer;
      const buttons = document.querySelectorAll('#quiz-choices .choice-btn');
      buttons.forEach((b) => (b.disabled = true));

      if (isCorrect) {
        state.score += 1;
        buttons[picked].classList.add('correct');
      } else {
        buttons[picked].classList.add('wrong');
        buttons[q.answer].classList.add('correct');
      }

      state.answers.push({ question: q, picked, isCorrect });
      logActivity(
        'แบบทดสอบ',
        isCorrect ? 'ตอบข้อสอบ (ถูก)' : 'ตอบข้อสอบ (ผิด)',
        `ข้อที่ ${state.index + 1}: ${q.question}`,
        `เลือก: ${q.choices[picked]}${isCorrect ? '' : ' | เฉลย: ' + q.choices[q.answer]}`
      );
      document.getElementById('quiz-score-pill').textContent = `คะแนน: ${state.score}`;

      const expBox = document.getElementById('quiz-explanation');
      expBox.className = `explanation-box ${isCorrect ? 'is-correct' : 'is-wrong'}`;
      expBox.innerHTML = `
        <strong>${isCorrect ? '✅ ถูกต้อง! เก่งมาก' : `❌ ยังไม่ถูก (คำตอบที่ถูกคือ: ${escapeHtml(q.choices[q.answer])})`}</strong>
        <div style="margin-top:4px;">💡 <strong>วิธีคิด:</strong> ${escapeHtml(q.explanation)}</div>
      `;

      document.getElementById('btn-next-question').classList.remove('hidden');
    }

    function finishQuiz() {
      stopTimer();
      const total = state.questions.length;
      const pct = Math.round((state.score / total) * 100);
      const earnedStars = state.score + (pct === 100 ? 3 : 0);

      const p = loadProgress();
      p.quizAttempts += 1;
      p.stars += earnedStars;
      if (pct === 100) p.perfectQuizzes += 1;
      saveProgress(p);

      const scopeGradeLabel = gradeSelect.options[gradeSelect.selectedIndex] ? gradeSelect.options[gradeSelect.selectedIndex].textContent : gradeSelect.value;
      const scopeLessonLabel = lessonSelect.options[lessonSelect.selectedIndex] ? lessonSelect.options[lessonSelect.selectedIndex].textContent : lessonSelect.value;
      const scopeText = `${scopeGradeLabel} | ${scopeLessonLabel}`;
      logActivity('แบบทดสอบ', 'ส่งแบบทดสอบเสร็จสิ้น', scopeText, `คะแนน ${state.score}/${total} (${pct}%) | รับ +${earnedStars} ดาว`);
      recordStudentEvent('ทำแบบทดสอบเสร็จ', `${scopeText} (${state.score}/${total} = ${pct}%)`, {
        scope: scopeText,
        score: state.score,
        total: total,
        percent: pct,
        elapsedSec: state.useTimer ? state.elapsedSec : 0,
        earnedStars: earnedStars
      });

      let ratingText = 'พยายามได้ดีมาก ลองทบทวนบทเรียนแล้วมาลุยใหม่นะ!';
      let starIcons = '⭐';
      if (pct === 100) {
        ratingText = 'สุดยอดไปเลย! ได้คะแนนเต็ม 100% รับโบนัส +3 ดาว!';
        starIcons = '⭐⭐⭐';
      } else if (pct >= 80) {
        ratingText = 'ยอดเยี่ยมมาก! เข้าใจเนื้อหาได้แม่นยำสุด ๆ';
        starIcons = '⭐⭐⭐';
      } else if (pct >= 60) {
        ratingText = 'ดีมากเลย! ฝึกอีกนิดจะได้เต็มแน่นอน';
        starIcons = '⭐⭐';
      }

      stageEl.classList.add('hidden');
      resultEl.classList.remove('hidden');

      resultEl.innerHTML = `
        <div style="text-align:center;">
          <div class="result-stars">${starIcons}</div>
          <div class="result-score-ring">${state.score}/${total}</div>
          <h2>ได้คะแนน ${pct}% (รับเพิ่ม +${earnedStars} ดาว)</h2>
          <p style="color: var(--text-muted); margin-bottom: 10px;">${ratingText}</p>
          ${state.useTimer ? `<p style="font-size:0.92rem; color:var(--text-light);">⏱ เวลาที่ใช้: ${formatTime(state.elapsedSec)}</p>` : ''}
          <div style="display:flex; justify-content:center; gap:12px; flex-wrap:wrap; margin: 22px 0 28px;">
            <button type="button" id="btn-retry-quiz" class="btn btn-primary">🔄 ทำอีกครั้ง</button>
            <button type="button" id="btn-change-quiz" class="btn btn-outline">⚙️ เปลี่ยนหัวข้อ</button>
            <a href="lessons.html" class="btn btn-soft">📖 กลับไปทบทวนบทเรียน</a>
          </div>
        </div>
        <hr style="border:none; border-top:1px solid var(--border); margin: 20px 0;">
        <h3 style="margin-bottom: 14px;">📋 สรุปเฉลยทุกข้อ</h3>
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${state.answers
            .map(
              (a, i) => `
            <div class="step-card ${a.isCorrect ? 'answer-step' : ''}" style="${!a.isCorrect ? 'background:var(--danger-bg); border-color:#fca5a5;' : ''}">
              <div class="step-num" style="${!a.isCorrect ? 'background:var(--danger);' : ''}">${i + 1}</div>
              <div>
                <strong>${escapeHtml(a.question.question)}</strong>
                <div style="font-size:0.92rem; margin-top:4px;">
                  คำตอบที่เลือก: <strong>${escapeHtml(a.question.choices[a.picked])}</strong>
                  ${!a.isCorrect ? ` | เฉลย: <strong>${escapeHtml(a.question.choices[a.question.answer])}</strong>` : ''}
                </div>
                <div style="font-size:0.88rem; color:var(--text-muted); margin-top:2px;">วิธีคิด: ${escapeHtml(a.question.explanation)}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;

      document.getElementById('btn-retry-quiz').addEventListener('click', startQuiz);
      document.getElementById('btn-change-quiz').addEventListener('click', () => {
        resultEl.classList.add('hidden');
        setupEl.classList.remove('hidden');
      });
    }

    startBtn.addEventListener('click', startQuiz);

    document.getElementById('btn-next-question').addEventListener('click', () => {
      if (state.index < state.questions.length - 1) {
        state.index += 1;
        renderQuestion();
      } else {
        finishQuiz();
      }
    });

    document.getElementById('btn-quit-quiz').addEventListener('click', () => {
      stopTimer();
      logActivity('แบบทดสอบ', 'ออกจากชุดสอบกลางคัน', `ทำไปแล้ว ${state.answers.length}/${state.questions.length} ข้อ`, '');
      stageEl.classList.add('hidden');
      setupEl.classList.remove('hidden');
    });
  }

  /* ========================================================================
     4. FORMULAS & INTERACTIVE GEOMETRY LAB (formulas.html)
     ======================================================================== */
  function initFormulasPage() {
    initGeometryLab();
    initFormulaCards();
    initMultiplicationTable();
  }

  function initGeometryLab() {
    const shapeTabs = document.querySelectorAll('[data-shape]');
    const controlsEl = document.getElementById('lab-controls');
    const outputsEl = document.getElementById('lab-outputs');
    const svgWrap = document.getElementById('lab-svg-wrap');
    if (!controlsEl || !svgWrap) return;

    let shape = 'rect';
    const values = { w: 8, h: 5, d: 4, base: 10, triH: 6, r: 7 };

    function renderLab() {
      shapeTabs.forEach((b) => b.classList.toggle('active', b.dataset.shape === shape));

      if (shape === 'rect') {
        controlsEl.innerHTML = `
          <div class="slider-group">
            <div class="slider-label"><span>ความยาว (ยาว)</span><span id="val-w">${values.w} ซม.</span></div>
            <input type="range" class="slider-input" id="in-w" min="2" max="15" value="${values.w}">
          </div>
          <div class="slider-group">
            <div class="slider-label"><span>ความกว้าง (กว้าง)</span><span id="val-h">${values.h} ซม.</span></div>
            <input type="range" class="slider-input" id="in-h" min="2" max="12" value="${values.h}">
          </div>
        `;
        document.getElementById('in-w').addEventListener('input', (e) => { values.w = Number(e.target.value); updateVisual(); });
        document.getElementById('in-h').addEventListener('input', (e) => { values.h = Number(e.target.value); updateVisual(); });
      } else if (shape === 'tri') {
        controlsEl.innerHTML = `
          <div class="slider-group">
            <div class="slider-label"><span>ความยาวฐาน (b)</span><span id="val-base">${values.base} ซม.</span></div>
            <input type="range" class="slider-input" id="in-base" min="2" max="16" value="${values.base}">
          </div>
          <div class="slider-group">
            <div class="slider-label"><span>ความสูง (h)</span><span id="val-triH">${values.triH} ซม.</span></div>
            <input type="range" class="slider-input" id="in-triH" min="2" max="14" value="${values.triH}">
          </div>
        `;
        document.getElementById('in-base').addEventListener('input', (e) => { values.base = Number(e.target.value); updateVisual(); });
        document.getElementById('in-triH').addEventListener('input', (e) => { values.triH = Number(e.target.value); updateVisual(); });
      } else if (shape === 'circle') {
        controlsEl.innerHTML = `
          <div class="slider-group">
            <div class="slider-label"><span>รัศมีวงกลม (r)</span><span id="val-r">${values.r} ซม.</span></div>
            <input type="range" class="slider-input" id="in-r" min="1" max="14" value="${values.r}">
          </div>
          <p style="font-size:0.88rem; color:var(--text-muted); margin:0;">ใช้ค่าประมาณ π ≈ 3.14 (และลองปรับ r = 7 หรือ 14 เพื่อเทียบกับ 22/7!)</p>
        `;
        document.getElementById('in-r').addEventListener('input', (e) => { values.r = Number(e.target.value); updateVisual(); });
      } else if (shape === 'box') {
        controlsEl.innerHTML = `
          <div class="slider-group">
            <div class="slider-label"><span>ความกว้าง</span><span id="val-d">${values.d} ซม.</span></div>
            <input type="range" class="slider-input" id="in-d" min="2" max="10" value="${values.d}">
          </div>
          <div class="slider-group">
            <div class="slider-label"><span>ความยาว</span><span id="val-w">${values.w} ซม.</span></div>
            <input type="range" class="slider-input" id="in-w" min="2" max="12" value="${values.w}">
          </div>
          <div class="slider-group">
            <div class="slider-label"><span>ความสูง</span><span id="val-h">${values.h} ซม.</span></div>
            <input type="range" class="slider-input" id="in-h" min="2" max="10" value="${values.h}">
          </div>
        `;
        document.getElementById('in-d').addEventListener('input', (e) => { values.d = Number(e.target.value); updateVisual(); });
        document.getElementById('in-w').addEventListener('input', (e) => { values.w = Number(e.target.value); updateVisual(); });
        document.getElementById('in-h').addEventListener('input', (e) => { values.h = Number(e.target.value); updateVisual(); });
      }

      updateVisual();
    }

    function updateVisual() {
      if (shape === 'rect') {
        document.getElementById('val-w').textContent = `${values.w} ซม.`;
        document.getElementById('val-h').textContent = `${values.h} ซม.`;
        const area = values.w * values.h;
        const peri = 2 * (values.w + values.h);
        const rw = values.w * 16;
        const rh = values.h * 14;
        const x = (320 - rw) / 2;
        const y = (220 - rh) / 2;

        svgWrap.innerHTML = `
          <svg viewBox="0 0 320 220" width="320" height="220">
            <rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="#ccfbf1" stroke="#0d9488" stroke-width="3" rx="4"/>
            <text x="160" y="${y - 8}" text-anchor="middle" font-family="Prompt" font-size="13" font-weight="700" fill="#0f766e">ยาว ${values.w} ซม.</text>
            <text x="${x + rw + 8}" y="${y + rh / 2 + 5}" font-family="Prompt" font-size="13" font-weight="700" fill="#0f766e">กว้าง ${values.h}</text>
            <text x="160" y="${y + rh / 2 + 5}" text-anchor="middle" font-family="Prompt" font-size="14" font-weight="700" fill="#134e4a">${area} ตร.ซม.</text>
          </svg>
        `;
        outputsEl.innerHTML = `
          <div class="lab-metric"><div class="lab-metric-label">พื้นที่ (กว้าง × ยาว)</div><div class="lab-metric-val">${area} ตร.ซม.</div></div>
          <div class="lab-metric"><div class="lab-metric-label">ความยาวรอบรูป</div><div class="lab-metric-val">${peri} ซม.</div></div>
        `;
      } else if (shape === 'tri') {
        document.getElementById('val-base').textContent = `${values.base} ซม.`;
        document.getElementById('val-triH').textContent = `${values.triH} ซม.`;
        const area = 0.5 * values.base * values.triH;
        const bw = values.base * 14;
        const th = values.triH * 11;
        const x1 = (320 - bw) / 2;
        const x2 = x1 + bw;
        const yBottom = 185;
        const yTop = yBottom - th;

        svgWrap.innerHTML = `
          <svg viewBox="0 0 320 220" width="320" height="220">
            <polygon points="160,${yTop} ${x1},${yBottom} ${x2},${yBottom}" fill="#ffedd5" stroke="#ea580c" stroke-width="3"/>
            <line x1="160" y1="${yTop}" x2="160" y2="${yBottom}" stroke="#c2410c" stroke-width="2" stroke-dasharray="5 3"/>
            <text x="160" y="${yBottom + 20}" text-anchor="middle" font-family="Prompt" font-size="13" font-weight="700" fill="#9a3412">ฐาน = ${values.base} ซม.</text>
            <text x="168" y="${(yTop + yBottom) / 2}" font-family="Prompt" font-size="13" font-weight="700" fill="#9a3412">สูง ${values.triH}</text>
          </svg>
        `;
        outputsEl.innerHTML = `
          <div class="lab-metric"><div class="lab-metric-label">พื้นที่ (½ × ฐาน × สูง)</div><div class="lab-metric-val">${area} ตร.ซม.</div></div>
          <div class="lab-metric"><div class="lab-metric-label">วิธีแทนสูตร</div><div class="lab-metric-val" style="font-size:1rem;">½ × ${values.base} × ${values.triH}</div></div>
        `;
      } else if (shape === 'circle') {
        document.getElementById('val-r').textContent = `${values.r} ซม.`;
        const pi = values.r % 7 === 0 ? 22 / 7 : 3.14;
        const piLabel = values.r % 7 === 0 ? '22/7' : '3.14';
        const area = Number((pi * values.r * values.r).toFixed(2));
        const circ = Number((2 * pi * values.r).toFixed(2));
        const radiusPx = Math.max(24, values.r * 6.2);

        svgWrap.innerHTML = `
          <svg viewBox="0 0 320 220" width="320" height="220">
            <circle cx="160" cy="110" r="${radiusPx}" fill="#dbeafe" stroke="#2563eb" stroke-width="3"/>
            <circle cx="160" cy="110" r="4" fill="#1e3a8a"/>
            <line x1="160" y1="110" x2="${160 + radiusPx}" y2="110" stroke="#dc2626" stroke-width="2.5"/>
            <text x="${160 + radiusPx / 2}" y="102" text-anchor="middle" font-family="Prompt" font-size="13" font-weight="700" fill="#dc2626">r = ${values.r}</text>
          </svg>
        `;
        outputsEl.innerHTML = `
          <div class="lab-metric"><div class="lab-metric-label">พื้นที่ (πr², π≈${piLabel})</div><div class="lab-metric-val">${area} ตร.ซม.</div></div>
          <div class="lab-metric"><div class="lab-metric-label">ความยาวรอบวง (2πr)</div><div class="lab-metric-val">${circ} ซม.</div></div>
        `;
      } else if (shape === 'box') {
        document.getElementById('val-d').textContent = `${values.d} ซม.`;
        document.getElementById('val-w').textContent = `${values.w} ซม.`;
        document.getElementById('val-h').textContent = `${values.h} ซม.`;
        const vol = values.d * values.w * values.h;
        const baseArea = values.d * values.w;
        const bw = values.w * 11;
        const bh = values.h * 11;
        const dx = values.d * 5;
        const dy = values.d * 3;
        const x = 90;
        const y = 185 - bh;

        svgWrap.innerHTML = `
          <svg viewBox="0 0 320 220" width="320" height="220">
            <polygon points="${x},${y} ${x + bw},${y} ${x + bw + dx},${y - dy} ${x + dx},${y - dy}" fill="#c7d2fe" stroke="#4f46e5" stroke-width="2"/>
            <polygon points="${x},${y} ${x + bw},${y} ${x + bw},${y + bh} ${x},${y + bh}" fill="#e0e7ff" stroke="#4f46e5" stroke-width="2"/>
            <polygon points="${x + bw},${y} ${x + bw + dx},${y - dy} ${x + bw + dx},${y + bh - dy} ${x + bw},${y + bh}" fill="#a5b4fc" stroke="#4f46e5" stroke-width="2"/>
            <text x="${x + bw / 2}" y="${y + bh + 20}" text-anchor="middle" font-family="Prompt" font-size="12" font-weight="700" fill="#312e81">ยาว ${values.w}</text>
            <text x="${x - 8}" y="${y + bh / 2 + 4}" text-anchor="end" font-family="Prompt" font-size="12" font-weight="700" fill="#312e81">สูง ${values.h}</text>
            <text x="${x + bw + dx / 2 + 16}" y="${y + bh - dy / 2 + 12}" font-family="Prompt" font-size="12" font-weight="700" fill="#312e81">กว้าง ${values.d}</text>
          </svg>
        `;
        outputsEl.innerHTML = `
          <div class="lab-metric"><div class="lab-metric-label">ปริมาตร (กว้าง×ยาว×สูง)</div><div class="lab-metric-val">${vol} ลบ.ซม.</div></div>
          <div class="lab-metric"><div class="lab-metric-label">พื้นที่ฐาน</div><div class="lab-metric-val">${baseArea} ตร.ซม.</div></div>
        `;
      }
    }

    shapeTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        shape = btn.dataset.shape;
        logActivity('คลังสูตร/ทดลอง', 'เลือกรูปทรงเรขาคณิต', btn.textContent.trim(), '');
        renderLab();
      });
    });

    controlsEl.addEventListener('change', (e) => {
      if (e.target && e.target.matches('input[type="range"]')) {
        logActivity('คลังสูตร/ทดลอง', 'ปรับขนาดรูปทรงจำลอง', shape, JSON.stringify(values));
      }
    });

    renderLab();
  }

  function initFormulaCards() {
    const grid = document.getElementById('formula-grid');
    const filterBtns = document.querySelectorAll('[data-formula-cat]');
    const searchInput = document.getElementById('formula-search');
    if (!grid) return;

    let activeCat = 'all';

    function render() {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      const filtered = DATA.formulas.filter((f) => {
        if (activeCat !== 'all' && f.category !== activeCat) return false;
        if (q && !`${f.name} ${f.formula} ${f.category} ${f.grade}`.toLowerCase().includes(q)) return false;
        return true;
      });

      if (filtered.length === 0) {
        grid.innerHTML = `<p style="color:var(--text-muted);">ไม่พบสูตรที่ตรงกับคำค้นหา</p>`;
        return;
      }

      grid.innerHTML = filtered
        .map(
          (f) => `
          <article class="formula-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span class="grade-pill" style="margin:0; background:var(--primary-light); color:var(--primary-dark);">${escapeHtml(f.category)}</span>
              <span style="font-family:var(--font-heading); font-size:0.84rem; font-weight:700; color:var(--text-light);">${escapeHtml(f.grade)}</span>
            </div>
            <h3 style="margin: 10px 0 4px;">${escapeHtml(f.name)}</h3>
            <div class="formula-math">${escapeHtml(f.formula)}</div>
            <div class="formula-example">ตัวอย่าง: ${escapeHtml(f.example)}</div>
          </article>
        `
        )
        .join('');
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCat = btn.dataset.formulaCat;
        filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
        logActivity('คลังสูตร/ทดลอง', 'กรองหมวดหมู่สูตร', btn.textContent.trim(), '');
        render();
      });
    });

    let formulaSearchTimer = null;
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        render();
        clearTimeout(formulaSearchTimer);
        const val = searchInput.value.trim();
        if (val) {
          formulaSearchTimer = setTimeout(() => {
            logActivity('คลังสูตร/ทดลอง', 'ค้นหาสูตรคณิตศาสตร์', val, '');
          }, 800);
        }
      });
    }
    render();
  }

  function initMultiplicationTable() {
    const table = document.getElementById('mult-table');
    const readout = document.getElementById('mult-readout');
    if (!table) return;

    let html = '<thead><tr><th>×</th>';
    for (let c = 2; c <= 12; c++) html += `<th>${c}</th>`;
    html += '</tr></thead><tbody>';

    for (let r = 2; r <= 12; r++) {
      html += `<tr><th>${r}</th>`;
      for (let c = 2; c <= 12; c++) {
        html += `<td data-r="${r}" data-c="${c}">${r * c}</td>`;
      }
      html += '</tr>';
    }
    html += '</tbody>';
    table.innerHTML = html;

    function highlight(r, c) {
      table.querySelectorAll('td').forEach((td) => {
        const tr = Number(td.dataset.r);
        const tc = Number(td.dataset.c);
        td.classList.toggle('hl-cell', tr === r && tc === c);
        td.classList.toggle('hl-axis', (tr === r || tc === c) && !(tr === r && tc === c));
      });
      if (readout) {
        readout.textContent = `แม่ ${r} × ${c} = ${r * c}`;
      }
    }

    table.addEventListener('click', (e) => {
      const td = e.target.closest('td[data-r]');
      if (td) {
        const r = Number(td.dataset.r);
        const c = Number(td.dataset.c);
        highlight(r, c);
        logActivity('คลังสูตร/ทดลอง', 'เลือกช่องตารางสูตรคูณ', `แม่ ${r} × ${c} = ${r * c}`, '');
      }
    });

    highlight(7, 8);
  }

  /* ========================================================================
     5. OFFLINE WEBSITE-ONLY Q&A CHATBOT (Bottom-Right on All Pages)
     ======================================================================== */
  function initOfflineChatbot() {
    if (!DATA || document.getElementById('chatbot-root')) return;

    const CHAT_HISTORY_KEY = 'mathplay_chat_history_v1';

    const LESSON_KEYWORDS = {
      'p4-1': ['จำนวนนับ', '100,000', '100000', 'แสน', 'หลักแสน', 'หลักล้าน', 'ค่าประจำหลัก', 'ประมาณค่า', 'ปัดขึ้น', 'ปัดลง', 'ลำดับการคำนวณ', 'บวกลบคูณหารระคน', 'วงเล็บ'],
      'p4-2': ['เศษส่วน', 'เศษส่วนแท้', 'เศษเกิน', 'จำนวนคละ', 'บวกเศษส่วน', 'ลบเศษส่วน', 'ตัวส่วน', 'เศษส่วนอย่างต่ำ', 'เศษส่วนที่เท่ากัน'],
      'p4-3': ['ทศนิยม', '3 ตำแหน่ง', 'สามตำแหน่ง', 'ส่วนสิบ', 'ส่วนร้อย', 'ส่วนพัน', 'อ่านทศนิยม', 'บวกทศนิยม', 'ลบทศนิยม', 'จุดทศนิยม'],
      'p4-4': ['มุม', 'มุมแหลม', 'มุมฉาก', 'มุมป้าน', 'มุมตรง', 'สี่เหลี่ยมมุมฉาก', 'จัตุรัส', 'ผืนผ้า', 'ความยาวรอบรูป', 'พื้นที่สี่เหลี่ยม'],
      'p4-5': ['เวลา', 'ชั่วโมง', 'นาที', 'วินาที', 'ระยะเวลา', 'แผนภูมิแท่ง', 'สเกล'],
      'p5-1': ['คูณเศษส่วน', 'หารเศษส่วน', 'ส่วนกลับ', 'กลับเศษเป็นส่วน', 'ตัดทอน', 'เศษส่วน ป.5', 'เศษส่วนขั้นกลาง'],
      'p5-2': ['คูณทศนิยม', 'หารทศนิยม', 'เลื่อนจุด', 'ตำแหน่งทศนิยม', 'ทศนิยม ป.5', 'แปลงหน่วย'],
      'p5-3': ['ร้อยละ', 'เปอร์เซ็นต์', '%', 'บัญญัติไตรยางศ์', 'กำไร', 'ขาดทุน', 'ลดราคา', 'ราคาป้าย', 'ทุน'],
      'p5-4': ['สี่เหลี่ยมด้านขนาน', 'ด้านขนาน', 'ขนมเปียกปูน', 'ปริมาตร', 'ทรงสี่เหลี่ยมมุมฉาก', 'กล่อง', 'ลูกบาศก์', 'ความจุ', 'ลิตร', 'มิลลิลิตร', 'ลบ.ซม.'],
      'p5-5': ['แผนภูมิแท่งเปรียบเทียบ', 'กราฟเส้น', 'ย่นระยะ', 'เส้นหยัก', 'ค่าเฉลี่ย', 'แนวโน้ม'],
      'p6-1': ['ห.ร.ม.', 'ค.ร.น.', 'ตัวประกอบ', 'จำนวนเฉพาะ', 'แยกตัวประกอบ', 'หารสั้น', 'พร้อมกันอีกครั้ง', 'แบ่งให้เท่า'],
      'p6-2': ['อัตราส่วน', 'มาตราส่วน', 'แผนที่', 'ระยะทางจริง', 'ร้อยละประยุกต์', 'หาทุน'],
      'p6-3': ['สามเหลี่ยม', 'หลายเหลี่ยม', 'วงกลม', 'พาย', 'π', '22/7', '3.14', 'รัศมี', 'เส้นผ่านศูนย์กลาง', 'ความยาวรอบวง', 'รอบวง', 'พื้นที่วงกลม', 'พื้นที่สามเหลี่ยม', 'มุมภายใน'],
      'p6-4': ['สามมิติ', '3 มิติ', 'ปริซึม', 'พีระมิด', 'ทรงกระบอก', 'กรวย', 'ทรงกลม', 'รูปคลี่', 'ปริมาตรปริซึม', 'หน้าตัด'],
      'p6-5': ['แบบรูป', 'ความสัมพันธ์', 'พจน์ถัดไป', 'กำลังสอง', 'แผนภูมิรูปวงกลม', 'แผนภูมิวงกลม', 'pie chart']
    };

    const FORMULA_KEYWORDS = [
      ['จัตุรัส', 'สี่เหลี่ยมจัตุรัส'],
      ['ผืนผ้า', 'สี่เหลี่ยมผืนผ้า'],
      ['ด้านขนาน', 'ขนมเปียกปูน'],
      ['สามเหลี่ยม', 'พื้นที่สามเหลี่ยม', 'มุมภายใน'],
      ['วงกลม', 'รอบวง', 'พาย', 'π', 'พื้นที่วงกลม'],
      ['คางหมู', 'สี่เหลี่ยมคางหมู'],
      ['ทรงสี่เหลี่ยม', 'กล่อง', 'ปริมาตรกล่อง', 'กว้าง × ยาว × สูง'],
      ['ปริซึม', 'ปริมาตรปริซึม'],
      ['หารเศษส่วน', 'ส่วนกลับ'],
      ['ร้อยละ', 'เปอร์เซ็นต์', '%'],
      ['ห.ร.ม.', 'ค.ร.น.'],
      ['มาตราวัด', 'หน่วยวัด', 'กิโลเมตร', 'กิโลกรัม', 'ลิตร', 'ลูกบาศก์เซนติเมตร', 'ลบ.ซม.']
    ];

    const QUICK_SUGGESTIONS = [
      'เว็บนี้มีอะไรบ้าง?',
      'ป.4 เรียนอะไรบ้าง?',
      'สูตรพื้นที่วงกลม',
      'ห.ร.ม. กับ ค.ร.น. คืออะไร?',
      'วิธีสะสมดาวและเหรียญ',
      'สูตรคูณแม่ 7'
    ];

    function normalizeText(input) {
      const thaiDigits = '๐๑๒๓๔๕๖๗๘๙';
      let t = String(input || '').toLowerCase().trim();
      t = t.replace(/[๐-๙]/g, (d) => String(thaiDigits.indexOf(d)));
      t = t.replace(/\s+/g, ' ');
      t = t.replace(/ป\s*\.?\s*([456])/g, 'ป.$1');
      t = t.replace(/ประถม\s*(?:ศึกษา)?\s*(?:ปีที่)?\s*([456])/g, 'ป.$1');
      t = t.replace(/ห\s*\.?\s*ร\s*\.?\s*ม\.?/g, 'ห.ร.ม.');
      t = t.replace(/ค\s*\.?\s*ร\s*\.?\s*น\.?/g, 'ค.ร.น.');
      t = t.replace(/pi\b/g, 'π');
      return t;
    }

    function hasAny(text, list) {
      return list.some((kw) => text.includes(kw));
    }

    function buildLinksHtml(links) {
      if (!links || !links.length) return '';
      return `<div class="chat-link-row">${links
        .map((lk) => `<a class="chat-link-btn" href="${lk.href}">${escapeHtml(lk.label)}</a>`)
        .join('')}</div>`;
    }

    function answerFromWebsite(rawQuery) {
      const q = normalizeText(rawQuery);
      if (!q) return null;

      const asksExample = hasAny(q, ['ตัวอย่าง', 'วิธีทำ', 'วิธีคิด', 'โจทย์ตัวอย่าง', 'ทีละขั้น']);
      const asksFormula = hasAny(q, ['สูตร', 'คำนวณยังไง', 'หายังไง', 'หาอย่างไร', 'เท่ากับเท่าไร', 'มาตราวัด']);

      // 1. สูตรคูณแม่ 2–12 (ข้อมูลในหน้า formulas.html)
      const multMatch = q.match(/(?:สูตรคูณ|ตารางคูณ|ตารางสูตรคูณ|แม่)\s*([0-9]+)/);
      if (multMatch) {
        const n = Number(multMatch[1]);
        if (n >= 2 && n <= 12) {
          const rows = [];
          for (let i = 2; i <= 12; i++) rows.push(`${n} × ${i} = ${n * i}`);
          return (
            `<p><strong>✖️ ตารางสูตรคูณแม่ ${n}</strong> (จากหน้าคลังสูตรของเว็บไซต์):</p>` +
            `<p>${rows.join(' • ')}</p>` +
            buildLinksHtml([{ href: 'formulas.html#mult-table', label: '✖️ เปิดตารางสูตรคูณโต้ตอบ' }])
          );
        }
        return (
          `<p>ในเว็บไซต์ <strong>MathPlay ป.4–ป.6</strong> มีตารางสูตรคูณโต้ตอบตั้งแต่ <strong>แม่ 2 ถึง แม่ 12</strong> ครับ ลองถามเช่น "สูตรคูณแม่ 7" หรือกดเปิดดูตารางได้เลย</p>` +
          buildLinksHtml([{ href: 'formulas.html#mult-table', label: '✖️ เปิดตารางสูตรคูณ' }])
        );
      }

      if (hasAny(q, ['ตารางสูตรคูณ', 'สูตรคูณ'])) {
        return (
          `<p>ในหน้า <strong>คลังสูตร &amp; ทดลอง</strong> มีตารางสูตรคูณโต้ตอบ <strong>แม่ 2 – แม่ 12</strong> คลิกที่ช่องตัวเลขเพื่อไฮไลต์แถว คอลัมน์ และผลคูณได้ทันที หรือพิมพ์ถามผมเช่น <em>"สูตรคูณแม่ 8"</em> ก็ได้ครับ</p>` +
          buildLinksHtml([{ href: 'formulas.html#mult-table', label: '✖️ ไปที่ตารางสูตรคูณ' }])
        );
      }

      // 2. ห้องทดลองเรขาคณิตจำลอง / ออฟไลน์
      if (hasAny(q, ['ห้องทดลอง', 'จำลองเรขาคณิต', 'เลื่อนแถบ'])) {
        return (
          `<p><strong>🧪 ห้องทดลองเรขาคณิตจำลอง</strong> ในหน้าคลังสูตร สามารถเลื่อนแถบปรับขนาดและดูรูปกับผลลัพธ์แบบเรียลไทม์ได้ 4 รูปทรง ได้แก่:</p>` +
          `<ul><li>สี่เหลี่ยมผืนผ้า (ป.4) — พื้นที่และรอบรูป</li><li>รูปสามเหลี่ยม (ป.6) — พื้นที่ ½ × ฐาน × สูง</li><li>รูปวงกลม (ป.6) — พื้นที่ πr² และรอบวง 2πr</li><li>ทรงสี่เหลี่ยมมุมฉาก (ป.5) — ปริมาตรและพื้นที่ฐาน</li></ul>` +
          buildLinksHtml([{ href: 'formulas.html', label: '🧪 เปิดห้องทดลองเรขาคณิต' }])
        );
      }

      if (hasAny(q, ['google sheet', 'sheet', 'ชีต', 'ลงชื่อ', 'ข้อมูลนักเรียน', 'บันทึกคะแนน', 'ส่งคะแนน', 'เก็บข้อมูล', 'ซิงก์', 'sync', 'ประวัติแชต', 'บันทึกแชต'])) {
        const st = loadStudent();
        const chatCount = loadChatbotLogs().length;
        return (
          `<p><strong>📊 ระบบจัดเก็บข้อมูลนักเรียนและแชตบอตอัตโนมัติ (Google Sheet):</strong></p>` +
          `<p>${st ? `ลงชื่อปัจจุบัน: <strong>${escapeHtml(st.fullName)} (${escapeHtml(st.grade)})</strong>` : 'ยังไม่ได้ลงชื่อนักเรียน'} — ระบบบันทึกความคืบหน้า บทที่เรียนจบ คะแนนแบบทดสอบ และ <strong>คำถาม-คำตอบแชตบอต (${chatCount} รายการในเครื่องนี้)</strong> ลง Google Sheet (<code>Students</code>, <code>QuizLogs</code>, <code>ActivityLogs</code>, <code>ChatbotLogs</code>) อัตโนมัติ พร้อมปุ่มส่งออก CSV ครับ</p>` +
          `<div class="chat-link-row"><button type="button" class="chat-link-btn" style="border:none; cursor:pointer;" data-open-student-modal="student">👤 ลงชื่อนักเรียน</button><button type="button" class="chat-link-btn" style="border:none; cursor:pointer;" data-open-student-modal="teacher">⚙️ ตั้งค่า Google Sheet</button></div>`
        );
      }

      if (hasAny(q, ['qr', 'คิวอาร์', 'สแกน', 'แชร์เว็บ', 'ลิงก์เว็บ', 'url'])) {
        return (
          `<p><strong>📱 QR Code สำหรับเข้าสู่เว็บไซต์ MathPlay ป.4–ป.6:</strong></p>` +
          `<p>สามารถสแกน QR Code ที่ส่วนท้ายของทุกหน้า หรือที่การ์ด QR Code ด้านล่างหน้าหลัก เพื่อเปิดเว็บ <code>https://gblsfs-del.github.io/Mathematics/</code> บนมือถือและแท็บเล็ต พร้อมปุ่มดาวน์โหลดและขยายขึ้นจอสอนครับ</p>` +
          `<div class="chat-link-row"><button type="button" class="chat-link-btn" style="border:none; cursor:pointer;" data-open-qr-modal>📱 เปิด QR Code เต็มจอ</button><a class="chat-link-btn" href="index.html#qr-section">🔗 ไปที่ส่วน QR Code</a></div>`
        );
      }

      if (hasAny(q, ['ออฟไลน์', 'offline', 'ไม่ใช้เน็ต', 'localstorage'])) {
        return (
          `<p>เว็บไซต์ <strong>MathPlay ป.4–ป.6</strong> ทำงานแบบ <strong>Offline ได้ 100%</strong> ครับ ทั้งบทเรียน 15 บท, คลังข้อสอบ 45 ข้อ, ห้องทดลองเรขาคณิต, แชตบอตนี้ และการบันทึกดาว/ความคืบหน้าในเบราว์เซอร์ (<code>localStorage</code>) โดยไม่ต้องสมัครสมาชิก</p>`
        );
      }

      // 3. ดาวสะสม เหรียญรางวัล และความคืบหน้าของฉัน
      if (hasAny(q, ['เหรียญ', 'รางวัล', 'badge', 'ดาว', 'ความคืบหน้า', 'สถิติ', 'ปลดล็อก', 'รีเซ็ต'])) {
        const p = loadProgress();
        const badgeItems = DATA.badges
          .map((b) => {
            const ok = b.check(p);
            return `<li>${b.emoji} <strong>${escapeHtml(b.name)}</strong> (${ok ? 'ปลดล็อกแล้ว ✓' : 'ยังไม่ปลดล็อก'}) — ${escapeHtml(b.desc)}</li>`;
          })
          .join('');
        return (
          `<p><strong>⭐ สถิติปัจจุบันของคุณในเว็บนี้:</strong> เรียนจบแล้ว <strong>${p.completedLessons.length}/${DATA.lessons.length} บท</strong> | สะสม <strong>${p.stars} ดาว</strong> | ทำแบบทดสอบ <strong>${p.quizAttempts} ครั้ง</strong></p>` +
          `<p><strong>วิธีรับดาว:</strong> โจทย์คิดเร็วหน้าหลัก (+1 ดาว), เรียนจบบทเรียน (+2 ดาว), ทำแบบทดสอบ (+1 ดาวต่อข้อที่ถูก และโบนัส +3 ดาวเมื่อได้ 100%)</p>` +
          `<ul>${badgeItems}</ul>` +
          buildLinksHtml([
            { href: 'index.html', label: '🏠 ดูหน้าความคืบหน้า' },
            { href: 'quiz.html', label: '🎯 ทำควิซสะสมดาว' }
          ])
        );
      }

      // 4. แบบทดสอบ / คลังข้อสอบ
      if (hasAny(q, ['แบบทดสอบ', 'ข้อสอบ', 'ควิซ', 'quiz', 'จับเวลา', 'กี่ข้อ', 'คิดเร็ว']) && !hasAny(q, ['ห.ร.ม.', 'ค.ร.น.', 'วงกลม', 'สามเหลี่ยม', 'เศษส่วน', 'ทศนิยม', 'ร้อยละ', 'ปริมาตร'])) {
        return (
          `<p><strong>🎯 ระบบแบบทดสอบใน MathPlay ป.4–ป.6:</strong></p>` +
          `<ul><li>มีคลังข้อสอบทั้งหมด <strong>${DATA.quizzes.length} ข้อ</strong> (ป.4 จำนวน 15 ข้อ, ป.5 จำนวน 15 ข้อ, ป.6 จำนวน 15 ข้อ)</li>` +
          `<li>เลือกสอบตามระดับชั้น รายบทเรียน และจำนวนข้อ (5 ข้อ / 10 ข้อ / ทั้งหมด) ได้</li>` +
          `<li>เปิด-ปิดตัวจับเวลาได้ ตรวจคำตอบทันทีพร้อมเฉลยวิธีคิดละเอียดทุกข้อ</li>` +
          `<li>หน้าหลักยังมีโหมด <strong>⚡ ลองคิดเร็ว 1 ข้อ</strong> เพื่อสุ่มฝึกและรับ +1 ดาวด้วยครับ</li></ul>` +
          buildLinksHtml([{ href: 'quiz.html', label: '🎯 ไปหน้าแบบทดสอบ' }])
        );
      }

      // 5. ค้นหาสูตรจาก DATA.formulas (เมื่อถามเกี่ยวกับสูตรชัดเจน)
      const scoredFormulas = DATA.formulas
        .map((f, idx) => {
          let score = 0;
          const kws = FORMULA_KEYWORDS[idx] || [];
          kws.forEach((kw) => {
            if (q.includes(kw)) score += kw.length >= 4 ? 4 : 2;
          });
          if (q.includes(f.name.toLowerCase())) score += 5;
          if (q.includes(f.category.toLowerCase())) score += 2;
          return { item: f, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score);

      // 6. ค้นหาบทเรียนจาก DATA.lessons (ทั้ง 15 บท)
      const scoredLessons = DATA.lessons
        .map((lesson) => {
          let score = 0;
          const kws = LESSON_KEYWORDS[lesson.id] || [];
          kws.forEach((kw) => {
            if (q.includes(kw)) score += kw.length >= 5 ? 5 : 3;
          });
          if (q.includes(lesson.title.toLowerCase())) score += 8;
          if (q.includes(DATA.grades[lesson.grade].short)) score += 1.5;
          return { lesson, score };
        })
        .filter((x) => x.score >= 3)
        .sort((a, b) => b.score - a.score);

      // ถ้าถามหา "สูตร" และมีสูตรตรงคำถาม ให้ตอบสูตรจากคลังสูตร (และแนบลิงก์บทเรียนที่เกี่ยวข้องถ้ามี)
      if (asksFormula && scoredFormulas.length > 0) {
        const topFormulas = scoredFormulas.slice(0, 3);
        const listHtml = topFormulas
          .map(
            ({ item }) =>
              `<li><strong>${escapeHtml(item.name)} (${escapeHtml(item.grade)}):</strong> ${escapeHtml(item.formula)}<br><span style="color:var(--text-muted); font-size:0.86rem;">ตัวอย่าง: ${escapeHtml(item.example)}</span></li>`
          )
          .join('');
        const links = [{ href: 'formulas.html', label: '📐 ดูคลังสูตรทั้งหมด' }];
        if (scoredLessons.length > 0) {
          links.push({
            href: `lessons.html?lesson=${scoredLessons[0].lesson.id}`,
            label: `📖 อ่านบท ${scoredLessons[0].lesson.code}`
          });
        }
        return `<p><strong>📐 สูตรคณิตศาสตร์จากคลังสูตรของเว็บไซต์:</strong></p><ul>${listHtml}</ul>${buildLinksHtml(links)}`;
      }

      // ถ้าถามรวม "คลังสูตร" หรือ "สูตรทั้งหมด"
      if (hasAny(q, ['คลังสูตร', 'สูตรทั้งหมด', 'รวมสูตร', 'มีสูตรอะไรบ้าง'])) {
        const cats = Array.from(new Set(DATA.formulas.map((f) => f.category)));
        return (
          `<p><strong>📐 คลังสูตรในเว็บไซต์มีทั้งหมด ${DATA.formulas.length} สูตรสำคัญ</strong> แบ่งเป็น ${cats.length} หมวดหมู่ ได้แก่: ${cats.map(escapeHtml).join(', ')}</p>` +
          `<p>ลองพิมพ์ชื่อเรื่องที่อยากรู้ได้เลย เช่น <em>"สูตรสามเหลี่ยม"</em>, <em>"สูตรวงกลม"</em>, <em>"สูตรปริมาตร"</em> หรือ <em>"มาตราวัด"</em> ครับ</p>` +
          buildLinksHtml([{ href: 'formulas.html', label: '📐 เปิดหน้าคลังสูตร' }])
        );
      }

      // 7. ภาพรวมแต่ละระดับชั้น (ป.4 / ป.5 / ป.6) เมื่อไม่ได้เจาะจงหัวข้อย่อย
      const gradeMatches = ['p4', 'p5', 'p6'].filter((g) => q.includes(DATA.grades[g].short));
      if (gradeMatches.length === 1 && scoredLessons.length === 0) {
        const gKey = gradeMatches[0];
        const gObj = DATA.grades[gKey];
        const gLessons = DATA.lessons.filter((l) => l.grade === gKey);
        return (
          `<p><strong>📚 เนื้อหา${escapeHtml(gObj.name)} (${gObj.short})</strong> ในเว็บไซต์มีทั้งหมด ${gLessons.length} บทเรียน:</p>` +
          `<ul>${gLessons.map((l, i) => `<li><strong>บทที่ ${i + 1}:</strong> ${escapeHtml(l.title)}</li>`).join('')}</ul>` +
          buildLinksHtml([
            { href: `lessons.html?grade=${gKey}`, label: `📖 เข้าบทเรียน ${gObj.short}` },
            { href: `quiz.html?grade=${gKey}`, label: `🎯 ทำควิซ ${gObj.short}` }
          ])
        );
      }

      // 8. ตอบเนื้อหาบทเรียนที่ตรงกับคำถาม
      if (scoredLessons.length > 0) {
        const top = scoredLessons[0].lesson;
        const related = scoredLessons.length > 1 && scoredLessons[1].score >= scoredLessons[0].score - 1.5 ? scoredLessons[1].lesson : null;
        const links = [
          { href: `lessons.html?lesson=${top.id}`, label: `📖 เปิดบทเรียน ${top.code}` },
          { href: `quiz.html?grade=${top.grade}&lesson=${top.id}`, label: '🎯 ทำแบบฝึกหัดบทนี้' }
        ];
        if (related) {
          links.push({ href: `lessons.html?lesson=${related.id}`, label: `📖 ดูเพิ่ม: ${related.code}` });
        }

        if (asksExample) {
          const stepsHtml = top.example.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('');
          return (
            `<p><strong>📝 ตัวอย่างโจทย์จาก ${escapeHtml(top.code)}: ${escapeHtml(top.title)}</strong></p>` +
            `<p><strong>โจทย์:</strong> ${escapeHtml(top.example.problem)}</p>` +
            `<ul>${stepsHtml}</ul>` +
            buildLinksHtml(links)
          );
        }

        const kpHtml = top.keyPoints
          .map((kp) => `<li><strong>${escapeHtml(kp.title)}:</strong> ${escapeHtml(kp.text)}</li>`)
          .join('');
        return (
          `<p><strong>📖 ${escapeHtml(top.code)} — ${escapeHtml(top.title)}</strong></p>` +
          `<p>${escapeHtml(top.summary)}</p>` +
          `<ul>${kpHtml}</ul>` +
          `<p>💡 <strong>เทคนิคจำง่าย:</strong> ${escapeHtml(top.tip)}</p>` +
          buildLinksHtml(links)
        );
      }

      // 9. กรณีมีสูตรตรงแม้ไม่ได้พิมพ์คำว่า "สูตร"
      if (scoredFormulas.length > 0) {
        const f = scoredFormulas[0].item;
        return (
          `<p><strong>📐 ${escapeHtml(f.name)} (${escapeHtml(f.grade)})</strong></p>` +
          `<p><strong>สูตร:</strong> ${escapeHtml(f.formula)}</p>` +
          `<p>ตัวอย่าง: ${escapeHtml(f.example)}</p>` +
          buildLinksHtml([{ href: 'formulas.html', label: '📐 เปิดหน้าคลังสูตร' }])
        );
      }

      // 10. ทักทาย / ภาพรวมเว็บไซต์ / วิธีใช้งาน
      if (
        hasAny(q, [
          'สวัสดี', 'หวัดดี', 'ดีครับ', 'ดีค่ะ', 'hi', 'hello', 'ช่วยอะไร', 'ทำอะไรได้',
          'เว็บนี้', 'เว็บไซต์', 'มีอะไรบ้าง', 'เมนู', 'วิธีใช้', 'แนะนำ', 'บทเรียนทั้งหมด', 'ป.4-ป.6', 'ป.4–ป.6'
        ])
      ) {
        return (
          `<p>สวัสดีครับ! ผมคือ <strong>ผู้ช่วยคณิต MathPlay ป.4–ป.6</strong> (แบบออฟไลน์) ตอบคำถามจากข้อมูลภายในเว็บไซต์นี้เท่านั้นครับ ภายในเว็บมี:</p>` +
          `<ul>` +
          `<li><strong>📖 บทเรียน ป.4–ป.6:</strong> ครบ 15 บทสำคัญ พร้อมแผนภาพและตัวอย่างทีละขั้น</li>` +
          `<li><strong>🎯 แบบทดสอบ:</strong> คลังข้อสอบ 45 ข้อ สุ่มโจทย์ จับเวลา และเฉลยละเอียด</li>` +
          `<li><strong>📐 คลังสูตร &amp; ทดลอง:</strong> รวม 12 สูตร, ห้องทดลองเรขาคณิต 4 รูปทรง และตารางสูตรคูณแม่ 2–12</li>` +
          `<li><strong>🏅 ดาวและเหรียญรางวัล:</strong> สะสมดาวและปลดล็อกเหรียญรางวัล 6 แบบ</li>` +
          `</ul>` +
          buildLinksHtml([
            { href: 'lessons.html', label: '📖 บทเรียน' },
            { href: 'quiz.html', label: '🎯 แบบทดสอบ' },
            { href: 'formulas.html', label: '📐 คลังสูตร' }
          ])
        );
      }

      // 11. ปฏิเสธคำถามนอกเนื้อหาเว็บไซต์อย่างชัดเจน (Strict Website-Only Guardrail)
      return (
        `<p data-offtopic="true">ขออภัยครับ ผมเป็นแชตบอตแบบออฟไลน์ที่ตอบได้ <strong>เฉพาะข้อมูลและเนื้อหาภายในเว็บไซต์ MathPlay ป.4–ป.6 เท่านั้น</strong> ครับ</p>` +
        `<p>คุณสามารถถามเกี่ยวกับ: บทเรียน ป.4 / ป.5 / ป.6, สูตรพื้นที่-ปริมาตร-ร้อยละ, ตัวอย่างวิธีคิด (เช่น ห.ร.ม., ค.ร.น., เศษส่วน, ทศนิยม, วงกลม), แบบทดสอบ, ห้องทดลองเรขาคณิต, สูตรคูณแม่ 2–12 หรือเหรียญรางวัลได้เลยครับ</p>`
      );
    }

    // สร้าง DOM ของ Widget มุมล่างขวา
    const root = document.createElement('div');
    root.id = 'chatbot-root';
    root.className = 'chatbot-root';
    root.innerHTML = `
      <div class="chatbot-panel hidden" id="chatbot-panel" role="dialog" aria-label="ผู้ช่วยถามตอบคณิตศาสตร์แบบออฟไลน์">
        <div class="chatbot-header">
          <div class="chatbot-header-info">
            <div class="chatbot-avatar" aria-hidden="true">🤖</div>
            <div>
              <div class="chatbot-title">ผู้ช่วยคณิต MathPlay</div>
              <div class="chatbot-sub"><span class="chatbot-dot"></span> ออฟไลน์ • เฉพาะเนื้อหาในเว็บ • บันทึก Q&amp;A อัตโนมัติ</div>
            </div>
          </div>
          <div class="chatbot-header-actions">
            <button type="button" class="chatbot-icon-btn" id="chatbot-export" title="ส่งออกประวัติคำถาม-คำตอบ (CSV)" aria-label="ส่งออกประวัติแชตเป็น CSV">📥</button>
            <button type="button" class="chatbot-icon-btn" id="chatbot-clear" title="ล้างหน้าต่างแชต" aria-label="ล้างหน้าต่างแชต">🗑</button>
            <button type="button" class="chatbot-icon-btn" id="chatbot-close" title="ปิดหน้าต่างแชต" aria-label="ปิดหน้าต่างแชต">✕</button>
          </div>
        </div>
        <div class="chatbot-messages" id="chatbot-messages"></div>
        <div class="chatbot-suggestions" id="chatbot-suggestions">
          ${QUICK_SUGGESTIONS.map((s) => `<button type="button" class="chat-chip" data-chip="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}
        </div>
        <form class="chatbot-form" id="chatbot-form" autocomplete="off">
          <input type="text" class="chatbot-input" id="chatbot-input" placeholder="ถามเนื้อหาคณิต ป.4–ป.6 ในเว็บนี้..." aria-label="พิมพ์คำถาม">
          <button type="submit" class="chatbot-send">ส่ง</button>
        </form>
      </div>
      <button type="button" class="chatbot-fab" id="chatbot-fab" aria-expanded="false" aria-controls="chatbot-panel">
        <span class="chatbot-fab-icon" aria-hidden="true">🤖</span>
        <span>ถาม-ตอบ</span>
      </button>
    `;
    document.body.appendChild(root);

    const panel = document.getElementById('chatbot-panel');
    const fab = document.getElementById('chatbot-fab');
    const closeBtn = document.getElementById('chatbot-close');
    const clearBtn = document.getElementById('chatbot-clear');
    const exportBtn = document.getElementById('chatbot-export');
    const messagesEl = document.getElementById('chatbot-messages');
    const form = document.getElementById('chatbot-form');
    const input = document.getElementById('chatbot-input');
    const suggestionsEl = document.getElementById('chatbot-suggestions');

    const welcomeHtml =
      `<p>สวัสดีครับ! 👋 ผมคือแชตบอตถาม-ตอบแบบ <strong>ออฟไลน์</strong> ของเว็บไซต์ <strong>MathPlay ป.4–ป.6</strong></p>` +
      `<p>ถามได้ทุกเรื่องที่มีในเว็บนี้ เช่น สรุปบทเรียน ป.4–ป.6, สูตรคณิตศาสตร์, ตัวอย่างวิธีทำ, สูตรคูณแม่ 2–12, แบบทดสอบ หรือดาวและเหรียญรางวัลครับ</p>`;

    function loadHistory() {
      try {
        const raw = localStorage.getItem(CHAT_HISTORY_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {
        /* ignore */
      }
      return [{ role: 'bot', html: welcomeHtml }];
    }

    function saveHistory(list) {
      try {
        localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(list.slice(-40)));
      } catch (e) {
        /* ignore */
      }
    }

    let history = loadHistory();

    function renderMessages() {
      messagesEl.innerHTML = history
        .map((m) => `<div class="chat-msg ${m.role}">${m.html}</div>`)
        .join('');
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function sendUserQuestion(text) {
      const trimmed = String(text || '').trim();
      if (!trimmed) return;
      history.push({ role: 'user', html: escapeHtml(trimmed) });
      const replyHtml = answerFromWebsite(trimmed);
      history.push({ role: 'bot', html: replyHtml });
      saveHistory(history);
      renderMessages();

      const isOffTopic = String(replyHtml).includes('data-offtopic="true"');
      logActivity('แชตบอต', isOffTopic ? 'ถามแชตบอต (นอกเนื้อหาเว็บ)' : 'ถาม-ตอบแชตบอต', trimmed, htmlToPlainText(replyHtml).slice(0, 180));
      recordChatbotQA(trimmed, replyHtml, isOffTopic);
    }

    function togglePanel(forceOpen) {
      const open = typeof forceOpen === 'boolean' ? forceOpen : panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !open);
      fab.setAttribute('aria-expanded', String(open));
      logActivity('แชตบอต', open ? 'เปิดหน้าต่างแชตบอต' : 'ปิดหน้าต่างแชตบอต', '', '');
      if (open) {
        renderMessages();
        setTimeout(() => input.focus(), 60);
      }
    }

    fab.addEventListener('click', () => togglePanel());
    closeBtn.addEventListener('click', () => togglePanel(false));
    exportBtn.addEventListener('click', () => {
      logActivity('แชตบอต', 'ส่งออกประวัติแชต CSV', '', '');
      exportChatbotLogsCsv();
    });
    clearBtn.addEventListener('click', () => {
      history = [{ role: 'bot', html: welcomeHtml }];
      saveHistory(history);
      logActivity('แชตบอต', 'ล้างหน้าต่างแชต', '', '');
      renderMessages();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value;
      input.value = '';
      sendUserQuestion(val);
    });

    suggestionsEl.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chip]');
      if (chip) {
        logActivity('แชตบอต', 'เลือกคำถามแนะนำ', chip.dataset.chip, '');
        sendUserQuestion(chip.dataset.chip);
      }
    });

    renderMessages();
  }

  /* ========================================================================
     6. QR CODE MODAL & COPY LINK TOOLS (All Pages)
     ======================================================================== */
  function initQrTools() {
    const SITE_URL = 'https://gblsfs-del.github.io/Mathematics/';
    let modalEl = null;

    function openQrModal() {
      if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.className = 'qr-modal-backdrop';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.setAttribute('aria-label', 'QR Code เข้าสู่เว็บไซต์ MathPlay ป.4–ป.6');
        modalEl.innerHTML = `
          <div class="qr-modal">
            <button type="button" class="qr-modal-close" aria-label="ปิดหน้าต่าง">✕</button>
            <span class="grade-pill" style="background:var(--primary-light); color:var(--primary-dark); margin:0 auto 8px;">📱 สแกนเพื่อเข้าสู่เว็บไซต์</span>
            <h3 style="margin-bottom:4px;">MathPlay ป.4–ป.6</h3>
            <p style="font-size:0.86rem; color:var(--text-muted); margin-bottom:0;">ใช้กล้องมือถือหรือ LINE สแกน QR Code ด้านล่าง</p>
            <img src="assets/images/website-qr.png" alt="QR Code เข้าสู่เว็บไซต์ MathPlay ป.4–ป.6">
            <div style="font-family:var(--font-heading); font-size:0.84rem; color:var(--primary-dark); word-break:break-all; margin-bottom:14px;">${SITE_URL}</div>
            <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-copy-site-url>📋 คัดลอกลิงก์</button>
              <a href="assets/images/website-qr.png" download="MathPlay-QR-Code.png" class="btn btn-outline btn-sm">⬇️ ดาวน์โหลด PNG</a>
            </div>
          </div>
        `;
        modalEl.addEventListener('click', (e) => {
          if (e.target === modalEl || e.target.closest('.qr-modal-close')) {
            modalEl.classList.add('hidden');
          }
        });
        document.body.appendChild(modalEl);
      } else {
        modalEl.classList.remove('hidden');
      }
    }

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-qr-modal]')) {
        logActivity('QR/ระบบ', 'เปิด QR Code เต็มจอ', SITE_URL, '');
        openQrModal();
        return;
      }
      const copyBtn = e.target.closest('[data-copy-site-url]');
      if (copyBtn) {
        logActivity('QR/ระบบ', 'คัดลอกลิงก์เว็บไซต์', SITE_URL, '');
        const orig = copyBtn.textContent;
        const done = () => {
          copyBtn.textContent = '✓ คัดลอกลิงก์แล้ว!';
          setTimeout(() => { copyBtn.textContent = orig; }, 2200);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(SITE_URL).then(done).catch(() => {
            window.prompt('คัดลอกลิงก์เว็บไซต์:', SITE_URL);
          });
        } else {
          window.prompt('คัดลอกลิงก์เว็บไซต์:', SITE_URL);
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modalEl && !modalEl.classList.contains('hidden')) {
        modalEl.classList.add('hidden');
      }
    });
  }

  /* ---------- Bootstrap ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    initNav();
    initStudentModal();
    initOfflineChatbot();
    initQrTools();
    initGlobalActivityTracker();
    const page = document.body.dataset.page;
    if (page === 'home') initHomePage();
    else if (page === 'lessons') initLessonsPage();
    else if (page === 'quiz') initQuizPage();
    else if (page === 'formulas') initFormulasPage();
  });
})();
