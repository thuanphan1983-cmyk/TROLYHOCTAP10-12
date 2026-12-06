/**
 * STUDY FLOW UPGRADE (GDPT 2018 - KNTT TOÁN 10, 11, 12)
 * Tác giả hệ thống: Phan Đình Thuấn / Thuấn Phan
 *
 * Bao gồm:
 * 1. Luồng học tuần tự theo từng Mục (Mục 1 -> Mục 2 -> ... -> Hết bài -> Bài kiểm tra ngắn chốt bài)
 *    - (a) Tóm tắt kiến thức cơ bản theo SGK KNTT
 *    - (b) Các dạng toán thường gặp + Ví dụ minh họa điển hình kèm lời giải chi tiết
 *    - (c) Các sai lầm thường gặp
 *    - (d) Nút "Em muốn hỏi thầy trợ lý": 5 câu hỏi thường gặp nhất của mục + ô hỏi thêm có ghi nhận tương tác
 *    - (e) 4 câu trắc nghiệm luyện tập của mục (100% -> 75% Gợi ý 1 -> 50% Gợi ý 2 -> 0% Đáp án & lời giải)
 *    - Bài kiểm tra ngắn chốt bài: 6 TN (NB, TH) + 2 Đ/S (2 NB, 1 TH, 1 VDT) + 4 TLN (2 TH, 2 VDT)
 * 2. Phiếu đánh giá buổi học: Điểm bài làm 90% + Điểm tương tác 10%
 *    - Xuất sắc (>=90%), Tốt (>=75% - <90%), Khá (>=65% - <75%), Trung bình (>=50% - <65%), Không đạt (<50%)
 * 3. Hệ thống 2 đề kiểm tra độc lập cho mỗi bài học (12 TN [8 NB + 4 TH] + 4 Đ/S [1 NB + 2 TH + 1 VDT] + 6 TLN [2 TH + 2 VD + 2 VDC])
 */

