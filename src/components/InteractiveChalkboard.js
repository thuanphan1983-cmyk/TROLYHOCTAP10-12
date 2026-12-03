/**
 * HỆ THỐNG BÀI GIẢNG BẢNG XANH TƯƠNG TÁC THÔNG MINH
 * (Interactive Chalkboard & Socratic Quiz Engine)
 *
 * Hỗ trợ:
 * - Bảng xanh (#1a3c2f), phấn vàng (#fde047), phấn trắng (#f8fafc), hộp ghi chú phấn hồng (#f472b6)
 * - Font chữ chuẩn dễ đọc + KaTeX sắc nét
 * - Hình ảnh thật Giáo viên tách nền (teacher_idle.png / teacher_speaking.png), đứng vững cố định
 * - Giọng đọc Nam chuẩn sư phạm (vi-VN-NamMinhNeural) tốc độ 0.9x, đồng bộ hiện chữ từng câu/cụm khớp tiếng
 * - Chu trình sư phạm khép kín 4 giai đoạn:
 *   1. LECTURE (Lý thuyết + 3 Ví dụ)
 *   2. ASK_PAUSE ("Em có cần hỏi gì không?" -> 0ms Q&A hoặc Gemini SSE Streaming -> quay lại luồng)
 *   3. QUIZ (3 câu MCQ Socratic: Đúng khen ngẫu nhiên, Sai lần 1 -> khóa + Gợi ý 1, Sai lần 2 -> khóa + Gợi ý 2, Sai lần 3 -> chốt đáp án + giải thích)
 *   4. SECTION_COMPLETE (Tổng kết + tự động chuyển tiếp 3s sang Mục 2 / hoàn thành bài)
 */

