/**
 * HỆ THỐNG CHẤM ĐỀ ĐA PHẦN (TN • ĐÚNG/SAI • TRẢ LỜI NGẮN • TỰ LUẬN)
 * Tác giả: Phan Đình Thuấn / Thuấn Phan — Toán 10, 11, 12 KNTT (GDPT 2018)
 *
 * Chức năng:
 * 1. Nâng cấp Phần 4 (Tự luận) cho Đề định kỳ Khối 10 & 11:
 *    - Khung nhập lời giải + thanh công cụ ký hiệu Toán học nhanh (√, π, ≤, ≥, ⇔, ⇒, x², a/b...).
 *    - Hỗ trợ đính kèm ảnh chụp bài làm viết tay.
 *    - Ẩn lời giải mẫu cho đến khi học sinh Nộp bài.
 * 2. Chấm điểm tự động 4 phần chuẩn thang 10,0 điểm:
 *    - Phần I: Trắc nghiệm (3,00 đ)
 *    - Phần II: Đúng/Sai (4,00 đ cho Khối 12 & Đề ôn tập; 2,00 đ cho Đề định kỳ Khối 10–11)
 *    - Phần III: Trả lời ngắn (3,00 đ cho Khối 12 & Đề ôn tập; 2,00 đ cho Đề định kỳ Khối 10–11)
 *    - Phần IV: Tự luận (3,00 đ cho Đề định kỳ Khối 10–11) — tự chấm theo biểu điểm rubric toán học
 *      (nhận diện phân ý a/b, biểu thức/kết quả số & phân số chuẩn hóa, lập luận các bước) và hỗ trợ
 *      chấm sâu bằng Gemini AI (nếu có API Key cá nhân) + cho phép GV điều chỉnh điểm tự luận.
 * 3. Tự động lưu kết quả vào Lớp học đảo ngược (KNTT_FLIPPED_CLASSROOM_DB_V1) và xuất Mã Nộp Bài
 *    (KNTT_SUB_...) gửi Zalo cho Thầy/Cô tổng hợp báo cáo điểm toàn lớp.
 */

