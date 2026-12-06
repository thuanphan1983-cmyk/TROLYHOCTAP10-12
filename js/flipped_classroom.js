/**
 * QUẢN LÝ LỚP HỌC - LỚP HỌC ĐẢO NGƯỢC (FLIPPED CLASSROOM)
 * Tác giả: Phan Đình Thuấn / Thuấn Phan - Toán 10, 11, 12 KNTT (GDPT 2018)
 *
 * Tính năng:
 * 1. GV tạo lớp, nhập danh sách HS (thêm lẻ hoặc dán hàng loạt từ Excel/CSV),
 *    mỗi HS có 1 mã định danh duy nhất trong lớp.
 * 2. Khi chọn lớp: xem danh sách & thông tin HS, giao bài học trước giờ lên lớp.
 * 3. Báo cáo Lớp học đảo ngược:
 *    - Tỷ lệ hoàn thành của lớp
 *    - Mục làm sai nhiều nhất
 *    - Dạng toán làm sai nhiều nhất
 *    - Câu hỏi làm sai nhiều nhất (kèm lời giải chi tiết)
 * 4. Tự động tạo "Phiếu Chữa Phần Yếu & Bài Tập Bổ Sung Trên Lớp" (chiếu/in PDF)
 *    để sáng lên lớp GV chỉ tập trung chữa phần yếu và luyện thêm bài tập bổ sung.
 */