(function () {
  "use strict";

  function getBridge() {
    return window.__APP_BRIDGE__ || {};
  }

  function safeRenderMath(el) {
    if (!el) return;
    if (typeof window.renderMath === "function") {
      try {
        window.renderMath(el);
      } catch (e) {}
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatRichMathText(raw) {
    if (!raw) return "";
    let s = String(raw);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\n/g, "<br/>");
    return s;
  }

  // =========================================================================
  // 0. CHUẨN HÓA & LÀM GIÀU DỮ LIỆU BÀI HỌC (4 CÂU/MỤC, DẠNG TOÁN, 5 FAQ, CHỐT BÀI)
  // =========================================================================
  function enrichLessonObject(lesson) {
    if (!lesson || lesson.isChapterReview || lesson.isGraduationExam || lesson.isPeriodicExam) {
      return lesson;
    }

    const enrichDb = window.SECTION_ENRICHMENT_DB || {};
    const closingDb = window.CLOSING_QUIZZES_DB || {};
    const lid = lesson.id || resolveLessonIdFromTitle(lesson.lessonTitle, lesson.grade || lesson.class);
    if (lid) lesson.id = lid;

    const lessonEnrich = lid ? enrichDb[lid] : null;

    if (Array.isArray(lesson.sections)) {
      lesson.sections.forEach((sec, sIdx) => {
        const secNumStr = String(sec.sectionNumber || sIdx + 1);
        const secEnrich = lessonEnrich && lessonEnrich.sections ? lessonEnrich.sections[secNumStr] : null;

        // Backfill section enrichment fields
        if (secEnrich) {
          if (Array.isArray(secEnrich.forms) && secEnrich.forms.length > 0) {
            sec.forms = JSON.parse(JSON.stringify(secEnrich.forms));
          }
          if (Array.isArray(secEnrich.faqs) && secEnrich.faqs.length > 0) {
            sec.faqs = JSON.parse(JSON.stringify(secEnrich.faqs));
          }
          if (secEnrich.mcqHintsPatch && Array.isArray(sec.mcqs)) {
            sec.mcqs.forEach((m, mIdx) => {
              const patch = secEnrich.mcqHintsPatch[String(mIdx)];
              if (patch) {
                if (patch.hint1 && (!m.hint1 || m.hint1.length < 10)) m.hint1 = patch.hint1;
                if (patch.hint2 && (!m.hint2 || m.hint2.length < 10)) m.hint2 = patch.hint2;
                if (patch.formTag) m.formTag = patch.formTag;
                if (patch.level) m.level = patch.level;
              }
            });
          }
          if (secEnrich.extraMcq) {
            const extraCopy = JSON.parse(JSON.stringify(secEnrich.extraMcq));
            if (Array.isArray(sec.mcqs)) {
              const alreadyHas4 = sec.mcqs.length >= 4;
              if (alreadyHas4) {
                sec.mcqs[3] = extraCopy;
              } else {
                sec.mcqs.push(extraCopy);
              }
            } else {
              sec.mcqs = [extraCopy];
            }
          }
        }

        // Ensure exactly 4 MCQs per section
        if (!Array.isArray(sec.mcqs)) sec.mcqs = [];
        if (sec.mcqs.length > 4) sec.mcqs = sec.mcqs.slice(0, 4);
        sec.mcqs.forEach((m, mIdx) => {
          if (typeof window.ensureMCQHints === "function") {
            window.ensureMCQHints(m, sec.sectionTitle, lesson.lessonTitle, mIdx + 1);
          }
          if (!m.formTag && Array.isArray(sec.forms) && sec.forms.length > 0) {
            m.formTag = sec.forms[mIdx % sec.forms.length].title;
          }
          if (!m.level) {
            m.level = mIdx < 2 ? "NB" : "TH";
          }
        });

        // Default fallback if enrichment wasn't found (safety net)
        if (!Array.isArray(sec.forms) || sec.forms.length === 0) {
          sec.forms = buildFallbackFormsFromSection(sec, lesson.lessonTitle);
        }
        if (!Array.isArray(sec.faqs) || sec.faqs.length < 5) {
          sec.faqs = buildFallbackFaqsFromSection(sec, lesson.lessonTitle);
        }
      });
    }

    // Attach Closing Quiz (6 MCQ + 2 TF + 4 SA)
    if (lid && closingDb[lid]) {
      lesson.closingQuiz = JSON.parse(JSON.stringify(closingDb[lid]));
    } else if (!lesson.closingQuiz) {
      lesson.closingQuiz = buildFallbackClosingQuiz(lesson);
    }

    return lesson;
  }

  function resolveLessonIdFromTitle(lessonTitle, grade) {
    if (!lessonTitle) return "";
    const gStr = String(grade || "").includes("10")
      ? "10"
      : String(grade || "").includes("11")
      ? "11"
      : "12";
    const m = String(lessonTitle).toLowerCase().match(/bài\s*(\d+)/i);
    if (m && m[1]) {
      return `toan${gStr}_bai${parseInt(m[1], 10)}`;
    }
    return "";
  }

  function buildFallbackFormsFromSection(sec, lessonTitle) {
    const title = sec.sectionTitle || "Kiến thức trọng tâm";
    return [
      {
        title: `Dạng 1: Nhận dạng và áp dụng trực tiếp kiến thức ${title}`,
        method: `Bước 1: Xác định đúng giả thiết và công thức SGK của ${title}. Bước 2: Thay số, kiểm tra điều kiện xác định và kết luận.`,
        example: {
          problem: `Áp dụng định nghĩa và tính chất trong ${title} (${lessonTitle}) để giải quyết bài toán cơ bản.`,
          solution: `Bước 1: Xác định đại lượng cần tìm từ giả thiết. Bước 2: Vận dụng công thức cốt lõi trong mục để biến đổi và kết luận chính xác.`
        }
      },
      {
        title: `Dạng 2: Vận dụng giải bài toán tổng hợp thuộc ${title}`,
        method: `Bước 1: Biến đổi biểu thức về dạng chuẩn. Bước 2: Kết hợp điều kiện ràng buộc và đối chiếu kết quả.`,
        example: {
          problem: `Giải bài toán vận dụng kiến thức ${title} với điều kiện cho trước.`,
          solution: `Bước 1: Đặt điều kiện xác định. Bước 2: Biến đổi từng bước và đối chiếu điều kiện để chọn đáp án đúng.`
        }
      }
    ];
  }

  function buildFallbackFaqsFromSection(sec, lessonTitle) {
    const secTitle = sec.sectionTitle || "mục này";
    return [
      {
        q: `Điểm cốt lõi cần nhớ nhất trong ${secTitle} là gì?`,
        a: `Em cần nắm vững định nghĩa, điều kiện áp dụng và các công thức chuẩn SGK KNTT đã tóm tắt ở phần (a) của ${secTitle} (${lessonTitle}).`
      },
      {
        q: `Làm sao tránh sai lầm khi làm bài tập của ${secTitle}?`,
        a: `Luôn kiểm tra điều kiện xác định trước khi biến đổi, chú ý dấu và thứ tự thực hiện các bước giải như đã nêu ở phần (c).`
      },
      {
        q: `Khi gặp bài toán có tham số ở ${secTitle} thì xử lý thế nào?`,
        a: `Em đưa bài toán về dạng chuẩn theo Dạng toán phần (b), xét đầy đủ các trường hợp biên của tham số rồi kết luận giao các điều kiện.`
      },
      {
        q: `Có cách kiểm tra nhanh kết quả trắc nghiệm ở ${secTitle} không?`,
        a: `Sau khi giải tự luận từng bước, em có thể thử lại bằng giá trị cụ thể hoặc dùng máy tính cầm tay Casio để đối chiếu dấu và giá trị.`
      },
      {
        q: `Kiến thức của ${secTitle} liên hệ gì với bài kiểm tra chốt bài?`,
        a: `Nội dung ${secTitle} là cơ sở trực tiếp cho các câu hỏi Nhận biết, Thông hiểu và Vận dụng thấp trong Bài kiểm tra ngắn chốt bài.`
      }
    ];
  }

  function buildFallbackClosingQuiz(lesson) {
    const tfs = (lesson.tfQuestions || []).slice(0, 2).map((tf, idx) => ({
      id: idx + 1,
      sectionNumber: 1,
      formTag: "Tổng hợp kiến thức bài học",
      context: tf.context || tf.title || `**Câu ${idx + 1}:** Xét các khẳng định sau về ${lesson.lessonTitle}.`,
      items: (tf.items || []).slice(0, 4).map((it, iIdx) => ({
        label: it.label || it.key || ["a", "b", "c", "d"][iIdx],
        subLabel: it.subLabel || `${it.label || it.key || ["a", "b", "c", "d"][iIdx]})`,
        level: iIdx < 2 ? "NB" : iIdx === 2 ? "TH" : "VDT",
        content: it.content || it.text || "",
        correct: it.correct === true || it.correct === "true",
        explanation: it.explanation || it.explain || "Vận dụng kiến thức trọng tâm của bài học."
      }))
    }));
    const mcqs = [];
    (lesson.sections || []).forEach((s, sIdx) => {
      (s.mcqs || []).forEach((m) => {
        if (mcqs.length < 6) {
          mcqs.push({
            id: mcqs.length + 1,
            level: mcqs.length < 3 ? "NB" : "TH",
            sectionNumber: s.sectionNumber || sIdx + 1,
            formTag: m.formTag || s.sectionTitle,
            question: `**Câu ${mcqs.length + 1}:** ${String(m.question || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/, "")}`,
            options: m.options,
            correct: m.correct || "A",
            explanation: m.explanation || m.explain || ""
          });
        }
      });
    });
    return { mcqs, tfQuestions: tfs, saQuestions: [] };
  }

  // =========================================================================
  // 1. TRÍCH XUẤT TÓM TẮT (a) & SAI LẦM (c) TỪ SECTION THEORY HTML
  // =========================================================================
  function extractBlocksFromSection(sec) {
    let sgkHtml = sec.sgkHtml || "";
    let noteHtml = sec.noteHtml || "";
    let mistakeHtml = sec.mistakeHtml || "";
    let tipHtml = sec.tipHtml || "";

    if ((!sgkHtml || !mistakeHtml) && sec.theory) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(sec.theory, "text/html");
      const cards = doc.querySelectorAll(".border-2");
      cards.forEach((card) => {
        const headerText = (card.textContent || "").toLowerCase();
        const bodyEl = card.querySelector("div.space-y-2, div.space-y-2\\.5, ul");
        if (!bodyEl) return;
        if (!sgkHtml && headerText.includes("sách giáo khoa")) {
          sgkHtml = bodyEl.innerHTML;
        } else if (!noteHtml && headerText.includes("lưu ý quan trọng")) {
          noteHtml = bodyEl.innerHTML;
        } else if (!mistakeHtml && headerText.includes("sai lầm")) {
          mistakeHtml = bodyEl.innerHTML;
        } else if (!tipHtml && headerText.includes("bí kíp")) {
          tipHtml = bodyEl.innerHTML;
        }
      });
    }

    return { sgkHtml, noteHtml, mistakeHtml, tipHtml };
  }

  // =========================================================================
  // 2. QUẢN LÝ TIẾN TRÌNH TUẦN TỰ MỤC 1 -> MỤC 2 -> ... -> BÀI KT CHỐT BÀI
  // =========================================================================
  function ensureProgressInitialized() {
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    const prog = b.getDemoProgress ? b.getDemoProgress() : window.demoProgress;
    if (!lesson || !prog) return null;

    const numSecs = Array.isArray(lesson.sections) ? lesson.sections.length : 1;
    if (!Array.isArray(prog.sections) || prog.sections.length !== numSecs) {
      prog.sections = [];
      for (let i = 0; i < numSecs; i++) {
        prog.sections.push({
          attempted: 0,
          correct: 0,
          earnedScore: 0,
          completed: false,
          mcqDetails: {}
        });
      }
    }
    if (typeof prog.unlockedSectionIndex !== "number") {
      prog.unlockedSectionIndex = 0;
    }
    if (!prog.mcqAttempts) prog.mcqAttempts = {};
    if (!prog.mcqScores) prog.mcqScores = {};
    if (!prog.wrongChoices) prog.wrongChoices = {};
    if (!prog.closingQuiz) {
      prog.closingQuiz = {
        submitted: false,
        mcqAnswers: {},
        tfAnswers: {},
        saAnswers: {},
        scores: {
          mcqScore: 0,
          mcqCorrect: 0,
          tfScore: 0,
          tfCorrectItems: 0,
          saScore: 0,
          saCorrect: 0,
          totalEarned: 0,
          totalMax: 7.0
        },
        itemResults: []
      };
    }

    const metrics = b.getInteractionMetrics ? b.getInteractionMetrics() : window.interactionMetrics;
    if (metrics) {
      if (!Array.isArray(metrics.uniqueFaqIds)) metrics.uniqueFaqIds = [];
      if (typeof metrics.customQuestions !== "number") metrics.customQuestions = 0;
      if (typeof metrics.questionsAsked !== "number") metrics.questionsAsked = 0;
      if (typeof metrics.totalInteractions !== "number") metrics.totalInteractions = 0;
      if (!Array.isArray(metrics.questionLog)) metrics.questionLog = [];
    }

    return { lesson, prog, metrics };
  }

  function isAllSectionsCompleted() {
    const ctx = ensureProgressInitialized();
    if (!ctx) return false;
    const { lesson, prog } = ctx;
    if (!Array.isArray(lesson.sections) || lesson.sections.length === 0) return false;
    return lesson.sections.every((sec, idx) => prog.sections[idx] && prog.sections[idx].completed);
  }

  function isTeacherPreviewUnlocked() {
    return localStorage.getItem("KNTT_TEACHER_PREVIEW_UNLOCK") === "true";
  }

  // =========================================================================
  // 3. RENDER PANEL LÝ THUYẾT MỤC k: (a), (b), (c), (d), (e) + STEPPER TUẦN TỰ
  // =========================================================================
  function renderUpgradedTheoryPanel() {
    const container = document.getElementById("panel-theory");
    if (!container) return;
    const b = getBridge();
    let lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    if (!lesson || !lesson.sections || lesson.sections.length === 0) return;

    if (lesson.isChapterReview) {
      // Giữ nguyên logic Bài tập cuối chương
      const secIndex = (b.getDemoState ? b.getDemoState() : window.demoState).sectionIndex || 0;
      const curSec = lesson.sections[secIndex] || lesson.sections[0];
      container.innerHTML = curSec.theory || "";
      safeRenderMath(container);
      return;
    }

    enrichLessonObject(lesson);
    const ctx = ensureProgressInitialized();
    const prog = ctx.prog;
    const metrics = ctx.metrics;
    const state = b.getDemoState ? b.getDemoState() : window.demoState;
    const sInfo = b.getStudentInfo ? b.getStudentInfo() : window.studentInfo || {};
    const secIndex = Math.min(state.sectionIndex || 0, lesson.sections.length - 1);
    const curSec = lesson.sections[secIndex];
    const totalSecs = lesson.sections.length;
    const secProg = prog.sections[secIndex] || { attempted: 0, correct: 0, earnedScore: 0, completed: false };

    const studentName = sInfo.name || "Em";
    const studentClass = sInfo.class || "12A1";
    const blocks = extractBlocksFromSection(curSec);
    const forms = curSec.forms || [];
    const faqs = curSec.faqs || [];
    const allSecsDone = isAllSectionsCompleted();

    // Assigned Flipped Classroom banner if active
    const assignedBanner =
      typeof window.getActiveFlippedAssignmentBannerHTML === "function"
        ? window.getActiveFlippedAssignmentBannerHTML(lesson)
        : "";

    // Sequential Progress Stepper Bar
    let stepperHTML = `
      <div class="bg-white rounded-2xl border-2 border-indigo-200 p-3 sm:p-4 shadow-xs not-prose">
        <div class="flex items-center justify-between gap-2 mb-2.5 flex-wrap">
          <div class="text-xs sm:text-sm font-black text-indigo-950 flex items-center gap-1.5">
            <i class="fa-solid fa-route text-indigo-600"></i>
            <span>LỘ TRÌNH HỌC TUẦN TỰ THEO MỤC:</span>
          </div>
          <span class="text-xs font-bold text-slate-500">
            Hoàn thành 4 câu trắc nghiệm mỗi mục để mở khóa mục tiếp theo & Bài KT chốt bài
          </span>
        </div>
        <div class="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1">
    `;

    lesson.sections.forEach((s, idx) => {
      const p = prog.sections[idx] || {};
      const unlocked = idx <= prog.unlockedSectionIndex || p.completed || isTeacherPreviewUnlocked();
      const isActive = idx === secIndex;
      const doneCount = Object.keys(prog.mcqScores || {}).filter((k) => k.startsWith(`sec_${idx}_q_`)).length;

      let cls = "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed";
      let icon = '<i class="fa-solid fa-lock text-[11px]"></i>';
      if (p.completed) {
        cls = isActive
          ? "bg-emerald-600 text-white border-emerald-700 shadow-sm cursor-pointer ring-2 ring-emerald-300"
          : "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 cursor-pointer";
        icon = '<i class="fa-solid fa-circle-check text-[11px]"></i>';
      } else if (unlocked) {
        cls = isActive
          ? "bg-indigo-600 text-white border-indigo-700 shadow-sm cursor-pointer ring-2 ring-indigo-300"
          : "bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100 cursor-pointer";
        icon = '<i class="fa-solid fa-play text-[10px]"></i>';
      }

      stepperHTML += `
        <button type="button" onclick="window.goToSgkSection(${idx})"
          class="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 transition ${cls}">
          ${icon}
          <span>Mục ${s.sectionNumber || idx + 1} (${doneCount}/4)</span>
        </button>
        <i class="fa-solid fa-chevron-right text-[10px] text-slate-300 shrink-0"></i>
      `;
    });

    const closingUnlocked = allSecsDone || isTeacherPreviewUnlocked();
    const closingDone = prog.closingQuiz && prog.closingQuiz.submitted;
    stepperHTML += `
        <button type="button" onclick="window.openClosingQuizTab()"
          class="px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 shrink-0 transition ${
            closingDone
              ? "bg-emerald-600 text-white border-emerald-700 cursor-pointer"
              : closingUnlocked
              ? "bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-500 cursor-pointer shadow-xs"
              : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
          }">
          <i class="fa-solid ${closingDone ? "fa-check-double" : closingUnlocked ? "fa-unlock" : "fa-lock"} text-[11px]"></i>
          <span>KT Ngắn Chốt Bài</span>
        </button>
      </div>
    </div>`;

    // Block (a): Tóm tắt kiến thức cơ bản theo SGK KNTT
    const blockA = `
      <div id="sec-block-a" class="p-4 sm:p-6 bg-gradient-to-br from-indigo-50/90 via-white to-blue-50/70 border-2 border-indigo-300 rounded-2xl space-y-3 shadow-sm">
        <div class="flex items-center justify-between gap-2 pb-2 border-b border-indigo-200 flex-wrap">
          <div class="flex items-center gap-2.5 text-indigo-950 font-black text-[14pt] sm:text-[15pt]">
            <span class="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm font-black shrink-0">(a)</span>
            <span>TÓM TẮT KIẾN THỨC CƠ BẢN THEO SGK KẾT NỐI TRI THỨC</span>
          </div>
        </div>
        <div class="space-y-2.5 text-[13pt] sm:text-[13.5pt] text-slate-800 leading-relaxed prose-math">
          ${blocks.sgkHtml || "<p>Kiến thức trọng tâm chuẩn SGK Kết nối tri thức.</p>"}
        </div>
        ${
          blocks.noteHtml
            ? `<div class="mt-3 p-3.5 bg-sky-50/90 border border-sky-200 rounded-xl space-y-1.5">
                <div class="font-bold text-sky-950 text-xs sm:text-sm flex items-center gap-1.5">
                  <i class="fa-solid fa-circle-exclamation text-sky-600"></i>
                  <span>Lưu ý quan trọng khi áp dụng:</span>
                </div>
                <ul class="list-disc ml-5 space-y-1 text-sky-950 text-[12.5pt]">${blocks.noteHtml}</ul>
              </div>`
            : ""
        }
        ${
          blocks.tipHtml
            ? `<div class="mt-2 p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-amber-950 text-[12.5pt]">
                <span class="font-bold"><i class="fa-solid fa-lightbulb text-amber-600 mr-1"></i>Ghi nhớ nhanh:</span>
                <ul class="list-disc ml-5 mt-1 space-y-1">${blocks.tipHtml}</ul>
              </div>`
            : ""
        }
      </div>
    `;

    // Block (b): Các dạng toán thường gặp + Ví dụ minh họa điển hình kèm lời giải chi tiết
    const formsHtml = forms
      .map(
        (fm, fIdx) => `
      <div class="bg-white rounded-2xl border border-emerald-200 p-4 sm:p-5 shadow-2xs space-y-3">
        <div class="flex items-start justify-between gap-2">
          <h4 class="font-black text-emerald-950 text-[13.5pt] sm:text-[14pt] flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-xs font-black shrink-0">Dạng ${fIdx + 1}</span>
            <span>${fm.title.replace(/^Dạng\s*\d+\s*:\s*/i, "")}</span>
          </h4>
        </div>
        <div class="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200/80 text-[12.5pt] text-slate-800 leading-relaxed">
          <strong class="text-emerald-900"><i class="fa-solid fa-compass-drafting mr-1.5 text-emerald-600"></i>Phương pháp giải:</strong>
          <div class="mt-1">${formatRichMathText(fm.method)}</div>
        </div>
        <div class="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
          <div class="text-[12.5pt] font-bold text-indigo-950">
            <span class="inline-block px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-black mr-1.5">Ví dụ minh họa</span>
            <span>${formatRichMathText(fm.example && fm.example.problem)}</span>
          </div>
          <div class="pt-2 border-t border-slate-200 text-[12.5pt] text-slate-800 leading-relaxed">
            <div class="font-bold text-emerald-800 mb-1"><i class="fa-solid fa-pen-fancy mr-1"></i>Lời giải chi tiết:</div>
            <div>${formatRichMathText(fm.example && fm.example.solution)}</div>
          </div>
        </div>
      </div>
    `
      )
      .join("");

    const blockB = `
      <div id="sec-block-b" class="p-4 sm:p-6 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/70 border-2 border-emerald-300 rounded-2xl space-y-3.5 shadow-sm">
        <div class="flex items-center gap-2.5 text-emerald-950 font-black text-[14pt] sm:text-[15pt] pb-2 border-b border-emerald-200">
          <span class="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-sm font-black shrink-0">(b)</span>
          <span>CÁC DẠNG TOÁN THƯỜNG GẶP & VÍ DỤ MINH HỌA CHI TIẾT</span>
        </div>
        <div class="space-y-3.5 prose-math">${formsHtml}</div>
      </div>
    `;

    // Block (c): Các sai lầm thường gặp
    const blockC = `
      <div id="sec-block-c" class="p-4 sm:p-6 bg-gradient-to-br from-rose-50/90 via-white to-red-50/60 border-2 border-rose-300 rounded-2xl space-y-3 shadow-sm">
        <div class="flex items-center gap-2.5 text-rose-950 font-black text-[14pt] sm:text-[15pt] pb-2 border-b border-rose-200">
          <span class="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center text-sm font-black shrink-0">(c)</span>
          <span>CÁC SAI LẦM THƯỜNG GẶP CẦN TRÁNH</span>
        </div>
        <ul class="text-[13pt] sm:text-[13.5pt] text-rose-950 space-y-2 ml-5 list-disc leading-relaxed prose-math">
          ${blocks.mistakeHtml || "<li>Kiểm tra kỹ điều kiện xác định và đọc đúng câu hỏi trước khi kết luận.</li>"}
        </ul>
      </div>
    `;

    // Block (d): Nút "Em muốn hỏi thầy trợ lý" -> 5 câu hỏi thường gặp + ô hỏi thêm
    const faqButtonsHtml = faqs
      .map((fq, qIdx) => {
        const faqKey = `sec_${secIndex}_faq_${qIdx}`;
        const isViewed = metrics && Array.isArray(metrics.uniqueFaqIds) && metrics.uniqueFaqIds.includes(faqKey);
        return `
        <div class="rounded-xl border ${isViewed ? "border-indigo-400 bg-indigo-50/70" : "border-slate-200 bg-white"} overflow-hidden transition">
          <button type="button" onclick="window.toggleSectionFaq(${secIndex}, ${qIdx})"
            class="w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-indigo-50/60 cursor-pointer transition">
            <span class="font-bold text-xs sm:text-[12.5pt] text-indigo-950 flex items-center gap-2">
              <span class="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-black text-xs flex items-center justify-center shrink-0">${qIdx + 1}</span>
              <span>${fq.q}</span>
            </span>
            <span class="text-xs font-bold shrink-0 ${isViewed ? "text-emerald-700" : "text-indigo-600"}">
              ${isViewed ? "✓ Đã xem" : "Xem đáp án"}
            </span>
          </button>
          <div id="faq-answer-${secIndex}-${qIdx}" class="${isViewed ? "" : "hidden"} px-4 pb-3.5 pt-2 bg-white border-t border-indigo-100 text-[12.5pt] text-slate-800 leading-relaxed prose-math">
            <div class="font-bold text-emerald-800 text-xs mb-1"><i class="fa-solid fa-chalkboard-user mr-1"></i>Thầy Thuấn Phan giải đáp ngay:</div>
            <div>${formatRichMathText(fq.a)}</div>
          </div>
        </div>
      `;
      })
      .join("");

    const customLogHtml = ((metrics && metrics.questionLog) || [])
      .filter((item) => item.sectionNumber === (curSec.sectionNumber || secIndex + 1))
      .map(
        (item) => `
      <div class="p-3 bg-white rounded-xl border border-sky-200 space-y-1.5 text-[12pt]">
        <div class="font-bold text-indigo-900"><i class="fa-solid fa-user-graduate text-sky-600 mr-1"></i>Em hỏi: ${escapeHtml(item.question)}</div>
        <div class="text-slate-800 pl-3 border-l-2 border-emerald-400 prose-math">${item.answerHtml}</div>
      </div>
    `
      )
      .join("");

    const interTotal = metrics ? metrics.totalInteractions || 0 : 0;

    const blockD = `
      <div id="sec-block-d" class="p-4 sm:p-6 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/60 border-2 border-amber-300 rounded-2xl space-y-3.5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 text-amber-950 font-black text-[14pt] sm:text-[15pt]">
            <span class="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center text-sm font-black shrink-0">(d)</span>
            <span>TRỢ LÝ GIẢI ĐÁP THẮC MẮC MỤC ${curSec.sectionNumber || secIndex + 1}</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-bold">
              💬 Đã ghi nhận: <span id="inline-interaction-count">${interTotal}</span> lượt tương tác
            </span>
            <button type="button" id="btn-toggle-assistant-drawer" onclick="window.toggleSectionAssistantPanel(${secIndex})"
              class="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer active:scale-95">
              <i class="fa-solid fa-hand-sparkles"></i>
              <span>Em muốn hỏi thầy trợ lý</span>
            </button>
          </div>
        </div>

        <div id="section-assistant-drawer" class="hidden space-y-3.5 pt-2 border-t border-amber-200">
          <div class="text-xs sm:text-sm font-bold text-indigo-950 flex items-center gap-1.5">
            <i class="fa-solid fa-bolt text-amber-600"></i>
            <span>5 câu hỏi thường gặp nhất của mục này (Bấm câu nào hiện đáp án ngay lập tức):</span>
          </div>
          <div class="space-y-2">${faqButtonsHtml}</div>

          <div class="p-3.5 bg-sky-50/80 rounded-xl border border-sky-200 space-y-2.5">
            <label for="section-custom-question-input" class="block text-xs sm:text-sm font-black text-sky-950">
              <i class="fa-solid fa-comment-dots text-sky-600 mr-1"></i>
              <span>Ô hỏi thêm Thầy trợ lý (ghi nhận lượt tương tác tích cực 10% điểm buổi học):</span>
            </label>
            <div class="flex flex-col sm:flex-row gap-2">
              <input type="text" id="section-custom-question-input"
                placeholder="Gõ câu hỏi riêng của em về Mục ${curSec.sectionNumber || secIndex + 1} (ví dụ: Vì sao bước này có dấu bằng?)"
                class="flex-1 px-3.5 py-2.5 rounded-xl border border-sky-300 bg-white text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                onkeydown="if(event.key==='Enter'){event.preventDefault();window.submitSectionCustomQuestion(${secIndex});}" />
              <button type="button" onclick="window.submitSectionCustomQuestion(${secIndex})"
                class="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-sm transition cursor-pointer shrink-0 active:scale-95">
                <i class="fa-solid fa-paper-plane mr-1"></i>Gửi câu hỏi
              </button>
            </div>
            <div id="section-custom-answers-list" class="space-y-2">${customLogHtml}</div>
          </div>
        </div>
      </div>
    `;

    // Block (e): Nút vào 4 câu trắc nghiệm luyện tập của mục
    const doneMcqs = Object.keys(prog.mcqScores || {}).filter((k) => k.startsWith(`sec_${secIndex}_q_`)).length;
    const blockE = `
      <div id="sec-block-e" class="p-4 sm:p-5 bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 text-white rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-3 not-prose">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center">(e)</span>
            <span class="font-black text-sm sm:text-base">LUYỆN TẬP 4 CÂU TRẮC NGHIỆM MỤC ${curSec.sectionNumber || secIndex + 1}</span>
          </div>
          <p class="text-xs sm:text-sm text-indigo-100">
            Tiến độ: <strong>${doneMcqs}/4 câu</strong> • Chấm 4 mức: Đúng lần 1 (100%) → Gợi ý 1 (75%) → Gợi ý 2 (50%) → Đáp án chi tiết (0%).
          </p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <button type="button" onclick="window.handleGoToMCQ(${Math.min(doneMcqs, 3)})"
            class="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer active:scale-95">
            <span>${secProg.completed ? "Xem lại 4 câu trắc nghiệm" : doneMcqs > 0 ? `Làm tiếp Câu ${doneMcqs + 1}/4` : "Bắt đầu 4 câu trắc nghiệm"}</span>
            <i class="fa-solid fa-arrow-right"></i>
          </button>
          ${
            secProg.completed && secIndex < totalSecs - 1
              ? `<button type="button" onclick="window.goToSgkSection(${secIndex + 1})"
                  class="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs sm:text-sm shadow-md transition cursor-pointer">
                  Mục ${secIndex + 2} ⏩
                </button>`
              : ""
          }
          ${
            allSecsDone
              ? `<button type="button" onclick="window.openClosingQuizTab()"
                  class="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs sm:text-sm shadow-md transition cursor-pointer">
                  Làm Bài KT Chốt Bài 📝
                </button>`
              : ""
          }
        </div>
      </div>
    `;

    // Header Banner
    const headerBanner = `
      <div class="p-3.5 sm:p-4 bg-gradient-to-r from-indigo-900 via-purple-900 to-indigo-950 rounded-2xl text-white shadow-md flex flex-wrap items-center justify-between gap-3 border-2 border-amber-400 not-prose">
        <div>
          <div class="text-[10.5pt] font-black text-amber-300 uppercase tracking-wider">
            SGK KẾT NỐI TRI THỨC • ${studentClass} • Thầy Phan Đình Thuấn
          </div>
          <h3 class="text-base sm:text-xl font-black text-white mt-0.5">${curSec.sectionTitle || `Mục ${curSec.sectionNumber}`}</h3>
          <p class="text-xs text-indigo-200 mt-0.5">Xin chào <strong>${escapeHtml(studentName)}</strong> — Học tuần tự (a) → (b) → (c) → (d) → (e) để mở khóa mục kế tiếp.</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="window.scrollTo({top:0}); document.getElementById('sec-block-b')?.scrollIntoView({behavior:'smooth'})"
            class="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer">
            Dạng toán (b)
          </button>
          <button type="button" onclick="window.toggleSectionAssistantPanel(${secIndex}, true)"
            class="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer">
            🙋 Hỏi thầy trợ lý
          </button>
        </div>
      </div>
    `;

    container.innerHTML = `
      <div class="max-w-5xl mx-auto space-y-4 font-serif theory-expanded-card pb-8">
        ${assignedBanner}
        ${stepperHTML}
        ${headerBanner}
        ${blockA}
        ${blockB}
        ${blockC}
        ${blockD}
        ${blockE}
      </div>
    `;

    safeRenderMath(container);

    const badgeSec = document.getElementById("tab-badge-section");
    if (badgeSec) badgeSec.textContent = `Mục ${curSec.sectionNumber || secIndex + 1}`;
    const badgeMcq = document.getElementById("tab-badge-mcq");
    if (badgeMcq) badgeMcq.textContent = `${Math.min(doneMcqs + 1, 4)}/4`;
    updateClosingTabBadge();
  }

  function updateClosingTabBadge() {
    const labelTf = document.getElementById("tab-label-tf");
    const badgeTf = document.getElementById("tab-badge-tf");
    const focusClosingBtn = document.getElementById("sgk-focus-btn-closing");
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    if (!lesson || lesson.isChapterReview || lesson.isGraduationExam || lesson.isPeriodicExam) return;

    const done = isAllSectionsCompleted() || isTeacherPreviewUnlocked();
    if (labelTf) labelTf.textContent = "3. Bài KT Chốt Bài";
    if (badgeTf) {
      badgeTf.textContent = done ? "Mở khóa" : "🔒 Khóa";
      badgeTf.className = done
        ? "bg-emerald-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black"
        : "bg-indigo-800 text-amber-300 text-[10px] px-1.5 py-0.2 rounded-full font-bold border border-indigo-400/40";
    }
    if (focusClosingBtn) {
      focusClosingBtn.innerHTML = done ? "<span>📝 KT Chốt bài</span>" : "<span>🔒 KT Chốt bài</span>";
      focusClosingBtn.className = done
        ? "px-2.5 py-1 rounded-lg text-xs font-black transition cursor-pointer flex items-center gap-1 whitespace-nowrap bg-emerald-500 hover:bg-emerald-400 text-white shadow-xs"
        : "px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1 whitespace-nowrap bg-indigo-900/90 hover:bg-indigo-800 text-amber-200 border border-indigo-700";
    }
  }

  // Toggle Assistant Drawer & FAQs
  window.toggleSectionAssistantPanel = function (secIndex, forceOpen) {
    const drawer = document.getElementById("section-assistant-drawer");
    if (!drawer) return;
    if (forceOpen === true) {
      drawer.classList.remove("hidden");
      drawer.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      drawer.classList.toggle("hidden");
    }
    safeRenderMath(drawer);
  };

  window.toggleSectionFaq = function (secIndex, qIdx) {
    const ctx = ensureProgressInitialized();
    if (!ctx) return;
    const { metrics } = ctx;
    const ansEl = document.getElementById(`faq-answer-${secIndex}-${qIdx}`);
    if (ansEl) {
      ansEl.classList.remove("hidden");
      safeRenderMath(ansEl);
    }
    const faqKey = `sec_${secIndex}_faq_${qIdx}`;
    if (metrics && !metrics.uniqueFaqIds.includes(faqKey)) {
      metrics.uniqueFaqIds.push(faqKey);
      metrics.questionsAsked++;
      metrics.totalInteractions++;
      const cntEl = document.getElementById("inline-interaction-count");
      if (cntEl) cntEl.textContent = String(metrics.totalInteractions);
      if (window.updateSgkFocusNav) window.updateSgkFocusNav();
    }
    // Re-style button badge immediately
    const parentCard = ansEl ? ansEl.parentElement : null;
    if (parentCard) {
      parentCard.classList.remove("border-slate-200", "bg-white");
      parentCard.classList.add("border-indigo-400", "bg-indigo-50/70");
      const statusSpan = parentCard.querySelector("button span:last-child");
      if (statusSpan) {
        statusSpan.textContent = "✓ Đã xem";
        statusSpan.className = "text-xs font-bold shrink-0 text-emerald-700";
      }
    }
  };

  window.submitSectionCustomQuestion = async function (secIndex) {
    const input = document.getElementById("section-custom-question-input");
    const listEl = document.getElementById("section-custom-answers-list");
    if (!input || !listEl) return;
    const userText = input.value.trim();
    if (!userText) {
      input.focus();
      return;
    }

    const ctx = ensureProgressInitialized();
    const b = getBridge();
    const lesson = ctx.lesson;
    const metrics = ctx.metrics;
    const curSec = lesson.sections[secIndex] || lesson.sections[0];
    const sInfo = b.getStudentInfo ? b.getStudentInfo() : window.studentInfo || {};
    const studentName = sInfo.name || "Em";

    input.value = "";
    metrics.customQuestions++;
    metrics.questionsAsked++;
    metrics.totalInteractions++;
    const cntEl = document.getElementById("inline-interaction-count");
    if (cntEl) cntEl.textContent = String(metrics.totalInteractions);

    // Loading placeholder
    const tempId = "custom-q-" + Date.now();
    const loadingDiv = document.createElement("div");
    loadingDiv.id = tempId;
    loadingDiv.className = "p-3 bg-white rounded-xl border border-sky-200 space-y-1.5 text-[12pt]";
    loadingDiv.innerHTML = `
      <div class="font-bold text-indigo-900"><i class="fa-solid fa-user-graduate text-sky-600 mr-1"></i>Em hỏi: ${escapeHtml(userText)}</div>
      <div class="text-slate-500 italic text-xs"><i class="fa-solid fa-spinner fa-spin mr-1"></i>Thầy trợ lý đang trả lời...</div>
    `;
    listEl.appendChild(loadingDiv);

    // Generate answer via Gemini API if available, otherwise local mathematical pedagogical engine
    let answerHtml = "";
    try {
      const apiKey = typeof window.getActiveGeminiApiKey === "function" ? window.getActiveGeminiApiKey() : null;
      if (apiKey && typeof window.fetchGeminiSSEStream === "function" && typeof window.isUserAuthenticated === "function" && window.isUserAuthenticated()) {
        const model = window.selectedModel || "gemini-2.5-flash";
        const systemText = `Bạn là Thầy Phan Đình Thuấn, giáo viên Toán THPT bộ sách Kết nối tri thức. Học sinh đang học "${lesson.lessonTitle}" (${lesson.grade}), "${curSec.sectionTitle}". Hãy giải đáp ngắn gọn, rõ ràng, chuẩn LaTeX ($...$ và $$...$$), không bỏ qua bước biến đổi quan trọng.`;
        const payload = {
          contents: [{ role: "user", parts: [{ text: `${systemText}\n\nCâu hỏi của học sinh ${studentName}: ${userText}` }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 900 }
        };
        let collected = "";
        await window.fetchGeminiSSEStream(apiKey, model, payload, (delta) => {
          collected += delta;
        });
        if (collected.trim().length > 15) {
          answerHtml = typeof window.parseMarkdownWithMath === "function" ? window.parseMarkdownWithMath(collected) : formatRichMathText(collected);
        }
      }
    } catch (e) {
      console.warn("Inline Gemini fallback to local math assistant:", e);
    }

    if (!answerHtml) {
      // Check FAQ semantic overlap first, then local pedagogical answer
      const faqMatch = (curSec.faqs || []).find((f) =>
        userText.toLowerCase().split(/\s+/).filter((w) => w.length > 3).some((w) => f.q.toLowerCase().includes(w))
      );
      if (typeof window.getLocalPedagogicalAnswer === "function") {
        const localData = window.getLocalPedagogicalAnswer(userText, studentName, curSec, (curSec.mcqs || [])[0]);
        answerHtml = localData.contentHtml;
        if (faqMatch) {
          answerHtml += `<div class="mt-2 p-2.5 bg-indigo-50 rounded-lg border border-indigo-200 text-xs"><strong>Gợi ý liên quan:</strong> ${formatRichMathText(faqMatch.a)}</div>`;
        }
      } else if (faqMatch) {
        answerHtml = formatRichMathText(faqMatch.a);
      } else {
        answerHtml = `Thầy đã ghi nhận câu hỏi của em về <strong>${escapeHtml(curSec.sectionTitle)}</strong>. Em hãy đối chiếu lại công thức ở phần (a) và các bước giải ở ví dụ phần (b) để áp dụng chuẩn xác nhé!`;
      }
    }

    metrics.questionLog.push({
      sectionNumber: curSec.sectionNumber || secIndex + 1,
      question: userText,
      answerHtml,
      timestamp: new Date().toISOString()
    });

    loadingDiv.innerHTML = `
      <div class="font-bold text-indigo-900"><i class="fa-solid fa-user-graduate text-sky-600 mr-1"></i>Em hỏi: ${escapeHtml(userText)}</div>
      <div class="text-slate-800 pl-3 border-l-2 border-emerald-400 prose-math">${answerHtml}</div>
    `;
    safeRenderMath(loadingDiv);
  };

  // =========================================================================
  // 4. LUYỆN TẬP 4 CÂU TRẮC NGHIỆM CỦA MỤC (100% -> 75% -> 50% -> 0%)
  // =========================================================================
  function renderUpgradedMCQPanel() {
    const container = document.getElementById("panel-mcq");
    if (!container) return;
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    if (!lesson || !lesson.sections || lesson.sections.length === 0) return;

    if (lesson.isChapterReview) {
      if (typeof window.renderChapterReviewMCQPanel === "function") {
        window.renderChapterReviewMCQPanel(container);
      }
      return;
    }

    enrichLessonObject(lesson);
    const ctx = ensureProgressInitialized();
    const prog = ctx.prog;
    const state = b.getDemoState ? b.getDemoState() : window.demoState;
    const secIndex = Math.min(state.sectionIndex || 0, lesson.sections.length - 1);
    const curSec = lesson.sections[secIndex];
    const totalSecMCQs = 4;
    const mcqIdx = Math.min(state.mcqIndex || 0, totalSecMCQs - 1);
    const curMcq = curSec.mcqs[mcqIdx];

    const badgeMcq = document.getElementById("tab-badge-mcq");
    if (badgeMcq) badgeMcq.textContent = `${mcqIdx + 1}/4`;

    if (state.isWaitingSectionFeedback) {
      const isLastSection = secIndex >= lesson.sections.length - 1;
      const secProg = prog.sections[secIndex] || { earnedScore: 0, correct: 0 };
      const nextSecNum = secIndex + 2;
      container.innerHTML = `
        <div class="max-w-2xl w-full mx-auto my-auto p-5 sm:p-7 bg-gradient-to-br from-indigo-50 via-purple-50 to-emerald-50 border-2 border-indigo-300 rounded-3xl shadow-lg space-y-4 font-serif text-center">
          <div class="w-16 h-16 rounded-3xl bg-emerald-500 text-white flex items-center justify-center text-3xl font-bold shadow-md mx-auto">🌟</div>
          <h3 class="text-lg sm:text-2xl font-black text-indigo-950">
            Hoàn Thành 4 Câu Luyện Tập ${escapeHtml(curSec.sectionTitle)}!
          </h3>
          <p class="text-sm text-slate-700 font-semibold">
            Kết quả Mục ${curSec.sectionNumber || secIndex + 1}: <strong class="text-emerald-700">${(secProg.earnedScore || 0).toFixed(2)} / 4.00 điểm</strong> (${secProg.correct || 0}/4 câu đạt điểm).
          </p>
          <p class="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto">
            ${
              isLastSection
                ? "Em đã hoàn thành trọn vẹn tất cả các mục của bài học! BÀI KIỂM TRA NGẮN CHỐT BÀI (6 Trắc nghiệm + 2 Đúng/Sai + 4 Trả lời ngắn) đã được mở khóa!"
                : `Thầy đã mở khóa Mục ${nextSecNum}. Mời em tiếp tục học Mục ${nextSecNum} nhé!`
            }
          </p>
          <div class="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            ${
              isLastSection
                ? `<button type="button" onclick="window.openClosingQuizTab()" class="px-6 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-2xl text-sm sm:text-base transition flex items-center justify-center gap-2 shadow-md cursor-pointer active:scale-95">
                    <i class="fa-solid fa-file-pen"></i>
                    <span>Làm BÀI KIỂM TRA NGẮN CHỐT BÀI ngay 📝</span>
                  </button>`
                : `<button type="button" onclick="window.handleProceedToNextSection()" class="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-sm sm:text-base transition flex items-center justify-center gap-2 shadow-md cursor-pointer active:scale-95">
                    <span>Học tiếp Mục ${nextSecNum} SGK ⏩</span>
                  </button>`
            }
            <button type="button" onclick="window.switchStudyTab('theory')" class="px-5 py-3 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold rounded-2xl text-xs sm:text-sm transition cursor-pointer">
              ← Xem lại Lý thuyết Mục ${curSec.sectionNumber || secIndex + 1}
            </button>
          </div>
        </div>
      `;
      safeRenderMath(container);
      return;
    }

    if (!curMcq) return;

    const qKey = `sec_${secIndex}_q_${mcqIdx}`;
    const alreadyScored = prog.mcqScores[qKey] !== undefined;
    const wrongTried = prog.wrongChoices[qKey] || [];
    const attemptsSoFar = prog.mcqAttempts[qKey] || 0;

    const optionLetters = ["A", "B", "C", "D"];
    const themeStyles = [
      { badge: "bg-indigo-100 text-indigo-700 border-indigo-200", border: "border-slate-200 hover:border-indigo-500 hover:bg-indigo-50/60" },
      { badge: "bg-violet-100 text-violet-700 border-violet-200", border: "border-slate-200 hover:border-violet-500 hover:bg-violet-50/60" },
      { badge: "bg-emerald-100 text-emerald-700 border-emerald-200", border: "border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/60" },
      { badge: "bg-amber-100 text-amber-700 border-amber-200", border: "border-slate-200 hover:border-amber-500 hover:bg-amber-50/60" }
    ];

    const rawOpts = curMcq.options || [];
    const optsList = Array.isArray(rawOpts)
      ? rawOpts
      : optionLetters.map((k) => (rawOpts[k] !== undefined ? `${k}. ${rawOpts[k]}` : ""));

    // Tự động chọn bố cục 2x2 trên máy tính khi đáp án gọn/vừa (<= 85 ký tự hiển thị) để hiển thị trọn màn hình ở 100% Zoom
    const maxOptVisualLen = optsList.reduce((mx, raw) => {
      const vis = String(raw || "")
        .replace(/^[A-D]\.\s*/, "")
        .replace(/\\[a-zA-Z]+/g, "x")
        .replace(/[{}$\\]/g, "")
        .trim().length;
      return Math.max(mx, vis);
    }, 0);
    const optGridCls = maxOptVisualLen <= 85 ? "grid grid-cols-1 md:grid-cols-2 gap-2.5" : "grid grid-cols-1 gap-2";

    const optionsHTML = optsList
      .map((optText, i) => {
        const letter = optionLetters[i];
        const style = themeStyles[i];
        const cleanContent = String(optText).replace(/^[A-D]\.\s*/, "");
        const wasWrong = wrongTried.includes(letter);
        const isCorrectRevealed = alreadyScored && letter === curMcq.correct;

        let extraCls = style.border + " bg-white cursor-pointer";
        let tickCls = "border-slate-300 text-transparent";
        let tickIcon = "fa-check";
        if (isCorrectRevealed) {
          extraCls = "border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-400 cursor-default";
          tickCls = "bg-emerald-600 text-white border-emerald-600";
        } else if (wasWrong) {
          extraCls = "border-rose-300 bg-rose-50/70 opacity-75 cursor-not-allowed";
          tickCls = "bg-rose-500 text-white border-rose-500";
          tickIcon = "fa-xmark";
        } else if (alreadyScored) {
          extraCls = "border-slate-200 bg-slate-50 opacity-70 cursor-default";
        }

        return `
        <div id="panel-opt-${letter}" onclick="window.handlePanelMCQChoice('${letter}')" data-letter="${letter}"
          class="panel-mcq-opt w-full py-2.5 px-3.5 rounded-xl border-2 ${extraCls} transition-all duration-150 flex items-center justify-between gap-2.5 group shadow-xs select-none min-h-[48px]">
          <div class="flex items-center gap-2.5 flex-1 min-w-0">
            <span class="w-8 h-8 rounded-lg ${style.badge} font-black text-sm sm:text-base flex items-center justify-center shrink-0 border shadow-xs">${letter}</span>
            <span class="text-[12.5pt] sm:text-[13.5pt] text-slate-800 font-medium flex-1 leading-snug">${cleanContent}</span>
          </div>
          <div class="panel-tick-circle w-6 h-6 rounded-full border ${tickCls} flex items-center justify-center text-xs shrink-0 transition">
            <i class="fa-solid ${tickIcon}"></i>
          </div>
        </div>
      `;
      })
      .join("");

    // Question navigation pills 1..4
    const qPills = [0, 1, 2, 3]
      .map((idx) => {
        const key = `sec_${secIndex}_q_${idx}`;
        const scored = prog.mcqScores[key];
        const isCurrent = idx === mcqIdx;
        let cls = "bg-white text-slate-600 border-slate-300";
        if (scored !== undefined) {
          cls = scored > 0 ? "bg-emerald-100 text-emerald-800 border-emerald-400" : "bg-rose-100 text-rose-800 border-rose-300";
        }
        if (isCurrent) cls = "bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-300";
        return `<button type="button" onclick="window.jumpToSectionMCQ(${idx})" class="px-2.5 py-1 rounded-lg border text-xs font-black cursor-pointer ${cls}">Câu ${idx + 1}</button>`;
      })
      .join("");

    let qText = String(curMcq.question || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/i, "");
    qText = `<strong>Câu ${mcqIdx + 1}:</strong> ${formatRichMathText(qText)}`;

    container.innerHTML = `
      <div class="max-w-5xl w-full mx-auto space-y-2.5 pb-6 font-serif">
        <div class="flex flex-wrap items-center justify-between gap-2 bg-indigo-50/90 px-3 py-1.5 rounded-xl border border-indigo-200 text-xs">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="bg-indigo-700 text-white font-black px-2.5 py-1 rounded-lg shrink-0">Mục ${curSec.sectionNumber || secIndex + 1} • Câu ${mcqIdx + 1}/4</span>
            ${qPills}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="window.switchStudyTab('theory')" class="text-indigo-700 hover:text-indigo-900 bg-white hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 font-bold cursor-pointer">
              <i class="fa-solid fa-book-open mr-1"></i>Xem lại (a)-(d)
            </button>
          </div>
        </div>

        <div class="bg-white rounded-2xl border-2 border-indigo-200 p-3.5 sm:p-4 shadow-sm space-y-2.5">
          <div class="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-500">
            <span class="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold">${escapeHtml(curMcq.formTag || curSec.sectionTitle)}</span>
            <span class="font-bold text-indigo-800">${
              alreadyScored
                ? `Đã chấm: ${(prog.mcqScores[qKey] * 100).toFixed(0)}% điểm câu`
                : attemptsSoFar === 0
                ? "Lần thử 1 (100% điểm)"
                : attemptsSoFar === 1
                ? "Lần thử 2 (75% điểm)"
                : "Lần thử 3 (50% điểm)"
            }</span>
          </div>
          <div class="text-[13.5pt] sm:text-[14.5pt] font-bold text-slate-900 leading-snug">${qText}</div>
          <div class="${optGridCls} pt-1">${optionsHTML}</div>
        </div>

        <div id="panel-mcq-feedback" class="space-y-2"></div>
      </div>
    `;

    // Rehydrate feedback if question already scored or partially attempted
    if (alreadyScored || attemptsSoFar > 0) {
      renderMCQFeedbackState(curMcq, curSec, secIndex, mcqIdx, prog.mcqScores[qKey], attemptsSoFar);
    }

    safeRenderMath(container);
  }

  function renderMCQFeedbackState(curMcq, curSec, secIndex, mcqIdx, scoredVal, attempt) {
    const fb = document.getElementById("panel-mcq-feedback");
    if (!fb) return;
    const b = getBridge();
    const sName = (b.getStudentInfo ? b.getStudentInfo() : window.studentInfo || {}).name || "em";
    const expHtml = formatRichMathText(curMcq.explanation || curMcq.explain || "");
    const hasMore = mcqIdx < 3;
    const nextAction = hasMore ? "window.handleProceedToNextMCQ()" : "window.handleCompleteSectionMCQs()";
    const nextLabel = hasMore
      ? `Câu tiếp theo (${mcqIdx + 2}/4) 👉`
      : `Hoàn thành Mục ${curSec.sectionNumber || secIndex + 1} 👉`;
    const nextBtnColor = hasMore ? "bg-indigo-600 hover:bg-indigo-700" : "bg-emerald-600 hover:bg-emerald-700";
    const inlineNextBtn = `<button type="button" onclick="${nextAction}" class="px-3.5 py-1.5 ${nextBtnColor} text-white font-black rounded-xl text-xs sm:text-sm transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap active:scale-95">${nextLabel}</button>`;
    const nextBtn = `<button type="button" onclick="${nextAction}" class="w-full py-2.5 ${nextBtnColor} text-white font-bold rounded-xl text-sm sm:text-base transition flex items-center justify-center gap-2 shadow-md cursor-pointer active:scale-95">
        <span>${hasMore ? `Làm câu tiếp theo (Câu ${mcqIdx + 2}/4) 👉` : `🎉 Hoàn thành 4 câu Mục ${curSec.sectionNumber || secIndex + 1} 👉`}</span>
      </button>`;

    if (scoredVal !== undefined) {
      if (scoredVal > 0) {
        const pct = Math.round(scoredVal * 100);
        const msg =
          pct === 100
            ? `🎉 Xuất sắc! Thầy khen em <strong>${escapeHtml(sName)}</strong> đã trả lời đúng ngay lần đầu!`
            : pct === 75
            ? `👏 Giỏi lắm! Sau khi vận dụng Gợi ý 1, em <strong>${escapeHtml(sName)}</strong> đã làm đúng!`
            : `✨ Rất tốt! Sau Gợi ý 2, em <strong>${escapeHtml(sName)}</strong> đã kiên trì chọn đúng!`;
        fb.innerHTML = `
          <div class="p-3.5 bg-emerald-50 border-2 border-emerald-300 rounded-2xl shadow-sm space-y-2.5 font-serif">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="text-emerald-900 font-bold text-sm sm:text-base">${msg}</div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">+${pct}% (${scoredVal.toFixed(2)} đ)</span>
                ${inlineNextBtn}
              </div>
            </div>
            <div class="bg-white p-3 rounded-xl border border-emerald-200 text-xs sm:text-sm text-slate-800 leading-relaxed prose-math">
              <div class="font-bold text-emerald-800 mb-1"><i class="fa-solid fa-graduation-cap mr-1"></i>Lời giải chi tiết:</div>
              <div>${expHtml}</div>
            </div>
            ${nextBtn}
          </div>
        `;
      } else {
        fb.innerHTML = `
          <div class="p-3.5 bg-rose-50 border-2 border-rose-300 rounded-2xl shadow-sm space-y-2.5 font-serif">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="text-rose-900 font-bold text-sm sm:text-base">✕ Em đã sai 3 lần ở câu này</div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-200 text-rose-950 border border-rose-300">0% (0.00 đ)</span>
                ${inlineNextBtn}
              </div>
            </div>
            <div class="bg-white p-3 rounded-xl border border-rose-200 text-xs sm:text-sm text-slate-800 leading-relaxed space-y-1.5 prose-math">
              <div class="p-2 bg-rose-50 rounded-lg border border-rose-200 font-bold text-rose-950">✅ Đáp án đúng: <strong>${curMcq.correct}</strong></div>
              <div><strong>Lời giải chi tiết:</strong><br/>${expHtml}</div>
            </div>
            ${nextBtn}
          </div>
        `;
      }
      setTimeout(() => {
        try { fb.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
      }, 60);
    } else if (attempt === 1) {
      fb.innerHTML = `
        <div class="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl shadow-sm space-y-2 font-serif">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-amber-900 font-bold text-sm sm:text-base">💡 Sai lần 1 — Gợi ý 1 từ Thầy trợ lý</span>
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-200 text-amber-900">Đúng lần này nhận 75% điểm</span>
          </div>
          <div class="bg-white p-3 rounded-xl border border-amber-200 text-xs sm:text-sm text-amber-950 prose-math">
            <strong>📌 Gợi ý 1:</strong> ${formatRichMathText(curMcq.hint1)}
          </div>
        </div>
      `;
    } else if (attempt === 2) {
      fb.innerHTML = `
        <div class="p-4 bg-orange-50 border-2 border-orange-300 rounded-2xl shadow-sm space-y-2 font-serif">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <span class="text-orange-900 font-bold text-sm sm:text-base">💡 Sai lần 2 — Gợi ý 2 (bước then chốt)</span>
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-200 text-orange-950">Đúng lần này nhận 50% điểm</span>
          </div>
          <div class="bg-white p-3 rounded-xl border border-orange-200 text-xs sm:text-sm text-orange-950 prose-math">
            <strong>📌 Gợi ý 2:</strong> ${formatRichMathText(curMcq.hint2)}
          </div>
        </div>
      `;
    }
    safeRenderMath(fb);
  }

  function handleUpgradedPanelMCQChoice(letter) {
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    if (!lesson || lesson.isChapterReview) return false;

    const ctx = ensureProgressInitialized();
    const prog = ctx.prog;
    const state = b.getDemoState ? b.getDemoState() : window.demoState;
    const secIndex = Math.min(state.sectionIndex || 0, lesson.sections.length - 1);
    const curSec = lesson.sections[secIndex];
    const mcqIdx = Math.min(state.mcqIndex || 0, 3);
    const curMcq = curSec.mcqs[mcqIdx];
    if (!curMcq) return true;

    const qKey = `sec_${secIndex}_q_${mcqIdx}`;
    if (prog.mcqScores[qKey] !== undefined) return true;

    if (!prog.wrongChoices[qKey]) prog.wrongChoices[qKey] = [];
    if (prog.wrongChoices[qKey].includes(letter)) {
      return true; // Ngăn bấm lại phương án đã thử sai
    }

    prog.mcqAttempts[qKey] = (prog.mcqAttempts[qKey] || 0) + 1;
    const attempt = prog.mcqAttempts[qKey];
    const isCorrect = letter === curMcq.correct;

    if (!isCorrect) {
      prog.wrongChoices[qKey].push(letter);
      if (attempt < 3) {
        renderUpgradedMCQPanel();
        return true;
      }
      // Sai lần 3 -> 0% điểm
      prog.mcqScores[qKey] = 0.0;
      prog.sections[secIndex].mcqDetails[mcqIdx] = {
        questionId: `sec${secIndex + 1}_mcq${mcqIdx + 1}`,
        question: curMcq.question,
        sectionNumber: curSec.sectionNumber || secIndex + 1,
        sectionTitle: curSec.sectionTitle,
        formTag: curMcq.formTag || curSec.sectionTitle,
        isCorrect: false,
        firstTryCorrect: false,
        attempts: 3,
        score: 0.0,
        wrongChoice: letter,
        correctChoice: curMcq.correct
      };
    } else {
      const earned = attempt === 1 ? 1.0 : attempt === 2 ? 0.75 : 0.5;
      prog.mcqScores[qKey] = earned;
      prog.sections[secIndex].mcqDetails[mcqIdx] = {
        questionId: `sec${secIndex + 1}_mcq${mcqIdx + 1}`,
        question: curMcq.question,
        sectionNumber: curSec.sectionNumber || secIndex + 1,
        sectionTitle: curSec.sectionTitle,
        formTag: curMcq.formTag || curSec.sectionTitle,
        isCorrect: true,
        firstTryCorrect: attempt === 1,
        attempts: attempt,
        score: earned,
        correctChoice: curMcq.correct
      };
    }

    // Recalculate section aggregate
    let secCorrect = 0;
    let secScore = 0;
    let secAttempted = 0;
    for (let i = 0; i < 4; i++) {
      const k = `sec_${secIndex}_q_${i}`;
      if (prog.mcqScores[k] !== undefined) {
        secAttempted++;
        secScore += prog.mcqScores[k];
        if (prog.mcqScores[k] > 0) secCorrect++;
      }
    }
    prog.sections[secIndex].attempted = secAttempted;
    prog.sections[secIndex].correct = secCorrect;
    prog.sections[secIndex].earnedScore = Number(secScore.toFixed(2));
    if (secAttempted >= 4) {
      prog.sections[secIndex].completed = true;
      if (secIndex + 1 > prog.unlockedSectionIndex && secIndex + 1 < lesson.sections.length) {
        prog.unlockedSectionIndex = secIndex + 1;
      }
    }

    renderUpgradedMCQPanel();
    updateClosingTabBadge();
    return true;
  }

  window.jumpToSectionMCQ = function (idx) {
    const b = getBridge();
    const state = b.getDemoState ? b.getDemoState() : window.demoState;
    state.isWaitingSectionFeedback = false;
    state.mcqIndex = idx;
    renderUpgradedMCQPanel();
  };

  // =========================================================================
  // 5. BÀI KIỂM TRA NGẮN CHỐT BÀI (6 TN + 2 Đ/S + 4 TLN)
  // =========================================================================
  function renderClosingQuizPanel() {
    const container = document.getElementById("panel-tf");
    if (!container) return;
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    if (!lesson) return;

    // Nếu đang ở chế độ Đề thi / Ôn tập chương / Định kỳ -> giữ panel Đúng/Sai chuẩn đề thi
    if (lesson.isChapterReview || lesson.isGraduationExam || lesson.isPeriodicExam) {
      return false; // Let original renderTFPanel handle exam mode
    }

    enrichLessonObject(lesson);
    const ctx = ensureProgressInitialized();
    const prog = ctx.prog;
    const cq = lesson.closingQuiz || { mcqs: [], tfQuestions: [], saQuestions: [] };
    const cqState = prog.closingQuiz;

    const unlocked = isAllSectionsCompleted() || isTeacherPreviewUnlocked();
    if (!unlocked) {
      const remainingSecs = lesson.sections
        .map((s, idx) => (!prog.sections[idx]?.completed ? `Mục ${s.sectionNumber || idx + 1}` : null))
        .filter(Boolean);
      container.innerHTML = `
        <div class="max-w-2xl mx-auto my-8 p-6 sm:p-8 bg-white rounded-3xl border-2 border-amber-300 shadow-lg text-center space-y-4 font-serif">
          <div class="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-3xl mx-auto">🔒</div>
          <h3 class="text-xl font-black text-indigo-950">BÀI KIỂM TRA NGẮN CHỐT BÀI ĐANG KHÓA</h3>
          <p class="text-sm sm:text-base text-slate-600">
            Em cần hoàn thành đủ <strong>4 câu trắc nghiệm luyện tập</strong> ở tất cả các mục trước khi mở Bài kiểm tra ngắn chốt bài (6 Trắc nghiệm + 2 Đúng/Sai + 4 Trả lời ngắn).
          </p>
          <div class="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs sm:text-sm font-bold text-amber-900">
            Các mục chưa hoàn thành: ${remainingSecs.join(", ")}
          </div>
          <button type="button" onclick="window.switchStudyTab('theory')"
            class="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm cursor-pointer shadow-md">
            ← Quay lại học tiếp theo Mục
          </button>
        </div>
      `;
      return true;
    }

    const mcqs = cq.mcqs || [];
    const tfs = cq.tfQuestions || [];
    const sas = cq.saQuestions || [];
    const submitted = cqState.submitted;

    // Count answered items
    const ansMcqCount = mcqs.filter((_, i) => cqState.mcqAnswers[i]).length;
    const ansTfCount = tfs.reduce(
      (acc, tf, tIdx) => acc + (tf.items || []).filter((it) => cqState.tfAnswers[`${tf.id || tIdx + 1}_${it.label}`]).length,
      0
    );
    const ansSaCount = sas.filter((s, i) => String(cqState.saAnswers[s.id || i + 1] || "").trim().length > 0).length;

    const headerHtml = `
      <div class="bg-gradient-to-r from-indigo-950 via-indigo-900 to-purple-900 text-white p-4 sm:p-5 rounded-2xl shadow-md flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="text-xs font-black text-amber-300 uppercase tracking-wider">MỞ KHÓA SAU KHI HOÀN THÀNH TẤT CẢ CÁC MỤC</div>
          <h3 class="text-base sm:text-xl font-black mt-0.5">BÀI KIỂM TRA NGẮN CHỐT BÀI: ${escapeHtml(lesson.lessonTitle)}</h3>
          <p class="text-xs text-indigo-200 mt-0.5">Gồm 3 phần: 6 Trắc nghiệm (NB, TH) • 2 Đúng/Sai (2 NB + 1 TH + 1 VDT) • 4 Trả lời ngắn (2 TH + 2 VDT) — Tổng 7,00 điểm.</p>
        </div>
        <div class="flex items-center gap-2">
          <span class="px-3 py-1.5 rounded-xl bg-white/15 border border-white/25 text-xs font-bold">
            Tiến độ: ${ansMcqCount + ansTfCount + ansSaCount} / ${mcqs.length + tfs.length * 4 + sas.length} ý
          </span>
          ${
            !submitted
              ? `<button type="button" onclick="window.submitClosingQuiz()" class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-md cursor-pointer">Nộp Bài Chốt Bài</button>`
              : `<button type="button" onclick="window.handleFinishLesson()" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer">Xem Phiếu Đánh Giá 📄</button>`
          }
        </div>
      </div>
    `;

    // Score banner if submitted
    let scoreSummaryHtml = "";
    if (submitted) {
      const sc = cqState.scores;
      scoreSummaryHtml = `
        <div class="p-4 sm:p-5 bg-emerald-50 border-2 border-emerald-400 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div class="space-y-1 text-sm text-emerald-950">
            <div class="font-black text-base sm:text-lg text-emerald-900">🎉 ĐÃ CHẤM BÀI KIỂM TRA NGẮN CHỐT BÀI!</div>
            <div>• Phần I (6 Trắc nghiệm): <strong>${sc.mcqCorrect}/6 câu</strong> (${sc.mcqScore.toFixed(2)} / 3.00 đ)</div>
            <div>• Phần II (2 Đúng/Sai): <strong>${sc.tfCorrectItems}/8 ý</strong> (${sc.tfScore.toFixed(2)} / 2.00 đ)</div>
            <div>• Phần III (4 Trả lời ngắn): <strong>${sc.saCorrect}/4 câu</strong> (${sc.saScore.toFixed(2)} / 2.00 đ)</div>
          </div>
          <div class="text-center space-y-2">
            <div class="text-xs font-bold uppercase text-emerald-800">Tổng điểm bài chốt bài</div>
            <div class="text-3xl font-black text-indigo-950">${sc.totalEarned.toFixed(2)} <span class="text-base font-bold text-slate-600">/ 7.00 đ</span></div>
            <button type="button" onclick="window.handleFinishLesson()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm shadow cursor-pointer">
              📊 Tổng kết Phiếu Đánh Giá Buổi Học
            </button>
          </div>
        </div>
      `;
    }

    // Part I: 6 MCQs
    const part1Html = `
      <div class="bg-white rounded-2xl border-2 border-indigo-200 p-4 sm:p-5 space-y-4 shadow-xs">
        <div class="flex items-center justify-between border-b border-indigo-100 pb-2">
          <h4 class="font-black text-indigo-950 text-sm sm:text-base uppercase">PHẦN I. 6 CÂU TRẮC NGHIỆM NHIỀU LỰA CHỌN (Nhận biết & Thông hiểu — 3,00 điểm)</h4>
          <span class="text-xs font-bold text-indigo-700">${ansMcqCount}/6 câu</span>
        </div>
        ${mcqs
          .map((q, idx) => {
            const chosen = cqState.mcqAnswers[idx];
            const letters = ["A", "B", "C", "D"];
            const opts = Array.isArray(q.options) ? q.options : letters.map((k) => q.options[k] || "");
            const qStem = formatRichMathText(String(q.question || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/i, ""));
            return `
            <div class="p-3.5 rounded-xl border ${submitted ? (chosen === q.correct ? "border-emerald-300 bg-emerald-50/40" : "border-rose-300 bg-rose-50/40") : "border-slate-200 bg-slate-50/50"} space-y-2.5">
              <div class="flex items-center justify-between gap-2 text-xs">
                <span class="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-black">Câu ${idx + 1} • ${q.level || "NB"}</span>
                <span class="text-slate-500 font-semibold">${escapeHtml(q.formTag || "")}</span>
              </div>
              <div class="text-[13pt] font-bold text-slate-900"><strong>Câu ${idx + 1}:</strong> ${qStem}</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${opts
                  .map((oVal, oIdx) => {
                    const L = letters[oIdx];
                    const cleanOpt = String(oVal).replace(/^[A-D]\.\s*/, "");
                    const isSel = chosen === L;
                    const isRight = q.correct === L;
                    let oCls = isSel ? "border-indigo-600 bg-indigo-50 ring-1 ring-indigo-500 font-bold" : "border-slate-200 bg-white hover:border-indigo-300";
                    if (submitted) {
                      if (isRight) oCls = "border-emerald-500 bg-emerald-100/80 font-bold text-emerald-950";
                      else if (isSel && !isRight) oCls = "border-rose-500 bg-rose-100 text-rose-950";
                    }
                    return `
                    <button type="button" ${submitted ? "disabled" : ""} onclick="window.selectClosingQuizMCQ(${idx}, '${L}')"
                      class="text-left p-2.5 rounded-xl border-2 text-[12pt] flex items-center gap-2 transition ${submitted ? "cursor-default" : "cursor-pointer"} ${oCls}">
                      <span class="w-6 h-6 rounded-md bg-slate-100 border border-slate-300 font-black text-xs flex items-center justify-center shrink-0">${L}</span>
                      <span class="flex-1">${cleanOpt}</span>
                    </button>
                  `;
                  })
                  .join("")}
              </div>
              ${
                submitted
                  ? `<div class="p-3 bg-white rounded-xl border border-indigo-200 text-xs sm:text-sm text-slate-800 prose-math">
                      <div class="font-bold ${chosen === q.correct ? "text-emerald-700" : "text-rose-700"} mb-1">
                        ${chosen === q.correct ? "✅ Chính xác (+0.50 đ)" : `❌ Sai (Em chọn ${chosen || "trống"} — Đáp án đúng: ${q.correct})`}
                      </div>
                      <div>${formatRichMathText(q.explanation || "")}</div>
                    </div>`
                  : ""
              }
            </div>
          `;
          })
          .join("")}
      </div>
    `;

    // Part II: 2 TF questions (each 4 items: 2 NB + 1 TH + 1 VDT)
    const part2Html = `
      <div class="bg-white rounded-2xl border-2 border-amber-200 p-4 sm:p-5 space-y-4 shadow-xs">
        <div class="flex items-center justify-between border-b border-amber-100 pb-2">
          <h4 class="font-black text-amber-950 text-sm sm:text-base uppercase">PHẦN II. 2 CÂU ĐÚNG / SAI (Mỗi câu 4 ý: 2 NB + 1 TH + 1 VDT — 2,00 điểm)</h4>
          <span class="text-xs font-bold text-amber-800">${ansTfCount}/${tfs.length * 4} ý</span>
        </div>
        ${tfs
          .map((tf, tIdx) => {
            const tfId = tf.id || tIdx + 1;
            const ctxStem = formatRichMathText(String(tf.context || tf.title || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/i, ""));
            return `
            <div class="p-3.5 rounded-xl border border-amber-200 bg-amber-50/30 space-y-2.5">
              <div class="flex items-center justify-between text-xs">
                <span class="px-2 py-0.5 rounded bg-amber-200 text-amber-950 font-black">Câu ${tIdx + 1} Đúng/Sai</span>
                <span class="text-slate-500 font-semibold">${escapeHtml(tf.formTag || "")}</span>
              </div>
              <div class="text-[13pt] font-bold text-slate-900"><strong>Câu ${tIdx + 1}:</strong> ${ctxStem}</div>
              <div class="space-y-2">
                ${(tf.items || [])
                  .map((it) => {
                    const key = `${tfId}_${it.label}`;
                    const userVal = cqState.tfAnswers[key];
                    const isTrue = it.correct === true || it.correct === "true";
                    const lvlLabel = it.level === "VDT" ? "Vận dụng thấp" : it.level === "TH" ? "Thông hiểu" : "Nhận biết";
                    return `
                    <div class="p-3 bg-white rounded-xl border ${submitted ? (userVal === String(isTrue) ? "border-emerald-400" : "border-rose-400") : "border-slate-200"} space-y-1.5">
                      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div class="text-[12.5pt] text-slate-800 flex-1">
                          <strong class="text-indigo-950">${it.subLabel || it.label + ")"}</strong>
                          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 mx-1">${lvlLabel}</span>
                          <span>${formatRichMathText(it.content)}</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <button type="button" ${submitted ? "disabled" : ""} onclick="window.selectClosingQuizTF('${key}', 'true')"
                            class="px-3.5 py-1.5 rounded-lg border-2 text-xs font-black transition ${submitted ? "cursor-default" : "cursor-pointer"} ${
                              userVal === "true" ? "bg-emerald-600 text-white border-emerald-700" : "bg-slate-50 text-slate-700 border-slate-300 hover:border-emerald-400"
                            }">Đúng</button>
                          <button type="button" ${submitted ? "disabled" : ""} onclick="window.selectClosingQuizTF('${key}', 'false')"
                            class="px-3.5 py-1.5 rounded-lg border-2 text-xs font-black transition ${submitted ? "cursor-default" : "cursor-pointer"} ${
                              userVal === "false" ? "bg-rose-600 text-white border-rose-700" : "bg-slate-50 text-slate-700 border-slate-300 hover:border-rose-400"
                            }">Sai</button>
                        </div>
                      </div>
                      ${
                        submitted
                          ? `<div class="text-xs text-slate-700 pt-1.5 border-t border-slate-100 prose-math">
                              <strong class="${userVal === String(isTrue) ? "text-emerald-700" : "text-rose-700"}">
                                ${userVal === String(isTrue) ? "✅ Đúng" : "❌ Sai"} (Đáp án chuẩn: ${isTrue ? "ĐÚNG" : "SAI"}):
                              </strong>
                              ${formatRichMathText(it.explanation || "")}
                            </div>`
                          : ""
                      }
                    </div>
                  `;
                  })
                  .join("")}
              </div>
            </div>
          `;
          })
          .join("")}
      </div>
    `;

    // Part III: 4 SA questions (2 TH + 2 VDT)
    const part3Html = `
      <div class="bg-white rounded-2xl border-2 border-cyan-200 p-4 sm:p-5 space-y-4 shadow-xs">
        <div class="flex items-center justify-between border-b border-cyan-100 pb-2">
          <h4 class="font-black text-cyan-950 text-sm sm:text-base uppercase">PHẦN III. 4 CÂU TRẢ LỜI NGẮN (2 Thông hiểu + 2 Vận dụng thấp — 2,00 điểm)</h4>
          <span class="text-xs font-bold text-cyan-800">${ansSaCount}/${sas.length} câu</span>
        </div>
        ${sas
          .map((q, idx) => {
            const qId = q.id || idx + 1;
            const val = cqState.saAnswers[qId] || "";
            const isOk = submitted && typeof window.isShortAnswerCorrect === "function" ? window.isShortAnswerCorrect(val, q) : false;
            const qStem = formatRichMathText(String(q.question || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/i, ""));
            return `
            <div class="p-3.5 rounded-xl border ${submitted ? (isOk ? "border-emerald-300 bg-emerald-50/40" : "border-rose-300 bg-rose-50/40") : "border-slate-200 bg-slate-50/50"} space-y-2">
              <div class="flex items-center justify-between text-xs">
                <span class="px-2 py-0.5 rounded bg-cyan-100 text-cyan-900 font-black">Câu ${idx + 1} • ${q.level === "VDT" ? "Vận dụng thấp" : "Thông hiểu"}</span>
                <span class="text-slate-500 font-semibold">${escapeHtml(q.formTag || "")}</span>
              </div>
              <div class="text-[13pt] font-bold text-slate-900"><strong>Câu ${idx + 1}:</strong> ${qStem}</div>
              <div class="flex items-center gap-2">
                <input type="text" ${submitted ? "disabled" : ""} value="${escapeHtml(val)}"
                  oninput="window.updateClosingQuizSA('${qId}', this.value)"
                  placeholder="Nhập đáp số (ví dụ: 5 hoặc -2.5)"
                  class="w-full sm:w-64 px-3.5 py-2 rounded-xl border-2 border-cyan-300 bg-white font-bold text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
              </div>
              ${
                submitted
                  ? `<div class="p-3 bg-white rounded-xl border border-cyan-200 text-xs sm:text-sm text-slate-800 prose-math">
                      <div class="font-bold ${isOk ? "text-emerald-700" : "text-rose-700"} mb-1">
                        ${isOk ? "✅ Chính xác (+0.50 đ)" : `❌ Chưa đúng (Đáp số đúng: ${q.correctAnswer})`}
                      </div>
                      <div>${formatRichMathText(q.explanation || "")}</div>
                    </div>`
                  : ""
              }
            </div>
          `;
          })
          .join("")}
      </div>
    `;

    const bottomActions = `
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 bg-white rounded-2xl border-2 border-indigo-200 shadow-sm">
        <button type="button" onclick="window.switchStudyTab('theory')" class="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm cursor-pointer">
          ← Quay lại Lý thuyết
        </button>
        ${
          !submitted
            ? `<button type="button" onclick="window.submitClosingQuiz()" class="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-700 hover:from-indigo-500 hover:to-purple-600 text-white font-black text-sm sm:text-base shadow-md cursor-pointer">
                NỘP BÀI KIỂM TRA NGẮN CHỐT BÀI ✓
              </button>`
            : `<button type="button" onclick="window.handleFinishLesson()" class="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm sm:text-base shadow-md cursor-pointer">
                📊 Xem Phiếu Đánh Giá Buổi Học (90% + 10%)
              </button>`
        }
      </div>
    `;

    container.innerHTML = `
      <div class="max-w-4xl mx-auto space-y-4 font-serif pb-10">
        ${headerHtml}
        ${scoreSummaryHtml}
        ${part1Html}
        ${part2Html}
        ${part3Html}
        ${bottomActions}
      </div>
    `;
    safeRenderMath(container);
    return true;
  }

  window.openClosingQuizTab = function () {
    if (!isAllSectionsCompleted() && !isTeacherPreviewUnlocked()) {
      alert("Em hãy hoàn thành đủ 4 câu trắc nghiệm ở tất cả các mục trước khi mở Bài kiểm tra ngắn chốt bài nhé!");
      return;
    }
    window.switchStudyTab("tf");
  };

  window.selectClosingQuizMCQ = function (idx, letter) {
    const ctx = ensureProgressInitialized();
    if (!ctx || ctx.prog.closingQuiz.submitted) return;
    ctx.prog.closingQuiz.mcqAnswers[idx] = letter;
    renderClosingQuizPanel();
  };

  window.selectClosingQuizTF = function (key, val) {
    const ctx = ensureProgressInitialized();
    if (!ctx || ctx.prog.closingQuiz.submitted) return;
    ctx.prog.closingQuiz.tfAnswers[key] = val;
    renderClosingQuizPanel();
  };

  window.updateClosingQuizSA = function (qId, val) {
    const ctx = ensureProgressInitialized();
    if (!ctx || ctx.prog.closingQuiz.submitted) return;
    ctx.prog.closingQuiz.saAnswers[qId] = val;
  };

  window.submitClosingQuiz = function () {
    const ctx = ensureProgressInitialized();
    if (!ctx) return;
    const { lesson, prog } = ctx;
    const cq = lesson.closingQuiz || { mcqs: [], tfQuestions: [], saQuestions: [] };
    const cqState = prog.closingQuiz;
    if (cqState.submitted) return;

    const mcqs = cq.mcqs || [];
    const tfs = cq.tfQuestions || [];
    const sas = cq.saQuestions || [];
    const totalExpected = mcqs.length + tfs.length * 4 + sas.length;
    const answered =
      mcqs.filter((_, i) => cqState.mcqAnswers[i]).length +
      tfs.reduce((a, tf, ti) => a + (tf.items || []).filter((it) => cqState.tfAnswers[`${tf.id || ti + 1}_${it.label}`]).length, 0) +
      sas.filter((s, i) => String(cqState.saAnswers[s.id || i + 1] || "").trim().length > 0).length;

    if (answered < totalExpected) {
      if (!confirm(`Em đã làm ${answered}/${totalExpected} ý. Em có chắc muốn nộp Bài kiểm tra ngắn chốt bài ngay bây giờ không?`)) {
        return;
      }
    }

    const itemResults = [];

    // Grade Part I (6 MCQs x 0.50 = 3.00)
    let mcqCorrect = 0;
    mcqs.forEach((q, i) => {
      const ok = cqState.mcqAnswers[i] === q.correct;
      if (ok) mcqCorrect++;
      itemResults.push({
        questionId: `cq_mcq_${i + 1}`,
        question: q.question,
        sectionNumber: q.sectionNumber || 1,
        formTag: q.formTag || "Tổng hợp",
        isCorrect: ok,
        part: "Phần I (TN)"
      });
    });
    const mcqScore = Number((mcqCorrect * 0.5).toFixed(2));

    // Grade Part II (2 TF x 1.00 = 2.00; 0.1 / 0.25 / 0.5 / 1.0)
    let tfScore = 0;
    let tfCorrectItems = 0;
    tfs.forEach((tf, ti) => {
      const tfId = tf.id || ti + 1;
      let qOk = 0;
      (tf.items || []).forEach((it) => {
        const key = `${tfId}_${it.label}`;
        const ok = cqState.tfAnswers[key] === String(it.correct === true || it.correct === "true");
        if (ok) {
          qOk++;
          tfCorrectItems++;
        }
        itemResults.push({
          questionId: `cq_tf_${ti + 1}_${it.label}`,
          question: `${tf.context} (${it.subLabel || it.label + ")"}) ${it.content}`,
          sectionNumber: tf.sectionNumber || 1,
          formTag: tf.formTag || "Tổng hợp",
          isCorrect: ok,
          part: "Phần II (Đ/S)"
        });
      });
      tfScore += qOk === 1 ? 0.1 : qOk === 2 ? 0.25 : qOk === 3 ? 0.5 : qOk === 4 ? 1.0 : 0;
    });
    tfScore = Number(tfScore.toFixed(2));

    // Grade Part III (4 SA x 0.50 = 2.00)
    let saCorrect = 0;
    sas.forEach((q, i) => {
      const qId = q.id || i + 1;
      const val = cqState.saAnswers[qId] || "";
      const ok = typeof window.isShortAnswerCorrect === "function" ? window.isShortAnswerCorrect(val, q) : false;
      if (ok) saCorrect++;
      itemResults.push({
        questionId: `cq_sa_${i + 1}`,
        question: q.question,
        sectionNumber: q.sectionNumber || 1,
        formTag: q.formTag || "Tổng hợp",
        isCorrect: ok,
        part: "Phần III (TLN)"
      });
    });
    const saScore = Number((saCorrect * 0.5).toFixed(2));

    const totalEarned = Number((mcqScore + tfScore + saScore).toFixed(2));
    cqState.submitted = true;
    cqState.scores = { mcqScore, mcqCorrect, tfScore, tfCorrectItems, saScore, saCorrect, totalEarned, totalMax: 7.0 };
    cqState.itemResults = itemResults;

    // Sync to legacy tfExam for compatibility
    prog.tfExam = { submitted: true, correct: tfCorrectItems, total: tfs.length * 4, score: tfScore };

    renderClosingQuizPanel();
    const pTf = document.getElementById("panel-tf");
    if (pTf) pTf.scrollTo({ top: 0, behavior: "smooth" });
  };

  // =========================================================================
  // 6. PHIẾU ĐÁNH GIÁ BUỔI HỌC (90% BÀI LÀM + 10% TƯƠNG TÁC, 5 MỨC XẾP LOẠI)
  // =========================================================================
  function computeUpgradedSessionEvaluation() {
    const b = getBridge();
    if (typeof b.stopStudyTimer === "function") b.stopStudyTimer();

    const ctx = ensureProgressInitialized();
    const lesson = ctx ? ctx.lesson : window.activeLesson;
    const prog = ctx ? ctx.prog : window.demoProgress;
    const metrics = ctx ? ctx.metrics : window.interactionMetrics || {};
    const sInfo = b.getStudentInfo ? b.getStudentInfo() : window.studentInfo || {};
    const elapsed = b.getElapsedSeconds ? b.getElapsedSeconds() : window.studyElapsedSeconds || 0;
    const durationFormatted = typeof b.formatDuration === "function" ? b.formatDuration(elapsed) : `${elapsed} giây`;

    const sections = (lesson && lesson.sections) || [];
    let secWorkEarned = 0;
    let secWorkMax = sections.length * 4.0;
    let totalCorrectCount = 0;
    let totalQuestionCount = sections.length * 4;
    let firstTryCount = 0;
    let hintRecoveredCount = 0;
    let hintFailedCount = 0;
    const sectionRows = [];
    const reminders = [];
    const allItemResults = [];

    sections.forEach((sec, idx) => {
      const p = (prog.sections && prog.sections[idx]) || { attempted: 0, correct: 0, earnedScore: 0, completed: false, mcqDetails: {} };
      const earned = Number(p.earnedScore || 0);
      secWorkEarned += earned;
      totalCorrectCount += p.correct || 0;

      Object.values(p.mcqDetails || {}).forEach((d) => {
        allItemResults.push(d);
        if (d.firstTryCorrect) firstTryCount++;
        else if (d.isCorrect) hintRecoveredCount++;
        else hintFailedCount++;
      });

      const pct = Math.round((earned / 4.0) * 100);
      const passed = p.completed && pct >= 50;
      if (!p.completed) {
        reminders.push(`- **${sec.sectionTitle}:** Em chưa hoàn thành đủ 4 câu trắc nghiệm luyện tập của mục này.`);
      } else if (pct < 50) {
        reminders.push(`- **${sec.sectionTitle}:** Kết quả đạt ${earned.toFixed(2)}/4.00 đ (dưới 50%), cần xem lại dạng toán và ví dụ mục này.`);
      }

      sectionRows.push({
        label: sec.sectionTitle,
        requirement: "Lý thuyết + 4 câu TN luyện tập",
        result: `${p.correct || 0}/4 câu (${earned.toFixed(2)}/4.00 đ)`,
        statusText: passed ? "ĐẠT" : "CHƯA ĐẠT",
        isPassed: passed
      });
    });

    // Closing Quiz part
    const cqState = (prog && prog.closingQuiz) || { submitted: false, scores: {} };
    const cqScores = cqState.scores || {};
    const cqEarned = cqState.submitted ? Number(cqScores.totalEarned || 0) : 0;
    const cqMax = 7.0;
    totalQuestionCount += 12; // 6 MCQ + 2 TF(count as 2 questions or 8 items -> track clearly)
    if (cqState.submitted) {
      totalCorrectCount += (cqScores.mcqCorrect || 0) + (cqScores.saCorrect || 0);
      (cqState.itemResults || []).forEach((it) => allItemResults.push(it));
    } else {
      reminders.push("- **Bài kiểm tra ngắn chốt bài:** Em chưa hoàn thành và nộp bài kiểm tra ngắn cuối bài (6 TN + 2 Đ/S + 4 TLN).");
    }

    const cqPassed = cqState.submitted && cqEarned >= 3.5;
    const cqDetail = {
      label: "Bài kiểm tra ngắn chốt bài (6 TN + 2 Đ/S + 4 TLN)",
      requirement: "6 TN (3đ) + 2 Đ/S (2đ) + 4 TLN (2đ)",
      result: cqState.submitted
        ? `${cqEarned.toFixed(2)} / 7.00 đ (TN: ${cqScores.mcqCorrect}/6, Đ/S: ${cqScores.tfCorrectItems}/8 ý, TLN: ${cqScores.saCorrect}/4)`
        : "Chưa nộp bài (0.00 / 7.00 đ)",
      statusText: cqPassed ? "ĐẠT" : "CHƯA ĐẠT",
      isPassed: cqPassed
    };

    // 1. ĐIỂM BÀI LÀM (CHIẾM 90%)
    const totalWorkEarned = Number((secWorkEarned + cqEarned).toFixed(2));
    const totalWorkMax = Number((secWorkMax + cqMax).toFixed(2));
    const workPercent = totalWorkMax > 0 ? Number(((totalWorkEarned / totalWorkMax) * 100).toFixed(1)) : 0;
    const workPoints9 = Number(((workPercent / 100) * 9.0).toFixed(2));

    // 2. ĐIỂM TƯƠNG TÁC (CHIẾM 10%)
    const faqCount = Array.isArray(metrics.uniqueFaqIds) ? metrics.uniqueFaqIds.length : 0;
    const customQCount = metrics.customQuestions || 0;
    const assistantTotal = faqCount + customQCount;

    // Phần tương tác trợ lý (tối đa 70% của mục tương tác)
    let assistantPart = 0;
    if (assistantTotal >= 3) assistantPart = 70;
    else if (assistantTotal === 2) assistantPart = 50;
    else if (assistantTotal === 1) assistantPart = 30;

    // Phần dùng gợi ý hợp lý (tối đa 30% của mục tương tác)
    let hintPart = 0;
    const totalAttemptedMcqs = firstTryCount + hintRecoveredCount + hintFailedCount;
    if (hintRecoveredCount > 0) {
      hintPart = 30; // Đọc gợi ý 1/2 và tự sửa đúng -> dùng gợi ý hợp lý!
    } else if (totalAttemptedMcqs > 0 && firstTryCount === totalAttemptedMcqs && assistantTotal >= 1) {
      hintPart = 30; // Làm đúng 100% lần 1 & chủ động hỏi trợ lý
    } else if (totalAttemptedMcqs > 0 && firstTryCount === totalAttemptedMcqs) {
      hintPart = 25;
    } else if (hintFailedCount > 0 && assistantTotal > 0) {
      hintPart = 15;
    }

    const interactionPercent = Math.min(100, assistantPart + hintPart);
    const interactionPoints1 = Number(((interactionPercent / 100) * 1.0).toFixed(2));

    let interLevel = "CẦN TÍCH CỰC HƠN 💡";
    if (interactionPercent >= 80) interLevel = "RẤT TÍCH CỰC 🌟";
    else if (interactionPercent >= 55) interLevel = "TÍCH CỰC 🥇";
    else if (interactionPercent >= 30) interLevel = "CƠ BẢN 🥈";

    const interSummary = `Đã mở ${faqCount} câu hỏi thường gặp, hỏi thêm ${customQCount} câu riêng, vận dụng gợi ý sửa đúng ${hintRecoveredCount} câu.`;

    // 3. TỔNG ĐIỂM & XẾP LOẠI 5 MỨC CHUẨN
    const finalPercent = Number((workPercent * 0.9 + interactionPercent * 0.1).toFixed(1));
    const finalScore10 = Number((workPoints9 + interactionPoints1).toFixed(2));

    let rank = "KHÔNG ĐẠT";
    let rankIcon = "⚠️";
    let rankDesc = "Tổng điểm dưới 50%. Em cần học lại kỹ từng mục và làm đầy đủ bài kiểm tra chốt bài.";
    if (finalPercent >= 90) {
      rank = "XUẤT SẮC";
      rankIcon = "🌟";
      rankDesc = `Tổng điểm ${finalPercent}% (≥ 90%). Nắm vững kiến thức và tương tác rất tích cực!`;
    } else if (finalPercent >= 75) {
      rank = "TỐT";
      rankIcon = "🥇";
      rankDesc = `Tổng điểm ${finalPercent}% (từ 75% đến dưới 90%). Kết quả học tập rất tốt!`;
    } else if (finalPercent >= 65) {
      rank = "KHÁ";
      rankIcon = "🥈";
      rankDesc = `Tổng điểm ${finalPercent}% (từ 65% đến dưới 75%). Cần rèn thêm các câu vận dụng.`;
    } else if (finalPercent >= 50) {
      rank = "TRUNG BÌNH";
      rankIcon = "🥉";
      rankDesc = `Tổng điểm ${finalPercent}% (từ 50% đến dưới 65%). Nên xem lại các sai lầm thường gặp.`;
    }

    const evalData = {
      studentId: sInfo.studentId || localStorage.getItem("STUDENT_UNIQUE_ID") || "",
      studentName: sInfo.name || "Học sinh",
      schoolName: sInfo.school || "THPT Kỳ Anh",
      className: sInfo.class || "12A1",
      gradeName: sInfo.grade || "Lớp 12",
      lessonId: lesson ? lesson.id : "",
      lessonTitle: sInfo.lesson || (lesson ? lesson.lessonTitle : "Bài học Toán"),
      durationFormatted,
      durationSeconds: elapsed,
      dateFormatted: new Date().toLocaleDateString("vi-VN", { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
      completedAt: new Date(),
      totalCorrect: totalCorrectCount,
      totalMax: totalQuestionCount,
      // Weighting 90% + 10%
      totalWorkEarned,
      totalWorkMax,
      workPercent,
      workPoints9,
      interactionPercent,
      interactionPoints1,
      totalScoreEarned: finalScore10,
      totalMaxPossibleScore: 10.0,
      overallPercent: finalPercent,
      rank,
      rankIcon,
      rankDesc,
      interactionEval: { level: interLevel, summary: interSummary },
      interactionMetrics: {
        questionsAsked: assistantTotal,
        faqCount,
        customQuestions: customQCount,
        hintRecoveredCount,
        totalInteractions: assistantTotal
      },
      sections: sectionRows,
      tf: cqDetail,
      sa: null,
      reminders,
      itemResults: allItemResults,
      allSectionsDone: isAllSectionsCompleted(),
      closingQuizSubmitted: !!cqState.submitted
    };

    window.lastEvaluationSessionData = evalData;

    // Lưu vào Lịch sử & Lớp học đảo ngược
    try {
      const logRec = {
        id: "log_" + Date.now(),
        studentId: evalData.studentId,
        name: evalData.studentName,
        school: evalData.schoolName,
        class: evalData.className,
        grade: evalData.gradeName,
        lessonId: evalData.lessonId,
        lesson: evalData.lessonTitle,
        timestamp: new Date().toISOString(),
        durationSeconds: elapsed,
        durationFormatted,
        workPercent,
        interactionPercent,
        finalScore10,
        overallPercent: finalPercent,
        tfScore: cqEarned,
        rank,
        passed: finalPercent >= 50,
        interactions: evalData.interactionMetrics,
        itemResults: allItemResults,
        evaluationData: evalData
      };
      if (typeof window.saveStudentStudyRecord === "function") {
        window.saveStudentStudyRecord(logRec);
      }
      if (typeof window.recordFlippedClassroomResult === "function") {
        window.recordFlippedClassroomResult(logRec);
      }
    } catch (e) {
      console.warn("Save evaluation record warning:", e);
    }

    return evalData;
  }

  function generateUpgradedEvaluationMarkdown(data) {
    let md = `# 📋 PHIẾU ĐÁNH GIÁ BUỔI HỌC TOÁN\n\n`;
    md += `- **Học sinh:** ${data.studentName}${data.studentId ? ` (**Mã HS:** ${data.studentId})` : ""} — **Lớp:** ${data.className}\n`;
    md += `- **Bài học:** ${data.lessonTitle}\n`;
    md += `- **Thời gian học thực tế:** ${data.durationFormatted}\n\n`;
    md += `### 🎯 CƠ CẤU CHẤM ĐIỂM BUỔI HỌC (90% BÀI LÀM + 10% TƯƠNG TÁC):\n`;
    md += `- **Điểm bài làm (chiếm 90%):** **${data.workPercent}%** (${data.totalWorkEarned.toFixed(2)}/${data.totalWorkMax.toFixed(2)} đ) → Quy đổi: **${data.workPoints9.toFixed(2)} / 9.00 đ**\n`;
    md += `- **Điểm tương tác (chiếm 10%):** **${data.interactionPercent}%** (${data.interactionEval.summary}) → Quy đổi: **${data.interactionPoints1.toFixed(2)} / 1.00 đ**\n`;
    md += `- **TỔNG ĐIỂM BUỔI HỌC:** **${data.totalScoreEarned.toFixed(2)} / 10.00 điểm** (**${data.overallPercent}%**)\n`;
    md += `- **XẾP LOẠI:** **${data.rank}** ${data.rankIcon}\n\n`;
    md += `<div class="my-3 flex flex-wrap gap-2 not-prose">
      <button type="button" onclick="window.openEvaluationSheetModal()" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs sm:text-sm font-bold cursor-pointer shadow">📄 Xem & Xuất PDF Phiếu Đánh Giá</button>
      <button type="button" onclick="window.copyStudentSubmissionCode()" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-bold cursor-pointer shadow">📤 Sao chép Mã Nộp Bài cho Thầy/Cô</button>
    </div>`;
    return md;
  }

  function renderUpgradedEvaluationSheetHTML(data) {
    const container = document.getElementById("evaluation-sheet-container");
    if (!container) return;

    let tableRows = "";
    let stt = 1;
    (data.sections || []).forEach((sec) => {
      const badgeClass = sec.isPassed ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-rose-100 text-rose-800 border-rose-300";
      tableRows += `
        <tr class="border-b border-slate-300">
          <td class="p-2 border border-slate-300 text-center font-bold">${stt++}</td>
          <td class="p-2 border border-slate-300 font-semibold">${sec.label}</td>
          <td class="p-2 border border-slate-300 text-center text-slate-600">${sec.requirement}</td>
          <td class="p-2 border border-slate-300 text-center font-bold text-slate-800">${sec.result}</td>
          <td class="p-2 border border-slate-300 text-center"><span class="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeClass}">${sec.statusText}</span></td>
        </tr>`;
    });

    if (data.tf) {
      const badgeClass = data.tf.isPassed ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-rose-100 text-rose-800 border-rose-300";
      tableRows += `
        <tr class="border-b border-slate-300">
          <td class="p-2 border border-slate-300 text-center font-bold">${stt++}</td>
          <td class="p-2 border border-slate-300 font-semibold">${data.tf.label}</td>
          <td class="p-2 border border-slate-300 text-center text-slate-600">${data.tf.requirement}</td>
          <td class="p-2 border border-slate-300 text-center font-bold text-slate-800">${data.tf.result}</td>
          <td class="p-2 border border-slate-300 text-center"><span class="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeClass}">${data.tf.statusText}</span></td>
        </tr>`;
    }

    let rankColors = "border-rose-400 bg-rose-50 text-rose-950";
    let rankBadge = "bg-rose-600 text-white border-rose-700";
    if (data.rank === "XUẤT SẮC" || data.rank === "TỐT") {
      rankColors = "border-emerald-400 bg-emerald-50 text-emerald-950";
      rankBadge = "bg-emerald-600 text-white border-emerald-700";
    } else if (data.rank === "KHÁ") {
      rankColors = "border-blue-400 bg-blue-50 text-blue-950";
      rankBadge = "bg-blue-600 text-white border-blue-700";
    } else if (data.rank === "TRUNG BÌNH") {
      rankColors = "border-amber-400 bg-amber-50 text-amber-950";
      rankBadge = "bg-amber-500 text-slate-950 border-amber-600";
    }

    const workPct = data.workPercent !== undefined ? data.workPercent : data.overallPercent || 0;
    const interPct = data.interactionPercent !== undefined ? data.interactionPercent : 0;
    const workPts = data.workPoints9 !== undefined ? data.workPoints9 : Number(((workPct / 100) * 9).toFixed(2));
    const interPts = data.interactionPoints1 !== undefined ? data.interactionPoints1 : Number(((interPct / 100) * 1).toFixed(2));

    container.innerHTML = `
      <div id="printable-evaluation-sheet" class="a4-preview-sheet p-6 sm:p-10 font-serif text-slate-900 bg-white border border-slate-300 rounded-xl shadow-lg">
        <div class="flex justify-between items-start border-b-2 border-slate-900 pb-3 mb-4">
          <div class="text-center w-5/12">
            <p class="text-[11pt] font-bold uppercase">SỞ GIÁO DỤC VÀ ĐÀO TẠO</p>
            <p class="text-[12.5pt] font-black uppercase text-indigo-950">${escapeHtml(data.schoolName)}</p>
            <p class="text-[10pt] text-slate-600">Trợ lý Toán THPT — Thầy Phan Đình Thuấn</p>
          </div>
          <div class="text-center w-6/12">
            <p class="text-[11pt] font-bold uppercase">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
            <p class="text-[11pt] font-bold underline underline-offset-4">Độc lập - Tự do - Hạnh phúc</p>
            <p class="text-[10pt] text-slate-500 italic mt-1">${escapeHtml(data.dateFormatted)}</p>
          </div>
        </div>

        <div class="text-center my-3">
          <h1 class="text-[16pt] sm:text-[18pt] font-black uppercase text-slate-950">PHIẾU ĐÁNH GIÁ KẾT QUẢ BUỔI HỌC TOÁN</h1>
          <p class="text-[11pt] italic text-slate-700">(Bộ sách: Kết nối tri thức với cuộc sống - GDPT 2018)</p>
        </div>

        <div class="my-3 p-3.5 bg-slate-50 rounded-xl border border-slate-300 text-[11.5pt] space-y-1">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
            <div>• <strong>Học sinh:</strong> <span class="font-bold uppercase text-indigo-950">${escapeHtml(data.studentName)}</span>${data.studentId ? ` <span class="font-mono text-xs bg-indigo-100 px-1.5 py-0.5 rounded">${escapeHtml(data.studentId)}</span>` : ""}</div>
            <div>• <strong>Lớp:</strong> <span class="font-bold text-indigo-900">${escapeHtml(data.className)}</span> (${escapeHtml(data.gradeName)})</div>
            <div>• <strong>Bài học:</strong> <span class="font-bold">${escapeHtml(data.lessonTitle)}</span></div>
            <div>• <strong>Thời gian học:</strong> <span class="font-bold">${escapeHtml(data.durationFormatted)}</span></div>
          </div>
        </div>

        <div class="my-3">
          <h3 class="font-bold text-[12pt] text-slate-900 mb-1.5">I. CHI TIẾT KẾT QUẢ HỌC TẬP TỪNG PHẦN:</h3>
          <table class="w-full text-left border-collapse border border-slate-300 text-[11pt]">
            <thead>
              <tr class="bg-indigo-50 text-indigo-950 font-bold">
                <th class="p-2 border border-slate-300 text-center w-10">STT</th>
                <th class="p-2 border border-slate-300">Nội dung</th>
                <th class="p-2 border border-slate-300 text-center">Yêu cầu</th>
                <th class="p-2 border border-slate-300 text-center">Kết quả</th>
                <th class="p-2 border border-slate-300 text-center w-24">Đánh giá</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>

        <div class="my-3 p-4 rounded-xl border-2 ${rankColors}">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1 text-[11.5pt]">
              <div>• <strong>Điểm bài làm (chiếm 90%):</strong> <span class="font-bold">${workPct}%</span> → <strong class="text-indigo-950">${workPts.toFixed(2)} / 9.00 đ</strong></div>
              <div>• <strong>Điểm tương tác (chiếm 10%):</strong> <span class="font-bold">${interPct}%</span> → <strong class="text-indigo-950">${interPts.toFixed(2)} / 1.00 đ</strong> <span class="text-xs italic">(${escapeHtml(data.interactionEval?.summary || "")})</span></div>
              <div class="pt-1 border-t border-slate-300/70">• <strong>TỔNG ĐIỂM BUỔI HỌC:</strong> <span class="font-black text-indigo-950 text-[13pt]">${Number(data.totalScoreEarned || 0).toFixed(2)} / 10.00 đ (${data.overallPercent}%)</span></div>
            </div>
            <div class="text-center sm:text-right shrink-0">
              <p class="text-[10pt] font-bold uppercase text-slate-600">XẾP LOẠI BUỔI HỌC</p>
              <div class="inline-block px-4 py-1.5 rounded-xl font-black text-[15pt] border-2 shadow-xs ${rankBadge}">${data.rankIcon} ${data.rank}</div>
              <p class="text-[9.5pt] text-slate-600 italic mt-1 max-w-[230px]">${data.rankDesc}</p>
            </div>
          </div>
          <div class="mt-2 pt-2 border-t border-slate-300/60 text-[9.5pt] text-slate-600">
            <strong>Thang xếp loại:</strong> Xuất sắc (≥ 90%) • Tốt (75% – &lt; 90%) • Khá (65% – &lt; 75%) • Trung bình (50% – &lt; 65%) • Không đạt (&lt; 50%)
          </div>
        </div>

        <div class="my-3 p-3 bg-slate-50 border border-slate-300 rounded-xl text-[11pt] space-y-1">
          <p class="font-bold text-slate-900">II. NHẬN XÉT & LƯU Ý ÔN TẬP:</p>
          ${
            data.reminders && data.reminders.length > 0
              ? `<ul class="list-disc ml-5 text-rose-900 space-y-0.5">${data.reminders.map((r) => `<li>${r.replace(/^- \*\*(.*?)\*\*:/, "<strong>$1:</strong>")}</li>`).join("")}</ul>`
              : `<p class="text-emerald-800 font-semibold">Em ${escapeHtml(data.studentName)} đã hoàn thành đầy đủ các mục học và bài kiểm tra ngắn chốt bài với kết quả rất tốt!</p>`
          }
        </div>

        <div class="no-print mt-4 pt-3 border-t border-slate-200 flex flex-wrap justify-between items-center gap-2">
          <button type="button" onclick="window.copyStudentSubmissionCode()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer">
            📤 Sao chép Mã Nộp Bài gửi Thầy/Cô (Lớp học đảo ngược)
          </button>
          <span class="text-xs text-slate-500">Đã tự động lưu vào thống kê trình duyệt này</span>
        </div>
      </div>
    `;
    safeRenderMath(container);
  }

  window.copyStudentSubmissionCode = function () {
    const data = window.lastEvaluationSessionData || computeUpgradedSessionEvaluation();
    const payload = {
      v: 1,
      studentId: data.studentId || "",
      name: data.studentName,
      class: data.className,
      lessonId: data.lessonId,
      lesson: data.lessonTitle,
      workPercent: data.workPercent,
      interactionPercent: data.interactionPercent,
      finalScore10: data.totalScoreEarned,
      overallPercent: data.overallPercent,
      rank: data.rank,
      durationSeconds: data.durationSeconds || 0,
      interactions: data.interactionMetrics,
      itemResults: data.itemResults || [],
      timestamp: new Date().toISOString()
    };
    const encoded = "KNTT_SUB_" + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(encoded).then(() => {
        alert("Đã sao chép Mã Nộp Bài thành công! Em hãy gửi mã này cho Thầy/Cô để nhập vào báo cáo Lớp học đảo ngược.");
      });
    } else {
      prompt("Em hãy sao chép Mã Nộp Bài bên dưới gửi Thầy/Cô:", encoded);
    }
  };

  // =========================================================================
  // 7. CẬP NHẬT GIAO DIỆN & CHẤM ĐIỂM 2 ĐỀ KIỂM TRA BÀI HỌC (3 PHẦN CHUẨN CHO MỌI KHỐI 10, 11, 12)
  // =========================================================================
  function upgradeTwoExamsUIAndScoring() {
    window.openLessonPracticeModal = function (lessonTitle, grade) {
      const modal = document.getElementById("modal-lesson-practice-exams");
      if (!modal) return;
      const b = getBridge();
      const curLesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
      const sInfo = b.getStudentInfo ? b.getStudentInfo() : window.studentInfo || {};
      const domTitle = document.getElementById("sgk-focus-title")?.textContent?.trim();
      const domGrade = document.getElementById("sgk-focus-grade-badge")?.textContent?.trim();
      const title = lessonTitle || (curLesson && (curLesson.lessonTitle || curLesson.title)) || domTitle || sInfo.lesson || "Bài 1: Mệnh đề";
      const g = grade || (curLesson && (curLesson.grade || curLesson.class)) || domGrade || sInfo.grade || sInfo.class || "Lớp 12";

      const exams = typeof window.getLessonPracticeExams === "function" ? window.getLessonPracticeExams(title, g) : null;
      const titleEl = document.getElementById("lesson-exam-title-display");
      const gradeBadge = document.getElementById("lesson-exam-grade-badge");
      const container = document.getElementById("lesson-practice-exams-container");

      if (titleEl) titleEl.textContent = title;
      if (gradeBadge) gradeBadge.textContent = String(g).includes("10") ? "Lớp 10" : String(g).includes("11") ? "Lớp 11" : "Lớp 12";

      if (!exams || exams.length === 0) {
        if (container) {
          container.innerHTML = `<div class="col-span-1 md:col-span-2 p-8 text-center bg-white rounded-2xl border border-slate-200"><p class="text-slate-600 font-bold">Đang cập nhật 2 đề kiểm tra cho bài học này...</p></div>`;
        }
      } else if (container) {
        const structureText = "Phần I: 12 TN (8 NB + 4 TH • 3.0đ) • Phần II: 4 Đ/S (1 NB + 2 TH + 1 VDT • 4.0đ) • Phần III: 6 TLN (2 TH + 2 VD + 2 VDC • 3.0đ)";
        container.innerHTML = exams
          .map((exam, idx) => {
            const num = idx + 1;
            const badgeColor = num === 1 ? "bg-indigo-100 text-indigo-900 border-indigo-300" : "bg-emerald-100 text-emerald-900 border-emerald-300";
            const btnGradient = num === 1 ? "from-indigo-600 to-purple-700 hover:from-indigo-500 hover:to-purple-600" : "from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600";
            return `
            <div class="bg-white rounded-3xl p-5 sm:p-6 border-2 border-indigo-100 hover:border-indigo-300 shadow-md hover:shadow-xl transition-all flex flex-col justify-between gap-4">
              <div>
                <div class="flex items-center justify-between gap-2 mb-3">
                  <span class="px-3 py-1 rounded-full text-xs font-black uppercase border ${badgeColor}">${exam.code} • ĐỀ SỐ ${num}</span>
                  <span class="text-xs font-bold text-slate-500"><i class="fa-regular fa-clock text-amber-500 mr-1"></i>${exam.durationMinutes || 90} phút</span>
                </div>
                <h3 class="font-black text-base sm:text-lg text-slate-900 leading-snug">${escapeHtml(exam.title)}</h3>
                <div class="mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
                  <div><strong class="text-slate-900">Cấu trúc 3 phần (10,0 đ):</strong> ${structureText}</div>
                  <div><strong class="text-slate-900">Tính độc lập:</strong> Đề ${num} độc lập hoàn toàn về ngữ liệu và câu hỏi.</div>
                </div>
              </div>
              <div class="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button type="button" onclick="window.openLessonPracticePrintPreview(${num})" class="flex-1 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer border border-slate-300">
                  <i class="fa-solid fa-print text-indigo-600"></i><span>In / Xuất PDF</span>
                </button>
                <button type="button" onclick="window.startLessonPracticeExam(${num})" class="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r ${btnGradient} text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow-md">
                  <span>Làm bài</span><i class="fa-solid fa-arrow-right text-[10px]"></i>
                </button>
              </div>
            </div>
          `;
          })
          .join("");
      }

      modal.classList.remove("hidden");
      modal.classList.add("flex");
      modal.style.display = "flex";
      document.body.classList.add("overflow-hidden");
    };

    // Unified 3-part print paper for ALL grades 10, 11, 12 (no `Đáp số: ...` line, strict `**Câu N:** ` format)
    const origRenderPrint = window.renderLessonPracticePrintPaper;
    window.renderLessonPracticePrintPaper = function (container, exam, meta) {
      if (!exam || !container) {
        if (origRenderPrint) return origRenderPrint(container, exam, meta);
        return;
      }
      // Force unified 3-part rendering across grades 10, 11, 12 by removing essayQuestions on standard 3-part print
      const unifiedExam = Object.assign({}, exam, { essayQuestions: [] });
      const unifiedMeta = Object.assign({}, meta, { _forceUnified3Parts: true });
      if (origRenderPrint) {
        // Call original with grade='12' layout branch for unified 3 parts (4 TF + 6 SA), then patch display grade label
        origRenderPrint(container, unifiedExam, Object.assign({}, unifiedMeta, { grade: "12" }));
        container.innerHTML = container.innerHTML
          .replace(/Toán — Khối 12/g, `Toán — Khối ${meta.grade}`)
          .replace(/Môn Toán 12/g, `Môn Toán ${meta.grade}`)
          .replace(/\(Toán 12\)/g, `(Toán ${meta.grade})`);
        safeRenderMath(container);
      }
    };
  }

  // =========================================================================
  // 8. KHỞI TẠO VÀ ĐỒNG BỘ HOOKS
  // =========================================================================
  function initStudyFlowUpgrade() {
    const b = getBridge();
    const curLesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    if (curLesson) {
      enrichLessonObject(curLesson);
    }

    if (typeof window.resolveKNTTLesson === "function" && !window.__resolveKNTTWrapped) {
      const origResolve = window.resolveKNTTLesson;
      window.resolveKNTTLesson = function (lessonTitle, gradeOrClass) {
        const res = origResolve(lessonTitle, gradeOrClass);
        return enrichLessonObject(res);
      };
      window.__resolveKNTTWrapped = true;
    }

    // Override panel renderers cleanly
    window.renderTheoryPanel = function () {
      const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
      if (lesson) enrichLessonObject(lesson);
      renderUpgradedTheoryPanel();
    };

    window.renderMCQPanel = function () {
      const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
      if (lesson && lesson.isChapterReview && typeof window.renderChapterReviewMCQPanel === "function") {
        const c = document.getElementById("panel-mcq");
        if (c) window.renderChapterReviewMCQPanel(c);
        return;
      }
      renderUpgradedMCQPanel();
    };

    const origHandleMCQ = window.handlePanelMCQChoice;
    window.handlePanelMCQChoice = function (letter) {
      const handled = handleUpgradedPanelMCQChoice(letter);
      if (!handled && origHandleMCQ) origHandleMCQ(letter);
    };

    const origRenderTF = window.renderTFPanel;
    window.renderTFPanel = function () {
      const handled = renderClosingQuizPanel();
      if (!handled && origRenderTF) origRenderTF();
    };

    // Sequential lock on goToSgkSection
    const origGoToSec = window.goToSgkSection;
    window.goToSgkSection = function (idx) {
      const ctx = ensureProgressInitialized();
      if (ctx) {
        const { lesson, prog } = ctx;
        const unlocked = idx <= prog.unlockedSectionIndex || (prog.sections[idx] && prog.sections[idx].completed) || isTeacherPreviewUnlocked();
        if (!unlocked) {
          const curIdx = (b.getDemoState ? b.getDemoState() : window.demoState).sectionIndex || 0;
          alert(`Em hãy hoàn thành đủ 4 câu trắc nghiệm của Mục ${curIdx + 1} trước khi sang Mục ${idx + 1} nhé!`);
          return;
        }
      }
      if (origGoToSec) origGoToSec(idx);
      renderUpgradedTheoryPanel();
    };

    window.handleProceedToNextSection = function () {
      const state = b.getDemoState ? b.getDemoState() : window.demoState;
      const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
      const nextIdx = (state.sectionIndex || 0) + 1;
      state.isWaitingSectionFeedback = false;
      state.mcqIndex = 0;
      if (lesson && nextIdx < lesson.sections.length) {
        state.sectionIndex = nextIdx;
        window.switchStudyTab("theory");
        renderUpgradedTheoryPanel();
        if (window.updateSgkFocusNav) window.updateSgkFocusNav();
      } else {
        window.openClosingQuizTab();
      }
    };

    // Override Evaluation Sheet & Finish Lesson
    window.generateKNTTFinalEvaluation = function () {
      const data = computeUpgradedSessionEvaluation();
      return generateUpgradedEvaluationMarkdown(data);
    };
    window.getSessionEvaluationData = function () {
      return window.lastEvaluationSessionData || computeUpgradedSessionEvaluation();
    };
    window.renderEvaluationSheetHTML = renderUpgradedEvaluationSheetHTML;

    const origFinish = window.handleFinishLesson;
    window.handleFinishLesson = function () {
      const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
      const appMode = b.getCurrentAppMode ? b.getCurrentAppMode() : window.currentAppMode;
      if (lesson && (lesson.isChapterReview || lesson.isGraduationExam || lesson.isPeriodicExam || appMode === "exam" || appMode === "periodic")) {
        if (origFinish) origFinish();
        return;
      }
      const evalData = computeUpgradedSessionEvaluation();
      const md = generateUpgradedEvaluationMarkdown(evalData);
      if (typeof window.appendMessage === "function") {
        window.appendMessage("assistant", md);
      }
      if (typeof window.openEvaluationSheetModal === "function") {
        window.openEvaluationSheetModal(evalData);
      }
    };

    upgradeTwoExamsUIAndScoring();
    updateClosingTabBadge();

    // Render upgraded theory & MCQ right away
    renderUpgradedTheoryPanel();
    renderUpgradedMCQPanel();
  }

  // =========================================================================
  // 9. TẠO 01 MÃ QR TỔNG HỢP TNMAKER (TYPE 5 JSON) CHO CẢ 2 ĐỀ BÀI HỌC
  // =========================================================================
  function buildTnmakerType5Payload(exams) {
    const payload = { success: true, type: 5 };
    (exams || []).forEach((exam, idx) => {
      const code = String(exam.code || `DE${idx + 1}`).trim();
      const p1 = (exam.mcqs || [])
        .map((q) => String(q.correct || q.correctAnswer || q.answer || "A").trim().toUpperCase().slice(0, 1))
        .join("");
      const p2 = (exam.tfQuestions || [])
        .map((q) =>
          (q.items || [])
            .map((it) => {
              const rawVal = it.correct !== undefined ? it.correct : (it.isTrue !== undefined ? it.isTrue : it.answer);
              const isTrue =
                typeof rawVal === "boolean"
                  ? rawVal
                  : /^(đ|đúng|d|t|true|1)$/i.test(String(rawVal || "").trim());
              return isTrue ? "Đ" : "S";
            })
            .join("")
        )
        .join("_");
      const p3 = (exam.saQuestions || [])
        .map((q) => {
          const raw = q.correctAnswer !== undefined ? q.correctAnswer : q.answer !== undefined ? q.answer : "";
          let s = String(raw).trim();
          if (/^-?\d+\.\d+$/.test(s)) s = s.replace(".", ",");
          return s;
        })
        .join("_");
      payload[code] = `${p1}#${p2}#${p3}`;
    });
    return payload;
  }

  window.openLessonExamsTnmakerQR = function (lessonTitle, grade) {
    const b = getBridge();
    const curLesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    const sInfo = b.getStudentInfo ? b.getStudentInfo() : window.studentInfo || {};
    const domExamTitle = document.getElementById("lesson-exam-title-display")?.textContent?.trim();
    const domExamGrade = document.getElementById("lesson-exam-grade-badge")?.textContent?.trim();
    const title = lessonTitle || domExamTitle || (curLesson && (curLesson.lessonTitle || curLesson.title)) || sInfo.lesson || "Bài 1: Mệnh đề";
    const g = grade || domExamGrade || (curLesson && (curLesson.grade || curLesson.class)) || sInfo.grade || sInfo.class || "Lớp 12";

    const exams = typeof window.getLessonPracticeExams === "function" ? window.getLessonPracticeExams(title, g) : [];
    if (!exams || exams.length === 0) {
      alert("Chưa tìm thấy dữ liệu 2 đề kiểm tra cho bài học này.");
      return;
    }

    const payload = buildTnmakerType5Payload(exams);
    const qrJson = JSON.stringify(payload);
    const examCodes = exams.map((ex, i) => ex.code || `DE${i + 1}`);

    let modal = document.getElementById("modal-tnmaker-qr");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "modal-tnmaker-qr";
      modal.className = "fixed inset-0 z-[100050] hidden items-center justify-center bg-slate-900/75 backdrop-blur-sm p-3 sm:p-5";
      document.body.appendChild(modal);
    }
    modal.style.zIndex = "100050";

    const summaryRows = exams
      .map((ex, idx) => {
        const code = ex.code || `DE${idx + 1}`;
        const val = payload[code] || "";
        const [p1, p2, p3] = val.split("#");
        return `
          <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div class="font-black text-indigo-950">Đề ${idx + 1} (${escapeHtml(code)}):</div>
            <div class="font-mono text-[11px] text-slate-700 break-all">
              <span class="font-bold text-indigo-700">PI:</span> ${escapeHtml(p1 || "")} |
              <span class="font-bold text-emerald-700">PII:</span> ${escapeHtml(p2 || "")} |
              <span class="font-bold text-amber-700">PIII:</span> ${escapeHtml(p3 || "")}
            </div>
          </div>
        `;
      })
      .join("");

    modal.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl border border-indigo-200 max-w-xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4">
        <div class="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-indigo-100 text-indigo-800 border border-indigo-300">CHUẨN TNMAKER TYPE 5 JSON (DUY NHẤT 01 MÃ QR)</span>
            <h3 class="text-base sm:text-lg font-black text-slate-900 mt-1.5">${escapeHtml(title)}</h3>
            <p class="text-xs text-slate-600">Đóng gói đáp án cả 2 mã đề: <strong class="font-mono text-indigo-900">${escapeHtml(examCodes.join(" & "))}</strong></p>
          </div>
          <button type="button" id="btn-close-tnmaker-qr" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer">✕ Đóng</button>
        </div>

        <div class="flex flex-col items-center justify-center p-4 bg-gradient-to-br from-indigo-50 to-slate-50 rounded-2xl border border-indigo-200">
          <div id="tnmaker-qr-render-box" class="bg-white p-3 rounded-2xl shadow-sm border border-slate-200"></div>
          <p class="text-[11px] font-semibold text-slate-600 mt-2 text-center">Quét 1 lần trên ứng dụng <strong>TNMaker</strong> để nạp toàn bộ đáp án Đề 1 & Đề 2.</p>
        </div>

        <div class="space-y-2">${summaryRows}</div>

        <div>
          <label class="block text-[11px] font-bold uppercase text-slate-600 mb-1">Chuỗi JSON TNMaker Type 5:</label>
          <textarea id="tnmaker-qr-json-text" readonly rows="3" class="w-full p-2.5 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] border border-slate-700 focus:outline-none"></textarea>
        </div>

        <div class="flex flex-wrap gap-2 justify-end pt-1">
          <button type="button" id="btn-copy-tnmaker-json" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs border border-slate-300 cursor-pointer">
            📋 Sao chép JSON
          </button>
          <button type="button" id="btn-download-tnmaker-png" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm cursor-pointer">
            ⬇️ Tải QR_TONG_HOP_TNMAKER.png
          </button>
        </div>
      </div>
    `;

    const jsonEl = modal.querySelector("#tnmaker-qr-json-text");
    if (jsonEl) jsonEl.value = qrJson;

    const qrBox = modal.querySelector("#tnmaker-qr-render-box");
    if (qrBox) {
      qrBox.innerHTML = "";
      if (typeof window.QRCode === "function") {
        new window.QRCode(qrBox, {
          text: qrJson,
          width: 224,
          height: 224,
          colorDark: "#000000",
          colorLight: "#ffffff",
          correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0
        });
      } else {
        qrBox.innerHTML = `<p class="text-xs text-rose-700 font-bold p-4">Chưa tải được thư viện QRCode. Thầy/Cô có thể sao chép chuỗi JSON bên dưới.</p>`;
      }
    }

    modal.querySelector("#btn-close-tnmaker-qr")?.addEventListener("click", () => {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      modal.style.display = "none";
    });

    modal.querySelector("#btn-copy-tnmaker-json")?.addEventListener("click", () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(qrJson).then(() => alert("Đã sao chép chuỗi JSON TNMaker Type 5!"));
      } else if (jsonEl) {
        jsonEl.select();
        document.execCommand("copy");
        alert("Đã sao chép chuỗi JSON TNMaker Type 5!");
      }
    });

    modal.querySelector("#btn-download-tnmaker-png")?.addEventListener("click", () => {
      const srcCanvas = qrBox ? qrBox.querySelector("canvas") : null;
      const srcImg = qrBox ? qrBox.querySelector("img") : null;
      const exportPngFromSource = (drawable) => {
        const out = document.createElement("canvas");
        out.width = 420;
        out.height = 490;
        const ctx = out.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(drawable, 60, 24, 300, 300);
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 16px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("QR TỔNG HỢP TNMAKER (TYPE 5)", 210, 360);
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "#312e81";
        ctx.fillText(`Mã đề: ${examCodes.join(" | ")}`, 210, 386);
        ctx.font = "12px sans-serif";
        ctx.fillStyle = "#475569";
        const shortTitle = title.length > 48 ? title.slice(0, 46) + "..." : title;
        ctx.fillText(shortTitle, 210, 412);
        const link = document.createElement("a");
        link.download = "QR_TONG_HOP_TNMAKER.png";
        link.href = out.toDataURL("image/png");
        link.click();
      };
      if (srcCanvas) {
        exportPngFromSource(srcCanvas);
      } else if (srcImg && srcImg.src) {
        const img = new Image();
        img.onload = () => exportPngFromSource(img);
        img.src = srcImg.src;
      } else {
        alert("Không tìm thấy hình ảnh QR để tải xuống.");
      }
    });

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    modal.style.display = "flex";
  };

  window.enrichLessonObject = enrichLessonObject;
  window.initStudyFlowUpgrade = initStudyFlowUpgrade;
  window.computeUpgradedSessionEvaluation = computeUpgradedSessionEvaluation;
  window.renderClosingQuizPanel = renderClosingQuizPanel;
})();
