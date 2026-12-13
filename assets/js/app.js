/* ==========================================================================
   MathPlay ป.4–ป.6 — ระบบโต้ตอบหลัก (Home / Lessons / Quiz / Formulas Lab)
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'mathplay_progress_v1';
  const DATA = window.MATH_DATA;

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
          } else {
            btn.classList.add('wrong');
            buttons[item.answer].classList.add('correct');
            qFeedback.textContent = `ยังไม่ถูกนะ — ${item.explanation}`;
            qFeedback.style.color = '#b91c1c';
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
          renderWalkthroughSteps(lesson);
        }
      });

      document.getElementById('btn-show-all-steps').addEventListener('click', () => {
        revealedSteps = lesson.example.steps.length;
        renderWalkthroughSteps(lesson);
      });

      document.getElementById('btn-reset-steps').addEventListener('click', () => {
        revealedSteps = 0;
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

    gradeSelect.addEventListener('change', populateLessonSelect);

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
        renderLab();
      });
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
        render();
      });
    });

    if (searchInput) searchInput.addEventListener('input', render);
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
      if (td) highlight(Number(td.dataset.r), Number(td.dataset.c));
    });

    highlight(7, 8);
  }

  /* ---------- Bootstrap ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    initNav();
    const page = document.body.dataset.page;
    if (page === 'home') initHomePage();
    else if (page === 'lessons') initLessonsPage();
    else if (page === 'quiz') initQuizPage();
    else if (page === 'formulas') initFormulasPage();
  });
})();