(function () {
  "use strict";

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeRenderMath(el) {
    if (el && typeof window.renderMath === "function") {
      try {
        window.renderMath(el);
      } catch (e) {}
    }
  }

  function formatRichMath(str) {
    if (!str) return "";
    const s = String(str);
    const tokens = [];
    const protectedStr = s.replace(/(\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])+\$)/g, (m) => {
      const idx = tokens.length;
      tokens.push(esc(m));
      return `@@M_${idx}@@`;
    });
    let html = esc(protectedStr)
      .replace(/\*\*([\s\S]*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br/>");
    return html.replace(/@@M_(\d+)@@/g, (_, idx) => tokens[Number(idx)] || "");
  }

  function getBridge() {
    return window.__APP_BRIDGE__ || {};
  }

  function getRankFromPercent(pct) {
    if (pct >= 90) return { rank: "XUẤT SẮC", icon: "🌟", cls: "bg-amber-100 text-amber-900 border-amber-300" };
    if (pct >= 75) return { rank: "TỐT", icon: "🥇", cls: "bg-emerald-100 text-emerald-900 border-emerald-300" };
    if (pct >= 65) return { rank: "KHÁ", icon: "🥈", cls: "bg-blue-100 text-blue-900 border-blue-300" };
    if (pct >= 50) return { rank: "TRUNG BÌNH", icon: "📘", cls: "bg-orange-100 text-orange-900 border-orange-300" };
    return { rank: "KHÔNG ĐẠT", icon: "⚠️", cls: "bg-rose-100 text-rose-900 border-rose-300" };
  }

  // =========================================================================
  // 1. BỘ CHẤM TỰ LUẬN TỰ ĐỘNG THEO RUBRIC TOÁN HỌC (HOẠT ĐỘNG 100% OFFLINE)
  // =========================================================================
  function normalizeMathText(raw) {
    let s = String(raw || "").toLowerCase();
    // Chuyển số thập phân kiểu Việt Nam (3,25 -> 3.25)
    s = s.replace(/(\d),(\d)/g, "$1.$2");
    // Chuẩn hóa ký hiệu toán học phổ biến
    s = s
      .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1)/($2)")
      .replace(/\\sqrt\s*\{([^{}]+)\}/g, "sqrt($1)")
      .replace(/\\pi/g, "pi")
      .replace(/π/g, "pi")
      .replace(/√/g, "sqrt")
      .replace(/\\Leftrightarrow|\\leftrightarrow|⇔/gi, "<=>")
      .replace(/\\Rightarrow|\\rightarrow|⇒/gi, "=>")
      .replace(/\\le|\\leq|≤/gi, "<=")
      .replace(/\\ge|\\geq|≥/gi, ">=")
      .replace(/\\ne|\\neq|≠/gi, "!=")
      .replace(/\\cdot|\\times|×/gi, "*")
      .replace(/\\sin/g, "sin")
      .replace(/\\cos/g, "cos")
      .replace(/\\tan/g, "tan")
      .replace(/\\cot/g, "cot")
      .replace(/\\log/g, "log")
      .replace(/\\ln/g, "ln")
      .replace(/\\in/g, "in")
      .replace(/\\mathbb\{r\}/g, "r")
      .replace(/\\mathbb\{z\}/g, "z")
      .replace(/\\left|\\right|\\text\{[^}]*\}|\$/g, " ")
      .replace(/²/g, "^2")
      .replace(/³/g, "^3")
      .replace(/\s+/g, " ")
      .trim();
    return s;
  }

  function extractSignificantNumbers(normStr) {
    const out = new Set();
    // Bắt phân số a/b và quy đổi sang giá trị thập phân làm tròn 2 chữ số
    const fracRe = /(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)/g;
    let fm;
    while ((fm = fracRe.exec(normStr)) !== null) {
      const a = parseFloat(fm[1]);
      const b = parseFloat(fm[2]);
      if (isFinite(a) && isFinite(b) && b !== 0) {
        out.add(`${a}/${b}`);
        out.add(String(Number((a / b).toFixed(2))));
      }
    }
    // Bắt số thực / nguyên (loại bỏ các mốc điểm 0.25đ, 0.5đ, 1.0đ đã trích riêng)
    const numRe = /-?\d+(?:\.\d+)?/g;
    let nm;
    while ((nm = numRe.exec(normStr)) !== null) {
      const val = parseFloat(nm[0]);
      if (isFinite(val)) {
        out.add(String(Number(val.toFixed(2))));
      }
    }
    return out;
  }

  function extractRubricParts(questionText, explanationText, maxScore) {
    const exp = String(explanationText || "");
    const lines = exp
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

    // Tách theo các ý a), b), c) nếu có
    const parts = [];
    const partRegex = /^([a-d]\))\s*([\s\S]*)$/i;
    lines.forEach((line) => {
      const m = line.match(partRegex);
      if (m) {
        parts.push({ label: m[1].toLowerCase(), text: m[2] });
      } else if (parts.length > 0) {
        parts[parts.length - 1].text += " " + line;
      } else {
        parts.push({ label: "chung", text: line });
      }
    });

    if (parts.length === 0) {
      parts.push({ label: "chung", text: exp });
    }

    // Trích điểm của từng ý nếu có "(0.5đ)" / "(0,5đ)" / "(0.25đ)"
    let sumExplicit = 0;
    parts.forEach((p) => {
      const pm = p.text.match(/\((\d+(?:[.,]\d+)?)\s*đ\)/i);
      if (pm) {
        p.weight = parseFloat(pm[1].replace(",", "."));
        sumExplicit += p.weight;
      }
    });

    const totalMax = Number(maxScore) || 1.0;
    if (sumExplicit > 0 && Math.abs(sumExplicit - totalMax) <= 0.15) {
      // Giữ nguyên trọng số theo biểu điểm
    } else {
      const eqW = totalMax / parts.length;
      parts.forEach((p) => {
        p.weight = eqW;
      });
    }

    // Bóc các mốc số quan trọng (bỏ phần "(0.5đ)" và các số xuất hiện sẵn trong đề bài nếu quá chung)
    const qNums = extractSignificantNumbers(normalizeMathText(questionText));
    parts.forEach((p) => {
      const cleanExp = p.text.replace(/\(\d+(?:[.,]\d+)?\s*đ\)/gi, " ");
      const normExp = normalizeMathText(cleanExp);
      const allNums = Array.from(extractSignificantNumbers(normExp));
      // Ưu tiên số xuất hiện ở kết quả (không trùng đơn thuần với số giả thiết nếu có số mới)
      const novelNums = allNums.filter((n) => !qNums.has(n));
      p.keyNumbers = novelNums.length > 0 ? novelNums : allNums;
      // Bóc các biểu thức đáp số cuối dạng `x = ...`, `d = ...`, `S = ...`, `u_1 = ...`
      const eqMatches = normExp.match(/[a-z][a-z0-9_]{0,4}\s*=\s*[^,;.\n]{1,28}/g) || [];
      p.keyEquations = eqMatches.map((x) => x.replace(/\s+/g, ""));
    });

    return parts;
  }

  function gradeSingleEssayAuto(eq, answerObj) {
    const maxScore = Number(eq && eq.maxScore) || 1.0;
    const textAns = String((answerObj && answerObj.text) || "").trim();
    const hasImage = Boolean(answerObj && answerObj.imageDataUrl);

    if (!textAns && !hasImage) {
      return {
        score: 0,
        maxScore,
        method: "auto_rubric",
        feedback: "Chưa có bài làm tự luận (0.00 đ)."
      };
    }

    if (!textAns && hasImage) {
      return {
        score: 0,
        maxScore,
        method: "image_pending",
        needsTeacherReview: true,
        feedback:
          "Em đã tải ảnh chụp bài làm viết tay. Thầy/Cô có thể xem ảnh và chấm điểm trực tiếp trong Báo cáo lớp, hoặc dùng nút '🤖 Chấm bằng AI' nếu đã nhập Gemini API Key."
      };
    }

    const normStudent = normalizeMathText(textAns);
    const compactStudent = normStudent.replace(/\s+/g, "");
    const stuNums = extractSignificantNumbers(normStudent);
    const parts = extractRubricParts(eq.question || "", eq.explanation || eq.explain || "", maxScore);

    let earned = 0;
    const partLogs = [];

    parts.forEach((part) => {
      let partRatio = 0;
      const matchedNums = part.keyNumbers.filter((kn) => stuNums.has(kn));
      const matchedEqs = part.keyEquations.filter((ke) => compactStudent.includes(ke));
      const numCoverage = part.keyNumbers.length > 0 ? matchedNums.length / part.keyNumbers.length : 0;
      const eqCoverage = part.keyEquations.length > 0 ? matchedEqs.length / part.keyEquations.length : 0;
      const hasSubLabel = part.label === "chung" || normStudent.includes(part.label);

      // Kiểm tra độ dài lập luận toán học (có bước biến đổi chứ không chỉ ghi 1 số trần)
      const hasSteps = normStudent.includes("=") || normStudent.includes("=>") || normStudent.includes("<=>") || textAns.length >= 25;

      if (part.keyNumbers.length === 0 && part.keyEquations.length === 0) {
        // Câu chứng minh thuần lý thuyết / hình học: đánh giá theo từ khóa toán học chính
        const expWords = normalizeMathText(part.text)
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 3);
        const uniqueWords = Array.from(new Set(expWords));
        const hitWords = uniqueWords.filter((w) => normStudent.includes(w));
        const kwRatio = uniqueWords.length > 0 ? hitWords.length / uniqueWords.length : 0;
        if (kwRatio >= 0.45 && textAns.length >= 40) partRatio = 1.0;
        else if (kwRatio >= 0.3 && textAns.length >= 25) partRatio = 0.75;
        else if (kwRatio >= 0.18) partRatio = 0.5;
        else if (textAns.length >= 15) partRatio = 0.25;
      } else {
        const bestSignal = Math.max(numCoverage, eqCoverage);
        if (bestSignal >= 0.75 && hasSteps) {
          partRatio = 1.0;
        } else if (bestSignal >= 0.5 && hasSteps) {
          partRatio = 0.75;
        } else if (bestSignal >= 0.35 || (bestSignal >= 0.25 && hasSteps)) {
          partRatio = 0.5;
        } else if (bestSignal > 0 || (hasSubLabel && hasSteps && textAns.length >= 30)) {
          partRatio = 0.25;
        } else {
          partRatio = 0;
        }
      }

      const partPts = Number((part.weight * partRatio).toFixed(2));
      earned += partPts;
      const tag = part.label === "chung" ? "Bài làm" : `Ý ${part.label}`;
      if (partRatio >= 0.95) {
        partLogs.push(`✓ ${tag}: Đạt tối đa (${partPts.toFixed(2)}/${part.weight.toFixed(2)}đ) — khớp đầy đủ kết quả & lập luận.`);
      } else if (partRatio >= 0.5) {
        partLogs.push(`◐ ${tag}: Đạt ${partPts.toFixed(2)}/${part.weight.toFixed(2)}đ — đúng một phần bước/kết quả (cần đối chiếu thêm biểu điểm chuẩn).`);
      } else if (partRatio > 0) {
        partLogs.push(`△ ${tag}: Đạt ${partPts.toFixed(2)}/${part.weight.toFixed(2)}đ — mới nêu hướng làm ban đầu, thiếu kết quả chính xác.`);
      } else {
        partLogs.push(`✕ ${tag}: 0.00/${part.weight.toFixed(2)}đ — chưa khớp kết quả chuẩn trong đáp án.`);
      }
    });

    // Làm tròn theo bước 0.25 đ (hoặc 0.05 nếu maxScore lẻ) và giới hạn trong [0, maxScore]
    const rounded = Math.min(maxScore, Math.max(0, Math.round(earned * 4) / 4));
    return {
      score: Number(rounded.toFixed(2)),
      maxScore,
      method: "auto_rubric",
      feedback: partLogs.join(" ")
    };
  }

  // Chấm sâu bằng Gemini AI (nếu học sinh/GV có Gemini API Key cá nhân — hỗ trợ cả ảnh viết tay)
  window.gradeSingleEssayWithAI = async function (essayIdx) {
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    const essays = (lesson && lesson.essayQuestions) || [];
    const eq = essays[essayIdx];
    if (!eq) return;

    const apiKey = (localStorage.getItem("GEMINI_API_KEY") || localStorage.getItem("THUAN_GEMINI_KEY") || "").trim();
    const ansObj = (window.essayAnswers && window.essayAnswers[eq.id]) || {};
    if (!ansObj.text && !ansObj.imageDataUrl) {
      alert("Em hãy nhập lời giải hoặc tải ảnh bài làm trước khi bấm chấm tự luận!");
      return;
    }

    if (!apiKey || apiKey === "HOANGGIA2026" || !apiKey.startsWith("AIza")) {
      // Dùng bộ chấm Rubric tự động ngay lập tức
      const res = gradeSingleEssayAuto(eq, ansObj);
      window.essayGrades = window.essayGrades || {};
      window.essayGrades[eq.id] = res;
      if (typeof window.renderEssayPanel === "function") window.renderEssayPanel();
      alert(`Đã chấm tự động theo biểu điểm chuẩn: ${res.score.toFixed(2)} / ${res.maxScore.toFixed(2)} điểm.\n${res.feedback}`);
      return;
    }

    const statusEl = document.getElementById(`essay-ai-status-${eq.id}`);
    if (statusEl) statusEl.innerHTML = `<span class="text-indigo-700 font-bold animate-pulse">🤖 Thầy AI đang chấm chi tiết bài tự luận...</span>`;

    try {
      const promptText = [
        `Bạn là giáo viên Toán THPT chấm bài tự luận nghiêm túc, công bằng theo biểu điểm.`,
        `ĐỀ BÀI (Tối đa ${eq.maxScore || 1.0} điểm): ${eq.question}`,
        `ĐÁP ÁN & BIỂU ĐIỂM CHUẨN: ${eq.explanation || eq.explain || ""}`,
        `BÀI LÀM CỦA HỌC SINH: ${ansObj.text || "(Học sinh nộp qua ảnh chụp đính kèm)"}`,
        `Hãy trả về DUY NHẤT một JSON hợp lệ dạng {"score": <số thực từ 0 đến ${eq.maxScore || 1.0}, bội của 0.25>, "feedback": "<nhận xét ngắn gọn bằng tiếng Việt nêu rõ ý đúng, ý thiếu và điểm từng ý>"}. Không kèm markdown fence.`
      ].join("\n\n");

      const parts = [{ text: promptText }];
      if (ansObj.imageDataUrl && ansObj.imageDataUrl.includes(",")) {
        const [meta, b64] = ansObj.imageDataUrl.split(",");
        const mimeMatch = meta.match(/data:([^;]+);/);
        parts.push({ inline_data: { mime_type: mimeMatch ? mimeMatch[1] : "image/jpeg", data: b64 } });
      }

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts }] })
        }
      );
      const data = await resp.json();
      const rawTxt = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const jsonMatch = rawTxt.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("AI không trả về JSON hợp lệ");
      const parsed = JSON.parse(jsonMatch[0]);
      const maxS = Number(eq.maxScore) || 1.0;
      const sc = Math.min(maxS, Math.max(0, Math.round(Number(parsed.score || 0) * 4) / 4));
      window.essayGrades = window.essayGrades || {};
      window.essayGrades[eq.id] = {
        score: Number(sc.toFixed(2)),
        maxScore: maxS,
        method: "ai_gemini",
        feedback: String(parsed.feedback || "Đã chấm bằng AI theo biểu điểm.")
      };
      // Cập nhật lại tổng điểm bài thi nếu đã nộp
      if (window.chapterExamState && window.chapterExamState.submitted) {
        recalculateSubmittedExamTotalWithEssays();
      }
      if (typeof window.renderEssayPanel === "function") window.renderEssayPanel();
    } catch (err) {
      console.warn("AI essay grading fallback to local rubric:", err);
      const res = gradeSingleEssayAuto(eq, ansObj);
      window.essayGrades = window.essayGrades || {};
      window.essayGrades[eq.id] = res;
      if (typeof window.renderEssayPanel === "function") window.renderEssayPanel();
    }
  };

  function recalculateSubmittedExamTotalWithEssays() {
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    const state = b.getChapterExamState ? b.getChapterExamState() : window.chapterExamState;
    if (!lesson || !state || !state.scores) return;
    const essays = lesson.essayQuestions || [];
    let essayScore = 0;
    let maxEssay = 0;
    essays.forEach((eq) => {
      const m = Number(eq.maxScore) || 1.0;
      maxEssay += m;
      const g = window.essayGrades && window.essayGrades[eq.id];
      if (g) essayScore += Number(g.score || 0);
    });
    essayScore = Number(essayScore.toFixed(2));
    state.scores.essayScore = essayScore;
    state.scores.maxEssayScore = Number(maxEssay.toFixed(2));
    const totalRaw = Number((state.scores.mcqScore + state.scores.tfScore + state.scores.saScore + essayScore).toFixed(2));
    state.scores.totalRawScore = totalRaw;
    state.scores.scale10Score = Math.min(10.0, totalRaw);
    state.scores.overallPercent = Math.round((state.scores.scale10Score / 10.0) * 100);
    syncExamResultToFlippedClassroom(lesson, state);
  }

  // =========================================================================
  // 2. GIAO DIỆN PHẦN 4: TỰ LUẬN (NHẬP BÀI LÀM + KÝ HIỆU TOÁN + ẢNH + CHẤM ĐIỂM)
  // =========================================================================
  window.insertMathSymbolIntoEssay = function (eqId, sym) {
    const ta = document.getElementById(`essay-input-${eqId}`);
    if (!ta) return;
    const start = ta.selectionStart || ta.value.length;
    const end = ta.selectionEnd || ta.value.length;
    ta.value = ta.value.slice(0, start) + sym + ta.value.slice(end);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = start + sym.length;
    window.handleEssayAnswerInput(eqId, ta.value);
  };

  window.handleEssayAnswerInput = function (eqId, val) {
    window.essayAnswers = window.essayAnswers || {};
    window.essayAnswers[eqId] = Object.assign({}, window.essayAnswers[eqId] || {}, { text: String(val || "") });
    updateExamPartTabCounters();
  };

  window.handleEssayImageUpload = function (eqId, inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      alert("Ảnh chụp vượt quá 4MB. Em hãy chọn ảnh nhỏ hơn nhé!");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      window.essayAnswers = window.essayAnswers || {};
      window.essayAnswers[eqId] = Object.assign({}, window.essayAnswers[eqId] || {}, {
        imageDataUrl: reader.result,
        imageName: file.name
      });
      if (typeof window.renderEssayPanel === "function") window.renderEssayPanel();
      updateExamPartTabCounters();
    };
    reader.readAsDataURL(file);
  };

  window.clearEssayImage = function (eqId) {
    if (window.essayAnswers && window.essayAnswers[eqId]) {
      delete window.essayAnswers[eqId].imageDataUrl;
      delete window.essayAnswers[eqId].imageName;
    }
    if (typeof window.renderEssayPanel === "function") window.renderEssayPanel();
    updateExamPartTabCounters();
  };

  function updateExamPartTabCounters() {
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    if (!lesson || !lesson.isChapterReview) return;

    const mcqs = (lesson.sections && lesson.sections[0] && lesson.sections[0].mcqs) || [];
    const tfs = (b.getActiveTFQuestions ? b.getActiveTFQuestions() : window.activeTFQuestions) || [];
    const sas = (b.getActiveSAQuestions ? b.getActiveSAQuestions() : window.activeSAQuestions) || [];
    const essays = lesson.essayQuestions || [];

    const state = b.getChapterExamState ? b.getChapterExamState() : window.chapterExamState || { mcqAnswers: {} };
    const tfAns = (b.getTfAnswers ? b.getTfAnswers() : window.tfAnswers) || {};
    const saAns = (b.getSaAnswers ? b.getSaAnswers() : window.saAnswers) || {};
    const esAns = window.essayAnswers || {};

    const doneMcq = mcqs.filter((_, i) => state.mcqAnswers && state.mcqAnswers[i]).length;
    const totalTfItems = tfs.length * 4;
    let doneTf = 0;
    tfs.forEach((q) => {
      (q.items || []).forEach((it) => {
        const k = it.key || it.label;
        if (tfAns[`${q.id}_${k}`]) doneTf++;
      });
    });
    const doneSa = sas.filter((q) => String(saAns[q.id] || "").trim().length > 0).length;
    const doneEs = essays.filter((eq) => {
      const a = esAns[eq.id];
      return a && (String(a.text || "").trim().length > 0 || a.imageDataUrl);
    }).length;

    const btnMcq = document.getElementById("exam-tab-btn-mcq");
    if (btnMcq) {
      const sp = btnMcq.querySelector("span");
      if (sp) sp.textContent = `1. Trắc Nghiệm (${doneMcq}/${mcqs.length})`;
    }
    const btnTf = document.getElementById("exam-tab-btn-tf");
    if (btnTf) {
      const sp = btnTf.querySelector("span");
      if (sp) sp.textContent = `2. Đúng/Sai (${doneTf}/${totalTfItems})`;
    }
    const lblSa = document.getElementById("tab-label-sa");
    if (lblSa) lblSa.textContent = `3. Trả Lời Ngắn (${doneSa}/${sas.length})`;
    const lblEs = document.getElementById("tab-label-essay");
    if (lblEs) lblEs.textContent = `4. Tự Luận (${doneEs}/${essays.length})`;
  }

  function renderUpgradedEssayPanel() {
    const container = document.getElementById("panel-essay");
    if (!container) return;
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    const essays = (lesson && lesson.essayQuestions) || [];

    if (essays.length === 0) {
      container.innerHTML = `
        <div class="max-w-2xl w-full mx-auto p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-3 font-serif">
          <div class="text-3xl">ℹ️</div>
          <h4 class="font-bold text-slate-800 text-base">Đề thi này không có phần Tự luận riêng</h4>
          <p class="text-xs text-slate-600">Đề này gồm 3 phần chuẩn Bộ GD&ĐT (Trắc nghiệm, Đúng/Sai, Trả lời ngắn — tổng 10,0 điểm).</p>
        </div>
      `;
      return;
    }

    const idx = Math.min(window.currentEssayIndex || 0, essays.length - 1);
    window.currentEssayIndex = idx;
    const curEssay = essays[idx];
    const state = b.getChapterExamState ? b.getChapterExamState() : window.chapterExamState || {};
    const submitted = Boolean(state.submitted);
    window.essayAnswers = window.essayAnswers || {};
    window.essayGrades = window.essayGrades || {};
    const ansObj = window.essayAnswers[curEssay.id] || { text: "" };
    const gradeObj = window.essayGrades[curEssay.id] || null;

    const tabsHtml = essays
      .map((eq, i) => {
        const isAct = i === idx;
        const a = window.essayAnswers[eq.id];
        const hasAns = a && (String(a.text || "").trim().length > 0 || a.imageDataUrl);
        const g = window.essayGrades[eq.id];
        const badge = submitted && g ? `• ${g.score.toFixed(2)}/${eq.maxScore || 1}đ` : hasAns ? "✓" : "";
        return `
          <button type="button" onclick="window.currentEssayIndex = ${i}; window.renderEssayPanel();"
            class="px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm transition flex items-center gap-1.5 cursor-pointer shrink-0 ${
              isAct
                ? "bg-purple-700 text-white font-bold shadow-xs"
                : hasAns
                ? "bg-emerald-50 text-emerald-900 border-emerald-300 font-bold"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100 font-medium"
            }">
            <span>Câu ${i + 1} (${eq.maxScore || 1.0} đ)</span>
            ${badge ? `<span class="text-[11px] font-black">${badge}</span>` : ""}
          </button>
        `;
      })
      .join("");

    const quickSymbols = ["√()", "π", "²", "³", "≤", "≥", "≠", "⇔", "⇒", "∈", "ℝ", "∞", "°", "1/2"];
    const symbolButtons = quickSymbols
      .map(
        (sym) =>
          `<button type="button" onclick="window.insertMathSymbolIntoEssay(${curEssay.id}, '${sym}')" class="px-2 py-1 rounded-lg bg-white hover:bg-purple-100 border border-purple-200 text-purple-950 font-bold text-xs cursor-pointer">${sym}</button>`
      )
      .join("");

    const gradedCard =
      submitted && gradeObj
        ? `
        <div class="p-4 rounded-2xl border-2 ${gradeObj.score >= (curEssay.maxScore || 1) * 0.5 ? "bg-emerald-50 border-emerald-300" : "bg-amber-50 border-amber-300"} space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-black text-sm sm:text-base text-slate-900">
              🎯 Kết quả chấm Tự luận Câu ${idx + 1}: <span class="text-indigo-900">${gradeObj.score.toFixed(2)} / ${(curEssay.maxScore || 1).toFixed(2)} điểm</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white border border-slate-300 text-slate-700">
                ${gradeObj.method === "ai_gemini" ? "🤖 Chấm bởi AI" : gradeObj.method === "teacher" ? "👨‍🏫 GV đã chấm" : "⚙️ Chấm tự động theo biểu điểm"}
              </span>
              <button type="button" onclick="window.gradeSingleEssayWithAI(${idx})" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer">
                🤖 Chấm lại sâu hơn
              </button>
            </div>
          </div>
          <div id="essay-ai-status-${curEssay.id}" class="text-xs sm:text-sm text-slate-800 bg-white p-3 rounded-xl border border-slate-200 leading-relaxed">
            <strong>Nhận xét chấm bài:</strong> ${esc(gradeObj.feedback || "")}
          </div>
          <div class="bg-purple-50/90 border border-purple-200 rounded-xl p-3.5 text-xs sm:text-sm text-slate-800 space-y-1.5">
            <div class="font-black text-purple-950">📖 Đáp án & Biểu điểm chuẩn:</div>
            <div class="prose-math leading-relaxed">${formatRichMath(curEssay.explanation || curEssay.explain || "")}</div>
          </div>
        </div>
      `
        : "";

    container.innerHTML = `
      <div class="max-w-5xl w-full mx-auto space-y-3.5 pb-8 font-serif">
        <div class="flex items-center justify-between gap-2 flex-wrap py-1.5 px-2.5 bg-purple-50/90 rounded-xl border border-purple-200">
          <div class="flex items-center gap-1.5 overflow-x-auto">${tabsHtml}</div>
          <span class="text-xs font-bold text-purple-900">Phần 4: Tự luận (${essays.reduce((s, e) => s + (Number(e.maxScore) || 1), 0).toFixed(1)} đ)</span>
        </div>

        <div class="bg-white rounded-2xl border-2 border-purple-200 p-4 sm:p-5 shadow-sm space-y-4">
          <div class="pb-2 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span class="bg-purple-700 text-white font-black text-xs px-2.5 py-1 rounded-lg">Bài Tự luận ${idx + 1}</span>
              <span class="font-bold text-xs text-purple-900 bg-purple-50 px-2.5 py-0.5 rounded border border-purple-200">Tối đa ${curEssay.maxScore || 1.0} điểm</span>
            </div>
            <span class="text-xs font-bold ${ansObj.text || ansObj.imageDataUrl ? "text-emerald-700" : "text-slate-400"}">
              ${ansObj.text || ansObj.imageDataUrl ? "✍️ Đã có bài làm" : "Chưa nhập bài làm"}
            </span>
          </div>

          <div class="text-[13.5pt] sm:text-[14.5pt] font-bold text-slate-900 leading-relaxed prose-math">
            ${formatRichMath(curEssay.question || "")}
          </div>

          <!-- Khu vực làm bài tự luận của học sinh -->
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <label for="essay-input-${curEssay.id}" class="text-xs sm:text-sm font-black text-indigo-950">
                ✍️ Nhập lời giải từng bước của em (ghi rõ ý a), b) và đáp số cuối để hệ thống chấm chuẩn xác):
              </label>
              ${
                !submitted
                  ? `<label class="px-3 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-xs cursor-pointer inline-flex items-center gap-1">
                      <span>📷 Tải ảnh bài viết tay</span>
                      <input type="file" accept="image/*" class="hidden" onchange="window.handleEssayImageUpload(${curEssay.id}, this)" />
                    </label>`
                  : ""
              }
            </div>

            ${!submitted ? `<div class="flex flex-wrap gap-1">${symbolButtons}</div>` : ""}

            <textarea id="essay-input-${curEssay.id}" rows="5" ${submitted ? "readonly" : ""}
              oninput="window.handleEssayAnswerInput(${curEssay.id}, this.value)"
              placeholder="Ví dụ:&#10;a) Ta có phương trình ... => x = ...&#10;b) Áp dụng công thức ... => Kết quả = ..."
              class="w-full p-3 rounded-xl border border-indigo-200 bg-white text-sm font-serif text-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500 ${submitted ? "bg-slate-50" : ""}">${esc(ansObj.text || "")}</textarea>

            ${
              ansObj.imageDataUrl
                ? `<div class="p-2.5 rounded-xl bg-white border border-purple-200 flex items-center justify-between gap-3 flex-wrap">
                    <div class="flex items-center gap-3">
                      <img src="${ansObj.imageDataUrl}" alt="Ảnh bài làm" class="h-20 rounded-lg border border-slate-200 object-contain" />
                      <div class="text-xs">
                        <div class="font-bold text-purple-950">📎 Ảnh bài làm: ${esc(ansObj.imageName || "bai_lam.jpg")}</div>
                        <div class="text-slate-500">Đã đính kèm vào bài nộp tự luận.</div>
                      </div>
                    </div>
                    ${!submitted ? `<button type="button" onclick="window.clearEssayImage(${curEssay.id})" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer">Xóa ảnh</button>` : ""}
                  </div>`
                : ""
            }
          </div>

          ${gradedCard}

          <div class="flex items-center justify-between gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onclick="if(window.currentEssayIndex>0){window.currentEssayIndex--; window.renderEssayPanel();}else{window.switchStudyTab('sa');}"
              class="px-4 py-2.5 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs sm:text-sm cursor-pointer">
              ← ${idx > 0 ? `Bài TL ${idx}` : "Về Phần 3 (TLN)"}
            </button>
            <button type="button" onclick="window.submitChapterReviewExam(false)"
              class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer">
              🏁 ${submitted ? "Xem Bảng Điểm & Mã Nộp Bài" : "Nộp Bài & Chấm Điểm Toàn Đề"}
            </button>
            <button type="button" onclick="if(window.currentEssayIndex<${essays.length - 1}){window.currentEssayIndex++; window.renderEssayPanel();}else{window.submitChapterReviewExam(false);}"
              class="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs sm:text-sm cursor-pointer">
              ${idx < essays.length - 1 ? `Bài TL ${idx + 2} →` : "Hoàn tất & Nộp bài →"}
            </button>
          </div>
        </div>
      </div>
    `;

    safeRenderMath(container);
    updateExamPartTabCounters();
  }

  // =========================================================================
  // 3. CHẤM ĐỀ TOÀN DIỆN (3 HOẶC 4 PHẦN) + LƯU BÁO CÁO LỚP + MÃ NỘP BÀI ZALO
  // =========================================================================
  function getExamAssignmentMeta(lesson) {
    if (!lesson) return { type: "lesson", targetId: "", title: "" };
    if (lesson.assignedTargetId) {
      return {
        type: lesson.assignedType || (lesson.isPeriodicExam ? "periodic_exam" : "practice_exam"),
        targetId: lesson.assignedTargetId,
        title: lesson.lessonTitle || lesson.chapterShortTitle || ""
      };
    }
    if (lesson.isPeriodicExam) {
      const g = String(lesson.periodicGrade || "12");
      const pk = String(lesson.periodicPeriod || "gk1");
      const num = Number(lesson.periodicExamIndex || 1);
      return {
        type: "periodic_exam",
        targetId: `periodic:${g}:${pk}:${num}`,
        title: lesson.lessonTitle || `Đề định kỳ Toán ${g}`
      };
    }
    if (lesson.isLessonPracticeExam) {
      const lid = lesson.lessonPracticeLessonId || lesson.id || "";
      const num = Number(lesson.lessonPracticeExamIndex || 1);
      return {
        type: "practice_exam",
        targetId: lid ? `pexam:${lid}:${num}` : `pexam:${lesson.lessonPracticeGrade || "12"}:${num}`,
        title: lesson.chapterShortTitle || lesson.lessonTitle || `Đề ôn tập ${num}`
      };
    }
    return {
      type: "lesson",
      targetId: lesson.id || "",
      title: lesson.lessonTitle || ""
    };
  }

  function buildExamDetailedRecord(lesson, state) {
    const b = getBridge();
    const sInfo = (b.getStudentInfo ? b.getStudentInfo() : window.studentInfo) || {};
    const meta = getExamAssignmentMeta(lesson);
    const mcqs = (lesson.sections && lesson.sections[0] && lesson.sections[0].mcqs) || [];
    const tfs = (b.getActiveTFQuestions ? b.getActiveTFQuestions() : window.activeTFQuestions) || [];
    const sas = (b.getActiveSAQuestions ? b.getActiveSAQuestions() : window.activeSAQuestions) || [];
    const essays = lesson.essayQuestions || [];

    const tfAns = (b.getTfAnswers ? b.getTfAnswers() : window.tfAnswers) || {};
    const saAns = (b.getSaAnswers ? b.getSaAnswers() : window.saAnswers) || {};
    const esAns = window.essayAnswers || {};
    const esGrades = window.essayGrades || {};

    const itemResults = [];

    mcqs.forEach((m, idx) => {
      const u = (state.mcqAnswers && state.mcqAnswers[idx]) || "";
      const ok = Boolean(u && m.correct && u.toUpperCase() === m.correct.toUpperCase());
      itemResults.push({
        questionId: `p1_mcq_${idx + 1}`,
        part: 1,
        partLabel: "Phần I (Trắc nghiệm)",
        sectionNumber: 1,
        sectionTitle: "Phần I: Trắc nghiệm nhiều lựa chọn",
        formTag: "Phần I: Trắc nghiệm",
        question: m.question || `Câu ${idx + 1}`,
        studentAnswer: u || "(Bỏ trống)",
        correctAnswer: m.correct || "",
        isCorrect: ok
      });
    });

    tfs.forEach((q, qIdx) => {
      (q.items || []).forEach((it, iIdx) => {
        const k = it.key || it.label || ["a", "b", "c", "d"][iIdx];
        const u = tfAns[`${q.id}_${k}`];
        const ok = u === String(it.correct);
        itemResults.push({
          questionId: `p2_tf_${q.id || qIdx + 1}_${k}`,
          part: 2,
          partLabel: "Phần II (Đúng/Sai)",
          sectionNumber: 2,
          sectionTitle: "Phần II: Trắc nghiệm Đúng/Sai",
          formTag: `Phần II: Đúng/Sai Câu ${qIdx + 1}`,
          question: `Câu ${qIdx + 1}${k}): ${it.text || it.content || ""}`,
          studentAnswer: u === "true" ? "Đúng" : u === "false" ? "Sai" : "(Bỏ trống)",
          correctAnswer: it.correct ? "Đúng" : "Sai",
          isCorrect: ok
        });
      });
    });

    sas.forEach((q, idx) => {
      const u = String(saAns[q.id] || "").trim();
      const stdAns = typeof window.getQuestionCorrectAnswer === "function" ? window.getQuestionCorrectAnswer(q) : q.correctAnswer || q.answer || "";
      const ok = typeof window.isShortAnswerCorrect === "function" ? window.isShortAnswerCorrect(u, q) : u === stdAns;
      itemResults.push({
        questionId: `p3_sa_${q.id || idx + 1}`,
        part: 3,
        partLabel: "Phần III (Trả lời ngắn)",
        sectionNumber: 3,
        sectionTitle: "Phần III: Trả lời ngắn",
        formTag: "Phần III: Trả lời ngắn",
        question: q.question || `Câu ${idx + 1}`,
        studentAnswer: u || "(Bỏ trống)",
        correctAnswer: stdAns,
        isCorrect: ok
      });
    });

    essays.forEach((eq, idx) => {
      const a = esAns[eq.id] || {};
      const g = esGrades[eq.id] || { score: 0, maxScore: Number(eq.maxScore) || 1, feedback: "" };
      itemResults.push({
        questionId: `p4_essay_${eq.id || idx + 1}`,
        essayId: eq.id,
        part: 4,
        partLabel: "Phần IV (Tự luận)",
        sectionNumber: 4,
        sectionTitle: "Phần IV: Tự luận",
        formTag: `Phần IV: Tự luận Bài ${idx + 1}`,
        question: eq.question || `Bài tự luận ${idx + 1}`,
        studentAnswer: a.text || (a.imageDataUrl ? "[Học sinh nộp ảnh chụp bài viết tay]" : "(Bỏ trống)"),
        correctAnswer: eq.explanation || eq.explain || "",
        earnedScore: g.score,
        maxScore: g.maxScore,
        essayFeedback: g.feedback || "",
        isCorrect: g.score >= g.maxScore * 0.5
      });
    });

    const sc = state.scores || {};
    const finalScore10 = Number((sc.scale10Score || 0).toFixed(2));
    const overallPercent = Math.round(finalScore10 * 10);
    const rk = getRankFromPercent(overallPercent);

    return {
      v: 2,
      submissionType: meta.type,
      studentId: localStorage.getItem("STUDENT_UNIQUE_ID") || sInfo.studentId || "",
      name: sInfo.name || localStorage.getItem("student_name") || "Học sinh",
      class: sInfo.class || localStorage.getItem("student_class") || "",
      lessonId: meta.targetId,
      lesson: meta.title,
      workPercent: overallPercent,
      interactionPercent: 100,
      finalScore10,
      overallPercent,
      rank: rk.rank,
      partScores: {
        mcq: sc.mcqScore || 0,
        maxMcq: 3.0,
        tf: sc.tfScore || 0,
        maxTf: sc.maxTfScore || (tfs.length === 2 ? 2.0 : 4.0),
        sa: sc.saScore || 0,
        maxSa: sc.maxSaScore || (sas.length === 4 ? 2.0 : 3.0),
        essay: sc.essayScore || 0,
        maxEssay: sc.maxEssayScore || 0,
        hasEssay: essays.length > 0
      },
      durationSeconds: (b.getElapsedSeconds ? b.getElapsedSeconds() : 0) || 0,
      interactions: { totalInteractions: 0 },
      itemResults,
      timestamp: new Date().toISOString()
    };
  }

  function syncExamResultToFlippedClassroom(lesson, state) {
    const rec = buildExamDetailedRecord(lesson, state);
    window.__LAST_EXAM_SUBMISSION_RECORD__ = rec;
    if (typeof window.recordFlippedClassroomResult === "function") {
      try {
        window.recordFlippedClassroomResult(rec);
      } catch (e) {
        console.warn("recordFlippedClassroomResult failed:", e);
      }
    }
    return rec;
  }

  window.copyExamSubmissionCode = function (btnEl) {
    const rec = window.__LAST_EXAM_SUBMISSION_RECORD__;
    if (!rec) {
      alert("Chưa có dữ liệu bài thi để xuất mã nộp!");
      return;
    }
    // Gọn dữ liệu ảnh (không đưa ảnh base64 vào mã văn bản Zalo)
    const compactRec = Object.assign({}, rec, {
      itemResults: (rec.itemResults || []).map((it) => ({
        questionId: it.questionId,
        essayId: it.essayId,
        part: it.part,
        sectionNumber: it.sectionNumber,
        sectionTitle: it.sectionTitle,
        formTag: it.formTag,
        question: String(it.question || "").slice(0, 180),
        studentAnswer: String(it.studentAnswer || "").slice(0, 220),
        earnedScore: it.earnedScore,
        maxScore: it.maxScore,
        essayFeedback: String(it.essayFeedback || "").slice(0, 140),
        isCorrect: it.isCorrect
      }))
    });
    const encoded = "KNTT_SUB_" + btoa(unescape(encodeURIComponent(JSON.stringify(compactRec))));
    const onDone = () => {
      if (btnEl) {
        const prev = btnEl.innerHTML;
        btnEl.innerHTML = "✅ Đã sao chép Mã Nộp Bài!";
        setTimeout(() => {
          btnEl.innerHTML = prev;
        }, 2200);
      } else {
        alert("Đã sao chép Mã Nộp Bài thành công! Em hãy dán gửi cho Thầy/Cô qua Zalo để tổng hợp vào bảng điểm lớp.");
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(encoded).then(onDone).catch(() => prompt("Sao chép Mã Nộp Bài gửi Thầy/Cô:", encoded));
    } else {
      prompt("Sao chép Mã Nộp Bài gửi Thầy/Cô:", encoded);
    }
  };

  function openExamResultModal(lesson, state, rec) {
    let modal = document.getElementById("modal-exam-result-summary");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "modal-exam-result-summary";
      modal.className = "fixed inset-0 z-[100060] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-5 font-serif";
      document.body.appendChild(modal);
    }
    modal.style.zIndex = "100060";
    modal.style.display = "flex";
    modal.classList.remove("hidden");

    const sc = state.scores || {};
    const ps = rec.partScores || {};
    const rk = getRankFromPercent(rec.overallPercent);
    const essays = lesson.essayQuestions || [];

    const essayBreakdownHtml =
      essays.length > 0
        ? `
        <div class="p-3 rounded-2xl bg-purple-50 border border-purple-200 space-y-1.5 text-xs">
          <div class="font-black text-purple-950">✍️ Chi tiết chấm tự động Phần IV (Tự luận): ${ps.essay.toFixed(2)} / ${ps.maxEssay.toFixed(2)} đ</div>
          ${essays
            .map((eq, i) => {
              const g = (window.essayGrades && window.essayGrades[eq.id]) || { score: 0, maxScore: eq.maxScore || 1, feedback: "" };
              return `<div class="bg-white p-2 rounded-xl border border-purple-100">
                <strong>Bài ${i + 1} (${g.score.toFixed(2)}/${g.maxScore.toFixed(2)}đ):</strong> <span class="text-slate-700">${esc(g.feedback)}</span>
              </div>`;
            })
            .join("")}
        </div>
      `
        : "";

    modal.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl border-2 border-indigo-300 max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div class="bg-gradient-to-r from-indigo-950 via-indigo-900 to-purple-950 text-white p-4 sm:p-5 flex items-start justify-between gap-3 shrink-0">
          <div>
            <span class="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">KẾT QUẢ CHẤM ĐIỂM TỰ ĐỘNG</span>
            <h3 class="text-base sm:text-lg font-black mt-1 leading-snug">${esc(lesson.lessonTitle || rec.lesson)}</h3>
            <p class="text-xs text-indigo-200 mt-0.5">Học sinh: <strong>${esc(rec.name)}</strong>${rec.studentId ? ` (${esc(rec.studentId)})` : ""} • Lớp: <strong>${esc(rec.class || "—")}</strong></p>
          </div>
          <button type="button" onclick="document.getElementById('modal-exam-result-summary').style.display='none'"
            class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white font-black cursor-pointer shrink-0">✕</button>
        </div>

        <div class="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1 bg-slate-50">
          <div class="p-4 rounded-2xl bg-white border-2 border-indigo-200 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div>
              <div class="text-xs font-bold uppercase text-slate-500">TỔNG ĐIỂM BÀI KIỂM TRA</div>
              <div class="text-3xl font-black text-indigo-950 mt-0.5">${rec.finalScore10.toFixed(2)} <span class="text-base font-bold text-slate-500">/ 10.00 đ (${rec.overallPercent}%)</span></div>
            </div>
            <div class="px-4 py-2 rounded-2xl border-2 font-black text-base ${rk.cls}">
              ${rk.icon} ${rk.rank}
            </div>
          </div>

          <div class="grid grid-cols-2 ${ps.hasEssay ? "sm:grid-cols-4" : "sm:grid-cols-3"} gap-2.5 text-center text-xs">
            <div class="p-3 rounded-2xl bg-white border border-emerald-200">
              <div class="font-bold text-slate-500">Phần I (TN)</div>
              <div class="text-lg font-black text-emerald-700 mt-0.5">${ps.mcq.toFixed(2)}<span class="text-xs text-slate-400">/${ps.maxMcq.toFixed(1)}</span></div>
              <div class="text-[11px] text-slate-600">${sc.mcqCorrectCount || 0} câu đúng</div>
            </div>
            <div class="p-3 rounded-2xl bg-white border border-amber-200">
              <div class="font-bold text-slate-500">Phần II (Đ/S)</div>
              <div class="text-lg font-black text-amber-700 mt-0.5">${ps.tf.toFixed(2)}<span class="text-xs text-slate-400">/${ps.maxTf.toFixed(1)}</span></div>
              <div class="text-[11px] text-slate-600">${sc.tfCorrectItemCount || 0} ý đúng</div>
            </div>
            <div class="p-3 rounded-2xl bg-white border border-cyan-200">
              <div class="font-bold text-slate-500">Phần III (TLN)</div>
              <div class="text-lg font-black text-cyan-700 mt-0.5">${ps.sa.toFixed(2)}<span class="text-xs text-slate-400">/${ps.maxSa.toFixed(1)}</span></div>
              <div class="text-[11px] text-slate-600">${sc.saCorrectCount || 0} câu đúng</div>
            </div>
            ${
              ps.hasEssay
                ? `<div class="p-3 rounded-2xl bg-white border border-purple-200">
                    <div class="font-bold text-slate-500">Phần IV (Tự luận)</div>
                    <div class="text-lg font-black text-purple-700 mt-0.5">${ps.essay.toFixed(2)}<span class="text-xs text-slate-400">/${ps.maxEssay.toFixed(1)}</span></div>
                    <div class="text-[11px] text-slate-600">${essays.length} bài tự luận</div>
                  </div>`
                : ""
            }
          </div>

          ${essayBreakdownHtml}

          <div class="p-3.5 rounded-2xl bg-sky-50 border border-sky-300 space-y-2 text-xs text-sky-950">
            <div class="font-black">📤 Gửi kết quả cho Thầy/Cô (Lớp học đảo ngược):</div>
            <p>Điểm đã được tự động lưu vào báo cáo lớp trên thiết bị này. Nếu em làm bài trên điện thoại từ link Zalo, hãy bấm nút bên dưới để sao chép <strong>Mã Nộp Bài</strong> gửi lại cho Thầy/Cô:</p>
            <button type="button" onclick="window.copyExamSubmissionCode(this)"
              class="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs sm:text-sm shadow cursor-pointer active:scale-95">
              📤 Sao chép Mã Nộp Bài gửi Thầy/Cô qua Zalo
            </button>
          </div>
        </div>

        <div class="p-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-end gap-2 shrink-0">
          ${
            ps.hasEssay
              ? `<button type="button" onclick="document.getElementById('modal-exam-result-summary').style.display='none'; if(typeof window.switchStudyTab==='function') window.switchStudyTab('essay');"
                  class="px-4 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 font-bold text-xs cursor-pointer">
                  ✍️ Xem chấm Phần Tự luận
                </button>`
              : ""
          }
          <button type="button" onclick="document.getElementById('modal-exam-result-summary').style.display='none';"
            class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer">
            👁️ Xem đáp án & Lời giải chi tiết
          </button>
        </div>
      </div>
    `;
  }

  function submitUpgradedMultiPartExam(force) {
    const b = getBridge();
    const lesson = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
    if (!lesson || !lesson.isChapterReview) return;

    const state = b.getChapterExamState ? b.getChapterExamState() : window.chapterExamState;
    if (state && state.submitted && window.__LAST_EXAM_SUBMISSION_RECORD__) {
      openExamResultModal(lesson, state, window.__LAST_EXAM_SUBMISSION_RECORD__);
      return;
    }

    const curSec = lesson.sections && lesson.sections[0] ? lesson.sections[0] : null;
    const mcqs = (curSec && curSec.mcqs) || [];
    const tfList = (b.getActiveTFQuestions ? b.getActiveTFQuestions() : window.activeTFQuestions) || [];
    const saList = (b.getActiveSAQuestions ? b.getActiveSAQuestions() : window.activeSAQuestions) || [];
    const essayList = lesson.essayQuestions || [];

    const tfAns = (b.getTfAnswers ? b.getTfAnswers() : window.tfAnswers) || {};
    const saAns = (b.getSaAnswers ? b.getSaAnswers() : window.saAnswers) || {};
    const esAns = window.essayAnswers || {};

    let answeredMCQ = 0;
    mcqs.forEach((_, idx) => {
      if (state.mcqAnswers && state.mcqAnswers[idx]) answeredMCQ++;
    });

    let answeredTF = 0;
    tfList.forEach((q) => {
      (q.items || []).forEach((it) => {
        const k = it.key || it.label;
        if (tfAns[`${q.id}_${k}`]) answeredTF++;
      });
    });
    const totalTFItems = tfList.length * 4;

    let answeredSA = 0;
    saList.forEach((q) => {
      if (saAns[q.id] && String(saAns[q.id]).trim().length > 0) answeredSA++;
    });

    let answeredEssay = 0;
    essayList.forEach((eq) => {
      const a = esAns[eq.id];
      if (a && (String(a.text || "").trim().length > 0 || a.imageDataUrl)) answeredEssay++;
    });

    const totalQ = mcqs.length + totalTFItems + saList.length + essayList.length;
    const totalA = answeredMCQ + answeredTF + answeredSA + answeredEssay;

    if (!force && totalA < totalQ) {
      const unans = [];
      if (answeredMCQ < mcqs.length) unans.push(`• Phần I (Trắc nghiệm): còn thiếu ${mcqs.length - answeredMCQ}/${mcqs.length} câu`);
      if (answeredTF < totalTFItems) unans.push(`• Phần II (Đúng / Sai): còn thiếu ${totalTFItems - answeredTF}/${totalTFItems} ý`);
      if (answeredSA < saList.length) unans.push(`• Phần III (Trả lời ngắn): còn thiếu ${saList.length - answeredSA}/${saList.length} câu`);
      if (answeredEssay < essayList.length) unans.push(`• Phần IV (Tự luận): còn thiếu ${essayList.length - answeredEssay}/${essayList.length} bài`);

      if (
        !confirm(
          "Em còn một số câu chưa hoàn thành:\n" +
            unans.join("\n") +
            "\n\nEm có chắc chắn muốn NỘP BÀI ngay bây giờ để hệ thống chấm điểm tự động và mở lời giải chi tiết không?"
        )
      ) {
        return;
      }
    }

    const examGrade = String(
      lesson.lessonPracticeGrade || lesson.periodicGrade || lesson.grade || (b.getStudentInfo ? b.getStudentInfo().grade : "12")
    ).replace(/[^0-9]/g, "");
    const hasEssay = essayList.length > 0;
    const isGrade12 = examGrade === "12" || lesson.isGraduationExam;

    // 1. Phần I: Trắc nghiệm (3.00 đ)
    let mcqScore = 0;
    let mcqCorrectCount = 0;
    const mcqWeight = mcqs.length > 0 ? 3.0 / mcqs.length : 0.25;
    mcqs.forEach((m, idx) => {
      const u = state.mcqAnswers && state.mcqAnswers[idx];
      if (u && m.correct && u.toUpperCase() === m.correct.toUpperCase()) {
        mcqScore += mcqWeight;
        mcqCorrectCount++;
      }
    });
    mcqScore = Number(mcqScore.toFixed(2));

    // 2. Phần II: Đúng / Sai (chuẩn Bộ GD&ĐT: 0.10, 0.25, 0.50, 1.00 / câu)
    let tfScore = 0;
    let tfCorrectItemCount = 0;
    const tfItemScores = {};
    tfList.forEach((q) => {
      let c = 0;
      (q.items || []).forEach((it) => {
        const k = it.key || it.label;
        const u = tfAns[`${q.id}_${k}`];
        if (u === String(it.correct)) {
          c++;
          tfCorrectItemCount++;
        }
      });
      const qs = c === 1 ? 0.1 : c === 2 ? 0.25 : c === 3 ? 0.5 : c === 4 ? 1.0 : 0;
      tfItemScores[q.id] = qs;
      tfScore += qs;
    });
    tfScore = Number(tfScore.toFixed(2));
    const maxTfScore = Number((tfList.length * 1.0).toFixed(2));

    // 3. Phần III: Trả lời ngắn
    let saScore = 0;
    let saCorrectCount = 0;
    const targetSaMax = lesson.isLessonPracticeExam || isGrade12 || !hasEssay ? 3.0 : 2.0;
    const saWeight = saList.length > 0 ? targetSaMax / saList.length : 0.5;
    const saScoresRef = (b.getSaScores ? b.getSaScores() : window.saScores) || {};
    saList.forEach((q) => {
      const rawVal = saAns[q.id] || "";
      const stdCorrect = typeof window.getQuestionCorrectAnswer === "function" ? window.getQuestionCorrectAnswer(q) : q.correctAnswer || q.answer || "";
      if (!q.correctAnswer && stdCorrect) q.correctAnswer = stdCorrect;
      if (!q.answer && stdCorrect) q.answer = stdCorrect;
      const ok = typeof window.isShortAnswerCorrect === "function" ? window.isShortAnswerCorrect(rawVal, q) : String(rawVal).trim() === String(stdCorrect).trim();
      if (ok) {
        saScore += saWeight;
        saCorrectCount++;
        saScoresRef[q.id] = saWeight;
      } else {
        saScoresRef[q.id] = 0.0;
      }
    });
    saScore = Number(saScore.toFixed(2));

    // 4. Phần IV: Tự luận (tự chấm theo biểu điểm rubric nếu đề có phần tự luận)
    let essayScore = 0;
    let maxEssayScore = 0;
    window.essayGrades = window.essayGrades || {};
    essayList.forEach((eq) => {
      const m = Number(eq.maxScore) || 1.0;
      maxEssayScore += m;
      const graded = gradeSingleEssayAuto(eq, esAns[eq.id]);
      window.essayGrades[eq.id] = graded;
      essayScore += graded.score;
    });
    essayScore = Number(essayScore.toFixed(2));
    maxEssayScore = Number(maxEssayScore.toFixed(2));

    // 5. Tổng hợp điểm thang 10.00
    const totalRawScore = Number((mcqScore + tfScore + saScore + essayScore).toFixed(2));
    const scale10Score = Math.min(10.0, totalRawScore);
    const overallPercent = Math.round((scale10Score / 10.0) * 100);

    state.submitted = true;
    state.scores = {
      mcqScore,
      tfScore,
      maxTfScore,
      saScore,
      maxSaScore: targetSaMax,
      essayScore,
      maxEssayScore,
      totalRawScore,
      scale10Score,
      overallPercent,
      mcqCorrectCount,
      tfCorrectItemCount,
      saCorrectCount,
      tfItemScores
    };

    // Mở khóa tuần tự nếu là Đề Định Kỳ
    if (lesson.isPeriodicExam) {
      const pGrade = lesson.periodicGrade || "12";
      const pPeriod = lesson.periodicPeriod || "gk1";
      const pIndex = lesson.periodicExamIndex || 1;
      const unlockKey = `PERIODIC_UNLOCKED_${pGrade}_${pPeriod}`;
      const curUnlocked = parseInt(localStorage.getItem(unlockKey) || "1", 10);
      if (curUnlocked <= pIndex) localStorage.setItem(unlockKey, String(pIndex + 1));
    }

    // Dừng đồng hồ & đồng bộ kết quả sang Lớp học đảo ngược
    if (b.stopStudyTimer) {
      try { b.stopStudyTimer(); } catch (e) {}
    }
    const rec = syncExamResultToFlippedClassroom(lesson, state);

    // Re-render tất cả các phần của đề để hiện đáp án & lời giải
    if (typeof window.renderMCQPanel === "function") window.renderMCQPanel();
    if (typeof window.renderTFPanel === "function") window.renderTFPanel();
    if (typeof window.renderSAPanel === "function") window.renderSAPanel();
    renderUpgradedEssayPanel();
    updateExamPartTabCounters();

    // Hiện bảng kết quả chi tiết & nút sao chép Mã Nộp Bài gửi Zalo
    openExamResultModal(lesson, state, rec);
  }

  // =========================================================================
  // 4. HELPER MỞ THẲNG ĐỀ ÔN TẬP BÀI HỌC HOẶC ĐỀ ĐỊNH KỲ TỪ LINK GIAO BÀI ZALO
  // =========================================================================
  window.launchAssignedExam = function (type, targetId, grade, titleFallback) {
    const g = String(grade || "12").replace(/[^0-9]/g, "") || "12";
    if (type === "periodic_exam" || String(targetId).startsWith("periodic:")) {
      const parts = String(targetId).split(":");
      const pg = parts[1] || g;
      const pk = parts[2] || "gk1";
      const pNum = parseInt(parts[3] || "1", 10) || 1;
      if (typeof window.startPeriodicExam === "function") {
        window.startPeriodicExam(pg, pk, pNum);
        const b = getBridge();
        const cur = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
        if (cur) {
          cur.assignedType = "periodic_exam";
          cur.assignedTargetId = `periodic:${pg}:${pk}:${pNum}`;
        }
        window.essayAnswers = {};
        window.essayGrades = {};
        updateExamPartTabCounters();
        return true;
      }
    } else if (type === "practice_exam" || String(targetId).startsWith("pexam:")) {
      const parts = String(targetId).split(":");
      const lid = parts[1] || "";
      const exNum = parseInt(parts[2] || "1", 10) || 1;
      const db = window.DEDICATED_LESSONS_DB || {};
      const lessonMeta = db[lid];
      const lTitle = (lessonMeta && lessonMeta.lessonTitle) || titleFallback || lid;
      if (typeof window.selectSgkLesson === "function") {
        window.selectSgkLesson(lTitle, g);
      }
      if (typeof window.startLessonPracticeExam === "function") {
        window.startLessonPracticeExam(exNum);
        const b = getBridge();
        const cur = b.getActiveLesson ? b.getActiveLesson() : window.activeLesson;
        if (cur) {
          cur.lessonPracticeLessonId = lid;
          cur.assignedType = "practice_exam";
          cur.assignedTargetId = `pexam:${lid}:${exNum}`;
        }
        window.essayAnswers = {};
        window.essayGrades = {};
        updateExamPartTabCounters();
        return true;
      }
    }
    return false;
  };

  window.gradeSingleEssayAuto = gradeSingleEssayAuto;
  window.updateExamPartTabCounters = updateExamPartTabCounters;
  window.initExamEssayGrader = function () {
    window.__UPGRADED_RENDER_ESSAY__ = renderUpgradedEssayPanel;
    window.__UPGRADED_SUBMIT_EXAM__ = submitUpgradedMultiPartExam;
    window.renderEssayPanel = renderUpgradedEssayPanel;
    window.submitChapterReviewExam = submitUpgradedMultiPartExam;
    // Bắt sự kiện click/nhập trên các tab để cập nhật số câu đã làm trên thanh Phần 1..4
    if (!window.__examCounterListenerBound) {
      document.addEventListener("change", () => updateExamPartTabCounters(), true);
      document.addEventListener("click", (e) => {
        if (e.target && e.target.closest && (e.target.closest(".panel-mcq-opt") || e.target.closest("#panel-tf") || e.target.closest("#exam-sub-nav"))) {
          setTimeout(updateExamPartTabCounters, 30);
        }
      });
      window.__examCounterListenerBound = true;
    }
  };
})();
