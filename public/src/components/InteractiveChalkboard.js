/**
 * HỆ THỐNG BÀI GIẢNG BẢNG XANH TƯƠNG TÁC THÔNG MINH
 * (Interactive Chalkboard & Socratic Quiz Engine)
 *
 * Hỗ trợ:
 * - Bảng xanh (#1a3c2f), phấn vàng (#fde047), phấn trắng (#f8fafc), hộp ghi chú phấn hồng (#f472b6)
 * - Font viết tay Patrick Hand / Mali + KaTeX sắc nét
 * - Nhân vật Giáo viên tách nền (cấu hình dễ dàng qua window.TEACHER_AVATAR_URL)
 * - Giọng đọc Web Speech API tiếng Việt (vi-VN) đồng bộ từng dòng viết bảng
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
  // 1. BIẾN CẤU HÌNH AVATAR GIÁO VIÊN (Dễ dàng thay bằng URL ảnh PNG/WebP tách nền)
  // =========================================================================
  const DEFAULT_TEACHER_SVG_URI = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 200" fill="none">
  <!-- Thân áo vest xanh than & sơ mi trắng -->
  <path d="M36 196 C38 154 58 136 90 136 C122 136 142 154 144 196 Z" fill="#1e293b"/>
  <path d="M72 136 L90 174 L108 136 Z" fill="#f8fafc"/>
  <!-- Cà vạt vàng cam -->
  <path d="M86 142 L94 142 L96 170 L90 180 L84 170 Z" fill="#f59e0b"/>
  <!-- Ve áo vest -->
  <path d="M62 138 L78 168 L70 136 Z" fill="#334155"/>
  <path d="M118 138 L102 168 L110 136 Z" fill="#334155"/>
  <!-- Cổ -->
  <rect x="78" y="114" width="24" height="26" rx="10" fill="#fbd3b6"/>
  <!-- Tai -->
  <ellipse cx="52" cy="84" rx="7" ry="11" fill="#f5c09e"/>
  <ellipse cx="128" cy="84" rx="7" ry="11" fill="#f5c09e"/>
  <!-- Khuôn mặt -->
  <path d="M54 74 C54 44 126 44 126 74 C126 106 110 124 90 124 C70 124 54 106 54 74 Z" fill="#fbd3b6"/>
  <!-- Tóc thầy giáo gọn gàng -->
  <path d="M51 74 C49 44 68 24 92 24 C118 24 132 42 129 74 C126 58 115 48 96 47 C76 46 60 56 51 74 Z" fill="#1e293b"/>
  <path d="M72 28 C84 22 104 23 116 32 C100 32 84 34 72 42 Z" fill="#334155" opacity="0.6"/>
  <!-- Lông mày -->
  <path d="M64 68 Q73 63 82 67" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
  <path d="M98 67 Q107 63 116 68" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>
  <!-- Kính cận trí thức -->
  <rect x="61" y="71" width="24" height="17" rx="6" fill="rgba(255,255,255,0.22)" stroke="#0f172a" stroke-width="2.6"/>
  <rect x="95" y="71" width="24" height="17" rx="6" fill="rgba(255,255,255,0.22)" stroke="#0f172a" stroke-width="2.6"/>
  <line x1="85" y1="79" x2="95" y2="79" stroke="#0f172a" stroke-width="2.4"/>
  <!-- Mắt -->
  <circle cx="73" cy="79.5" r="3" fill="#0f172a"/>
  <circle cx="107" cy="79.5" r="3" fill="#0f172a"/>
  <circle cx="74" cy="78.5" r="1" fill="#ffffff"/>
  <circle cx="108" cy="78.5" r="1" fill="#ffffff"/>
  <!-- Nụ cười thân thiện -->
  <path d="M78 101 Q90 110 102 101" stroke="#9f1239" stroke-width="2.8" stroke-linecap="round" fill="none"/>
  <!-- Tay cầm viên phấn vàng đang giảng -->
  <circle cx="34" cy="154" r="10" fill="#fbd3b6"/>
  <rect x="19" y="138" width="18" height="5" rx="2.5" transform="rotate(-32 19 138)" fill="#fde047"/>
</svg>`);

  if (typeof root.TEACHER_AVATAR_URL === 'undefined' || !root.TEACHER_AVATAR_URL) {
    root.TEACHER_AVATAR_URL = DEFAULT_TEACHER_SVG_URI;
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
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes chalkTeacherSpeak {
        0%, 100% { transform: translateY(0) scale(1); }
        50% { transform: translateY(-4px) scale(1.02); }
      }
      @keyframes chalkWaveBar {
        0%, 100% { height: 5px; }
        50% { height: 15px; }
      }
      #modal-chalkboard-lecture {
        font-family: 'Patrick Hand', 'Mali', 'Segoe UI', cursive, sans-serif;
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
      .chalk-line-reveal {
        animation: chalkFadeSlide 0.32s ease-out both;
      }
      .chalk-teacher-speaking {
        animation: chalkTeacherSpeak 0.9s ease-in-out infinite;
      }
      .chalk-wave-bar {
        width: 3px;
        border-radius: 99px;
        background: #4ade80;
        animation: chalkWaveBar 0.65s ease-in-out infinite;
      }
      .chalk-wave-bar:nth-child(2) { animation-delay: 0.15s; }
      .chalk-wave-bar:nth-child(3) { animation-delay: 0.3s; }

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
        border-bottom: 1.5px solid rgba(226, 232, 240, 0.55);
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
      .chalk-dbar-left {
        border-right: 1.5px solid rgba(248, 250, 252, 0.85) !important;
        padding-right: 5px !important;
      }
      .chalk-dbar-right {
        border-left: 1.5px solid rgba(248, 250, 252, 0.85) !important;
        padding-left: 5px !important;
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

  const state = {
    isOpen: false,
    lessonKey: 'toan12_bai1',
    lesson: null,
    sectionIndex: 0,
    stage: 'LECTURE', // 'LECTURE' | 'ASK_PAUSE' | 'QUIZ' | 'SECTION_COMPLETE'
    stepIndex: 0,
    revealedLines: 0,
    isPlaying: false,
    isSpeaking: false,
    isMuted: false,
    speed: 1.0,
    voiceGender: (root.VietnameseTTS && typeof root.VietnameseTTS.getState === 'function')
      ? root.VietnameseTTS.getState().gender
      : 'male',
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
    // Ask pause inline Q&A drawer
    askDrawerOpen: false,
    askAnswerHtml: '',
    askStreamingText: '',
    // Section auto-advance countdown timer
    countdownSeconds: 0,
    countdownTimerId: null,
    speechTimers: [],
    currentUtterance: null,
    activeSpeechToken: 0,
    quizAutoAdvanceTimer: null
  };

  function clearSpeechTimers() {
    state.speechTimers.forEach((id) => clearTimeout(id));
    state.speechTimers = [];
  }

  function clearAllTimers() {
    clearSpeechTimers();
    if (state.countdownTimerId) {
      clearInterval(state.countdownTimerId);
      state.countdownTimerId = null;
    }
    if (state.quizAutoAdvanceTimer) {
      clearTimeout(state.quizAutoAdvanceTimer);
      state.quizAutoAdvanceTimer = null;
    }
  }

  function stopVoiceSpeech() {
    state.activeSpeechToken++;
    clearSpeechTimers();
    state.isSpeaking = false;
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
    updateTeacherAvatarSpeakingUI();
  }

  function findPreferredVietnameseVoice() {
    if (typeof root.speechSynthesis === 'undefined') return null;
    const voices = root.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;
    if (root.VietnameseTTS && typeof root.VietnameseTTS.pickStrictVietnameseWebVoice === 'function') {
      return root.VietnameseTTS.pickStrictVietnameseWebVoice(voices, state.voiceGender);
    }
    return (
      voices.find((v) => v.lang && /^vi([-_]|$)/i.test(v.lang) && /nam\s*minh|minhquang|leminh|\ban\b|\bminh\b|male/i.test(v.name || '')) ||
      voices.find((v) => v.lang && /^vi([-_]|$)/i.test(v.lang)) ||
      null
    );
  }

  function estimateSpeechDurationMs(text, rate) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
    const msPerWord = 390 / (rate || 1);
    return Math.max(2600, Math.round(words * msPerWord));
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
   * Đọc giọng Tiếng Việt chuẩn (Cloud HTML5 <audio> Nam/Nữ -> Web Speech vi-VN nghiêm ngặt, KHÔNG fallback tiếng Anh)
   * đồng bộ hiệu ứng viết từng dòng phấn lên bảng xanh.
   */
  function speakTextWithSync(text, options) {
    const opts = options || {};
    const onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
    const lineCount = opts.lineCount || 0;

    stopVoiceSpeech();
    const myToken = state.activeSpeechToken;
    const rawClean = String(text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const speechText = (root.VietnameseTTS && typeof root.VietnameseTTS.mathToVietnameseSpeech === 'function')
      ? root.VietnameseTTS.mathToVietnameseSpeech(rawClean)
      : rawClean;

    if (!speechText) {
      if (onDone) onDone();
      return;
    }

    const totalEstMs = estimateSpeechDurationMs(speechText, state.speed);

    // Hẹn giờ viết từng dòng phấn lên bảng xanh đồng bộ giọng đọc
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

    const scheduleSilentFallback = (factor) => {
      if (opts.autoAdvanceOnMute !== false && onDone) {
        const fallbackWait = Math.min(7800, Math.max(3200, Math.round(totalEstMs * (factor || 0.65))));
        const tid = setTimeout(() => {
          if (state.activeSpeechToken !== myToken || !state.isOpen) return;
          onDone();
        }, fallbackWait);
        state.speechTimers.push(tid);
      }
    };

    if (state.isMuted) {
      state.isSpeaking = false;
      updateTeacherAvatarSpeakingUI();
      scheduleSilentFallback(0.6);
      return;
    }

    // Ưu tiên tuyệt đối module VietnameseTTS (FPT.AI / Edge Neural NamMinh / Google TTS HTML5 <audio> / strict vi-VN)
    if (root.VietnameseTTS && typeof root.VietnameseTTS.speak === 'function') {
      state.isSpeaking = true;
      state.missingVoiceMessage = '';
      updateVoiceToastUI();
      updateTeacherAvatarSpeakingUI();

      let finished = false;
      const finishOnce = (res) => {
        if (finished || state.activeSpeechToken !== myToken) return;
        finished = true;
        state.isSpeaking = false;
        state.activeAudioProvider = res && res.provider ? res.provider : null;
        updateTeacherAvatarSpeakingUI();
        updateControlsUI();

        if (res && res.missingViVoice) {
          scheduleSilentFallback(0.65);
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
        gender: state.voiceGender,
        rate: state.speed,
        onStart: () => {
          if (state.activeSpeechToken !== myToken) return;
          state.isSpeaking = true;
          state.missingVoiceMessage = '';
          updateVoiceToastUI();
          updateTeacherAvatarSpeakingUI();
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
      scheduleSilentFallback(0.65);
      return;
    }

    state.isSpeaking = true;
    state.missingVoiceMessage = '';
    updateVoiceToastUI();
    updateTeacherAvatarSpeakingUI();

    try {
      const utter = new SpeechSynthesisUtterance(speechText);
      utter.lang = vnVoice.lang || 'vi-VN';
      utter.voice = vnVoice;
      utter.rate = state.speed || 1.0;
      utter.pitch = state.voiceGender === 'male' ? 0.96 : 1.04;

      state.currentUtterance = utter;

      let finished = false;
      const finishOnce = () => {
        if (finished || state.activeSpeechToken !== myToken) return;
        finished = true;
        state.isSpeaking = false;
        state.currentUtterance = null;
        updateTeacherAvatarSpeakingUI();
        if (onDone && state.isOpen) onDone();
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
    } catch (e) {
      state.isSpeaking = false;
      updateTeacherAvatarSpeakingUI();
      scheduleSilentFallback(0.65);
    }
  }

  // =========================================================================
  // 4. TẠO & CẬP NHẬT DOM CHO GIAO DIỆN BẢNG XANH TƯƠNG TÁC
  // =========================================================================
  function getCurrentSection() {
    if (!state.lesson || !Array.isArray(state.lesson.sections)) return null;
    return state.lesson.sections[state.sectionIndex] || state.lesson.sections[0];
  }

  function renderMathInContainer(el) {
    if (!el) return;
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
        <div class="flex-1 overflow-y-auto p-2 sm:p-3 bg-slate-950 flex flex-col">
          <div class="chalkboard-surface flex-1 rounded-xl flex flex-col justify-between overflow-hidden min-h-[420px]">

            <!-- Nội dung chính bảng xanh: Trái (Bài giảng / Hỏi đáp / Quiz) + Phải (Ghi chú hồng cố định + Avatar giáo viên góc dưới phải) -->
            <div class="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-3 p-3 sm:p-5 overflow-y-auto">

              <!-- CỘT TRÁI: VÙNG VIẾT PHẤN VÀNG / TRẮNG -->
              <div id="cb-main-board" class="flex flex-col justify-between min-w-0 space-y-3"></div>

              <!-- CỘT PHẢI: HỘP GHI CHÚ PHẤN HỒNG GÓC TRÊN PHẢI + AVATAR GIÁO VIÊN GÓC DƯỚI PHẢI -->
              <div class="flex flex-col justify-between gap-3 shrink-0">
                <!-- Sticky Pink Chalk Note -->
                <div id="cb-pink-sticky-box" class="chalk-pink-note p-3 text-sm sm:text-[15.5px] leading-relaxed"></div>

                <!-- Teacher Avatar + Speech Wave -->
                <div class="mt-auto flex flex-col items-end justify-end gap-1.5 pt-2">
                  <div id="cb-teacher-speech-bubble" class="hidden max-w-full bg-amber-50 text-slate-900 border-2 border-amber-400 rounded-2xl rounded-br-xs px-3 py-2 text-xs sm:text-[14px] font-bold shadow-lg leading-snug"></div>
                  <div class="flex items-end gap-2">
                    <div id="cb-voice-indicator" class="hidden items-end gap-1 px-2.5 py-1 rounded-full bg-slate-950/75 border border-emerald-500/60 text-emerald-300 text-[11px] font-semibold mb-2">
                      <span class="chalk-wave-bar"></span>
                      <span class="chalk-wave-bar"></span>
                      <span class="chalk-wave-bar"></span>
                      <span id="cb-voice-indicator-text" class="ml-1">Thầy đang giảng...</span>
                    </div>
                    <div id="cb-teacher-avatar-wrap" class="w-24 h-24 sm:w-28 sm:h-28 shrink-0 flex items-end justify-center select-none">
                      <img id="cb-teacher-avatar-img" src="" alt="Thầy Thuấn - Giáo viên Toán" class="w-full h-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]" />
                    </div>
                  </div>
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

            <!-- Speed 0.75x, 1x, 1.25x -->
            <div id="cb-speed-group" class="flex items-center gap-0.5 bg-slate-900 border border-slate-700 rounded-lg p-0.5 ml-1">
              <button type="button" data-speed="0.75" onclick="window.cbSetSpeed(0.75)" class="cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition">0.75x</button>
              <button type="button" data-speed="1" onclick="window.cbSetSpeed(1)" class="cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition">1x</button>
              <button type="button" data-speed="1.25" onclick="window.cbSetSpeed(1.25)" class="cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition">1.25x</button>
            </div>

            <!-- Voice selector: Thay (Nam - Mac dinh) / Co (Nu) -->
            <div id="cb-voice-group" class="flex items-center gap-0.5 bg-slate-900 border border-slate-700 rounded-lg p-0.5 ml-1" title="Chọn giọng giảng Tiếng Việt">
              <button type="button" data-voice="male" onclick="window.cbSetVoiceGender('male')" class="cb-voice-btn px-2 py-1 rounded-md font-bold cursor-pointer transition whitespace-nowrap" title="Giọng Thầy Giáo (Nam - Chuẩn sư phạm)">👨‍🏫 Thầy (Nam)</button>
              <button type="button" data-voice="female" onclick="window.cbSetVoiceGender('female')" class="cb-voice-btn px-2 py-1 rounded-md font-bold cursor-pointer transition whitespace-nowrap" title="Giọng Cô Giáo (Nữ - Truyền cảm)">👩‍🏫 Cô (Nữ)</button>
            </div>

            <!-- Mute / Unmute -->
            <button type="button" id="cb-btn-mute" onclick="window.cbToggleMute()" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer transition border border-slate-700" title="Bật / Tắt tiếng">
              <i class="fa-solid fa-volume-high text-emerald-400"></i>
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

  function updateTeacherAvatarSpeakingUI() {
    if (!doc) return;
    const img = doc.getElementById('cb-teacher-avatar-img');
    const ind = doc.getElementById('cb-voice-indicator');
    const avatarUrl = root.TEACHER_AVATAR_URL || DEFAULT_TEACHER_SVG_URI;
    if (img) {
      if (img.getAttribute('src') !== avatarUrl) {
        img.src = avatarUrl;
        img.onerror = function () {
          if (img.src !== DEFAULT_TEACHER_SVG_URI) img.src = DEFAULT_TEACHER_SVG_URI;
        };
      }
      img.classList.toggle('chalk-teacher-speaking', state.isSpeaking);
    }
    if (ind) {
      ind.classList.toggle('hidden', !state.isSpeaking);
      ind.classList.toggle('flex', state.isSpeaking);
      const indText = doc.getElementById('cb-voice-indicator-text');
      if (indText) {
        indText.textContent = state.voiceGender === 'female' ? 'Cô đang giảng...' : 'Thầy đang giảng...';
      }
    }
  }

  function updateControlsUI() {
    if (!doc) return;
    const btnPlay = doc.getElementById('cb-btn-play');
    if (btnPlay) {
      if (state.isPlaying && state.stage === 'LECTURE') {
        btnPlay.innerHTML = '<i class="fa-solid fa-pause"></i> <span>Tạm dừng</span>';
      } else {
        btnPlay.innerHTML = '<i class="fa-solid fa-play"></i> <span>Phát</span>';
      }
    }

    const btnMute = doc.getElementById('cb-btn-mute');
    if (btnMute) {
      btnMute.innerHTML = state.isMuted
        ? '<i class="fa-solid fa-volume-xmark text-rose-400"></i> <span class="hidden sm:inline">Tắt tiếng</span>'
        : '<i class="fa-solid fa-volume-high text-emerald-400"></i> <span class="hidden sm:inline">Bật tiếng</span>';
    }

    doc.querySelectorAll('.cb-speed-btn').forEach((btn) => {
      const val = parseFloat(btn.getAttribute('data-speed'));
      const active = Math.abs(val - state.speed) < 0.05;
      btn.className = active
        ? 'cb-speed-btn px-2 py-1 rounded-md font-black cursor-pointer transition bg-amber-400 text-slate-950'
        : 'cb-speed-btn px-2 py-1 rounded-md font-bold cursor-pointer transition text-slate-300 hover:bg-slate-800';
    });

    doc.querySelectorAll('.cb-voice-btn').forEach((btn) => {
      const v = btn.getAttribute('data-voice');
      const active = v === state.voiceGender;
      btn.className = active
        ? 'cb-voice-btn px-2 py-1 rounded-md font-black cursor-pointer transition whitespace-nowrap bg-emerald-500 text-slate-950'
        : 'cb-voice-btn px-2 py-1 rounded-md font-bold cursor-pointer transition whitespace-nowrap text-slate-300 hover:bg-slate-800';
    });

    const sec = getCurrentSection();
    const statusEl = doc.getElementById('cb-footer-status');
    if (statusEl && sec) {
      const stageLabels = {
        LECTURE: `Đang giảng: ${sec.lectureSteps[state.stepIndex]?.navLabel || 'Lý thuyết'} (${state.stepIndex + 1}/${sec.lectureSteps.length})`,
        ASK_PAUSE: 'Điểm dừng Hỏi đáp 1-1',
        QUIZ: `Luyện tập Trắc nghiệm: Câu ${state.quizIndex + 1}/${sec.quizQuestions.length}`,
        SECTION_COMPLETE: `Hoàn thành Mục ${sec.sectionNumber}`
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

    // Pink Sticky Note (Góc trên bên phải bảng xanh)
    const stickyEl = doc.getElementById('cb-pink-sticky-box');
    if (stickyEl && sec && sec.stickyNote) {
      stickyEl.innerHTML = `
        <div class="chalk-pink-title font-black text-base pb-1.5 mb-2 flex items-center gap-1.5">
          <span>${sec.stickyNote.title}</span>
        </div>
        <div class="space-y-1.5 text-slate-100 text-[15px] leading-snug">
          ${sec.stickyNote.lines.map((ln) => `<div>${ln}</div>`).join('')}
        </div>
      `;
      renderMathInContainer(stickyEl);
    }
  }

  function renderChalkboardLinesOnly() {
    if (!doc) return;
    const sec = getCurrentSection();
    if (!sec || state.stage !== 'LECTURE') return;
    const step = sec.lectureSteps[state.stepIndex];
    const linesWrap = doc.getElementById('cb-lecture-lines');
    if (!step || !linesWrap) return;

    const showCount = Math.max(1, Math.min(step.lines.length, state.revealedLines || step.lines.length));
    const existingCount = linesWrap.children.length;

    for (let i = existingCount; i < showCount; i++) {
      const div = doc.createElement('div');
      div.className = 'chalk-line-reveal text-[17px] sm:text-[19px] leading-relaxed text-[#f8fafc]';
      div.innerHTML = step.lines[i];
      linesWrap.appendChild(div);
      renderMathInContainer(div);
    }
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
            <p class="text-lg sm:text-xl text-[#f8fafc] leading-relaxed">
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
            <div class="text-base sm:text-lg">${state.feedbackTextHtml}</div>
          </div>`;
      } else if (state.feedbackMode === 'hint2') {
        feedbackHtml = `
          <div class="p-3.5 rounded-xl border-2 border-pink-400 bg-pink-500/15 text-pink-100 space-y-1 chalk-line-reveal">
            <div class="font-black text-pink-300 flex items-center gap-1.5"><span>🔍 Gợi ý lần 2 (Cơ hội chọn cuối cùng!):</span></div>
            <div class="text-base sm:text-lg">${state.feedbackTextHtml}</div>
          </div>`;
      } else if (state.feedbackMode === 'correct') {
        feedbackHtml = `
          <div class="p-3.5 rounded-xl border-2 border-emerald-400 bg-emerald-500/20 text-emerald-100 flex flex-wrap items-center justify-between gap-2 chalk-line-reveal">
            <div>
              <div class="font-black text-emerald-300 text-lg">🌟 ${state.feedbackTextHtml}</div>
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
            <div class="text-base sm:text-lg text-[#f8fafc] leading-relaxed">${state.feedbackTextHtml}</div>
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
            <span class="chalk-yellow">Câu ${state.quizIndex + 1}:</span> ${q.questionHtml}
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

      board.innerHTML = `
        <div class="space-y-4 my-auto">
          <span class="inline-block px-3 py-0.5 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300 border border-amber-400/50">
            GIAI ĐOẠN 4 • TỔNG KẾT MỤC ${sec.sectionNumber}
          </span>

          <div class="p-5 rounded-2xl border-2 border-amber-300 bg-amber-400/10 space-y-3">
            <h4 class="chalk-yellow text-2xl sm:text-3xl">🎉 Chúc mừng em đã hoàn thành ${sec.sectionTitle}!</h4>
            <div class="flex flex-wrap gap-3 text-base sm:text-lg">
              <span class="px-3 py-1 rounded-xl bg-emerald-950 border border-emerald-500 text-emerald-300 font-bold">
                ✅ Đạt trắc nghiệm: ${solvedCount}/${totalQ} câu
              </span>
              <span class="px-3 py-1 rounded-xl bg-amber-950/70 border border-amber-400 text-amber-200 font-bold">
                ⭐ Đúng ngay lần đầu: ${firstTry}/${totalQ} câu
              </span>
            </div>
            ${hasNextSection ? `
              <p class="text-lg text-[#f8fafc] pt-1">
                Thầy trò mình cùng tiếp tục sang <span class="chalk-yellow">${nextSec.sectionTitle}</span> nhé!
              </p>
              <div class="flex flex-wrap items-center gap-3 pt-2">
                <button type="button" onclick="window.cbGoToNextSection()" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black text-base shadow-lg cursor-pointer transition active:scale-95">
                  Tiếp tục sang Mục ${nextSec.sectionNumber} ▶ ${state.countdownSeconds > 0 ? `(${state.countdownSeconds}s)` : ''}
                </button>
                ${state.countdownTimerId ? `<button type="button" onclick="window.cbCancelAutoAdvance()" class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold border border-slate-700 cursor-pointer">Giữ lại xem thêm</button>` : ''}
              </div>
            ` : `
              <p class="text-lg text-emerald-200 pt-1">
                Em đã chinh phục trọn vẹn cả 2 mục của <b>${state.lesson.lessonTitle}</b>! Các bài tập thực hành đã được mở khóa sẵn sàng.
              </p>
              <div class="flex flex-wrap items-center gap-2.5 pt-2">
                <button type="button" onclick="window.closeInteractiveChalkboard(); if(typeof switchStudyTab==='function'){switchStudyTab('tf');}" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-base shadow-lg cursor-pointer transition">
                  Làm Phiếu 24 ý Đúng/Sai ngay →
                </button>
                <button type="button" onclick="window.cbSwitchSection(0)" class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-sm border border-slate-700 cursor-pointer">
                  ↺ Học lại từ Mục 1
                </button>
              </div>
            `}
          </div>
        </div>
      `;
      renderMathInContainer(board);
    }
  }

  // =========================================================================
  // 5. CHUYỂN TRẠNG THÁI & ĐIỀU KHIỂN LUỒNG GIẢNG DẠY
  // =========================================================================
  function startLectureStep(idx, autoSpeak) {
    const sec = getCurrentSection();
    if (!sec) return;
    clearAllTimers();
    stopVoiceSpeech();

    if (idx < 0) idx = 0;
    if (idx >= sec.lectureSteps.length) {
      enterAskPauseStage(true);
      return;
    }

    state.stage = 'LECTURE';
    state.stepIndex = idx;
    const step = sec.lectureSteps[idx];
    state.revealedLines = autoSpeak ? 1 : step.lines.length;
    state.isPlaying = Boolean(autoSpeak);

    renderMainStage();

    if (autoSpeak) {
      speakTextWithSync(step.voiceText, {
        lineCount: step.lines.length,
        onDone: () => {
          state.revealedLines = step.lines.length;
          renderChalkboardLinesOnly();
          if (state.isPlaying && state.stage === 'LECTURE') {
            startLectureStep(state.stepIndex + 1, true);
          }
        }
      });
    }
  }

  function enterAskPauseStage(speakPrompt) {
    const sec = getCurrentSection();
    if (!sec) return;
    clearAllTimers();
    stopVoiceSpeech();

    state.stage = 'ASK_PAUSE';
    state.isPlaying = false;
    state.askDrawerOpen = false;
    state.askAnswerHtml = '';

    renderMainStage();

    if (speakPrompt && sec.askPrompt?.voiceText) {
      speakTextWithSync(sec.askPrompt.voiceText, { autoAdvanceOnMute: false });
    }
  }

  function enterQuizQuestion(qIdx) {
    const sec = getCurrentSection();
    if (!sec) return;
    clearAllTimers();
    stopVoiceSpeech();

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

    renderMainStage();

    const q = sec.quizQuestions[qIdx];
    if (q && q.voiceQuestion) {
      speakTextWithSync(q.voiceQuestion, { autoAdvanceOnMute: false });
    }
  }

  function selectQuizOption(label) {
    const sec = getCurrentSection();
    if (!sec || state.stage !== 'QUIZ' || state.questionSolved) return;
    const q = sec.quizQuestions[state.quizIndex];
    if (!q || state.eliminatedOptions.includes(label)) return;

    stopVoiceSpeech();
    if (state.quizAutoAdvanceTimer) {
      clearTimeout(state.quizAutoAdvanceTimer);
      state.quizAutoAdvanceTimer = null;
    }

    // CHỌN ĐÚNG
    if (label === q.correct) {
      const attemptNum = state.attemptCount + 1;
      const praiseText = pickRandomPraise(attemptNum);
      state.questionSolved = true;
      state.feedbackMode = 'correct';
      state.feedbackTextHtml = praiseText;
      state.quizResults[state.quizIndex] = {
        attempts: attemptNum,
        correctFirstTry: attemptNum === 1,
        passed: true
      };

      renderMainStage();
      speakTextWithSync(praiseText, {
        onDone: () => {
          if (state.isOpen && state.stage === 'QUIZ' && state.questionSolved) {
            state.quizAutoAdvanceTimer = setTimeout(() => {
              if (state.isOpen && state.stage === 'QUIZ') {
                enterQuizQuestion(state.quizIndex + 1);
              }
            }, 900);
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
      renderMainStage();
      speakTextWithSync(q.hint1Voice || q.hint1Html, { autoAdvanceOnMute: false });
    } else if (state.attemptCount === 2) {
      state.feedbackMode = 'hint2';
      state.feedbackTextHtml = q.hint2Html;
      renderMainStage();
      speakTextWithSync(q.hint2Voice || q.hint2Html, { autoAdvanceOnMute: false });
    } else {
      // Sai lần 3 -> Chốt đáp án đúng & giải thích chi tiết từng bước
      state.questionSolved = true;
      state.feedbackMode = 'explain_fail3';
      state.feedbackTextHtml = q.explanationHtml;
      state.quizResults[state.quizIndex] = {
        attempts: 3,
        correctFirstTry: false,
        passed: false
      };
      renderMainStage();
      speakTextWithSync(q.explanationVoice || q.explanationHtml, { autoAdvanceOnMute: false });
    }
  }

  function enterSectionCompleteStage() {
    const sec = getCurrentSection();
    if (!sec) return;
    clearAllTimers();
    stopVoiceSpeech();

    state.stage = 'SECTION_COMPLETE';
    state.isPlaying = false;

    // Mở khóa tiến trình bài học trên platform chính
    if (typeof root.markLessonVideoCompleted === 'function') {
      try { root.markLessonVideoCompleted(sec.sectionNumber); } catch (e) {}
    }
    if (typeof root.markModalVideoCompleted === 'function') {
      try { root.markModalVideoCompleted(sec.sectionNumber); } catch (e) {}
    }

    const hasNextSection = state.sectionIndex + 1 < state.lesson.sections.length;
    state.countdownSeconds = hasNextSection ? 3 : 0;

    renderMainStage();

    const nextSec = hasNextSection ? state.lesson.sections[state.sectionIndex + 1] : null;
    const msg = hasNextSection
      ? `Chúc mừng em đã hoàn thành Mục ${sec.sectionNumber}! Bây giờ thầy trò mình cùng chuyển sang ${nextSec.sectionTitle} nhé.`
      : `Xuất sắc! Chúc mừng em đã hoàn thành toàn bộ ${state.lesson.lessonTitle}.`;

    speakTextWithSync(msg, { autoAdvanceOnMute: false });

    if (hasNextSection) {
      state.countdownTimerId = setInterval(() => {
        if (!state.isOpen || state.stage !== 'SECTION_COMPLETE') {
          clearInterval(state.countdownTimerId);
          state.countdownTimerId = null;
          return;
        }
        state.countdownSeconds--;
        if (state.countdownSeconds <= 0) {
          clearInterval(state.countdownTimerId);
          state.countdownTimerId = null;
          goToSection(state.sectionIndex + 1);
        } else {
          renderMainStage();
        }
      }, 1000);
    }
  }

  function goToSection(idx) {
    if (!state.lesson || !state.lesson.sections[idx]) return;
    clearAllTimers();
    stopVoiceSpeech();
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

    state.askDrawerOpen = true;
    state.askAnswerHtml = `
      <div class="text-xs font-bold text-emerald-300">⚡ Phản hồi tức thì (0ms)</div>
      <div class="font-bold text-amber-200">❓ ${item.q}</div>
      <div>${item.aHtml}</div>
    `;
    renderMainStage();
    speakTextWithSync(item.aVoice || item.aHtml, { autoAdvanceOnMute: false });
  }

  async function submitCustomAskQuestion(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    const input = doc.getElementById('cb-ask-input');
    const qText = input ? input.value.trim() : '';
    if (!qText) return;
    if (input) input.value = '';

    const sec = getCurrentSection();
    state.askDrawerOpen = true;
    state.askAnswerHtml = `<div class="text-xs font-bold text-emerald-300">❓ ${qText}</div><div id="cb-live-answer" class="pt-1 text-slate-200">Đang tìm câu trả lời siêu tốc...</div>`;
    renderMainStage();

    const liveBox = doc.getElementById('cb-live-answer');
    const secNum = sec ? sec.sectionNumber : 1;
    const lessonName = state.lesson?.lessonTitle || '';

    // 1. Check 0ms localStorage Cache
    if (typeof root.getCachedAiResponse === 'function') {
      const cached = root.getCachedAiResponse(lessonName, secNum, qText);
      if (cached) {
        state.askAnswerHtml = `<div class="text-xs font-bold text-emerald-300">⚡ 0ms • Từ bộ nhớ đệm</div><div class="font-bold text-amber-200">❓ ${qText}</div><div>${typeof root.parseMarkdownWithMath === 'function' ? root.parseMarkdownWithMath(cached) : cached}</div>`;
        renderMainStage();
        speakTextWithSync(cached, { autoAdvanceOnMute: false });
        return;
      }
    }

    // 2. Check 0ms Local Pedagogical Q&A
    if (typeof root.isPrestoredSuggestedQuestion === 'function' && root.isPrestoredSuggestedQuestion(qText) && typeof root.getLocalPedagogicalAnswer === 'function') {
      const sName = root.studentInfo?.name || 'em';
      const localAns = root.getLocalPedagogicalAnswer(qText, sName, sec, null);
      state.askAnswerHtml = `<div class="text-xs font-bold text-emerald-300">⚡ Phản hồi tức thì (0ms)</div><div class="font-bold text-amber-200">❓ ${localAns.title}</div><div>${localAns.contentHtml}</div>`;
      renderMainStage();
      speakTextWithSync(localAns.contentHtml, { autoAdvanceOnMute: false });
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
          state.askAnswerHtml = `<div class="font-bold text-amber-200">❓ ${qText}</div><div>${rendered}</div>`;
          renderMainStage();
          speakTextWithSync(res.fullText, { autoAdvanceOnMute: false });
          return;
        }
      } catch (err) {
        console.warn('Chalkboard Gemini streaming fallback:', err);
      }
    }

    // 4. Local offline fallback
    if (typeof root.getLocalPedagogicalAnswer === 'function') {
      const localAns = root.getLocalPedagogicalAnswer(qText, root.studentInfo?.name || 'em', sec, null);
      state.askAnswerHtml = `<div class="font-bold text-amber-200">❓ ${localAns.title}</div><div>${localAns.contentHtml}</div>`;
      renderMainStage();
      speakTextWithSync(localAns.contentHtml, { autoAdvanceOnMute: false });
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

    clearAllTimers();
    stopVoiceSpeech();

    state.lesson = resolved.lesson;
    state.lessonKey = resolved.lesson.lessonKey;
    state.sectionIndex = resolved.secIdx;
    state.quizResults = [];
    state.missingVoiceMessage = '';
    if (root.VietnameseTTS && typeof root.VietnameseTTS.getState === 'function') {
      state.voiceGender = root.VietnameseTTS.getState().gender || 'male';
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
    clearAllTimers();
    stopVoiceSpeech();

    if (doc.fullscreenElement && doc.exitFullscreen) {
      try { doc.exitFullscreen(); } catch (e) {}
    }

    const modal = doc.getElementById('modal-chalkboard-lecture');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  // Binding các handler điều khiển lên window
  root.openInteractiveChalkboard = openInteractiveChalkboard;
  root.closeInteractiveChalkboard = closeInteractiveChalkboard;
  root.resolveChalkboardLessonAndSection = resolveChalkboardLessonAndSection;
  root.cbGetState = () => state;

  root.cbSwitchSection = function (idx) {
    goToSection(idx);
  };
  root.cbJumpToLectureStep = function (idx) {
    startLectureStep(idx, true);
  };
  root.cbJumpToAskPause = function () {
    enterAskPauseStage(true);
  };
  root.cbJumpToQuiz = function (qIdx) {
    enterQuizQuestion(qIdx || 0);
  };
  root.cbRevealAllLinesAndNext = function () {
    const sec = getCurrentSection();
    if (!sec) return;
    const step = sec.lectureSteps[state.stepIndex];
    if (step && state.revealedLines < step.lines.length) {
      state.revealedLines = step.lines.length;
      renderChalkboardLinesOnly();
      return;
    }
    startLectureStep(state.stepIndex + 1, state.isPlaying);
  };
  root.cbPrevStep = function () {
    if (state.stage === 'SECTION_COMPLETE') {
      const sec = getCurrentSection();
      enterQuizQuestion(Math.max(0, (sec?.quizQuestions?.length || 1) - 1));
    } else if (state.stage === 'QUIZ') {
      if (state.quizIndex > 0) enterQuizQuestion(state.quizIndex - 1);
      else enterAskPauseStage(true);
    } else if (state.stage === 'ASK_PAUSE') {
      const sec = getCurrentSection();
      startLectureStep(Math.max(0, (sec?.lectureSteps?.length || 1) - 1), true);
    } else if (state.stepIndex > 0) {
      startLectureStep(state.stepIndex - 1, true);
    } else if (state.sectionIndex > 0) {
      goToSection(state.sectionIndex - 1);
    }
  };
  root.cbNextStep = function () {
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
    if (state.stage !== 'LECTURE') {
      // Phát lại âm thanh cho giai đoạn hiện tại
      if (state.stage === 'ASK_PAUSE') enterAskPauseStage(true);
      else if (state.stage === 'QUIZ') {
        const q = sec.quizQuestions[state.quizIndex];
        if (q) speakTextWithSync(q.voiceQuestion, { autoAdvanceOnMute: false });
      }
      return;
    }
    if (state.isPlaying) {
      state.isPlaying = false;
      stopVoiceSpeech();
      updateControlsUI();
    } else {
      startLectureStep(state.stepIndex, true);
    }
  };
  root.cbSetSpeed = function (spd) {
    state.speed = parseFloat(spd) || 1.0;
    if (root.VietnameseTTS && typeof root.VietnameseTTS.setRate === 'function') {
      root.VietnameseTTS.setRate(state.speed);
    }
    updateControlsUI();
    if (state.stage === 'LECTURE' && state.isPlaying) {
      startLectureStep(state.stepIndex, true);
    }
  };
  root.cbSetVoiceGender = function (gender) {
    const nextGender = gender === 'female' ? 'female' : 'male';
    state.voiceGender = nextGender;
    state.missingVoiceMessage = '';
    if (root.VietnameseTTS && typeof root.VietnameseTTS.setGender === 'function') {
      root.VietnameseTTS.setGender(nextGender);
    }
    stopVoiceSpeech();
    updateVoiceToastUI();
    updateControlsUI();
    updateTeacherAvatarSpeakingUI();

    if (state.isMuted || !state.isOpen) return;
    const sec = getCurrentSection();
    if (state.stage === 'LECTURE' && state.isPlaying) {
      startLectureStep(state.stepIndex, true);
    } else if (state.stage === 'ASK_PAUSE') {
      enterAskPauseStage(true);
    } else if (state.stage === 'QUIZ' && sec) {
      const q = sec.quizQuestions[state.quizIndex];
      if (q && q.voiceQuestion) speakTextWithSync(q.voiceQuestion, { autoAdvanceOnMute: false });
    }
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
    const sec = getCurrentSection();
    if (state.stage === 'LECTURE') {
      startLectureStep(state.stepIndex, true);
    } else if (state.stage === 'ASK_PAUSE') {
      enterAskPauseStage(true);
    } else if (state.stage === 'QUIZ' && sec) {
      const q = sec.quizQuestions[state.quizIndex];
      if (q && q.voiceQuestion) speakTextWithSync(q.voiceQuestion, { autoAdvanceOnMute: false });
    } else if (root.VietnameseTTS && typeof root.VietnameseTTS.retryLast === 'function') {
      root.VietnameseTTS.retryLast();
    }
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
      stopVoiceSpeech();
    } else if (state.stage === 'LECTURE' && state.isPlaying) {
      startLectureStep(state.stepIndex, true);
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
      if (shell) {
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
      clearInterval(state.countdownTimerId);
      state.countdownTimerId = null;
    }
    state.countdownSeconds = 0;
    renderMainStage();
  };
})(typeof window !== 'undefined' ? window : globalThis, typeof document !== 'undefined' ? document : null);
