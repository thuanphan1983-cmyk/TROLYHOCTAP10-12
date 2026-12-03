/**
 * MODULE DỮ LIỆU BÀI GIẢNG BẢNG XANH TƯƠNG TÁC THÔNG MINH
 * Môn: Toán 12 - Bộ sách Kết nối tri thức với cuộc sống (SGK GDPT 2018)
 * Bài 1: Tính đơn điệu và cực trị của hàm số (Mục 1 & Mục 2)
 *
 * Cấu trúc chuẩn hóa giúp dễ dàng nhân bản cho mọi bài học Toán 10 - 11 - 12:
 * {
 *   lessonKey, grade, chapter, lessonNumber, lessonTitle,
 *   sections: [
 *     {
 *       sectionId, sectionNumber, sectionTitle, durationLabel,
 *       stickyNote: { title, items: [...] },
 *       lectureSteps: [ { id, kind, badge, title, lines: [...], voiceText } ],
 *       askPrompt: { bubbleText, voiceText, suggestedQuestions: [{ q, aHtml, aVoice }] },
 *       quizQuestions: [ { id, questionHtml, voiceQuestion, options: [{ label, html }], correct, hint1Html, hint1Voice, hint2Html, hint2Voice, explanationHtml, explanationVoice } ]
 *     }
 *   ]
 * }
 */