(function () {
  "use strict";

  const STORAGE_KEY = "KNTT_FLIPPED_CLASSROOM_DB_V1";

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatRichMathText(str) {
    if (!str) return "";
    const s = String(str);
    // Protect LaTeX blocks ($...$ and $$...$$) from markdown replacement while escaping HTML safely
    const tokens = [];
    const protectedStr = s.replace(/(\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])+\$)/g, (m) => {
      const idx = tokens.length;
      tokens.push(esc(m));
      return `@@MATH_${idx}@@`;
    });
    let html = esc(protectedStr)
      .replace(/\*\*([\s\S]*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br/>");
    html = html.replace(/@@MATH_(\d+)@@/g, (_, idx) => tokens[Number(idx)] || "");
    return html;
  }

  // =========================================================================
  // TẠO & GIẢI MÃ LINK GIAO BÀI LỚP HỌC ĐẢO NGƯỢC (GỬI QUA ZALO NHÓM LỚP)
  // =========================================================================
  const CANONICAL_APP_URL = "https://trolyhoctaptoan10-12.vercel.app/";
  const PERIOD_LABELS = {
    gk1: "Giữa Học Kỳ 1",
    ck1: "Cuối Học Kỳ 1",
    gk2: "Giữa Học Kỳ 2",
    ck2: "Cuối Học Kỳ 2"
  };
  let assignFormType = "lesson"; // 'lesson' | 'practice_exam' | 'periodic_exam'
  let assignPeriodicPeriod = "gk1";
  let selectedShareAsgId = null;
  let inspectedAsgId = null;
  let asgStudentFilter = "all"; // 'all' | 'done' | 'missing'
  let expandedStudentKey = null;
  let justAssignedBannerMsg = "";

  function getAssignmentType(asg) {
    if (!asg) return "lesson";
    if (asg.type) return asg.type;
    const lid = String(asg.lessonId || "");
    if (lid.startsWith("periodic:")) return "periodic_exam";
    if (lid.startsWith("pexam:")) return "practice_exam";
    return "lesson";
  }

  function isExamAssignment(asg) {
    const t = getAssignmentType(asg);
    return t === "practice_exam" || t === "periodic_exam";
  }

  function assignmentHasEssay(asg) {
    if (!asg) return false;
    if (asg.hasEssay !== undefined) return Boolean(asg.hasEssay);
    if (getAssignmentType(asg) === "periodic_exam") {
      const g = String(asg.grade || (String(asg.lessonId || "").split(":")[1] || "12")).replace(/[^0-9]/g, "");
      return g === "10" || g === "11";
    }
    return false;
  }

  function getAssignmentTypeMeta(asg) {
    const t = getAssignmentType(asg);
    if (t === "periodic_exam") {
      const hasEs = assignmentHasEssay(asg);
      return {
        badge: hasEs ? "🏆 ĐỀ ĐỊNH KỲ (4 PHẦN • CÓ TỰ LUẬN)" : "🏆 ĐỀ ĐỊNH KỲ (3 PHẦN)",
        shortBadge: "🏆 ĐỀ ĐỊNH KỲ",
        cls: "bg-purple-100 text-purple-900 border-purple-300",
        actionLabel: "Mở đề thi"
      };
    }
    if (t === "practice_exam") {
      return {
        badge: "📝 ĐỀ ÔN TẬP BÀI HỌC (3 PHẦN)",
        shortBadge: "📝 ĐỀ ÔN TẬP",
        cls: "bg-emerald-100 text-emerald-900 border-emerald-300",
        actionLabel: "Mở đề ôn tập"
      };
    }
    return {
      badge: "📖 BÀI HỌC SGK",
      shortBadge: "📖 BÀI HỌC SGK",
      cls: "bg-indigo-100 text-indigo-900 border-indigo-300",
      actionLabel: "Mở bài học"
    };
  }

  function getPeriodicExamsForGrade(grade, periodKey) {
    const g = String(grade || "12").replace(/[^0-9]/g, "") || "12";
    const db = window.PERIODIC_EXAMS_DB || {};
    const gradeObj = db[g] || {};
    return gradeObj[periodKey] || [];
  }

  function toIsoDate(d) {
    const dt = d instanceof Date ? d : new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const day = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDaysIso(baseDate, days) {
    const dt = baseDate instanceof Date ? new Date(baseDate.getTime()) : new Date();
    dt.setDate(dt.getDate() + days);
    return toIsoDate(dt);
  }

  function formatVnDate(isoStr) {
    if (!isoStr) return "";
    const m = String(isoStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(isoStr);
    return `${m[3]}/${m[2]}/${m[1]}`;
  }

  function formatAssignmentSchedule(asg) {
    if (!asg) return "Trước giờ lên lớp";
    if (asg.startDate && asg.endDate) {
      const s = formatVnDate(asg.startDate);
      const e = formatVnDate(asg.endDate);
      const t = asg.dueTime ? `${asg.dueTime} ` : "";
      return `Từ ${s} đến ${t}${e}`;
    }
    if (asg.endDate) {
      return `Hạn ${asg.dueTime ? asg.dueTime + " " : ""}${formatVnDate(asg.endDate)}`;
    }
    return asg.dueDate || "Trước giờ lên lớp";
  }

  function getAssignmentTimeStatus(asg) {
    if (!asg || (!asg.startDate && !asg.endDate)) {
      return { code: "open", label: "🟢 Đang mở", badgeCls: "bg-emerald-100 text-emerald-800 border-emerald-300" };
    }
    const now = new Date();
    const todayIso = toIsoDate(now);
    if (asg.startDate && todayIso < asg.startDate) {
      return { code: "upcoming", label: "⏳ Sắp mở", badgeCls: "bg-amber-100 text-amber-900 border-amber-300" };
    }
    if (asg.endDate) {
      const dueTime = asg.dueTime || "23:59";
      const [hh, mm] = dueTime.split(":").map((x) => parseInt(x, 10) || 0);
      const parts = asg.endDate.split("-").map((x) => parseInt(x, 10));
      if (parts.length === 3) {
        const endDt = new Date(parts[0], parts[1] - 1, parts[2], hh, mm, 59);
        if (now > endDt) {
          return { code: "expired", label: "🔴 Đã hết hạn", badgeCls: "bg-rose-100 text-rose-800 border-rose-300" };
        }
      }
    }
    return { code: "open", label: "🟢 Đang mở", badgeCls: "bg-emerald-100 text-emerald-800 border-emerald-300" };
  }

  function stripDiacritics(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  function toBase64Url(str) {
    try {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch (e) {
      return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }
  }

  function fromBase64Url(b64) {
    let s = String(b64 || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    try {
      const bin = atob(s);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch (e) {
      return decodeURIComponent(escape(atob(s)));
    }
  }

  function getShareBaseUrl() {
    try {
      if (window.location && (window.location.protocol === "http:" || window.location.protocol === "https:")) {
        return window.location.origin + window.location.pathname;
      }
    } catch (e) {}
    return CANONICAL_APP_URL;
  }

  function buildZaloAssignmentLink(cls, asg) {
    if (!cls || !asg) return CANONICAL_APP_URL;
    const base = getShareBaseUrl();
    const prefix = `${String(cls.name || "").toUpperCase()}-`;
    const students = cls.students || [];
    const compactRoster = students.map((st) => {
      const sid = String(st.id || "").trim();
      const shortId = sid.toUpperCase().startsWith(prefix) ? sid.slice(prefix.length) : sid;
      return `${shortId}|${String(st.name || "").trim()}`;
    });

    const corePayload = {
      v: 2,
      tp: getAssignmentType(asg),
      he: assignmentHasEssay(asg) ? 1 : 0,
      c: cls.name,
      g: String(cls.grade || "12"),
      sc: cls.school || "THPT Kỳ Anh",
      l: asg.lessonId,
      lt: asg.lessonTitle,
      sd: asg.startDate || "",
      ed: asg.endDate || "",
      dt: asg.dueTime || "",
      d: formatAssignmentSchedule(asg),
      n: asg.note || "",
      a: asg.id
    };

    const fullPayload = Object.assign({}, corePayload, { p: prefix, s: compactRoster });
    let encoded = toBase64Url(JSON.stringify(fullPayload));
    let url = `${base}?giao=${encoded}`;

    // Zalo & trình duyệt di động hỗ trợ tốt <= 3500 ký tự; nếu lớp quá đông thì giữ bản siêu gọn không nhúng DS
    if (url.length > 3400) {
      encoded = toBase64Url(JSON.stringify(corePayload));
      url = `${base}?giao=${encoded}`;
    }
    return url;
  }

  function decodeZaloAssignmentParam(param) {
    if (!param) return null;
    try {
      const data = JSON.parse(fromBase64Url(param));
      if (!data || !data.c || !data.l) return null;
      const prefix = typeof data.p === "string" ? data.p : `${String(data.c).toUpperCase()}-`;
      const roster = Array.isArray(data.s)
        ? data.s
            .map((entry) => {
              const parts = String(entry || "").split("|");
              if (parts.length < 2) return null;
              const rawId = parts[0].trim();
              const fullId = rawId.includes("-") ? rawId : prefix + rawId;
              return { id: fullId, name: parts.slice(1).join("|").trim(), note: "" };
            })
            .filter(Boolean)
        : [];
      return {
        type: String(data.tp || (String(data.l).startsWith("periodic:") ? "periodic_exam" : String(data.l).startsWith("pexam:") ? "practice_exam" : "lesson")),
        hasEssay: Boolean(data.he),
        className: String(data.c),
        grade: String(data.g || "12"),
        school: String(data.sc || "THPT Kỳ Anh"),
        lessonId: String(data.l),
        lessonTitle: String(data.lt || data.l),
        startDate: String(data.sd || ""),
        endDate: String(data.ed || ""),
        dueTime: String(data.dt || ""),
        dueDate: String(data.d || "Trước giờ lên lớp"),
        note: String(data.n || ""),
        assignmentId: String(data.a || "asg_" + data.l),
        roster
      };
    } catch (e) {
      console.error("Lỗi giải mã link giao bài Zalo:", e);
      return null;
    }
  }

  function buildZaloAssignmentMessage(cls, asg) {
    const link = buildZaloAssignmentLink(cls, asg);
    const schedule = formatAssignmentSchedule(asg);
    const tType = getAssignmentType(asg);
    const hasEs = assignmentHasEssay(asg);
    const typeDesc =
      tType === "periodic_exam"
        ? `Đề thi Định kỳ Toán ${cls.grade} KNTT (${hasEs ? "4 phần: Trắc nghiệm, Đúng/Sai, Trả lời ngắn & Tự luận chấm tự động" : "3 phần chuẩn Bộ GD&ĐT"})`
        : tType === "practice_exam"
        ? `Đề ôn tập sau bài học Toán ${cls.grade} KNTT (3 phần: 12 TN + 4 Đ/S + 6 TLN)`
        : `Bài tự học trước giờ lên lớp (Toán ${cls.grade} - KNTT)`;
    const actionVerb = isExamAssignment(asg) ? "làm đề và nộp bài chấm điểm tự động" : "vào học ngay";
    const doneHint = isExamAssignment(asg)
      ? `📌 Làm xong bấm "Nộp Bài Thi" để web tự chấm điểm toàn đề (gồm cả phần Tự luận nếu có), rồi bấm "Sao chép Mã Nộp Bài" gửi lại cho Thầy/Cô nhé!`
      : `📌 Học xong nhớ bấm "Sao chép Mã Nộp Bài" trên Phiếu đánh giá để gửi lại cho Thầy/Cô nhé!`;
    const lines = [
      `📚 [LỚP HỌC ĐẢO NGƯỢC - LỚP ${cls.name}]`,
      `Thầy/Cô giao ${typeDesc}:`,
      `• Nội dung: ${asg.lessonTitle}`,
      `• Thời gian thực hiện: ${schedule}`
    ];
    if (asg.note) lines.push(`• Dặn dò: ${asg.note}`);
    lines.push(
      `👉 Các em bấm vào link bên dưới, chọn đúng tên / mã định danh của mình để ${actionVerb}:`,
      link,
      doneHint
    );
    return lines.join("\n");
  }

  function getAssignmentProgressSummary(cls, asg) {
    const rpt = computeClassReport(cls, asg ? asg.lessonId : null);
    const students = cls.students || [];
    const completedStudents = [];
    const missingStudents = [];
    students.forEach((st) => {
      const sub = rpt.subByStudentId[st.id];
      if (sub) completedStudents.push({ student: st, sub });
      else missingStudents.push(st);
    });
    return {
      rpt,
      totalCount: students.length,
      doneCount: completedStudents.length,
      missingCount: missingStudents.length,
      completionRate: students.length > 0 ? Math.round((completedStudents.length / students.length) * 100) : 0,
      completedStudents,
      missingStudents
    };
  }

  function buildZaloReminderMessage(cls, asg) {
    const summary = getAssignmentProgressSummary(cls, asg);
    const schedule = formatAssignmentSchedule(asg);
    const link = buildZaloAssignmentLink(cls, asg);
    const isEx = isExamAssignment(asg);
    const taskNoun = isEx ? "đề kiểm tra / ôn tập" : "bài tự học";

    if (summary.missingCount === 0) {
      return [
        `🎉 [KHEN NGỢI LỚP ${cls.name} — HOÀN THÀNH 100%]`,
        `Nội dung giao: ${asg.lessonTitle}`,
        `Thời gian: ${schedule}`,
        `👏 Tuyệt vời! Cả ${summary.doneCount}/${summary.totalCount} học sinh của lớp đã hoàn thành đầy đủ ${taskNoun} (Điểm TB: ${(summary.rpt.avgFinalPercent / 10).toFixed(2)}/10). Hẹn gặp cả lớp trên lớp học nhé!`
      ].join("\n");
    }

    const missingLines = summary.missingStudents.map((st, idx) => `${idx + 1}. ${st.name} (Mã: ${st.id})`);
    return [
      `⏰ [NHẮC NHỞ ${isEx ? "LÀM ĐỀ" : "HỌC BÀI"} - LỚP ${cls.name}]`,
      `• Nội dung giao: ${asg.lessonTitle}`,
      `• Thời gian: ${schedule}`,
      `• Tiến độ hiện tại: ${summary.doneCount}/${summary.totalCount} bạn đã hoàn thành (${summary.completionRate}%).`,
      `⚠️ Còn ${summary.missingCount} bạn sau ${isEx ? "CHƯA LÀM ĐỀ" : "CHƯA HỌC BÀI"}:`,
      ...missingLines,
      `👉 Các em có tên trên khẩn trương bấm vào link dưới đây để ${isEx ? "làm đề" : "học"} và nộp Mã kết quả đúng hạn nhé:`,
      link
    ].join("\n");
  }

  function buildMissingStudentsPlainList(cls, asg) {
    const summary = getAssignmentProgressSummary(cls, asg);
    if (summary.missingCount === 0) {
      return `Lớp ${cls.name} (${asg.lessonTitle}): 100% học sinh đã hoàn thành (${summary.doneCount}/${summary.totalCount}).`;
    }
    return (
      `DANH SÁCH HỌC SINH CHƯA HỌC — LỚP ${cls.name}\n` +
      `Bài: ${asg.lessonTitle} (${formatAssignmentSchedule(asg)})\n` +
      `Chưa hoàn thành: ${summary.missingCount}/${summary.totalCount} HS\n` +
      summary.missingStudents.map((st, i) => `${i + 1}. ${st.id} — ${st.name}`).join("\n")
    );
  }

  function copyTextToClipboard(text, btnEl, successLabel, fallbackPromptTitle) {
    const done = () => {
      if (btnEl) {
        const prev = btnEl.innerHTML;
        btnEl.innerHTML = successLabel || "✅ Đã sao chép!";
        setTimeout(() => {
          btnEl.innerHTML = prev;
        }, 2000);
      } else {
        alert(successLabel || "Đã sao chép thành công! Thầy/Cô chỉ cần dán (Ctrl+V) vào nhóm Zalo lớp.");
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => {
        prompt(fallbackPromptTitle || "Sao chép nội dung bên dưới gửi nhóm Zalo:", text);
      });
    } else {
      prompt(fallbackPromptTitle || "Sao chép nội dung bên dưới gửi nhóm Zalo:", text);
    }
  }

  function renderMathIn(el) {
    if (el && typeof window.renderMath === "function") {
      try {
        window.renderMath(el);
      } catch (e) {}
    }
  }

  function getCurriculumLessonsByGrade(grade) {
    const g = String(grade).replace(/[^0-9]/g, "") || "12";
    const db = window.DEDICATED_LESSONS_DB || {};
    const list = [];
    Object.keys(db).forEach((k) => {
      if (k === "toan11_ontap_c4") return;
      const item = db[k];
      const itemG = String(item.grade || "").replace(/[^0-9]/g, "");
      if (itemG === g) {
        list.push({
          id: k,
          lessonTitle: item.lessonTitle,
          num: parseInt((k.split("bai")[1] || "0"), 10)
        });
      }
    });
    list.sort((a, b) => a.num - b.num);
    return list;
  }

  function buildSeedDatabase() {
    const sampleLesson12 = "Bài 1: Tính đơn điệu và cực trị của hàm số";
    const sampleLesson11 = "Bài 1: Giá trị lượng giác của góc lượng giác";
    const sampleLesson10 = "Bài 1: Mệnh đề";

    const students12 = [
      { id: "12A1-01", name: "Nguyễn Minh Anh", note: "Tổ 1" },
      { id: "12A1-02", name: "Trần Hoàng Bảo", note: "Tổ 1" },
      { id: "12A1-03", name: "Lê Thị Thảo Vy", note: "Tổ 2" },
      { id: "12A1-04", name: "Phạm Quốc Dũng", note: "Tổ 2" },
      { id: "12A1-05", name: "Võ Ngọc Hà", note: "Tổ 3" },
      { id: "12A1-06", name: "Đặng Quang Huy", note: "Tổ 3" },
      { id: "12A1-07", name: "Hoàng Gia Linh", note: "Tổ 4" },
      { id: "12A1-08", name: "Bùi Tuấn Kiệt", note: "Tổ 4" }
    ];

    // Tạo dữ liệu mẫu thực tế thể hiện rõ câu/mục/dạng sai nhiều để GV thử nghiệm ngay
    const makeSub = (stu, workPct, interPct, rank, mins, errs) => {
      const finalPct = Number((workPct * 0.9 + interPct * 0.1).toFixed(1));
      const finalScore10 = Number((finalPct / 10).toFixed(2));
      const itemResults = [
        {
          questionId: "sec1_mcq1",
          question: "Cho hàm số $y = x^3 - 3x^2 + 2$. Hàm số đồng biến trên khoảng nào?",
          sectionNumber: 1,
          sectionTitle: "Mục 1: Tính đơn điệu của hàm số",
          formTag: "Dạng 1: Xét tính đơn điệu dựa vào đạo hàm",
          isCorrect: !errs.includes("sec1_mcq1")
        },
        {
          questionId: "sec1_mcq2",
          question: "Hàm số phân thức $y = \\frac{2x - 1}{x + 1}$ đồng biến trên khoảng nào sau đây?",
          sectionNumber: 1,
          sectionTitle: "Mục 1: Tính đơn điệu của hàm số",
          formTag: "Dạng 1: Xét tính đơn điệu dựa vào đạo hàm",
          isCorrect: !errs.includes("sec1_mcq2")
        },
        {
          questionId: "sec2_mcq1",
          question: "Cho hàm số $y = x^3 - 3x^2 + 2$. Điểm cực tiểu của hàm số đã cho là:",
          sectionNumber: 2,
          sectionTitle: "Mục 2: Cực trị của hàm số",
          formTag: "Dạng 1: Tìm cực trị bằng bảng biến thiên",
          isCorrect: !errs.includes("sec2_mcq1")
        },
        {
          questionId: "sec2_mcq4",
          question: "Tìm $m$ để hàm số bậc ba đạt cực đại tại $x = 1$ (bài toán chứa tham số).",
          sectionNumber: 2,
          sectionTitle: "Mục 2: Cực trị của hàm số",
          formTag: "Dạng 2: Tìm tham số m để hàm số đạt cực trị",
          isCorrect: !errs.includes("sec2_mcq4")
        },
        {
          questionId: "cq_sa_3",
          question: "Tìm số giá trị nguyên của tham số $m$ để hàm số $y = \\frac{1}{3}x^3 - mx^2 + 4x - 1$ đồng biến trên $\\mathbb{R}$.",
          sectionNumber: 1,
          sectionTitle: "Mục 1: Tính đơn điệu của hàm số",
          formTag: "Dạng 2: Tìm tham số m để hàm số đơn điệu trên R",
          isCorrect: !errs.includes("cq_sa_3")
        },
        {
          questionId: "cq_tf_2_d",
          question: "Khẳng định về giá trị cực đại luôn lớn hơn giá trị cực tiểu của hàm số.",
          sectionNumber: 2,
          sectionTitle: "Mục 2: Cực trị của hàm số",
          formTag: "Dạng 2: Tìm tham số m để hàm số đạt cực trị",
          isCorrect: !errs.includes("cq_tf_2_d")
        }
      ];
      return {
        id: `sub_${stu.id}_toan12_bai1`,
        studentId: stu.id,
        name: stu.name,
        class: "12A1",
        lessonId: "toan12_bai1",
        lesson: sampleLesson12,
        workPercent: workPct,
        interactionPercent: interPct,
        finalScore10,
        overallPercent: finalPct,
        rank,
        durationSeconds: mins * 60,
        durationFormatted: `${mins} phút 00 giây`,
        interactions: { totalInteractions: Math.round(interPct / 25) },
        itemResults,
        timestamp: new Date(Date.now() - mins * 60000).toISOString()
      };
    };

    const subs12 = [
      makeSub(students12[0], 95, 100, "XUẤT SẮC", 24, []),
      makeSub(students12[1], 84, 80, "TỐT", 21, ["sec2_mcq4"]),
      makeSub(students12[2], 70, 90, "KHÁ", 26, ["sec2_mcq4", "cq_sa_3"]),
      makeSub(students12[3], 56, 60, "TRUNG BÌNH", 18, ["sec1_mcq2", "sec2_mcq4", "cq_tf_2_d"]),
      makeSub(students12[4], 42, 40, "KHÔNG ĐẠT", 15, ["sec1_mcq2", "sec2_mcq1", "sec2_mcq4", "cq_sa_3", "cq_tf_2_d"]),
      makeSub(students12[5], 76, 80, "TỐT", 22, ["sec2_mcq4", "cq_tf_2_d"])
      // students12[6] và [7] chưa làm -> tỷ lệ hoàn thành 6/8 = 75%
    ];

    return {
      selectedClassId: "cls_12a1",
      classes: [
        {
          id: "cls_12a1",
          name: "12A1",
          grade: "12",
          school: "THPT Kỳ Anh",
          schoolYear: "2026-2027",
          createdAt: new Date().toISOString(),
          students: students12,
          assignments: [
            {
              id: "asg_12a1_b1",
              lessonId: "toan12_bai1",
              lessonTitle: sampleLesson12,
              grade: "12",
              startDate: toIsoDate(new Date()),
              endDate: addDaysIso(new Date(), 2),
              dueTime: "21:00",
              dueDate: `Từ ${formatVnDate(toIsoDate(new Date()))} đến 21:00 ${formatVnDate(addDaysIso(new Date(), 2))}`,
              note: "Xem kỹ các dạng toán (b), làm 4 câu mỗi mục và nộp Bài KT ngắn chốt bài trước giờ lên lớp!",
              assignedAt: new Date().toISOString(),
              isActive: true
            }
          ],
          submissions: subs12
        },
        {
          id: "cls_11a1",
          name: "11A1",
          grade: "11",
          school: "THPT Kỳ Anh",
          schoolYear: "2026-2027",
          createdAt: new Date().toISOString(),
          students: [
            { id: "11A1-01", name: "Lê Minh Quân", note: "" },
            { id: "11A1-02", name: "Nguyễn Khánh Huyền", note: "" },
            { id: "11A1-03", name: "Phạm Gia Bảo", note: "" },
            { id: "11A1-04", name: "Trần Phương Anh", note: "" }
          ],
          assignments: [
            {
              id: "asg_11a1_b1",
              lessonId: "toan11_bai1",
              lessonTitle: sampleLesson11,
              grade: "11",
              startDate: toIsoDate(new Date()),
              endDate: addDaysIso(new Date(), 2),
              dueTime: "21:00",
              dueDate: `Từ ${formatVnDate(toIsoDate(new Date()))} đến 21:00 ${formatVnDate(addDaysIso(new Date(), 2))}`,
              note: "Hoàn thành đủ 4 mục lý thuyết và Bài KT chốt bài.",
              assignedAt: new Date().toISOString(),
              isActive: true
            }
          ],
          submissions: []
        },
        {
          id: "cls_10a1",
          name: "10A1",
          grade: "10",
          school: "THPT Kỳ Anh",
          schoolYear: "2026-2027",
          createdAt: new Date().toISOString(),
          students: [
            { id: "10A1-01", name: "Nguyễn Hải Đăng", note: "" },
            { id: "10A1-02", name: "Vũ Mai Chi", note: "" },
            { id: "10A1-03", name: "Đỗ Trọng Nghĩa", note: "" }
          ],
          assignments: [
            {
              id: "asg_10a1_b1",
              lessonId: "toan10_bai1",
              lessonTitle: sampleLesson10,
              grade: "10",
              startDate: toIsoDate(new Date()),
              endDate: addDaysIso(new Date(), 2),
              dueTime: "21:00",
              dueDate: `Từ ${formatVnDate(toIsoDate(new Date()))} đến 21:00 ${formatVnDate(addDaysIso(new Date(), 2))}`,
              note: "Đọc kỹ bảng chân trị và lượng từ trước khi lên lớp.",
              assignedAt: new Date().toISOString(),
              isActive: true
            }
          ],
          submissions: []
        }
      ]
    };
  }

  function loadDb() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.classes) && parsed.classes.length > 0) {
          return parsed;
        }
      }
    } catch (e) {}
    const seed = buildSeedDatabase();
    saveDb(seed);
    return seed;
  }

  function saveDb(db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (e) {
      console.warn("Could not save Flipped Classroom DB:", e);
    }
  }

  let activeInnerTab = "assign"; // 'students' | 'assign' | 'report' | 'remediate'
  let activeReportLessonId = "";
  let showRemediationSolutions = true;

  function getSelectedClass(db) {
    if (!db || !Array.isArray(db.classes) || db.classes.length === 0) return null;
    return db.classes.find((c) => c.id === db.selectedClassId) || db.classes[0];
  }

  function generateNextStudentId(cls) {
    const prefix = (cls.name || "HS").replace(/\s+/g, "").toUpperCase();
    const existing = new Set((cls.students || []).map((s) => String(s.id).toUpperCase()));
    let num = (cls.students || []).length + 1;
    while (existing.has(`${prefix}-${String(num).padStart(2, "0")}`)) {
      num++;
    }
    return `${prefix}-${String(num).padStart(2, "0")}`;
  }

  // =========================================================================
  // GHI NHẬN KẾT QUẢ HỌC SINH VÀO LỚP HỌC ĐẢO NGƯỢC
  // =========================================================================
  window.recordFlippedClassroomResult = function (record) {
    if (!record) return;
    const db = loadDb();
    const cls = db.classes.find((c) => c.name.toLowerCase() === String(record.class || "").toLowerCase());
    if (!cls) return;

    const stuId = record.studentId || "";
    const stuMatch = (cls.students || []).find(
      (s) => (stuId && s.id.toUpperCase() === stuId.toUpperCase()) || s.name.toLowerCase() === String(record.name || "").toLowerCase()
    );
    if (!stuMatch) return;

    const lessonId = record.lessonId || (record.evaluationData && record.evaluationData.lessonId) || "";
    const subObj = {
      id: record.id || "sub_" + Date.now(),
      submissionType: record.submissionType || (record.partScores ? "exam" : "lesson"),
      studentId: stuMatch.id,
      name: stuMatch.name,
      class: cls.name,
      lessonId,
      lesson: record.lesson,
      workPercent: record.workPercent || 0,
      interactionPercent: record.interactionPercent || 0,
      finalScore10: record.finalScore10 || 0,
      overallPercent: record.overallPercent || 0,
      rank: record.rank || "KHÔNG ĐẠT",
      partScores: record.partScores || null,
      durationSeconds: record.durationSeconds || 0,
      durationFormatted: record.durationFormatted || (record.durationSeconds ? `${Math.round(record.durationSeconds / 60)} phút` : "—"),
      interactions: record.interactions || {},
      itemResults: record.itemResults || [],
      timestamp: record.timestamp || new Date().toISOString()
    };

    const existingIdx = (cls.submissions || []).findIndex(
      (s) => s.studentId === stuMatch.id && (s.lessonId === lessonId || s.lesson === record.lesson)
    );
    if (existingIdx >= 0) cls.submissions[existingIdx] = subObj;
    else cls.submissions.push(subObj);

    saveDb(db);
  };

  // =========================================================================
  // TÍNH BÁO CÁO PHÂN TÍCH LỚP HỌC ĐẢO NGƯỢC
  // =========================================================================
  function computeClassReport(cls, lessonTitleOrId) {
    const students = cls.students || [];
    const totalStudents = students.length;

    let targetLessonTitle = "";
    let targetLessonId = "";
    const activeAsg = (cls.assignments || []).find((a) => a.isActive) || (cls.assignments || [])[0];
    if (lessonTitleOrId) {
      const foundAsg = (cls.assignments || []).find((a) => a.lessonId === lessonTitleOrId || a.lessonTitle === lessonTitleOrId);
      if (foundAsg) {
        targetLessonTitle = foundAsg.lessonTitle;
        targetLessonId = foundAsg.lessonId;
      } else {
        targetLessonId = lessonTitleOrId;
      }
    } else if (activeAsg) {
      targetLessonTitle = activeAsg.lessonTitle;
      targetLessonId = activeAsg.lessonId;
    }

    const subs = (cls.submissions || []).filter((s) => {
      if (!targetLessonId && !targetLessonTitle) return true;
      return (targetLessonId && s.lessonId === targetLessonId) || (targetLessonTitle && s.lesson === targetLessonTitle);
    });

    const subByStudentId = {};
    subs.forEach((s) => {
      subByStudentId[s.studentId] = s;
    });

    const completedCount = students.filter((st) => !!subByStudentId[st.id]).length;
    const completionRate = totalStudents > 0 ? Math.round((completedCount / totalStudents) * 100) : 0;

    const avgFinalPercent = subs.length > 0 ? Number((subs.reduce((a, s) => a + (s.overallPercent || 0), 0) / subs.length).toFixed(1)) : 0;
    const avgWorkPercent = subs.length > 0 ? Number((subs.reduce((a, s) => a + (s.workPercent || 0), 0) / subs.length).toFixed(1)) : 0;
    const avgInterPercent = subs.length > 0 ? Number((subs.reduce((a, s) => a + (s.interactionPercent || 0), 0) / subs.length).toFixed(1)) : 0;

    const rankCounts = { "XUẤT SẮC": 0, "TỐT": 0, "KHÁ": 0, "TRUNG BÌNH": 0, "KHÔNG ĐẠT": 0 };
    subs.forEach((s) => {
      const r = String(s.rank || "KHÔNG ĐẠT").toUpperCase();
      if (rankCounts[r] !== undefined) rankCounts[r]++;
      else rankCounts["KHÔNG ĐẠT"]++;
    });

    // Aggregate errors by Section, Form (Dạng toán), and Question
    const sectionMap = {};
    const formMap = {};
    const questionMap = {};

    subs.forEach((sub) => {
      (sub.itemResults || []).forEach((it) => {
        const secKey = `Mục ${it.sectionNumber || 1}`;
        if (!sectionMap[secKey]) {
          sectionMap[secKey] = {
            sectionNumber: it.sectionNumber || 1,
            label: it.sectionTitle || secKey,
            total: 0,
            wrong: 0
          };
        }
        sectionMap[secKey].total++;
        if (!it.isCorrect) sectionMap[secKey].wrong++;

        const fKey = it.formTag || it.sectionTitle || "Kiến thức chung";
        if (!formMap[fKey]) {
          formMap[fKey] = {
            formTag: fKey,
            sectionNumber: it.sectionNumber || 1,
            total: 0,
            wrong: 0
          };
        }
        formMap[fKey].total++;
        if (!it.isCorrect) formMap[fKey].wrong++;

        const qKey = it.questionId || it.question;
        if (!questionMap[qKey]) {
          questionMap[qKey] = {
            questionId: it.questionId,
            question: it.question,
            sectionNumber: it.sectionNumber || 1,
            formTag: fKey,
            part: it.part || "Luyện tập",
            total: 0,
            wrong: 0,
            wrongStudents: []
          };
        }
        questionMap[qKey].total++;
        if (!it.isCorrect) {
          questionMap[qKey].wrong++;
          questionMap[qKey].wrongStudents.push(sub.name);
        }
      });
    });

    const sectionStats = Object.values(sectionMap)
      .map((x) => ({ ...x, errorRate: x.total > 0 ? Math.round((x.wrong / x.total) * 100) : 0 }))
      .sort((a, b) => b.errorRate - a.errorRate);

    const formStats = Object.values(formMap)
      .map((x) => ({ ...x, errorRate: x.total > 0 ? Math.round((x.wrong / x.total) * 100) : 0 }))
      .sort((a, b) => b.errorRate - a.errorRate);

    const topMissedQuestions = Object.values(questionMap)
      .map((x) => ({ ...x, errorRate: x.total > 0 ? Math.round((x.wrong / x.total) * 100) : 0 }))
      .filter((x) => x.wrong > 0)
      .sort((a, b) => b.errorRate - a.errorRate || b.wrong - a.wrong);

    const needHelpStudents = students.filter((st) => {
      const sub = subByStudentId[st.id];
      return !sub || sub.overallPercent < 65;
    });

    return {
      targetLessonId,
      targetLessonTitle,
      totalStudents,
      completedCount,
      completionRate,
      avgFinalPercent,
      avgWorkPercent,
      avgInterPercent,
      rankCounts,
      subByStudentId,
      sectionStats,
      formStats,
      topMissedQuestions,
      needHelpStudents
    };
  }

  // =========================================================================
  // MODAL HTML & UI RENDERER CHO QUẢN LÝ LỚP HỌC (LỚP HỌC ĐẢO NGƯỢC)
  // =========================================================================
  function ensureFlippedModalExists() {
    if (document.getElementById("modal-flipped-classroom")) return;
    const modal = document.createElement("div");
    modal.id = "modal-flipped-classroom";
    modal.className = "fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[99993] hidden items-center justify-center p-2 sm:p-4 font-serif";
    modal.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl max-w-7xl w-full h-[94vh] flex flex-col border-2 border-indigo-300 overflow-hidden">
        <!-- Header -->
        <div class="no-print bg-gradient-to-r from-indigo-950 via-indigo-900 to-purple-950 text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-3">
            <div class="w-11 h-11 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center text-xl font-black shadow">🏫</div>
            <div>
              <h3 class="font-black text-base sm:text-lg uppercase tracking-wide">Quản Lý Lớp Học • Mô Hình Lớp Học Đảo Ngược</h3>
              <p class="text-xs text-indigo-200">Tạo lớp • Cấp mã định danh HS • Giao bài trước giờ lên lớp • Thống kê phần yếu & Chữa bài tại lớp</p>
            </div>
          </div>
          <div class="flex items-center gap-2">
            <label class="hidden sm:flex items-center gap-1.5 text-xs bg-white/10 px-3 py-1.5 rounded-xl border border-white/20 cursor-pointer">
              <input type="checkbox" id="chk-teacher-preview-unlock" onchange="window.toggleTeacherPreviewUnlock(this.checked)" />
              <span>Mở khóa xem trước cho GV</span>
            </label>
            <button type="button" onclick="window.closeFlippedClassroomModal()" class="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white font-black flex items-center justify-center cursor-pointer">✕</button>
          </div>
        </div>

        <!-- Body -->
        <div class="flex-1 overflow-hidden flex flex-col md:flex-row bg-slate-100">
          <!-- Sidebar Classes -->
          <div id="flipped-classes-sidebar" class="no-print w-full md:w-72 max-h-48 md:max-h-none shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col overflow-hidden">
          </div>
          <!-- Main Class Workspace -->
          <div id="flipped-class-workspace" class="flex-1 overflow-y-auto p-3 sm:p-5 bg-slate-50">
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  window.openFlippedClassroomModal = function (tab) {
    ensureFlippedModalExists();
    if (tab) activeInnerTab = tab;
    const modal = document.getElementById("modal-flipped-classroom");
    if (modal) {
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      modal.style.display = "flex";
      document.body.classList.add("overflow-hidden");
    }
    const chk = document.getElementById("chk-teacher-preview-unlock");
    if (chk) chk.checked = localStorage.getItem("KNTT_TEACHER_PREVIEW_UNLOCK") === "true";
    renderFlippedClassroomUI();
  };

  window.closeFlippedClassroomModal = function () {
    const modal = document.getElementById("modal-flipped-classroom");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      modal.style.display = "none";
    }
    document.body.classList.remove("overflow-hidden");
  };

  window.toggleTeacherPreviewUnlock = function (checked) {
    localStorage.setItem("KNTT_TEACHER_PREVIEW_UNLOCK", checked ? "true" : "false");
    if (typeof window.renderTheoryPanel === "function") window.renderTheoryPanel();
  };

  function renderFlippedClassroomUI() {
    const db = loadDb();
    const sidebar = document.getElementById("flipped-classes-sidebar");
    const workspace = document.getElementById("flipped-class-workspace");
    if (!sidebar || !workspace) return;

    const selCls = getSelectedClass(db);

    // 1. Render Left Sidebar (Create Class + Class List + Backup)
    sidebar.innerHTML = `
      <div class="p-3 bg-indigo-50/70 border-b border-indigo-100 space-y-2.5">
        <div class="text-xs font-black text-indigo-950 uppercase flex items-center justify-between">
          <span>📋 Danh sách lớp (${db.classes.length})</span>
          <button type="button" onclick="window.toggleNewClassForm()" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer">+ Tạo lớp</button>
        </div>
        <div id="new-class-form" class="hidden p-2.5 bg-white rounded-xl border border-indigo-200 space-y-2 text-xs">
          <input type="text" id="fc-new-cls-name" placeholder="Tên lớp (vd: 12A2)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold" />
          <div class="grid grid-cols-2 gap-1.5">
            <select id="fc-new-cls-grade" class="px-2 py-1.5 rounded-lg border border-slate-300 font-bold">
              <option value="12">Khối 12</option>
              <option value="11">Khối 11</option>
              <option value="10">Khối 10</option>
            </select>
            <input type="text" id="fc-new-cls-year" value="2026-2027" class="px-2 py-1.5 rounded-lg border border-slate-300" />
          </div>
          <input type="text" id="fc-new-cls-school" value="THPT Kỳ Anh" placeholder="Trường THPT" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300" />
          <button type="button" onclick="window.createFlippedClass()" class="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer">Lưu lớp mới</button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-2 space-y-1.5 max-h-48 md:max-h-full">
        ${db.classes
          .map((c) => {
            const isSel = selCls && selCls.id === c.id;
            const rpt = computeClassReport(c);
            return `
            <div onclick="window.selectFlippedClass('${c.id}')"
              class="p-2.5 rounded-xl border cursor-pointer transition ${isSel ? "bg-indigo-600 text-white border-indigo-700 shadow-sm" : "bg-white hover:bg-indigo-50 border-slate-200 text-slate-800"}">
              <div class="flex items-center justify-between">
                <span class="font-black text-sm">Lớp ${esc(c.name)}</span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${isSel ? "bg-white/20 text-white" : "bg-indigo-100 text-indigo-800"}">Khối ${c.grade}</span>
              </div>
              <div class="text-[11px] mt-1 flex items-center justify-between ${isSel ? "text-indigo-100" : "text-slate-500"}">
                <span>${c.students.length} HS</span>
                <span>HT: ${rpt.completionRate}%</span>
              </div>
            </div>
          `;
          })
          .join("")}
      </div>

      <div class="p-2.5 bg-slate-50 border-t border-slate-200 space-y-1.5 text-xs">
        <button type="button" onclick="window.exportFlippedDatabase()" class="w-full py-1.5 px-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 font-bold text-slate-700 cursor-pointer flex items-center justify-center gap-1.5">
          <i class="fa-solid fa-download text-indigo-600"></i><span>Sao lưu dữ liệu Lớp (.json)</span>
        </button>
        <button type="button" onclick="window.resetFlippedDemoData()" class="w-full py-1 px-2 rounded-lg text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer text-[11px]">
          Khôi phục dữ liệu mẫu
        </button>
      </div>
    `;

    if (!selCls) {
      workspace.innerHTML = `<div class="p-8 text-center text-slate-500 font-bold">Hãy tạo một lớp học ở thanh bên trái để bắt đầu.</div>`;
      return;
    }

    const rpt = computeClassReport(selCls, activeReportLessonId);
    const activeAsg = (selCls.assignments || []).find((a) => a.isActive) || (selCls.assignments || [])[0];

    // Class Header & Sub-Tabs
    const topBar = `
      <div class="no-print bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3 mb-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <h4 class="font-black text-lg sm:text-xl text-indigo-950">LỚP ${esc(selCls.name)} — KHỐI ${selCls.grade}</h4>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">${esc(selCls.school)}</span>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">${selCls.students.length} học sinh</span>
            </div>
            <p class="text-xs text-slate-500 mt-0.5">
              ${
                activeAsg
                  ? `Bài giao hiện tại: <strong class="text-indigo-900">${esc(activeAsg.lessonTitle)}</strong> (${esc(formatAssignmentSchedule(activeAsg))}) • Đã học: <strong class="text-emerald-700">${rpt.completedCount}/${rpt.totalStudents} HS (${rpt.completionRate}%)</strong>`
                  : "Chưa giao bài học nào cho lớp này."
              }
            </p>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${
              activeAsg
                ? `<button type="button" onclick="window.copyZaloAssignmentLink('${selCls.id}', '${activeAsg.id}', this)" class="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black shadow-xs cursor-pointer flex items-center gap-1.5" title="Sao chép Link bài đang giao để gửi qua nhóm Zalo lớp">
                    <i class="fa-solid fa-link"></i><span>Chép Link Zalo</span>
                  </button>`
                : ""
            }
            ${
              activeAsg && rpt.totalStudents - rpt.completedCount > 0
                ? `<button type="button" onclick="window.copyZaloReminderMessage('${selCls.id}', '${activeAsg.id}', this)" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black shadow-xs cursor-pointer flex items-center gap-1.5" title="Sao chép danh sách học sinh chưa học kèm link bài để gửi nhóm Zalo nhắc nhở">
                    <i class="fa-solid fa-bell"></i><span>Nhắc Zalo (${rpt.totalStudents - rpt.completedCount} chưa học)</span>
                  </button>`
                : ""
            }
            <button type="button" onclick="window.deleteFlippedClass('${selCls.id}')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer">
              <i class="fa-solid fa-trash mr-1"></i>Xóa lớp
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
          ${[
            { k: "assign", icon: "fa-paper-plane", label: "1. Giao bài & Tiến độ lớp" },
            { k: "students", icon: "fa-users", label: "2. Danh sách & Mã HS" },
            { k: "report", icon: "fa-chart-column", label: "3. Báo cáo Lỗi sai" },
            { k: "remediate", icon: "fa-chalkboard-user", label: "4. Chữa phần yếu & Bài tập bổ sung" }
          ]
            .map(
              (t) => `
            <button type="button" onclick="window.switchFlippedTab('${t.k}')"
              class="flex-1 min-w-[140px] py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeInnerTab === t.k ? "bg-indigo-600 text-white shadow-sm" : "text-slate-700 hover:bg-white"
              }">
              <i class="fa-solid ${t.icon}"></i><span>${t.label}</span>
            </button>
          `
            )
            .join("")}
        </div>
      </div>
    `;

    let bodyHtml = "";
    if (activeInnerTab === "students") {
      bodyHtml = renderStudentsTab(selCls, rpt);
    } else if (activeInnerTab === "assign") {
      bodyHtml = renderAssignTab(selCls);
    } else if (activeInnerTab === "report") {
      bodyHtml = renderReportTab(selCls, rpt);
    } else {
      bodyHtml = renderRemediationTab(selCls, rpt);
    }

    workspace.innerHTML = topBar + bodyHtml;
    renderMathIn(workspace);
  }

  function renderStudentsTab(cls, rpt) {
    const rows = (cls.students || [])
      .map((st, idx) => {
        const sub = rpt.subByStudentId[st.id];
        const statusBadge = sub
          ? `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">✓ Đã xong</span>`
          : `<span class="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-500">Chưa làm</span>`;
        return `
        <tr class="hover:bg-indigo-50/40 border-b border-slate-100">
          <td class="p-2.5 text-center font-bold text-slate-500">${idx + 1}</td>
          <td class="p-2.5 text-center"><span class="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 font-mono font-black text-xs text-indigo-900">${esc(st.id)}</span></td>
          <td class="p-2.5 font-bold text-slate-900">${esc(st.name)}</td>
          <td class="p-2.5 text-xs text-slate-600">${esc(st.note || "--")}</td>
          <td class="p-2.5 text-center">${statusBadge}</td>
          <td class="p-2.5 text-center font-bold text-indigo-900">${sub ? `${sub.finalScore10.toFixed(2)} đ (${sub.overallPercent}%)` : "--"}</td>
          <td class="p-2.5 text-center font-bold text-xs">${sub ? esc(sub.rank) : "--"}</td>
          <td class="p-2.5 text-center">
            <button type="button" onclick="window.removeStudentFromClass('${cls.id}', '${esc(st.id)}')" class="text-rose-600 hover:underline text-xs font-bold cursor-pointer">Xóa</button>
          </td>
        </tr>
      `;
      })
      .join("");

    return `
      <div class="space-y-4">
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <!-- Thêm 1 HS -->
          <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
            <h5 class="font-black text-sm text-indigo-950"><i class="fa-solid fa-user-plus text-indigo-600 mr-1.5"></i>Thêm học sinh mới vào lớp ${esc(cls.name)}</h5>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <input type="text" id="fc-add-stu-name" placeholder="Họ và tên HS *" class="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-300 font-bold" />
              <input type="text" id="fc-add-stu-id" placeholder="Mã định danh (tự sinh nếu trống)" class="px-3 py-2 rounded-xl border border-slate-300 font-mono" />
            </div>
            <div class="flex gap-2 text-xs">
              <input type="text" id="fc-add-stu-note" placeholder="Ghi chú (Tổ / SĐT / Ghi chú)" class="flex-1 px-3 py-2 rounded-xl border border-slate-300" />
              <button type="button" onclick="window.addSingleStudentToClass('${cls.id}')" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer">Thêm HS</button>
            </div>
          </div>

          <!-- Nhập hàng loạt -->
          <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-xs">
            <div class="flex items-center justify-between">
              <h5 class="font-black text-sm text-emerald-950"><i class="fa-solid fa-file-import text-emerald-600 mr-1.5"></i>Nhập danh sách hàng loạt (dán từ Excel/Word)</h5>
              <button type="button" onclick="window.copyClassIdSheet('${cls.id}')" class="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold cursor-pointer">📋 Chép bảng Mã HS</button>
            </div>
            <textarea id="fc-bulk-students" rows="3" placeholder="Mỗi dòng 1 học sinh: 'Họ và tên' hoặc 'Mã | Họ và tên'&#10;Ví dụ:&#10;Nguyễn Văn An&#10;12A1-10 | Trần Thị Bình" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"></textarea>
            <button type="button" onclick="window.importBulkStudentsToClass('${cls.id}')" class="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer">Nhập danh sách & Tự cấp Mã định danh duy nhất</button>
          </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs sm:text-sm border-collapse">
              <thead class="bg-indigo-50 text-indigo-950 font-black border-b border-indigo-200">
                <tr>
                  <th class="p-2.5 text-center w-12">STT</th>
                  <th class="p-2.5 text-center w-32">Mã định danh</th>
                  <th class="p-2.5">Họ và tên học sinh</th>
                  <th class="p-2.5">Ghi chú</th>
                  <th class="p-2.5 text-center">Trạng thái</th>
                  <th class="p-2.5 text-center">Kết quả bài giao</th>
                  <th class="p-2.5 text-center">Xếp loại</th>
                  <th class="p-2.5 text-center w-20">Thao tác</th>
                </tr>
              </thead>
              <tbody>${rows || `<tr><td colspan="8" class="p-6 text-center text-slate-400">Lớp chưa có học sinh.</td></tr>`}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function renderMissingStudentsZaloCard(cls, asg, summary) {
    if (!cls || !asg) return "";
    const schedule = formatAssignmentSchedule(asg);
    if (summary.missingCount === 0) {
      return `
        <div class="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-300 flex flex-wrap items-center justify-between gap-3">
          <div class="text-xs sm:text-sm text-emerald-950">
            <div class="font-black text-emerald-900">🎉 Tuyệt vời! 100% học sinh Lớp ${esc(cls.name)} (${summary.doneCount}/${summary.totalCount} em) đã hoàn thành bài học này!</div>
            <div class="text-xs text-emerald-800 mt-0.5">${esc(asg.lessonTitle)} • ${esc(schedule)}</div>
          </div>
          <button type="button" onclick="window.copyZaloReminderMessage('${cls.id}', '${asg.id}', this)"
            class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer shadow-xs whitespace-nowrap">
            🎉 Chép tin nhắn khen cả lớp gửi Zalo
          </button>
        </div>
      `;
    }

    const missingChips = summary.missingStudents
      .map(
        (st, idx) => `
          <div class="px-3 py-1.5 rounded-xl bg-white border border-rose-200 flex items-center gap-2 text-xs shadow-2xs">
            <span class="w-5 h-5 rounded-full bg-rose-600 text-white font-black text-[10px] flex items-center justify-center shrink-0">${idx + 1}</span>
            <span class="font-mono font-bold text-rose-800">${esc(st.id)}</span>
            <span class="font-bold text-slate-900">${esc(st.name)}</span>
          </div>
        `
      )
      .join("");

    return `
      <div class="p-4 rounded-2xl bg-gradient-to-br from-rose-50 via-amber-50/70 to-orange-50 border-2 border-rose-300 space-y-3 shadow-xs">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase">NHẮC NHỞ QUA ZALO</span>
              <span class="text-xs font-bold text-rose-800">Chưa học: ${summary.missingCount}/${summary.totalCount} HS (${100 - summary.completionRate}%)</span>
            </div>
            <h6 class="font-black text-sm sm:text-base text-rose-950 mt-1">📢 Danh sách các em CHƯA HỌC bài "${esc(asg.lessonTitle)}"</h6>
            <p class="text-xs text-slate-600 mt-0.5">Thời gian giao: <strong>${esc(schedule)}</strong> • Bấm nút bên dưới để sao chép tin nhắn kèm danh sách & link học gửi thẳng vào nhóm Zalo lớp.</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <button type="button" onclick="window.copyZaloReminderMessage('${cls.id}', '${asg.id}', this)"
              class="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-sm cursor-pointer active:scale-95 whitespace-nowrap">
              💬 Chép Tin nhắn nhắc Zalo (kèm Link học)
            </button>
            <button type="button" onclick="window.copyMissingStudentsList('${cls.id}', '${asg.id}', this)"
              class="px-3 py-2 rounded-xl bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 font-bold text-xs cursor-pointer whitespace-nowrap">
              📋 Chép riêng DS chưa học
            </button>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">${missingChips}</div>
      </div>
    `;
  }

  function renderStudentInlineDetailRow(cls, asg, st, sub, colSpan) {
    const span = colSpan || 9;
    const isExam = isExamAssignment(asg) || (sub && (sub.submissionType === "practice_exam" || sub.submissionType === "periodic_exam" || sub.partScores));
    if (!sub) {
      return `
        <tr class="bg-rose-50/50 border-b border-rose-200">
          <td colspan="${span}" class="p-3.5 text-xs text-rose-900">
            <strong>${esc(st.name)} (${esc(st.id)})</strong> hiện <strong>chưa hoàn thành</strong> ${isExam ? "đề này" : "bài học này"}. Thầy/Cô có thể bấm <em>"Chép Tin nhắn nhắc Zalo"</em> ở trên để nhắc em vào làm.
          </td>
        </tr>
      `;
    }

    const durStr = sub.durationFormatted || (sub.durationSeconds ? `${Math.round(sub.durationSeconds / 60)} phút` : "—");
    const submittedAt = sub.timestamp ? new Date(sub.timestamp).toLocaleString("vi-VN") : "—";
    const items = Array.isArray(sub.itemResults) ? sub.itemResults : [];

    // ===== TRƯỜNG HỢP 1: CHI TIẾT BÀI THI ĐỀ ÔN TẬP / ĐỀ ĐỊNH KỲ (3 HOẶC 4 PHẦN + CHẤM TỰ LUẬN) =====
    if (isExam) {
      const ps = sub.partScores || { mcq: 0, maxMcq: 3, tf: 0, maxTf: 4, sa: 0, maxSa: 3, essay: 0, maxEssay: 0, hasEssay: false };
      const hasEssay = Boolean(ps.hasEssay || items.some((x) => x.part === 4));
      const p1Items = items.filter((x) => x.part === 1);
      const p2Items = items.filter((x) => x.part === 2);
      const p3Items = items.filter((x) => x.part === 3);
      const p4Items = items.filter((x) => x.part === 4);

      const renderObjItem = (it, idx) => `
        <div class="p-2 rounded-xl border ${it.isCorrect ? "bg-emerald-50/50 border-emerald-200" : "bg-rose-50/70 border-rose-200"} text-xs space-y-0.5">
          <div class="flex items-center justify-between gap-1.5 flex-wrap">
            <span class="px-1.5 py-0.5 rounded font-black text-[10px] ${it.isCorrect ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"}">${it.isCorrect ? "✓ ĐÚNG" : "✕ SAI"}</span>
            <span class="text-[11px] font-bold text-slate-600">HS: <strong class="${it.isCorrect ? "text-emerald-800" : "text-rose-700"}">${esc(it.studentAnswer || "—")}</strong>${it.correctAnswer ? ` • ĐA: <strong class="text-indigo-900">${esc(it.correctAnswer)}</strong>` : ""}</span>
          </div>
          <div class="text-slate-900 font-medium prose-math"><strong>Câu ${idx + 1}:</strong> ${formatRichMathText(String(it.question || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/i, ""))}</div>
        </div>
      `;

      const essayRowsHtml = p4Items
        .map((it, idx) => {
          const eKey = String(it.essayId !== undefined ? it.essayId : it.questionId || idx);
          const maxSc = Number(it.maxScore || 1.0);
          const curSc = Number(it.earnedScore || 0);
          return `
            <div class="p-3 rounded-2xl border-2 border-purple-200 bg-purple-50/40 space-y-2 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded-lg bg-purple-700 text-white font-black text-[11px]">Bài Tự luận ${idx + 1}</span>
                  <span class="font-black text-purple-950">Điểm hiện tại: ${curSc.toFixed(2)} / ${maxSc.toFixed(2)} đ</span>
                </div>
                <div class="flex items-center gap-1.5 bg-white px-2 py-1 rounded-xl border border-purple-300">
                  <span class="font-bold text-slate-600 text-[11px]">👨‍🏫 GV điều chỉnh điểm:</span>
                  <input type="number" step="0.25" min="0" max="${maxSc}" value="${curSc.toFixed(2)}"
                    class="fc-essay-override-inp w-16 px-1.5 py-0.5 rounded-lg border border-purple-300 font-black text-center text-purple-950 bg-purple-50/40" />
                  <button type="button" onclick="window.overrideStudentEssayScore('${cls.id}', '${sub.id}', '${esc(eKey).replace(/'/g, "\\'")}', this)"
                    class="px-2.5 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-black text-[11px] cursor-pointer">
                    💾 Lưu
                  </button>
                </div>
              </div>
              <div class="font-bold text-slate-900 prose-math">${formatRichMathText(it.question || "")}</div>
              <div class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
                <div class="font-black text-slate-600 text-[11px]">✍️ Bài làm của học sinh:</div>
                <div class="whitespace-pre-wrap text-slate-900 font-medium">${esc(it.studentAnswer || "(Bỏ trống)")}</div>
              </div>
              <div class="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                <strong>🎯 Nhận xét chấm tự động / GV:</strong> ${esc(it.essayFeedback || "Chưa có nhận xét.")}
              </div>
            </div>
          `;
        })
        .join("");

      return `
        <tr class="bg-indigo-50/40 border-b-2 border-indigo-200">
          <td colspan="${span}" class="p-3.5 sm:p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 pb-2">
              <div class="text-xs sm:text-sm font-black text-indigo-950">
                🔎 CHI TIẾT BÀI LÀM ĐỀ THI CỦA EM: ${esc(st.name)} (${esc(st.id)})
              </div>
              <span class="text-[11px] text-slate-600">Nộp bài lúc: <strong>${esc(submittedAt)}</strong> • Thời gian: <strong>${esc(durStr)}</strong></span>
            </div>

            <div class="grid grid-cols-2 ${hasEssay ? "sm:grid-cols-5" : "sm:grid-cols-4"} gap-2 text-xs text-center">
              <div class="p-2.5 rounded-xl bg-white border border-emerald-200">
                <div class="text-slate-500 font-bold">Phần I (TN)</div>
                <div class="font-black text-emerald-700 text-sm mt-0.5">${Number(ps.mcq || 0).toFixed(2)} / ${Number(ps.maxMcq || 3).toFixed(1)}đ</div>
              </div>
              <div class="p-2.5 rounded-xl bg-white border border-amber-200">
                <div class="text-slate-500 font-bold">Phần II (Đ/S)</div>
                <div class="font-black text-amber-700 text-sm mt-0.5">${Number(ps.tf || 0).toFixed(2)} / ${Number(ps.maxTf || 4).toFixed(1)}đ</div>
              </div>
              <div class="p-2.5 rounded-xl bg-white border border-cyan-200">
                <div class="text-slate-500 font-bold">Phần III (TLN)</div>
                <div class="font-black text-cyan-700 text-sm mt-0.5">${Number(ps.sa || 0).toFixed(2)} / ${Number(ps.maxSa || 3).toFixed(1)}đ</div>
              </div>
              ${
                hasEssay
                  ? `<div class="p-2.5 rounded-xl bg-purple-50 border border-purple-300">
                      <div class="text-purple-700 font-bold">Phần IV (Tự luận)</div>
                      <div class="font-black text-purple-900 text-sm mt-0.5">${Number(ps.essay || 0).toFixed(2)} / ${Number(ps.maxEssay || 3).toFixed(1)}đ</div>
                    </div>`
                  : ""
              }
              <div class="p-2.5 rounded-xl bg-indigo-50 border border-indigo-300">
                <div class="text-indigo-700 font-bold">TỔNG ĐIỂM</div>
                <div class="font-black text-indigo-950 text-sm mt-0.5">${Number(sub.finalScore10 || 0).toFixed(2)} / 10 • ${esc(sub.rank || "—")}</div>
              </div>
            </div>

            ${
              p4Items.length > 0
                ? `<div class="space-y-2">
                    <div class="text-xs font-black text-purple-950">✍️ PHẦN IV — BÀI LÀM TỰ LUẬN & CHẤM ĐIỂM (${p4Items.length} bài):</div>
                    ${essayRowsHtml}
                  </div>`
                : ""
            }

            ${
              p1Items.length + p2Items.length + p3Items.length > 0
                ? `<details class="rounded-xl border border-slate-200 bg-white p-2.5">
                    <summary class="text-xs font-black text-indigo-950 cursor-pointer select-none">
                      📋 Xem chi tiết các phần Trắc nghiệm / Đúng-Sai / Trả lời ngắn (${p1Items.length + p2Items.length + p3Items.length} mục)
                    </summary>
                    <div class="mt-2.5 space-y-3">
                      ${p1Items.length ? `<div class="space-y-1.5"><div class="text-xs font-black text-emerald-900">Phần I: Trắc nghiệm (${p1Items.filter((x) => x.isCorrect).length}/${p1Items.length} đúng)</div><div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">${p1Items.map(renderObjItem).join("")}</div></div>` : ""}
                      ${p2Items.length ? `<div class="space-y-1.5"><div class="text-xs font-black text-amber-900">Phần II: Đúng / Sai (${p2Items.filter((x) => x.isCorrect).length}/${p2Items.length} ý đúng)</div><div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">${p2Items.map(renderObjItem).join("")}</div></div>` : ""}
                      ${p3Items.length ? `<div class="space-y-1.5"><div class="text-xs font-black text-cyan-900">Phần III: Trả lời ngắn (${p3Items.filter((x) => x.isCorrect).length}/${p3Items.length} đúng)</div><div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">${p3Items.map(renderObjItem).join("")}</div></div>` : ""}
                    </div>
                  </details>`
                : ""
            }
          </td>
        </tr>
      `;
    }

    // ===== TRƯỜNG HỢP 2: CHI TIẾT BÀI HỌC SGK (90% BÀI LÀM + 10% TƯƠNG TÁC) =====
    const workPts = ((sub.workPercent || 0) * 0.09).toFixed(2);
    const interPts = ((sub.interactionPercent || 0) * 0.01).toFixed(2);
    const interCount = (sub.interactions && sub.interactions.totalInteractions) || 0;

    const secAgg = {};
    items.forEach((it) => {
      const k = it.sectionNumber ? `Mục ${it.sectionNumber}` : "Khác";
      if (!secAgg[k]) secAgg[k] = { label: it.sectionTitle || k, ok: 0, total: 0 };
      secAgg[k].total++;
      if (it.isCorrect) secAgg[k].ok++;
    });

    const secBadges = Object.values(secAgg)
      .map((s) => {
        const pct = s.total > 0 ? Math.round((s.ok / s.total) * 100) : 0;
        const clsColor = pct >= 75 ? "bg-emerald-100 text-emerald-900 border-emerald-300" : pct >= 50 ? "bg-amber-100 text-amber-950 border-amber-300" : "bg-rose-100 text-rose-900 border-rose-300";
        return `<span class="px-2.5 py-1 rounded-lg border text-xs font-bold ${clsColor}">${esc(s.label)}: Đúng ${s.ok}/${s.total} (${pct}%)</span>`;
      })
      .join("");

    const itemRows = items
      .map(
        (it, idx) => `
          <div class="p-2.5 rounded-xl border ${it.isCorrect ? "bg-emerald-50/50 border-emerald-200" : "bg-rose-50/70 border-rose-200"} flex items-start justify-between gap-2 text-xs">
            <div class="space-y-0.5 flex-1">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-1.5 py-0.5 rounded font-black text-[10px] ${it.isCorrect ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"}">${it.isCorrect ? "✓ ĐÚNG" : "✕ SAI"}</span>
                <span class="font-bold text-indigo-900">Mục ${it.sectionNumber || 1}</span>
                ${it.formTag ? `<span class="text-slate-500">• ${esc(it.formTag)}</span>` : ""}
              </div>
              <div class="text-slate-900 font-medium prose-math"><strong>Câu ${idx + 1}:</strong> ${formatRichMathText(String(it.question || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/i, ""))}</div>
            </div>
          </div>
        `
      )
      .join("");

    return `
      <tr class="bg-indigo-50/40 border-b-2 border-indigo-200">
        <td colspan="${span}" class="p-3.5 sm:p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200 pb-2">
            <div class="text-xs sm:text-sm font-black text-indigo-950">
              🔎 CHI TIẾT QUÁ TRÌNH HỌC CỦA EM: ${esc(st.name)} (${esc(st.id)})
            </div>
            <span class="text-[11px] text-slate-600">Nộp bài lúc: <strong>${esc(submittedAt)}</strong></span>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div class="p-2.5 rounded-xl bg-white border border-slate-200">
              <div class="text-slate-500 font-bold">Điểm bài làm (90%)</div>
              <div class="font-black text-indigo-900 text-sm mt-0.5">${sub.workPercent || 0}% <span class="text-xs font-semibold text-slate-500">(${workPts}/9.00đ)</span></div>
            </div>
            <div class="p-2.5 rounded-xl bg-white border border-slate-200">
              <div class="text-slate-500 font-bold">Điểm tương tác (10%)</div>
              <div class="font-black text-sky-800 text-sm mt-0.5">${sub.interactionPercent || 0}% <span class="text-xs font-semibold text-slate-500">(${interPts}/1.00đ • ${interCount} lượt hỏi)</span></div>
            </div>
            <div class="p-2.5 rounded-xl bg-white border border-slate-200">
              <div class="text-slate-500 font-bold">Tổng điểm & Xếp loại</div>
              <div class="font-black text-emerald-700 text-sm mt-0.5">${Number(sub.finalScore10 || 0).toFixed(2)}/10 • ${esc(sub.rank || "—")}</div>
            </div>
            <div class="p-2.5 rounded-xl bg-white border border-slate-200">
              <div class="text-slate-500 font-bold">Thời gian học bài</div>
              <div class="font-black text-slate-800 text-sm mt-0.5">⏱️ ${esc(durStr)}</div>
            </div>
          </div>

          ${secBadges ? `<div class="space-y-1"><div class="text-xs font-black text-slate-700">Kết quả theo từng Mục học:</div><div class="flex flex-wrap gap-1.5">${secBadges}</div></div>` : ""}

          ${
            items.length > 0
              ? `<div class="space-y-1.5">
                  <div class="text-xs font-black text-slate-700">Chi tiết từng câu em đã làm (${items.filter((x) => x.isCorrect).length}/${items.length} câu đúng):</div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-2">${itemRows}</div>
                </div>`
              : `<div class="text-xs text-slate-500 italic">Bản nộp này chỉ ghi nhận điểm tổng hợp (chưa có log từng câu).</div>`
          }
        </td>
      </tr>
    `;
  }

  function renderAssignmentDetailSection(cls, asg) {
    if (!cls || !asg) return "";
    const summary = getAssignmentProgressSummary(cls, asg);
    const statusObj = getAssignmentTimeStatus(asg);
    const schedule = formatAssignmentSchedule(asg);
    const rpt = summary.rpt;
    const isExam = isExamAssignment(asg);
    const typeMeta = getAssignmentTypeMeta(asg);
    const hasEssay = assignmentHasEssay(asg) || Object.values(rpt.subByStudentId || {}).some((s) => s && s.partScores && s.partScores.hasEssay);
    const colSpan = isExam ? (hasEssay ? 10 : 9) : 9;

    const allRowsData = (cls.students || []).map((st, idx) => ({
      idx: idx + 1,
      st,
      sub: rpt.subByStudentId[st.id] || null
    }));

    const filteredRows = allRowsData.filter((r) => {
      if (asgStudentFilter === "done") return Boolean(r.sub);
      if (asgStudentFilter === "missing") return !r.sub;
      return true;
    });

    const tableRows = filteredRows
      .map((r) => {
        const { idx, st, sub } = r;
        const expKey = `${asg.id}::${st.id}`;
        const isExpanded = expandedStudentKey === expKey;
        const wrongCount = sub && Array.isArray(sub.itemResults) ? sub.itemResults.filter((x) => !x.isCorrect).length : 0;
        const totalItems = sub && Array.isArray(sub.itemResults) ? sub.itemResults.length : 0;
        const durStr = sub ? sub.durationFormatted || (sub.durationSeconds ? `${Math.round(sub.durationSeconds / 60)}p` : "—") : "—";
        const ps = sub && sub.partScores ? sub.partScores : null;

        const rankCls = !sub
          ? "text-slate-400"
          : sub.overallPercent >= 90
          ? "bg-amber-100 text-amber-900"
          : sub.overallPercent >= 75
          ? "bg-emerald-100 text-emerald-900"
          : sub.overallPercent >= 65
          ? "bg-blue-100 text-blue-900"
          : sub.overallPercent >= 50
          ? "bg-orange-100 text-orange-900"
          : "bg-rose-100 text-rose-900";

        const middleCells = isExam
          ? `
            <td class="p-2 text-center font-bold text-emerald-700">${ps ? `${Number(ps.mcq || 0).toFixed(2)}` : "—"}</td>
            <td class="p-2 text-center font-bold text-amber-700">${ps ? `${Number(ps.tf || 0).toFixed(2)}` : "—"}</td>
            <td class="p-2 text-center font-bold text-cyan-700">${ps ? `${Number(ps.sa || 0).toFixed(2)}` : "—"}</td>
            ${hasEssay ? `<td class="p-2 text-center font-black text-purple-800">${ps ? `${Number(ps.essay || 0).toFixed(2)}` : "—"}</td>` : ""}
          `
          : `
            <td class="p-2 text-center font-semibold text-slate-700">${sub ? `${sub.workPercent}%` : "—"}</td>
            <td class="p-2 text-center font-semibold text-sky-700">${sub ? `${sub.interactionPercent}%` : "—"}</td>
          `;

        return `
          <tr class="border-b border-slate-100 hover:bg-indigo-50/30 transition ${isExpanded ? "bg-indigo-50/50" : ""}">
            <td class="p-2 text-center font-bold text-slate-500">${idx}</td>
            <td class="p-2 text-center"><span class="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 font-mono font-black text-indigo-900 text-xs">${esc(st.id)}</span></td>
            <td class="p-2 font-bold text-slate-900">${esc(st.name)}</td>
            <td class="p-2 text-center">
              ${
                sub
                  ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">✓ ${isExam ? "Đã nộp" : "Đã học"}</span>`
                  : `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">✕ ${isExam ? "Chưa làm" : "Chưa học"}</span>`
              }
            </td>
            ${middleCells}
            <td class="p-2 text-center font-black text-indigo-950">
              ${sub ? `${Number(sub.finalScore10 || 0).toFixed(2)} đ` : "—"}
              ${sub && totalItems > 0 ? `<div class="text-[10px] font-semibold ${wrongCount > 0 ? "text-rose-600" : "text-emerald-600"}">Sai ${wrongCount}/${totalItems}</div>` : ""}
            </td>
            <td class="p-2 text-center">
              ${sub ? `<span class="px-2 py-0.5 rounded-lg font-black text-[10px] ${rankCls}">${esc(sub.rank)}</span><div class="text-[10px] text-slate-500 mt-0.5">${esc(durStr)}</div>` : `<span class="text-slate-400 text-xs">—</span>`}
            </td>
            <td class="p-2 text-center">
              <button type="button" onclick="window.toggleStudentLearningDetail('${asg.id}', '${esc(st.id).replace(/'/g, "\\'")}')"
                class="px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                  isExpanded
                    ? "bg-indigo-700 text-white"
                    : sub
                    ? "bg-indigo-100 hover:bg-indigo-200 text-indigo-900"
                    : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                }">
                ${isExpanded ? "Thu gọn ▲" : sub ? (hasEssay ? "✍️ Xem & Chấm" : "🔎 Chi tiết") : "Xem"}
              </button>
            </td>
          </tr>
          ${isExpanded ? renderStudentInlineDetailRow(cls, asg, st, sub, colSpan) : ""}
        `;
      })
      .join("");

    const tableHeaderCols = isExam
      ? `
          <th class="p-2 text-center w-10">STT</th>
          <th class="p-2 text-center w-24">Mã HS</th>
          <th class="p-2">Họ và tên</th>
          <th class="p-2 text-center">Trạng thái</th>
          <th class="p-2 text-center">P.I (TN)</th>
          <th class="p-2 text-center">P.II (Đ/S)</th>
          <th class="p-2 text-center">P.III (TLN)</th>
          ${hasEssay ? `<th class="p-2 text-center text-purple-900">P.IV (Tự luận)</th>` : ""}
          <th class="p-2 text-center">Tổng (/10)</th>
          <th class="p-2 text-center">Xếp loại / TG</th>
          <th class="p-2 text-center w-28">Chi tiết</th>
        `
      : `
          <th class="p-2 text-center w-10">STT</th>
          <th class="p-2 text-center w-24">Mã HS</th>
          <th class="p-2">Họ và tên</th>
          <th class="p-2 text-center">Trạng thái</th>
          <th class="p-2 text-center">Bài làm (90%)</th>
          <th class="p-2 text-center">Tương tác (10%)</th>
          <th class="p-2 text-center">Tổng điểm</th>
          <th class="p-2 text-center">Xếp loại / TG</th>
          <th class="p-2 text-center w-24">Xem chi tiết</th>
        `;

    return `
      <div id="fc-asg-detail-panel" class="bg-white rounded-2xl border-2 border-indigo-300 p-4 sm:p-5 space-y-4 shadow-sm">
        <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black border ${typeMeta.cls}">${typeMeta.badge}</span>
              ${hasEssay ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-900 border border-purple-300">✍️ Có Tự luận (Chấm tự động + GV duyệt)</span>` : ""}
              <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black border ${statusObj.badgeCls}">${statusObj.label}</span>
              <span class="text-xs font-bold text-slate-600">📅 ${esc(schedule)}</span>
            </div>
            <h5 class="font-black text-base sm:text-lg text-indigo-950 mt-1">📊 BẢNG ĐIỂM & CHI TIẾT: ${esc(asg.lessonTitle)}</h5>
          </div>
          <div class="flex flex-wrap gap-2 text-xs">
            <div class="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-black">
              ✅ ${isExam ? "Đã nộp" : "Đã học"}: ${summary.doneCount}/${summary.totalCount} HS (${summary.completionRate}%)
            </div>
            <div class="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 font-black">
              ⚠️ ${isExam ? "Chưa làm" : "Chưa học"}: ${summary.missingCount} HS
            </div>
            <div class="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 font-black">
              Điểm TB lớp: ${(rpt.avgFinalPercent / 10).toFixed(2)}/10
            </div>
          </div>
        </div>

        <!-- Danh sách học sinh chưa hoàn thành để gửi lên nhóm Zalo nhắc nhở -->
        ${renderMissingStudentsZaloCard(cls, asg, summary)}

        <!-- Bộ lọc & Bảng chi tiết từng học sinh -->
        <div class="space-y-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h6 class="font-black text-sm text-indigo-950">👩‍🎓 ${
              isExam
                ? hasEssay
                  ? `Bảng điểm chi tiết 4 phần của Lớp ${esc(cls.name)} (bấm "✍️ Xem & Chấm" để xem lời giải tự luận & điều chỉnh điểm):`
                  : `Bảng điểm chi tiết 3 phần của Lớp ${esc(cls.name)} (bấm "🔎 Chi tiết" để xem từng câu):`
                : `Chi tiết quá trình học của từng học sinh (bấm "🔎 Chi tiết" để xem từng câu & từng mục):`
            }</h6>
            <div class="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
              ${[
                { k: "all", label: `Tất cả (${summary.totalCount})` },
                { k: "done", label: `✅ ${isExam ? "Đã nộp" : "Đã học"} (${summary.doneCount})` },
                { k: "missing", label: `⚠️ ${isExam ? "Chưa làm" : "Chưa học"} (${summary.missingCount})` }
              ]
                .map(
                  (f) => `<button type="button" onclick="window.setAsgStudentFilter('${f.k}')" class="px-2.5 py-1 rounded-lg cursor-pointer transition ${
                    asgStudentFilter === f.k ? "bg-indigo-600 text-white shadow-2xs" : "text-slate-700 hover:bg-white"
                  }">${f.label}</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="rounded-xl border border-slate-200 overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs sm:text-sm border-collapse">
                <thead class="bg-indigo-50 text-indigo-950 font-black border-b border-indigo-200 text-xs">
                  <tr>${tableHeaderCols}</tr>
                </thead>
                <tbody>${tableRows || `<tr><td colspan="${colSpan}" class="p-5 text-center text-slate-400">Không có học sinh nào trong mục lọc này.</td></tr>`}</tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderAssignTab(cls) {
    const lessons = getCurriculumLessonsByGrade(cls.grade);
    const activeAsg =
      (selectedShareAsgId && (cls.assignments || []).find((a) => a.id === selectedShareAsgId)) ||
      (cls.assignments || []).find((a) => a.isActive) ||
      (cls.assignments || [])[0] ||
      null;

    const inspectedAsg =
      (inspectedAsgId && (cls.assignments || []).find((a) => a.id === inspectedAsgId)) ||
      activeAsg ||
      null;

    const todayIso = toIsoDate(new Date());
    const defaultEndIso = addDaysIso(new Date(), 2);

    const shareUrl = activeAsg ? buildZaloAssignmentLink(cls, activeAsg) : "";
    const rosterCount = (cls.students || []).length;

    const zaloShareCard = activeAsg
      ? `
        <div id="fc-zalo-share-box" class="bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-50 rounded-2xl border-2 border-sky-400 p-4 sm:p-5 space-y-3 shadow-sm">
          ${
            justAssignedBannerMsg
              ? `<div class="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-xs">
                  <i class="fa-solid fa-circle-check"></i>
                  <span>${esc(justAssignedBannerMsg)}</span>
                </div>`
              : ""
          }
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black uppercase tracking-wide">LINK GỬI NHÓM ZALO LỚP ${esc(cls.name)}</span>
                <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold">HS bấm link vào học ngay • Không cần API Key</span>
              </div>
              <h5 class="font-black text-sm sm:text-base text-sky-950 mt-1.5">🔗 ${esc(activeAsg.lessonTitle)}</h5>
              <p class="text-xs text-slate-600 mt-0.5">
                📅 <strong>${esc(formatAssignmentSchedule(activeAsg))}</strong> • Đã đính kèm sẵn danh sách <strong>${rosterCount} học sinh</strong> (HS chỉ cần chạm chọn đúng tên / mã định danh của mình).
              </p>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row gap-2">
            <input type="text" id="fc-zalo-url-input" readonly value="${esc(shareUrl)}" onclick="this.select()"
              class="flex-1 px-3 py-2 rounded-xl border border-sky-300 bg-white font-mono text-xs text-sky-950 focus:outline-none focus:ring-2 focus:ring-sky-500" />
            <button type="button" onclick="window.copyZaloAssignmentLink('${cls.id}', '${activeAsg.id}', this)"
              class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs sm:text-sm shadow-sm cursor-pointer whitespace-nowrap active:scale-95">
              📋 Sao chép Link gửi Zalo
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-0.5">
            <button type="button" onclick="window.copyZaloAssignmentMessage('${cls.id}', '${activeAsg.id}', this)"
              class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs cursor-pointer active:scale-95">
              💬 Chép Tin nhắn mẫu gửi nhóm Zalo
            </button>
            <button type="button" onclick="window.toggleZaloAssignmentQR('${cls.id}', '${activeAsg.id}')"
              class="px-3.5 py-2 rounded-xl bg-white hover:bg-sky-100 text-sky-900 border border-sky-300 font-bold text-xs cursor-pointer">
              📱 Hiện / Ẩn mã QR vào bài
            </button>
            <a href="${esc(shareUrl)}" target="_blank" rel="noopener"
              class="px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-xs inline-flex items-center gap-1">
              👁️ Xem thử góc nhìn HS
            </a>
          </div>

          <div id="fc-zalo-qr-wrap" class="hidden pt-2 border-t border-sky-200 flex flex-col sm:flex-row items-center gap-4">
            <div id="fc-zalo-qr-canvas" class="bg-white p-2.5 rounded-xl border border-sky-200 shadow-xs shrink-0"></div>
            <div class="text-xs text-slate-700 space-y-2">
              <p class="font-bold text-sky-950">Mã QR truy cập thẳng bài giao Lớp ${esc(cls.name)}</p>
              <p>Thầy/Cô có thể tải ảnh mã QR này gửi vào nhóm Zalo hoặc chiếu lên màn hình cuối tiết để cả lớp quét điện thoại vào học ngay.</p>
              <button type="button" onclick="window.downloadZaloAssignmentQR('${esc(cls.name)}')"
                class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs cursor-pointer">
                ⬇️ Tải ảnh QR gửi Zalo (.png)
              </button>
            </div>
          </div>
        </div>
      `
      : "";

    const asgList = (cls.assignments || [])
      .map((a) => {
        const sum = getAssignmentProgressSummary(cls, a);
        const stObj = getAssignmentTimeStatus(a);
        const typeMeta = getAssignmentTypeMeta(a);
        const isEx = isExamAssignment(a);
        const isInspected = inspectedAsg && inspectedAsg.id === a.id;
        return `
      <div class="p-3.5 sm:p-4 rounded-2xl border-2 transition ${
        isInspected
          ? "border-indigo-500 bg-indigo-50/50 shadow-xs"
          : a.isActive
          ? "border-sky-300 bg-sky-50/30"
          : "border-slate-200 bg-white"
      } space-y-2.5">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="space-y-1 flex-1 min-w-[240px]">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${a.isActive ? `<span class="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">ĐANG GIAO CHÍNH</span>` : ""}
              <span class="px-2 py-0.5 rounded-full text-[10px] font-black border ${typeMeta.cls}">${typeMeta.badge}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-black border ${stObj.badgeCls}">${stObj.label}</span>
              <span class="font-black text-sm sm:text-base text-indigo-950">${esc(a.lessonTitle)}</span>
            </div>
            <div class="text-xs text-slate-600">
              📅 <strong>${esc(formatAssignmentSchedule(a))}</strong>${a.note ? ` • Dặn dò: ${esc(a.note)}` : ""}
            </div>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap shrink-0">
            <button type="button" onclick="window.inspectAssignmentDetail('${a.id}')"
              class="px-3 py-1.5 rounded-lg ${isInspected ? "bg-indigo-700 text-white" : "bg-indigo-100 hover:bg-indigo-200 text-indigo-950"} text-xs font-black cursor-pointer">
              👁️ Xem điểm & chi tiết (${sum.doneCount}/${sum.totalCount})
            </button>
            ${
              sum.missingCount > 0
                ? `<button type="button" onclick="window.copyZaloReminderMessage('${cls.id}', '${a.id}', this)"
                    class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer">
                    📢 Nhắc Zalo (${sum.missingCount} ${isEx ? "chưa làm" : "chưa học"})
                  </button>`
                : `<span class="px-2.5 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-black">✓ Đủ 100%</span>`
            }
            <button type="button" onclick="window.showZaloLinkForAssignment('${cls.id}', '${a.id}')" class="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer">🔗 Link Zalo</button>
            ${!a.isActive ? `<button type="button" onclick="window.setActiveAssignment('${cls.id}', '${a.id}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">Đặt bài chính</button>` : ""}
            <button type="button" onclick="window.openAssignedItemDirectly('${cls.id}', '${a.id}')" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">${typeMeta.actionLabel}</button>
            <button type="button" onclick="window.deleteAssignment('${cls.id}', '${a.id}')" class="px-2 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer">Xóa</button>
          </div>
        </div>

        <!-- Thanh tiến độ cụ thể của từng bài giao -->
        <div class="flex flex-wrap items-center gap-3 text-xs pt-1 border-t border-slate-200/70">
          <div class="flex-1 min-w-[180px] flex items-center gap-2">
            <div class="flex-1 h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div class="h-full ${sum.completionRate >= 80 ? "bg-emerald-500" : sum.completionRate >= 50 ? "bg-indigo-600" : "bg-amber-500"}" style="width:${sum.completionRate}%"></div>
            </div>
            <span class="font-black text-indigo-950 shrink-0">${sum.completionRate}%</span>
          </div>
          <span class="font-bold text-emerald-700">✅ ${isEx ? "Đã nộp" : "Đã học"}: ${sum.doneCount}/${sum.totalCount} HS</span>
          <span class="font-bold ${sum.missingCount > 0 ? "text-rose-700" : "text-slate-500"}">⚠️ ${isEx ? "Chưa làm" : "Chưa học"}: ${sum.missingCount} HS</span>
          <span class="font-bold text-slate-700">Điểm TB: <strong>${(sum.rpt.avgFinalPercent / 10).toFixed(2)}/10</strong></span>
        </div>
      </div>
    `;
      })
      .join("");

    const periodicList = getPeriodicExamsForGrade(cls.grade, assignPeriodicPeriod);
    const defaultNoteByType =
      assignFormType === "periodic_exam"
        ? "Làm đầy đủ các phần của đề thi định kỳ (nhập rõ từng bước phần Tự luận nếu đề có Phần 4) rồi bấm Nộp Bài Thi để chấm tự động và gửi Mã Nộp Bài cho Thầy/Cô!"
        : assignFormType === "practice_exam"
        ? "Hoàn thành đủ 3 phần (12 câu Trắc nghiệm + 4 câu Đúng/Sai + 6 câu Trả lời ngắn), bấm Nộp Bài Thi để chấm tự động và gửi Mã Nộp Bài cho Thầy/Cô!"
        : "Học tuần tự từng mục (a)-(e), xem 5 FAQ nếu chưa rõ và hoàn thành Bài kiểm tra ngắn chốt bài!";

    const targetPickerHtml =
      assignFormType === "lesson"
        ? `
            <div class="sm:col-span-2 lg:col-span-5">
              <label class="block font-bold text-slate-700 mb-1">📖 Chọn bài học SGK KNTT (Khối ${cls.grade}):</label>
              <select id="fc-assign-lesson" class="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white">
                ${lessons.map((l) => `<option value="${l.id}" ${activeAsg && activeAsg.lessonId === l.id ? "selected" : ""}>${esc(l.lessonTitle)}</option>`).join("")}
              </select>
            </div>
          `
        : assignFormType === "practice_exam"
        ? `
            <div class="sm:col-span-2 lg:col-span-3">
              <label class="block font-bold text-emerald-900 mb-1">📝 Chọn bài học có Đề ôn tập:</label>
              <select id="fc-assign-lesson" class="w-full px-3 py-2 rounded-xl border border-emerald-300 font-bold bg-white">
                ${lessons.map((l) => `<option value="${l.id}">${esc(l.lessonTitle)}</option>`).join("")}
              </select>
            </div>
            <div class="sm:col-span-2 lg:col-span-2">
              <label class="block font-bold text-emerald-900 mb-1">Chọn Đề số:</label>
              <select id="fc-assign-pexam-num" class="w-full px-3 py-2 rounded-xl border border-emerald-300 font-bold bg-white">
                <option value="1">Đề ôn tập số 1 (3 phần • 10đ)</option>
                <option value="2">Đề ôn tập số 2 (3 phần • 10đ)</option>
              </select>
            </div>
          `
        : `
            <div class="sm:col-span-1 lg:col-span-2">
              <label class="block font-bold text-purple-900 mb-1">🏆 Kỳ kiểm tra:</label>
              <select id="fc-assign-period" onchange="window.switchAssignPeriodicPeriod(this.value)" class="w-full px-3 py-2 rounded-xl border border-purple-300 font-bold bg-white">
                ${Object.keys(PERIOD_LABELS)
                  .map((pk) => `<option value="${pk}" ${assignPeriodicPeriod === pk ? "selected" : ""}>${PERIOD_LABELS[pk]}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="sm:col-span-1 lg:col-span-3">
              <label class="block font-bold text-purple-900 mb-1">Chọn Đề Định kỳ (Khối ${cls.grade}):</label>
              <select id="fc-assign-periodic-num" class="w-full px-3 py-2 rounded-xl border border-purple-300 font-bold bg-white">
                ${periodicList
                  .map((ex) => {
                    const hasEs = Array.isArray(ex.essayQuestions) && ex.essayQuestions.length > 0;
                    return `<option value="${ex.examNumber}">${esc(ex.title)} ${hasEs ? "(4 phần • Có Tự luận)" : "(3 phần • 10đ)"}</option>`;
                  })
                  .join("")}
              </select>
            </div>
          `;

    return `
      <div class="space-y-4">
        <!-- 1. Form Giao Bài Mới (3 loại: Bài học SGK | Đề ôn tập bài học | Đề thi Định kỳ • Từ ngày -> Đến ngày) -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h5 class="font-black text-sm sm:text-base text-indigo-950"><i class="fa-solid fa-paper-plane text-indigo-600 mr-1.5"></i>Giao bài / Giao đề cho Lớp ${esc(cls.name)} (Khối ${cls.grade})</h5>
            <div class="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-black">
              <button type="button" onclick="window.switchAssignFormType('lesson')"
                class="px-3 py-1.5 rounded-lg cursor-pointer transition ${assignFormType === "lesson" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-700 hover:bg-white"}">
                📖 Bài học SGK
              </button>
              <button type="button" onclick="window.switchAssignFormType('practice_exam')"
                class="px-3 py-1.5 rounded-lg cursor-pointer transition ${assignFormType === "practice_exam" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-700 hover:bg-white"}">
                📝 Đề ôn tập sau bài học
              </button>
              <button type="button" onclick="window.switchAssignFormType('periodic_exam')"
                class="px-3 py-1.5 rounded-lg cursor-pointer transition ${assignFormType === "periodic_exam" ? "bg-purple-700 text-white shadow-xs" : "text-slate-700 hover:bg-white"}">
                🏆 Đề thi Định kỳ ${String(cls.grade) === "10" || String(cls.grade) === "11" ? "(Có Tự luận)" : ""}
              </button>
            </div>
          </div>

          ${
            assignFormType !== "lesson"
              ? `<div class="px-3 py-2 rounded-xl ${
                  assignFormType === "periodic_exam" ? "bg-purple-50 border border-purple-200 text-purple-950" : "bg-emerald-50 border border-emerald-200 text-emerald-950"
                } text-xs font-semibold">
                  ${
                    assignFormType === "periodic_exam"
                      ? `🏆 <strong>Đề thi Định kỳ Khối ${cls.grade}:</strong> Web tự động tách đề thành ${
                          String(cls.grade) === "10" || String(cls.grade) === "11"
                            ? "<strong>4 phần riêng biệt</strong> (1. Trắc nghiệm 3đ • 2. Đúng/Sai 2đ • 3. Trả lời ngắn 2đ • 4. Tự luận 3đ), <strong>chấm tự động cả phần Tự luận theo biểu điểm</strong> (GV có thể điều chỉnh điểm từng bài tự luận ngay trong bảng điểm lớp)."
                            : "<strong>3 phần chuẩn Bộ GD&ĐT</strong> (1. Trắc nghiệm 3đ • 2. Đúng/Sai 4đ • 3. Trả lời ngắn 3đ) và chấm điểm tự động ngay khi nộp bài."
                        }`
                      : `📝 <strong>Đề ôn tập sau bài học (2 đề độc lập / bài):</strong> Web tách sẵn <strong>3 phần rõ ràng</strong> (12 Trắc nghiệm 3đ • 4 Đúng/Sai 4đ • 6 Trả lời ngắn 3đ), tự động chấm điểm và báo cáo chi tiết từng phần theo lớp.`
                  }
                </div>`
              : ""
          }

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-xs sm:text-sm">
            ${targetPickerHtml}
            <div class="lg:col-span-3">
              <label class="block font-bold text-slate-700 mb-1">📅 Từ ngày:</label>
              <input type="date" id="fc-assign-start" value="${todayIso}" class="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white" />
            </div>
            <div class="lg:col-span-2">
              <label class="block font-bold text-slate-700 mb-1">📅 Đến ngày:</label>
              <input type="date" id="fc-assign-end" value="${defaultEndIso}" class="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white" />
            </div>
            <div class="lg:col-span-2">
              <label class="block font-bold text-slate-700 mb-1">⏰ Giờ hạn:</label>
              <input type="time" id="fc-assign-time" value="21:00" class="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white" />
            </div>
          </div>
          <div class="text-xs sm:text-sm">
            <label class="block font-bold text-slate-700 mb-1">Hướng dẫn / Ghi chú của Giáo viên:</label>
            <input type="text" id="fc-assign-note" value="${esc(defaultNoteByType)}" class="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <button type="button" onclick="window.assignLessonToClass('${cls.id}')"
            class="px-5 py-2.5 rounded-xl ${
              assignFormType === "periodic_exam"
                ? "bg-purple-700 hover:bg-purple-800"
                : assignFormType === "practice_exam"
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-indigo-600 hover:bg-indigo-700"
            } text-white font-black text-xs sm:text-sm shadow cursor-pointer active:scale-95">
            ✅ ${
              assignFormType === "periodic_exam"
                ? `Giao Đề thi Định kỳ & Tạo Link Zalo cho Lớp ${esc(cls.name)}`
                : assignFormType === "practice_exam"
                ? `Giao Đề ôn tập & Tạo Link Zalo cho Lớp ${esc(cls.name)}`
                : `Giao bài học & Tạo Link gửi Zalo cho Lớp ${esc(cls.name)}`
            }
          </button>
        </div>

        <!-- 2. Danh sách các bài / đề được giao cho lớp (hiển thị cụ thể số HS đã làm / chưa làm) -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h5 class="font-black text-sm sm:text-base text-slate-900">📚 Danh sách bài học & đề kiểm tra được giao cho Lớp ${esc(cls.name)} (${(cls.assignments || []).length} mục)</h5>
            <span class="text-xs text-slate-500">Bấm <strong>"👁️ Xem điểm & chi tiết"</strong> trên từng mục để xem bảng điểm từng phần, bài tự luận & DS chưa làm</span>
          </div>
          ${asgList || `<p class="text-xs text-slate-400">Chưa có bài học hoặc đề nào được giao cho lớp này.</p>`}
        </div>

        <!-- 3. Chi tiết điểm / quá trình làm của từng em & Danh sách chưa làm gửi Zalo nhắc nhở -->
        ${inspectedAsg ? renderAssignmentDetailSection(cls, inspectedAsg) : ""}

        <!-- 4. Hộp Link giao bài & QR gửi nhóm Zalo -->
        ${zaloShareCard}

        <!-- 5. Nhập Mã Nộp Bài từ HS -->
        <div class="bg-sky-50 rounded-2xl border border-sky-200 p-4 space-y-2.5 shadow-xs">
          <h5 class="font-black text-sm text-sky-950"><i class="fa-solid fa-qrcode text-sky-600 mr-1.5"></i>Nhập Mã Nộp Bài từ Học sinh (đồng bộ kết quả bài học & đề thi từ Zalo HS)</h5>
          <p class="text-xs text-sky-900">Học sinh học xong hoặc nộp Đề ôn tập / Đề định kỳ bấm <strong>"Sao chép Mã Nộp Bài"</strong> gửi qua Zalo cho thầy/cô. Dán 1 hoặc nhiều mã (mỗi mã 1 dòng) vào đây để cập nhật ngay vào bảng điểm lớp (gồm cả điểm từng phần & bài tự luận):</p>
          <textarea id="fc-import-sub-codes" rows="2" placeholder="Dán mã KNTT_SUB_... vào đây" class="w-full px-3 py-2 rounded-xl border border-sky-300 bg-white text-xs font-mono"></textarea>
          <button type="button" onclick="window.importStudentSubmissionCodes('${cls.id}')" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs cursor-pointer">Nhập kết quả HS vào lớp</button>
        </div>
      </div>
    `;
  }

  function renderReportTab(cls, rpt) {
    const weakestSec = rpt.sectionStats[0];
    const weakestForm = rpt.formStats[0];

    const matchedReportAsg =
      (cls.assignments || []).find((a) => a.lessonId === rpt.targetLessonId) ||
      (cls.assignments || []).find((a) => a.isActive) ||
      (cls.assignments || [])[0] ||
      null;
    const isExamRpt = matchedReportAsg ? isExamAssignment(matchedReportAsg) : false;

    const examSubs = Object.values(rpt.subByStudentId || {}).filter((s) => s && s.partScores);
    const hasEssayRpt =
      (matchedReportAsg && assignmentHasEssay(matchedReportAsg)) ||
      examSubs.some((s) => s.partScores && s.partScores.hasEssay);

    const avgPart = (key, fallbackMax) => {
      if (examSubs.length === 0) return { avg: 0, max: fallbackMax };
      const sum = examSubs.reduce((acc, s) => acc + Number((s.partScores && s.partScores[key]) || 0), 0);
      const maxKey = "max" + key.charAt(0).toUpperCase() + key.slice(1);
      const mx = Number((examSubs[0].partScores && examSubs[0].partScores[maxKey]) || fallbackMax);
      return { avg: sum / examSubs.length, max: mx };
    };

    const examPartSummaryHtml = isExamRpt
      ? (() => {
          const p1 = avgPart("mcq", 3);
          const p2 = avgPart("tf", hasEssayRpt ? 2 : 4);
          const p3 = avgPart("sa", hasEssayRpt ? 2 : 3);
          const p4 = avgPart("essay", 3);
          return `
            <div class="bg-white rounded-2xl border-2 border-purple-200 p-4 space-y-2.5 shadow-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h5 class="font-black text-sm text-purple-950">🎯 Điểm trung bình theo từng Phần của Đề (${examSubs.length} bài đã chấm tự động):</h5>
                <button type="button" onclick="window.switchFlippedTab('assign'); window.inspectAssignmentDetail('${matchedReportAsg ? matchedReportAsg.id : ""}')"
                  class="px-3 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-950 font-black text-xs cursor-pointer">
                  ✍️ Mở bảng điểm từng HS & duyệt Tự luận →
                </button>
              </div>
              <div class="grid grid-cols-2 ${hasEssayRpt ? "sm:grid-cols-4" : "sm:grid-cols-3"} gap-2.5 text-center text-xs">
                <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div class="font-bold text-emerald-900">Phần I: Trắc nghiệm</div>
                  <div class="text-lg font-black text-emerald-700 mt-0.5">${p1.avg.toFixed(2)} <span class="text-xs text-slate-500">/ ${p1.max.toFixed(1)}đ</span></div>
                </div>
                <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div class="font-bold text-amber-900">Phần II: Đúng / Sai</div>
                  <div class="text-lg font-black text-amber-700 mt-0.5">${p2.avg.toFixed(2)} <span class="text-xs text-slate-500">/ ${p2.max.toFixed(1)}đ</span></div>
                </div>
                <div class="p-3 rounded-xl bg-cyan-50 border border-cyan-200">
                  <div class="font-bold text-cyan-900">Phần III: Trả lời ngắn</div>
                  <div class="text-lg font-black text-cyan-700 mt-0.5">${p3.avg.toFixed(2)} <span class="text-xs text-slate-500">/ ${p3.max.toFixed(1)}đ</span></div>
                </div>
                ${
                  hasEssayRpt
                    ? `<div class="p-3 rounded-xl bg-purple-50 border border-purple-300">
                        <div class="font-bold text-purple-900">Phần IV: Tự luận</div>
                        <div class="text-lg font-black text-purple-800 mt-0.5">${p4.avg.toFixed(2)} <span class="text-xs text-slate-500">/ ${p4.max.toFixed(1)}đ</span></div>
                      </div>`
                    : ""
                }
              </div>
            </div>
          `;
        })()
      : "";

    const asgOptions = (cls.assignments || [])
      .map((a) => `<option value="${a.lessonId}" ${a.lessonId === rpt.targetLessonId ? "selected" : ""}>[${getAssignmentTypeMeta(a).shortBadge}] ${esc(a.lessonTitle)}</option>`)
      .join("");

    return `
      <div class="space-y-4">
        <div class="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div class="flex items-center gap-2 text-xs sm:text-sm">
            <span class="font-black text-indigo-950">Bài / Đề thống kê:</span>
            <select onchange="window.changeFlippedReportLesson(this.value)" class="px-3 py-1.5 rounded-xl border border-slate-300 font-bold bg-white">
              ${asgOptions || `<option value="">Tất cả bài học</option>`}
            </select>
          </div>
          <button type="button" onclick="window.switchFlippedTab('remediate')" class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shadow-xs">
            🎯 Mở Phiếu Chữa Phần Yếu & Bài Tập Bổ Sung →
          </button>
        </div>

        ${examPartSummaryHtml}

        <!-- 4 KPI Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div class="bg-white p-4 rounded-2xl border-2 border-indigo-200 shadow-xs">
            <div class="text-xs font-bold text-slate-500 uppercase">Tỷ lệ hoàn thành</div>
            <div class="text-2xl font-black text-indigo-900 mt-1">${rpt.completionRate}%</div>
            <div class="text-xs text-slate-600 mt-0.5">${rpt.completedCount} / ${rpt.totalStudents} học sinh đã nộp</div>
            <div class="w-full h-2 bg-slate-100 rounded-full mt-2 overflow-hidden"><div class="h-full bg-indigo-600" style="width:${rpt.completionRate}%"></div></div>
          </div>

          <div class="bg-white p-4 rounded-2xl border-2 border-emerald-200 shadow-xs">
            <div class="text-xs font-bold text-slate-500 uppercase">Điểm TB Buổi Học</div>
            <div class="text-2xl font-black text-emerald-700 mt-1">${(rpt.avgFinalPercent / 10).toFixed(2)} <span class="text-sm font-bold">/ 10</span></div>
            <div class="text-xs text-slate-600 mt-0.5">Bài làm (90%): ${rpt.avgWorkPercent}% • Tương tác (10%): ${rpt.avgInterPercent}%</div>
          </div>

          <div class="bg-white p-4 rounded-2xl border-2 border-rose-200 shadow-xs">
            <div class="text-xs font-bold text-slate-500 uppercase">Mục sai nhiều nhất</div>
            <div class="text-base font-black text-rose-700 mt-1 leading-snug">${weakestSec ? esc(weakestSec.label) : "Chưa có lỗi"}</div>
            <div class="text-xs text-rose-800 font-bold mt-1">${weakestSec ? `Tỷ lệ sai: ${weakestSec.errorRate}% (${weakestSec.wrong}/${weakestSec.total} lượt)` : ""}</div>
          </div>

          <div class="bg-white p-4 rounded-2xl border-2 border-amber-300 shadow-xs">
            <div class="text-xs font-bold text-slate-500 uppercase">Dạng toán sai nhiều nhất</div>
            <div class="text-sm font-black text-amber-900 mt-1 leading-snug">${weakestForm ? esc(weakestForm.formTag) : "Chưa có lỗi"}</div>
            <div class="text-xs text-amber-800 font-bold mt-1">${weakestForm ? `Tỷ lệ sai: ${weakestForm.errorRate}%` : ""}</div>
          </div>
        </div>

        <!-- Phân bố xếp loại -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <h5 class="font-black text-sm text-indigo-950 mb-2">📊 Phân bố 5 mức xếp loại (90% Bài làm + 10% Tương tác):</h5>
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs">
            ${[
              { k: "XUẤT SẮC", cls: "bg-amber-50 border-amber-300 text-amber-900" },
              { k: "TỐT", cls: "bg-emerald-50 border-emerald-300 text-emerald-900" },
              { k: "KHÁ", cls: "bg-blue-50 border-blue-300 text-blue-900" },
              { k: "TRUNG BÌNH", cls: "bg-orange-50 border-orange-300 text-orange-900" },
              { k: "KHÔNG ĐẠT", cls: "bg-rose-50 border-rose-300 text-rose-900" }
            ]
              .map(
                (r) => `<div class="p-2.5 rounded-xl border ${r.cls}"><div class="font-black">${r.k}</div><div class="text-lg font-black mt-0.5">${rpt.rankCounts[r.k] || 0} HS</div></div>`
              )
              .join("")}
          </div>
        </div>

        <!-- Mục & Dạng làm sai nhiều -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-xs">
            <h5 class="font-black text-sm text-indigo-950">📌 Tỷ lệ sai theo từng MỤC:</h5>
            ${
              rpt.sectionStats
                .map(
                  (s) => `
              <div class="space-y-1 text-xs">
                <div class="flex justify-between font-bold">
                  <span class="text-slate-800">${esc(s.label)}</span>
                  <span class="${s.errorRate >= 40 ? "text-rose-600" : "text-emerald-700"}">Sai ${s.errorRate}% (${s.wrong}/${s.total})</span>
                </div>
                <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div class="h-full ${s.errorRate >= 40 ? "bg-rose-500" : "bg-amber-400"}" style="width:${s.errorRate}%"></div>
                </div>
              </div>
            `
                )
                .join("") || `<p class="text-xs text-slate-400">Chưa có dữ liệu làm bài.</p>`
            }
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-xs">
            <h5 class="font-black text-sm text-indigo-950">🧩 Tỷ lệ sai theo từng DẠNG TOÁN:</h5>
            ${
              rpt.formStats
                .map(
                  (f) => `
              <div class="space-y-1 text-xs">
                <div class="flex justify-between font-bold gap-2">
                  <span class="text-slate-800 truncate">${esc(f.formTag)}</span>
                  <span class="shrink-0 ${f.errorRate >= 40 ? "text-rose-600" : "text-emerald-700"}">Sai ${f.errorRate}% (${f.wrong}/${f.total})</span>
                </div>
                <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div class="h-full ${f.errorRate >= 40 ? "bg-rose-500" : "bg-indigo-400"}" style="width:${f.errorRate}%"></div>
                </div>
              </div>
            `
                )
                .join("") || `<p class="text-xs text-slate-400">Chưa có dữ liệu làm bài.</p>`
            }
          </div>
        </div>

        <!-- Top câu làm sai nhiều -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-xs">
          <h5 class="font-black text-sm text-rose-950">❗ CÁC CÂU HỎI HỌC SINH LÀM SAI NHIỀU NHẤT (Sáng lên lớp chỉ tập trung chữa các câu này):</h5>
          <div class="space-y-2.5">
            ${
              rpt.topMissedQuestions
                .slice(0, 8)
                .map(
                  (q, idx) => `
              <div class="p-3 rounded-xl border border-rose-200 bg-rose-50/40 space-y-1 text-xs sm:text-sm">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="px-2 py-0.5 rounded bg-rose-600 text-white font-black text-xs">Top ${idx + 1} • Sai ${q.errorRate}% (${q.wrong}/${q.total} HS)</span>
                  <span class="text-xs font-bold text-indigo-900">Mục ${q.sectionNumber} • ${esc(q.formTag)}</span>
                </div>
                <div class="font-bold text-slate-900 prose-math">${formatRichMathText(q.question)}</div>
                <div class="text-xs text-rose-800">HS làm sai: ${q.wrongStudents.map(esc).join(", ")}</div>
              </div>
            `
                )
                .join("") || `<p class="text-xs text-emerald-700 font-bold">Tuyệt vời! Chưa có câu nào bị làm sai.</p>`
            }
          </div>
        </div>

        <!-- HS chưa học (gửi Zalo nhắc nhở) & HS cần hỗ trợ -->
        ${(() => {
          const matchedAsg =
            (cls.assignments || []).find((a) => a.lessonId === rpt.targetLessonId) ||
            (cls.assignments || []).find((a) => a.isActive) ||
            (cls.assignments || [])[0];
          return matchedAsg ? renderMissingStudentsZaloCard(cls, matchedAsg, getAssignmentProgressSummary(cls, matchedAsg)) : "";
        })()}

        <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 shadow-xs">
          <h5 class="font-black text-sm text-slate-900">⚠️ Học sinh chưa hoàn thành hoặc cần hỗ trợ (&lt; 65%):</h5>
          <div class="flex flex-wrap gap-2">
            ${
              rpt.needHelpStudents
                .map((st) => {
                  const s = rpt.subByStudentId[st.id];
                  return `<span class="px-3 py-1 rounded-xl border text-xs font-bold ${s ? "bg-amber-50 border-amber-300 text-amber-950" : "bg-rose-50 border-rose-300 text-rose-900"}">
                    ${esc(st.id)} — ${esc(st.name)} (${s ? `${s.overallPercent}% • ${s.rank}` : "Chưa làm"})
                  </span>`;
                })
                .join("") || `<span class="text-xs text-emerald-700 font-bold">100% học sinh đạt từ Khá trở lên!</span>`
            }
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // TAB 4: GIÁO ÁN CHỮA PHẦN YẾU & BÀI TẬP BỔ SUNG TRÊN LỚP
  // =========================================================================
  function renderRemediationTab(cls, rpt) {
    const lessonId = rpt.targetLessonId || `toan${cls.grade}_bai1`;
    const weakSecs = rpt.sectionStats.filter((s) => s.errorRate >= 30);
    const weakForms = rpt.formStats.slice(0, 3);
    const enrichDb = (window.SECTION_ENRICHMENT_DB || {})[lessonId] || {};
    const suppBank = (window.SUPPLEMENTARY_BANK_DB || {})[lessonId] || [];

    // Lấy thêm bài tập bổ sung từ Đề 1 / Đề 2 của bài đó nếu supplementary rỗng
    let extraExercises = suppBank.slice(0, 4);
    if (extraExercises.length < 4 && typeof window.getLessonPracticeExams === "function") {
      const exams = window.getLessonPracticeExams(rpt.targetLessonTitle || lessonId, cls.grade);
      if (exams && exams[0]) {
        const pool = [...(exams[0].mcqs || []).slice(8, 12), ...(exams[0].saQuestions || []).slice(2, 5)];
        extraExercises = extraExercises.concat(pool).slice(0, 5);
      }
    }

    return `
      <div class="space-y-4">
        <div class="no-print bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div>
            <h5 class="font-black text-base text-indigo-950">🎯 KẾ HOẠCH CHỮA PHẦN YẾU & BÀI TẬP BỔ SUNG TRÊN LỚP</h5>
            <p class="text-xs text-slate-600">Tự động tổng hợp từ kết quả tự học ở nhà của Lớp ${esc(cls.name)} • Sáng lên lớp chỉ chữa đúng phần học sinh còn yếu!</p>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="window.toggleRemediationSolutions()" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer">
              ${showRemediationSolutions ? "Ẩn lời giải (Chiếu bài tập)" : "Hiện lời giải chi tiết"}
            </button>
            <button type="button" onclick="window.print()" class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer">
              🖨️ In Phiếu Bổ Sung
            </button>
          </div>
        </div>

        <div class="bg-white rounded-2xl border-2 border-indigo-200 p-5 sm:p-7 space-y-5 shadow-sm">
          <div class="text-center border-b-2 border-slate-800 pb-3">
            <div class="text-xs font-bold uppercase text-slate-600">LỚP HỌC ĐẢO NGƯỢC • LỚP ${esc(cls.name)} • THẦY PHAN ĐÌNH THUẤN</div>
            <h4 class="text-lg font-black uppercase text-indigo-950 mt-0.5">PHIẾU CHỮA PHẦN YẾU & BÀI TẬP BỔ SUNG TRÊN LỚP</h4>
            <p class="text-xs text-slate-700 mt-0.5">Bài học: <strong>${esc(rpt.targetLessonTitle || lessonId)}</strong> • Hoàn thành ở nhà: <strong>${rpt.completedCount}/${rpt.totalStudents} HS (${rpt.completionRate}%)</strong></p>
          </div>

          <!-- I. Trọng tâm giảng lại nhanh -->
          <div class="space-y-2.5">
            <h5 class="font-black text-sm uppercase text-rose-900">I. CÁC MỤC & DẠNG TOÁN CẦN CHỮA TRỌNG TÂM ĐẦU TIẾT HỌC:</h5>
            ${
              weakForms.length > 0
                ? weakForms
                    .map((wf) => {
                      const secObj = enrichDb.sections ? enrichDb.sections[String(wf.sectionNumber)] : null;
                      const formMatch = secObj && secObj.forms ? secObj.forms.find((f) => f.title === wf.formTag) || secObj.forms[0] : null;
                      return `
                    <div class="p-3.5 rounded-xl bg-amber-50/70 border border-amber-300 space-y-1.5 text-xs sm:text-sm">
                      <div class="font-black text-amber-950">⚠️ ${esc(wf.formTag)} (Tỷ lệ sai ở nhà: ${wf.errorRate}%)</div>
                      ${formMatch ? `<div class="text-slate-800"><strong>Phương pháp cần nhấn mạnh:</strong> ${formatRichMathText(formMatch.method)}</div>` : ""}
                    </div>`;
                    })
                    .join("")
                : `<p class="text-xs text-emerald-700 font-bold">Cả lớp nắm bài tốt! Thầy có thể đi thẳng vào bài tập nâng cao ở Mục III.</p>`
            }
          </div>

          <!-- II. Chữa các câu sai nhiều ở nhà -->
          <div class="space-y-2.5">
            <h5 class="font-black text-sm uppercase text-indigo-950">II. CHỮA CÁC CÂU HỌC SINH LÀM SAI NHIỀU NHẤT Ở NHÀ:</h5>
            ${
              rpt.topMissedQuestions
                .slice(0, 4)
                .map(
                  (q, idx) => `
              <div class="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1 text-xs sm:text-sm">
                <div class="font-bold text-slate-900"><span class="text-rose-700">[Sai ${q.errorRate}%]</span> Câu ${idx + 1}: ${formatRichMathText(String(q.question || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/i, ""))}</div>
              </div>
            `
                )
                .join("") || `<p class="text-xs text-slate-500">Không có câu sai nhiều.</p>`
            }
          </div>

          <!-- III. Bài tập bổ sung tại lớp -->
          <div class="space-y-3">
            <h5 class="font-black text-sm uppercase text-emerald-900">III. BÀI TẬP BỔ SUNG LUYỆN TẬP TẠI LỚP (Củng cố & Phân hóa):</h5>
            ${extraExercises
              .map((ex, idx) => {
                const qText = String(ex.question || "").replace(/^\*\*Câu\s*\d+:\*\*\s*/i, "");
                const opts = ex.options
                  ? Array.isArray(ex.options)
                    ? ex.options.join(" &nbsp;&nbsp; ")
                    : ["A", "B", "C", "D"].map((L) => `<strong>${L}.</strong> ${ex.options[L]}`).join(" &nbsp;&nbsp; ")
                  : "";
                return `
                <div class="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/30 space-y-1.5 text-xs sm:text-sm">
                  <div class="font-bold text-slate-900"><strong>Bài bổ sung ${idx + 1} (${ex.level || "VD"}):</strong> ${formatRichMathText(qText)}</div>
                  ${opts ? `<div class="pl-3 text-slate-800">${opts}</div>` : ""}
                  ${
                    showRemediationSolutions
                      ? `<div class="p-2.5 bg-white rounded-lg border border-emerald-200 text-xs text-slate-700">
                          <strong class="text-emerald-800">Đáp án: ${ex.correct || ex.correctAnswer || ""}</strong> — ${formatRichMathText(ex.explanation || "")}
                        </div>`
                      : ""
                  }
                </div>
              `;
              })
              .join("")}
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // CRUD ACTIONS FOR TEACHER CLASSROOM
  // =========================================================================
  window.toggleNewClassForm = function () {
    const el = document.getElementById("new-class-form");
    if (el) el.classList.toggle("hidden");
  };

  window.createFlippedClass = function () {
    const name = (document.getElementById("fc-new-cls-name")?.value || "").trim();
    const grade = document.getElementById("fc-new-cls-grade")?.value || "12";
    const year = (document.getElementById("fc-new-cls-year")?.value || "2026-2027").trim();
    const school = (document.getElementById("fc-new-cls-school")?.value || "THPT Kỳ Anh").trim();
    if (!name) {
      alert("Vui lòng nhập Tên lớp!");
      return;
    }
    const db = loadDb();
    const newId = "cls_" + Date.now();
    db.classes.push({
      id: newId,
      name,
      grade,
      school,
      schoolYear: year,
      createdAt: new Date().toISOString(),
      students: [],
      assignments: [],
      submissions: []
    });
    db.selectedClassId = newId;
    saveDb(db);
    activeInnerTab = "students";
    renderFlippedClassroomUI();
  };

  window.selectFlippedClass = function (clsId) {
    const db = loadDb();
    db.selectedClassId = clsId;
    activeReportLessonId = "";
    inspectedAsgId = null;
    selectedShareAsgId = null;
    expandedStudentKey = null;
    asgStudentFilter = "all";
    justAssignedBannerMsg = "";
    saveDb(db);
    renderFlippedClassroomUI();
  };

  window.deleteFlippedClass = function (clsId) {
    if (!confirm("Thầy/Cô có chắc chắn muốn xóa lớp này không?")) return;
    const db = loadDb();
    db.classes = db.classes.filter((c) => c.id !== clsId);
    db.selectedClassId = db.classes[0] ? db.classes[0].id : "";
    saveDb(db);
    renderFlippedClassroomUI();
  };

  window.switchFlippedTab = function (tab) {
    activeInnerTab = tab;
    renderFlippedClassroomUI();
  };

  window.addSingleStudentToClass = function (clsId) {
    const name = (document.getElementById("fc-add-stu-name")?.value || "").trim();
    let customId = (document.getElementById("fc-add-stu-id")?.value || "").trim().toUpperCase();
    const note = (document.getElementById("fc-add-stu-note")?.value || "").trim();
    if (!name) {
      alert("Vui lòng nhập Họ và tên học sinh!");
      return;
    }
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    if (!customId) customId = generateNextStudentId(cls);
    if ((cls.students || []).some((s) => s.id.toUpperCase() === customId)) {
      alert(`Mã định danh "${customId}" đã tồn tại trong lớp ${cls.name}! Vui lòng chọn mã khác.`);
      return;
    }
    cls.students.push({ id: customId, name, note, createdAt: new Date().toISOString() });
    saveDb(db);
    renderFlippedClassroomUI();
  };

  window.importBulkStudentsToClass = function (clsId) {
    const raw = (document.getElementById("fc-bulk-students")?.value || "").trim();
    if (!raw) {
      alert("Vui lòng dán danh sách học sinh vào ô!");
      return;
    }
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;

    const existingIds = new Set((cls.students || []).map((s) => s.id.toUpperCase()));
    let added = 0;
    raw.split(/\r?\n/).forEach((line) => {
      const clean = line.trim();
      if (!clean) return;
      let stuId = "";
      let stuName = clean;
      if (clean.includes("|") || clean.includes(",") || clean.includes("\t")) {
        const parts = clean.split(/[|,\t]/).map((x) => x.trim());
        if (parts.length >= 2 && parts[0] && parts[1]) {
          stuId = parts[0].toUpperCase();
          stuName = parts[1];
        }
      }
      if (!stuId || existingIds.has(stuId)) {
        stuId = generateNextStudentId(cls);
      }
      existingIds.add(stuId);
      cls.students.push({ id: stuId, name: stuName, note: "", createdAt: new Date().toISOString() });
      added++;
    });

    saveDb(db);
    alert(`Đã nhập thành công ${added} học sinh vào lớp ${cls.name} (mỗi HS đều có mã định danh riêng)!`);
    renderFlippedClassroomUI();
  };

  window.removeStudentFromClass = function (clsId, stuId) {
    if (!confirm(`Xóa học sinh ${stuId}?`)) return;
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    cls.students = (cls.students || []).filter((s) => s.id !== stuId);
    saveDb(db);
    renderFlippedClassroomUI();
  };

  window.copyClassIdSheet = function (clsId) {
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    const text =
      `DANH SÁCH MÃ ĐỊNH DANH LỚP ${cls.name}\n` +
      (cls.students || []).map((s, i) => `${i + 1}. ${s.id} — ${s.name}`).join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => alert("Đã sao chép bảng Mã định danh học sinh!"));
    } else {
      prompt("Sao chép bảng Mã định danh:", text);
    }
  };

  window.switchAssignFormType = function (type) {
    assignFormType = type || "lesson";
    renderFlippedClassroomUI();
  };

  window.switchAssignPeriodicPeriod = function (periodKey) {
    assignPeriodicPeriod = periodKey || "gk1";
    renderFlippedClassroomUI();
  };

  window.assignLessonToClass = function (clsId) {
    const startDate = (document.getElementById("fc-assign-start")?.value || "").trim() || toIsoDate(new Date());
    const endDate = (document.getElementById("fc-assign-end")?.value || "").trim() || addDaysIso(new Date(), 2);
    const dueTime = (document.getElementById("fc-assign-time")?.value || "").trim() || "21:00";
    const note = (document.getElementById("fc-assign-note")?.value || "").trim();
    if (startDate && endDate && endDate < startDate) {
      alert("Ngày kết thúc (Đến ngày) không được nhỏ hơn ngày bắt đầu (Từ ngày)!");
      return;
    }

    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;

    let type = assignFormType || "lesson";
    let lessonId = "";
    let lessonTitle = "";
    let hasEssay = false;

    if (type === "practice_exam") {
      const sel = document.getElementById("fc-assign-lesson");
      const numSel = document.getElementById("fc-assign-pexam-num");
      if (!sel) return;
      const baseLid = sel.value;
      const baseTitle = sel.options[sel.selectedIndex]?.text || baseLid;
      const pNum = parseInt(numSel ? numSel.value : "1", 10) || 1;
      lessonId = `pexam:${baseLid}:${pNum}`;
      lessonTitle = `Đề ôn tập số ${pNum} — ${baseTitle}`;
      hasEssay = false;
    } else if (type === "periodic_exam") {
      const periodSel = document.getElementById("fc-assign-period");
      const exSel = document.getElementById("fc-assign-periodic-num");
      const pk = (periodSel && periodSel.value) || assignPeriodicPeriod || "gk1";
      const exNum = parseInt(exSel ? exSel.value : "1", 10) || 1;
      const list = getPeriodicExamsForGrade(cls.grade, pk);
      const exObj = list.find((e) => Number(e.examNumber) === exNum) || list[0];
      const g = String(cls.grade || "12").replace(/[^0-9]/g, "") || "12";
      lessonId = `periodic:${g}:${pk}:${exObj ? exObj.examNumber : exNum}`;
      lessonTitle = (exObj && exObj.title) || `Đề ${PERIOD_LABELS[pk] || pk} số ${exNum} — Toán ${g}`;
      hasEssay = Boolean(exObj && Array.isArray(exObj.essayQuestions) && exObj.essayQuestions.length > 0);
    } else {
      const sel = document.getElementById("fc-assign-lesson");
      if (!sel) return;
      lessonId = sel.value;
      lessonTitle = sel.options[sel.selectedIndex]?.text || lessonId;
      hasEssay = false;
    }

    const formattedDue = formatAssignmentSchedule({ startDate, endDate, dueTime });

    (cls.assignments || []).forEach((a) => (a.isActive = false));
    const existing = (cls.assignments || []).find((a) => a.lessonId === lessonId);
    let activeId = "";
    if (existing) {
      existing.type = type;
      existing.hasEssay = hasEssay;
      existing.lessonTitle = lessonTitle;
      existing.startDate = startDate;
      existing.endDate = endDate;
      existing.dueTime = dueTime;
      existing.dueDate = formattedDue;
      existing.note = note;
      existing.isActive = true;
      existing.assignedAt = new Date().toISOString();
      activeId = existing.id;
    } else {
      activeId = "asg_" + Date.now();
      cls.assignments.unshift({
        id: activeId,
        type,
        hasEssay,
        lessonId,
        lessonTitle,
        grade: cls.grade,
        startDate,
        endDate,
        dueTime,
        dueDate: formattedDue,
        note,
        assignedAt: new Date().toISOString(),
        isActive: true
      });
    }
    activeReportLessonId = lessonId;
    selectedShareAsgId = activeId;
    inspectedAsgId = activeId;
    asgStudentFilter = "all";
    expandedStudentKey = null;
    justAssignedBannerMsg = `Đã giao "${lessonTitle}" (${formattedDue}) cho Lớp ${cls.name}! Sao chép Link bên dưới gửi ngay vào nhóm Zalo lớp.`;
    saveDb(db);
    renderFlippedClassroomUI();
    setTimeout(() => {
      document.getElementById("fc-zalo-share-box")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  };

  window.inspectAssignmentDetail = function (asgId) {
    inspectedAsgId = asgId;
    asgStudentFilter = "all";
    expandedStudentKey = null;
    renderFlippedClassroomUI();
    setTimeout(() => {
      document.getElementById("fc-asg-detail-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  };

  window.setAsgStudentFilter = function (filter) {
    asgStudentFilter = filter;
    renderFlippedClassroomUI();
  };

  window.toggleStudentLearningDetail = function (asgId, stuId) {
    const key = `${asgId}::${stuId}`;
    expandedStudentKey = expandedStudentKey === key ? null : key;
    renderFlippedClassroomUI();
  };

  window.copyZaloReminderMessage = function (clsId, asgId, btnEl) {
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    const asg = (cls.assignments || []).find((a) => a.id === asgId) || (cls.assignments || []).find((a) => a.isActive) || (cls.assignments || [])[0];
    if (!asg) return;
    const msg = buildZaloReminderMessage(cls, asg);
    copyTextToClipboard(msg, btnEl, "✅ Đã chép Tin nhắn nhắc Zalo!", "Sao chép Tin nhắn nhắc nhở dán vào nhóm Zalo lớp:");
  };

  window.copyMissingStudentsList = function (clsId, asgId, btnEl) {
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    const asg = (cls.assignments || []).find((a) => a.id === asgId) || (cls.assignments || []).find((a) => a.isActive) || (cls.assignments || [])[0];
    if (!asg) return;
    const txt = buildMissingStudentsPlainList(cls, asg);
    copyTextToClipboard(txt, btnEl, "✅ Đã chép DS chưa học!", "Sao chép danh sách học sinh chưa học:");
  };

  window.showZaloLinkForAssignment = function (clsId, asgId) {
    selectedShareAsgId = asgId;
    justAssignedBannerMsg = "";
    renderFlippedClassroomUI();
    setTimeout(() => {
      const box = document.getElementById("fc-zalo-share-box");
      if (box) box.scrollIntoView({ behavior: "smooth", block: "nearest" });
      const inp = document.getElementById("fc-zalo-url-input");
      if (inp) inp.select();
    }, 60);
  };

  window.copyZaloAssignmentLink = function (clsId, asgId, btnEl) {
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    const asg = (cls.assignments || []).find((a) => a.id === asgId) || (cls.assignments || []).find((a) => a.isActive) || (cls.assignments || [])[0];
    if (!asg) return;
    const url = buildZaloAssignmentLink(cls, asg);
    copyTextToClipboard(url, btnEl, "✅ Đã chép Link Zalo!", "Sao chép Link gửi nhóm Zalo lớp:");
  };

  window.copyZaloAssignmentMessage = function (clsId, asgId, btnEl) {
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    const asg = (cls.assignments || []).find((a) => a.id === asgId) || (cls.assignments || []).find((a) => a.isActive) || (cls.assignments || [])[0];
    if (!asg) return;
    const msg = buildZaloAssignmentMessage(cls, asg);
    copyTextToClipboard(msg, btnEl, "✅ Đã chép Tin nhắn Zalo!", "Sao chép Tin nhắn mẫu dán vào nhóm Zalo lớp:");
  };

  window.toggleZaloAssignmentQR = function (clsId, asgId) {
    const wrap = document.getElementById("fc-zalo-qr-wrap");
    const box = document.getElementById("fc-zalo-qr-canvas");
    if (!wrap || !box) return;
    const willOpen = wrap.classList.contains("hidden");
    wrap.classList.toggle("hidden");
    if (!willOpen) return;

    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    const asg = (cls.assignments || []).find((a) => a.id === asgId) || (cls.assignments || []).find((a) => a.isActive);
    if (!asg) return;
    const url = buildZaloAssignmentLink(cls, asg);
    box.innerHTML = "";
    if (typeof window.QRCode === "function") {
      try {
        new window.QRCode(box, {
          text: url,
          width: 184,
          height: 184,
          colorDark: "#0c4a6e",
          colorLight: "#ffffff",
          correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.L : 1
        });
      } catch (e) {
        // Nếu URL kèm danh sách quá dài với QR, tự rút gọn không kèm roster riêng cho ảnh QR
        const shortUrl = `${getShareBaseUrl()}?giao=${toBase64Url(
          JSON.stringify({
            v: 3,
            tp: getAssignmentType(asg),
            he: assignmentHasEssay(asg) ? 1 : 0,
            c: cls.name,
            g: String(cls.grade || "12"),
            sc: cls.school || "THPT Kỳ Anh",
            l: asg.lessonId,
            lt: asg.lessonTitle,
            sd: asg.startDate || "",
            ed: asg.endDate || "",
            dt: asg.dueTime || "",
            d: formatAssignmentSchedule(asg),
            n: asg.note || "",
            a: asg.id
          })
        )}`;
        new window.QRCode(box, {
          text: shortUrl,
          width: 184,
          height: 184,
          colorDark: "#0c4a6e",
          colorLight: "#ffffff",
          correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.L : 1
        });
      }
    } else {
      box.innerHTML = `<div class="p-3 text-xs text-rose-700 font-bold">Chưa tải thư viện QRCode. Thầy/Cô có thể dùng nút Sao chép Link Zalo.</div>`;
    }
  };

  window.downloadZaloAssignmentQR = function (clsName) {
    const box = document.getElementById("fc-zalo-qr-canvas");
    if (!box) return;
    const srcCanvas = box.querySelector("canvas");
    const srcImg = box.querySelector("img");
    const saveFromDrawable = (drawable) => {
      const out = document.createElement("canvas");
      out.width = 360;
      out.height = 420;
      const ctx = out.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(drawable, 40, 24, 280, 280);
      ctx.fillStyle = "#0c4a6e";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`LỚP HỌC ĐẢO NGƯỢC - ${clsName}`, 180, 342);
      ctx.fillStyle = "#334155";
      ctx.font = "14px sans-serif";
      ctx.fillText("Quét mã QR để vào học bài được giao", 180, 372);
      const a = document.createElement("a");
      a.download = `QR_GiaoBai_Lop_${clsName}.png`;
      a.href = out.toDataURL("image/png");
      a.click();
    };
    if (srcCanvas) saveFromDrawable(srcCanvas);
    else if (srcImg && srcImg.src) {
      const img = new Image();
      img.onload = () => saveFromDrawable(img);
      img.src = srcImg.src;
    }
  };

  window.setActiveAssignment = function (clsId, asgId) {
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    (cls.assignments || []).forEach((a) => (a.isActive = a.id === asgId));
    saveDb(db);
    renderFlippedClassroomUI();
  };

  window.deleteAssignment = function (clsId, asgId) {
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    cls.assignments = (cls.assignments || []).filter((a) => a.id !== asgId);
    saveDb(db);
    renderFlippedClassroomUI();
  };

  window.openAssignedLessonDirectly = function (lessonTitle, grade) {
    window.closeFlippedClassroomModal();
    if (typeof window.selectSgkLesson === "function") {
      window.selectSgkLesson(lessonTitle, String(grade));
    }
  };

  window.openAssignedItemDirectly = function (clsId, asgId) {
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    const asg = (cls.assignments || []).find((a) => a.id === asgId);
    if (!asg) return;
    window.closeFlippedClassroomModal();
    const tType = getAssignmentType(asg);
    if ((tType === "practice_exam" || tType === "periodic_exam") && typeof window.launchAssignedExam === "function") {
      window.launchAssignedExam(tType, asg.lessonId, cls.grade, asg.lessonTitle);
    } else if (typeof window.selectSgkLesson === "function") {
      window.selectSgkLesson(asg.lessonTitle, String(cls.grade));
    }
  };

  window.overrideStudentEssayScore = function (clsId, subId, essayKey, btnEl) {
    const container = btnEl ? btnEl.parentElement : null;
    const inp = container ? container.querySelector(".fc-essay-override-inp") : null;
    if (!inp) return;
    const rawVal = parseFloat(inp.value);
    if (isNaN(rawVal)) {
      alert("Vui lòng nhập số điểm hợp lệ!");
      return;
    }

    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    const sub = (cls.submissions || []).find((s) => s.id === subId);
    if (!sub || !Array.isArray(sub.itemResults)) return;

    const targetItem = sub.itemResults.find(
      (it, idx) =>
        it.part === 4 &&
        (String(it.essayId) === String(essayKey) || String(it.questionId) === String(essayKey) || String(idx) === String(essayKey))
    );
    if (!targetItem) return;

    const maxSc = Number(targetItem.maxScore || 1.0);
    const clamped = Math.max(0, Math.min(maxSc, Math.round(rawVal * 4) / 4));
    targetItem.earnedScore = clamped;
    targetItem.isCorrect = clamped >= maxSc * 0.5;
    targetItem.essayFeedback = `[GV đã duyệt điểm: ${clamped.toFixed(2)}/${maxSc.toFixed(2)}đ] ${String(targetItem.essayFeedback || "").replace(/^\[GV đã duyệt điểm:[^\]]+\]\s*/i, "")}`;

    const totalEssay = Number(
      sub.itemResults
        .filter((it) => it.part === 4)
        .reduce((acc, it) => acc + Number(it.earnedScore || 0), 0)
        .toFixed(2)
    );
    const maxEssay = Number(
      sub.itemResults
        .filter((it) => it.part === 4)
        .reduce((acc, it) => acc + Number(it.maxScore || 1), 0)
        .toFixed(2)
    );

    if (!sub.partScores) {
      sub.partScores = { mcq: 0, maxMcq: 3, tf: 0, maxTf: 2, sa: 0, maxSa: 2, essay: totalEssay, maxEssay, hasEssay: true };
    } else {
      sub.partScores.essay = totalEssay;
      sub.partScores.maxEssay = maxEssay || sub.partScores.maxEssay || 3;
      sub.partScores.hasEssay = true;
    }

    const total10 = Math.min(
      10,
      Number(
        (
          Number(sub.partScores.mcq || 0) +
          Number(sub.partScores.tf || 0) +
          Number(sub.partScores.sa || 0) +
          Number(sub.partScores.essay || 0)
        ).toFixed(2)
      )
    );
    const pct = Math.round(total10 * 10);
    sub.finalScore10 = total10;
    sub.overallPercent = pct;
    sub.workPercent = pct;
    sub.rank =
      pct >= 90 ? "XUẤT SẮC" : pct >= 75 ? "TỐT" : pct >= 65 ? "KHÁ" : pct >= 50 ? "TRUNG BÌNH" : "KHÔNG ĐẠT";

    saveDb(db);
    renderFlippedClassroomUI();
  };

  window.importStudentSubmissionCodes = function (clsId) {
    const raw = (document.getElementById("fc-import-sub-codes")?.value || "").trim();
    if (!raw) {
      alert("Vui lòng dán ít nhất 1 mã KNTT_SUB_...!");
      return;
    }
    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;

    let count = 0;
    let lastLessonId = "";
    raw.split(/\s+/).forEach((token) => {
      if (!token.startsWith("KNTT_SUB_")) return;
      try {
        const jsonStr = decodeURIComponent(escape(atob(token.replace("KNTT_SUB_", ""))));
        const payload = JSON.parse(jsonStr);
        const stuId = payload.studentId || generateNextStudentId(cls);
        if (!(cls.students || []).some((s) => s.id.toUpperCase() === stuId.toUpperCase())) {
          cls.students.push({ id: stuId, name: payload.name || "Học sinh", note: "Tự đồng bộ" });
        }
        const idx = (cls.submissions || []).findIndex(
          (s) => s.studentId.toUpperCase() === stuId.toUpperCase() && s.lessonId === payload.lessonId
        );
        const subObj = {
          id: "sub_" + Date.now() + "_" + count,
          submissionType: payload.submissionType || (String(payload.lessonId || "").startsWith("periodic:") ? "periodic_exam" : String(payload.lessonId || "").startsWith("pexam:") ? "practice_exam" : "lesson"),
          studentId: stuId,
          name: payload.name,
          class: cls.name,
          lessonId: payload.lessonId,
          lesson: payload.lesson,
          workPercent: payload.workPercent,
          interactionPercent: payload.interactionPercent,
          finalScore10: payload.finalScore10,
          overallPercent: payload.overallPercent,
          rank: payload.rank,
          partScores: payload.partScores || null,
          durationSeconds: payload.durationSeconds || 0,
          durationFormatted: `${Math.round((payload.durationSeconds || 0) / 60)} phút`,
          interactions: payload.interactions || {},
          itemResults: payload.itemResults || [],
          timestamp: payload.timestamp || new Date().toISOString()
        };
        if (idx >= 0) cls.submissions[idx] = subObj;
        else cls.submissions.push(subObj);
        lastLessonId = payload.lessonId || lastLessonId;
        count++;
      } catch (e) {
        console.warn("Invalid submission code:", e);
      }
    });

    if (lastLessonId) {
      activeReportLessonId = lastLessonId;
      const matchedAsg = (cls.assignments || []).find((a) => a.lessonId === lastLessonId);
      if (matchedAsg) inspectedAsgId = matchedAsg.id;
    }
    saveDb(db);
    alert(`Đã nhập thành công ${count} kết quả nộp bài vào Lớp ${cls.name}!`);
    renderFlippedClassroomUI();
  };

  window.changeFlippedReportLesson = function (lessonId) {
    activeReportLessonId = lessonId;
    renderFlippedClassroomUI();
  };

  window.toggleRemediationSolutions = function () {
    showRemediationSolutions = !showRemediationSolutions;
    renderFlippedClassroomUI();
  };

  window.exportFlippedDatabase = function () {
    const db = loadDb();
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `LopHocDaoNguoc_ThayThuan_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  window.resetFlippedDemoData = function () {
    if (!confirm("Khôi phục dữ liệu mẫu Lớp học đảo ngược (12A1, 11A1, 10A1)?")) return;
    const seed = buildSeedDatabase();
    saveDb(seed);
    renderFlippedClassroomUI();
  };

  // =========================================================================
  // ĐĂNG NHẬP HỌC SINH BẰNG MÃ ĐỊNH DANH & BANNER BÀI ĐƯỢC GIAO
  // =========================================================================
  window.lookupStudentByUniqueId = function () {
    const input = document.getElementById("modal-student-unique-id");
    const status = document.getElementById("modal-student-id-status");
    if (!input) return;
    const code = input.value.trim().toUpperCase();
    if (!code) {
      if (status) status.textContent = "Hãy nhập mã định danh do Thầy/Cô cấp (ví dụ: 12A1-01).";
      return;
    }

    const db = loadDb();
    for (const cls of db.classes) {
      const stu = (cls.students || []).find((s) => s.id.toUpperCase() === code);
      if (stu) {
        const inpName = document.getElementById("modal-student-name");
        const inpSchool = document.getElementById("modal-student-school");
        const selClass = document.getElementById("modal-student-class");
        if (inpName) inpName.value = stu.name;
        if (inpSchool) inpSchool.value = cls.school || "THPT Kỳ Anh";
        if (selClass) {
          // Add option if custom class name not in default 45
          if (![...selClass.options].some((o) => o.value === cls.name)) {
            const opt = document.createElement("option");
            opt.value = cls.name;
            opt.textContent = `Lớp ${cls.name}`;
            selClass.appendChild(opt);
          }
          selClass.value = cls.name;
        }
        localStorage.setItem("STUDENT_UNIQUE_ID", stu.id);
        const b = window.__APP_BRIDGE__ || {};
        const sInfo = b.getStudentInfo ? b.getStudentInfo() : window.studentInfo;
        if (sInfo) sInfo.studentId = stu.id;

        const activeAsg = (cls.assignments || []).find((a) => a.isActive) || (cls.assignments || [])[0];
        if (status) {
          status.innerHTML = `<span class="text-emerald-700 font-bold">✓ Xin chào ${esc(stu.name)} (${esc(cls.name)})!${activeAsg ? ` Bài được giao: <u>${esc(activeAsg.lessonTitle)}</u>` : ""}</span>`;
        }
        return;
      }
    }
    if (status) status.innerHTML = `<span class="text-rose-600 font-bold">Không tìm thấy mã "${esc(code)}". Em có thể nhập Họ tên thủ công bên dưới.</span>`;
  };

  window.getActiveFlippedAssignmentBannerHTML = function (currentLesson) {
    const db = loadDb();
    const stuId = localStorage.getItem("STUDENT_UNIQUE_ID") || "";
    const b = window.__APP_BRIDGE__ || {};
    const sInfo = b.getStudentInfo ? b.getStudentInfo() : window.studentInfo || {};
    const clsName = sInfo.class || "";

    const cls = db.classes.find(
      (c) =>
        (stuId && (c.students || []).some((s) => s.id.toUpperCase() === stuId.toUpperCase())) ||
        c.name.toLowerCase() === clsName.toLowerCase()
    );
    if (!cls) return "";
    const activeAsg = (cls.assignments || []).find((a) => a.isActive);
    if (!activeAsg) return "";

    const isViewingAssigned =
      currentLesson &&
      (currentLesson.id === activeAsg.lessonId ||
        currentLesson.assignedTargetId === activeAsg.lessonId ||
        currentLesson.lessonTitle === activeAsg.lessonTitle);
    const typeMeta = getAssignmentTypeMeta(activeAsg);
    const isEx = isExamAssignment(activeAsg);
    return `
      <div class="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-amber-100 via-yellow-50 to-orange-50 border-2 border-amber-400 flex flex-wrap items-center justify-between gap-2 shadow-xs not-prose">
        <div class="text-xs sm:text-sm text-amber-950">
          <span class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px] mr-1.5 uppercase">Lớp học đảo ngược • ${esc(cls.name)}</span>
          <span class="px-2 py-0.5 rounded border text-[10px] font-black mr-1.5 ${typeMeta.cls}">${typeMeta.shortBadge}</span>
          <strong>${isEx ? "Đề Thầy giao:" : "Bài Thầy giao:"}</strong> ${esc(activeAsg.lessonTitle)}
          <span class="text-xs text-slate-700 block sm:inline sm:ml-2">(📅 ${esc(formatAssignmentSchedule(activeAsg))})</span>
        </div>
        ${
          !isViewingAssigned
            ? `<button type="button" onclick="window.openAssignedItemDirectly('${cls.id}', '${activeAsg.id}')"
                class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer shadow-sm">
                ${isEx ? "Vào làm đề được giao →" : "Vào học bài được giao →"}
              </button>`
            : `<span class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold">✓ ${isEx ? "Đang làm đề được giao" : "Đang học bài được giao"}</span>`
        }
      </div>
    `;
  };

  function injectStudentIdLookupBox() {
    const form = document.getElementById("form-student-info");
    if (!form || document.getElementById("modal-student-unique-id")) return;
    const box = document.createElement("div");
    box.className = "p-3 bg-indigo-50/80 border border-indigo-200 rounded-2xl space-y-2";
    box.innerHTML = `
      <label class="block text-xs font-black text-indigo-950">
        <i class="fa-solid fa-id-badge text-indigo-600 mr-1"></i>Mã định danh HS trong lớp (nếu Thầy/Cô đã cấp):
      </label>
      <div class="flex gap-1.5">
        <input type="text" id="modal-student-unique-id" placeholder="Ví dụ: 12A1-01" value="${esc(localStorage.getItem("STUDENT_UNIQUE_ID") || "")}"
          class="flex-1 px-3 py-2 rounded-xl border border-indigo-300 bg-white font-mono font-bold text-xs uppercase" />
        <button type="button" onclick="window.lookupStudentByUniqueId()" class="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs cursor-pointer shrink-0">
          Tra cứu
        </button>
      </div>
      <div id="modal-student-id-status" class="text-[11px] text-slate-600">Hoặc nhập Họ tên và Lớp trực tiếp bên dưới.</div>
    `;
    form.insertBefore(box, form.firstChild);
  }

  // =========================================================================
  // LUỒNG HỌC SINH MỞ LINK GIAO BÀI TỪ ZALO (?giao=...) -> CHECK-IN 1 CHẠM
  // =========================================================================
  let pendingZaloAssignment = null;

  function syncIncomingAssignmentToLocalDb(info) {
    const db = loadDb();
    let cls = db.classes.find((c) => c.name.toLowerCase() === info.className.toLowerCase());
    if (!cls) {
      cls = {
        id: "cls_" + Date.now(),
        name: info.className,
        grade: info.grade,
        school: info.school,
        createdAt: new Date().toISOString(),
        students: [],
        assignments: [],
        submissions: []
      };
      db.classes.unshift(cls);
    } else {
      cls.grade = info.grade || cls.grade;
      cls.school = info.school || cls.school;
    }

    // Đồng bộ danh sách học sinh từ link của Thầy/Cô (không làm mất dữ liệu bài nộp cục bộ)
    if (info.roster && info.roster.length > 0) {
      const existingById = new Map((cls.students || []).map((s) => [s.id.toUpperCase(), s]));
      info.roster.forEach((st) => {
        const key = st.id.toUpperCase();
        if (!existingById.has(key)) {
          cls.students.push({ id: st.id, name: st.name, note: "", createdAt: new Date().toISOString() });
          existingById.set(key, st);
        } else if (st.name) {
          existingById.get(key).name = st.name;
        }
      });
    }

    (cls.assignments || []).forEach((a) => (a.isActive = false));
    const existingAsg = (cls.assignments || []).find((a) => a.lessonId === info.lessonId);
    if (existingAsg) {
      existingAsg.type = info.type || getAssignmentType(info);
      existingAsg.hasEssay = Boolean(info.hasEssay);
      existingAsg.lessonTitle = info.lessonTitle;
      existingAsg.startDate = info.startDate || existingAsg.startDate || "";
      existingAsg.endDate = info.endDate || existingAsg.endDate || "";
      existingAsg.dueTime = info.dueTime || existingAsg.dueTime || "";
      existingAsg.dueDate = formatAssignmentSchedule(info);
      existingAsg.note = info.note;
      existingAsg.isActive = true;
    } else {
      cls.assignments.unshift({
        id: info.assignmentId,
        type: info.type || getAssignmentType(info),
        hasEssay: Boolean(info.hasEssay),
        lessonId: info.lessonId,
        lessonTitle: info.lessonTitle,
        grade: info.grade,
        startDate: info.startDate || "",
        endDate: info.endDate || "",
        dueTime: info.dueTime || "",
        dueDate: formatAssignmentSchedule(info),
        note: info.note,
        assignedAt: new Date().toISOString(),
        isActive: true
      });
    }
    saveDb(db);
    return cls;
  }

  function renderZaloRosterRows(roster, selectedId, filterText) {
    const q = stripDiacritics((filterText || "").trim());
    const filtered = (roster || []).filter((st) => {
      if (!q) return true;
      return stripDiacritics(`${st.id} ${st.name}`).includes(q);
    });
    if (filtered.length === 0) {
      return `<div class="p-3 text-center text-xs text-slate-500">Không tìm thấy tên trùng khớp. Em có thể nhập trực tiếp Họ tên bên dưới.</div>`;
    }
    return filtered
      .map((st) => {
        const isSel = selectedId && st.id.toUpperCase() === selectedId.toUpperCase();
        return `
          <button type="button" onclick="window.pickZaloRosterStudent('${esc(st.id).replace(/'/g, "\\'")}', '${esc(st.name).replace(/'/g, "\\'")}')"
            class="w-full text-left px-3 py-2 rounded-xl border-2 transition flex items-center justify-between gap-2 cursor-pointer ${
              isSel
                ? "border-emerald-500 bg-emerald-50 text-emerald-950 font-black shadow-xs"
                : "border-slate-200 bg-white hover:border-sky-400 hover:bg-sky-50/50 text-slate-800 font-semibold"
            }">
            <div class="flex items-center gap-2 min-w-0">
              <span class="px-2 py-0.5 rounded-md font-mono text-xs font-black shrink-0 ${isSel ? "bg-emerald-600 text-white" : "bg-indigo-100 text-indigo-900"}">${esc(st.id)}</span>
              <span class="text-sm truncate">${esc(st.name)}</span>
            </div>
            <span class="text-xs shrink-0 ${isSel ? "text-emerald-700 font-black" : "text-slate-400"}">${isSel ? "✓ Đã chọn" : "Chọn"}</span>
          </button>
        `;
      })
      .join("");
  }

  window.filterZaloRosterList = function () {
    if (!pendingZaloAssignment) return;
    const inp = document.getElementById("zalo-stu-filter");
    const listBox = document.getElementById("zalo-roster-list");
    const curId = document.getElementById("zalo-stu-id")?.value || "";
    if (listBox) {
      listBox.innerHTML = renderZaloRosterRows(pendingZaloAssignment.roster, curId, inp ? inp.value : "");
    }
  };

  window.pickZaloRosterStudent = function (stuId, stuName) {
    const idInp = document.getElementById("zalo-stu-id");
    const nameInp = document.getElementById("zalo-stu-name");
    if (idInp) idInp.value = stuId;
    if (nameInp) nameInp.value = stuName;
    window.filterZaloRosterList();
  };

  window.confirmZaloAssignmentCheckin = function () {
    if (!pendingZaloAssignment) return;
    const info = pendingZaloAssignment;
    const stuId = (document.getElementById("zalo-stu-id")?.value || "").trim().toUpperCase();
    const stuName = (document.getElementById("zalo-stu-name")?.value || "").trim();
    if (!stuName) {
      alert("Em hãy chọn tên mình trong danh sách hoặc nhập Họ và tên để bắt đầu học nhé!");
      document.getElementById("zalo-stu-name")?.focus();
      return;
    }

    const finalId = stuId || `${info.className.toUpperCase()}-HS`;
    // Đảm bảo HS mới tự nhập cũng có trong danh sách lớp cục bộ
    const db = loadDb();
    const cls = db.classes.find((c) => c.name.toLowerCase() === info.className.toLowerCase());
    if (cls && !(cls.students || []).some((s) => s.id.toUpperCase() === finalId)) {
      cls.students.push({ id: finalId, name: stuName, note: "Vào qua link Zalo", createdAt: new Date().toISOString() });
      saveDb(db);
    }

    localStorage.setItem("auth_verified", "true");
    localStorage.setItem("THUAN_AUTH_MODE", "vip");
    localStorage.setItem("THUAN_AUTH_VALUE", "HOANGGIA2026");
    localStorage.setItem("student_name", stuName);
    localStorage.setItem("STUDENT_NAME", stuName);
    localStorage.setItem("student_school", info.school);
    localStorage.setItem("STUDENT_SCHOOL", info.school);
    localStorage.setItem("student_class", info.className);
    localStorage.setItem("STUDENT_CLASS", info.className);
    localStorage.setItem("STUDENT_UNIQUE_ID", finalId);
    localStorage.setItem("student_info_registered", "true");

    const b = window.__APP_BRIDGE__ || {};
    const sInfo = b.getStudentInfo ? b.getStudentInfo() : window.studentInfo;
    if (sInfo) {
      sInfo.name = stuName;
      sInfo.school = info.school;
      sInfo.class = info.className;
      sInfo.grade = `Lớp ${info.grade}`;
      sInfo.lesson = info.lessonTitle;
      sInfo.studentId = finalId;
    }
    if (b.updateStudentDisplayInfo) b.updateStudentDisplayInfo();
    if (b.updateAuthUIBadge) b.updateAuthUIBadge();

    const checkinModal = document.getElementById("modal-zalo-checkin");
    if (checkinModal) {
      checkinModal.classList.add("hidden");
      checkinModal.classList.remove("flex");
      checkinModal.style.display = "none";
    }
    if (typeof window.closeAuthGatekeeperModal === "function") window.closeAuthGatekeeperModal();
    if (typeof window.closeStudentInfoModal === "function") window.closeStudentInfoModal();
    const modalSetup = document.getElementById("modal-setup");
    if (modalSetup) {
      modalSetup.classList.add("hidden");
      modalSetup.style.display = "none";
    }
    document.body.classList.remove("overflow-hidden");

    // Xóa tham số ?giao=... trên thanh địa chỉ sau khi đã nạp xong để tải lại trang không hiện lại hộp thoại
    try {
      if (window.history && window.history.replaceState) {
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    } catch (e) {}

    // Mở thẳng đề thi (Đề ôn tập / Đề Định kỳ) hoặc bài học SGK được giao
    const tType = info.type || getAssignmentType(info);
    if (
      (tType === "practice_exam" || tType === "periodic_exam" || String(info.lessonId).startsWith("pexam:") || String(info.lessonId).startsWith("periodic:")) &&
      typeof window.launchAssignedExam === "function"
    ) {
      window.launchAssignedExam(tType, info.lessonId, String(info.grade), info.lessonTitle);
    } else if (typeof window.selectSgkLesson === "function") {
      window.selectSgkLesson(info.lessonTitle, String(info.grade));
    }
  };

  window.handleIncomingZaloAssignmentLink = function () {
    let rawParam = "";
    try {
      const qs = new URLSearchParams(window.location.search || "");
      rawParam = qs.get("giao") || "";
      if (!rawParam && window.location.hash && window.location.hash.includes("giao=")) {
        const m = window.location.hash.match(/giao=([^&]+)/);
        if (m) rawParam = m[1];
      }
    } catch (e) {
      return false;
    }
    if (!rawParam) return false;

    const info = decodeZaloAssignmentParam(rawParam);
    if (!info) return false;

    // Bỏ qua rào API Key cho học sinh vào từ link giao bài của Thầy/Cô
    localStorage.setItem("auth_verified", "true");
    localStorage.setItem("THUAN_AUTH_MODE", "vip");
    localStorage.setItem("THUAN_AUTH_VALUE", "HOANGGIA2026");

    const syncedCls = syncIncomingAssignmentToLocalDb(info);
    // Dùng danh sách HS đã đồng bộ (ưu tiên từ link + lớp cục bộ)
    info.roster = syncedCls && syncedCls.students && syncedCls.students.length > 0 ? syncedCls.students : info.roster;
    pendingZaloAssignment = info;

    if (typeof window.closeAuthGatekeeperModal === "function") window.closeAuthGatekeeperModal();
    if (typeof window.closeStudentInfoModal === "function") window.closeStudentInfoModal();

    // Tự động chọn sẵn nếu máy HS đã từng lưu mã định danh thuộc lớp này
    const savedId = (localStorage.getItem("STUDENT_UNIQUE_ID") || "").trim().toUpperCase();
    const savedName = (localStorage.getItem("student_name") || localStorage.getItem("STUDENT_NAME") || "").trim();
    const matchedStu = savedId ? (info.roster || []).find((s) => s.id.toUpperCase() === savedId) : null;
    const initId = matchedStu ? matchedStu.id : savedId;
    const initName = matchedStu ? matchedStu.name : savedName;

    let modal = document.getElementById("modal-zalo-checkin");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "modal-zalo-checkin";
      modal.className = "fixed inset-0 z-[100080] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-3 sm:p-5 font-serif";
      document.body.appendChild(modal);
    }
    modal.style.zIndex = "100080";
    modal.style.display = "flex";
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    document.body.classList.add("overflow-hidden");

    const hasRoster = info.roster && info.roster.length > 0;
    const typeMeta = getAssignmentTypeMeta(info);
    const isEx = isExamAssignment(info);
    modal.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl border-2 border-sky-400 max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div class="bg-gradient-to-r from-sky-700 via-indigo-800 to-indigo-950 text-white p-4 sm:p-5 shrink-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black uppercase">LỚP HỌC ĐẢO NGƯỢC • LỚP ${esc(info.className)}</span>
            <span class="px-2.5 py-0.5 rounded-full border text-[10px] font-black ${typeMeta.cls}">${typeMeta.badge}</span>
            <span class="text-xs text-sky-200 font-semibold">${esc(info.school)} • Toán ${esc(info.grade)} KNTT</span>
          </div>
          <h3 class="text-base sm:text-xl font-black mt-1.5 leading-snug">${isEx ? "📝" : "📚"} ${esc(info.lessonTitle)}</h3>
          <div class="mt-2 p-2.5 rounded-xl bg-white/10 border border-white/20 text-xs space-y-1">
            <div>📅 <strong>Thời gian thực hiện:</strong> ${esc(formatAssignmentSchedule(info))}</div>
            ${info.note ? `<div>📝 <strong>Dặn dò của Thầy/Cô:</strong> ${esc(info.note)}</div>` : ""}
          </div>
        </div>

        <div class="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1 bg-slate-50">
          ${
            hasRoster
              ? `
            <div class="space-y-2">
              <label class="block text-xs sm:text-sm font-black text-indigo-950">
                1. Chạm chọn đúng tên của em trong danh sách Lớp ${esc(info.className)} (${info.roster.length} HS):
              </label>
              <input type="text" id="zalo-stu-filter" oninput="window.filterZaloRosterList()" placeholder="🔍 Gõ nhanh tên hoặc số thứ tự (vd: Minh Anh hoặc 01)..."
                class="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" />
              <div id="zalo-roster-list" class="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                ${renderZaloRosterRows(info.roster, initId, "")}
              </div>
            </div>
          `
              : ""
          }

          <div class="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2">
            <div class="text-xs font-black text-slate-700">${hasRoster ? "2. Xác nhận thông tin học sinh (tự điền khi em chọn tên ở trên):" : "Nhập Mã định danh và Họ tên của em:"}</div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label class="block text-[11px] font-bold text-slate-500 mb-0.5">Mã định danh:</label>
                <input type="text" id="zalo-stu-id" value="${esc(initId)}" placeholder="${esc(info.className)}-01"
                  class="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold text-xs uppercase bg-slate-50" />
              </div>
              <div class="sm:col-span-2">
                <label class="block text-[11px] font-bold text-slate-500 mb-0.5">Họ và tên học sinh (*):</label>
                <input type="text" id="zalo-stu-name" value="${esc(initName)}" placeholder="Nhập đầy đủ Họ và tên"
                  class="w-full px-3 py-2 rounded-xl border border-indigo-300 font-bold text-sm bg-white" />
              </div>
            </div>
          </div>
        </div>

        <div class="p-4 bg-white border-t border-slate-200 shrink-0">
          <button type="button" onclick="window.confirmZaloAssignmentCheckin()"
            class="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm sm:text-base shadow-lg cursor-pointer transition active:scale-95">
            ${isEx ? "🚀 Bắt đầu làm đề & chấm điểm tự động ngay" : "🚀 Bắt đầu học bài được giao ngay"}
          </button>
        </div>
      </div>
    `;
    return true;
  };

  window.initFlippedClassroom = function () {
    loadDb();
    injectStudentIdLookupBox();
  };
})();
