(function () {
  "use strict";

  // =========================================================================
  // 1. CẤU HÌNH DÙNG CHUNG CHO 28 BÀI HỌC & CÁC ĐỀ ÔN THI TỐT NGHIỆP
  // =========================================================================
  const CONFIG = {
    WORKER_URL: "https://" + "ictspark-ia.thithpttin12.workers.dev/",
    REPORT_URL: "https://" + "ictspark-ia.thithpttin12.workers.dev/report",
    MIN_SCORE_FOR_AI: 8.0,        // Chỉ mở khóa AI khi điểm >= 8.0
    SINGLE_ONLY_COUNT: 3,         // Chỉ sai Phần I -> tạo 3 câu 1 đáp án đúng
    TF_ONLY_COUNT: 2,             // Chỉ sai Phần II -> tạo 2 câu Đúng/Sai (mỗi câu 4 ý)
    MIXED_SINGLE_COUNT: 2,        // Sai cả 2 phần (hoặc 10/10) -> 2 câu Phần I
    MIXED_TF_COUNT: 1,            // + 1 câu Đúng/Sai Phần II
    REQUEST_TIMEOUT_MS: 45000,
    HISTORY_PREFIX: "ictspark_ai_seen_v8_",
    HISTORY_MAX_ITEMS: 30,
    HISTORY_TTL_MS: 14 * 24 * 60 * 60 * 1000,

    // Link dự phòng nếu trên trang kết quả chưa có sẵn nút Bảng điểm / Bảng xếp hạng
    SCOREBOARD_URL: "",
    LEADERBOARD_URL: ""
  };

  const PANEL_ID = "ictspark-ai-helper-panel";
  const STYLE_ID = "ictspark-ai-helper-style";
  let lastBreakdown = null;
  let lastScore = null;

  // =========================================================================
  // 2. CSS ĐỒNG BỘ TÔNG XANH DƯƠNG, MOBILE-FIRST & FONT BE VIETNAM PRO
  // =========================================================================
  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${PANEL_ID} {
        margin-top: 20px;
        padding-top: 18px;
        border-top: 2px dashed #bfdbfe;
        font-family: 'Be Vietnam Pro', system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        text-align: left;
      }
      #${PANEL_ID} *, #${PANEL_ID} *::before, #${PANEL_ID} *::after {
        box-sizing: border-box;
      }
      .isp-wrap {
        background: linear-gradient(135deg, #eff6ff 0%, #f0f9ff 100%);
        border: 2px solid #93c5fd;
        border-radius: 18px;
        padding: 16px;
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.08);
      }
      .isp-wrap.is-locked {
        background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
        border-color: #fcd34d;
        box-shadow: 0 6px 18px rgba(217, 119, 6, 0.08);
      }
      .isp-actions {
        display: grid;
        grid-template-columns: 1fr;
        gap: 10px;
      }
      .isp-mode-hint {
        margin-top: 10px;
        padding: 9px 12px;
        border-radius: 11px;
        background: rgba(255, 255, 255, 0.85);
        border: 1px solid #bfdbfe;
        color: #1e3a8a;
        font-size: 13.5px;
        font-weight: 600;
        line-height: 1.5;
      }
      .isp-lock-box { color: #78350f; }
      .isp-lock-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 16px;
        font-weight: 800;
        color: #92400e;
        margin: 0 0 8px;
      }
      .isp-lock-desc {
        margin: 0 0 14px;
        font-size: 14.5px;
        line-height: 1.6;
        color: #78350f;
      }
      .isp-lock-actions {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
        gap: 10px;
      }
      .isp-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 100%;
        min-height: 54px;
        padding: 13px 18px;
        border-radius: 14px;
        font-family: inherit;
        font-size: 15.5px;
        font-weight: 800;
        line-height: 1.35;
        text-align: center;
        text-decoration: none;
        cursor: pointer;
        border: none;
        transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
      }
      .isp-btn:active { transform: scale(0.985); }
      .isp-btn:disabled { opacity: 0.72; cursor: wait; }
      .isp-btn-ai {
        background: linear-gradient(135deg, #2563eb 0%, #4f46e5 100%);
        color: #ffffff;
        box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
      }
      .isp-btn-ai:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 8px 20px rgba(37, 99, 235, 0.42);
      }
      .isp-btn-sub {
        min-height: 44px;
        padding: 10px 14px;
        border-radius: 12px;
        font-size: 14px;
        font-weight: 700;
      }
      .isp-btn-redo {
        background: linear-gradient(135deg, #ea580c 0%, #f59e0b 100%);
        color: #ffffff;
        box-shadow: 0 4px 12px rgba(234, 88, 12, 0.25);
      }
      .isp-btn-score {
        background: #ffffff;
        color: #1d4ed8;
        border: 1.5px solid #93c5fd;
      }
      .isp-btn-rank {
        background: #ffffff;
        color: #7c3aed;
        border: 1.5px solid #c4b5fd;
      }
      .isp-btn-redo:hover, .isp-btn-score:hover, .isp-btn-rank:hover {
        transform: translateY(-1px);
      }
      .isp-card {
        display: none;
        margin-top: 14px;
        background: #ffffff;
        border: 2px solid #60a5fa;
        border-radius: 18px;
        overflow: hidden;
        box-shadow: 0 10px 24px rgba(30, 64, 175, 0.1);
        animation: ispFadeIn 0.22s ease-out;
      }
      .isp-card.is-open { display: block; }
      .isp-card-head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 13px 18px;
        background: linear-gradient(135deg, #1d4ed8 0%, #2563eb 60%, #0284c7 100%);
        color: #ffffff;
      }
      .isp-card-head h5 {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
      }
      .isp-card-body {
        padding: 16px 18px;
        color: #0f172a;
        font-size: 16px;
        line-height: 1.65;
      }
      .isp-loading-row {
        display: flex;
        align-items: center;
        gap: 12px;
        color: #1d4ed8;
        font-weight: 700;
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
      .isp-q-list {
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .isp-q-item {
        background: #f8fafc;
        border: 1.5px solid #cbd5e1;
        border-radius: 14px;
        padding: 15px;
      }
      .isp-q-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 8px;
        padding: 3px 10px;
        border-radius: 999px;
        font-size: 12.5px;
        font-weight: 800;
      }
      .isp-q-badge.is-single {
        background: #dbeafe;
        color: #1d4ed8;
      }
      .isp-q-badge.is-tf {
        background: #ede9fe;
        color: #6d28d9;
      }
      .isp-q-text {
        color: #dc2626;
        font-size: 16.5px;
        font-weight: 800;
        line-height: 1.55;
        margin-bottom: 12px;
      }
      .isp-code-block {
        margin: 0 0 12px;
        padding: 12px 14px;
        border-radius: 10px;
        background: #0f172a;
        color: #e2e8f0;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 14px;
        line-height: 1.55;
        overflow-x: auto;
        white-space: pre;
        border: 1px solid #334155;
      }
      .isp-code-chip {
        display: inline;
        padding: 1px 6px;
        border-radius: 6px;
        background: #e0f2fe;
        border: 1px solid #93c5fd;
        color: #1d4ed8;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.9em;
        font-weight: 700;
        word-break: break-word;
      }
      .isp-opt-list {
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .isp-opt-btn {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        width: 100%;
        padding: 12px 14px;
        border-radius: 11px;
        border: 1.5px solid #cbd5e1;
        background: #ffffff;
        color: #1e293b;
        font-family: inherit;
        font-size: 15.5px;
        font-weight: 500;
        line-height: 1.5;
        text-align: left;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .isp-opt-btn:hover:not(:disabled) {
        border-color: #3b82f6;
        background: #eff6ff;
      }
      .isp-opt-btn:disabled { cursor: default; }
      .isp-opt-letter {
        flex-shrink: 0;
        width: 26px;
        height: 26px;
        border-radius: 8px;
        background: #e2e8f0;
        color: #1e293b;
        font-size: 13.5px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        margin-top: 1px;
      }
      .isp-opt-btn.is-correct {
        background: #dcfce7;
        border-color: #16a34a;
        color: #14532d;
        font-weight: 700;
      }
      .isp-opt-btn.is-correct .isp-opt-letter {
        background: #16a34a;
        color: #ffffff;
      }
      .isp-opt-btn.is-wrong {
        background: #fee2e2;
        border-color: #dc2626;
        color: #7f1d1d;
        font-weight: 600;
      }
      .isp-opt-btn.is-wrong .isp-opt-letter {
        background: #dc2626;
        color: #ffffff;
      }
      .isp-opt-btn.is-muted { opacity: 0.6; }

      /* Giao diện Phần II: Đúng / Sai */
      .isp-tf-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .isp-tf-row {
        background: #ffffff;
        border: 1.5px solid #cbd5e1;
        border-radius: 12px;
        padding: 12px 13px;
      }
      .isp-tf-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }
      .isp-tf-stmt {
        flex: 1;
        font-size: 15.5px;
        line-height: 1.55;
        color: #1e293b;
      }
      .isp-tf-stmt strong {
        color: #1d4ed8;
        margin-right: 4px;
      }
      .isp-tf-btns {
        display: inline-flex;
        gap: 6px;
        flex-shrink: 0;
      }
      .isp-tf-btn {
        min-width: 66px;
        padding: 8px 12px;
        border-radius: 9px;
        border: 1.5px solid #cbd5e1;
        background: #f8fafc;
        color: #1e293b;
        font-family: inherit;
        font-size: 14px;
        font-weight: 800;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .isp-tf-btn:hover:not(:disabled) {
        border-color: #2563eb;
        background: #eff6ff;
        color: #1d4ed8;
      }
      .isp-tf-btn:disabled { cursor: default; }
      .isp-tf-btn.is-correct {
        background: #16a34a;
        border-color: #16a34a;
        color: #ffffff;
      }
      .isp-tf-btn.is-wrong {
        background: #dc2626;
        border-color: #dc2626;
        color: #ffffff;
      }
      .isp-tf-btn.is-muted { opacity: 0.45; }

      .isp-explain {
        display: none;
        margin-top: 10px;
        padding: 11px 13px;
        border-radius: 10px;
        font-size: 14.5px;
        line-height: 1.6;
        border-left: 5px solid #16a34a;
        background: #f0fdf4;
        color: #1e293b;
        animation: ispFadeIn 0.18s ease-out;
      }
      .isp-explain.is-open { display: block; }
      .isp-explain.is-wrong-exp {
        border-left-color: #ea580c;
        background: #fff7ed;
      }

      /* Nút & khung báo nghi ngờ AI trả lời sai */
      .isp-report-bar {
        margin-top: 12px;
        padding-top: 10px;
        border-top: 1px dashed #cbd5e1;
        display: flex;
        justify-content: flex-end;
      }
      .isp-report-toggle {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 6px 11px;
        border-radius: 8px;
        border: 1px solid #fca5a5;
        background: #fef2f2;
        color: #b91c1c;
        font-family: inherit;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .isp-report-toggle:hover:not(:disabled) {
        background: #fee2e2;
        border-color: #ef4444;
      }
      .isp-report-toggle:disabled {
        background: #ecfdf5;
        border-color: #86efac;
        color: #15803d;
        cursor: default;
      }
      .isp-report-box {
        display: none;
        margin-top: 10px;
        padding: 12px;
        border-radius: 10px;
        background: #fff7ed;
        border: 1.5px solid #fdba74;
      }
      .isp-report-box.is-open { display: block; }
      .isp-report-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #9a3412;
      }
      .isp-report-box select,
      .isp-report-box input {
        width: 100%;
        margin-top: 6px;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        font-family: inherit;
        font-size: 14px;
        background: #ffffff;
        color: #0f172a;
      }
      .isp-report-actions {
        margin-top: 8px;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .isp-report-send {
        padding: 7px 13px;
        border-radius: 8px;
        border: none;
        background: #dc2626;
        color: #ffffff;
        font-family: inherit;
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .isp-report-send:disabled { opacity: 0.65; cursor: wait; }
      .isp-report-cancel {
        padding: 7px 12px;
        border-radius: 8px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #475569;
        font-family: inherit;
        font-size: 13.5px;
        font-weight: 600;
        cursor: pointer;
      }

      .isp-quiz-footer {
        margin-top: 16px;
        padding: 13px 15px;
        border-radius: 12px;
        background: #eff6ff;
        border: 1.5px solid #bfdbfe;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .isp-score-status {
        font-size: 15px;
        font-weight: 700;
        color: #1e3a8a;
      }
      .isp-regen-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 9px 14px;
        border-radius: 10px;
        border: 1.5px solid #2563eb;
        background: #ffffff;
        color: #1d4ed8;
        font-family: inherit;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .isp-regen-btn:hover:not(:disabled) {
        background: #2563eb;
        color: #ffffff;
      }
      .isp-regen-btn:disabled {
        opacity: 0.65;
        cursor: wait;
      }
      .isp-error-box {
        background: #fef2f2;
        border: 1.5px solid #fecaca;
        border-radius: 12px;
        padding: 12px 14px;
        color: #991b1b;
        font-weight: 600;
        font-size: 14.5px;
        line-height: 1.6;
      }
      @keyframes ispSpin { to { transform: rotate(360deg); } }
      @keyframes ispFadeIn {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @media (max-width: 640px) {
        .isp-btn { font-size: 14.5px; padding: 12px; }
        .isp-card-body { padding: 14px; font-size: 15px; }
        .isp-q-text { font-size: 15.5px; }
        .isp-opt-btn { font-size: 15px; padding: 11px 12px; }
        .isp-tf-top { flex-direction: column; }
        .isp-tf-btns { width: 100%; }
        .isp-tf-btn { flex: 1; }
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // 3. TIỆN ÍCH XỬ LÝ CHUỖI, ĐIỂM SỐ & LỊCH SỬ CÂU ĐÃ HỌC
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
    const safe = escapeHtml(raw);
    return safe.replace(
      /`([^`]+)`|(&lt;\/?[a-zA-Z!][a-zA-Z0-9-]*(?:\s+[^&<>]*?)?\/?&gt;)/g,
      (_, backtickCode, htmlTag) => `<code class="isp-code-chip">${backtickCode || htmlTag}</code>`
    );
  }

  function hashKey(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    }
    return h.toString(36);
  }

  function parseScoreNumber(val) {
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string") {
      const n = parseFloat(val.replace(",", ".").trim());
      if (Number.isFinite(n)) return n;
    }
    return null;
  }

  function isScoreEligibleForAI(scoreNum) {
    if (typeof scoreNum !== "number" || !Number.isFinite(scoreNum)) return false;
    return Math.round(scoreNum * 1000) / 1000 >= CONFIG.MIN_SCORE_FOR_AI;
  }

  function parseBool(val) {
    if (typeof val === "boolean") return val;
    if (typeof val === "number") return val === 1 ? true : val === 0 ? false : null;
    const s = cleanText(val).toLowerCase();
    if (["true", "đúng", "dung", "đ", "d", "1", "yes"].includes(s)) return true;
    if (["false", "sai", "s", "0", "no"].includes(s)) return false;
    return null;
  }

  function getStudentHistoryKey(student) {
    const pagePath = (window.location.pathname || "lesson").toLowerCase();
    const sName = cleanText((student && (student.hoTen || student.name || student.ten)) || "");
    const sClass = cleanText((student && (student.lop || student.className)) || "");
    return CONFIG.HISTORY_PREFIX + hashKey(`${pagePath}::${sName.toLowerCase()}::${sClass.toLowerCase()}`);
  }

  function readStudentHistory(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return { seen: [], round: 0 };
      const obj = JSON.parse(raw);
      if (!obj || Date.now() - (obj.updatedAt || 0) > CONFIG.HISTORY_TTL_MS) {
        localStorage.removeItem(key);
        return { seen: [], round: 0 };
      }
      return {
        seen: Array.isArray(obj.seen) ? obj.seen : [],
        round: Number.isInteger(obj.round) ? obj.round : 0
      };
    } catch (_) {
      return { seen: [], round: 0 };
    }
  }

  function saveStudentHistory(key, seen, round) {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          seen: seen.slice(-CONFIG.HISTORY_MAX_ITEMS),
          round,
          updatedAt: Date.now()
        })
      );
    } catch (_) {}
  }

  // =========================================================================
  // 4. ĐỌC DỮ LIỆU BÀI LÀM, TÁCH RIÊNG PHẦN I (1 ĐÁP ÁN) & PHẦN II (ĐÚNG/SAI)
  // =========================================================================
  function getPageState() {
    let questions = [];
    let answers = {};
    let topicMeta = {};
    let student = {};

    try { if (typeof currentQuestions !== "undefined" && Array.isArray(currentQuestions)) questions = currentQuestions; } catch (_) {}
    if (!questions.length && Array.isArray(window.examQuestions)) questions = window.examQuestions;
    if (!questions.length && Array.isArray(window.quizQuestions)) questions = window.quizQuestions;

    try { if (typeof userAnswers !== "undefined" && userAnswers) answers = userAnswers; } catch (_) {}
    if (!Object.keys(answers).length && window.studentAnswers) answers = window.studentAnswers;

    try { if (typeof TOPIC_META !== "undefined" && TOPIC_META) topicMeta = TOPIC_META; } catch (_) {}
    try { if (typeof currentStudent !== "undefined" && currentStudent) student = currentStudent; } catch (_) {}

    return { questions, answers, topicMeta, student };
  }

  function detectLessonTitle(student) {
    if (student && cleanText(student.tenDe)) return cleanText(student.tenDe);
    const quizTitle = document.getElementById("quiz-title");
    if (quizTitle && cleanText(quizTitle.textContent)) return cleanText(quizTitle.textContent);
    const h1 = document.querySelector("h1");
    if (h1 && cleanText(h1.textContent)) return cleanText(h1.textContent);
    return cleanText(document.title.split("|")[0].replace(/\s*-\s*Tin học 12\s*$/i, "")) || "Tin học 12";
  }

  function extractScoreFromResult(resultEl, totalItems, totalCorrect) {
    const fromBreakdown = lastBreakdown ? parseScoreNumber(lastBreakdown.total) : null;
    if (fromBreakdown !== null) return fromBreakdown;

    const fromArg = parseScoreNumber(lastScore);
    if (fromArg !== null) return fromArg;

    if (resultEl) {
      const txt = cleanText(resultEl.textContent);
      const m1 = txt.match(/(\d+(?:[.,]\d+)?)\s*\/\s*10/);
      if (m1) {
        const n = parseScoreNumber(m1[1]);
        if (n !== null) return n;
      }
      const m2 = txt.match(/(?:điểm(?:\s*số|\s*tổng|\s*của\s*em)?\s*[:\-]\s*)(\d+(?:[.,]\d+)?)/i);
      if (m2) {
        const n = parseScoreNumber(m2[1]);
        if (n !== null && n <= 10) return n;
      }
    }

    if (totalItems > 0) {
      return Number(((totalCorrect / totalItems) * 10).toFixed(2));
    }
    return null;
  }

  function pickRoundTargets(topicsList, count, roundIndex) {
    if (!topicsList.length || count <= 0) return [];
    const targets = [];
    const topicCount = topicsList.length;

    for (let i = 0; i < count; i++) {
      const topicIdx = (roundIndex * count + i) % topicCount;
      const topic = topicsList[topicIdx];
      const itemIdx = (roundIndex + i) % topic.wrongItems.length;
      const item = topic.wrongItems[itemIdx];
      targets.push({
        part: item.part,
        questionType: item.questionType,
        topic: topic.name,
        label: item.label,
        context: item.context || "",
        question: item.question,
        correctAnswer: item.correctAnswer
      });
    }
    return targets;
  }

  function buildQuestionPlanForRound(analysis, roundIndex) {
    const hasSingleWrong = analysis.singleTopicsWithErrors.length > 0;
    const hasTfWrong = analysis.tfTopicsWithErrors.length > 0;

    if (hasSingleWrong && !hasTfWrong) {
      const singleTargets = pickRoundTargets(
        analysis.singleTopicsWithErrors,
        CONFIG.SINGLE_ONLY_COUNT,
        roundIndex
      );
      return {
        mode: "single_only",
        modeLabel: `Em có câu sai ở Phần I → AI sẽ tạo ${CONFIG.SINGLE_ONLY_COUNT} câu Trắc nghiệm 1 đáp án đúng bám sát phần sai.`,
        slots: [{ type: "single", count: CONFIG.SINGLE_ONLY_COUNT }],
        singleTargets,
        tfTargets: [],
        targets: singleTargets
      };
    }

    if (!hasSingleWrong && hasTfWrong) {
      const tfTargetCount = Math.min(8, Math.max(4, analysis.totalTfWrong));
      const tfTargets = pickRoundTargets(
        analysis.tfTopicsWithErrors,
        tfTargetCount,
        roundIndex
      );
      return {
        mode: "tf_only",
        modeLabel: `Em có ý sai ở Phần II → AI sẽ tạo ${CONFIG.TF_ONLY_COUNT} câu Trắc nghiệm Đúng/Sai (mỗi câu 4 ý) bám sát phần sai.`,
        slots: [{ type: "tf_cluster", count: CONFIG.TF_ONLY_COUNT }],
        singleTargets: [],
        tfTargets,
        targets: tfTargets
      };
    }

    if (hasSingleWrong && hasTfWrong) {
      const singleTargets = pickRoundTargets(
        analysis.singleTopicsWithErrors,
        CONFIG.MIXED_SINGLE_COUNT,
        roundIndex
      );
      const tfTargetCount = Math.min(4, Math.max(2, analysis.totalTfWrong));
      const tfTargets = pickRoundTargets(
        analysis.tfTopicsWithErrors,
        tfTargetCount,
        roundIndex
      );
      return {
        mode: "mixed",
        modeLabel: `Em có câu sai ở cả Phần I và Phần II → AI sẽ tạo ${CONFIG.MIXED_SINGLE_COUNT} câu 1 đáp án đúng + ${CONFIG.MIXED_TF_COUNT} câu Đúng/Sai bám sát phần sai.`,
        slots: [
          { type: "single", count: CONFIG.MIXED_SINGLE_COUNT },
          { type: "tf_cluster", count: CONFIG.MIXED_TF_COUNT }
        ],
        singleTargets,
        tfTargets,
        targets: singleTargets.concat(tfTargets)
      };
    }

    return {
      mode: "advanced_mixed",
      modeLabel: `Xuất sắc! Em làm đúng hết → AI sẽ tạo ${CONFIG.MIXED_SINGLE_COUNT} câu 1 đáp án đúng + ${CONFIG.MIXED_TF_COUNT} câu Đúng/Sai nâng cao.`,
      slots: [
        { type: "single", count: CONFIG.MIXED_SINGLE_COUNT },
        { type: "tf_cluster", count: CONFIG.MIXED_TF_COUNT }
      ],
      singleTargets: [],
      tfTargets: [],
      targets: []
    };
  }

  function analyzeLessonResult(resultEl) {
    const { questions, answers, topicMeta, student } = getPageState();
    const lessonTitle = detectLessonTitle(student);
    const letters = ["A", "B", "C", "D", "E", "F"];

    const singleByTopic = {};
    const singleTopicOrder = [];
    const tfByTopic = {};
    const tfTopicOrder = [];

    const ensureBucket = (map, order, key) => {
      const k = key || "general";
      if (!map[k]) {
        order.push(k);
        const metaName =
          (topicMeta[k] && topicMeta[k].name) ||
          (lastBreakdown && Array.isArray(lastBreakdown.topicStats) &&
            (lastBreakdown.topicStats.find((t) => t.key === k) || {}).name) ||
          "Kiến thức trọng tâm bài học";
        map[k] = {
          key: k,
          name: metaName,
          total: 0,
          correct: 0,
          wrongItems: []
        };
      }
      return map[k];
    };

    let totalItems = 0;
    let totalCorrect = 0;
    let totalSingleWrong = 0;
    let totalTfWrong = 0;

    questions.forEach((q, qIdx) => {
      if (q.type === "single" || (Array.isArray(q.options) && typeof q.correct === "number")) {
        totalItems++;
        const bucket = ensureBucket(singleByTopic, singleTopicOrder, q.topic);
        bucket.total++;
        const uAns = answers[q.id];
        if (uAns === q.correct) {
          totalCorrect++;
          bucket.correct++;
        } else {
          totalSingleWrong++;
          const num = q.num || qIdx + 1;
          const qText = truncate(stripHtml(q.question).replace(/^Câu\s*\d+\s*[.:]\s*/i, ""), 190);
          const optText = q.options && q.options[q.correct] !== undefined ? stripHtml(q.options[q.correct]) : "";
          const prefix = letters[q.correct] ? `${letters[q.correct]}. ` : "";
          bucket.wrongItems.push({
            part: "single",
            questionType: "single",
            label: `Phần I - Câu ${num}`,
            context: "",
            question: qText,
            correctAnswer: truncate(prefix + optText, 120)
          });
        }
      } else if ((q.type === "tf_cluster" || q.type === "true_false") && Array.isArray(q.items)) {
        const num = q.num || qIdx + 1;
        const sharedContext = truncate(
          stripHtml(q.context || q.question || q.stem || "").replace(/^Câu\s*\d+\s*[.:]\s*/i, ""),
          180
        );
        q.items.forEach((item, sIdx) => {
          totalItems++;
          const bucket = ensureBucket(tfByTopic, tfTopicOrder, item.topic || q.topic);
          bucket.total++;
          const itemId = item.id || String.fromCharCode(97 + sIdx);
          const uAns = answers[`${q.id}_${itemId}`];
          if (uAns === item.correct) {
            totalCorrect++;
            bucket.correct++;
          } else {
            totalTfWrong++;
            const stmt = truncate(stripHtml(item.text).replace(/^[a-dA-D]\s*[.)]\s*/, ""), 190);
            const ansWord = item.correct ? "Đúng" : "Sai";
            const expl = item.expl ? stripHtml(item.expl).replace(/^(ĐÚNG|SAI)\s*[.:]\s*/i, "") : "";
            bucket.wrongItems.push({
              part: "tf",
              questionType: "tf_cluster",
              label: `Phần II - Câu ${num} ý ${itemId}`,
              context: sharedContext,
              question: stmt,
              correctAnswer: expl ? truncate(`${ansWord} — ${expl}`, 120) : ansWord
            });
          }
        });
      }
    });

    const singleTopicsWithErrors = singleTopicOrder
      .map((k) => singleByTopic[k])
      .filter((t) => t && t.wrongItems.length > 0);

    const tfTopicsWithErrors = tfTopicOrder
      .map((k) => tfByTopic[k])
      .filter((t) => t && t.wrongItems.length > 0);

    const scoreNum = extractScoreFromResult(resultEl, totalItems, totalCorrect);
    const totalWrong = totalSingleWrong + totalTfWrong;
    const scoreDisplay = scoreNum !== null ? `${scoreNum.toFixed(2)}/10` : "";

    const studentSeed = hashKey(
      `${cleanText((student && (student.hoTen || student.name)) || "hs")}-${cleanText((student && student.lop) || "")}-${Math.random()}`
    );

    const analysis = {
      lessonTitle,
      student,
      scoreNum,
      scoreDisplay,
      scoreText: totalItems > 0 ? `${scoreDisplay} (sai ${totalWrong}/${totalItems})` : scoreDisplay,
      isEligible: isScoreEligibleForAI(scoreNum),
      totalSingleWrong,
      totalTfWrong,
      singleTopicsWithErrors,
      tfTopicsWithErrors,
      historyKey: getStudentHistoryKey(student),
      studentSeed
    };

    analysis.previewPlan = buildQuestionPlanForRound(analysis, 0);
    return analysis;
  }

  // =========================================================================
  // 5. ĐIỀU HƯỚNG THÔNG MINH KHI ĐIỂM < 8 (LÀM LẠI / BẢNG ĐIỂM / XẾP HẠNG)
  // =========================================================================
  function findExistingActionElement(keywords) {
    const candidates = Array.from(document.querySelectorAll("button, a"));
    for (const el of candidates) {
      if (el.closest(`#${PANEL_ID}`)) continue;
      if (el.offsetParent === null && !el.closest("#result-section")) continue;
      const text = cleanText(el.textContent).toLowerCase();
      const idClass = `${el.id || ""} ${el.className || ""} ${el.getAttribute("href") || ""}`.toLowerCase();
      if (keywords.some((kw) => text.includes(kw) || idClass.includes(kw))) {
        return el;
      }
    }
    return null;
  }

  function triggerRedoAction() {
    const nativeBtn = findExistingActionElement(["làm lại", "thi lại", "thử lại", "restart", "reset-quiz", "retry"]);
    if (nativeBtn) {
      nativeBtn.click();
      return;
    }
    if (typeof window.resetQuiz === "function") {
      window.resetQuiz();
      return;
    }
    if (typeof window.restartQuiz === "function") {
      window.restartQuiz();
      return;
    }
    window.location.reload();
  }

  function triggerLinkOrButtonAction(keywords, fallbackUrl) {
    const nativeEl = findExistingActionElement(keywords);
    if (nativeEl) {
      nativeEl.click();
      return true;
    }
    if (fallbackUrl) {
      window.open(fallbackUrl, "_blank", "noopener");
      return true;
    }
    return false;
  }

  // =========================================================================
  // 6. CHUẨN HÓA & HIỂN THỊ 2 DẠNG CÂU HỎI + NÚT NGHI NGỜ AI TRẢ LỜI SAI
  // =========================================================================
  function normalizeAIQuestion(raw) {
    if (!raw || typeof raw !== "object") return null;
    const rawType = cleanText(raw.type || raw.questionType || "").toLowerCase();

    const rawItems = Array.isArray(raw.items)
      ? raw.items
      : Array.isArray(raw.statements)
      ? raw.statements
      : null;

    if (
      rawItems &&
      rawItems.length > 0 &&
      (rawType === "tf_cluster" || rawType === "true_false" || rawType === "tf" || !Array.isArray(raw.options))
    ) {
      const items = rawItems
        .map((it, idx) => {
          const correctBool = parseBool(
            it.correct !== undefined ? it.correct : it.isCorrect !== undefined ? it.isCorrect : it.answer
          );
          const text = cleanText(it.text || it.statement || it.content || "");
          if (!text || correctBool === null) return null;
          return {
            id: cleanText(it.id || String.fromCharCode(97 + idx)).toLowerCase(),
            text,
            correct: correctBool,
            explanation: cleanText(it.explanation || it.expl || "")
          };
        })
        .filter(Boolean);

      if (items.length > 0) {
        return {
          type: "tf_cluster",
          topic: cleanText(raw.topic || "Tin học 12"),
          question: cleanText(raw.question || raw.stem || raw.context || "Em hãy xác định tính Đúng/Sai của các nhận định sau:"),
          code: raw.code ? String(raw.code) : "",
          items
        };
      }
    }

    const opts = Array.isArray(raw.options) ? raw.options.slice(0, 4).map((o) => cleanText(o)) : [];
    let correctIdx = Number(raw.correctIndex);
    if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx >= opts.length) {
      const letterMap = { A: 0, B: 1, C: 2, D: 3 };
      const ansKey = cleanText(raw.correctAnswer || raw.answer || "").toUpperCase().charAt(0);
      if (ansKey in letterMap) correctIdx = letterMap[ansKey];
    }

    if (opts.length >= 2 && Number.isInteger(correctIdx) && correctIdx >= 0 && correctIdx < opts.length) {
      return {
        type: "single",
        topic: cleanText(raw.topic || "Tin học 12"),
        question: cleanText(raw.question || ""),
        code: raw.code ? String(raw.code) : "",
        options: opts,
        correctIndex: correctIdx,
        explanation: cleanText(raw.explanation || "")
      };
    }

    return null;
  }

  function renderLoading(cardEl) {
    cardEl.classList.add("is-open");
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>🤖 Gia sư AI</h5>
      </div>
      <div class="isp-card-body">
        <div class="isp-loading-row">
          <div class="isp-spinner"></div>
          <span>⏳ Gia sư AI đang tạo câu hỏi bám sát phần em cần ôn...</span>
        </div>
      </div>
    `;
  }

  function renderError(cardEl, message, onRetry) {
    cardEl.classList.add("is-open");
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>🤖 Gia sư AI</h5>
      </div>
      <div class="isp-card-body">
        <div class="isp-error-box">⚠️ ${message}</div>
        ${onRetry ? `<div style="margin-top:12px;"><button type="button" class="isp-regen-btn" id="isp-retry-btn">🔄 Thử tạo lại câu hỏi</button></div>` : ""}
      </div>
    `;
    if (onRetry) {
      const retryBtn = cardEl.querySelector("#isp-retry-btn");
      if (retryBtn) retryBtn.addEventListener("click", onRetry);
    }
  }

  function buildReportWidgetHtml(qIdx) {
    return `
      <div class="isp-report-bar">
        <button type="button" class="isp-report-toggle" data-rq="${qIdx}">
          🚩 Nghi ngờ AI trả lời sai
        </button>
      </div>
      <div class="isp-report-box" id="isp-report-box-${qIdx}">
        <div class="isp-report-title">Gửi câu hỏi này để giáo viên kiểm chứng và chuẩn hóa vào kho D1:</div>
        <select id="isp-report-reason-${qIdx}">
          <option value="Đáp án AI chấm chưa đúng">Đáp án AI chấm chưa đúng</option>
          <option value="Giải thích chưa chính xác hoặc khó hiểu">Giải thích chưa chính xác hoặc khó hiểu</option>
          <option value="Đề bài thiếu dữ kiện hoặc lỗi hiển thị">Đề bài thiếu dữ kiện hoặc lỗi hiển thị</option>
          <option value="Lý do khác">Lý do khác</option>
        </select>
        <input type="text" id="isp-report-note-${qIdx}" maxlength="250" placeholder="Ghi chú thêm cho cô giáo (ví dụ: ý b phải là Sai vì...)" />
        <div class="isp-report-actions">
          <button type="button" class="isp-report-cancel" data-rc="${qIdx}">Hủy</button>
          <button type="button" class="isp-report-send" data-rs="${qIdx}">Gửi kiểm chứng</button>
        </div>
      </div>
    `;
  }

  function renderAIQuiz(cardEl, rawQuestions, errorMsg, analysis, onRegenerate) {
    const questions = (Array.isArray(rawQuestions) ? rawQuestions : [])
      .map(normalizeAIQuestion)
      .filter(Boolean);

    if (!questions.length) {
      renderError(
        cardEl,
        escapeHtml(errorMsg || "AI đang bận, em hãy bấm thử lại sau vài giây nhé!"),
        onRegenerate
      );
      return;
    }

    const letters = ["A", "B", "C", "D"];
    let totalChecks = 0;

    const qHtml = questions
      .map((q, qIdx) => {
        const codeBlock = q.code
          ? `<pre class="isp-code-block"><code>${escapeHtml(q.code)}</code></pre>`
          : "";

        if (q.type === "tf_cluster") {
          totalChecks += q.items.length;
          return `
            <div class="isp-q-item" data-qidx="${qIdx}" data-qtype="tf_cluster">
              <div class="isp-q-badge is-tf">Phần II • Trắc nghiệm Đúng / Sai</div>
              <div class="isp-q-text">Câu ${qIdx + 1}: ${formatRichText(q.question)}</div>
              ${codeBlock}
              <div class="isp-tf-list">
                ${q.items
                  .map(
                    (it, sIdx) => `
                    <div class="isp-tf-row" data-q="${qIdx}" data-s="${sIdx}">
                      <div class="isp-tf-top">
                        <div class="isp-tf-stmt">
                          <strong>${escapeHtml(it.id)})</strong> ${formatRichText(it.text)}
                        </div>
                        <div class="isp-tf-btns">
                          <button type="button" class="isp-tf-btn" data-q="${qIdx}" data-s="${sIdx}" data-val="true">Đúng</button>
                          <button type="button" class="isp-tf-btn" data-q="${qIdx}" data-s="${sIdx}" data-val="false">Sai</button>
                        </div>
                      </div>
                      <div class="isp-explain" id="isp-tf-exp-${qIdx}-${sIdx}"></div>
                    </div>
                  `
                  )
                  .join("")}
              </div>
              ${buildReportWidgetHtml(qIdx)}
            </div>
          `;
        }

        totalChecks += 1;
        return `
          <div class="isp-q-item" data-qidx="${qIdx}" data-qtype="single">
            <div class="isp-q-badge is-single">Phần I • Trắc nghiệm 1 đáp án đúng</div>
            <div class="isp-q-text">Câu ${qIdx + 1}: ${formatRichText(q.question)}</div>
            ${codeBlock}
            <div class="isp-opt-list">
              ${q.options
                .map(
                  (opt, optIdx) => `
                  <button type="button" class="isp-opt-btn" data-q="${qIdx}" data-opt="${optIdx}">
                    <span class="isp-opt-letter">${letters[optIdx]}</span>
                    <span>${formatRichText(opt)}</span>
                  </button>
                `
                )
                .join("")}
            </div>
            <div class="isp-explain" id="isp-explain-${qIdx}"></div>
            ${buildReportWidgetHtml(qIdx)}
          </div>
        `;
      })
      .join("");

    cardEl.classList.add("is-open");
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>🤖 Gia sư AI — Câu hỏi luyện tập theo phần sai</h5>
      </div>
      <div class="isp-card-body">
        <div class="isp-q-list">${qHtml}</div>
        <div class="isp-quiz-footer">
          <div class="isp-score-status" id="isp-quiz-status">
            📝 Đã trả lời: 0/${totalChecks} mục
          </div>
          <button type="button" class="isp-regen-btn" id="isp-regen-btn">
            🔄 Tạo bộ câu hỏi mới
          </button>
        </div>
      </div>
    `;

    const answeredKeys = new Set();
    let correctChecks = 0;
    const statusEl = cardEl.querySelector("#isp-quiz-status");

    function updateStatus() {
      if (!statusEl) return;
      if (answeredKeys.size < totalChecks) {
        statusEl.textContent = `📝 Đã trả lời: ${answeredKeys.size}/${totalChecks} mục (Đúng ${correctChecks})`;
      } else if (correctChecks === totalChecks) {
        statusEl.textContent = `🎉 Xuất sắc! Em đã trả lời đúng ${correctChecks}/${totalChecks} mục!`;
      } else {
        statusEl.textContent = `📊 Hoàn thành: Đúng ${correctChecks}/${totalChecks} mục`;
      }
    }

    // Xử lý chọn đáp án Phần I
    cardEl.querySelectorAll(".isp-opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qIdx = Number(btn.dataset.q);
        const picked = Number(btn.dataset.opt);
        const key = `s-${qIdx}`;
        if (answeredKeys.has(key)) return;

        answeredKeys.add(key);
        const q = questions[qIdx];
        const correctIdx = q.correctIndex;
        const isCorrect = picked === correctIdx;
        if (isCorrect) correctChecks++;

        const qBox = cardEl.querySelector(`.isp-q-item[data-qidx="${qIdx}"]`);
        qBox.querySelectorAll(".isp-opt-btn").forEach((b, idx) => {
          b.disabled = true;
          if (idx === correctIdx) b.classList.add("is-correct");
          else if (idx === picked && !isCorrect) b.classList.add("is-wrong");
          else b.classList.add("is-muted");
        });

        const expBox = cardEl.querySelector(`#isp-explain-${qIdx}`);
        if (expBox) {
          expBox.classList.add("is-open");
          if (!isCorrect) expBox.classList.add("is-wrong-exp");
          expBox.innerHTML = `
            <strong>${isCorrect ? "✅ Chính xác!" : `❌ Chưa đúng (Đáp án đúng: ${letters[correctIdx]})`}</strong><br>
            ${formatRichText(q.explanation || "Em đối chiếu lại kiến thức chuẩn của bài học để nắm chắc phần này nhé.")}
          `;
        }
        updateStatus();
      });
    });

    // Xử lý chọn Đúng / Sai Phần II
    cardEl.querySelectorAll(".isp-tf-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qIdx = Number(btn.dataset.q);
        const sIdx = Number(btn.dataset.s);
        const picked = btn.dataset.val === "true";
        const key = `tf-${qIdx}-${sIdx}`;
        if (answeredKeys.has(key)) return;

        answeredKeys.add(key);
        const item = questions[qIdx].items[sIdx];
        const isCorrect = picked === item.correct;
        if (isCorrect) correctChecks++;

        const row = cardEl.querySelector(`.isp-tf-row[data-q="${qIdx}"][data-s="${sIdx}"]`);
        row.querySelectorAll(".isp-tf-btn").forEach((b) => {
          b.disabled = true;
          const bVal = b.dataset.val === "true";
          if (bVal === item.correct) b.classList.add("is-correct");
          else if (bVal === picked && !isCorrect) b.classList.add("is-wrong");
          else b.classList.add("is-muted");
        });

        const expBox = cardEl.querySelector(`#isp-tf-exp-${qIdx}-${sIdx}`);
        if (expBox) {
          expBox.classList.add("is-open");
          if (!isCorrect) expBox.classList.add("is-wrong-exp");
          const ansText = item.correct ? "Đúng" : "Sai";
          expBox.innerHTML = `
            <strong>${isCorrect ? "✅ Chính xác!" : `❌ Chưa đúng (Đáp án: ${ansText})`}</strong><br>
            ${formatRichText(item.explanation || "Em xem lại kiến thức trọng tâm để hiểu rõ vì sao nhận định này " + ansText + " nhé.")}
          `;
        }
        updateStatus();
      });
    });

    // Xử lý nút Nghi ngờ AI trả lời sai
    const student = (analysis && analysis.student) || {};
    const lessonTitle = (analysis && analysis.lessonTitle) || detectLessonTitle(student);

    cardEl.querySelectorAll(".isp-report-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const box = cardEl.querySelector(`#isp-report-box-${btn.dataset.rq}`);
        if (box) box.classList.toggle("is-open");
      });
    });

    cardEl.querySelectorAll(".isp-report-cancel").forEach((btn) => {
      btn.addEventListener("click", () => {
        const box = cardEl.querySelector(`#isp-report-box-${btn.dataset.rc}`);
        if (box) box.classList.remove("is-open");
      });
    });

    cardEl.querySelectorAll(".isp-report-send").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const qIdx = Number(btn.dataset.rs);
        const qObj = questions[qIdx];
        const reasonEl = cardEl.querySelector(`#isp-report-reason-${qIdx}`);
        const noteEl = cardEl.querySelector(`#isp-report-note-${qIdx}`);
        const toggleBtn = cardEl.querySelector(`.isp-report-toggle[data-rq="${qIdx}"]`);
        const box = cardEl.querySelector(`#isp-report-box-${qIdx}`);

        btn.disabled = true;
        btn.textContent = "Đang gửi...";

        try {
          const res = await fetch(CONFIG.REPORT_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lessonTitle,
              questionType: qObj.type,
              questionText: qObj.question,
              questionJson: qObj,
              studentName: cleanText(student.hoTen || student.name || student.ten || "Ẩn danh"),
              studentClass: cleanText(student.lop || student.className || ""),
              reason: reasonEl ? reasonEl.value : "Nghi ngờ AI trả lời sai",
              studentNote: noteEl ? cleanText(noteEl.value) : ""
            })
          });

          const out = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(out.error || "Không gửi được báo cáo");

          if (box) box.classList.remove("is-open");
          if (toggleBtn) {
            toggleBtn.disabled = true;
            toggleBtn.textContent = "✅ Đã gửi giáo viên kiểm chứng";
          }
        } catch (err) {
          alert("Gửi báo cáo thất bại: " + (err && err.message ? err.message : "Vui lòng thử lại"));
          btn.disabled = false;
          btn.textContent = "Gửi kiểm chứng";
        }
      });
    });

    const regenBtn = cardEl.querySelector("#isp-regen-btn");
    if (regenBtn && onRegenerate) {
      regenBtn.addEventListener("click", onRegenerate);
    }
  }

  // =========================================================================
  // 7. GỌI CLOUDFLARE WORKER (CHẶN CHẶT NẾU ĐIỂM < 8.0)
  // =========================================================================
  function createSessionController(btnEl, cardEl, analysis) {
    async function requestQuiz() {
      if (!analysis.isEligible) {
        renderError(
          cardEl,
          `Em cần đạt từ <strong>${CONFIG.MIN_SCORE_FOR_AI.toFixed(1)} điểm trở lên</strong> mới có thể nhờ Gia sư AI tạo câu hỏi luyện tập nhé!`
        );
        return;
      }

      const host = (window.location.hostname || "").toLowerCase();
      if (window.location.protocol === "file:" || (host && host !== "ictspark.io.vn" && host !== "www.ictspark.io.vn")) {
        renderError(
          cardEl,
          `Cloudflare Worker chỉ cho phép kết nối từ tên miền chính <strong>ictspark.io.vn</strong>. Bạn hãy mở trang trên tên miền chính để dùng Gia sư AI nhé!`
        );
        cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
      }

      const history = readStudentHistory(analysis.historyKey);
      const currentRound = history.round;
      const plan = buildQuestionPlanForRound(analysis, currentRound);

      btnEl.disabled = true;
      renderLoading(cardEl);
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

      try {
        const payload = {
          lessonTitle: analysis.lessonTitle,
          score: analysis.scoreNum,
          scoreText: analysis.scoreText,
          minScoreRequired: CONFIG.MIN_SCORE_FOR_AI,
          practiceMode: plan.mode,
          questionPlan: plan.slots,
          wrongItems: plan.targets,
          wrongSingleItems: plan.singleTargets,
          wrongTfItems: plan.tfTargets,
          avoidQuestions: history.seen.slice(-20),
          studentSeed: `${analysis.studentSeed}-r${currentRound}`
        };

        const res = await fetch(CONFIG.WORKER_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Máy chủ phản hồi lỗi (${res.status})`);
        }

        const questions = Array.isArray(data.questions) ? data.questions : [];
        if (questions.length > 0) {
          const updatedSeen = history.seen.slice();
          for (const q of questions) {
            const qText = cleanText(q && q.question);
            if (qText && !updatedSeen.includes(qText)) {
              updatedSeen.push(qText);
            }
          }
          saveStudentHistory(analysis.historyKey, updatedSeen, currentRound + 1);
        }

        renderAIQuiz(cardEl, questions, data.error || "", analysis, requestQuiz);
      } catch (err) {
        const msg =
          err && err.name === "AbortError"
            ? "Kết nối quá thời gian chờ do mạng chậm. Em hãy chờ vài giây rồi bấm thử lại nhé!"
            : `${escapeHtml((err && err.message) || "Không thể kết nối Gia sư AI")}. Em hãy kiểm tra mạng rồi bấm thử lại sau vài giây nhé!`;
        renderError(cardEl, msg, requestQuiz);
      } finally {
        window.clearTimeout(timer);
        btnEl.disabled = false;
      }
    }

    return requestQuiz;
  }

  // =========================================================================
  // 8. CHÈN GIAO DIỆN THEO NGƯỠNG 8 ĐIỂM VÀO KHUNG KẾT QUẢ
  // =========================================================================
  function findInsertContainer(resultContent) {
    const aiSectionBox = resultContent.querySelector(".border-indigo-200");
    if (aiSectionBox && !aiSectionBox.closest(`#${PANEL_ID}`)) {
      return aiSectionBox;
    }
    return resultContent;
  }

  function buildLockedPanelHtml(analysis) {
    const scoreTxt = analysis.scoreDisplay
      ? `<strong>${escapeHtml(analysis.scoreDisplay)}</strong>`
      : "chưa đạt mốc yêu cầu";
    const hasScoreBtn = Boolean(
      findExistingActionElement(["bảng điểm", "lịch sử điểm", "xem điểm", "scoreboard", "bangdiem"]) || CONFIG.SCOREBOARD_URL
    );
    const hasRankBtn = Boolean(
      findExistingActionElement(["bảng xếp hạng", "xếp hạng", "vinh danh", "leaderboard", "xephang"]) || CONFIG.LEADERBOARD_URL
    );

    return `
      <div class="isp-wrap is-locked">
        <div class="isp-lock-box">
          <div class="isp-lock-title">🔒 Gia sư AI chỉ mở khi đạt từ 8,0 điểm trở lên</div>
          <p class="isp-lock-desc">
            Điểm hiện tại của em là ${scoreTxt}. Em hãy xem lại các câu làm sai rồi chọn
            <strong>Làm lại bài</strong>, hoặc <strong>Xem bảng điểm</strong> / <strong>Xem bảng xếp hạng</strong> nhé.
            Khi đạt từ <strong>8,0 điểm trở lên</strong>, nút nhờ Gia sư AI tạo câu hỏi sẽ tự động mở khóa!
          </p>
          <div class="isp-lock-actions">
            <button type="button" class="isp-btn isp-btn-sub isp-btn-redo" id="isp-redo-btn">
              🔄 Làm lại bài
            </button>
            ${
              hasScoreBtn
                ? `<button type="button" class="isp-btn isp-btn-sub isp-btn-score" id="isp-scoreboard-btn">📊 Xem bảng điểm</button>`
                : ""
            }
            ${
              hasRankBtn
                ? `<button type="button" class="isp-btn isp-btn-sub isp-btn-rank" id="isp-leaderboard-btn">🏆 Xem bảng xếp hạng</button>`
                : ""
            }
          </div>
        </div>
      </div>
    `;
  }

  function ensurePanelInjected() {
    const resultSection = document.getElementById("result-section");
    const resultContent = document.getElementById("result-content");
    if (!resultSection || !resultContent || resultSection.classList.contains("hidden")) return;
    if (cleanText(resultContent.textContent).length < 30) return;
    if (resultContent.querySelector(`#${PANEL_ID}`)) return;

    injectStyles();

    const analysis = analyzeLessonResult(resultContent);
    const panel = document.createElement("div");
    panel.id = PANEL_ID;

    if (analysis.isEligible) {
      const scoreBadge = analysis.scoreDisplay ? `✅ Đạt ${escapeHtml(analysis.scoreDisplay)} — ` : "";
      panel.innerHTML = `
        <div class="isp-wrap">
          <div class="isp-actions">
            <button type="button" class="isp-btn isp-btn-ai" id="isp-ask-ai-btn">
              🤖 Nhờ Gia sư AI tạo câu hỏi luyện tập
            </button>
          </div>
          <div class="isp-mode-hint">
            ${scoreBadge}${escapeHtml(analysis.previewPlan.modeLabel)}
          </div>
          <div class="isp-card" id="isp-ai-result-card" aria-live="polite"></div>
        </div>
      `;
    } else {
      panel.innerHTML = buildLockedPanelHtml(analysis);
    }

    const targetBox = findInsertContainer(resultContent);
    targetBox.appendChild(panel);

    if (analysis.isEligible) {
      const askBtn = panel.querySelector("#isp-ask-ai-btn");
      const cardEl = panel.querySelector("#isp-ai-result-card");
      const requestQuiz = createSessionController(askBtn, cardEl, analysis);
      askBtn.addEventListener("click", requestQuiz);
    } else {
      const redoBtn = panel.querySelector("#isp-redo-btn");
      if (redoBtn) redoBtn.addEventListener("click", triggerRedoAction);

      const scoreBtn = panel.querySelector("#isp-scoreboard-btn");
      if (scoreBtn) {
        scoreBtn.addEventListener("click", () =>
          triggerLinkOrButtonAction(
            ["bảng điểm", "lịch sử điểm", "xem điểm", "scoreboard", "bangdiem"],
            CONFIG.SCOREBOARD_URL
          )
        );
      }

      const rankBtn = panel.querySelector("#isp-leaderboard-btn");
      if (rankBtn) {
        rankBtn.addEventListener("click", () =>
          triggerLinkOrButtonAction(
            ["bảng xếp hạng", "xếp hạng", "vinh danh", "leaderboard", "xephang"],
            CONFIG.LEADERBOARD_URL
          )
        );
      }
    }
  }

  if (typeof window.showModalResult === "function") {
    const origShowModalResult = window.showModalResult;
    window.showModalResult = function (score, breakdown) {
      lastScore = parseScoreNumber(score);
      lastBreakdown = breakdown || null;
      const oldPanel = document.getElementById(PANEL_ID);
      if (oldPanel) oldPanel.remove();
      const out = origShowModalResult.apply(this, arguments);
      window.requestAnimationFrame(ensurePanelInjected);
      return out;
    };
  }

  function startWatcher() {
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
      attributeFilter: ["class"]
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startWatcher);
  } else {
    startWatcher();
  }
})();
