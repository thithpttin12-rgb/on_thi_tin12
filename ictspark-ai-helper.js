(function () {
  "use strict";

  // =========================================================================
  // 1. CẤU HÌNH DÙNG CHUNG CHO CẢ 28 BÀI HỌC (bai1.html -> bai28.html)
  // =========================================================================
  const CONFIG = {
    WORKER_URL: "https://ictspark-ia.thithpttin12.workers.dev/",
    LAB_URL: "/lab.html", // Đổi lại nếu trang Phòng Lab của bạn có tên file khác
    MAX_WRONG_ITEMS: 5,
    REQUEST_TIMEOUT_MS: 25000,
    CACHE_PREFIX: "ictspark_ai_tutor_v2_",
    CACHE_TTL_MS: 7 * 24 * 60 * 60 * 1000, // Lưu đệm 7 ngày
    LAB_SNIPPET_KEY: "ictspark_lab_snippet",

    RESULT_KEYWORDS: [
      "AI Phân Tích Khoa Học",
      "AI Phân Tích & Gợi Ý Ôn Tập",
      "Lộ Trình Học",
      "Hoàn thành bài kiểm tra"
    ]
  };

  const PANEL_ID = "ictspark-ai-helper-panel";
  const STYLE_ID = "ictspark-ai-helper-style";

  // =========================================================================
  // 2. CSS ĐỒNG BỘ TÔNG XANH DƯƠNG & FONT BE VIETNAM PRO CỦA ICTSPARK
  // =========================================================================
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${PANEL_ID} {
        margin-top: 20px;
        font-family: 'Be Vietnam Pro', system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        text-align: left;
      }
      #${PANEL_ID} *, #${PANEL_ID} *::before, #${PANEL_ID} *::after {
        box-sizing: border-box;
      }
      .isp-toolbar {
        background: linear-gradient(135deg, #eff6ff 0%, #f0f9ff 100%);
        border: 2px solid #93c5fd;
        border-radius: 20px;
        padding: 16px;
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.08);
      }
      .isp-toolbar-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 12px;
      }
      .isp-toolbar-title {
        font-size: 14px;
        font-weight: 800;
        color: #1e40af;
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .isp-toolbar-note {
        font-size: 12px;
        font-weight: 600;
        color: #2563eb;
        background: #ffffff;
        border: 1px solid #bfdbfe;
        padding: 3px 10px;
        border-radius: 999px;
      }
      .isp-actions {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .isp-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 100%;
        min-height: 52px;
        padding: 12px 16px;
        border-radius: 14px;
        font-size: 15px;
        font-weight: 800;
        line-height: 1.35;
        text-decoration: none;
        text-align: center;
        cursor: pointer;
        border: none;
        transition: transform 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
      }
      .isp-btn:active {
        transform: scale(0.985);
      }
      .isp-btn:disabled {
        opacity: 0.72;
        cursor: wait;
      }
      .isp-btn-primary {
        background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
        color: #ffffff;
        box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
      }
      .isp-btn-primary:hover:not(:disabled) {
        box-shadow: 0 8px 20px rgba(37, 99, 235, 0.42);
        transform: translateY(-1px);
      }
      .isp-btn-secondary {
        background: #ffffff;
        color: #1d4ed8;
        border: 2px solid #3b82f6;
        box-shadow: 0 4px 10px rgba(37, 99, 235, 0.08);
      }
      .isp-btn-secondary:hover {
        background: #dbeafe;
        transform: translateY(-1px);
      }
      .isp-card {
        display: none;
        margin-top: 16px;
        background: #ffffff;
        border: 2px solid #93c5fd;
        border-radius: 20px;
        overflow: hidden;
        box-shadow: 0 10px 26px rgba(30, 64, 175, 0.1);
        animation: ispFadeIn 0.22s ease-out;
      }
      .isp-card.is-visible {
        display: block;
      }
      .isp-card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
        padding: 14px 18px;
        background: linear-gradient(135deg, #1e40af 0%, #2563eb 60%, #0284c7 100%);
        color: #ffffff;
      }
      .isp-card-title {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
        line-height: 1.35;
      }
      .isp-badge {
        font-size: 12px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.2);
        color: #ffffff;
        white-space: nowrap;
      }
      .isp-card-body {
        padding: 18px;
        color: #0f172a;
        font-size: 16px;
        line-height: 1.7;
      }
      .isp-loading {
        display: flex;
        align-items: center;
        gap: 12px;
        color: #1d4ed8;
        font-weight: 700;
        font-size: 15px;
      }
      .isp-spinner {
        width: 22px;
        height: 22px;
        border: 3px solid #bfdbfe;
        border-top-color: #2563eb;
        border-radius: 50%;
        animation: ispSpin 0.8s linear infinite;
        flex-shrink: 0;
      }
      .isp-section-label {
        font-size: 14px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.03em;
        color: #1d4ed8;
        margin: 0 0 10px;
      }
      .isp-list {
        margin: 0 0 16px;
        padding-left: 22px;
        list-style-type: disc;
      }
      .isp-list li {
        margin-bottom: 10px;
        color: #1e293b;
        font-weight: 500;
      }
      .isp-list li::marker {
        color: #2563eb;
      }
      .isp-code {
        display: inline;
        padding: 1px 6px;
        border-radius: 6px;
        background: #e0f2fe;
        border: 1.5px solid #93c5fd;
        color: #1d4ed8;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.92em;
        font-weight: 700;
        word-break: break-word;
      }
      .isp-advice {
        background: linear-gradient(135deg, #eff6ff 0%, #f0f9ff 100%);
        border: 1.5px solid #bfdbfe;
        border-left: 5px solid #2563eb;
        border-radius: 12px;
        padding: 14px 16px;
        color: #1e3a8a;
        font-size: 15.5px;
        font-weight: 500;
        line-height: 1.65;
      }
      .isp-advice strong {
        color: #1d4ed8;
        font-weight: 800;
      }
      .isp-error {
        background: #fef2f2;
        border: 1.5px solid #fecaca;
        border-radius: 12px;
        padding: 14px 16px;
        color: #991b1b;
        font-size: 14.5px;
        font-weight: 600;
      }
      @keyframes ispSpin {
        to { transform: rotate(360deg); }
      }
      @keyframes ispFadeIn {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @media (max-width: 640px) {
        .isp-actions {
          grid-template-columns: 1fr;
        }
        .isp-btn {
          font-size: 14.5px;
          padding: 12px 14px;
        }
        .isp-card-body {
          padding: 14px;
          font-size: 15px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // 3. TIỆN ÍCH XỬ LÝ CHUỖI, BẢO MẬT HTML & BỘ NHỚ ĐỆM LOCALSTORAGE
  // =========================================================================
  function cleanText(str) {
    return String(str || "").replace(/\s+/g, " ").trim();
  }

  function stripHtml(html) {
    if (!html) return "";
    const div = document.createElement("div");
    div.innerHTML = String(html);
    return cleanText(div.textContent || div.innerText || "");
  }

  function truncate(str, maxLen) {
    const s = cleanText(str);
    return s.length > maxLen ? s.slice(0, maxLen - 1) + "…" : s;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatRichText(raw) {
    let safe = escapeHtml(raw);
    safe = safe.replace(/`([^`]+)`/g, '<code class="isp-code">$1</code>');
    safe = safe.replace(
      /(&lt;\/?[a-zA-Z!][a-zA-Z0-9-]*(?:\s+[^&]*?)?\/?&gt;)/g,
      '<code class="isp-code">$1</code>'
    );
    return safe;
  }

  function hashString(str) {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
      hash = ((hash << 5) + hash + str.charCodeAt(i)) >>> 0;
    }
    return hash.toString(36);
  }

  function buildCacheKey(lessonTitle, scoreText, wrongItems) {
    const pageKey = (window.location.pathname || "index").toLowerCase();
    const signature = wrongItems
      .map((w) => `${w.label}|${w.question.slice(0, 50)}`)
      .sort()
      .join("||");
    return CONFIG.CACHE_PREFIX + hashString(`${pageKey}::${lessonTitle}::${scoreText}::${signature}`);
  }

  function readCache(key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.data) return null;
      if (Date.now() - (parsed.savedAt || 0) > CONFIG.CACHE_TTL_MS) {
        window.localStorage.removeItem(key);
        return null;
      }
      return parsed.data;
    } catch (_) {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
    } catch (_) {
      // Bỏ qua nếu trình duyệt chặn hoặc đầy localStorage
    }
  }

  // =========================================================================
  // 4. ĐỌC DỮ LIỆU BÀI LÀM TỪ TRANG HIỆN TẠI (KHÔNG PHỤ THUỘC TÊN BIẾN RIÊNG)
  // =========================================================================
  function readPageQuizState() {
    let questions = null;
    let answers = null;
    let student = null;

    // Các file bai1.html..bai28.html dùng biến chung ở phạm vi script toàn cục
    try {
      if (typeof currentQuestions !== "undefined" && Array.isArray(currentQuestions) && currentQuestions.length > 0) {
        questions = currentQuestions;
      }
    } catch (_) {}

    try {
      if (typeof userAnswers !== "undefined" && userAnswers && typeof userAnswers === "object") {
        answers = userAnswers;
      }
    } catch (_) {}

    try {
      if (typeof currentStudent !== "undefined" && currentStudent && typeof currentStudent === "object") {
        student = currentStudent;
      }
    } catch (_) {}

    return { questions, answers, student };
  }

  function detectLessonTitle() {
    const { student } = readPageQuizState();
    if (student && cleanText(student.tenDe)) {
      return cleanText(student.tenDe);
    }

    const quizTitle = document.getElementById("quiz-title");
    if (quizTitle && cleanText(quizTitle.textContent)) {
      return cleanText(quizTitle.textContent);
    }

    const h1 = document.querySelector("h1");
    if (h1 && cleanText(h1.textContent)) {
      return cleanText(h1.textContent);
    }

    return cleanText(document.title.split("|")[0].replace(/\s*-\s*Tin học 12\s*$/i, "")) || "Tin học 12";
  }

  function detectScoreText(resultEl) {
    const scopeText = cleanText(resultEl ? resultEl.textContent : "");
    const m1 = scopeText.match(/(\d+(?:[.,]\d+)?)\s*\/\s*10/);
    if (m1 && m1[1]) {
      return `${m1[1].replace(",", ".")}/10`;
    }

    const m2 = scopeText.match(/(?:tổng\s*điểm|điểm(?:\s*của\s*em)?)\s*[:\-]?\s*(\d+(?:[.,]\d+)?)/i);
    if (m2 && m2[1]) {
      return `${m2[1].replace(",", ".")}/10`;
    }

    return "Chưa xác định";
  }

  // Chọn tối đa maxCount câu sai tiêu biểu: ưu tiên đa dạng chuyên đề & cân đối Phần I / Phần II
  function pickRepresentativeWrongItems(rawItems, maxCount) {
    if (rawItems.length <= maxCount) return rawItems;

    const selected = [];
    const usedIndices = new Set();

    // Bước 1: Lấy mỗi chuyên đề (topic) 1 câu đại diện trước (ưu tiên có cả Phần I và Phần II)
    const seenTopics = new Set();
    rawItems.forEach((item, idx) => {
      if (selected.length >= maxCount) return;
      const t = item._topic || "";
      if (t && !seenTopics.has(t)) {
        seenTopics.add(t);
        usedIndices.add(idx);
        selected.push(item);
      }
    });

    // Bước 2: Đảm bảo có ít nhất 1 câu Phần II (nếu học sinh có sai Phần II)
    const hasPart2Selected = selected.some((x) => /Phần\s*II/i.test(x.label));
    if (!hasPart2Selected) {
      const p2Idx = rawItems.findIndex((x, idx) => !usedIndices.has(idx) && /Phần\s*II/i.test(x.label));
      if (p2Idx !== -1) {
        if (selected.length >= maxCount) selected.pop();
        usedIndices.add(p2Idx);
        selected.push(rawItems[p2Idx]);
      }
    }

    // Bước 3: Bổ sung rải đều các câu còn lại cho đủ maxCount
    const remaining = rawItems.filter((_, idx) => !usedIndices.has(idx));
    const need = maxCount - selected.length;
    if (need > 0 && remaining.length > 0) {
      if (remaining.length <= need) {
        selected.push(...remaining);
      } else if (need === 1) {
        selected.push(remaining[0]);
      } else {
        const step = (remaining.length - 1) / (need - 1);
        for (let i = 0; i < need; i++) {
          selected.push(remaining[Math.round(i * step)]);
        }
      }
    }

    return selected.slice(0, maxCount);
  }

  // Lưu mã HTML/CSS câu Phần II sai đầu tiên để Phòng Lab có thể nạp sẵn nếu hỗ trợ
  function saveFirstWrongCodeForLab(questions, answers) {
    try {
      for (const q of questions) {
        if (q.type !== "tf_cluster" || !q.context || !Array.isArray(q.items)) continue;
        const hasWrong = q.items.some((it) => answers[q.id + "_" + it.id] !== it.correct);
        if (!hasWrong) continue;

        const tmp = document.createElement("div");
        tmp.innerHTML = q.context;
        const pre = tmp.querySelector("pre, code.code-block");
        if (pre && pre.textContent && pre.textContent.trim().length > 15) {
          window.localStorage.setItem(
            CONFIG.LAB_SNIPPET_KEY,
            JSON.stringify({
              lessonTitle: detectLessonTitle(),
              code: pre.textContent.trim(),
              savedAt: Date.now()
            })
          );
          return;
        }
      }
    } catch (_) {}
  }

  // TẦNG 1: Lấy chính xác từ dữ liệu câu hỏi & bài làm trên trang (chuẩn mẫu bai14.html)
  function collectWrongFromQuizState() {
    const { questions, answers } = readPageQuizState();
    if (!questions || !answers) return null;

    saveFirstWrongCodeForLab(questions, answers);

    const rawWrong = [];
    const letters = ["A", "B", "C", "D", "E", "F"];

    questions.forEach((q, qIdx) => {
      if (q.type === "single" || (Array.isArray(q.options) && typeof q.correct === "number")) {
        const uAns = answers[q.id];
        if (uAns !== q.correct) {
          const num = q.num || qIdx + 1;
          const questionText = truncate(
            stripHtml(q.question).replace(/^Câu\s*\d+\s*[.:]\s*/i, ""),
            220
          );
          const optText = Array.isArray(q.options) && q.options[q.correct] !== undefined
            ? stripHtml(q.options[q.correct])
            : "";
          const letter = letters[q.correct] ? `${letters[q.correct]}. ` : "";

          rawWrong.push({
            label: `Phần I - Câu ${num}`,
            question: questionText,
            correctAnswer: truncate(`${letter}${optText}`, 140),
            _topic: q.topic || ""
          });
        }
      } else if (q.type === "tf_cluster" && Array.isArray(q.items)) {
        const num = q.num || qIdx + 1;
        q.items.forEach((item, sIdx) => {
          const itemKey = item.id || String.fromCharCode(97 + sIdx);
          const uAns = answers[`${q.id}_${itemKey}`];
          if (uAns !== item.correct) {
            const stmtText = truncate(
              stripHtml(item.text).replace(/^[a-dA-D]\s*[.)]\s*/, ""),
              220
            );
            const ansWord = item.correct ? "Đúng" : "Sai";
            const explShort = item.expl
              ? stripHtml(item.expl).replace(/^(ĐÚNG|SAI)\s*[.:]\s*/i, "")
              : "";
            const correctAnswer = explShort
              ? truncate(`${ansWord} — ${explShort}`, 150)
              : ansWord;

            rawWrong.push({
              label: `Phần II - Câu ${num} ý ${itemKey}`,
              question: stmtText,
              correctAnswer,
              _topic: item.topic || q.topic || ""
            });
          }
        });
      }
    });

    return pickRepresentativeWrongItems(rawWrong, CONFIG.MAX_WRONG_ITEMS).map(
      ({ label, question, correctAnswer }) => ({ label, question, correctAnswer })
    );
  }

  // TẦNG 2 (Dự phòng): Đọc tóm tắt lỗi sai trực tiếp từ giao diện #result-content nếu trang dùng cấu trúc biến khác
  function collectWrongFromResultDOM(resultEl) {
    if (!resultEl) return [];
    const rawWrong = [];
    const cards = resultEl.querySelectorAll(".bg-white.p-4.rounded-2xl, [class*='rounded-2xl']");

    cards.forEach((card) => {
      const txt = cleanText(card.textContent);
      if (!/Câu sai\s*\/\s*chưa làm/i.test(txt)) return;

      const titleEl = card.querySelector("span.font-extrabold, h5, h4, strong");
      const topicName = titleEl ? cleanText(titleEl.textContent) : "Nội dung bài học";

      const p1Match = txt.match(/Phần\s*1\s*:\s*Câu\s*([0-9,\s]+)/i);
      if (p1Match && p1Match[1]) {
        p1Match[1]
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((num) => {
            rawWrong.push({
              label: `Phần I - Câu ${num}`,
              question: `Câu ${num} thuộc chuyên đề: ${topicName}`,
              correctAnswer: `Kiến thức cốt lõi về ${topicName}`,
              _topic: topicName
            });
          });
      }

      const p2Match = txt.match(/Phần\s*2\s*:\s*([^•]+)/i);
      if (p2Match && p2Match[1]) {
        const regex = /Câu\s*(\d+)\s*\(([^)]+)\)/gi;
        let m;
        while ((m = regex.exec(p2Match[1])) !== null) {
          const qNum = m[1];
          const subs = m[2].split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
          subs.forEach((sub) => {
            rawWrong.push({
              label: `Phần II - Câu ${qNum} ý ${sub}`,
              question: `Ý ${sub} câu ${qNum} (Đúng/Sai) thuộc chuyên đề: ${topicName}`,
              correctAnswer: `Kiến thức cốt lõi về ${topicName}`,
              _topic: topicName
            });
          });
        }
      }
    });

    return pickRepresentativeWrongItems(rawWrong, CONFIG.MAX_WRONG_ITEMS).map(
      ({ label, question, correctAnswer }) => ({ label, question, correctAnswer })
    );
  }

  function getWrongItems(resultEl) {
    const fromState = collectWrongFromQuizState();
    if (Array.isArray(fromState)) {
      return fromState;
    }
    return collectWrongFromResultDOM(resultEl);
  }

  // =========================================================================
  // 5. GỌI CLOUDFLARE WORKER & HIỂN THỊ KẾT QUẢ CHUYÊN SÂU
  // =========================================================================
  function parseBullets(phanCanOn) {
    if (Array.isArray(phanCanOn)) {
      return phanCanOn.map((s) => cleanText(s).replace(/^[-*•]\s*/, "")).filter(Boolean);
    }
    return String(phanCanOn || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.replace(/^[-*•]\s*/, ""));
  }

  function renderLoading(cardEl) {
    cardEl.classList.add("is-visible");
    cardEl.innerHTML = `
      <div class="isp-card-header">
        <h4 class="isp-card-title">🤖 Gia sư AI chuyên sâu — ICT Spark</h4>
        <span class="isp-badge">Đang phân tích</span>
      </div>
      <div class="isp-card-body">
        <div class="isp-loading">
          <div class="isp-spinner"></div>
          <span>Gia sư AI đang phân tích các câu em làm sai để rút ra phần kiến thức cốt lõi cần ôn...</span>
        </div>
      </div>
    `;
  }

  function renderResult(cardEl, data, fromCache) {
    const bullets = parseBullets(data.phan_can_on);
    const bulletHtml = bullets.length
      ? bullets.map((item) => `<li>${formatRichText(item)}</li>`).join("")
      : `<li>Em hãy xem lại các khái niệm, cú pháp và quy tắc trọng tâm trong bài học này nhé.</li>`;

    const advice =
      cleanText(data.loi_khuyen_hoc) ||
      "Em hãy ôn kỹ các kiến thức cốt lõi phía trên, đối chiếu phần Giải thích rồi sang Phòng Lab thực hành lại nhé.";

    cardEl.classList.add("is-visible");
    cardEl.innerHTML = `
      <div class="isp-card-header">
        <h4 class="isp-card-title">🤖 Gia sư AI chuyên sâu — Kiến thức cốt lõi cần ôn</h4>
        <span class="isp-badge">${fromCache ? "⚡ Tải tức thì (0 token)" : "✨ Gia sư AI"}</span>
      </div>
      <div class="isp-card-body">
        <div class="isp-section-label">📌 Phần cốt lõi em cần củng cố ngay</div>
        <ul class="isp-list">${bulletHtml}</ul>
        <div class="isp-advice">
          <strong>💡 Lời khuyên học tập:</strong> ${formatRichText(advice)}
        </div>
      </div>
    `;
  }

  function renderError(cardEl, message) {
    cardEl.classList.add("is-visible");
    cardEl.innerHTML = `
      <div class="isp-card-header">
        <h4 class="isp-card-title">🤖 Gia sư AI chuyên sâu — ICT Spark</h4>
        <span class="isp-badge">Thông báo</span>
      </div>
      <div class="isp-card-body">
        <div class="isp-error">
          Không thể kết nối Gia sư AI lúc này: ${escapeHtml(message)}. Em hãy chờ vài giây rồi bấm thử lại nhé!
        </div>
      </div>
    `;
  }

  async function handleAskAI(btnEl, cardEl, resultContainer) {
    const lessonTitle = detectLessonTitle();
    const scoreText = detectScoreText(resultContainer);
    const wrongItems = getWrongItems(resultContainer);

    // Điểm tuyệt đối (không sai câu nào) -> phản hồi tức thì, tốn 0 token
    if (wrongItems.length === 0) {
      renderResult(
        cardEl,
        {
          phan_can_on: `- Em đã làm chính xác toàn bộ các câu hỏi của ${lessonTitle} và nắm vững kiến thức cốt lõi của bài!`,
          loi_khuyen_hoc: "Em hãy sang Phòng Lab để tự tay gõ và thử nghiệm mở rộng thêm các đoạn mã của bài học này nhé."
        },
        true
      );
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    // Kiểm tra bộ nhớ đệm localStorage -> nếu đã phân tích tổ hợp lỗi này thì hiện ngay trong 0,1 giây
    const cacheKey = buildCacheKey(lessonTitle, scoreText, wrongItems);
    const cached = readCache(cacheKey);
    if (cached) {
      renderResult(cardEl, cached, true);
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    btnEl.disabled = true;
    renderLoading(cardEl);
    cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

    try {
      const payload = {
        lessonTitle,
        scoreText,
        wrongItems
      };

      const res = await fetch(CONFIG.WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Máy chủ phản hồi mã lỗi ${res.status}`);
      }

      const normalized = {
        phan_can_on: data.phan_can_on || "",
        loi_khuyen_hoc: data.loi_khuyen_hoc || ""
      };

      writeCache(cacheKey, normalized);
      renderResult(cardEl, normalized, false);
    } catch (err) {
      const msg =
        err && err.name === "AbortError"
          ? "Kết nối quá thời gian chờ do mạng chậm"
          : (err && err.message) || "Đã có lỗi xảy ra";
      renderError(cardEl, msg);
    } finally {
      window.clearTimeout(timer);
      btnEl.disabled = false;
    }
  }

  // =========================================================================
  // 6. TỰ ĐỘNG PHÁT HIỆN BẢNG KẾT QUẢ & CHÈN KHU VỰC NÚT BẤM
  // =========================================================================
  function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.classList && el.classList.contains("hidden")) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    return true;
  }

  function findResultContainer() {
    // Ưu tiên 1: Cấu trúc chuẩn của bai1.html..bai28.html (#result-section > #result-content)
    const resultSection = document.getElementById("result-section");
    const resultContent = document.getElementById("result-content");
    if (resultSection && resultContent && isVisible(resultSection) && cleanText(resultContent.textContent).length > 30) {
      return resultContent;
    }

    // Ưu tiên 2: Dự phòng tìm theo từ khóa tiêu đề báo cáo AI trên giao diện
    const headings = document.querySelectorAll("h2, h3, h4, h5");
    for (const h of headings) {
      if (h.closest(`#${PANEL_ID}`)) continue;
      if (!isVisible(h)) continue;
      const txt = cleanText(h.textContent).toLowerCase();
      if (CONFIG.RESULT_KEYWORDS.some((kw) => txt.includes(kw.toLowerCase()))) {
        const container = h.closest("#result-content, .glass-card, section, article") || h.parentElement;
        if (container && container !== document.body && isVisible(container)) {
          return container;
        }
      }
    }

    return null;
  }

  function buildLabUrl() {
    const match = (window.location.pathname || "").match(/(bai\d+)/i);
    if (!match) return CONFIG.LAB_URL;
    const sep = CONFIG.LAB_URL.includes("?") ? "&" : "?";
    return `${CONFIG.LAB_URL}${sep}from=${encodeURIComponent(match[1].toLowerCase())}`;
  }

  function ensurePanelInjected() {
    const resultContainer = findResultContainer();
    if (!resultContainer) return;

    // Nếu panel đã nằm trong chính resultContainer hiện tại thì không chèn trùng
    if (resultContainer.querySelector(`#${PANEL_ID}`)) return;

    // Xóa panel cũ nếu còn sót ở vị trí khác
    const stray = document.getElementById(PANEL_ID);
    if (stray) stray.remove();

    injectStyles();

    const panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.innerHTML = `
      <div class="isp-toolbar">
        <div class="isp-toolbar-head">
          <span class="isp-toolbar-title">🚀 Trợ lý AI &amp; Thực hành chuyên sâu</span>
          <span class="isp-toolbar-note">ICT Spark 12</span>
        </div>
        <div class="isp-actions">
          <button type="button" class="isp-btn isp-btn-primary" id="isp-ask-ai-btn">
            🤖 Nhờ Gia sư AI chuyên sâu chỉ ra phần cốt lõi cần ôn
          </button>
          <a href="${escapeHtml(buildLabUrl())}" class="isp-btn isp-btn-secondary" id="isp-open-lab-btn">
            💻 Sang Phòng Lab thực hành sửa lỗi ngay
          </a>
        </div>
      </div>
      <div class="isp-card" id="isp-ai-result-card" aria-live="polite"></div>
    `;

    // Gắn ngay cuối #result-content (dưới khối AI Phân Tích & Gợi Ý Ôn Tập)
    resultContainer.appendChild(panel);

    const askBtn = panel.querySelector("#isp-ask-ai-btn");
    const resultCard = panel.querySelector("#isp-ai-result-card");
    askBtn.addEventListener("click", () => handleAskAI(askBtn, resultCard, resultContainer));
  }

  function startObserver() {
    ensurePanelInjected();

    let queued = false;
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(() => {
        queued = false;
        ensurePanelInjected();
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"]
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver);
  } else {
    startObserver();
  }
})();