(function (root, factory) {
  const data = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = data;
  }
  if (root) {
    root.INTERACTIVE_CHALKBOARD_LESSONS = root.INTERACTIVE_CHALKBOARD_LESSONS || {};
    root.INTERACTIVE_CHALKBOARD_LESSONS[data.lessonKey] = data;
    root.INTERACTIVE_CHALKBOARD_LESSONS['bai1'] = data;
    root.INTERACTIVE_CHALKBOARD_LESSONS['muc1'] = data;
    root.INTERACTIVE_CHALKBOARD_LESSONS['muc2'] = data;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  const toan12Bai1 = {
    lessonKey: 'toan12_bai1',
    grade: 12,
    chapter: 1,
    lessonNumber: 1,
    lessonTitle: 'Bài 1: Tính đơn điệu và cực trị của hàm số',
    textbook: 'Kết nối tri thức với cuộc sống',
    sections: [
      // =========================================================================
      // MỤC 1: TÍNH ĐƠN ĐIỆU CỦA HÀM SỐ
      // =========================================================================
      {
        sectionId: 'muc1',
        sectionNumber: 1,
        sectionTitle: 'Mục 1: Tính đơn điệu của hàm số',
        shortTitle: 'Tính đơn điệu của hàm số',
        stickyNote: {
          title: '📌 Kiến thức ghi nhớ trọng tâm Mục 1: Tính đơn điệu của hàm số',
          lines: [
            '<div class="space-y-1"><span class="chalk-yellow">1. Định nghĩa &amp; Hình ảnh đồ thị:</span> Trên khoảng $K$, hàm số <b>đồng biến</b> thì đồ thị <span style="color:#86efac; font-weight:700;">đi lên $\\nearrow$</span> từ trái sang phải ($x_1 < x_2 \\Rightarrow f(x_1) < f(x_2)$); hàm số <b>nghịch biến</b> thì đồ thị <span style="color:#fda4af; font-weight:700;">đi xuống $\\searrow$</span> từ trái sang phải ($x_1 < x_2 \\Rightarrow f(x_1) > f(x_2)$).</div>',
            '<div class="space-y-0.5"><span class="chalk-yellow">2. Điều kiện đủ theo đạo hàm:</span> Giả sử hàm số $y = f(x)$ có đạo hàm trên khoảng $K$:<br/>• Nếu $f\'(x) > 0, \\; \\forall x \\in K$ thì hàm số <b>đồng biến</b> trên $K$.<br/>• Nếu $f\'(x) < 0, \\; \\forall x \\in K$ thì hàm số <b>nghịch biến</b> trên $K$.</div>',
            '<div class="space-y-0.5"><span class="chalk-yellow">3. Trường hợp mở rộng ($f\'(x) \\ge 0$ hoặc $f\'(x) \\le 0$):</span> Nếu $f\'(x) \\ge 0$ (hoặc $f\'(x) \\le 0$) với mọi $x \\in K$ và $f\'(x) = 0$ chỉ tại <b>một số hữu hạn điểm</b> thì hàm số vẫn đồng biến (hoặc nghịch biến) trên $K$. <i>(Ví dụ: $y = x^3$ có $y\' = 3x^2 \\ge 0$ nên đồng biến trên toàn bộ $\\mathbb{R}$).</i></div>',
            '<div class="space-y-0.5"><span class="chalk-yellow">4. Quy trình 4 bước xét tính đơn điệu &amp; Lỗi sai cần tránh:</span><br/>• <i>Bước 1:</i> Tìm tập xác định $D$ (đặc biệt lưu ý điều kiện mẫu khác $0$ với hàm phân thức).<br/>• <i>Bước 2:</i> Tính đạo hàm $y\'$, tìm các điểm tại đó $y\' = 0$ hoặc $y\'$ không xác định.<br/>• <i>Bước 3:</i> Lập bảng biến thiên (xét dấu $y\'$ và chiều biến thiên của $y$).<br/>• <i>Bước 4:</i> Kết luận các khoảng đồng biến, nghịch biến. <span style="color:#fda4af; font-weight:700;">Lưu ý sống còn:</span> Phải kết luận tách rời từng khoảng bằng chữ <b>"và"</b> hoặc dấu <b>";"</b>, tuyệt đối <b>không dùng ký hiệu hợp ($\\cup$)</b> giữa các khoảng đơn điệu.</div>'
          ]
        },
        lectureSteps: [
          {
            id: 'm1_lythuyet_1',
            kind: 'theory',
            navLabel: 'Lý thuyết 1',
            badge: 'GIAI ĐOẠN 1 • LÝ THUYẾT',
            titleHtml: '<span class="chalk-yellow-title">Định nghĩa: Tính đơn điệu của hàm số trên $K$</span>',
            lines: [
              'Cho hàm số $y = f(x)$ xác định trên $K$ ($K$ là khoảng, đoạn hoặc nửa khoảng):',
              '• <span class="chalk-yellow">Hàm số đồng biến (tăng)</span> trên $K$ nếu $\\forall x_1, x_2 \\in K, \\; x_1 < x_2 \\implies f(x_1) < f(x_2)$ <span style="color:#86efac;">(đồ thị đi lên $\\nearrow$ từ trái sang phải)</span>.',
              '• <span class="chalk-yellow">Hàm số nghịch biến (giảm)</span> trên $K$ nếu $\\forall x_1, x_2 \\in K, \\; x_1 < x_2 \\implies f(x_1) > f(x_2)$ <span style="color:#fda4af;">(đồ thị đi xuống $\\searrow$ từ trái sang phải)</span>.',
              '<div class="chalk-conclusion">Nhận xét: Hàm số đồng biến hoặc nghịch biến trên $K$ được gọi chung là hàm số <b>đơn điệu</b> trên $K$.</div>'
            ],
            lineVoices: [
              'Chào các em! Hôm nay thầy hướng dẫn Bài 1 Toán 12: Tính đơn điệu và cực trị của hàm số. Trước hết ta vào Mục 1: Tính đơn điệu của hàm số. Định nghĩa: Cho hàm số y bằng f x xác định trên K, trong đó K là khoảng, đoạn hoặc nửa khoảng.',
              'Hàm số đồng biến trên K nếu với mọi x 1 nhỏ hơn x 2 thuộc K suy ra f x 1 nhỏ hơn f x 2, khi đó đồ thị đi lên từ trái sang phải.',
              'Hàm số nghịch biến trên K nếu với mọi x 1 nhỏ hơn x 2 thuộc K suy ra f x 1 lớn hơn f x 2, khi đó đồ thị đi xuống từ trái sang phải.',
              'Nhận xét: Hàm số đồng biến hoặc nghịch biến trên K được gọi chung là hàm số đơn điệu trên K.'
            ],
            voiceText: 'Chào các em! Hôm nay thầy hướng dẫn các em Bài 1 Toán 12: Tính đơn điệu và cực trị của hàm số. Trước hết ta vào Mục 1: Tính đơn điệu của hàm số. Về định nghĩa: Hàm số y bằng f x đồng biến trên khoảng K nếu mọi x 1 nhỏ hơn x 2 thuộc K suy ra f x 1 nhỏ hơn f x 2, đồ thị đi lên từ trái sang phải. Ngược lại, hàm số nghịch biến trên khoảng K nếu x 1 nhỏ hơn x 2 suy ra f x 1 lớn hơn f x 2, đồ thị đi xuống từ trái sang phải. Nhận xét: Hàm số đồng biến hoặc nghịch biến trên K được gọi chung là hàm số đơn điệu trên K.'
          },
          {
            id: 'm1_lythuyet_2',
            kind: 'theory',
            navLabel: 'Lý thuyết 2',
            badge: 'GIAI ĐOẠN 1 • ĐỊNH LÍ & QUY TRÌNH',
            titleHtml: '<span class="chalk-yellow-title">Định lí: Liên hệ giữa đạo hàm $f\'(x)$ và tính đơn điệu</span>',
            lines: [
              'Giả sử hàm số $y = f(x)$ có đạo hàm trên khoảng $K$:',
              '• Nếu $f\'(x) > 0, \\; \\forall x \\in K \\implies f(x)$ đồng biến trên $K$. Nếu $f\'(x) < 0, \\; \\forall x \\in K \\implies f(x)$ nghịch biến trên $K$.',
              '• <span class="chalk-yellow">Định lí mở rộng:</span> Nếu $f\'(x) \\ge 0$ (hoặc $f\'(x) \\le 0$) với mọi $x \\in K$ và dấu bằng chỉ xảy ra tại <b>một số hữu hạn điểm</b> thì $f(x)$ vẫn <b>đồng biến</b> (hoặc <b>nghịch biến</b>) trên $K$.',
              '<div class="chalk-conclusion"><span class="chalk-yellow">Quy trình 4 bước:</span> (1) Tìm TXĐ $D$ $\\to$ (2) Tính $y\'$, giải $y\'=0$ hoặc tìm điểm $y\'$ không xác định $\\to$ (3) Lập Bảng biến thiên $\\to$ (4) Kết luận các khoảng đơn điệu.</div>'
            ],
            lineVoices: [
              'Định lí liên hệ giữa đạo hàm và tính đơn điệu: Giả sử hàm số y bằng f x có đạo hàm trên khoảng K.',
              'Nếu f phẩy x lớn hơn 0 với mọi x thuộc K thì hàm số đồng biến trên K. Nếu f phẩy x nhỏ hơn 0 với mọi x thuộc K thì hàm số nghịch biến trên K.',
              'Định lí mở rộng: Nếu f phẩy x lớn hơn hoặc bằng 0, hoặc nhỏ hơn hoặc bằng 0 với mọi x thuộc K và dấu bằng chỉ xảy ra tại một số hữu hạn điểm thì hàm số vẫn đồng biến hoặc nghịch biến trên K.',
              'Quy trình chuẩn gồm 4 bước: Tìm tập xác định D, tính đạo hàm và giải phương trình đạo hàm bằng 0, lập bảng biến thiên và kết luận các khoảng đơn điệu.'
            ],
            voiceText: 'Để xét tính đơn điệu nhanh bằng công cụ giải tích, ta dùng định lí liên hệ đạo hàm: Nếu f phẩy x lớn hơn 0 trên khoảng K thì hàm số đồng biến; nếu f phẩy x nhỏ hơn 0 thì hàm số nghịch biến. Đặc biệt chú ý định lí mở rộng: Nếu f phẩy x bằng 0 chỉ xảy ra tại hữu hạn điểm rời rạc thì tính đơn điệu trên khoảng K vẫn giữ nguyên. Quy trình chuẩn gồm 4 bước: Tìm tập xác định, tính đạo hàm và giải phương trình đạo hàm bằng 0, lập bảng biến thiên và kết luận.'
          },
          {
            id: 'm1_vd1',
            kind: 'example',
            navLabel: 'Ví dụ 1',
            badge: 'GIAI ĐOẠN 1 • VÍ DỤ 1 (HÀM BẬC BA)',
            titleHtml: '<span class="chalk-yellow-title">Ví dụ 1:</span> Xét tính đơn điệu của hàm số $y = x^3 - 3x^2 + 2$.',
            lines: [
              '• <span class="chalk-yellow">Bước 1:</span> Tập xác định $D = \\mathbb{R}$.',
              '• <span class="chalk-yellow">Bước 2:</span> Đạo hàm $y\' = 3x^2 - 6x = 3x(x - 2)$. Cho $y\' = 0 \\iff x = 0$ hoặc $x = 2$. (Tại $x=0 \\implies y=2$; tại $x=2 \\implies y=-2$).',
              `<div class="chalk-bbt-wrap">
                <table class="chalk-bbt-table">
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$x$</td>
                    <td class="chalk-bbt-pt">$-\\infty$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow">$0$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow">$2$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt">$+\\infty$</td>
                  </tr>
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$y\'$</td>
                    <td class="chalk-bbt-pt"></td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-minus">$-$</td>
                    <td class="chalk-bbt-pt">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt"></td>
                  </tr>
                  <tr class="chalk-bbt-row-last">
                    <td class="chalk-bbt-label">$y$</td>
                    <td class="chalk-bbt-val-bot">$-\\infty$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 80 34" preserveAspectRatio="none"><line x1="6" y1="28" x2="72" y2="6" stroke="#4ade80" stroke-width="2.6"/><polygon points="74,5 64,6 68,14" fill="#4ade80"/></svg></td>
                    <td class="chalk-bbt-val-top chalk-yellow">$2$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 80 34" preserveAspectRatio="none"><line x1="6" y1="6" x2="72" y2="28" stroke="#fb7185" stroke-width="2.6"/><polygon points="74,29 68,20 64,28" fill="#fb7185"/></svg></td>
                    <td class="chalk-bbt-val-bot chalk-yellow">$-2$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 80 34" preserveAspectRatio="none"><line x1="6" y1="28" x2="72" y2="6" stroke="#4ade80" stroke-width="2.6"/><polygon points="74,5 64,6 68,14" fill="#4ade80"/></svg></td>
                    <td class="chalk-bbt-val-top">$+\\infty$</td>
                  </tr>
                </table>
              </div>`,
              '<div class="chalk-conclusion"><span class="chalk-yellow">Kết luận:</span> Hàm số đồng biến trên các khoảng $(-\\infty; 0)$ và $(2; +\\infty)$; nghịch biến trên khoảng $(0; 2)$.</div>'
            ],
            lineVoices: [
              'Ví dụ 1: Xét tính đơn điệu của hàm số y bằng x mũ 3 trừ 3 x bình cộng 2. Bước 1: Tập xác định D bằng R.',
              'Bước 2: Đạo hàm y phẩy bằng 3 x bình trừ 6 x. Giải y phẩy bằng 0 được hai nghiệm x bằng 0 tại đó y bằng 2, và x bằng 2 tại đó y bằng âm 2.',
              'Lập bảng biến thiên: Do hệ số bậc hai a bằng 3 dương, theo quy tắc trong trái ngoài cùng, y phẩy mang dấu cộng, trừ, cộng; mũi tên đi lên tới 2, xuống âm 2, rồi lên dương vô cực.',
              'Kết luận: Hàm số đồng biến trên các khoảng âm vô cực đến 0 và 2 đến dương vô cực; nghịch biến trên khoảng 0 đến 2.'
            ],
            voiceText: 'Chúng ta vào Ví dụ 1: Xét tính đơn điệu của hàm đa thức bậc ba y bằng x mũ 3 trừ 3 x bình cộng 2. Tập xác định D bằng R. Tính đạo hàm y phẩy bằng 3 x bình trừ 6 x, giải y phẩy bằng 0 được hai nghiệm x bằng 0 và x bằng 2. Do tam thức bậc hai có hệ số a bằng 3 dương, áp dụng quy tắc trong trái ngoài cùng, ta có dấu của y phẩy là cộng, trừ, cộng. Vậy kết luận: Hàm số đồng biến trên các khoảng âm vô cùng đến 0 và 2 đến dương vô cùng; nghịch biến trên khoảng 0 đến 2.'
          },
          {
            id: 'm1_vd2',
            kind: 'example',
            navLabel: 'Ví dụ 2',
            badge: 'GIAI ĐOẠN 1 • VÍ DỤ 2 (HÀM PHÂN THỨC)',
            titleHtml: '<span class="chalk-yellow-title">Ví dụ 2:</span> Xét tính đơn điệu của hàm phân thức $y = \\dfrac{2x - 1}{x + 1}$.',
            lines: [
              '• <span class="chalk-yellow">Bước 1 (Quan trọng):</span> Điều kiện $x + 1 \\neq 0 \\iff x \\neq -1$. Tập xác định $D = \\mathbb{R} \\setminus \\{-1\\}$.',
              '• <span class="chalk-yellow">Bước 2:</span> $y\' = \\dfrac{2 \\cdot 1 - (-1) \\cdot 1}{(x + 1)^2} = \\dfrac{3}{(x + 1)^2} > 0, \\; \\forall x \\neq -1$. ($y\'$ không xác định tại $x = -1$).',
              `<div class="chalk-bbt-wrap">
                <table class="chalk-bbt-table">
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$x$</td>
                    <td class="chalk-bbt-pt">$-\\infty$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow" colspan="3">$-1$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt">$+\\infty$</td>
                  </tr>
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$y\'$</td>
                    <td class="chalk-bbt-pt"></td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-dbar-side"></td>
                    <td class="chalk-bbt-dbar-span" rowspan="2" aria-label="không xác định"></td>
                    <td class="chalk-bbt-dbar-side"></td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt"></td>
                  </tr>
                  <tr class="chalk-bbt-row-last">
                    <td class="chalk-bbt-label">$y$</td>
                    <td class="chalk-bbt-val-bot">$2$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 90 34" preserveAspectRatio="none"><line x1="6" y1="28" x2="82" y2="6" stroke="#4ade80" stroke-width="2.6"/><polygon points="84,5 74,6 78,14" fill="#4ade80"/></svg></td>
                    <td class="chalk-bbt-val-top chalk-yellow chalk-dbar-val-l">$+\\infty$</td>
                    <td class="chalk-bbt-val-bot chalk-yellow chalk-dbar-val-r">$-\\infty$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 90 34" preserveAspectRatio="none"><line x1="6" y1="28" x2="82" y2="6" stroke="#4ade80" stroke-width="2.6"/><polygon points="84,5 74,6 78,14" fill="#4ade80"/></svg></td>
                    <td class="chalk-bbt-val-top">$2$</td>
                  </tr>
                </table>
              </div>`,
              '<div class="chalk-conclusion"><span class="chalk-yellow">Kết luận:</span> Hàm số đồng biến trên các khoảng $(-\\infty; -1)$ <b>và</b> $(-1; +\\infty)$. <span style="color:#fda4af;">(Tuyệt đối không viết đồng biến trên $\\mathbb{R}\\setminus\\{-1\\}$ hay dùng dấu $\\cup$!)</span></div>'
            ],
            lineVoices: [
              'Ví dụ 2: Xét tính đơn điệu của hàm phân thức y bằng 2 x trừ 1 chia cho x cộng 1. Bước 1 quan trọng: Điều kiện x cộng 1 khác 0, tức x khác âm 1. Tập xác định D bằng R bỏ đi âm 1.',
              'Bước 2: Đạo hàm y phẩy bằng 3 chia cho x cộng 1 tất cả bình, luôn dương với mọi x khác âm 1; y phẩy không xác định tại x bằng âm 1.',
              'Trên bảng biến thiên đặt hai vạch kép song song tại x bằng âm 1. Ở cả hai khoảng đều mang dấu cộng nên đồ thị luôn đi lên trên từng nhánh.',
              'Kết luận: Hàm số đồng biến trên các khoảng âm vô cực đến âm 1 và âm 1 đến dương vô cực. Tuyệt đối không viết đồng biến trên R hiệu âm 1 hay dùng dấu hợp!'
            ],
            voiceText: 'Ở Ví dụ 2 với hàm phân thức y bằng 2 x trừ 1 chia cho x cộng 1. Bước đầu tiên bắt buộc tìm điều kiện mẫu khác 0, suy ra tập xác định D bằng R bỏ đi âm 1. Đạo hàm y phẩy bằng 3 chia cho x cộng 1 tất cả bình, luôn dương với mọi x khác âm 1. Trên bảng biến thiên ta đặt hai vạch đứng song song tại x bằng âm 1. Các em ghi nhớ thật kỹ bẫy thi trắc nghiệm: Phải kết luận hàm số đồng biến trên từng khoảng âm vô cùng đến âm 1 và âm 1 đến dương vô cùng. Không được dùng dấu hợp hay ký hiệu tập hợp R hiệu đi âm 1.'
          },
          {
            id: 'm1_vd3',
            kind: 'example',
            navLabel: 'Ví dụ 3',
            badge: 'GIAI ĐOẠN 1 • VÍ DỤ 3 (ĐỌC ĐỒ THỊ ĐẠO HÀM)',
            titleHtml: '<span class="chalk-yellow-title">Ví dụ 3:</span> Cho hàm số $y = f(x)$ có đồ thị đạo hàm $y = f\'(x)$ như hình vẽ. Xét tính đơn điệu của $f(x)$.',
            lines: [
              `<div style="display:flex; gap:16px; align-items:center; flex-wrap:wrap;">
                <div style="background:rgba(10,25,19,0.72); border:1.5px solid rgba(253,224,71,0.45); border-radius:12px; padding:8px 10px; shrink:0;">
                  <svg viewBox="0 0 280 150" style="width:245px; max-width:100%; height:auto; display:block;">
                    <line x1="18" y1="88" x2="262" y2="88" stroke="#cbd5e1" stroke-width="1.5"/>
                    <polygon points="262,88 253,84 253,92" fill="#cbd5e1"/>
                    <text x="263" y="92" fill="#f8fafc" font-size="13" font-style="italic">x</text>
                    <line x1="108" y1="140" x2="108" y2="12" stroke="#cbd5e1" stroke-width="1.5"/>
                    <polygon points="108,12 104,21 112,21" fill="#cbd5e1"/>
                    <text x="114" y="18" fill="#f8fafc" font-size="13" font-style="italic">y = f'(x)</text>
                    <text x="95" y="102" fill="#cbd5e1" font-size="12" font-style="italic">O</text>
                    <!-- Đồ thị y = f'(x) = (x+1)(x-1)^2 * k : cắt Ox tại x=-1 (px=66), tiếp xúc từ phía trên tại x=1 (px=150) -->
                    <path d="M 38,136 Q 55,105 66,88 C 82,64 95,58 108,64 C 122,70 135,88 150,88 C 166,88 188,65 215,24" fill="none" stroke="#fde047" stroke-width="2.6" stroke-linecap="round"/>
                    <circle cx="66" cy="88" r="3.5" fill="#4ade80" stroke="#1a3c2f" stroke-width="1.2"/>
                    <circle cx="150" cy="88" r="3.5" fill="#f472b6" stroke="#1a3c2f" stroke-width="1.2"/>
                    <text x="58" y="103" fill="#fde047" font-size="12.5" font-weight="bold">-1</text>
                    <text x="146" y="103" fill="#f472b6" font-size="12.5" font-weight="bold">1</text>
                    <text x="26" y="128" fill="#fb7185" font-size="11.5">f'(x)&lt;0</text>
                    <text x="180" y="34" fill="#4ade80" font-size="11.5">f'(x)&gt;0</text>
                  </svg>
                </div>
                <div style="flex:1; min-width:210px; space-y:6px;">
                  <div>• <span class="chalk-yellow">Cách đọc đồ thị $y = f\'(x)$:</span></div>
                  <div>- Với $x \\in (-\\infty; -1)$: đồ thị $f\'(x)$ nằm <b>phía dưới</b> trục $Ox \\implies f\'(x) < 0$.</div>
                  <div>- Với $x \\in (-1; +\\infty)$: đồ thị $f\'(x)$ nằm <b>phía trên</b> trục $Ox$ và tiếp xúc $Ox$ duy nhất tại $x = 1 \\implies f\'(x) \\ge 0$ (chỉ bằng $0$ tại 1 điểm).</div>
                </div>
              </div>`,
              '<div class="chalk-conclusion"><span class="chalk-yellow">Kết luận:</span> Hàm số $y = f(x)$ nghịch biến trên $(-\\infty; -1)$ và <b>đồng biến trên cả khoảng $(-1; +\\infty)$</b> (theo định lí mở rộng tại điểm tiếp xúc $x = 1$).</div>'
            ],
            lineVoices: [
              'Ví dụ 3: Cho hàm số y bằng f x có đồ thị đạo hàm y bằng f phẩy x như hình vẽ. Với x thuộc âm vô cực đến âm 1, đồ thị f phẩy nằm phía dưới trục O x nên f phẩy x âm. Với x thuộc âm 1 đến dương vô cực, đồ thị f phẩy nằm phía trên trục O x và tiếp xúc trục O x duy nhất tại x bằng 1 nên f phẩy x lớn hơn hoặc bằng 0.',
              'Kết luận: Hàm số y bằng f x nghịch biến trên âm vô cực đến âm 1 và đồng biến trên cả khoảng âm 1 đến dương vô cực theo định lí mở rộng tại điểm tiếp xúc x bằng 1.'
            ],
            voiceText: 'Sang Ví dụ 3 nâng cao hơn một chút: Khi đề cho đồ thị của đạo hàm f phẩy x, các em nhìn phần đồ thị nằm phía trên hay dưới trục hoành Ox. Với x nhỏ hơn âm 1, đường cong nằm dưới Ox nên f phẩy âm, hàm số nghịch biến trên âm vô cùng đến âm 1. Với x lớn hơn âm 1, đường cong nằm hoàn toàn phía trên Ox và chỉ chạm tiếp xúc trục Ox tại đúng một điểm x bằng 1. Theo định lí mở rộng dấu bằng tại hữu hạn điểm, hàm số đồng biến gộp thành trọn khoảng từ âm 1 đến dương vô cùng.'
          }
        ],
        askPrompt: {
          bubbleText: 'Thầy vừa giảng xong phần lý thuyết và 3 ví dụ của Mục 1. Em có chỗ nào chưa rõ cần hỏi thầy không?',
          voiceText: 'Thầy vừa giảng xong phần lý thuyết và 3 ví dụ của Mục 1. Em có chỗ nào chưa rõ cần hỏi thầy không?',
          suggestedQuestions: [
            {
              q: 'Tại sao kết luận khoảng đơn điệu lại không được dùng dấu hợp ∪ ạ?',
              aHtml: '<p><b>Giải đáp nhanh:</b> Tính đồng biến, nghịch biến chỉ được định nghĩa trên <i>một khoảng liên tục</i>. Nếu ghép hai khoảng rời nhau bằng dấu $\\cup$ (ví dụ $y = \\frac{2x-1}{x+1}$), ta có thể chọn $x_1 = -2 < x_2 = 0$ nhưng $f(-2) = 5 > f(0) = -1$, điều này vi phạm định nghĩa hàm đồng biến! Vì vậy bắt buộc dùng chữ <b>"và"</b> hoặc dấu <b>";"</b>.</p>',
              aVoice: 'Tính đơn điệu chỉ xét trên từng khoảng liên tục. Nếu ghép bằng dấu hợp, chọn hai điểm ở hai nhánh khác nhau có thể làm sai định nghĩa đồng biến. Vì vậy luôn phải dùng từ và hoặc dấu chấm phẩy.'
            },
            {
              q: 'Tại sao tại hữu hạn điểm f\'(x) = 0 thì hàm số vẫn đồng biến được ạ?',
              aHtml: '<p><b>Giải đáp nhanh:</b> Vì tại các điểm rời rạc $f\'(x_0) = 0$, tiếp tuyến chỉ nằm ngang trong tích tắc tại đúng một điểm chứ không phẳng ra thành một đoạn thẳng nằm ngang. Khi qua điểm đó giá trị $f(x)$ vẫn tiếp tục tăng chặt (ví dụ $y = x^3$ có $y\' = 3x^2 = 0$ tại $x=0$ nhưng vẫn đồng biến trên $\\mathbb{R}$).</p>',
              aVoice: 'Vì tại một số hữu hạn điểm, đồ thị chỉ dừng uốn nhẹ trong tích tắc chứ không đi ngang thành đoạn thẳng, nên khi vượt qua điểm đó hàm số vẫn tiếp tục tăng.'
            },
            {
              q: 'Mẹo nhìn nhanh đồ thị f\'(x) để không nhầm với đồ thị f(x) là gì hả thầy?',
              aHtml: '<p><b>Bí kíp phân biệt trong 2 giây:</b><br/>• Nếu là đồ thị <b>$f(x)$</b>: Nhìn <b>chiều mũi tên đi lên $\\nearrow$ / đi xuống $\\searrow$</b>.<br/>• Nếu là đồ thị <b>$f\'(x)$</b>: Nhìn <b>vị trí NẰM TRÊN ($+$) hay NẰM DƯỚI ($-$) trục hoành $Ox$</b>!</p>',
              aVoice: 'Nếu đề cho đồ thị f x, em nhìn nét đi lên hay đi xuống. Còn nếu đề cho đồ thị đạo hàm f phẩy x, em chỉ nhìn xem đường cong nằm phía trên hay nằm phía dưới trục hoành O x.'
            }
          ]
        },
        quizQuestions: [
          {
            id: 'm1_q1',
            questionHtml: 'Hàm số $y = x^3 - 3x^2 - 9x + 5$ nghịch biến trên khoảng nào dưới đây?',
            voiceQuestion: 'Câu hỏi 1: Hàm số y bằng x mũ 3 trừ 3 x bình trừ 9 x cộng 5 nghịch biến trên khoảng nào dưới đây?',
            options: [
              { label: 'A', html: '$(-\\infty; -1)$' },
              { label: 'B', html: '$(-1; 3)$' },
              { label: 'C', html: '$(3; +\\infty)$' },
              { label: 'D', html: '$(-3; 1)$' }
            ],
            correct: 'B',
            hint1Html: 'Em hãy tính lại đạo hàm $y\' = 3x^2 - 6x - 9$ và kiểm tra nghiệm của $y\' = 0$ trước nhé, thử chọn lại nào!',
            hint1Voice: 'Chưa chính xác rồi em ơi! Em hãy tính lại đạo hàm y phẩy và kiểm tra nghiệm của y phẩy bằng 0 trước nhé, thử chọn lại nào!',
            hint2Html: 'Hai nghiệm của $y\' = 0$ là $x = -1$ và $x = 3$. Vì hệ số bậc hai $a = 3 > 0$, theo quy tắc <i>"trong trái ngoài cùng"</i>, đạo hàm $y\'$ mang dấu âm ($-$) ở khoảng giữa hai nghiệm nào?',
            hint2Voice: 'Thầy gợi ý thêm nhé: hai nghiệm là âm 1 và 3. Với hệ số a dương, theo quy tắc trong trái ngoài cùng, đạo hàm sẽ mang dấu âm nằm giữa hai nghiệm nào?',
            explanationHtml: 'Ta có $y\' = 3x^2 - 6x - 9 = 3(x + 1)(x - 3) = 0 \\iff x = -1$ hoặc $x = 3$. Vì $a = 3 > 0$ nên $y\' < 0$ trên khoảng $(-1; 3)$. Do đó hàm số nghịch biến trên $(-1; 3)$ $\\implies$ Chọn <b>B</b>.',
            explanationVoice: 'Đáp án đúng là B: khoảng âm 1 đến 3. Vì đạo hàm y phẩy bằng 3 x bình trừ 6 x trừ 9 có hai nghiệm âm 1 và 3, trong khoảng hai nghiệm trái dấu với hệ số a dương nên đạo hàm âm trên âm 1 đến 3.'
          },
          {
            id: 'm1_q2',
            questionHtml: 'Cho hàm số $y = \\dfrac{x + 2}{x - 1}$. Khẳng định nào sau đây <b>đúng</b>?',
            voiceQuestion: 'Câu hỏi 2: Cho hàm số y bằng x cộng 2 trên x trừ 1. Khẳng định nào sau đây đúng?',
            options: [
              { label: 'A', html: 'Hàm số nghịch biến trên $\\mathbb{R} \\setminus \\{1\\}$.' },
              { label: 'B', html: 'Hàm số đồng biến trên $(-\\infty; 1)$ và $(1; +\\infty)$.' },
              { label: 'C', html: 'Hàm số nghịch biến trên $(-\\infty; 1)$ và $(1; +\\infty)$.' },
              { label: 'D', html: 'Hàm số nghịch biến trên $(-\\infty; 1) \\cup (1; +\\infty)$.' }
            ],
            correct: 'C',
            hint1Html: 'Em hãy tính lại đạo hàm $y\' = \\dfrac{ad - bc}{(cx + d)^2} = \\dfrac{1(-1) - 2(1)}{(x - 1)^2}$ để xem đạo hàm mang dấu dương hay âm trước nhé!',
            hint1Voice: 'Chưa đúng rồi! Em hãy tính kỹ tử số của đạo hàm để xem y phẩy mang dấu âm hay dương, và chú ý cách viết khoảng chuẩn sách giáo khoa nhé!',
            hint2Html: 'Đạo hàm $y\' = \\dfrac{-3}{(x - 1)^2} < 0$ nên hàm số <b>nghịch biến</b>. Nhớ quy tắc cấm của SGK: tuyệt đối không dùng ký hiệu hiệu $\\setminus$ hay dấu hợp $\\cup$ khi kết luận!',
            hint2Voice: 'Gợi ý sát sườn: y phẩy bằng âm 3 chia x trừ 1 bình phương luôn âm nên hàm số nghịch biến. Nhớ tuyệt đối không chọn phương án có dấu hợp chữ U hay ký hiệu tập R hiệu đi 1 nhé!',
            explanationHtml: 'Tập xác định $D = \\mathbb{R} \\setminus \\{1\\}$. Đạo hàm $y\' = \\dfrac{1 \\cdot (-1) - 2 \\cdot 1}{(x - 1)^2} = \\dfrac{-3}{(x - 1)^2} < 0, \\; \\forall x \\neq 1$. Kết luận chuẩn SGK phải tách từng khoảng và dùng từ "và": Hàm số nghịch biến trên $(-\\infty; 1)$ và $(1; +\\infty)$ $\\implies$ Chọn <b>C</b>.',
            explanationVoice: 'Đáp án đúng là C: Hàm số nghịch biến trên âm vô cùng đến 1 và 1 đến dương vô cùng. Đạo hàm luôn âm nên nghịch biến, và khi kết luận bắt buộc tách hai khoảng nối bằng chữ và.'
          },
          {
            id: 'm1_q3',
            questionHtml: 'Cho hàm số $y = f(x)$ liên tục trên $\\mathbb{R}$ có đạo hàm $f\'(x) = x(x - 1)^2(x + 2)$. Hàm số đã cho đồng biến trên khoảng nào dưới đây?',
            voiceQuestion: 'Câu hỏi 3: Cho hàm số f x liên tục trên R có đạo hàm f phẩy x bằng x nhân x trừ 1 bình phương nhân x cộng 2. Hàm số đồng biến trên khoảng nào dưới đây?',
            options: [
              { label: 'A', html: '$(0; +\\infty)$' },
              { label: 'B', html: '$(-2; 0)$' },
              { label: 'C', html: '$(-\\infty; 0)$' },
              { label: 'D', html: '$(-2; +\\infty)$' }
            ],
            correct: 'A',
            hint1Html: 'Giải $f\'(x) = 0$ được $x = -2, \\; 0, \\; 1$. Chú ý $(x - 1)^2 \\ge 0$ luôn không âm nên khi qua nghiệm bội chẵn $x = 1$, đạo hàm <b>không đổi dấu</b>!',
            hint1Voice: 'Thử lại nhé! Em hãy giải f phẩy x bằng 0 và để ý nhân tử x trừ 1 bình phương luôn không âm nên khi đi qua x bằng 1 đạo hàm không đổi dấu đâu!',
            hint2Html: 'Với mọi $x > 0$, ta có $x > 0$, $(x - 1)^2 \\ge 0$ và $x + 2 > 0$, nên tích $f\'(x) \\ge 0$ trên toàn bộ khoảng nào (chỉ bằng $0$ tại một điểm $x = 1$)?',
            hint2Voice: 'Gợi ý lần hai: Khi x lớn hơn 0, cả ba thừa số x, x trừ 1 bình phương và x cộng 2 đều không âm, nên f phẩy lớn hơn hoặc bằng 0 và chỉ bằng 0 tại đúng một điểm x bằng 1!',
            explanationHtml: 'Ta có $f\'(x) = 0 \\iff x \\in \\{-2; 0; 1\\}$. Qua $x = 1$ (bội 2 - chẵn), $f\'(x)$ không đổi dấu. Xét dấu trên $(0; +\\infty)$: $x > 0, (x - 1)^2 \\ge 0, x + 2 > 0 \\implies f\'(x) \\ge 0, \\forall x \\in (0; +\\infty)$ (chỉ $= 0$ tại $x = 1$). Vậy hàm số đồng biến trên $(0; +\\infty)$ $\\implies$ Chọn <b>A</b>.',
            explanationVoice: 'Đáp án đúng là A: khoảng 0 đến dương vô cùng. Với x lớn hơn 0, cả ba nhân tử đều không âm nên đạo hàm lớn hơn hoặc bằng 0 và chỉ bằng 0 tại một điểm hữu hạn x bằng 1, nên hàm số đồng biến trên cả khoảng 0 đến dương vô cùng.'
          }
        ]
      },

      // =========================================================================
      // MỤC 2: CỰC TRỊ CỦA HÀM SỐ
      // =========================================================================
      {
        sectionId: 'muc2',
        sectionNumber: 2,
        sectionTitle: 'Mục 2: Cực trị của hàm số',
        shortTitle: 'Cực trị của hàm số',
        stickyNote: {
          title: '📌 Ghi nhớ cốt lõi (Mục 2)',
          lines: [
            "• Đổi dấu qua $x_0$: $(+) \\to (-)$ $\\implies$ <b>Cực đại</b> $\\wedge$; $(-) \\to (+)$ $\\implies$ <b>Cực tiểu</b> $\\vee$.",
            "• <b>Phân biệt 3 tên gọi:</b> Điểm CT hàm số ($x_0$) $|$ Giá trị CT ($y_0$) $|$ Điểm CT đồ thị ($M(x_0; y_0)$).",
            "• <span style='color:#fda4af;'>Lưu ý:</span> Nghiệm <b>bội chẵn</b> (không đổi dấu) <b>KHÔNG</b> là cực trị!"
          ]
        },
        lectureSteps: [
          {
            id: 'm2_lythuyet_1',
            kind: 'theory',
            navLabel: 'Lý thuyết 1',
            badge: 'GIAI ĐOẠN 1 • LÝ THUYẾT MỤC 2',
            titleHtml: '<span class="chalk-yellow-title">Định nghĩa & Cách gọi 3 thuật ngữ Cực trị</span>',
            lines: [
              'Cho hàm số $y = f(x)$ xác định trên tập $D$ và $x_0 \\in (a; b) \\subset D$:',
              '• Nếu $f(x) < f(x_0), \\forall x \\in (a; b)\\setminus\\{x_0\\}$ $\\implies$ $x_0$ là <span class="chalk-yellow">điểm cực đại</span>, $f(x_0)$ là <span class="chalk-yellow">giá trị cực đại</span> ($y_{\\text{CĐ}}$).',
              '• Nếu $f(x) > f(x_0), \\forall x \\in (a; b)\\setminus\\{x_0\\}$ $\\implies$ $x_0$ là <span class="chalk-yellow">điểm cực tiểu</span>, $f(x_0)$ là <span class="chalk-yellow">giá trị cực tiểu</span> ($y_{\\text{CT}}$).',
              '<div class="chalk-conclusion"><span class="chalk-yellow">Phân biệt chuẩn đề thi:</span> (1) <b>Điểm cực trị của hàm số</b> là $x_0$; (2) <b>Giá trị cực trị (hoặc cực trị)</b> là $y_0 = f(x_0)$; (3) <b>Điểm cực trị của đồ thị</b> là cặp tọa độ $M(x_0; y_0)$.</div>'
            ],
            lineVoices: [
              'Chào mừng các em sang Mục 2: Cực trị của hàm số. Trước hết xét định nghĩa cho hàm số y bằng f x xác định trên tập D và x 0 thuộc khoảng a b là tập con của D.',
              'Nếu f x nhỏ hơn f x 0 với mọi x thuộc khoảng a b bỏ đi x 0 thì x 0 là điểm cực đại, và f x 0 là giá trị cực đại y cực đại.',
              'Nếu f x lớn hơn f x 0 với mọi x thuộc khoảng a b bỏ đi x 0 thì x 0 là điểm cực tiểu, và f x 0 là giá trị cực tiểu y cực tiểu.',
              'Các em phân biệt chuẩn 3 thuật ngữ thường ra bẫy đề thi: Điểm cực trị của hàm số là x 0; Giá trị cực trị là y 0; còn Điểm cực trị của đồ thị là cặp tọa độ M mở ngoặc x 0 chấm phẩy y 0.'
            ],
            voiceText: 'Chào mừng các em bước sang Mục 2: Cực trị của hàm số. Trước hết, cần phân biệt cực đại và cực tiểu là tính chất địa phương xung quanh điểm x 0: điểm cực đại có giá trị lớn nhất trong một lân cận nhỏ, giống như đỉnh ngọn đồi; điểm cực tiểu giống như đáy thung lũng. Các em tuyệt đối đừng nhầm 3 thuật ngữ thường ra bẫy: Điểm cực trị của hàm số hỏi x 0; Giá trị cực trị hỏi y 0; còn Điểm cực trị của đồ thị hàm số hỏi cả cặp tọa độ M mở ngoặc x 0 chấm phẩy y 0.'
          },
          {
            id: 'm2_lythuyet_2',
            kind: 'theory',
            navLabel: 'Lý thuyết 2',
            badge: 'GIAI ĐOẠN 1 • HAI DẤU HIỆU NHẬN BIẾT',
            titleHtml: '<span class="chalk-yellow-title">Điều kiện cần &amp; Quy tắc tìm cực trị từ Bảng biến thiên</span>',
            lines: [
              '• <span class="chalk-yellow">Điều kiện cần (Định lí Fermat):</span> Nếu hàm số đạt cực trị tại $x_0$ và có đạo hàm tại $x_0$ thì $f\'(x_0) = 0$. (Chú ý: chiều ngược lại có thể sai nếu $f\'(x)$ không đổi dấu khi qua $x_0$).',
              '• <span class="chalk-yellow">Dấu hiệu 1 (Qua BBT):</span> Hàm số liên tục tại $x_0$, $f\'(x)$ <b>đổi dấu</b> khi đi qua $x_0$ (kể cả khi $f\'(x_0)$ không xác định):<br/>&nbsp;&nbsp;&nbsp;+ Đổi dấu $(+) \\to (-)$ $\\implies$ $x_0$ là <b>điểm cực đại</b>.<br/>&nbsp;&nbsp;&nbsp;+ Đổi dấu $(-) \\to (+)$ $\\implies$ $x_0$ là <b>điểm cực tiểu</b>.',
              '<div class="chalk-conclusion"><span class="chalk-yellow">Dấu hiệu 2 (Đạo hàm cấp 2):</span> Nếu $f\'(x_0) = 0$ và $f\'\'(x_0) < 0 \\implies$ Cực đại; nếu $f\'\'(x_0) > 0 \\implies$ Cực tiểu.</div>'
            ],
            lineVoices: [
              'Điều kiện cần theo định lí Phéc ma: Nếu hàm số đạt cực trị tại x 0 và có đạo hàm tại x 0 thì f phẩy x 0 bằng 0. Lưu ý chiều ngược lại có thể sai nếu f phẩy không đổi dấu khi qua x 0.',
              'Dấu hiệu 1 qua bảng biến thiên: Hàm số liên tục tại x 0, f phẩy x đổi dấu khi đi qua x 0, kể cả khi đạo hàm không xác định. Đổi dấu dương sang âm suy ra cực đại; đổi dấu âm sang dương suy ra cực tiểu.',
              'Dấu hiệu 2 dùng đạo hàm cấp hai: Nếu f phẩy x 0 bằng 0 và f hai phẩy x 0 âm thì đạt cực đại; nếu f hai phẩy x 0 dương thì đạt cực tiểu.'
            ],
            voiceText: 'Để tìm điểm cực trị, ta dựa vào dấu hiệu đổi dấu của đạo hàm f phẩy x khi đi qua điểm x 0. Cụ thể, nếu hàm số liên tục tại x 0 và f phẩy x đổi dấu từ dương sang âm, ta có một điểm cực đại; ngược lại đổi dấu từ âm sang dương, ta có điểm cực tiểu. Thầy lưu ý: hàm số vẫn có thể đạt cực trị tại điểm đạo hàm không xác định miễn là hàm số liên tục và f phẩy đổi dấu qua điểm đó. Ngoài ra, ta cũng có quy tắc hai dùng đạo hàm cấp hai: f hai phẩy âm là cực đại, f hai phẩy dương là cực tiểu.'
          },
          {
            id: 'm2_vd1',
            kind: 'example',
            navLabel: 'Ví dụ 1',
            badge: 'GIAI ĐOẠN 1 • VÍ DỤ 1 (BẬC BA CƠ BẢN)',
            titleHtml: '<span class="chalk-yellow-title">Ví dụ 1:</span> Tìm cực trị của hàm số $y = x^3 - 3x + 2$.',
            lines: [
              '• Tập xác định $D = \\mathbb{R}$. Đạo hàm $y\' = 3x^2 - 3$.',
              '• $y\' = 0 \\iff 3x^2 - 3 = 0 \\iff x = -1$ (khi đó $y = 4$) hoặc $x = 1$ (khi đó $y = 0$).',
              `<div class="chalk-bbt-wrap">
                <table class="chalk-bbt-table">
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$x$</td>
                    <td class="chalk-bbt-pt">$-\\infty$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow">$-1$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow">$1$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt">$+\\infty$</td>
                  </tr>
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$y\'$</td>
                    <td class="chalk-bbt-pt"></td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-minus">$-$</td>
                    <td class="chalk-bbt-pt">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt"></td>
                  </tr>
                  <tr class="chalk-bbt-row-last">
                    <td class="chalk-bbt-label">$y$</td>
                    <td class="chalk-bbt-val-bot">$-\\infty$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 80 34" preserveAspectRatio="none"><line x1="6" y1="28" x2="72" y2="6" stroke="#4ade80" stroke-width="2.6"/><polygon points="74,5 64,6 68,14" fill="#4ade80"/></svg></td>
                    <td class="chalk-bbt-val-top chalk-yellow">$4$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 80 34" preserveAspectRatio="none"><line x1="6" y1="6" x2="72" y2="28" stroke="#fb7185" stroke-width="2.6"/><polygon points="74,29 68,20 64,28" fill="#fb7185"/></svg></td>
                    <td class="chalk-bbt-val-bot chalk-yellow">$0$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 80 34" preserveAspectRatio="none"><line x1="6" y1="28" x2="72" y2="6" stroke="#4ade80" stroke-width="2.6"/><polygon points="74,5 64,6 68,14" fill="#4ade80"/></svg></td>
                    <td class="chalk-bbt-val-top">$+\\infty$</td>
                  </tr>
                </table>
              </div>`,
              '<div class="chalk-conclusion"><span class="chalk-yellow">Kết luận:</span> Hàm số đạt <b>cực đại</b> tại $x_{\\text{CĐ}} = -1$ ($y_{\\text{CĐ}} = 4$); đạt <b>cực tiểu</b> tại $x_{\\text{CT}} = 1$ ($y_{\\text{CT}} = 0$).</div>'
            ],
            lineVoices: [
              'Ví dụ 1: Tìm cực trị của hàm số y bằng x mũ 3 trừ 3 x cộng 2. Tập xác định D bằng R, đạo hàm y phẩy bằng 3 x bình trừ 3.',
              'Giải y phẩy bằng 0 được x bằng âm 1 tại đó y bằng 4, hoặc x bằng 1 tại đó y bằng 0.',
              'Trên bảng biến thiên, y phẩy mang dấu cộng, trừ, cộng; qua x bằng âm 1 đổi dấu dương sang âm, qua x bằng 1 đổi dấu âm sang dương.',
              'Kết luận: Hàm số đạt cực đại tại x bằng âm 1 với giá trị cực đại bằng 4; đạt cực tiểu tại x bằng 1 với giá trị cực tiểu bằng 0.'
            ],
            voiceText: 'Ta xét Ví dụ 1 cho hàm bậc ba y bằng x mũ 3 trừ 3 x cộng 2. Tính đạo hàm y phẩy bằng 3 x bình trừ 3, giải y phẩy bằng 0 được x bằng âm 1 và x bằng 1. Lập bảng biến thiên: Tại x bằng âm 1, đạo hàm đổi dấu từ dương sang âm, mũi tên đi lên rồi đi xuống tạo thành đỉnh, nên hàm số đạt cực đại tại x bằng âm 1 với giá trị cực đại là 4. Tại x bằng 1, đạo hàm đổi dấu từ âm sang dương tạo thành đáy, nên hàm số đạt cực tiểu tại x bằng 1 với giá trị cực tiểu bằng 0.'
          },
          {
            id: 'm2_vd2',
            kind: 'example',
            navLabel: 'Ví dụ 2',
            badge: 'GIAI ĐOẠN 1 • VÍ DỤ 2 (CĐ NHỎ HƠN CT!)',
            titleHtml: '<span class="chalk-yellow-title">Ví dụ 2:</span> Tìm cực trị của hàm số $y = x + \\dfrac{1}{x}$.',
            lines: [
              '• Điều kiện $x \\neq 0$, TXĐ $D = \\mathbb{R}\\setminus\\{0\\}$. Đạo hàm $y\' = 1 - \\dfrac{1}{x^2} = \\dfrac{x^2 - 1}{x^2}$.',
              '• $y\' = 0 \\iff x = -1$ ($y=-2$) hoặc $x = 1$ ($y=2$). Tại $x = 0$, $y$ và $y\'$ không xác định (dùng vạch kép $||$).',
              `<div class="chalk-bbt-wrap">
                <table class="chalk-bbt-table">
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$x$</td>
                    <td class="chalk-bbt-pt">$-\\infty$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow">$-1$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt" colspan="3">$0$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow">$1$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt">$+\\infty$</td>
                  </tr>
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$y\'$</td>
                    <td class="chalk-bbt-pt"></td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-minus">$-$</td>
                    <td class="chalk-bbt-dbar-side"></td>
                    <td class="chalk-bbt-dbar-span" rowspan="2" aria-label="không xác định"></td>
                    <td class="chalk-bbt-dbar-side"></td>
                    <td class="chalk-bbt-int chalk-sign-minus">$-$</td>
                    <td class="chalk-bbt-pt">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt"></td>
                  </tr>
                  <tr class="chalk-bbt-row-last">
                    <td class="chalk-bbt-label">$y$</td>
                    <td class="chalk-bbt-val-bot">$-\\infty$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 60 34" preserveAspectRatio="none"><line x1="4" y1="28" x2="54" y2="6" stroke="#4ade80" stroke-width="2.4"/><polygon points="56,5 46,6 50,14" fill="#4ade80"/></svg></td>
                    <td class="chalk-bbt-val-top chalk-yellow">$-2$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 60 34" preserveAspectRatio="none"><line x1="4" y1="6" x2="54" y2="28" stroke="#fb7185" stroke-width="2.4"/><polygon points="56,29 50,20 46,28" fill="#fb7185"/></svg></td>
                    <td class="chalk-bbt-val-bot chalk-dbar-val-l">$-\\infty$</td>
                    <td class="chalk-bbt-val-top chalk-dbar-val-r">$+\\infty$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 60 34" preserveAspectRatio="none"><line x1="4" y1="6" x2="54" y2="28" stroke="#fb7185" stroke-width="2.4"/><polygon points="56,29 50,20 46,28" fill="#fb7185"/></svg></td>
                    <td class="chalk-bbt-val-bot chalk-yellow">$2$</td>
                    <td class="chalk-bbt-arrow-cell"><svg class="chalk-arrow-svg" viewBox="0 0 60 34" preserveAspectRatio="none"><line x1="4" y1="28" x2="54" y2="6" stroke="#4ade80" stroke-width="2.4"/><polygon points="56,5 46,6 50,14" fill="#4ade80"/></svg></td>
                    <td class="chalk-bbt-val-top">$+\\infty$</td>
                  </tr>
                </table>
              </div>`,
              '<div class="chalk-conclusion"><span class="chalk-yellow">Kết luận:</span> $x_{\\text{CĐ}} = -1 \\; (y_{\\text{CĐ}} = -2)$ và $x_{\\text{CT}} = 1 \\; (y_{\\text{CT}} = 2)$. <span style="color:#f472b6;">Chú ý: Ở bài này giá trị cực đại $(-2)$ lại nhỏ hơn giá trị cực tiểu $(2)$!</span></div>'
            ],
            lineVoices: [
              'Ví dụ 2: Tìm cực trị của hàm số y bằng x cộng 1 phần x. Điều kiện x khác 0, tập xác định D bằng R bỏ đi 0, đạo hàm y phẩy bằng x bình trừ 1 chia x bình.',
              'Giải y phẩy bằng 0 được x bằng âm 1, y bằng âm 2; hoặc x bằng 1, y bằng 2. Tại x bằng 0 dùng vạch kép không xác định.',
              'Bảng biến thiên: Đạo hàm đổi dấu dương sang âm qua x bằng âm 1, và đổi dấu âm sang dương qua x bằng 1.',
              'Kết luận: x cực đại bằng âm 1 có y cực đại bằng âm 2, và x cực tiểu bằng 1 có y cực tiểu bằng 2. Chú ý ở bài này giá trị cực đại âm 2 lại nhỏ hơn giá trị cực tiểu là 2!'
            ],
            voiceText: 'Ví dụ 2 rất thú vị với hàm số y bằng x cộng 1 phần x, điều kiện x khác 0. Đạo hàm y phẩy bằng x bình trừ 1 chia x bình, bằng 0 tại x bằng âm 1 và x bằng 1. Trên bảng biến thiên ta đặt hai vạch kép tại x bằng 0. Tại x bằng âm 1, đạo hàm đổi dấu dương sang âm nên đạt cực đại với giá trị bằng âm 2. Tại x bằng 1, đạo hàm đổi dấu âm sang dương nên đạt cực tiểu với giá trị bằng 2. Qua ví dụ này các em thấy rõ: Giá trị cực đại không nhất thiết phải lớn hơn giá trị cực tiểu.'
          },
          {
            id: 'm2_vd3',
            kind: 'example',
            navLabel: 'Ví dụ 3',
            badge: 'GIAI ĐOẠN 1 • VÍ DỤ 3 (ĐẾM SỐ ĐIỂM CỰC TRỊ)',
            titleHtml: '<span class="chalk-yellow-title">Ví dụ 3:</span> Hàm số $y = f(x)$ liên tục trên $\\mathbb{R}$ có $f\'(x) = (x + 1)(x - 2)^2(x - 4)$. Tìm số điểm cực trị.',
            lines: [
              '• Giải $f\'(x) = 0 \\iff x = -1$ (bội $1$ — lẻ), $x = 2$ (bội $2$ — <span style="color:#fda4af;">chẵn</span>), $x = 4$ (bội $1$ — lẻ).',
              `<div class="chalk-bbt-wrap">
                <table class="chalk-bbt-table">
                  <tr class="chalk-bbt-row">
                    <td class="chalk-bbt-label">$x$</td>
                    <td class="chalk-bbt-pt">$-\\infty$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow">$-1$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt" style="color:#f472b6;">$2$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt chalk-yellow">$4$</td>
                    <td class="chalk-bbt-int"></td>
                    <td class="chalk-bbt-pt">$+\\infty$</td>
                  </tr>
                  <tr class="chalk-bbt-row-last">
                    <td class="chalk-bbt-label">$f\'(x)$</td>
                    <td class="chalk-bbt-pt"></td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-minus">$-$</td>
                    <td class="chalk-bbt-pt" style="color:#f472b6;">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-minus">$-$</td>
                    <td class="chalk-bbt-pt">$0$</td>
                    <td class="chalk-bbt-int chalk-sign-plus">$+$</td>
                    <td class="chalk-bbt-pt"></td>
                  </tr>
                </table>
              </div>`,
              '• Qua $x = 2$ (nghiệm bội chẵn), $f\'(x)$ <b>không đổi dấu</b> (đều mang dấu $-$) $\\implies$ $x = 2$ <b>không</b> phải cực trị.',
              '<div class="chalk-conclusion"><span class="chalk-yellow">Kết luận:</span> Đạo hàm chỉ đổi dấu qua $x = -1$ (cực đại) và $x = 4$ (cực tiểu) $\\implies$ Hàm số có đúng <b>2 điểm cực trị</b>.</div>'
            ],
            lineVoices: [
              'Ví dụ 3: Hàm số y bằng f x liên tục trên R có f phẩy x bằng x cộng 1 nhân x trừ 2 bình phương nhân x trừ 4. Giải f phẩy x bằng 0 có x bằng âm 1 bội lẻ, x bằng 2 bội 2 chẵn, x bằng 4 bội lẻ.',
              'Trên bảng xét dấu f phẩy x, các dấu lần lượt là cộng, trừ, trừ, cộng.',
              'Qua x bằng 2 là nghiệm bội chẵn nên f phẩy x không đổi dấu, giữ nguyên dấu trừ, do đó x bằng 2 không phải cực trị.',
              'Kết luận: Đạo hàm chỉ đổi dấu qua x bằng âm 1 là cực đại và x bằng 4 là cực tiểu, suy ra hàm số có đúng 2 điểm cực trị.'
            ],
            voiceText: 'Ở Ví dụ 3, dạng toán đếm số điểm cực trị cực hay xuất hiện trong đề thi: Cho f phẩy x bằng x cộng 1 nhân x trừ 2 tất cả bình nhân x trừ 4. Giải f phẩy x bằng 0 có 3 nghiệm là âm 1, 2 và 4. Nhưng nhân tử x trừ 2 mũ 2 là nghiệm bội chẵn nên đạo hàm giữ nguyên dấu âm khi đi qua x bằng 2, không đổi dấu thì không có cực trị. Chỉ có 2 nghiệm bội lẻ x bằng âm 1 và x bằng 4 làm f phẩy đổi dấu. Kết luận hàm số có đúng 2 điểm cực trị.'
          }
        ],
        askPrompt: {
          bubbleText: 'Thầy vừa giảng xong lý thuyết và 3 ví dụ của Mục 2: Cực trị của hàm số. Em có cần hỏi thêm thầy câu nào không?',
          voiceText: 'Thầy vừa giảng xong lý thuyết và 3 ví dụ của Mục 2: Cực trị của hàm số. Em có cần hỏi thêm thầy câu nào không?',
          suggestedQuestions: [
            {
              q: 'Làm sao nhớ chắc không nhầm giữa Điểm cực trị, Giá trị cực trị và Điểm cực trị đồ thị?',
              aHtml: '<p><b>Thần chú 3 cụm từ:</b><br/>• <i>"Điểm cực trị của <b>hàm số</b>"</i> $\\to$ Hỏi chữ <b>$x$</b> (hoành độ).<br/>• <i>"<b>Giá trị</b> cực trị / Cực trị"</i> $\\to$ Hỏi chữ <b>$y$</b> (tung độ).<br/>• <i>"Điểm cực trị của <b>đồ thị</b>"</i> $\\to$ Hỏi cả cặp tọa độ <b>$(x; y)$</b>.</p>',
              aVoice: 'Em nhớ thần chú: Điểm cực trị của hàm số là x; Giá trị cực trị là y; Điểm cực trị của đồ thị là cả cặp tọa độ x chấm phẩy y.'
            },
            {
              q: 'Hàm số bậc nhất trên bậc nhất y = (ax+b)/(cx+d) có bao giờ có cực trị không ạ?',
              aHtml: '<p><b>Trả lời dứt khoát:</b> <b>KHÔNG BAO GIỜ!</b> Vì đạo hàm $y\' = \\dfrac{ad-bc}{(cx+d)^2}$ luôn cùng một dấu ($+$ hoặc $-$) trên cả hai nhánh tập xác định, không bao giờ bằng $0$ hay đổi dấu.</p>',
              aVoice: 'Hàm phân thức bậc nhất trên bậc nhất không bao giờ có cực trị, vì đạo hàm luôn cùng một dấu và không thể đổi dấu.'
            },
            {
              q: 'Tại sao giá trị cực đại đôi khi lại nhỏ hơn giá trị cực tiểu như ở Ví dụ 2?',
              aHtml: '<p><b>Bản chất:</b> Cực trị chỉ so sánh trong <i>một khoảng lân cận nhỏ quanh điểm đó</i>, không phải giá trị lớn nhất/nhỏ nhất toàn cục. Một đỉnh đồi ở vùng trũng vẫn có thể thấp hơn đáy thung lũng trên cao nguyên!</p>',
              aVoice: 'Cực trị chỉ mang tính chất địa phương trong một khoảng nhỏ xung quanh điểm xét, nên một đỉnh đồi ở vùng thấp hoàn toàn có thể thấp hơn đáy thung lũng ở vùng núi cao.'
            }
          ]
        },
        quizQuestions: [
          {
            id: 'm2_q1',
            questionHtml: '<b>Giá trị cực đại</b> của hàm số $y = -x^3 + 3x^2 + 1$ bằng bao nhiêu?',
            voiceQuestion: 'Câu hỏi 1 Mục 2: Giá trị cực đại của hàm số y bằng trừ x mũ 3 cộng 3 x bình cộng 1 bằng bao nhiêu?',
            options: [
              { label: 'A', html: '$2$' },
              { label: 'B', html: '$1$' },
              { label: 'C', html: '$5$' },
              { label: 'D', html: '$0$' }
            ],
            correct: 'C',
            hint1Html: 'Đề bài hỏi <b>"Giá trị cực đại"</b> (tức hỏi $y_{\\text{CĐ}}$, không phải $x$!). Em hãy tính $y\' = -3x^2 + 6x$ và giải $y\' = 0$ trước nhé!',
            hint1Voice: 'Chưa chính xác rồi! Đề hỏi giá trị cực đại tức là tìm y cực đại, không phải x đâu nhé. Em hãy tính y phẩy bằng trừ 3 x bình cộng 6 x và tìm nghiệm trước nào!',
            hint2Html: 'Ta có $y\' = -3x(x - 2) = 0 \\iff x = 0$ hoặc $x = 2$. Vì hệ số $a = -3 < 0$, $y\'$ đổi dấu $(+) \\to (-)$ tại $x = 2$. Thay $x = 2$ vào $y = -x^3 + 3x^2 + 1$ để ra kết quả!',
            hint2Voice: 'Gợi ý sát sườn: Nghiệm là x bằng 0 và x bằng 2. Đạo hàm đổi dấu từ dương sang âm tại x bằng 2. Em chỉ cần thay x bằng 2 vào công thức hàm số y để lấy đáp án!',
            explanationHtml: 'Ta có $y\' = -3x^2 + 6x = 0 \\iff x = 0$ hoặc $x = 2$. Do hệ số $a = -3 < 0$, $y\' > 0$ trên $(0; 2)$ và $y\' < 0$ trên $(2; +\\infty)$ $\\implies x_{\\text{CĐ}} = 2$. Thay vào hàm số: $y_{\\text{CĐ}} = -(2)^3 + 3(2)^2 + 1 = -8 + 12 + 1 = 5$ $\\implies$ Chọn <b>C</b>.',
            explanationVoice: 'Đáp án đúng là C, bằng 5. Tại x bằng 2 đạo hàm đổi dấu dương sang âm nên là điểm cực đại. Thay x bằng 2 vào hàm số ta được trừ 8 cộng 12 cộng 1 bằng 5.'
          },
          {
            id: 'm2_q2',
            questionHtml: 'Cho hàm số $y = f(x)$ liên tục trên $\\mathbb{R}$ có đạo hàm $f\'(x) = x(x - 1)^2(x + 3)^3$. Số điểm cực trị của hàm số $y = f(x)$ là:',
            voiceQuestion: 'Câu hỏi 2 Mục 2: Cho hàm số f x liên tục trên R có đạo hàm f phẩy x bằng x nhân x trừ 1 bình phương nhân x cộng 3 mũ 3. Số điểm cực trị của hàm số là bao nhiêu?',
            options: [
              { label: 'A', html: '$1$' },
              { label: 'B', html: '$3$' },
              { label: 'C', html: '$4$' },
              { label: 'D', html: '$2$' }
            ],
            correct: 'D',
            hint1Html: 'Số điểm cực trị bằng số lần $f\'(x)$ <b>ĐỔI DẤU</b> (tức số nghiệm <i>bội lẻ</i>), không phải tổng số nghiệm của $f\'(x) = 0$ đâu nhé!',
            hint1Voice: 'Thử lại nhé em! Số điểm cực trị bằng số lần đạo hàm đổi dấu qua nghiệm bội lẻ, không phải đếm tất cả các nghiệm đâu!',
            hint2Html: 'Giải $f\'(x) = 0$ có $x = 0$ (mũ $1$), $x = 1$ (mũ $2$ — bội chẵn!), $x = -3$ (mũ $3$). Nghiệm $x = 1$ không làm $f\'(x)$ đổi dấu $\\implies$ Chỉ còn mấy điểm đổi dấu?',
            hint2Voice: 'Gợi ý lần hai: Nhân tử x trừ 1 bình phương có số mũ chẵn bằng 2 nên qua x bằng 1 đạo hàm không đổi dấu. Vậy chỉ còn x bằng 0 mũ 1 và x bằng âm 3 mũ 3 là nghiệm bội lẻ thôi!',
            explanationHtml: '$f\'(x) = x^1 (x - 1)^2 (x + 3)^3 = 0$ có các nghiệm: $x = 0$ (bội $1$ - lẻ), $x = 1$ (bội $2$ - chẵn, không đổi dấu) và $x = -3$ (bội $3$ - lẻ). Vì $f\'(x)$ chỉ đổi dấu qua $2$ nghiệm bội lẻ là $x = 0$ và $x = -3$ nên hàm số có đúng <b>$2$ điểm cực trị</b> $\\implies$ Chọn <b>D</b>.',
            explanationVoice: 'Đáp án đúng là D: 2 điểm cực trị. Bởi vì nghiệm x bằng 1 là nghiệm bội chẵn mũ 2 nên đạo hàm không đổi dấu, chỉ có x bằng 0 và x bằng âm 3 làm đạo hàm đổi dấu.'
          },
          {
            id: 'm2_q3',
            questionHtml: 'Tọa độ <b>điểm cực tiểu có hoành độ dương</b> của đồ thị hàm số $y = x^4 - 2x^2 + 3$ là:',
            voiceQuestion: 'Câu hỏi 3 Mục 2: Tọa độ điểm cực tiểu có hoành độ dương của đồ thị hàm số y bằng x mũ 4 trừ 2 x bình cộng 3 là đáp án nào?',
            options: [
              { label: 'A', html: '$(1; 2)$' },
              { label: 'B', html: '$(0; 3)$' },
              { label: 'C', html: '$(-1; 2)$' },
              { label: 'D', html: '$(1; 3)$' }
            ],
            correct: 'A',
            hint1Html: 'Em hãy tính đạo hàm $y\' = 4x^3 - 4x = 4x(x^2 - 1)$ rồi kiểm tra dấu của $y\'$ khi đi qua các nghiệm để tìm điểm cực tiểu có $x > 0$ nhé!',
            hint1Voice: 'Chưa chuẩn rồi em! Em hãy tính đạo hàm y phẩy bằng 4 x mũ 3 trừ 4 x, tìm nghiệm dương làm đạo hàm đổi dấu từ âm sang dương nhé!',
            hint2Html: 'Với nghiệm dương $x = 1 > 0$, đạo hàm đổi dấu từ $(-)$ sang $(+)$ nên $x = 1$ là hoành độ điểm cực tiểu. Em hãy thay đúng $x = 1$ vào $y = x^4 - 2x^2 + 3$ để tìm tung độ $y$!',
            hint2Voice: 'Gợi ý sát sườn: Điểm cực tiểu có hoành độ dương là x bằng 1. Em hãy thay x bằng 1 vào hàm số y bằng x mũ 4 trừ 2 x bình cộng 3 để tính ra tung độ tương ứng!',
            explanationHtml: 'Ta có $y\' = 4x^3 - 4x = 4x(x - 1)(x + 1) = 0 \\iff x \\in \\{-1; 0; 1\\}$. Bảng biến thiên: qua $x = 1$, $y\'$ đổi dấu từ $(-)$ sang $(+)$ nên $x = 1$ là điểm cực tiểu có hoành độ dương. Thay vào hàm số: $y(1) = 1^4 - 2(1)^2 + 3 = 2$. Vậy tọa độ điểm cực tiểu cần tìm là $(1; 2)$ $\\implies$ Chọn <b>A</b>.',
            explanationVoice: 'Đáp án đúng là A: điểm 1 chấm phẩy 2. Đạo hàm y phẩy đổi dấu từ âm sang dương tại x bằng 1, và thay x bằng 1 vào hàm số ta được y bằng 1 trừ 2 cộng 3 bằng 2.'
          }
        ]
      }
    ]
  };

  return toan12Bai1;
});
