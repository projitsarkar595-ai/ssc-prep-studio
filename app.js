(() => {
  "use strict";

  const OPTION_LETTERS = ["A", "B", "C", "D"];
  const DEFAULT_TIMER_SECONDS = 30;
  const MIXED_MOCK_QUESTION_COUNT = 100;
  const ALLOWED_TIMERS = new Set([10, 30, 50, 60]);
  const TIMER_RING_RADIUS = 18;
  const TIMER_RING_CIRCUMFERENCE = 2 * Math.PI * TIMER_RING_RADIUS;
  const DONUT_RADIUS = 50;
  const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;
  const PROGRESS_STORAGE_KEY = "ssc-subject-scores-v1";

  const state = {
    timerSeconds: DEFAULT_TIMER_SECONDS,
    shuffle: false,
    activeSubjectId: null,
    activeSubjectName: "",
    activeUnitId: null,
    activeUnitName: "",
    viewingUnitsSubjectId: null,
    questions: [],
    currentIndex: 0,
    score: 0,
    answered: false,
    deadlineMs: 0,
    intervalId: null,
    results: [],
    reviewFilter: "all",
    adminQuestions: []
  };

  // DOM References
  const views = {
    home: document.getElementById("home-view"),
    units: document.getElementById("units-view"),
    quiz: document.getElementById("quiz-view"),
    result: document.getElementById("result-view")
  };

  const themeToggleBtn = document.getElementById("theme-toggle");
  const timerRadios = document.querySelectorAll('input[name="timerDuration"]');
  const shuffleToggle = document.getElementById("shuffle-toggle");
  const totalQuestionsBadge = document.getElementById("total-questions-badge");
  const masteredSummary = document.getElementById("mastered-summary");
  const subjectsGrid = document.getElementById("subjects-grid");
  const startMixedBtn = document.getElementById("start-mixed-btn");

  const unitsBackBtn = document.getElementById("units-back-btn");
  const unitsCountBadge = document.getElementById("units-count-badge");
  const unitsSubjectTitle = document.getElementById("units-subject-title");
  const unitsSubjectSub = document.getElementById("units-subject-sub");
  const practiceAllUnitsBtn = document.getElementById("practice-all-units-btn");
  const practiceAllUnitsLabel = document.getElementById("practice-all-units-label");
  const unitsGrid = document.getElementById("units-grid");

  const quitQuizBtn = document.getElementById("quit-quiz-btn");
  const quizSubjectTitle = document.getElementById("quiz-subject-title");
  const quizProgressText = document.getElementById("quiz-progress-text");
  const timerRingWrap = document.getElementById("timer-ring-wrap");
  const timerRingArc = document.getElementById("timer-ring-arc");
  const timerDisplay = document.getElementById("timer-display");
  const stepDots = document.getElementById("step-dots");
  const questionNumberBadge = document.getElementById("question-number-badge");
  const questionTag = document.getElementById("question-tag");
  const scorePill = document.getElementById("score-pill");
  const questionText = document.getElementById("question-text");
  const optionsList = document.getElementById("options-list");
  const explanationPanel = document.getElementById("explanation-panel");
  const statusBanner = document.getElementById("status-banner");
  const statusIcon = document.getElementById("status-icon");
  const statusText = document.getElementById("status-text");
  const explanationText = document.getElementById("explanation-text");
  const nextQuestionBtn = document.getElementById("next-question-btn");
  const nextBtnLabel = document.getElementById("next-btn-label");
  const selectHintText = document.getElementById("select-hint-text");

  const resultDonutArc = document.getElementById("result-donut-arc");
  const resultSubjectLabel = document.getElementById("result-subject-label");
  const resultHeading = document.getElementById("result-heading");
  const resultVerdict = document.getElementById("result-verdict");
  const resScore = document.getElementById("res-score");
  const resAccuracy = document.getElementById("res-accuracy");
  const resWrongOnly = document.getElementById("res-wrong-only");
  const resTimeout = document.getElementById("res-timeout");
  const retryQuizBtn = document.getElementById("retry-quiz-btn");
  const backUnitsBtn = document.getElementById("back-units-btn");
  const backHomeBtn = document.getElementById("back-home-btn");
  const filterPills = document.querySelectorAll(".filter-pill");
  const reviewList = document.getElementById("review-list");
  const srLiveRegion = document.getElementById("sr-live-region");
  const questionSyncError = document.getElementById("question-sync-error");

  /* ------------------------------------------------------------------------
     Data Helpers (Subjects & Units)
     ------------------------------------------------------------------------ */
  function getSubjectUnits(subjectId) {
    const unitsMap = window.SSC_UNITS || {};
    const units = Array.isArray(unitsMap[subjectId]) ? unitsMap[subjectId] : null;
    if (!units) return null;

    const extras = subjectId === "geography" ? window.SSC_GEOGRAPHY_EXTRA : null;

    return units.map((unit) => {
      const extraQuestions = Object.entries(extras || {})
        .filter(([key]) => key === unit.id || key.startsWith(`${unit.id}-additional`))
        .flatMap(([, questions]) => Array.isArray(questions) ? questions : []);
      const addedQuestions = state.adminQuestions
        .filter((question) => question.subjectId === subjectId && question.unitId === unit.id)
        .map(({ subjectId: _subjectId, unitId: _unitId, ...question }) => question);
      if (extraQuestions.length === 0 && addedQuestions.length === 0) return unit;
      return { ...unit, questions: [...unit.questions, ...extraQuestions, ...addedQuestions] };
    });
  }

  function getSubjectAllQuestions(subjectId) {
    const units = getSubjectUnits(subjectId);
    if (units && units.length > 0) {
      const combined = [];
      units.forEach((unit) => {
        if (Array.isArray(unit.questions)) {
          unit.questions.forEach((q) => {
            combined.push({ ...q, tag: q.tag || unit.name });
          });
        }
      });
      return combined;
    }
    const bank = window.SSC_QUESTIONS || {};
    const questions = Array.isArray(bank[subjectId]) ? bank[subjectId].slice() : [];
    const addedQuestions = state.adminQuestions
      .filter((question) => question.subjectId === subjectId && question.unitId === null)
      .map(({ subjectId: _subjectId, unitId: _unitId, ...question }) => question);
    return [...questions, ...addedQuestions];
  }

  /* ------------------------------------------------------------------------
     Theme & Storage Helpers
     ------------------------------------------------------------------------ */
  function getSystemScheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function getCurrentRenderedScheme() {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta && (meta.content === "light" || meta.content === "dark")) {
      return meta.content;
    }
    return getSystemScheme();
  }

  function applyColorScheme(content) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.content = content;
    }
  }

  themeToggleBtn.addEventListener("click", () => {
    const target = getCurrentRenderedScheme() === "dark" ? "light" : "dark";
    const system = getSystemScheme();
    try {
      if (target === system) {
        localStorage.removeItem("ssc-color-scheme");
        applyColorScheme("light dark");
      } else {
        localStorage.setItem("ssc-color-scheme", target);
        applyColorScheme(target);
      }
    } catch (_) {
      applyColorScheme(target);
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === "ssc-color-scheme") {
      applyColorScheme(e.newValue === "light" || e.newValue === "dark" ? e.newValue : "light dark");
    }
  });

  function loadSavedScores() {
    try {
      const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveScoreEntry(key, correct, total) {
    if (!key) return;
    try {
      const map = loadSavedScores();
      map[key] = { correct, total };
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     Utilities
     ------------------------------------------------------------------------ */
  function shuffleArray(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function formatCompactSeconds(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    if (clamped >= 60) {
      const m = Math.floor(clamped / 60);
      const s = clamped % 60;
      return `${m}:${String(s).padStart(2, "0")}`;
    }
    return `${clamped}s`;
  }

  function announce(msg) {
    srLiveRegion.textContent = "";
    requestAnimationFrame(() => {
      srLiveRegion.textContent = msg;
    });
  }

  function createSvgUse(symbolId, className) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", "0 0 24 24");
    if (className) svg.classList.add(className);
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#${symbolId}`);
    svg.appendChild(use);
    return svg;
  }

  function showView(viewKey) {
    Object.entries(views).forEach(([key, el]) => {
      const active = key === viewKey;
      el.hidden = !active;
      el.classList.toggle("active", active);
    });
    window.scrollTo(0, 0);

    if (viewKey === "units") {
      unitsSubjectTitle.focus({ preventScroll: true });
    } else if (viewKey === "quiz") {
      quizSubjectTitle.focus({ preventScroll: true });
    } else if (viewKey === "result") {
      resultHeading.focus({ preventScroll: true });
    }
  }

  /* ------------------------------------------------------------------------
     Home & Units Views
     ------------------------------------------------------------------------ */
  function renderSubjects() {
    const subjects = window.SSC_SUBJECTS || [];
    const savedScores = loadSavedScores();
    let totalCount = 0;
    let practicedCount = 0;

    subjectsGrid.textContent = "";

    subjects.forEach((subj) => {
      const units = getSubjectUnits(subj.id);
      const qList = getSubjectAllQuestions(subj.id);
      totalCount += qList.length;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "subject-card";
      btn.dataset.subjectId = subj.id;
      btn.disabled = qList.length === 0;
      if (subj.accent) {
        btn.style.setProperty("--subj-accent", subj.accent);
      }

      const iconBox = document.createElement("span");
      iconBox.className = "subject-icon-box";
      iconBox.setAttribute("aria-hidden", "true");
      iconBox.appendChild(createSvgUse(subj.iconId || "icon-statistics"));

      const infoSpan = document.createElement("span");
      infoSpan.className = "subject-info";

      const titleRow = document.createElement("span");
      titleRow.className = "subject-title-row";

      const nameSpan = document.createElement("span");
      nameSpan.className = "subject-name";
      nameSpan.textContent = subj.name;
      titleRow.appendChild(nameSpan);

      const scoreEntry = savedScores[subj.id];
      if (scoreEntry && scoreEntry.total > 0) {
        practicedCount += 1;
        const pct = Math.round((scoreEntry.correct / scoreEntry.total) * 100);
        const scoreChip = document.createElement("span");
        scoreChip.className = "subject-score-chip";
        scoreChip.textContent = `${scoreEntry.correct}/${scoreEntry.total} (${pct}%)`;
        titleRow.appendChild(scoreChip);
      }

      const metaSpan = document.createElement("span");
      metaSpan.className = "subject-meta";
      metaSpan.textContent = units && units.length > 0
        ? `${units.length} Units • ${qList.length} Qs`
        : `${qList.length} Qs • ${subj.subtitle}`;

      infoSpan.append(titleRow, metaSpan);

      const arrowSvg = createSvgUse("icon-chevron-right", "subject-arrow");
      btn.append(iconBox, infoSpan, arrowSvg);
      btn.addEventListener("click", () => openSubject(subj.id));
      subjectsGrid.appendChild(btn);
    });

    totalQuestionsBadge.textContent = `${totalCount} Questions`;
    if (practicedCount > 0) {
      masteredSummary.textContent = `${practicedCount}/${subjects.length} practiced`;
      masteredSummary.hidden = false;
    } else {
      masteredSummary.hidden = true;
    }
  }

  function openSubject(subjectId) {
    const units = getSubjectUnits(subjectId);
    if (units && units.length > 0) {
      openUnitsScreen(subjectId);
    } else {
      startSubjectQuiz(subjectId);
    }
  }

  function openUnitsScreen(subjectId) {
    const subjects = window.SSC_SUBJECTS || [];
    const subj = subjects.find((s) => s.id === subjectId);
    const units = getSubjectUnits(subjectId);
    if (!subj || !units) return;

    state.viewingUnitsSubjectId = subjectId;
    const savedScores = loadSavedScores();
    const totalQs = units.reduce((acc, u) => acc + (u.questions ? u.questions.length : 0), 0);

    unitsSubjectTitle.textContent = subj.name;
    unitsSubjectSub.textContent = `${units.length} syllabus units • ${totalQs} questions ready`;
    unitsCountBadge.textContent = `${units.length} Units`;
    practiceAllUnitsLabel.textContent = `Practice All ${subj.name} (${totalQs} Qs)`;

    unitsGrid.textContent = "";
    units.forEach((unit, idx) => {
      const qCount = Array.isArray(unit.questions) ? unit.questions.length : 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "unit-card";
      btn.disabled = qCount === 0;

      const numBadge = document.createElement("span");
      numBadge.className = "unit-num-badge";
      numBadge.textContent = String(idx + 1).padStart(2, "0");

      const info = document.createElement("span");
      info.className = "unit-info";

      const nameEl = document.createElement("span");
      nameEl.className = "unit-name";
      nameEl.textContent = unit.name;

      const metaRow = document.createElement("span");
      metaRow.className = "unit-meta-row";

      const qCountEl = document.createElement("span");
      qCountEl.className = "unit-q-count";
      qCountEl.textContent = `${qCount} Question${qCount === 1 ? "" : "s"}`;
      metaRow.appendChild(qCountEl);

      const unitScoreKey = `${subjectId}::${unit.id}`;
      const unitScore = savedScores[unitScoreKey];
      if (unitScore && unitScore.total > 0) {
        const pct = Math.round((unitScore.correct / unitScore.total) * 100);
        const chip = document.createElement("span");
        chip.className = "subject-score-chip";
        chip.textContent = `${unitScore.correct}/${unitScore.total} (${pct}%)`;
        metaRow.appendChild(chip);
      }

      info.append(nameEl, metaRow);
      const arrowSvg = createSvgUse("icon-chevron-right", "subject-arrow");
      btn.append(numBadge, info, arrowSvg);
      btn.addEventListener("click", () => startUnitQuiz(subjectId, unit.id));
      unitsGrid.appendChild(btn);
    });

    showView("units");
  }

  function initTimerControls() {
    let initial = DEFAULT_TIMER_SECONDS;
    try {
      const saved = Number(localStorage.getItem("ssc-timer-seconds"));
      if (ALLOWED_TIMERS.has(saved)) {
        initial = saved;
      }
    } catch (_) {}

    state.timerSeconds = initial;
    timerRadios.forEach((radio) => {
      radio.checked = Number(radio.value) === initial;
      radio.addEventListener("change", () => {
        const val = Number(radio.value);
        if (ALLOWED_TIMERS.has(val)) {
          state.timerSeconds = val;
          try {
            localStorage.setItem("ssc-timer-seconds", String(val));
          } catch (_) {}
        }
      });
    });

    shuffleToggle.addEventListener("change", () => {
      state.shuffle = shuffleToggle.checked;
    });
  }

  /* ------------------------------------------------------------------------
     Quiz Flow & Circular SVG Timer
     ------------------------------------------------------------------------ */
  function stopTimer() {
    if (state.intervalId !== null) {
      clearInterval(state.intervalId);
      state.intervalId = null;
    }
  }

  function startSubjectQuiz(subjectId) {
    const subjects = window.SSC_SUBJECTS || [];
    const subj = subjects.find((s) => s.id === subjectId);
    const rawQuestions = getSubjectAllQuestions(subjectId);
    if (!subj || rawQuestions.length === 0) return;

    const prepared = state.shuffle ? shuffleArray(rawQuestions) : rawQuestions;
    beginQuizSession(subj.id, subj.name, null, "", prepared);
  }

  function startUnitQuiz(subjectId, unitId) {
    const subjects = window.SSC_SUBJECTS || [];
    const subj = subjects.find((s) => s.id === subjectId);
    const units = getSubjectUnits(subjectId);
    const unit = units ? units.find((u) => u.id === unitId) : null;
    if (!subj || !unit || !Array.isArray(unit.questions) || unit.questions.length === 0) return;

    const prepared = state.shuffle ? shuffleArray(unit.questions) : unit.questions.slice();
    beginQuizSession(subj.id, subj.name, unit.id, unit.name, prepared);
  }

  function startMixedQuiz() {
    const subjects = window.SSC_SUBJECTS || [];
    const all = [];

    subjects.forEach((subj) => {
      const list = getSubjectAllQuestions(subj.id);
      list.forEach((q) => {
        all.push({ ...q, subjectLabel: subj.name });
      });
    });

    if (all.length === 0) return;
    const picked = shuffleArray(all).slice(0, Math.min(MIXED_MOCK_QUESTION_COUNT, all.length));
    beginQuizSession("mixed", "Quick Mixed Mock", null, "", picked);
  }

  function renderStepDots() {
    stepDots.textContent = "";
    const total = state.questions.length;
    if (total > 20) {
      const track = document.createElement("div");
      track.className = "step-bar-track";
      const fill = document.createElement("div");
      fill.className = "step-bar-fill";
      const completed = Math.min(total, state.results.length + (state.answered ? 0 : 1));
      fill.style.width = `${(completed / total) * 100}%`;
      track.appendChild(fill);
      stepDots.appendChild(track);
      return;
    }
    state.questions.forEach((_, idx) => {
      const seg = document.createElement("span");
      seg.className = "step-seg";
      const res = state.results[idx];
      if (res) {
        if (res.timedOut) seg.classList.add("is-timeout");
        else if (res.isCorrect) seg.classList.add("is-correct");
        else seg.classList.add("is-wrong");
      } else if (idx === state.currentIndex) {
        seg.classList.add("is-current");
      }
      stepDots.appendChild(seg);
    });
  }

  function randomizeQuestionOptions(q) {
    if (!Array.isArray(q.options) || q.options.length < 2) return q;

    const hasPositionalRef = q.options.some((opt) =>
      /\b(all|none)\s+of\s+(the\s+)?above\b|\bboth\s*\(?[a-d]\)?\s*(and|&)\s*\(?[a-d]\)?|\bonly\s*\(?[a-d]\)?/i.test(opt)
    );
    if (hasPositionalRef) {
      return { ...q, options: q.options.slice() };
    }

    const tagged = q.options.map((text, idx) => ({
      text,
      isCorrect: idx === q.answerIndex
    }));
    const shuffled = shuffleArray(tagged);
    const newAnswerIndex = shuffled.findIndex((item) => item.isCorrect);

    return {
      ...q,
      options: shuffled.map((item) => item.text),
      answerIndex: newAnswerIndex
    };
  }

  function beginQuizSession(subjectId, subjectName, unitId, unitName, questions) {
    stopTimer();
    state.activeSubjectId = subjectId;
    state.activeSubjectName = subjectName;
    state.activeUnitId = unitId;
    state.activeUnitName = unitName;
    state.questions = questions.map(randomizeQuestionOptions);
    state.currentIndex = 0;
    state.score = 0;
    state.results = [];

    timerRingArc.style.strokeDasharray = `${TIMER_RING_CIRCUMFERENCE}`;
    quizSubjectTitle.textContent = unitName ? `${subjectName}: ${unitName}` : subjectName;
    showView("quiz");
    renderCurrentQuestion();
  }

  function updateTimerUI(remainingMs) {
    const totalMs = state.timerSeconds * 1000;
    const secLeft = Math.max(0, Math.ceil(remainingMs / 1000));
    const ratio = Math.max(0, Math.min(1, remainingMs / totalMs));
    const offset = TIMER_RING_CIRCUMFERENCE * (1 - ratio);

    timerDisplay.textContent = formatCompactSeconds(secLeft);
    timerRingArc.style.strokeDashoffset = `${offset}`;

    const isDanger = secLeft <= 5;
    const isWarning = !isDanger && secLeft <= Math.max(10, Math.floor(state.timerSeconds * 0.3));

    timerRingWrap.classList.toggle("is-danger", isDanger);
    timerRingWrap.classList.toggle("is-warning", isWarning);
  }

  function startQuestionTimer() {
    stopTimer();
    const durationMs = state.timerSeconds * 1000;
    state.deadlineMs = Date.now() + durationMs;
    updateTimerUI(durationMs);

    state.intervalId = setInterval(() => {
      if (state.answered) {
        stopTimer();
        return;
      }
      const remaining = state.deadlineMs - Date.now();
      if (remaining <= 0) {
        updateTimerUI(0);
        stopTimer();
        handleAnswer(null, true);
      } else {
        updateTimerUI(remaining);
      }
    }, 80);
  }

  function renderCurrentQuestion() {
    const q = state.questions[state.currentIndex];
    const total = state.questions.length;

    state.answered = false;
    quizProgressText.textContent = `Question ${state.currentIndex + 1} of ${total}`;
    questionNumberBadge.textContent = `Q${state.currentIndex + 1}`;
    scorePill.textContent = `Score ${state.score}/${total}`;

    const badgeLabel = q.subjectLabel || q.tag || "";
    if (badgeLabel) {
      questionTag.textContent = badgeLabel;
      questionTag.hidden = false;
    } else {
      questionTag.hidden = true;
    }

    renderStepDots();
    questionText.textContent = q.question;
    explanationPanel.hidden = true;
    nextQuestionBtn.hidden = true;
    selectHintText.hidden = false;

    optionsList.textContent = "";
    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.dataset.index = String(idx);

      const keySpan = document.createElement("span");
      keySpan.className = "option-key";
      keySpan.textContent = OPTION_LETTERS[idx] || String(idx + 1);

      const textSpan = document.createElement("span");
      textSpan.className = "option-text";
      textSpan.textContent = optText;

      const markSpan = document.createElement("span");
      markSpan.className = "option-mark";
      markSpan.setAttribute("aria-hidden", "true");

      btn.append(keySpan, textSpan, markSpan);
      btn.addEventListener("click", () => handleAnswer(idx, false));
      optionsList.appendChild(btn);
    });

    startQuestionTimer();
    announce(`Question ${state.currentIndex + 1} of ${total}. ${q.question}`);
  }

  function handleAnswer(selectedIndex, timedOut) {
    if (state.answered) return;
    state.answered = true;
    stopTimer();

    const q = state.questions[state.currentIndex];
    const correctIdx = q.answerIndex;
    const isCorrect = !timedOut && selectedIndex === correctIdx;

    if (isCorrect) {
      state.score += 1;
      scorePill.textContent = `Score ${state.score}/${state.questions.length}`;
    }

    state.results.push({
      question: q.question,
      options: q.options,
      correctIndex: correctIdx,
      selectedIndex,
      timedOut,
      isCorrect,
      explanation: q.explanation
    });

    renderStepDots();

    const buttons = optionsList.querySelectorAll(".option-btn");
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      const mark = btn.querySelector(".option-mark");
      if (idx === correctIdx) {
        btn.classList.add("is-correct");
        mark.textContent = "✓";
      } else if (!timedOut && idx === selectedIndex) {
        btn.classList.add("is-wrong");
        mark.textContent = "✕";
      } else {
        btn.classList.add("is-dimmed");
      }
    });

    statusBanner.className = "status-banner";
    if (timedOut) {
      statusBanner.classList.add("is-timeout");
      statusIcon.textContent = "⏱";
      statusText.textContent = `Time's Up — Correct Answer: Option ${OPTION_LETTERS[correctIdx]}`;
    } else if (isCorrect) {
      statusBanner.classList.add("is-correct");
      statusIcon.textContent = "✓";
      statusText.textContent = `Correct! Option ${OPTION_LETTERS[correctIdx]}`;
    } else {
      statusBanner.classList.add("is-wrong");
      statusIcon.textContent = "✕";
      statusText.textContent = `Incorrect — Correct Answer: Option ${OPTION_LETTERS[correctIdx]}`;
    }

    explanationText.textContent = q.explanation || "No explanation provided.";
    explanationPanel.hidden = false;

    const isLast = state.currentIndex === state.questions.length - 1;
    nextBtnLabel.textContent = isLast ? "View Results" : "Next Question";
    selectHintText.hidden = true;
    nextQuestionBtn.hidden = false;

    announce(`${statusText.textContent}. ${explanationText.textContent}`);
  }

  function goToNextStep() {
    if (state.currentIndex < state.questions.length - 1) {
      state.currentIndex += 1;
      renderCurrentQuestion();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      renderResults();
    }
  }

  /* ------------------------------------------------------------------------
     Results & Filterable Review
     ------------------------------------------------------------------------ */
  function renderReviewItems() {
    reviewList.textContent = "";
    const filtered = state.results
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => (state.reviewFilter === "mistakes" ? !item.isCorrect : true));

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "review-empty";
      empty.textContent = "Flawless run! Zero mistakes to review.";
      reviewList.appendChild(empty);
      return;
    }

    filtered.forEach(({ item, idx }) => {
      const card = document.createElement("article");
      card.className = "review-item";

      const header = document.createElement("div");
      header.className = "review-item-header";

      const qNum = document.createElement("strong");
      qNum.textContent = `Question ${idx + 1}`;

      const pill = document.createElement("span");
      pill.className = "review-status-pill";
      if (item.timedOut) {
        pill.classList.add("is-timeout");
        pill.textContent = "⏱ Timed Out";
      } else if (item.isCorrect) {
        pill.classList.add("is-correct");
        pill.textContent = "✓ Correct";
      } else {
        pill.classList.add("is-wrong");
        pill.textContent = "✕ Incorrect";
      }
      header.append(qNum, pill);

      const qEl = document.createElement("p");
      qEl.className = "review-q";
      qEl.textContent = item.question;

      const correctLine = document.createElement("p");
      correctLine.className = "review-ans-line";
      const correctLabel = document.createElement("strong");
      correctLabel.textContent = "Correct Answer: ";
      const correctSpan = document.createElement("span");
      correctSpan.textContent = `${OPTION_LETTERS[item.correctIndex]}. ${item.options[item.correctIndex]}`;
      correctLine.append(correctLabel, correctSpan);

      card.append(header, qEl, correctLine);

      if (!item.isCorrect && !item.timedOut && item.selectedIndex !== null) {
        const yourLine = document.createElement("p");
        yourLine.className = "review-ans-line";
        const yourLabel = document.createElement("strong");
        yourLabel.textContent = "Your Answer: ";
        const yourSpan = document.createElement("span");
        yourSpan.textContent = `${OPTION_LETTERS[item.selectedIndex]}. ${item.options[item.selectedIndex]}`;
        yourLine.append(yourLabel, yourSpan);
        card.appendChild(yourLine);
      }

      const exp = document.createElement("p");
      exp.className = "review-exp";
      exp.textContent = `Explanation: ${item.explanation}`;
      card.appendChild(exp);

      reviewList.appendChild(card);
    });
  }

  function renderResults() {
    stopTimer();
    const total = state.results.length;
    const correct = state.score;
    const timedOutCount = state.results.filter((r) => r.timedOut).length;
    const wrongOnlyCount = total - correct - timedOutCount;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    if (state.activeUnitId && state.activeSubjectId) {
      saveScoreEntry(`${state.activeSubjectId}::${state.activeUnitId}`, correct, total);
    } else if (state.activeSubjectId && state.activeSubjectId !== "mixed") {
      saveScoreEntry(state.activeSubjectId, correct, total);
    }
    renderSubjects();

    resultSubjectLabel.textContent = state.activeUnitName
      ? `${state.activeSubjectName} • ${state.activeUnitName}`
      : state.activeSubjectName;
    resScore.textContent = `${correct}/${total}`;
    resAccuracy.textContent = `${accuracy}%`;
    resWrongOnly.textContent = String(wrongOnlyCount);
    resTimeout.textContent = String(timedOutCount);

    const hasUnits = Boolean(state.activeSubjectId && getSubjectUnits(state.activeSubjectId));
    backUnitsBtn.hidden = !hasUnits;

    if (accuracy >= 80) {
      resultHeading.textContent = "Excellent Accuracy!";
      resultVerdict.textContent = "Strong command on this set. Review any nuances below to keep your edge.";
    } else if (accuracy >= 50) {
      resultHeading.textContent = "Solid Practice Run";
      resultVerdict.textContent = "Good pace—use the Mistakes filter below to sharpen the concepts you missed.";
    } else {
      resultHeading.textContent = "Keep Building Momentum";
      resultVerdict.textContent = "Read each explanation carefully below, then retry with the timer to improve recall.";
    }

    resultDonutArc.style.strokeDasharray = `${DONUT_CIRCUMFERENCE}`;
    resultDonutArc.style.strokeDashoffset = `${DONUT_CIRCUMFERENCE}`;
    requestAnimationFrame(() => {
      resultDonutArc.style.strokeDashoffset = `${DONUT_CIRCUMFERENCE * (1 - accuracy / 100)}`;
    });

    state.reviewFilter = "all";
    filterPills.forEach((pill) => {
      pill.classList.toggle("is-active", pill.dataset.filter === "all");
    });

    renderReviewItems();
    showView("result");
    announce(`Quiz complete. You scored ${correct} out of ${total}, ${accuracy} percent accuracy.`);
  }

  /* ------------------------------------------------------------------------
     Event Listeners
     ------------------------------------------------------------------------ */
  startMixedBtn.addEventListener("click", startMixedQuiz);

  unitsBackBtn.addEventListener("click", () => {
    renderSubjects();
    showView("home");
  });

  practiceAllUnitsBtn.addEventListener("click", () => {
    if (state.viewingUnitsSubjectId) {
      startSubjectQuiz(state.viewingUnitsSubjectId);
    }
  });

  quitQuizBtn.addEventListener("click", () => {
    stopTimer();
    if (state.activeSubjectId && getSubjectUnits(state.activeSubjectId)) {
      openUnitsScreen(state.activeSubjectId);
    } else {
      showView("home");
    }
  });

  nextQuestionBtn.addEventListener("click", goToNextStep);

  retryQuizBtn.addEventListener("click", () => {
    if (state.activeSubjectId === "mixed") {
      startMixedQuiz();
    } else if (state.activeSubjectId && state.activeUnitId) {
      startUnitQuiz(state.activeSubjectId, state.activeUnitId);
    } else if (state.activeSubjectId) {
      startSubjectQuiz(state.activeSubjectId);
    }
  });

  backUnitsBtn.addEventListener("click", () => {
    if (state.activeSubjectId && getSubjectUnits(state.activeSubjectId)) {
      openUnitsScreen(state.activeSubjectId);
    }
  });

  backHomeBtn.addEventListener("click", () => {
    stopTimer();
    showView("home");
  });

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const nextFilter = pill.dataset.filter || "all";
      state.reviewFilter = nextFilter;
      filterPills.forEach((p) => p.classList.toggle("is-active", p === pill));
      renderReviewItems();
    });
  });

  // Keyboard shortcuts (1-4 or A-D to answer, Enter for next)
  document.addEventListener("keydown", (e) => {
    if (views.quiz.hidden) return;
    if (!state.answered) {
      const keyMap = { "1": 0, "2": 1, "3": 2, "4": 3, "a": 0, "b": 1, "c": 2, "d": 3 };
      const idx = keyMap[e.key.toLowerCase()];
      if (idx !== undefined && idx < state.questions[state.currentIndex].options.length) {
        handleAnswer(idx, false);
      }
    } else if (e.key === "Enter" && document.activeElement !== quitQuizBtn && !nextQuestionBtn.hidden) {
      if (document.activeElement !== nextQuestionBtn) {
        goToNextStep();
      }
    }
  });

  // Init
  initTimerControls();
  async function loadAdminQuestions() {
    try {
      const response = await fetch("/api/questions", { cache: "no-store" });
      if (!response.ok) throw new Error(`Question service returned ${response.status}.`);
      const questions = await response.json();
      if (!Array.isArray(questions)) throw new Error("The saved question response was invalid.");
      state.adminQuestions = questions;
    } catch (error) {
      questionSyncError.textContent = "Saved admin questions could not be loaded. Start the app with `npm start` and check the server before practicing those additions.";
      questionSyncError.hidden = false;
      console.error("Could not load saved questions:", error);
    }
    renderSubjects();
  }

  loadAdminQuestions();
})();
