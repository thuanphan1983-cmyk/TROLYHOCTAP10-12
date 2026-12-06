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
              dueDate: "07:00 ngày mai",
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
              dueDate: "07:00 ngày mai",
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
              dueDate: "07:00 ngày mai",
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

  let activeInnerTab = "students"; // 'students' | 'assign' | 'report' | 'remediate'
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
      durationSeconds: record.durationSeconds || 0,
      durationFormatted: record.durationFormatted || "0 giây",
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
                  ? `Bài giao hiện tại: <strong class="text-indigo-900">${esc(activeAsg.lessonTitle)}</strong> (Hạn: ${esc(activeAsg.dueDate || "Trước giờ lên lớp")})`
                  : "Chưa giao bài học nào cho lớp này."
              }
            </p>
          </div>
          <button type="button" onclick="window.deleteFlippedClass('${selCls.id}')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer">
            <i class="fa-solid fa-trash mr-1"></i>Xóa lớp
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
          ${[
            { k: "students", icon: "fa-users", label: "1. Danh sách & Mã định danh HS" },
            { k: "assign", icon: "fa-paper-plane", label: "2. Giao bài trước giờ lên lớp" },
            { k: "report", icon: "fa-chart-column", label: "3. Báo cáo Hoàn thành & Lỗi sai" },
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

  function renderAssignTab(cls) {
    const lessons = getCurriculumLessonsByGrade(cls.grade);
    const asgList = (cls.assignments || [])
      .map(
        (a) => `
      <div class="p-3.5 rounded-xl border-2 ${a.isActive ? "border-indigo-500 bg-indigo-50/50" : "border-slate-200 bg-white"} flex flex-wrap items-center justify-between gap-2">
        <div>
          <div class="flex items-center gap-2">
            ${a.isActive ? `<span class="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">ĐANG GIAO CHÍNH</span>` : ""}
            <span class="font-black text-sm text-indigo-950">${esc(a.lessonTitle)}</span>
          </div>
          <div class="text-xs text-slate-600 mt-1">Hạn hoàn thành: <strong>${esc(a.dueDate || "Trước giờ lên lớp")}</strong> • Dặn dò: ${esc(a.note || "Không có")}</div>
        </div>
        <div class="flex items-center gap-1.5">
          ${!a.isActive ? `<button type="button" onclick="window.setActiveAssignment('${cls.id}', '${a.id}')" class="px-3 py-1.5 rounded-lg bg-indigo-100 text-indigo-800 text-xs font-bold cursor-pointer">Đặt làm bài chính</button>` : ""}
          <button type="button" onclick="window.openAssignedLessonDirectly('${esc(a.lessonTitle)}', '${cls.grade}')" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">Mở bài học</button>
          <button type="button" onclick="window.deleteAssignment('${cls.id}', '${a.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer">Xóa</button>
        </div>
      </div>
    `
      )
      .join("");

    return `
      <div class="space-y-4">
        <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs">
          <h5 class="font-black text-sm sm:text-base text-indigo-950"><i class="fa-solid fa-paper-plane text-indigo-600 mr-1.5"></i>Giao bài học trước giờ lên lớp cho Lớp ${esc(cls.name)} (Khối ${cls.grade})</h5>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs sm:text-sm">
            <div class="sm:col-span-2">
              <label class="block font-bold text-slate-700 mb-1">Chọn bài học SGK KNTT:</label>
              <select id="fc-assign-lesson" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white">
                ${lessons.map((l) => `<option value="${l.id}">${esc(l.lessonTitle)}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Hạn nộp (trước tiết học):</label>
              <input type="text" id="fc-assign-due" value="07:00 sáng ngày mai" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-semibold" />
            </div>
          </div>
          <div class="text-xs sm:text-sm">
            <label class="block font-bold text-slate-700 mb-1">Hướng dẫn / Ghi chú của Giáo viên:</label>
            <input type="text" id="fc-assign-note" value="Học tuần tự từng mục (a)-(e), xem 5 FAQ nếu chưa rõ và hoàn thành Bài kiểm tra ngắn chốt bài!" class="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <button type="button" onclick="window.assignLessonToClass('${cls.id}')" class="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm shadow cursor-pointer">
            ✅ Giao bài học này cho Lớp ${esc(cls.name)}
          </button>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 shadow-xs">
          <h5 class="font-black text-sm text-slate-900">📚 Các bài học đã giao (${(cls.assignments || []).length})</h5>
          ${asgList || `<p class="text-xs text-slate-400">Chưa có bài học nào được giao.</p>`}
        </div>

        <div class="bg-sky-50 rounded-2xl border border-sky-200 p-4 space-y-2.5 shadow-xs">
          <h5 class="font-black text-sm text-sky-950"><i class="fa-solid fa-qrcode text-sky-600 mr-1.5"></i>Nhập Mã Nộp Bài từ Học sinh (đồng bộ kết quả từ điện thoại HS)</h5>
          <p class="text-xs text-sky-900">Học sinh học ở nhà bấm <strong>"Sao chép Mã Nộp Bài"</strong> trên Phiếu đánh giá gửi cho thầy/cô. Dán 1 hoặc nhiều mã (mỗi mã 1 dòng) vào đây để cập nhật ngay vào báo cáo lớp:</p>
          <textarea id="fc-import-sub-codes" rows="2" placeholder="Dán mã KNTT_SUB_... vào đây" class="w-full px-3 py-2 rounded-xl border border-sky-300 bg-white text-xs font-mono"></textarea>
          <button type="button" onclick="window.importStudentSubmissionCodes('${cls.id}')" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs cursor-pointer">Nhập kết quả HS vào lớp</button>
        </div>
      </div>
    `;
  }

  function renderReportTab(cls, rpt) {
    const weakestSec = rpt.sectionStats[0];
    const weakestForm = rpt.formStats[0];

    const asgOptions = (cls.assignments || [])
      .map((a) => `<option value="${a.lessonId}" ${a.lessonId === rpt.targetLessonId ? "selected" : ""}>${esc(a.lessonTitle)}</option>`)
      .join("");

    return `
      <div class="space-y-4">
        <div class="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div class="flex items-center gap-2 text-xs sm:text-sm">
            <span class="font-black text-indigo-950">Bài học thống kê:</span>
            <select onchange="window.changeFlippedReportLesson(this.value)" class="px-3 py-1.5 rounded-xl border border-slate-300 font-bold bg-white">
              ${asgOptions || `<option value="">Tất cả bài học</option>`}
            </select>
          </div>
          <button type="button" onclick="window.switchFlippedTab('remediate')" class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shadow-xs">
            🎯 Mở Phiếu Chữa Phần Yếu & Bài Tập Bổ Sung →
          </button>
        </div>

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

        <!-- HS chưa làm / dưới chuẩn -->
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

  window.assignLessonToClass = function (clsId) {
    const sel = document.getElementById("fc-assign-lesson");
    const due = (document.getElementById("fc-assign-due")?.value || "").trim();
    const note = (document.getElementById("fc-assign-note")?.value || "").trim();
    if (!sel) return;
    const lessonId = sel.value;
    const lessonTitle = sel.options[sel.selectedIndex]?.text || lessonId;

    const db = loadDb();
    const cls = db.classes.find((c) => c.id === clsId);
    if (!cls) return;
    (cls.assignments || []).forEach((a) => (a.isActive = false));
    const existing = (cls.assignments || []).find((a) => a.lessonId === lessonId);
    if (existing) {
      existing.dueDate = due;
      existing.note = note;
      existing.isActive = true;
      existing.assignedAt = new Date().toISOString();
    } else {
      cls.assignments.unshift({
        id: "asg_" + Date.now(),
        lessonId,
        lessonTitle,
        grade: cls.grade,
        dueDate: due,
        note,
        assignedAt: new Date().toISOString(),
        isActive: true
      });
    }
    activeReportLessonId = lessonId;
    saveDb(db);
    alert(`Đã giao bài "${lessonTitle}" cho Lớp ${cls.name} thành công!`);
    renderFlippedClassroomUI();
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
          durationSeconds: payload.durationSeconds || 0,
          durationFormatted: `${Math.round((payload.durationSeconds || 0) / 60)} phút`,
          interactions: payload.interactions || {},
          itemResults: payload.itemResults || [],
          timestamp: payload.timestamp || new Date().toISOString()
        };
        if (idx >= 0) cls.submissions[idx] = subObj;
        else cls.submissions.push(subObj);
        count++;
      } catch (e) {
        console.warn("Invalid submission code:", e);
      }
    });

    saveDb(db);
    alert(`Đã nhập thành công ${count} kết quả nộp bài vào Lớp ${cls.name}!`);
    activeInnerTab = "report";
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

    const isViewingAssigned = currentLesson && (currentLesson.id === activeAsg.lessonId || currentLesson.lessonTitle === activeAsg.lessonTitle);
    return `
      <div class="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-amber-100 via-yellow-50 to-orange-50 border-2 border-amber-400 flex flex-wrap items-center justify-between gap-2 shadow-xs not-prose">
        <div class="text-xs sm:text-sm text-amber-950">
          <span class="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px] mr-1.5 uppercase">Lớp học đảo ngược • ${esc(cls.name)}</span>
          <strong>Bài Thầy giao trước giờ lên lớp:</strong> ${esc(activeAsg.lessonTitle)}
          <span class="text-xs text-slate-700 block sm:inline sm:ml-2">(Hạn: ${esc(activeAsg.dueDate || "Trước giờ lên lớp")})</span>
        </div>
        ${
          !isViewingAssigned
            ? `<button type="button" onclick="window.selectSgkLesson('${esc(activeAsg.lessonTitle).replace(/'/g, "\\'")}', '${cls.grade}')"
                class="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs cursor-pointer shadow-sm">
                Vào học bài được giao →
              </button>`
            : `<span class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold">✓ Đang học bài được giao</span>`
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

  window.initFlippedClassroom = function () {
    loadDb();
    injectStudentIdLookupBox();
  };
})();