(function (root, doc) {
  'use strict';

  if (root._INTERACTIVE_CHALKBOARD_LOADED) return;
  root._INTERACTIVE_CHALKBOARD_LOADED = true;

  // =========================================================================
  // 1. BIẾN CẤU HÌNH HÌNH ẢNH GIÁO VIÊN THẬT (Đã tách nền, Idle & Speaking)
  // =========================================================================
  const TEACHER_IDLE_SRC = root.TEACHER_IDLE_URL || 'public/images/teacher_idle.png';
  const TEACHER_SPEAKING_SRC = root.TEACHER_SPEAKING_URL || 'public/images/teacher_speaking.png';

  function preloadTeacherImages() {
    if (typeof root.Image !== 'function') return;
    try {
      [TEACHER_IDLE_SRC, TEACHER_SPEAKING_SRC].forEach((src) => {
        const pre = new root.Image();
        pre.src = src;
      });
    } catch (e) {}
  }

  // Kho lời khen ngẫu nhiên chuẩn sư phạm
  const PRAISE_ATTEMPT_1 = [
    'Giỏi lắm! Em nắm bài rất chắc, ta sang câu tiếp theo nhé.',
    'Xuất sắc! Tư duy cực kỳ chính xác ngay lần đầu, tiếp tục phát huy nào!',
    'Tuyệt đỉnh! Thầy khen em giải quyết câu hỏi rất nhanh và chuẩn xác.',
    'Chuẩn không cần chỉnh! Em đã hiểu sâu bản chất phần này rồi đấy.'
  ];
  const PRAISE_ATTEMPT_2 = [
    'Tuyệt vời! Sửa sai rất nhanh, em làm đúng rồi đấy!',
    'Rất tốt! Sau gợi ý em đã nhận ra ngay vấn đề, cùng qua câu kế tiếp nhé!',
    'Giỏi lắm! Điều chỉnh tư duy kịp thời chính là bí quyết đạt điểm cao!'
  ];
  const PRAISE_ATTEMPT_3 = [
    'Chính xác rồi! Thầy khen tinh thần kiên trì không bỏ cuộc của em!',
    'Đúng rồi đấy em! Rút kinh nghiệm từ 2 gợi ý vừa rồi để nhớ thật lâu nhé!'
  ];

  // =========================================================================
  // 2. CSS CHUYÊN BIỆT CHO BẢNG XANH, PHẤN VÀNG/TRẮNG/HỒNG & BẢNG BIẾN THIÊN
  // =========================================================================
  function injectChalkboardStyles() {
    if (!doc || doc.getElementById('interactive-chalkboard-styles')) return;
    const style = doc.createElement('style');
    style.id = 'interactive-chalkboard-styles';
    style.textContent = `
      @keyframes chalkFadeSlide {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      /* Bo cuc bang xanh 2 cot doc lap: Vung noi dung trai + Vung buc giang giao vien ben phai */
      .chalk-stage-split {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        overflow: hidden;
      }
      .chalk-left-board {
        width: 100%;
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 14px 14px 270px 14px;
        box-sizing: border-box;
        word-wrap: break-word;
      }
      .chalk-left-board .katex-display,
      .chalk-left-board .chalk-bbt-wrap {
        max-width: 100%;
        overflow-x: auto;
        overflow-y: hidden;
      }
      .chalk-right-podium {
        position: absolute;
        bottom: 0;
        right: 0;
        width: 100%;
        height: 275px;
        pointer-events: none;
        user-select: none;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        justify-content: flex-end;
        overflow: hidden;
        z-index: 5;
        animation: none !important;
        transition: none !important;
        transform: none !important;
      }
      #cb-teacher-avatar-wrap {
        animation: none !important;
        transition: none !important;
        transform: none !important;
      }
      .chalk-teacher-real-img {
        position: absolute;
        bottom: 0;
        right: 8px;
        height: 255px;
        max-height: 275px;
        width: auto;
        max-width: calc(100% - 12px);
        object-fit: contain;
        object-position: bottom right;
        pointer-events: none;
        user-select: none;
        animation: none !important;
        transition: none !important;
        transform: none !important;
        filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.48));
      }
      /* Man hinh ngang / tablet: Trai 70% - Phai 30% */
      @media (min-width: 640px) and (max-width: 1023px), (orientation: landscape) and (max-width: 1023px) {
        .chalk-stage-split {
          flex-direction: row;
          align-items: stretch;
        }
        .chalk-left-board {
          width: 70%;
          flex: 0 0 70%;
          max-width: 70%;
          height: 100%;
          padding: 16px 18px;
        }
        .chalk-right-podium {
          position: relative;
          bottom: auto;
          right: auto;
          width: 30%;
          flex: 0 0 30%;
          max-width: 30%;
          height: auto;
          align-self: stretch;
        }
        .chalk-teacher-real-img {
          height: 92%;
          min-height: min(260px, 88%);
          max-height: 470px;
        }
      }
      /* May tinh: Trai 74% - Phai 26%, hinh thay lon them ~17% (420px - 495px) */
      @media (min-width: 1024px) {
        .chalk-stage-split {
          flex-direction: row;
          align-items: stretch;
        }
        .chalk-left-board {
          width: 74%;
          flex: 0 0 74%;
          max-width: 74%;
          height: 100%;
          padding: 20px 24px;
        }
        .chalk-right-podium {
          position: relative;
          bottom: auto;
          right: auto;
          width: 26%;
          flex: 0 0 26%;
          max-width: 26%;
          height: auto;
          align-self: stretch;
        }
        .chalk-teacher-real-img {
          height: 94%;
          min-height: min(420px, 90%);
          max-height: 495px;
        }
      }
      /* Toan man hinh (isFullscreen === true): hinh anh thay cao them ~17% (70vh - 84vh) */
      #cb-player-shell.cb-is-fullscreen .chalk-teacher-real-img,
      #cb-player-shell:fullscreen .chalk-teacher-real-img {
        height: 96%;
        min-height: 70vh;
        max-height: 84vh;
      }
      @media (max-width: 639px) and (orientation: portrait) {
        #cb-player-shell.cb-is-fullscreen .chalk-teacher-real-img,
        #cb-player-shell:fullscreen .chalk-teacher-real-img {
          height: 260px;
          min-height: 240px;
          max-height: 275px;
        }
      }
      #modal-chalkboard-lecture {
        font-family: 'Be Vietnam Pro', 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
      }
      #modal-chalkboard-lecture .katex,
      #modal-chalkboard-lecture .katex * {
        font-family: KaTeX_Main, 'Times New Roman', serif !important;
      }
      .chalkboard-surface {
        background-color: #1a3c2f;
        background-image:
          radial-gradient(ellipse at 25% 20%, rgba(255,255,255,0.05) 0%, transparent 55%),
          radial-gradient(ellipse at 80% 80%, rgba(0,0,0,0.28) 0%, transparent 60%),
          linear-gradient(160deg, #1d4435 0%, #1a3c2f 52%, #132c22 100%);
        border: 3px solid #2e5d4a;
        box-shadow: inset 0 0 42px rgba(0,0,0,0.42), 0 18px 40px rgba(0,0,0,0.5);
        color: #f8fafc;
        position: relative;
      }
      .chalkboard-ledge {
        height: 6px;
        background: linear-gradient(90deg, #78350f, #b45309, #92400e, #78350f);
        border-top: 1px solid #d97706;
      }
      .chalk-yellow {
        color: #fde047 !important;
        font-weight: 700;
      }
      .chalk-yellow-title {
        color: #fde047 !important;
        font-weight: 700;
        text-decoration: underline;
        text-decoration-color: rgba(253, 224, 71, 0.78);
        text-underline-offset: 5px;
        text-decoration-thickness: 2px;
      }
      .chalk-conclusion {
        margin-top: 8px;
        padding: 10px 14px;
        border: 2px solid #fde047;
        border-radius: 12px;
        background: rgba(253, 224, 71, 0.08);
        color: #fef9c3;
      }
      .chalk-pink-note {
        border: 2px solid #f472b6;
        background: rgba(244, 114, 182, 0.09);
        border-radius: 14px;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
      }
      .chalk-pink-title {
        color: #f472b6;
        border-bottom: 1.5px dashed rgba(244, 114, 182, 0.55);
      }
      @keyframes chalkWordFadeIn {
        from { opacity: 0.15; }
        to { opacity: 1; }
      }
      .chalk-line-reveal {
        animation: chalkFadeSlide 0.32s ease-out both;
      }
      .chalk-tw-line-pending {
        display: none !important;
      }
      .chalk-tw-hidden {
        display: none !important;
      }
      .chalk-tw-cell-hidden {
        opacity: 0 !important;
      }
      .chalk-tw-dbar-hidden {
        background-image: none !important;
      }
      .chalk-tw-shown {
        animation: chalkWordFadeIn 0.12s ease-out both;
      }
      .chalk-tw-caret {
        display: inline-block;
        width: 2.5px;
        height: 1.05em;
        background: #fde047;
        vertical-align: text-bottom;
        margin-left: 3px;
        border-radius: 1px;
        opacity: 0.9;
      }

      /* BẢNG BIẾN THIÊN & XÉT DẤU CHUẨN SGK (CHỈ 1 VẠCH DỌC PHÂN CÁCH CỘT TIÊU ĐỀ, 0 LƯỚI DỌC) */
      .chalk-bbt-wrap {
        width: 100%;
        overflow-x: auto;
        margin: 8px 0;
      }
      .chalk-bbt-table {
        width: 100%;
        border-collapse: collapse;
        border-top: 2px solid #e2e8f0;
        border-bottom: 2px solid #e2e8f0;
        background: rgba(11, 29, 22, 0.48);
        color: #f8fafc;
        font-size: 16px;
      }
      .chalk-bbt-table td {
        border-left: none !important;
        border-right: none !important;
      }
      .chalk-bbt-row {
        border-bottom: none;
      }
      .chalk-bbt-row td {
        border-bottom: 1.5px solid rgba(226, 232, 240, 0.55);
      }
      .chalk-bbt-row td.chalk-bbt-dbar-span {
        border-bottom: none !important;
      }
      .chalk-bbt-row-last {
        border-bottom: none;
      }
      .chalk-bbt-table td.chalk-bbt-label {
        width: 58px;
        min-width: 54px;
        text-align: center;
        font-weight: 700;
        padding: 6px 4px;
        border-right: 2px solid #e2e8f0 !important;
      }
      .chalk-bbt-pt {
        width: 34px;
        text-align: center;
        padding: 5px 3px;
        font-weight: 700;
        white-space: nowrap;
      }
      .chalk-bbt-int {
        text-align: center;
        padding: 5px 4px;
        font-weight: 700;
      }
      .chalk-sign-plus {
        color: #4ade80;
        font-size: 18px;
      }
      .chalk-sign-minus {
        color: #fb7185;
        font-size: 18px;
      }
      .chalk-bbt-val-top {
        vertical-align: top;
        text-align: center;
        padding: 4px 3px 26px 3px;
        font-weight: 700;
        white-space: nowrap;
      }
      .chalk-bbt-val-bot {
        vertical-align: bottom;
        text-align: center;
        padding: 26px 3px 4px 3px;
        font-weight: 700;
        white-space: nowrap;
      }
      .chalk-bbt-arrow-cell {
        vertical-align: middle;
        padding: 4px 2px;
      }
      .chalk-arrow-svg {
        width: 100%;
        min-width: 54px;
        height: 36px;
        display: block;
      }
      .chalk-bbt-table td.chalk-bbt-dbar-side {
        width: 34px;
        min-width: 30px;
        padding: 0 !important;
      }
      .chalk-bbt-table td.chalk-bbt-dbar-span,
      .chalk-bbt-dbar-span {
        width: 12px;
        min-width: 12px;
        padding: 0 !important;
        vertical-align: stretch;
        background-image:
          linear-gradient(#f8fafc, #f8fafc),
          linear-gradient(#f8fafc, #f8fafc);
        background-size: 1.8px 100%, 1.8px 100%;
        background-position: calc(50% - 2.8px) 0, calc(50% + 2.8px) 0;
        background-repeat: no-repeat;
      }
      .chalk-bbt-table td.chalk-dbar-val-l,
      .chalk-dbar-left {
        width: 34px;
        min-width: 30px;
        text-align: right !important;
        padding-right: 5px !important;
      }
      .chalk-bbt-table td.chalk-dbar-val-r,
      .chalk-dbar-right {
        width: 34px;
        min-width: 30px;
        text-align: left !important;
        padding-left: 5px !important;
      }
      .chalk-bbt-dbar-cell {
        position: relative;
        text-align: center;
        padding: 0;
      }
      .chalk-double-bar {
        display: inline-block;
        width: 6px;
        height: 26px;
        vertical-align: middle;
        border-left: 1.5px solid #f8fafc;
        border-right: 1.5px solid #f8fafc;
      }
      @media (max-width: 639px) {
        .chalk-arrow-svg {
          min-width: 36px;
          height: 32px;
        }
        .chalk-bbt-table td.chalk-bbt-dbar-side,
        .chalk-bbt-table td.chalk-dbar-val-l,
        .chalk-bbt-table td.chalk-dbar-val-r {
          width: 28px;
          min-width: 26px;
        }
      }
      .chalk-no-scrollbar::-webkit-scrollbar { display: none; }
      .chalk-no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
    `;
    doc.head.appendChild(style);
  }

  // =========================================================================
  // 3. STATE MACHINE & SPEECH CONTROLLER (vi-VN Web Speech API + Line Reveal)
  // =========================================================================
  const PRAISE_MAP = {
    1: PRAISE_ATTEMPT_1,
    2: PRAISE_ATTEMPT_2,
    3: PRAISE_ATTEMPT_3
  };

  function pickRandomPraise(attemptNumber) {
    const pool = PRAISE_MAP[attemptNumber] || PRAISE_ATTEMPT_1;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const DEFAULT_SPEED = 0.9;
  const INTER_LINE_PAUSE_MS = 240;
  const INTER_STEP_PAUSE_MS = 280;
  const QUIZ_ADVANCE_PAUSE_MS = 320;
  const SECTION_ADVANCE_PAUSE_MS = 350;

  const state = {
    isOpen: false,
    isFullscreen: false,
    lessonKey: 'toan12_bai1',
    lesson: null,
    sectionIndex: 0,
    stage: 'LECTURE', // 'LECTURE' | 'ASK_PAUSE' | 'QUIZ' | 'SECTION_COMPLETE'
    stepIndex: 0,
    segmentIndex: 0,
    revealedLines: 0,
    isPlaying: false,
    isSpeaking: false,
    isMuted: false,
    speed: DEFAULT_SPEED,
    voiceGender: 'male',
    missingVoiceMessage: '',
    activeAudioProvider: null,
    // Quiz Socratic 3-attempt state
    quizIndex: 0,
    attemptCount: 0,
    eliminatedOptions: [],
    questionSolved: false,
    quizResults: [],
    feedbackMode: null, // null | 'hint1' | 'hint2' | 'correct' | 'explain_fail3'
    feedbackTextHtml: '',
    feedbackVoiceText: '',
    // Ask pause inline Q&A drawer
    askDrawerOpen: false,
    askAnswerHtml: '',
    askAnswerVoiceText: '',
    askStreamingText: '',
    // Section auto-advance countdown timer
    countdownSeconds: 0,
    countdownTimerId: null,
    completionSummaryVoiceText: '',
    speechTimers: [],
    currentUtterance: null,
    activeSpeechToken: 0,
    quizAutoAdvanceTimer: null,
    mouthTimerId: null,
    mouthFrameOpen: false,
    isTypingLine: false,
    typingTimerId: null,
    typingTokenCount: 0,
    typingRevealedCount: 0,
    typingLastProgress: 0,
    typingHasExternalProgress: false,
    activeTypingLineEl: null,
    activeTypingUnits: [],
    activeTypingCaretEl: null
  };

  function clearSpeechTimers() {
    state.speechTimers.forEach((id) => clearTimeout(id));
    state.speechTimers = [];
  }

  function removeTypingCaret() {
    const caret = state.activeTypingCaretEl;
    state.activeTypingCaretEl = null;
    if (caret && caret.parentNode && typeof caret.parentNode.removeChild === 'function') {
      try { caret.parentNode.removeChild(caret); } catch (e) {}
    }
  }

  function revealFullElement(el) {
    if (!el) return;
    if (el.classList && typeof el.classList.remove === 'function') {
      el.classList.remove('chalk-tw-line-pending', 'chalk-tw-hidden', 'chalk-tw-cell-hidden', 'chalk-tw-dbar-hidden');
    }
    if (typeof el.querySelectorAll === 'function') {
      try {
        el.querySelectorAll('.chalk-tw-hidden, .chalk-tw-cell-hidden, .chalk-tw-dbar-hidden, .chalk-tw-line-pending').forEach((node) => {
          node.classList.remove('chalk-tw-hidden', 'chalk-tw-cell-hidden', 'chalk-tw-dbar-hidden', 'chalk-tw-line-pending');
        });
        el.querySelectorAll('.chalk-tw-caret').forEach((caret) => {
          if (caret.parentNode) caret.parentNode.removeChild(caret);
        });
      } catch (e) {}
    }
  }

  function applyTypewriterRevealCount(targetCount, options) {
    const opts = options || {};
    const units = Array.isArray(state.activeTypingUnits) ? state.activeTypingUnits : [];
    const total = Math.max(0, state.typingTokenCount || units.length);
    const clamped = Math.max(0, Math.min(total, targetCount));

    if (clamped > 0 && state.activeTypingLineEl && state.activeTypingLineEl.classList) {
      state.activeTypingLineEl.classList.remove('chalk-tw-line-pending');
    }

    let lastInlineNode = null;
    if (units.length > 0) {
      for (let i = 0; i < clamped && i < units.length; i++) {
        const u = units[i];
        if (!u || !u.el || !u.el.classList) continue;
        const wasHidden = u.el.classList.contains(u.hiddenClass);
        if (wasHidden) {
          u.el.classList.remove(u.hiddenClass);
          if (!opts.skipAnimation) {
            u.el.classList.add('chalk-tw-shown');
          }
        }
        if (!u.isTableCell) {
          lastInlineNode = u.el;
        }
      }
    }

    state.typingRevealedCount = clamped;

    if (clamped >= total && total > 1) {
      removeTypingCaret();
      state.isTypingLine = false;
      updateTeacherAvatarSpeakingUI();
    } else if (clamped >= total) {
      removeTypingCaret();
    } else if (!opts.hideCaret && lastInlineNode && lastInlineNode.parentNode && doc && typeof doc.createElement === 'function') {
      let caret = state.activeTypingCaretEl;
      if (!caret) {
        caret = doc.createElement('span');
        caret.className = 'chalk-tw-caret';
        state.activeTypingCaretEl = caret;
      }
      try {
        lastInlineNode.parentNode.insertBefore(caret, lastInlineNode.nextSibling);
      } catch (e) {}
    }

    if (clamped > 0 && doc) {
      const boardEl = doc.getElementById('cb-main-board');
      if (boardEl) {
        try { boardEl.scrollTop = boardEl.scrollHeight; } catch (e) {}
      }
    }
  }

  function stopLineTypewriter(options) {
    const opts = options || {};
    if (state.typingTimerId) {
      clearInterval(state.typingTimerId);
      clearTimeout(state.typingTimerId);
      state.typingTimerId = null;
    }
    if (opts.revealAll) {
      if (state.activeTypingUnits && state.activeTypingUnits.length) {
        applyTypewriterRevealCount(state.activeTypingUnits.length, { skipAnimation: true, hideCaret: true });
      }
      if (state.activeTypingLineEl) {
        revealFullElement(state.activeTypingLineEl);
      }
    }
    removeTypingCaret();
    state.isTypingLine = false;
    if (opts.clearRefs !== false) {
      state.activeTypingUnits = [];
      state.activeTypingLineEl = null;
      state.typingTokenCount = 0;
      state.typingRevealedCount = 0;
      state.typingLastProgress = 0;
      state.typingHasExternalProgress = false;
    }
  }

  function prepareLineTypewriterTokens(rootEl, options) {
    const opts = options || {};
    if (!rootEl || !rootEl.childNodes || !rootEl.childNodes.length || !doc || typeof doc.createTextNode !== 'function') {
      return [];
    }

    const units = [];
    if (!opts.keepBoxVisible && rootEl.classList && typeof rootEl.classList.add === 'function') {
      rootEl.classList.add('chalk-tw-line-pending');
    }

    function pushUnit(el, isTableCell, weightOverride) {
      if (!el || !el.classList) return;
      const hiddenClass = isTableCell ? 'chalk-tw-cell-hidden' : 'chalk-tw-hidden';
      el.classList.remove('chalk-tw-shown');
      el.classList.add(hiddenClass);
      const rawTxtLen = (el.textContent || '').trim().length;
      const computedWeight = typeof weightOverride === 'number'
        ? weightOverride
        : (isTableCell
          ? 10 + Math.min(12, Math.round(rawTxtLen * 1.5))
          : Math.max(2, rawTxtLen + 1.5));
      units.push({ el: el, hiddenClass: hiddenClass, isTableCell: Boolean(isTableCell), weight: computedWeight, endFrac: 1 });
    }

    function finalizeUnitWeights() {
      const totalW = units.reduce((sum, u) => sum + (u.weight || 1), 0) || 1;
      let acc = 0;
      for (let i = 0; i < units.length; i++) {
        acc += (units[i].weight || 1);
        units[i].endFrac = (i === units.length - 1) ? 1 : (acc / totalW);
      }
      return units;
    }

    // Idempotent reuse if already tokenized (e.g., replayCurrentStageAudio)
    if (typeof rootEl.querySelectorAll === 'function') {
      const existing = rootEl.querySelectorAll('.chalk-tw-unit-inline, .chalk-tw-unit-cell');
      if (existing && existing.length > 0) {
        existing.forEach((node) => {
          const isCell = node.classList.contains('chalk-tw-unit-cell');
          const cls = node.classList;
          const isMathOrSvg = String(node.tagName || '').toLowerCase() === 'svg' || (cls && (cls.contains('katex') || cls.contains('katex-display')));
          const w = isMathOrSvg ? Math.max(8, Math.round((node.textContent || '').trim().length * 2.2)) : undefined;
          pushUnit(node, isCell, w);
        });
        return finalizeUnitWeights();
      }
    }

    function tokenizeTable(tableEl) {
      const cells = typeof tableEl.querySelectorAll === 'function' ? tableEl.querySelectorAll('td, th') : [];
      cells.forEach((cell) => {
        if (cell.classList && cell.classList.contains('chalk-bbt-dbar-span')) {
          cell.classList.add('chalk-tw-unit-dbar', 'chalk-tw-dbar-hidden');
          units.push({ el: cell, hiddenClass: 'chalk-tw-dbar-hidden', isTableCell: true, weight: 10, endFrac: 1 });
          return;
        }
        const hasVisibleContent = Boolean(
          (cell.textContent && cell.textContent.trim().length > 0) ||
          (typeof cell.querySelector === 'function' && cell.querySelector('svg, .katex, .chalk-double-bar'))
        );
        if (!hasVisibleContent) return;
        const innerWrap = doc.createElement('span');
        innerWrap.className = 'chalk-tw-unit-cell';
        innerWrap.style.display = 'inline-block';
        innerWrap.style.width = '100%';
        while (cell.firstChild) {
          innerWrap.appendChild(cell.firstChild);
        }
        cell.appendChild(innerWrap);
        pushUnit(innerWrap, true);
      });
    }

    function walk(node) {
      const children = Array.from(node.childNodes || []);
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        if (!child) continue;

        if (child.nodeType === 3) {
          const val = child.nodeValue || '';
          if (!val) continue;
          const leadingWsMatch = /^\s+/.exec(val);
          const leadingWs = leadingWsMatch ? leadingWsMatch[0] : '';
          const rest = leadingWs ? val.slice(leadingWs.length) : val;
          const parts = rest.match(/\S+\s*/g) || [];
          if (!parts.length) continue;

          const frag = doc.createDocumentFragment ? doc.createDocumentFragment() : null;
          if (!frag) continue;
          if (leadingWs) {
            frag.appendChild(doc.createTextNode(leadingWs));
          }
          parts.forEach((part) => {
            const span = doc.createElement('span');
            span.className = 'chalk-tw-token chalk-tw-unit-inline';
            span.appendChild(doc.createTextNode(part));
            pushUnit(span, false, Math.max(2, part.trim().length + 1.5));
            frag.appendChild(span);
          });
          if (child.parentNode) {
            child.parentNode.replaceChild(frag, child);
          }
          continue;
        }

        if (child.nodeType === 1) {
          const tag = String(child.tagName || '').toLowerCase();
          if (tag === 'br') continue;
          const cls = child.classList;
          if (
            tag === 'svg' ||
            (cls && (cls.contains('katex') || cls.contains('katex-display') || cls.contains('chalk-double-bar')))
          ) {
            if (cls) cls.add('chalk-tw-unit-inline');
            const mathW = tag === 'svg' ? 14 : Math.max(8, Math.round((child.textContent || '').trim().length * 2.2));
            pushUnit(child, false, mathW);
            continue;
          }
          if (tag === 'table' || (cls && cls.contains('chalk-bbt-table'))) {
            tokenizeTable(child);
            continue;
          }
          walk(child);
        }
      }
    }

    walk(rootEl);
    return finalizeUnitWeights();
  }

  function clearAllTimers(options) {
    const keepCountdown = Boolean(options && options.keepCountdown);
    clearSpeechTimers();
    stopLineTypewriter({ revealAll: Boolean(options && options.revealLine), clearRefs: true });
    if (!keepCountdown && state.countdownTimerId) {
      clearTimeout(state.countdownTimerId);
      clearInterval(state.countdownTimerId);
      state.countdownTimerId = null;
    }
    if (state.quizAutoAdvanceTimer) {
      clearTimeout(state.quizAutoAdvanceTimer);
      state.quizAutoAdvanceTimer = null;
    }
  }

  function stopMouthLipSync() {
    if (state.mouthTimerId) {
      clearInterval(state.mouthTimerId);
      state.mouthTimerId = null;
    }
    state.mouthFrameOpen = false;
  }

  /**
   * Ngắt sạch TOÀN BỘ luồng âm thanh cũ, timer chạy chữ, speechSynthesis và mọi timer đang chờ
   */
  function stopAllAudio(options) {
    state.activeSpeechToken++;
    clearAllTimers(options);
    stopMouthLipSync();
    state.isSpeaking = false;
    state.isTypingLine = false;
    state.currentUtterance = null;
    try {
      if (root.VietnameseTTS && typeof root.VietnameseTTS.stop === 'function') {
        root.VietnameseTTS.stop();
      }
    } catch (e) {}
    try {
      if (typeof root.speechSynthesis !== 'undefined') {
        root.speechSynthesis.cancel();
      }
    } catch (e) {}
    // Dừng bất kỳ thẻ <audio> bài giảng nào khác trên trang nếu đang phát
    if (doc && typeof doc.querySelectorAll === 'function') {
      try {
        doc.querySelectorAll('audio').forEach((el) => {
          try {
            el.pause();
          } catch (err) {}
        });
      } catch (e) {}
    }
    updateTeacherAvatarSpeakingUI();
  }

  function stopVoiceSpeech() {
    stopAllAudio();
  }

  function findPreferredVietnameseVoice() {
    if (typeof root.speechSynthesis === 'undefined') return null;
    const voices = root.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    if (root.VietnameseTTS && typeof root.VietnameseTTS.pickStrictVietnameseWebVoice === 'function') {
      return root.VietnameseTTS.pickStrictVietnameseWebVoice(voices, 'male');
    }
    return (
      voices.find((v) => v.lang && /^vi([-_]|$)/i.test(v.lang) && /nam\s*minh|minhquang|leminh|\ban\b|\bminh\b|male/i.test(v.name || '')) ||
      voices.find((v) => v.lang && /^vi([-_]|$)/i.test(v.lang)) ||
      null
    );
  }

  function estimateSpeechDurationMs(text, rate) {
    if (root.VietnameseTTS && typeof root.VietnameseTTS.estimateSpeechDurationMs === 'function') {
      return root.VietnameseTTS.estimateSpeechDurationMs(text, rate || DEFAULT_SPEED);
    }
    const clean = String(text || '').trim();
    if (!clean) return 1000;
    const words = clean.split(/\s+/).filter(Boolean).length;
    const commaCount = (clean.match(/[,;:]/g) || []).length;
    const stopCount = (clean.match(/[.!?]/g) || []).length;
    const effRate = rate || DEFAULT_SPEED;
    const ms = ((words * 255) + (commaCount * 170) + (stopCount * 300)) / effRate;
    return Math.max(950, Math.round(ms));
  }

  function updateVoiceToastUI() {
    if (!doc) return;
    const toast = doc.getElementById('cb-voice-toast');
    const msgEl = doc.getElementById('cb-voice-toast-msg');
    if (!toast) return;
    if (state.missingVoiceMessage) {
      if (msgEl) msgEl.textContent = state.missingVoiceMessage;
      toast.classList.remove('hidden');
      toast.classList.add('flex');
    } else {
      toast.classList.add('hidden');
      toast.classList.remove('flex');
    }
  }

  /**
   * Đọc giọng Tiếng Việt chuẩn (Cloud HTML5 <audio> NamMinh -> Web Speech vi-VN nghiêm ngặt, KHÔNG fallback tiếng Anh)
   * đồng bộ hiệu ứng chạy chữ từng từ/cụm theo tốc độ đọc & tiến độ audio thực tế.
   */
  function speakTextWithSync(text, options) {
    const opts = options || {};
    const onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
    const lineCount = opts.lineCount || 0;
    const typingEl = opts.typingEl || null;
    let typingUnits = Array.isArray(opts.typingUnits) ? opts.typingUnits : null;
    if (typingEl && !typingUnits) {
      typingUnits = prepareLineTypewriterTokens(typingEl, { keepBoxVisible: Boolean(opts.keepBoxVisible) });
    }

    stopAllAudio({ keepCountdown: Boolean(opts.keepCountdown) });
    const myToken = state.activeSpeechToken;
    const rawClean = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const speechText = (root.VietnameseTTS && typeof root.VietnameseTTS.mathToVietnameseSpeech === 'function')
      ? root.VietnameseTTS.mathToVietnameseSpeech(rawClean)
      : rawClean;

    if (!speechText) {
      if (typingEl) revealFullElement(typingEl);
      if (onDone) onDone();
      return;
    }

    const totalEstMs = estimateSpeechDurationMs(speechText, state.speed);
    const wordTokens = speechText.split(/\s+/).filter(Boolean).length;
    const totalTokens = (typingUnits && typingUnits.length > 0) ? typingUnits.length : Math.max(1, wordTokens);

    state.activeTypingLineEl = typingEl;
    state.activeTypingUnits = typingUnits || [];
    state.typingTokenCount = totalTokens;
    state.typingRevealedCount = 0;
    state.typingLastProgress = 0;
    state.typingHasExternalProgress = false;

    const syncTypewriterToProgress = (rawProgress, exactChunkMs) => {
      if (state.activeSpeechToken !== myToken || !state.isOpen) return;
      const clampedProg = Math.max(0, Math.min(1, Number(rawProgress) || 0));
      const scaled = Math.min(1, clampedProg / 0.98);
      const monotonic = Math.max(state.typingLastProgress, scaled);
      state.typingLastProgress = monotonic;

      let targetCount = 0;
      const unitsRef = state.activeTypingUnits;
      if (unitsRef && unitsRef.length > 0 && typeof unitsRef[0].endFrac === 'number') {
        for (let idxU = 0; idxU < unitsRef.length; idxU++) {
          if (unitsRef[idxU].endFrac <= monotonic + 0.0001) {
            targetCount = idxU + 1;
          } else {
            break;
          }
        }
        targetCount = Math.max(1, Math.min(totalTokens, targetCount));
      } else {
        targetCount = totalTokens > 0
          ? Math.max(1, Math.min(totalTokens, Math.ceil(totalTokens * monotonic)))
          : 0;
      }

      if (targetCount > state.typingRevealedCount || (!state.isTypingLine && targetCount < totalTokens)) {
        if (targetCount < totalTokens) {
          state.isTypingLine = true;
        }
        applyTypewriterRevealCount(targetCount, { hideCaret: Boolean(opts.hideCaret) });
      }
    };

    let typewriterStarted = false;
    const beginActiveTypewriter = (twOpts) => {
      const cfg = twOpts || {};
      if (state.activeSpeechToken !== myToken || !state.isOpen) return;

      if (!typewriterStarted) {
        typewriterStarted = true;
        state.isTypingLine = true;
        applyTypewriterRevealCount(Math.min(totalTokens, 1), { hideCaret: Boolean(opts.hideCaret) });
        updateTeacherAvatarSpeakingUI();
      } else if (state.typingRevealedCount < totalTokens) {
        state.isTypingLine = true;
        updateTeacherAvatarSpeakingUI();
      }

      if (state.typingTimerId) {
        clearInterval(state.typingTimerId);
        state.typingTimerId = null;
      }

      if (!cfg.hasExactDuration && totalTokens > 1) {
        const startFrac = typeof cfg.startFrac === 'number' ? cfg.startFrac : state.typingLastProgress;
        const endFrac = typeof cfg.endFrac === 'number' ? cfg.endFrac : 1;
        const chunkEstMs = Math.max(600, Math.round((cfg.durationMs || totalEstMs) * 0.94));
        const startedAt = Date.now();
        state.typingTimerId = setInterval(() => {
          if (state.activeSpeechToken !== myToken || !state.isOpen) {
            if (state.typingTimerId) {
              clearInterval(state.typingTimerId);
              state.typingTimerId = null;
            }
            return;
          }
          if (state.typingHasExternalProgress) return;
          const elapsed = Date.now() - startedAt;
          const localFrac = Math.min(1, elapsed / chunkEstMs);
          const globalFrac = startFrac + (endFrac - startFrac) * localFrac;
          syncTypewriterToProgress(globalFrac, chunkEstMs);
          if (state.typingRevealedCount >= totalTokens && state.typingTimerId) {
            clearInterval(state.typingTimerId);
            state.typingTimerId = null;
          }
        }, 50);
      }
    };

    // Fallback lên lịch dòng nếu gọi qua lineCount cũ
    let linesScheduled = false;
    const scheduleLineReveals = () => {
      if (linesScheduled) return;
      linesScheduled = true;
      if (lineCount > 1 && state.revealedLines < lineCount) {
        const startFrom = Math.max(1, state.revealedLines);
        const remainingLines = lineCount - startFrom;
        const intervalMs = Math.max(650, Math.floor((totalEstMs * 0.78) / Math.max(1, remainingLines)));
        for (let i = startFrom + 1; i <= lineCount; i++) {
          const targetCount = i;
          const delay = (i - startFrom) * intervalMs;
          const tid = setTimeout(() => {
            if (state.activeSpeechToken !== myToken || !state.isOpen) return;
            state.revealedLines = Math.max(state.revealedLines, targetCount);
            renderChalkboardLinesOnly();
          }, delay);
          state.speechTimers.push(tid);
        }
      }
    };

    const scheduleSilentFallback = (factor) => {
      state.isSpeaking = false;
      scheduleLineReveals();
      const fallbackWait = Math.min(4800, Math.max(1100, Math.round(totalEstMs * (factor || 0.6))));
      beginActiveTypewriter({ durationMs: fallbackWait, hasExactDuration: false });
      updateTeacherAvatarSpeakingUI();
      if (opts.autoAdvanceOnMute !== false && onDone) {
        const tid = setTimeout(() => {
          if (state.activeSpeechToken !== myToken || !state.isOpen) return;
          stopLineTypewriter({ revealAll: true });
          onDone();
        }, fallbackWait);
        state.speechTimers.push(tid);
      }
    };

    if (state.isMuted) {
      state.isSpeaking = false;
      updateTeacherAvatarSpeakingUI();
      updateControlsUI();
      scheduleSilentFallback(0.65);
      return;
    }

    // Ưu tiên tuyệt đối module VietnameseTTS (FPT.AI / Edge Neural NamMinh / Google TTS HTML5 <audio> / strict vi-VN)
    if (root.VietnameseTTS && typeof root.VietnameseTTS.speak === 'function') {
      const supportsRealPlaying = Boolean(root.VietnameseTTS.supportsPlayingEvent);
      state.isSpeaking = !supportsRealPlaying;
      state.isTypingLine = !supportsRealPlaying;
      state.missingVoiceMessage = '';
      updateVoiceToastUI();
      updateTeacherAvatarSpeakingUI();
      updateControlsUI();

      let finished = false;
      const finishOnce = (res) => {
        if (finished || state.activeSpeechToken !== myToken) return;
        finished = true;
        clearSpeechTimers();
        const isMissing = Boolean(res && res.missingViVoice);
        stopLineTypewriter({ revealAll: !isMissing });
        state.isSpeaking = false;
        state.activeAudioProvider = res && res.provider ? res.provider : null;
        updateTeacherAvatarSpeakingUI();
        updateControlsUI();

        if (isMissing) {
          scheduleSilentFallback(0.7);
        } else if (onDone && state.isOpen) {
          onDone();
        }
      };

      const maxWaitMs = Math.max(22000, totalEstMs * 3);
      const watchdog = setTimeout(() => {
        if (!finished && state.activeSpeechToken === myToken) {
          finishOnce({ provider: 'watchdog' });
        }
      }, maxWaitMs);
      state.speechTimers.push(watchdog);

      root.VietnameseTTS.speak(speechText, {
        alreadyVietnameseSpeech: true,
        gender: 'male',
        rate: state.speed,
        onStart: () => {
          if (state.activeSpeechToken !== myToken) return;
          state.missingVoiceMessage = '';
          updateVoiceToastUI();
          scheduleLineReveals();
          if (!supportsRealPlaying) {
            state.isSpeaking = true;
            beginActiveTypewriter({ durationMs: totalEstMs, hasExactDuration: false });
            updateTeacherAvatarSpeakingUI();
            updateControlsUI();
          }
        },
        onPlaying: (info) => {
          if (state.activeSpeechToken !== myToken || !state.isOpen) return;
          state.isSpeaking = true;
          state.missingVoiceMessage = '';
          updateVoiceToastUI();
          beginActiveTypewriter({
            durationMs: (info && info.chunkDurationMs) || totalEstMs,
            startFrac: info && typeof info.chunkStartFrac === 'number' ? info.chunkStartFrac : 0,
            endFrac: info && typeof info.chunkEndFrac === 'number' ? info.chunkEndFrac : 1,
            hasExactDuration: Boolean(info && info.hasExactDuration)
          });
          updateTeacherAvatarSpeakingUI();
          updateControlsUI();
        },
        onProgress: (ev) => {
          if (state.activeSpeechToken !== myToken || !state.isOpen || !ev) return;
          if (!state.isSpeaking) {
            state.isSpeaking = true;
          }
          state.typingHasExternalProgress = true;
          if (state.typingTimerId) {
            clearInterval(state.typingTimerId);
            state.typingTimerId = null;
          }
          syncTypewriterToProgress(ev.progress, ev.chunkDurationMs);
        },
        onMissingVoice: (info) => {
          if (state.activeSpeechToken !== myToken) return;
          state.missingVoiceMessage = (info && info.message) || 'Thiết bị chưa cài giọng Tiếng Việt offline.';
          updateVoiceToastUI();
        },
        onEnd: finishOnce
      });
      return;
    }

    // Fallback an toàn nếu module VietnameseTTS chưa được nạp: chỉ dùng giọng vi-VN nghiêm ngặt, KHÔNG đọc tiếng Anh
    const canWebSpeech = typeof root.speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';
    const vnVoice = canWebSpeech ? findPreferredVietnameseVoice() : null;
    if (!vnVoice) {
      state.isSpeaking = false;
      state.missingVoiceMessage = 'Thiết bị chưa có giọng đọc Tiếng Việt offline. Hãy kiểm tra mạng hoặc bấm Tải lại âm thanh.';
      updateVoiceToastUI();
      updateTeacherAvatarSpeakingUI();
      updateControlsUI();
      scheduleSilentFallback(0.7);
      return;
    }

    state.missingVoiceMessage = '';
    updateVoiceToastUI();
    scheduleLineReveals();

    try {
      const utter = new SpeechSynthesisUtterance(speechText);
      utter.lang = vnVoice.lang || 'vi-VN';
      utter.voice = vnVoice;
      utter.rate = state.speed || DEFAULT_SPEED;
      utter.pitch = 0.95;

      state.currentUtterance = utter;

      let finished = false;
      let startedSpeech = false;
      const startWebSpeechTyping = () => {
        if (startedSpeech || finished || state.activeSpeechToken !== myToken) return;
        startedSpeech = true;
        state.isSpeaking = true;
        beginActiveTypewriter({ durationMs: totalEstMs, hasExactDuration: false });
        updateTeacherAvatarSpeakingUI();
        updateControlsUI();
      };
      const finishOnce = () => {
        if (finished || state.activeSpeechToken !== myToken) return;
        finished = true;
        clearSpeechTimers();
        stopLineTypewriter({ revealAll: true });
        state.isSpeaking = false;
        state.currentUtterance = null;
        updateTeacherAvatarSpeakingUI();
        updateControlsUI();
        if (onDone && state.isOpen) onDone();
      };

      utter.onstart = startWebSpeechTyping;
      utter.onboundary = (ev) => {
        if (!startedSpeech) startWebSpeechTyping();
        if (ev && typeof ev.charIndex === 'number' && speechText.length > 0) {
          state.typingHasExternalProgress = true;
          syncTypewriterToProgress(ev.charIndex / speechText.length, totalEstMs);
        }
      };
      utter.onend = finishOnce;
      utter.onerror = finishOnce;

      const watchdog = setTimeout(() => {
        if (!finished && state.activeSpeechToken === myToken) {
          finishOnce();
        }
      }, totalEstMs + 4500);
      state.speechTimers.push(watchdog);

      root.speechSynthesis.speak(utter);
      const startKick = setTimeout(startWebSpeechTyping, 80);
      state.speechTimers.push(startKick);
    } catch (e) {
      state.isSpeaking = false;
      updateTeacherAvatarSpeakingUI();
      updateControlsUI();
      scheduleSilentFallback(0.7);
    }
  }

  // =========================================================================
  // 4. TẠO & CẬP NHẬT DOM CHO GIAO DIỆN BẢNG XANH TƯƠNG TÁC
  // =========================================================================
  function getCurrentSection() {
    if (!state.lesson || !Array.isArray(state.lesson.sections)) return null;
    return state.lesson.sections[state.sectionIndex] || state.lesson.sections[0];
  }

  /**
   * Chuẩn hóa đồng bộ mọi bảng biến thiên có điểm gián đoạn / vạch đôi (||):
   * nối liền vạch đôi thẳng đứng từ dòng y' xuyên suốt xuống hết dòng y.
   */
  function normalizeChalkboardBBTs(el) {
    if (!el || !doc || typeof el.querySelectorAll !== 'function' || typeof doc.createElement !== 'function') return;
    try {
      const tables = el.querySelectorAll('table.chalk-bbt-table');
      if (!tables || !tables.length) return;
      tables.forEach((table) => {
        if (table.querySelector('.chalk-bbt-dbar-span')) return;
        const rows = Array.from(table.querySelectorAll('tr'));
        if (rows.length < 3) return;
        const rowX = rows[0];
        const rowDeriv = rows[1];
        const rowY = rows[2];
        const derivCells = Array.from(rowDeriv.children || []);
        for (let ci = derivCells.length - 1; ci >= 0; ci--) {
          const td = derivCells[ci];
          const txt = (td.textContent || '').replace(/\s+/g, '');
          const isLegacyDbar = Boolean(
            (td.classList && td.classList.contains('chalk-bbt-dbar-cell')) ||
            (typeof td.querySelector === 'function' && td.querySelector('.chalk-double-bar')) ||
            txt === '||' ||
            txt === '$||$'
          );
          if (!isLegacyDbar) continue;

          // Tính cột logic trước ô dbar này trong rowDeriv
          let colStart = 0;
          for (let k = 0; k < ci; k++) {
            colStart += parseInt(derivCells[k].getAttribute('colspan') || '1', 10) || 1;
          }
          const spanCols = parseInt(td.getAttribute('colspan') || '1', 10) || 1;

          // Nếu là colspan=2 (dạng cũ [y' ||] phía trên [y_left | y_right]), mở rộng thành 3 cột [side | dbar(rowspan=2) | side]
          if (spanCols === 2) {
            const xCells = Array.from(rowX.children || []);
            let xAcc = 0;
            for (const xCell of xCells) {
              const xSpan = parseInt(xCell.getAttribute('colspan') || '1', 10) || 1;
              if (xAcc === colStart && xSpan === 2) {
                xCell.setAttribute('colspan', '3');
                break;
              }
              xAcc += xSpan;
            }
            const leftSide = doc.createElement('td');
            leftSide.className = 'chalk-bbt-dbar-side';
            const dbarTd = doc.createElement('td');
            dbarTd.className = 'chalk-bbt-dbar-span';
            dbarTd.setAttribute('rowspan', '2');
            dbarTd.setAttribute('aria-label', 'không xác định');
            const rightSide = doc.createElement('td');
            rightSide.className = 'chalk-bbt-dbar-side';
            rowDeriv.replaceChild(rightSide, td);
            rowDeriv.insertBefore(dbarTd, rightSide);
            rowDeriv.insertBefore(leftSide, dbarTd);

            // Gắn class căn trái/phải gọn cho cặp giới hạn hàng y
            const yCells = Array.from(rowY.children || []);
            let yAcc = 0;
            for (const yCell of yCells) {
              if (yAcc === colStart && yCell.classList) {
                yCell.classList.add('chalk-dbar-val-l');
              } else if (yAcc === colStart + 1 && yCell.classList) {
                yCell.classList.add('chalk-dbar-val-r');
                break;
              }
              yAcc += parseInt(yCell.getAttribute('colspan') || '1', 10) || 1;
            }
          } else if (spanCols === 1) {
            // Dạng đơn 1 cột: biến td của rowDeriv thành rowspan="2" và xóa td || dư ở rowY
            td.innerHTML = '';
            td.className = 'chalk-bbt-dbar-span';
            td.setAttribute('rowspan', '2');
            td.setAttribute('aria-label', 'không xác định');
            const yCells = Array.from(rowY.children || []);
            let yAcc = 0;
            for (const yCell of yCells) {
              if (yAcc === colStart) {
                const yTxt = (yCell.textContent || '').replace(/\s+/g, '');
                if (yTxt === '||' || yTxt === '$||$' || yTxt === '') {
                  rowY.removeChild(yCell);
                }
                break;
              }
              yAcc += parseInt(yCell.getAttribute('colspan') || '1', 10) || 1;
            }
          }
        }
      });
    } catch (e) {}
  }

  function renderMathInContainer(el) {
    if (!el) return;
    normalizeChalkboardBBTs(el);
    try {
      if (typeof root.renderMathInElement === 'function') {
        root.renderMathInElement(el, {
          output: 'html',
          macros: { '\\vec': '\\overrightarrow' },
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true }
          ],
          throwOnError: false,
          strict: false,
          trust: true
        });
      } else if (typeof root.renderMath === 'function') {
        root.renderMath(el);
      }
    } catch (e) {
      console.warn('Chalkboard KaTeX render warning:', e);
    }
  }

  function ensureChalkboardModalDOM() {
    if (!doc) return null;
    let modal = doc.getElementById('modal-chalkboard-lecture');
    if (modal) return modal;

    injectChalkboardStyles();

    modal = doc.createElement('div');
    modal.id = 'modal-chalkboard-lecture';
    modal.className = 'fixed inset-0 z-[120] hidden items-center justify-center bg-slate-950/85 backdrop-blur-sm p-1.5 sm:p-3';
    modal.setAttribute('onclick', 'if(event.target===this) window.closeInteractiveChalkboard()');

    modal.innerHTML = `
      <div id="cb-player-shell" class="w-full max-w-6xl h-[96vh] sm:h-[94vh] bg-slate-900 rounded-2xl border-2 border-emerald-700/70 shadow-2xl flex flex-col overflow-hidden text-slate-100">

        <!-- 1. TOP HEADER BAR -->
        <div class="px-3 sm:px-4 py-2 bg-gradient-to-r from-slate-950 via-emerald-950 to-slate-950 border-b border-emerald-800/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            <span class="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-black text-[11px] uppercase tracking-wide shrink-0">
              🎬 Bài giảng Bảng xanh
            </span>
            <h3 id="cb-lesson-title" class="text-sm sm:text-base font-bold text-amber-300 truncate">
              Bài 1: Tính đơn điệu và cực trị của hàm số
            </h3>
          </div>

          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div id="cb-section-tabs" class="flex items-center gap-1 bg-slate-900/90 p-0.5 rounded-xl border border-emerald-800/80"></div>
            <button type="button" onclick="window.cbToggleFullscreen()" class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold flex items-center gap-1 cursor-pointer border border-slate-700 transition" title="Toàn màn hình">
              <i id="cb-fs-icon" class="fa-solid fa-expand"></i>
              <span class="hidden md:inline" id="cb-fs-text">Toàn màn hình</span>
            </button>
            <button type="button" onclick="window.closeInteractiveChalkboard()" class="px-2.5 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer transition" title="Đóng bài giảng">
              ✕ Đóng
            </button>
          </div>
        </div>

        <!-- 2. STAGE PROGRESS BAR -->
        <div id="cb-roadmap-bar" class="px-3 py-1.5 bg-slate-950/90 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto chalk-no-scrollbar shrink-0 text-xs"></div>

        <!-- 3. CHALKBOARD STAGE (#1a3c2f) -->
        <div class="flex-1 min-h-0 overflow-hidden p-2 sm:p-3 bg-slate-950 flex flex-col">
          <div class="chalkboard-surface flex-1 min-h-0 rounded-xl flex flex-col justify-between overflow-hidden">

            <!-- Bố cục 2 cột: Trái 74% (70% màn hình ngang) Nội dung bài giảng + Phải 26% (30% màn hình ngang) Bục giảng Giáo viên -->
            <div class="chalk-stage-split">

              <!-- CỘT TRÁI: VÙNG VIẾT PHẤN VÀNG / TRẮNG (KHÔNG BAO GIỜ TRÀN SANG VÙNG GIÁO VIÊN) -->
              <div id="cb-main-board" class="chalk-left-board flex flex-col justify-start space-y-3"></div>

              <!-- CỘT PHẢI: BỤC GIẢNG ĐẶT HÌNH ẢNH GIÁO VIÊN TỶ LỆ THỰC TẾ SÁT MÉP DƯỚI -->
              <div id="cb-teacher-podium" class="chalk-right-podium">
                <div id="cb-teacher-speech-bubble" class="hidden m-2 sm:m-3 max-w-full bg-amber-50 text-slate-900 border-2 border-amber-400 rounded-2xl rounded-br-xs px-3 py-2 text-xs sm:text-[14px] font-bold shadow-lg leading-snug pointer-events-auto relative z-10"></div>
                <div id="cb-teacher-avatar-wrap" class="w-full h-full relative pointer-events-none select-none">
                  <img id="cb-teacher-avatar-img" src="${TEACHER_IDLE_SRC}" alt="Thầy Thuấn - Giáo viên Toán" class="chalk-teacher-real-img" />
                </div>
              </div>

            </div>

            <!-- Subtle Missing Vietnamese Voice Toast (never falls back to English) -->
            <div id="cb-voice-toast" class="hidden absolute bottom-3 left-3 right-3 sm:left-4 sm:right-auto sm:max-w-md z-20 px-3 py-2 rounded-xl bg-amber-950/95 border border-amber-400/75 text-amber-100 shadow-xl items-center justify-between gap-2.5 text-xs backdrop-blur-sm">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-amber-400 shrink-0"><i class="fa-solid fa-triangle-exclamation"></i></span>
                <span id="cb-voice-toast-msg" class="leading-snug">Thiết bị chưa có giọng Tiếng Việt offline.</span>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="window.cbRetryAudio()" class="px-2 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer transition whitespace-nowrap">
                  ↻ Tải lại âm thanh
                </button>
                <button type="button" onclick="window.cbDismissVoiceToast()" class="px-1.5 py-1 rounded-lg text-amber-300 hover:bg-amber-900/70 cursor-pointer" title="Đóng thông báo">✕</button>
              </div>
            </div>

            <!-- Thanh đỡ phấn gỗ dưới đáy bảng -->
            <div class="chalkboard-ledge shrink-0"></div>
          </div>
        </div>

        <!-- 4. BOTTOM INTERACTIVE ACTION + PLAYBACK CONTROLS -->
        <div class="px-3 sm:px-4 py-2 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <!-- Playback controls -->
          <div class="flex items-center gap-1.5 flex-wrap">
            <button type="button" onclick="window.cbPrevStep()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer transition active:scale-95" title="Bước trước">
              <i class="fa-solid fa-backward-step"></i> <span class="hidden sm:inline">Trước</span>
            </button>
            <button type="button" id="cb-btn-play" onclick="window.cbTogglePlay()" class="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black shadow cursor-pointer transition active:scale-95 flex items-center gap-1.5">
              <i class="fa-solid fa-play"></i> <span>Phát</span>
            </button>
            <button type="button" onclick="window.cbNextStep()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer transition active:scale-95" title="Bước tiếp theo">
              <span class="hidden sm:inline">Sau</span> <i class="fa-solid fa-forward-step"></i>
            </button>

            <!-- Speed 0.75x, 0.9x (mac dinh), 1x, 1.25x -->
            <div id="cb-speed-group" class="flex items-center gap-0.5 bg-slate-900 border border-slate-700 rounded-lg p-0.5 ml-1">
              <button type="button" data-speed="0.75" onclick="window.cbSetSpeed(0.75)" class="cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition">0.75x</button>
              <button type="button" data-speed="0.9" onclick="window.cbSetSpeed(0.9)" class="cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition">0.9x</button>
              <button type="button" data-speed="1" onclick="window.cbSetSpeed(1)" class="cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition">1x</button>
              <button type="button" data-speed="1.25" onclick="window.cbSetSpeed(1.25)" class="cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition">1.25x</button>
            </div>

            <!-- Chi dung duy nhat Giong Nam chuan su pham -->
            <span id="cb-voice-badge" class="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-emerald-300 font-bold whitespace-nowrap" title="Giọng Thầy Giáo (Nam - vi-VN-NamMinhNeural)">👨‍🏫 Giọng Thầy (Nam)</span>

            <!-- Mute / Unmute -->
            <button type="button" id="cb-btn-mute" onclick="window.cbToggleMute()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold cursor-pointer transition border border-emerald-600/60 flex items-center gap-1.5 whitespace-nowrap" title="Bật / Tắt tiếng">
              <span>🔊 Đang bật tiếng</span>
            </button>
          </div>

          <!-- Status / Stage quick indicator -->
          <div id="cb-footer-status" class="text-slate-300 font-semibold text-xs flex items-center gap-2"></div>
        </div>

      </div>
    `;

    doc.body.appendChild(modal);
    return modal;
  }

  function canAnimateTeacherLipSync() {
    return Boolean(state.isOpen && !state.isMuted && state.isSpeaking && state.isTypingLine);
  }

  function updateTeacherAvatarSpeakingUI() {
    if (!doc) return;
    const img = doc.getElementById('cb-teacher-avatar-img');
    if (img) {
      if (!img.__errBound) {
        img.__errBound = true;
        img.onerror = function () {
          if (img.getAttribute('src') !== TEACHER_IDLE_SRC) {
            img.src = TEACHER_IDLE_SRC;
          }
        };
      }
      if (canAnimateTeacherLipSync()) {
        if (!state.mouthTimerId) {
          state.mouthFrameOpen = true;
          img.src = TEACHER_SPEAKING_SRC;
          state.mouthTimerId = setInterval(() => {
            if (!canAnimateTeacherLipSync()) {
              stopMouthLipSync();
              img.src = TEACHER_IDLE_SRC;
              return;
            }
            state.mouthFrameOpen = !state.mouthFrameOpen;
            img.src = state.mouthFrameOpen ? TEACHER_SPEAKING_SRC : TEACHER_IDLE_SRC;
          }, 320);
        }
      } else {
        stopMouthLipSync();
        if (img.getAttribute('src') !== TEACHER_IDLE_SRC) {
          img.src = TEACHER_IDLE_SRC;
        }
      }
    }
  }

  function updateControlsUI() {
    if (!doc) return;
    const btnPlay = doc.getElementById('cb-btn-play');
    if (btnPlay) {
      if ((state.isPlaying && state.stage === 'LECTURE') || state.isSpeaking) {
        btnPlay.innerHTML = '<i class="fa-solid fa-pause"></i> <span>Tạm dừng</span>';
      } else {
        btnPlay.innerHTML = '<i class="fa-solid fa-play"></i> <span>Phát</span>';
      }
    }

    const btnMute = doc.getElementById('cb-btn-mute');
    if (btnMute) {
      if (state.isMuted) {
        btnMute.className = 'px-2.5 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-200 font-bold cursor-pointer transition border border-rose-500/70 flex items-center gap-1.5 whitespace-nowrap';
        btnMute.innerHTML = '<span>🔇 Đã tắt tiếng</span>';
      } else {
        btnMute.className = 'px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold cursor-pointer transition border border-emerald-600/60 flex items-center gap-1.5 whitespace-nowrap';
        btnMute.innerHTML = '<span>🔊 Đang bật tiếng</span>';
      }
    }

    doc.querySelectorAll('.cb-speed-btn').forEach((btn) => {
      const val = parseFloat(btn.getAttribute('data-speed'));
      const active = Math.abs(val - state.speed) < 0.05;
      btn.className = active
        ? 'cb-speed-btn px-2 py-1 rounded-md font-black cursor-pointer transition bg-amber-400 text-slate-950'
        : 'cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition text-slate-300 hover:bg-slate-800';
    });

    const sec = getCurrentSection();
    const statusEl = doc.getElementById('cb-footer-status');
    if (statusEl && sec) {
      const stageLabels = {
        LECTURE: `Mục ${sec.sectionNumber} • ${sec.lectureSteps[state.stepIndex]?.navLabel || 'Lý thuyết'} (${state.stepIndex + 1}/${sec.lectureSteps.length})`,
        ASK_PAUSE: 'Điểm dừng Hỏi đáp 1-1',
        QUIZ: `Luyện tập Trắc nghiệm: Câu ${state.quizIndex + 1}/${sec.quizQuestions.length}`,
        SECTION_COMPLETE: `Tổng kết Mục ${sec.sectionNumber}`
      };
      statusEl.innerHTML = `<span class="px-2.5 py-1 rounded-full bg-emerald-950 border border-emerald-700/70 text-emerald-300">${stageLabels[state.stage] || ''}</span>`;
    }
  }

  function renderHeaderAndRoadmap() {
    if (!doc || !state.lesson) return;
    const titleEl = doc.getElementById('cb-lesson-title');
    if (titleEl) titleEl.textContent = state.lesson.lessonTitle;

    // Section tabs (Mục 1 | Mục 2)
    const tabsEl = doc.getElementById('cb-section-tabs');
    if (tabsEl) {
      tabsEl.innerHTML = state.lesson.sections.map((s, idx) => {
        const active = idx === state.sectionIndex;
        return `<button type="button" onclick="window.cbSwitchSection(${idx})" class="px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${active ? 'bg-amber-400 text-slate-950 shadow-xs font-black' : 'text-slate-300 hover:bg-slate-800 hover:text-white'}">Mục ${s.sectionNumber}</button>`;
      }).join('');
    }

    // Roadmap pills (Lý thuyết -> VD 1..3 -> Hỏi đáp -> 3 MCQ -> Hoàn thành)
    const sec = getCurrentSection();
    const roadEl = doc.getElementById('cb-roadmap-bar');
    if (roadEl && sec) {
      const pills = sec.lectureSteps.map((st, idx) => {
        const active = state.stage === 'LECTURE' && state.stepIndex === idx;
        return `<button type="button" onclick="window.cbJumpToLectureStep(${idx})" class="px-2.5 py-1 rounded-lg whitespace-nowrap font-bold cursor-pointer transition border ${active ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'}">${st.navLabel}</button>`;
      });
      const askActive = state.stage === 'ASK_PAUSE';
      pills.push(`<button type="button" onclick="window.cbJumpToAskPause()" class="px-2.5 py-1 rounded-lg whitespace-nowrap font-bold cursor-pointer transition border ${askActive ? 'bg-pink-500 text-white border-pink-300' : 'bg-slate-900 text-pink-300 border-slate-800 hover:bg-slate-800'}">🙋‍♂️ Hỏi đáp</button>`);
      const quizActive = state.stage === 'QUIZ';
      pills.push(`<button type="button" onclick="window.cbJumpToQuiz(0)" class="px-2.5 py-1 rounded-lg whitespace-nowrap font-bold cursor-pointer transition border ${quizActive ? 'bg-emerald-500 text-white border-emerald-300' : 'bg-slate-900 text-emerald-300 border-slate-800 hover:bg-slate-800'}">📝 Trắc nghiệm (${sec.quizQuestions.length} câu)</button>`);
      roadEl.innerHTML = pills.join('<span class="text-slate-600">›</span>');
    }
  }

  function renderChalkboardLinesOnly(options) {
    if (!doc) return null;
    const opts = options || {};
    const sec = getCurrentSection();
    if (!sec || state.stage !== 'LECTURE') return null;
    const step = sec.lectureSteps[state.stepIndex];
    const linesWrap = doc.getElementById('cb-lecture-lines');
    if (!step || !linesWrap) return null;

    const showCount = state.revealedLines >= 0
      ? Math.min(step.lines.length, state.revealedLines)
      : step.lines.length;
    const existingCount = linesWrap.children.length;

    // Bảo đảm các dòng trước đó luôn hiển thị đầy đủ
    for (let j = 0; j < Math.min(existingCount, showCount - (opts.prepareTypingForLast ? 1 : 0)); j++) {
      revealFullElement(linesWrap.children[j]);
    }

    let preparedTarget = null;
    for (let i = existingCount; i < showCount; i++) {
      const div = doc.createElement('div');
      div.className = 'chalk-line-reveal text-[17px] sm:text-[19px] leading-relaxed text-[#f8fafc]';
      div.innerHTML = step.lines[i];
      linesWrap.appendChild(div);
      renderMathInContainer(div);

      if (opts.prepareTypingForLast && i === showCount - 1) {
        preparedTarget = {
          el: div,
          units: prepareLineTypewriterTokens(div, { keepBoxVisible: false })
        };
      }
    }

    if (!preparedTarget && opts.prepareTypingForLast && showCount > 0 && linesWrap.children[showCount - 1]) {
      const lastEl = linesWrap.children[showCount - 1];
      lastEl.innerHTML = step.lines[showCount - 1];
      renderMathInContainer(lastEl);
      preparedTarget = {
        el: lastEl,
        units: prepareLineTypewriterTokens(lastEl, { keepBoxVisible: false })
      };
    }

    if (showCount > existingCount && showCount > 1) {
      const boardEl = doc.getElementById('cb-main-board');
      if (boardEl) {
        try { boardEl.scrollTop = boardEl.scrollHeight; } catch (e) {}
      }
    }

    return preparedTarget;
  }

  function renderMainStage() {
    if (!doc) return;
    const sec = getCurrentSection();
    const board = doc.getElementById('cb-main-board');
    const bubble = doc.getElementById('cb-teacher-speech-bubble');
    if (!sec || !board) return;

    renderHeaderAndRoadmap();
    updateControlsUI();
    updateTeacherAvatarSpeakingUI();

    // Hide speech bubble unless stage sets it
    if (bubble) bubble.classList.add('hidden');

    // ---------------- GIAI ĐOẠN 1: GIẢNG LÝ THUYẾT & 3 VÍ DỤ ----------------
    if (state.stage === 'LECTURE') {
      const step = sec.lectureSteps[state.stepIndex] || sec.lectureSteps[0];
      board.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400/15 text-amber-300 border border-amber-400/40 tracking-wide">
              ${step.badge}
            </span>
            <button type="button" onclick="window.cbRevealAllLinesAndNext()" class="text-xs text-slate-300 hover:text-amber-300 underline cursor-pointer">
              Hiện đủ dòng bảng &amp; qua bước tiếp →
            </button>
          </div>
          <h4 id="cb-step-title" class="text-xl sm:text-2xl leading-snug">${step.titleHtml}</h4>
          <div id="cb-lecture-lines" class="space-y-2.5 pt-1"></div>
        </div>
      `;
      renderMathInContainer(doc.getElementById('cb-step-title'));
      renderChalkboardLinesOnly();
      return;
    }

    // ---------------- GIAI ĐOẠN 2: ĐIỂM DỪNG HỎI ĐÁP ----------------
    if (state.stage === 'ASK_PAUSE') {
      if (bubble) {
        bubble.textContent = sec.askPrompt.bubbleText;
        bubble.classList.remove('hidden');
      }

      const suggestionsHtml = (sec.askPrompt.suggestedQuestions || []).map((item, i) => `
        <button type="button" onclick="window.cbAskSuggested(${i})" class="text-left px-3 py-2 rounded-xl bg-emerald-950/75 hover:bg-emerald-900 border border-emerald-600/60 hover:border-amber-400 text-sm text-amber-200 transition cursor-pointer">
          💬 ${item.q}
        </button>
      `).join('');

      board.innerHTML = `
        <div class="space-y-4">
          <span class="inline-block px-3 py-0.5 rounded-full text-xs font-bold bg-pink-500/20 text-pink-300 border border-pink-400/50">
            GIAI ĐOẠN 2 • ĐIỂM DỪNG HỎI ĐÁP TƯƠNG TÁC
          </span>

          <div class="p-4 sm:p-5 rounded-2xl border-2 border-amber-300/80 bg-amber-400/10 space-y-2">
            <div class="chalk-yellow text-xl sm:text-2xl">🦉 Thầy hỏi em:</div>
            <p id="cb-ask-prompt-text" class="text-lg sm:text-xl text-[#f8fafc] leading-relaxed">
              "${sec.askPrompt.bubbleText}"
            </p>
          </div>

          <!-- Hai lựa chọn lớn -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button type="button" onclick="window.cbOpenAskDrawer()" class="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-base sm:text-lg shadow-lg cursor-pointer transition active:scale-95 flex items-center justify-center gap-2 border-2 border-amber-300">
              <span>🙋‍♂️ Em có câu hỏi</span>
            </button>
            <button type="button" onclick="window.cbJumpToQuiz(0)" class="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-base sm:text-lg shadow-lg cursor-pointer transition active:scale-95 flex items-center justify-center gap-2 border-2 border-emerald-300">
              <span>✅ Em đã hiểu, làm bài tập ngay</span>
            </button>
          </div>

          <!-- Khung Hỏi đáp tại chỗ (hiện khi bấm Em có câu hỏi) -->
          <div id="cb-inline-ask-panel" class="${state.askDrawerOpen ? '' : 'hidden'} p-3.5 rounded-2xl bg-slate-950/75 border border-emerald-500/60 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-sm font-bold text-amber-300">⚡ Hỏi đáp nhanh đúng trọng tâm ${sec.sectionTitle}:</span>
              <span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-900 text-emerald-200 border border-emerald-600">0ms Q&amp;A / Streaming SSE</span>
            </div>
            <div class="grid grid-cols-1 gap-1.5">${suggestionsHtml}</div>
            <form onsubmit="window.cbSubmitCustomQuestion(event)" class="flex gap-2">
              <input id="cb-ask-input" type="text" placeholder="Nhập câu hỏi em còn thắc mắc về Mục ${sec.sectionNumber}..." class="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-emerald-700 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400" autocomplete="off" />
              <button type="submit" class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer transition">Hỏi thầy</button>
            </form>
            <div id="cb-ask-answer-box" class="${state.askAnswerHtml ? '' : 'hidden'} p-3 rounded-xl bg-emerald-950/90 border border-amber-300/60 text-slate-100 text-base leading-relaxed space-y-2">
              ${state.askAnswerHtml}
            </div>
            <div class="flex justify-end">
              <button type="button" onclick="window.cbJumpToQuiz(0)" class="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-sm cursor-pointer transition">
                Quay lại luồng học &amp; Làm 3 câu trắc nghiệm ngay →
              </button>
            </div>
          </div>
        </div>
      `;
      renderMathInContainer(board);
      return;
    }

    // ---------------- GIAI ĐOẠN 3: 3 CÂU TRẮC NGHIỆM (GỢI Ý 2 LẦN) ----------------
    if (state.stage === 'QUIZ') {
      const q = sec.quizQuestions[state.quizIndex];
      if (!q) return;

      const attemptsLeft = Math.max(0, 3 - state.attemptCount);
      const optionsHtml = q.options.map((opt) => {
        const isElim = state.eliminatedOptions.includes(opt.label);
        const isCorrectChoice = state.questionSolved && opt.label === q.correct;

        let cls = 'bg-emerald-950/75 hover:bg-emerald-900 border-emerald-600/70 hover:border-amber-400 text-slate-100 cursor-pointer';
        let badgeCls = 'bg-amber-400 text-slate-950';
        let suffix = '';

        if (isCorrectChoice) {
          cls = 'bg-emerald-600/45 border-2 border-emerald-400 text-yellow-200 ring-2 ring-emerald-400/60 cursor-default';
          badgeCls = 'bg-emerald-400 text-slate-950';
          suffix = '<span class="ml-auto text-emerald-300 font-black text-base">✓ Đúng</span>';
        } else if (isElim) {
          cls = 'bg-rose-950/45 border-rose-700/60 text-slate-400 line-through opacity-60 cursor-not-allowed';
          badgeCls = 'bg-rose-700 text-white';
          suffix = '<span class="ml-auto text-rose-400 text-xs font-bold">Đã loại</span>';
        } else if (state.questionSolved) {
          cls = 'bg-slate-900/50 border-slate-700 text-slate-400 cursor-default';
        }

        const disabledAttr = (isElim || state.questionSolved) ? 'disabled' : '';
        return `
          <button type="button" ${disabledAttr} onclick="window.cbSelectQuizOption('${opt.label}')" class="p-3 rounded-xl border text-left transition flex items-center gap-2.5 text-base sm:text-lg ${cls}">
            <span class="w-7 h-7 rounded-lg flex items-center justify-center font-black text-sm shrink-0 ${badgeCls}">${opt.label}</span>
            <span class="flex-1 min-w-0">${opt.html}</span>
            ${suffix}
          </button>
        `;
      }).join('');

      let feedbackHtml = '';
      if (state.feedbackMode === 'hint1') {
        feedbackHtml = `
          <div class="p-3.5 rounded-xl border-2 border-amber-400 bg-amber-500/15 text-amber-100 space-y-1 chalk-line-reveal">
            <div class="font-black text-amber-300 flex items-center gap-1.5"><span>💡 Gợi ý lần 1 (Còn 2 lượt thử):</span></div>
            <div id="cb-quiz-feedback-text" class="text-base sm:text-lg">${state.feedbackTextHtml}</div>
          </div>`;
      } else if (state.feedbackMode === 'hint2') {
        feedbackHtml = `
          <div class="p-3.5 rounded-xl border-2 border-pink-400 bg-pink-500/15 text-pink-100 space-y-1 chalk-line-reveal">
            <div class="font-black text-pink-300 flex items-center gap-1.5"><span>🔍 Gợi ý lần 2 (Cơ hội chọn cuối cùng!):</span></div>
            <div id="cb-quiz-feedback-text" class="text-base sm:text-lg">${state.feedbackTextHtml}</div>
          </div>`;
      } else if (state.feedbackMode === 'correct') {
        feedbackHtml = `
          <div class="p-3.5 rounded-xl border-2 border-emerald-400 bg-emerald-500/20 text-emerald-100 flex flex-wrap items-center justify-between gap-2 chalk-line-reveal">
            <div>
              <div id="cb-quiz-feedback-text" class="font-black text-emerald-300 text-lg">🌟 ${state.feedbackTextHtml}</div>
              <div class="text-sm text-emerald-100/90 mt-0.5">Đáp án chuẩn: <b>${q.correct}</b></div>
            </div>
            <button type="button" onclick="window.cbAdvanceNextQuiz()" class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer transition shadow">
              ${state.quizIndex + 1 < sec.quizQuestions.length ? 'Câu tiếp theo ▶' : 'Hoàn thành Mục ' + sec.sectionNumber + ' ▶'}
            </button>
          </div>`;
      } else if (state.feedbackMode === 'explain_fail3') {
        feedbackHtml = `
          <div class="p-3.5 rounded-xl border-2 border-amber-300 bg-slate-950/75 text-slate-100 space-y-2 chalk-line-reveal">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-black text-amber-300 text-base">📌 Đáp án đúng là ${q.correct} • Thầy giải thích từng bước:</span>
              <button type="button" onclick="window.cbAdvanceNextQuiz()" class="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer transition">
                ${state.quizIndex + 1 < sec.quizQuestions.length ? 'Câu tiếp theo ▶' : 'Tổng kết Mục ' + sec.sectionNumber + ' ▶'}
              </button>
            </div>
            <div id="cb-quiz-feedback-text" class="text-base sm:text-lg text-[#f8fafc] leading-relaxed">${state.feedbackTextHtml}</div>
          </div>`;
      }

      board.innerHTML = `
        <div class="space-y-3.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/50">
              GIAI ĐOẠN 3 • TRẮC NGHIỆM THÔNG MINH (${state.quizIndex + 1}/${sec.quizQuestions.length})
            </span>
            <span class="text-xs font-bold px-2.5 py-0.5 rounded-full ${state.attemptCount === 0 ? 'bg-slate-900 text-amber-300 border border-slate-700' : 'bg-rose-950 text-amber-200 border border-rose-700'}">
              ${state.questionSolved ? 'Đã hoàn thành câu này' : `Số lượt chọn còn lại: ${attemptsLeft}/3`}
            </span>
          </div>

          <div class="p-4 rounded-xl bg-slate-950/40 border border-emerald-700/60 text-lg sm:text-xl leading-relaxed text-[#f8fafc]">
            <span class="chalk-yellow">Câu ${state.quizIndex + 1}:</span> <span id="cb-quiz-question-text">${q.questionHtml}</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            ${optionsHtml}
          </div>

          ${feedbackHtml}
        </div>
      `;
      renderMathInContainer(board);
      return;
    }

    // ---------------- GIAI ĐOẠN 4: TỔNG KẾT & CHUYỂN MỤC 2 ----------------
    if (state.stage === 'SECTION_COMPLETE') {
      const totalQ = sec.quizQuestions.length;
      const firstTry = state.quizResults.filter((r) => r && r.correctFirstTry).length;
      const solvedCount = state.quizResults.filter((r) => r && r.passed).length;
      const hasNextSection = state.sectionIndex + 1 < state.lesson.sections.length;
      const nextSec = hasNextSection ? state.lesson.sections[state.sectionIndex + 1] : null;
      const summaryNoteHtml = (sec.stickyNote && Array.isArray(sec.stickyNote.lines) && sec.stickyNote.lines.length)
        ? `
          <div id="cb-section-summary-note" class="chalk-pink-note p-4 sm:p-5 space-y-2.5 text-sm sm:text-[15.5px] leading-relaxed">
            <div class="chalk-pink-title font-black text-base sm:text-lg pb-1.5 mb-1 flex items-center gap-2">
              <span>${sec.stickyNote.title}</span>
            </div>
            <div class="space-y-2 text-slate-100">
              ${sec.stickyNote.lines.map((ln) => `<div>${ln}</div>`).join('')}
            </div>
          </div>
        `
        : '';

      board.innerHTML = `
        <div class="space-y-4 pb-2">
          <span class="inline-block px-3 py-0.5 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300 border border-amber-400/50">
            GIAI ĐOẠN 4 • TỔNG KẾT MỤC ${sec.sectionNumber}
          </span>

          <div class="p-4 sm:p-5 rounded-2xl border-2 border-amber-300 bg-amber-400/10 space-y-3">
            <h4 class="chalk-yellow text-xl sm:text-2xl">🎉 Chúc mừng em đã hoàn thành ${sec.sectionTitle}!</h4>
            <div class="flex flex-wrap gap-2.5 text-sm sm:text-base">
              <span class="px-3 py-1 rounded-xl bg-emerald-950 border border-emerald-500 text-emerald-300 font-bold">
                ✅ Đạt trắc nghiệm: ${solvedCount}/${totalQ} câu
              </span>
              <span class="px-3 py-1 rounded-xl bg-amber-950/70 border border-amber-400 text-amber-200 font-bold">
                ⭐ Đúng ngay lần đầu: ${firstTry}/${totalQ} câu
              </span>
            </div>
            ${hasNextSection ? `
              <p id="cb-complete-summary-text" class="text-base sm:text-lg text-[#f8fafc] pt-1">
                Thầy trò mình cùng tiếp tục sang <span class="chalk-yellow">${nextSec.sectionTitle}</span> nhé!
              </p>
              <div class="flex flex-wrap items-center gap-3 pt-1">
                <button type="button" onclick="window.cbGoToNextSection()" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black text-base shadow-lg cursor-pointer transition active:scale-95">
                  Tiếp tục sang Mục ${nextSec.sectionNumber} ▶ ${state.countdownSeconds > 0 ? `(${state.countdownSeconds}s)` : ''}
                </button>
                ${state.countdownTimerId ? `<button type="button" onclick="window.cbCancelAutoAdvance()" class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold border border-slate-700 cursor-pointer">Giữ lại xem thêm</button>` : ''}
              </div>
            ` : `
              <p id="cb-complete-summary-text" class="text-base sm:text-lg text-emerald-200 pt-1">
                Em đã chinh phục trọn vẹn cả 2 mục của <b>${state.lesson.lessonTitle}</b>! Các bài tập thực hành đã được mở khóa sẵn sàng.
              </p>
              <div class="flex flex-wrap items-center gap-2.5 pt-1">
                <button type="button" onclick="window.cbGoToPhieu24()" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-base shadow-lg cursor-pointer transition">
                  Làm Phiếu 24 ý Đúng/Sai ngay →
                </button>
                <button type="button" onclick="window.cbSwitchSection(0)" class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-sm border border-slate-700 cursor-pointer">
                  ↺ Học lại từ Mục 1
                </button>
              </div>
            `}
          </div>

          ${summaryNoteHtml}
        </div>
      `;
      renderMathInContainer(board);
    }
  }

  // =========================================================================
  // 5. CHUYỂN TRẠNG THÁI & ĐIỀU KHIỂN LUỒNG GIẢNG DẠY THEO TỪNG CỤM CÂU
  // =========================================================================
  function getStepSegmentVoices(step) {
    if (!step || !Array.isArray(step.lines) || !step.lines.length) return [];
    if (Array.isArray(step.lineVoices) && step.lineVoices.length === step.lines.length) {
      return step.lineVoices;
    }
    if (Array.isArray(step.segments) && step.segments.length === step.lines.length) {
      return step.segments.map((sg) => (sg && sg.voice) ? sg.voice : '');
    }
    const total = step.lines.length;
    const rawVoice = String(step.voiceText || '').trim();
    if (!rawVoice) {
      return step.lines.map((ln) => String(ln || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    }
    const sentences = rawVoice.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
    if (sentences.length <= 1 || total === 1) {
      const out = new Array(total).fill('');
      out[0] = rawVoice;
      return out;
    }
    const buckets = Array.from({ length: total }, () => []);
    for (let i = 0; i < sentences.length; i++) {
      const targetIdx = Math.min(total - 1, Math.floor((i * total) / sentences.length));
      buckets[targetIdx].push(sentences[i]);
    }
    return buckets.map((b, i) => b.join(' ').trim() || String(step.lines[i] || '').replace(/<[^>]+>/g, ' ').trim());
  }

  function playLectureSegment(idx, segIdx) {
    const sec = getCurrentSection();
    if (!sec || !state.isOpen || !state.isPlaying || state.stage !== 'LECTURE' || state.stepIndex !== idx) return;
    const step = sec.lectureSteps[idx];
    if (!step) return;

    const totalSegments = (step.lines && step.lines.length) ? step.lines.length : 1;
    if (segIdx >= totalSegments) {
      startLectureStep(idx + 1, true);
      return;
    }

    state.segmentIndex = segIdx;
    state.revealedLines = segIdx + 1;
    const preparedTarget = renderChalkboardLinesOnly({ prepareTypingForLast: true });

    const segVoices = getStepSegmentVoices(step);
    const voicePiece = segVoices[segIdx] || '';

    // Tải trước âm thanh của câu hoặc bước tiếp theo để chuyển cảnh không bị khựng chờ mạng
    if (root.VietnameseTTS && typeof root.VietnameseTTS.prefetch === 'function' && !state.isMuted) {
      let nextVoiceToWarm = '';
      if (segIdx + 1 < totalSegments) {
        nextVoiceToWarm = segVoices[segIdx + 1] || '';
      } else if (idx + 1 < sec.lectureSteps.length) {
        const nextStepVoices = getStepSegmentVoices(sec.lectureSteps[idx + 1]);
        nextVoiceToWarm = nextStepVoices[0] || '';
      } else if (sec.askPrompt && sec.askPrompt.voiceText) {
        nextVoiceToWarm = sec.askPrompt.voiceText;
      }
      if (nextVoiceToWarm) {
        try { root.VietnameseTTS.prefetch(nextVoiceToWarm, { alreadyVietnameseSpeech: true, gender: 'male' }); } catch (e) {}
      }
    }

    if (!voicePiece) {
      if (preparedTarget && preparedTarget.el) revealFullElement(preparedTarget.el);
      const tid = setTimeout(() => {
        if (!state.isOpen || !state.isPlaying || state.stage !== 'LECTURE' || state.stepIndex !== idx) return;
        playLectureSegment(idx, segIdx + 1);
      }, 300);
      state.speechTimers.push(tid);
      return;
    }

    speakTextWithSync(voicePiece, {
      lineCount: 0,
      typingEl: preparedTarget ? preparedTarget.el : null,
      typingUnits: preparedTarget ? preparedTarget.units : null,
      autoAdvanceOnMute: true,
      onDone: () => {
        if (!state.isOpen || !state.isPlaying || state.stage !== 'LECTURE' || state.stepIndex !== idx) return;
        const mySegToken = state.activeSpeechToken;
        if (segIdx + 1 < totalSegments) {
          const tid = setTimeout(() => {
            if (state.activeSpeechToken !== mySegToken || !state.isOpen || !state.isPlaying || state.stage !== 'LECTURE' || state.stepIndex !== idx) return;
            playLectureSegment(idx, segIdx + 1);
          }, INTER_LINE_PAUSE_MS);
          state.speechTimers.push(tid);
        } else {
          const tid = setTimeout(() => {
            if (state.activeSpeechToken !== mySegToken || !state.isOpen || !state.isPlaying || state.stage !== 'LECTURE' || state.stepIndex !== idx) return;
            startLectureStep(idx + 1, true);
          }, INTER_STEP_PAUSE_MS);
          state.speechTimers.push(tid);
        }
      }
    });
  }

  function startLectureStep(idx, autoSpeak, startSegIdx) {
    const sec = getCurrentSection();
    if (!sec) return;
    stopAllAudio();

    if (idx < 0) idx = 0;
    if (idx >= sec.lectureSteps.length) {
      enterAskPauseStage(true);
      return;
    }

    state.stage = 'LECTURE';
    state.stepIndex = idx;
    const step = sec.lectureSteps[idx];
    const totalLines = (step.lines && step.lines.length) ? step.lines.length : 1;
    const clampedSeg = Math.max(0, Math.min(totalLines - 1, typeof startSegIdx === 'number' ? startSegIdx : 0));

    state.segmentIndex = autoSpeak ? clampedSeg : totalLines - 1;
    state.revealedLines = autoSpeak ? clampedSeg : totalLines;
    state.isPlaying = Boolean(autoSpeak);

    renderMainStage();

    if (autoSpeak) {
      playLectureSegment(idx, clampedSeg);
    }
  }

  function enterAskPauseStage(speakPrompt) {
    const sec = getCurrentSection();
    if (!sec) return;
    stopAllAudio();

    state.stage = 'ASK_PAUSE';
    state.isPlaying = false;
    state.askDrawerOpen = false;
    state.askAnswerHtml = '';
    state.askAnswerVoiceText = '';

    renderMainStage();

    if (speakPrompt && sec.askPrompt?.voiceText) {
      speakTextWithSync(sec.askPrompt.voiceText, {
        typingEl: doc ? doc.getElementById('cb-ask-prompt-text') : null,
        keepBoxVisible: true,
        autoAdvanceOnMute: false
      });
    }
  }

  function enterQuizQuestion(qIdx) {
    const sec = getCurrentSection();
    if (!sec) return;
    stopAllAudio();

    if (qIdx >= sec.quizQuestions.length) {
      enterSectionCompleteStage();
      return;
    }

    state.stage = 'QUIZ';
    state.isPlaying = false;
    state.quizIndex = qIdx;
    state.attemptCount = 0;
    state.eliminatedOptions = [];
    state.questionSolved = false;
    state.feedbackMode = null;
    state.feedbackTextHtml = '';
    state.feedbackVoiceText = '';

    renderMainStage();

    const q = sec.quizQuestions[qIdx];
    if (q && q.voiceQuestion) {
      speakTextWithSync(q.voiceQuestion, {
        typingEl: doc ? doc.getElementById('cb-quiz-question-text') : null,
        keepBoxVisible: true,
        autoAdvanceOnMute: false
      });
    }
  }

  function selectQuizOption(label) {
    const sec = getCurrentSection();
    if (!sec || state.stage !== 'QUIZ' || state.questionSolved) return;
    const q = sec.quizQuestions[state.quizIndex];
    if (!q || state.eliminatedOptions.includes(label)) return;

    stopAllAudio();

    // CHỌN ĐÚNG
    if (label === q.correct) {
      const attemptNum = state.attemptCount + 1;
      const praiseText = pickRandomPraise(attemptNum);
      state.questionSolved = true;
      state.feedbackMode = 'correct';
      state.feedbackTextHtml = praiseText;
      state.feedbackVoiceText = praiseText;
      state.quizResults[state.quizIndex] = {
        attempts: attemptNum,
        correctFirstTry: attemptNum === 1,
        passed: true
      };

      renderMainStage();
      speakTextWithSync(praiseText, {
        typingEl: doc ? doc.getElementById('cb-quiz-feedback-text') : null,
        keepBoxVisible: true,
        onDone: () => {
          if (state.isOpen && state.stage === 'QUIZ' && state.questionSolved) {
            state.quizAutoAdvanceTimer = setTimeout(() => {
              if (state.isOpen && state.stage === 'QUIZ') {
                enterQuizQuestion(state.quizIndex + 1);
              }
            }, QUIZ_ADVANCE_PAUSE_MS);
          }
        }
      });
      return;
    }

    // CHỌN SAI
    state.eliminatedOptions = [...state.eliminatedOptions, label];
    state.attemptCount++;

    if (state.attemptCount === 1) {
      state.feedbackMode = 'hint1';
      state.feedbackTextHtml = q.hint1Html;
      state.feedbackVoiceText = q.hint1Voice || q.hint1Html;
      renderMainStage();
      speakTextWithSync(state.feedbackVoiceText, {
        typingEl: doc ? doc.getElementById('cb-quiz-feedback-text') : null,
        keepBoxVisible: true,
        autoAdvanceOnMute: false
      });
    } else if (state.attemptCount === 2) {
      state.feedbackMode = 'hint2';
      state.feedbackTextHtml = q.hint2Html;
      state.feedbackVoiceText = q.hint2Voice || q.hint2Html;
      renderMainStage();
      speakTextWithSync(state.feedbackVoiceText, {
        typingEl: doc ? doc.getElementById('cb-quiz-feedback-text') : null,
        keepBoxVisible: true,
        autoAdvanceOnMute: false
      });
    } else {
      // Sai lần 3 -> Chốt đáp án đúng & giải thích chi tiết từng bước
      state.questionSolved = true;
      state.feedbackMode = 'explain_fail3';
      state.feedbackTextHtml = q.explanationHtml;
      state.feedbackVoiceText = q.explanationVoice || q.explanationHtml;
      state.quizResults[state.quizIndex] = {
        attempts: 3,
        correctFirstTry: false,
        passed: false
      };
      renderMainStage();
      speakTextWithSync(state.feedbackVoiceText, {
        typingEl: doc ? doc.getElementById('cb-quiz-feedback-text') : null,
        keepBoxVisible: true,
        autoAdvanceOnMute: false
      });
    }
  }

  function startNextSectionCountdown() {
    if (!state.isOpen || state.stage !== 'SECTION_COMPLETE') return;
    const hasNextSection = state.sectionIndex + 1 < (state.lesson?.sections?.length || 0);
    if (!hasNextSection || state.countdownTimerId) return;

    state.countdownSeconds = 1;
    state.countdownTimerId = setTimeout(() => {
      state.countdownTimerId = null;
      state.countdownSeconds = 0;
      if (!state.isOpen || state.stage !== 'SECTION_COMPLETE') return;
      goToSection(state.sectionIndex + 1);
    }, SECTION_ADVANCE_PAUSE_MS);
  }

  function enterSectionCompleteStage() {
    const sec = getCurrentSection();
    if (!sec) return;
    stopAllAudio();

    state.stage = 'SECTION_COMPLETE';
    state.isPlaying = false;

    // Mở khóa tiến trình bài học trên platform chính
    if (typeof root.markLessonVideoCompleted === 'function') {
      try { root.markLessonVideoCompleted(sec.sectionNumber); } catch (e) {}
    }
    if (typeof root.markModalVideoCompleted === 'function') {
      try { root.markModalVideoCompleted(sec.sectionNumber); } catch (e) {}
    }

    const totalQ = sec.quizQuestions.length;
    const solvedCount = state.quizResults.filter((r) => r && r.passed).length;
    const hasNextSection = state.sectionIndex + 1 < state.lesson.sections.length;
    state.countdownSeconds = 0;

    renderMainStage();

    const nextSec = hasNextSection ? state.lesson.sections[state.sectionIndex + 1] : null;
    const msg = hasNextSection
      ? `Chúc mừng em đã hoàn thành ${sec.sectionTitle}, đạt ${solvedCount} trên ${totalQ} câu trắc nghiệm! Bây giờ thầy trò mình cùng chuyển sang ${nextSec.sectionTitle} nhé.`
      : `Xuất sắc! Em đã chinh phục trọn vẹn cả ${state.lesson.sections.length} mục của ${state.lesson.lessonTitle}, đạt ${solvedCount} trên ${totalQ} câu trắc nghiệm Mục ${sec.sectionNumber}. Hãy bấm nút Làm Phiếu 24 ý Đúng Sai ngay để luyện tập nhé!`;

    state.completionSummaryVoiceText = msg;

    speakTextWithSync(msg, {
      typingEl: doc ? doc.getElementById('cb-complete-summary-text') : null,
      keepBoxVisible: true,
      autoAdvanceOnMute: true,
      keepCountdown: true,
      onDone: () => {
        if (hasNextSection && state.isOpen && state.stage === 'SECTION_COMPLETE') {
          startNextSectionCountdown();
        }
      }
    });
  }

  function goToSection(idx) {
    if (!state.lesson || !state.lesson.sections[idx]) return;
    stopAllAudio();
    state.sectionIndex = idx;
    state.quizResults = [];
    if (root.demoState) {
      root.demoState.sectionIndex = idx;
    }
    startLectureStep(0, true);
  }

  // =========================================================================
  // 6. TƯƠNG TÁC HỎI ĐÁP 0MS & STREAMING GEMINI TRỰC TIẾP TRONG BẢNG XANH
  // =========================================================================
  function askSuggestedQuestion(idx) {
    const sec = getCurrentSection();
    const item = sec?.askPrompt?.suggestedQuestions?.[idx];
    if (!item) return;

    stopAllAudio();
    state.askDrawerOpen = true;
    state.askAnswerVoiceText = item.aVoice || item.aHtml;
    state.askAnswerHtml = `
      <div class="text-xs font-bold text-emerald-300">⚡ Phản hồi tức thì (0ms)</div>
      <div class="font-bold text-amber-200">❓ ${item.q}</div>
      <div id="cb-ask-answer-body">${item.aHtml}</div>
    `;
    renderMainStage();
    speakTextWithSync(state.askAnswerVoiceText, {
      typingEl: doc ? doc.getElementById('cb-ask-answer-body') : null,
      keepBoxVisible: true,
      autoAdvanceOnMute: false
    });
  }

  async function submitCustomAskQuestion(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const input = doc.getElementById('cb-ask-input');
    const qText = input ? input.value.trim() : '';
    if (!qText) return;
    if (input) input.value = '';

    stopAllAudio();
    const sec = getCurrentSection();
    state.askDrawerOpen = true;
    state.askAnswerVoiceText = '';
    state.askAnswerHtml = `<div class="text-xs font-bold text-emerald-300">❓ ${qText}</div><div id="cb-live-answer" class="pt-1 text-slate-200">Đang tìm câu trả lời siêu tốc...</div>`;
    renderMainStage();

    const liveBox = doc.getElementById('cb-live-answer');
    const secNum = sec ? sec.sectionNumber : 1;
    const lessonName = state.lesson?.lessonTitle || '';

    // 1. Check 0ms localStorage Cache
    if (typeof root.getCachedAiResponse === 'function') {
      const cached = root.getCachedAiResponse(lessonName, secNum, qText);
      if (cached) {
        state.askAnswerVoiceText = cached;
        state.askAnswerHtml = `<div class="text-xs font-bold text-emerald-300">⚡ 0ms • Từ bộ nhớ đệm</div><div class="font-bold text-amber-200">❓ ${qText}</div><div id="cb-ask-answer-body">${typeof root.parseMarkdownWithMath === 'function' ? root.parseMarkdownWithMath(cached) : cached}</div>`;
        renderMainStage();
        speakTextWithSync(cached, { typingEl: doc ? doc.getElementById('cb-ask-answer-body') : null, keepBoxVisible: true, autoAdvanceOnMute: false });
        return;
      }
    }

    // 2. Check 0ms Local Pedagogical Q&A
    if (typeof root.isPrestoredSuggestedQuestion === 'function' && root.isPrestoredSuggestedQuestion(qText) && typeof root.getLocalPedagogicalAnswer === 'function') {
      const sName = root.studentInfo?.name || 'em';
      const localAns = root.getLocalPedagogicalAnswer(qText, sName, sec, null);
      state.askAnswerVoiceText = localAns.contentHtml;
      state.askAnswerHtml = `<div class="text-xs font-bold text-emerald-300">⚡ Phản hồi tức thì (0ms)</div><div class="font-bold text-amber-200">❓ ${localAns.title}</div><div id="cb-ask-answer-body">${localAns.contentHtml}</div>`;
      renderMainStage();
      speakTextWithSync(localAns.contentHtml, { typingEl: doc ? doc.getElementById('cb-ask-answer-body') : null, keepBoxVisible: true, autoAdvanceOnMute: false });
      return;
    }

    // 3. Call Gemini Streaming SSE trực tiếp nếu có API Key
    const apiKey = typeof root.getActiveGeminiApiKey === 'function' ? root.getActiveGeminiApiKey() : '';
    if (apiKey && typeof root.fetchGeminiSSEStream === 'function') {
      const activeModel = typeof root.normalizeSelectedModel === 'function' ? root.normalizeSelectedModel(root.selectedModel) : 'gemini-2.5-flash';
      const prompt = typeof root.getSystemPrompt === 'function'
        ? root.getSystemPrompt(root.studentInfo || { name: 'em', class: '12A1', lesson: lessonName }, sec, null, false)
        : `Trả lời ngắn gọn câu hỏi Toán 12 ${sec?.sectionTitle || ''} trong 2-4 câu bằng LaTeX ($...$).`;
      const payload = {
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [{ role: 'user', parts: [{ text: qText }] }],
        generationConfig: typeof root.buildFastGenerationConfig === 'function'
          ? root.buildFastGenerationConfig(activeModel, qText)
          : { temperature: 0.3, maxOutputTokens: 400 }
      };

      try {
        let res = await root.fetchGeminiSSEStream(apiKey, activeModel, payload, (_, full) => {
          if (liveBox && typeof root.parseMarkdownWithMath === 'function') {
            liveBox.innerHTML = root.parseMarkdownWithMath(full);
            renderMathInContainer(liveBox);
          }
        });
        if (!res.ok && (res.status === 429 || res.status === 403) && typeof root.rotateServerVipKey === 'function') {
          const nextK = root.rotateServerVipKey(apiKey, res.status);
          if (nextK) {
            res = await root.fetchGeminiSSEStream(nextK, activeModel, payload, (_, full) => {
              if (liveBox && typeof root.parseMarkdownWithMath === 'function') {
                liveBox.innerHTML = root.parseMarkdownWithMath(full);
                renderMathInContainer(liveBox);
              }
            });
          }
        }
        if (res.ok && res.fullText) {
          if (typeof root.setCachedAiResponse === 'function') {
            root.setCachedAiResponse(lessonName, secNum, qText, res.fullText);
          }
          const rendered = typeof root.parseMarkdownWithMath === 'function' ? root.parseMarkdownWithMath(res.fullText) : res.fullText;
          state.askAnswerVoiceText = res.fullText;
          state.askAnswerHtml = `<div class="font-bold text-amber-200">❓ ${qText}</div><div id="cb-ask-answer-body">${rendered}</div>`;
          renderMainStage();
          speakTextWithSync(res.fullText, { typingEl: doc ? doc.getElementById('cb-ask-answer-body') : null, keepBoxVisible: true, autoAdvanceOnMute: false });
          return;
        }
      } catch (err) {
        console.warn('Chalkboard Gemini streaming fallback:', err);
      }
    }

    // 4. Local offline fallback
    if (typeof root.getLocalPedagogicalAnswer === 'function') {
      const localAns = root.getLocalPedagogicalAnswer(qText, root.studentInfo?.name || 'em', sec, null);
      state.askAnswerVoiceText = localAns.contentHtml;
      state.askAnswerHtml = `<div class="font-bold text-amber-200">❓ ${localAns.title}</div><div id="cb-ask-answer-body">${localAns.contentHtml}</div>`;
      renderMainStage();
      speakTextWithSync(localAns.contentHtml, { typingEl: doc ? doc.getElementById('cb-ask-answer-body') : null, keepBoxVisible: true, autoAdvanceOnMute: false });
    }
  }

  // =========================================================================
  // 7. PUBLIC API & RESOLVER CHO DỮ LIỆU CHALKBOARD
  // =========================================================================
  function resolveChalkboardLessonAndSection(secKeyOrLesson) {
    const registry = root.INTERACTIVE_CHALKBOARD_LESSONS || {};
    const k = String(secKeyOrLesson || '').trim().toLowerCase();

    if (k && registry[k]) {
      const lesson = registry[k];
      let secIdx = 0;
      if (k.includes('muc2') || k === '2') secIdx = Math.min(1, lesson.sections.length - 1);
      return { lesson, secIdx };
    }

    // Nếu secKey chỉ định tường minh một bài/chuyên đề khác không nằm trong registry -> nhường cho player chuẩn
    if (k && /^(g10_|g11_|bai(?!1\b)\d+|ontap)/.test(k)) {
      return null;
    }

    // Kiểm tra theo activeLesson / studentInfo
    const al = root.activeLesson;
    const lessonTitle = String(al?.lessonTitle || root.studentInfo?.lesson || '').toLowerCase();
    const gradeStr = String(al?.grade || root.studentInfo?.grade || '');
    const isGrade12 = !(gradeStr.includes('10') || gradeStr.includes('11'));

    if (isGrade12 && (lessonTitle.includes('bài 1:') || lessonTitle.includes('tính đơn điệu') || k === 'bai1' || k === 'muc1' || k === 'muc2' || k === 'toan12_bai1')) {
      const lesson = registry['toan12_bai1'];
      if (lesson) {
        let secIdx = (typeof root.demoState?.sectionIndex === 'number') ? root.demoState.sectionIndex : 0;
        if (k.includes('muc2') || k === '2') secIdx = 1;
        else if (k.includes('muc1') || k === '1') secIdx = 0;
        secIdx = Math.max(0, Math.min(secIdx, lesson.sections.length - 1));
        return { lesson, secIdx };
      }
    }
    return null;
  }

  function openInteractiveChalkboard(secKeyOrLesson) {
    const resolved = resolveChalkboardLessonAndSection(secKeyOrLesson);
    if (!resolved) return false;

    const modal = ensureChalkboardModalDOM();
    if (!modal) return false;

    stopAllAudio();
    preloadTeacherImages();

    state.lesson = resolved.lesson;
    state.lessonKey = resolved.lesson.lessonKey;
    state.sectionIndex = resolved.secIdx;
    state.quizResults = [];
    state.missingVoiceMessage = '';
    state.voiceGender = 'male';
    if (root.VietnameseTTS && typeof root.VietnameseTTS.setGender === 'function') {
      root.VietnameseTTS.setGender('male');
    }
    if (root.VietnameseTTS && typeof root.VietnameseTTS.getState === 'function') {
      root.VietnameseTTS.setMuted(state.isMuted);
      root.VietnameseTTS.setRate(state.speed);
    }
    state.isOpen = true;
    updateVoiceToastUI();

    modal.classList.remove('hidden');
    modal.classList.add('flex');

    startLectureStep(0, true);
    return true;
  }

  function closeInteractiveChalkboard() {
    state.isOpen = false;
    state.isPlaying = false;
    stopAllAudio();

    if (doc.fullscreenElement && doc.exitFullscreen) {
      try { doc.exitFullscreen(); } catch (e) {}
    }
    state.isFullscreen = false;
    const shellEl = doc.getElementById('cb-player-shell');
    if (shellEl) shellEl.classList.remove('cb-is-fullscreen');

    const modal = doc.getElementById('modal-chalkboard-lecture');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function replayCurrentStageAudio() {
    const sec = getCurrentSection();
    if (!sec || !state.isOpen) return;
    if (state.stage === 'LECTURE') {
      startLectureStep(state.stepIndex, true, state.segmentIndex);
    } else if (state.stage === 'ASK_PAUSE') {
      if (state.askDrawerOpen && state.askAnswerVoiceText) {
        speakTextWithSync(state.askAnswerVoiceText, { typingEl: doc ? doc.getElementById('cb-ask-answer-body') : null, keepBoxVisible: true, autoAdvanceOnMute: false });
      } else {
        enterAskPauseStage(true);
      }
    } else if (state.stage === 'QUIZ') {
      if (state.feedbackVoiceText) {
        speakTextWithSync(state.feedbackVoiceText, { typingEl: doc ? doc.getElementById('cb-quiz-feedback-text') : null, keepBoxVisible: true, autoAdvanceOnMute: false });
      } else {
        const q = sec.quizQuestions[state.quizIndex];
        if (q && q.voiceQuestion) speakTextWithSync(q.voiceQuestion, { typingEl: doc ? doc.getElementById('cb-quiz-question-text') : null, keepBoxVisible: true, autoAdvanceOnMute: false });
      }
    } else if (state.stage === 'SECTION_COMPLETE' && state.completionSummaryVoiceText) {
      speakTextWithSync(state.completionSummaryVoiceText, { typingEl: doc ? doc.getElementById('cb-complete-summary-text') : null, keepBoxVisible: true, autoAdvanceOnMute: false, keepCountdown: true });
    } else if (root.VietnameseTTS && typeof root.VietnameseTTS.retryLast === 'function') {
      root.VietnameseTTS.retryLast();
    }
  }

  // Binding các handler điều khiển lên window
  root.openInteractiveChalkboard = openInteractiveChalkboard;
  root.closeInteractiveChalkboard = closeInteractiveChalkboard;
  root.resolveChalkboardLessonAndSection = resolveChalkboardLessonAndSection;
  root.cbGetState = () => state;
  root.cbStopAllAudio = stopAllAudio;

  root.cbGoToPhieu24 = function () {
    const targetTitle = state.lesson?.lessonTitle || '';
    const targetGrade = state.lesson?.grade || '12';
    closeInteractiveChalkboard();
    if (typeof root.goToPhieu24FromChalkboard === 'function') {
      root.goToPhieu24FromChalkboard(targetTitle, targetGrade);
      return;
    }
    if (typeof root.closeSgkLessonSelectorModal === 'function') {
      try { root.closeSgkLessonSelectorModal(); } catch (e) {}
    }
    if (typeof root.switchStudyTab === 'function') {
      root.switchStudyTab('tf');
    }
  };

  root.cbSwitchSection = function (idx) {
    stopAllAudio();
    goToSection(idx);
  };
  root.cbJumpToLectureStep = function (idx) {
    stopAllAudio();
    startLectureStep(idx, true);
  };
  root.cbJumpToAskPause = function () {
    stopAllAudio();
    enterAskPauseStage(true);
  };
  root.cbJumpToQuiz = function (qIdx) {
    stopAllAudio();
    enterQuizQuestion(qIdx || 0);
  };
  root.cbRevealAllLinesAndNext = function () {
    const sec = getCurrentSection();
    if (!sec) return;
    const step = sec.lectureSteps[state.stepIndex];
    if (step && (state.revealedLines < step.lines.length || state.isTypingLine)) {
      stopAllAudio();
      state.isPlaying = false;
      state.revealedLines = step.lines.length;
      renderChalkboardLinesOnly();
      const linesWrap = doc ? doc.getElementById('cb-lecture-lines') : null;
      if (linesWrap) revealFullElement(linesWrap);
      updateControlsUI();
      return;
    }
    stopAllAudio();
    startLectureStep(state.stepIndex + 1, state.isPlaying || !state.isMuted);
  };
  root.cbPrevStep = function () {
    stopAllAudio();
    if (state.stage === 'SECTION_COMPLETE') {
      const sec = getCurrentSection();
      enterQuizQuestion(Math.max(0, (sec?.quizQuestions?.length || 1) - 1));
    } else if (state.stage === 'QUIZ') {
      if (state.quizIndex > 0) enterQuizQuestion(state.quizIndex - 1);
      else enterAskPauseStage(true);
    } else if (state.stage === 'ASK_PAUSE') {
      const sec = getCurrentSection();
      startLectureStep(Math.max(0, (sec?.lectureSteps?.length || 1) - 1), state.isPlaying || !state.isMuted);
    } else if (state.stepIndex > 0) {
      startLectureStep(state.stepIndex - 1, state.isPlaying || !state.isMuted);
    } else if (state.sectionIndex > 0) {
      goToSection(state.sectionIndex - 1);
    }
  };
  root.cbNextStep = function () {
    stopAllAudio();
    if (state.stage === 'LECTURE') {
      startLectureStep(state.stepIndex + 1, state.isPlaying || !state.isMuted);
    } else if (state.stage === 'ASK_PAUSE') {
      enterQuizQuestion(0);
    } else if (state.stage === 'QUIZ') {
      enterQuizQuestion(state.quizIndex + 1);
    } else if (state.stage === 'SECTION_COMPLETE') {
      if (state.sectionIndex + 1 < (state.lesson?.sections?.length || 0)) {
        goToSection(state.sectionIndex + 1);
      }
    }
  };
  root.cbTogglePlay = function () {
    const sec = getCurrentSection();
    if (!sec) return;
    if (state.isSpeaking || (state.stage === 'LECTURE' && state.isPlaying)) {
      state.isPlaying = false;
      stopAllAudio({ keepCountdown: true });
      updateControlsUI();
    } else {
      replayCurrentStageAudio();
    }
  };
  root.cbSetSpeed = function (spd) {
    state.speed = parseFloat(spd) || DEFAULT_SPEED;
    if (root.VietnameseTTS && typeof root.VietnameseTTS.setRate === 'function') {
      root.VietnameseTTS.setRate(state.speed);
    }
    updateControlsUI();
    if (!state.isMuted && ((state.stage === 'LECTURE' && state.isPlaying) || state.isSpeaking)) {
      replayCurrentStageAudio();
    }
  };
  root.cbSetVoiceGender = function () {
    // Khoa cung giong Nam duy nhat
    state.voiceGender = 'male';
    state.missingVoiceMessage = '';
    if (root.VietnameseTTS && typeof root.VietnameseTTS.setGender === 'function') {
      root.VietnameseTTS.setGender('male');
    }
    updateControlsUI();
    updateTeacherAvatarSpeakingUI();
  };
  root.cbRetryAudio = function () {
    state.missingVoiceMessage = '';
    updateVoiceToastUI();
    if (root.VietnameseTTS && typeof root.VietnameseTTS.resetProviderHints === 'function') {
      root.VietnameseTTS.resetProviderHints();
    }
    if (!state.isOpen) return;
    if (state.isMuted) {
      state.isMuted = false;
      if (root.VietnameseTTS && typeof root.VietnameseTTS.setMuted === 'function') {
        root.VietnameseTTS.setMuted(false);
      }
      updateControlsUI();
    }
    replayCurrentStageAudio();
  };
  root.cbDismissVoiceToast = function () {
    state.missingVoiceMessage = '';
    updateVoiceToastUI();
  };
  root.cbToggleMute = function () {
    state.isMuted = !state.isMuted;
    if (root.VietnameseTTS && typeof root.VietnameseTTS.setMuted === 'function') {
      root.VietnameseTTS.setMuted(state.isMuted);
    }
    if (state.isMuted) {
      state.isPlaying = false;
      stopAllAudio({ keepCountdown: true });
    } else if (state.stage === 'LECTURE' && state.isPlaying) {
      replayCurrentStageAudio();
    }
    updateControlsUI();
  };
  root.cbToggleFullscreen = function () {
    const shell = doc.getElementById('cb-player-shell') || doc.getElementById('modal-chalkboard-lecture');
    if (!shell) return;
    if (!doc.fullscreenElement) {
      if (shell.requestFullscreen) shell.requestFullscreen().catch(() => {});
    } else {
      if (doc.exitFullscreen) doc.exitFullscreen().catch(() => {});
    }
  };
  if (doc) {
    doc.addEventListener('fullscreenchange', function () {
      const shell = doc.getElementById('cb-player-shell');
      const icon = doc.getElementById('cb-fs-icon');
      const text = doc.getElementById('cb-fs-text');
      const isFull = Boolean(doc.fullscreenElement && shell && doc.fullscreenElement === shell);
      state.isFullscreen = isFull;
      if (shell) {
        shell.classList.toggle('cb-is-fullscreen', isFull);
        shell.classList.toggle('max-w-6xl', !isFull);
        shell.classList.toggle('h-[96vh]', !isFull);
        shell.classList.toggle('sm:h-[94vh]', !isFull);
        shell.classList.toggle('rounded-2xl', !isFull);
        shell.classList.toggle('w-screen', isFull);
        shell.classList.toggle('h-screen', isFull);
        shell.classList.toggle('rounded-none', isFull);
      }
      if (icon) icon.className = isFull ? 'fa-solid fa-compress' : 'fa-solid fa-expand';
      if (text) text.textContent = isFull ? 'Thu nhỏ' : 'Toàn màn hình';
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.isOpen && !doc.fullscreenElement) {
        closeInteractiveChalkboard();
      }
    });
  }
  root.cbOpenAskDrawer = function () {
    state.askDrawerOpen = true;
    renderMainStage();
    setTimeout(() => {
      const inp = doc.getElementById('cb-ask-input');
      if (inp) inp.focus();
    }, 50);
  };
  root.cbAskSuggested = askSuggestedQuestion;
  root.cbSubmitCustomQuestion = submitCustomAskQuestion;
  root.cbSelectQuizOption = selectQuizOption;
  root.cbAdvanceNextQuiz = function () {
    enterQuizQuestion(state.quizIndex + 1);
  };
  root.cbGoToNextSection = function () {
    goToSection(state.sectionIndex + 1);
  };
  root.cbCancelAutoAdvance = function () {
    if (state.countdownTimerId) {
      clearTimeout(state.countdownTimerId);
      clearInterval(state.countdownTimerId);
      state.countdownTimerId = null;
    }
    state.countdownSeconds = 0;
    renderMainStage();
  };
})(typeof window !== 'undefined' ? window : globalThis, typeof document !== 'undefined' ? document : null);
