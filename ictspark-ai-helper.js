(function () {
  "use strict";

  // =========================================================================
  // 1. CẤU HÌNH DÙNG CHUNG CHO CẢ 28 BÀI HỌC (bai1.html -> bai28.html)
  // =========================================================================
  const CONFIG = {
    WORKER_URL: "[https://ictspark-ia.thithpttin12.workers.dev/](https://ictspark-ia.thithpttin12.workers.dev/)",
    FIXED_QUESTION_COUNT: 3, // Luôn sinh đúng 3 câu hỏi mỗi lần
    REQUEST_TIMEOUT_MS: 45000,
    HISTORY_PREFIX: "ictspark_ai_seen_v7_",
    HISTORY_MAX_ITEMS: 30, // Nhớ tối đa 30 câu đã hiện cho mỗi học sinh ở mỗi bài
    HISTORY_TTL_MS: 14 * 24 * 60 * 60 * 1000
  };

  const PANEL_ID = "ictspark-ai-helper-panel";
  const STYLE_ID = "ictspark-ai-helper-style";
  let lastBreakdown = null;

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
      .isp-actions {
        display: grid;
        grid-template-columns: 1fr;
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
      .isp-q-topic {
        display: inline-block;
        margin-bottom: 8px;
        padding: 3px 10px;
        border-radius: 999px;
        background: #e0e7ff;
        color: #3730a3;
        font-size: 12.5px;
        font-weight: 700;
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
      .isp-opt-btn:disabled {
        cursor: default;
      }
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
      .isp-opt-btn.is-muted {
        opacity: 0.6;
      }
      .isp-explain {
        display: none;
        margin-top: 12px;
        padding: 12px 14px;
        border-radius: 10px;
        font-size: 15px;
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
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // 3. TIỆN ÍCH XỬ LÝ CHUỖI & LỊCH SỬ CÂU ĐÃ HỌC THEO TỪNG HỌC SINH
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
  // 4. ĐỌC DỮ LIỆU BÀI LÀM & PHÂN BỔ ĐÚNG 3 MỤC THEO CÁC LĨNH VỰC SAI
  // =========================================================================
  function getPageState() {
    let questions = [];
    let answers = {};
    let topicMeta = {};
    let student = {};

    try { if (typeof currentQuestions !== "undefined" && Array.isArray(currentQuestions)) questions = currentQuestions; } catch (_) {}
    try { if (typeof userAnswers !== "undefined" && userAnswers) answers = userAnswers; } catch (_) {}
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

  // Luôn tạo đúng 3 mục từ các lĩnh vực sai và xoay vòng theo từng lượt
  function buildThreeTargetsForRound(topicsWithErrors, roundIndex) {
    if (!topicsWithErrors.length) return [];

    const targets = [];
    const topicCount = topicsWithErrors.length;

    for (let i = 0; i < CONFIG.FIXED_QUESTION_COUNT; i++) {
      const topicIdx = (roundIndex * CONFIG.FIXED_QUESTION_COUNT + i) % topicCount;
      const topic = topicsWithErrors[topicIdx];
      const itemIdx = (roundIndex + i) % topic.wrongItems.length;
      const item = topic.wrongItems[itemIdx];

      targets.push({
        topic: topic.name,
        label: item.label,
        question: item.question,
        correctAnswer: item.correctAnswer
      });
    }
    return targets;
  }

  function analyzeLessonResult(resultEl) {
    const { questions, answers, topicMeta, student } = getPageState();
    const lessonTitle = detectLessonTitle(student);
    const letters = ["A", "B", "C", "D", "E", "F"];

    const byTopic = {};
    const topicOrder = [];

    const ensureTopic = (key) => {
      const k = key || "general";
      if (!byTopic[k]) {
        topicOrder.push(k);
        const metaName =
          (topicMeta[k] && topicMeta[k].name) ||
          (lastBreakdown && Array.isArray(lastBreakdown.topicStats) &&
            (lastBreakdown.topicStats.find((t) => t.key === k) || {}).name) ||
          "Kiến thức trọng tâm bài học";
        byTopic[k] = {
          key: k,
          name: metaName,
          total: 0,
          correct: 0,
          wrongItems: []
        };
      }
      return byTopic[k];
    };

    let totalItems = 0;
    let totalWrong = 0;

    questions.forEach((q, qIdx) => {
      if (q.type === "single" || (Array.isArray(q.options) && typeof q.correct === "number")) {
        totalItems++;
        const bucket = ensureTopic(q.topic);
        bucket.total++;
        const uAns = answers[q.id];
        if (uAns === q.correct) {
          bucket.correct++;
        } else {
          totalWrong++;
          const num = q.num || qIdx + 1;
          const qText = truncate(stripHtml(q.question).replace(/^Câu\s*\d+\s*[.:]\s*/i, ""), 190);
          const optText = q.options && q.options[q.correct] !== undefined ? stripHtml(q.options[q.correct]) : "";
          const prefix = letters[q.correct] ? `${letters[q.correct]}. ` : "";
          bucket.wrongItems.push({
            label: `Phần I - Câu ${num}`,
            question: qText,
            correctAnswer: truncate(prefix + optText, 120)
          });
        }
      } else if (q.type === "tf_cluster" && Array.isArray(q.items)) {
        const num = q.num || qIdx + 1;
        q.items.forEach((item, sIdx) => {
          totalItems++;
          const bucket = ensureTopic(item.topic || q.topic);
          bucket.total++;
          const itemId = item.id || String.fromCharCode(97 + sIdx);
          const uAns = answers[`${q.id}_${itemId}`];
          if (uAns === item.correct) {
            bucket.correct++;
          } else {
            totalWrong++;
            const stmt = truncate(stripHtml(item.text).replace(/^[a-dA-D]\s*[.)]\s*/, ""), 190);
            const ansWord = item.correct ? "Đúng" : "Sai";
            const expl = item.expl ? stripHtml(item.expl).replace(/^(ĐÚNG|SAI)\s*[.:]\s*/i, "") : "";
            bucket.wrongItems.push({
              label: `Phần II - Câu ${num} ý ${itemId}`,
              question: stmt,
              correctAnswer: expl ? truncate(`${ansWord} — ${expl}`, 120) : ansWord
            });
          }
        });
      }
    });

    const topicsWithErrors = topicOrder
      .map((k) => byTopic[k])
      .filter((t) => t && t.total > 0 && t.wrongItems.length > 0);

    let scoreVal = "";
    if (lastBreakdown && typeof lastBreakdown.total === "number") {
      scoreVal = `${lastBreakdown.total.toFixed(2)}/10`;
    } else if (resultEl) {
      const m = cleanText(resultEl.textContent).match(/(\d+(?:[.,]\d+)?)\s*\/\s*10/);
      scoreVal = m ? `${m[1].replace(",", ".")}/10` : "";
    }

    const studentSeed = hashKey(
      `${cleanText((student && (student.hoTen || student.name)) || "hs")}-${cleanText((student && student.lop) || "")}-${Math.random()}`
    );

    return {
      lessonTitle,
      scoreText: totalItems > 0 ? `${scoreVal} (sai ${totalWrong}/${totalItems})` : scoreVal,
      isAdvancedMode: totalWrong === 0,
      topicsWithErrors,
      historyKey: getStudentHistoryKey(student),
      studentSeed
    };
  }

  // =========================================================================
  // 5. GỌI CLOUDFLARE WORKER & HIỂN THỊ GỌN GÀNG ĐÚNG 3 CÂU HỎI
  // =========================================================================
  function renderLoading(cardEl) {
    cardEl.classList.add("is-open");
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>🤖 Gia sư AI</h5>
      </div>
      <div class="isp-card-body">
        <div class="isp-loading-row">
          <div class="isp-spinner"></div>
          <span>⏳ Gia sư AI đang tạo câu hỏi luyện tập...</span>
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

  function renderAIQuiz(cardEl, data, onRegenerate) {
    const questions = Array.isArray(data.questions)
      ? data.questions.slice(0, CONFIG.FIXED_QUESTION_COUNT)
      : [];

    if (!questions.length) {
      renderError(
        cardEl,
        escapeHtml(data.error || "AI đang bận, em hãy bấm thử lại sau vài giây nhé!"),
        onRegenerate
      );
      return;
    }

    const letters = ["A", "B", "C", "D"];

    const qHtml = questions
      .map((q, qIdx) => {
        const opts = Array.isArray(q.options) ? q.options.slice(0, 4) : [];
        const codeBlock = q.code
          ? `<pre class="isp-code-block"><code>${escapeHtml(q.code)}</code></pre>`
          : "";

        return `
          <div class="isp-q-item" data-qidx="${qIdx}">
            <div class="isp-q-topic">${escapeHtml(q.topic || "Kiến thức trọng tâm")}</div>
            <div class="isp-q-text">Câu ${qIdx + 1}: ${formatRichText(q.question)}</div>
            ${codeBlock}
            <div class="isp-opt-list">
              ${opts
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
          </div>
        `;
      })
      .join("");

    cardEl.classList.add("is-open");
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>🤖 Gia sư AI — Câu hỏi luyện tập</h5>
      </div>
      <div class="isp-card-body">
        <div class="isp-q-list">${qHtml}</div>
        <div class="isp-quiz-footer">
          <div class="isp-score-status" id="isp-quiz-status">
            📝 Đã trả lời: 0/${questions.length} câu
          </div>
          <button type="button" class="isp-regen-btn" id="isp-regen-btn">
            🔄 Tạo bộ câu hỏi mới
          </button>
        </div>
      </div>
    `;

    const answered = new Set();
    let correctCount = 0;
    const statusEl = cardEl.querySelector("#isp-quiz-status");

    cardEl.querySelectorAll(".isp-opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qIdx = Number(btn.dataset.q);
        const picked = Number(btn.dataset.opt);
        if (answered.has(qIdx)) return;

        answered.add(qIdx);
        const q = questions[qIdx];
        const correctIdx = Number(q.correctIndex);
        const isCorrect = picked === correctIdx;
        if (isCorrect) correctCount++;

        const qBox = cardEl.querySelector(`.isp-q-item[data-qidx="${qIdx}"]`);
        const allBtns = qBox.querySelectorAll(".isp-opt-btn");

        allBtns.forEach((b, idx) => {
          b.disabled = true;
          if (idx === correctIdx) {
            b.classList.add("is-correct");
          } else if (idx === picked && !isCorrect) {
            b.classList.add("is-wrong");
          } else {
            b.classList.add("is-muted");
          }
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

        if (statusEl) {
          if (answered.size < questions.length) {
            statusEl.textContent = `📝 Đã trả lời: ${answered.size}/${questions.length} câu (Đúng ${correctCount} câu)`;
          } else if (correctCount === questions.length) {
            statusEl.textContent = `🎉 Xuất sắc! Em đã trả lời đúng ${correctCount}/${questions.length} câu!`;
          } else {
            statusEl.textContent = `📊 Hoàn thành: Đúng ${correctCount}/${questions.length} câu`;
          }
        }
      });
    });

    const regenBtn = cardEl.querySelector("#isp-regen-btn");
    if (regenBtn && onRegenerate) {
      regenBtn.addEventListener("click", onRegenerate);
    }
  }

  function createSessionController(btnEl, cardEl, analysis) {
    async function requestQuiz() {
      const host = (window.location.hostname || "").toLowerCase();
      if (window.location.protocol === "file:" || (host && host !== "ictspark.io.vn" && host !== "www.ictspark.io.vn")) {
        renderError(
          cardEl,
          `Cloudflare Worker chỉ cho phép kết nối từ tên miền chính <strong>[https://ictspark.io.vn](https://ictspark.io.vn)</strong>. Bạn hãy mở trang qua <strong>[https://ictspark.io.vn](https://ictspark.io.vn)</strong> để dùng Gia sư AI nhé!`
        );
        cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
      }

      const history = readStudentHistory(analysis.historyKey);
      const currentRound = history.round;

      btnEl.disabled = true;
      renderLoading(cardEl);
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

      try {
        const roundTargets = analysis.isAdvancedMode
          ? []
          : buildThreeTargetsForRound(analysis.topicsWithErrors, currentRound);

        const payload = {
          lessonTitle: analysis.lessonTitle,
          scoreText: analysis.scoreText,
          wrongItems: roundTargets,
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

        const questions = Array.isArray(data.questions)
          ? data.questions.slice(0, CONFIG.FIXED_QUESTION_COUNT)
          : [];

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

        renderAIQuiz(cardEl, { questions, error: data.error || "" }, requestQuiz);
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
  // 6. TỰ ĐỘNG CHÈN KHUNG GIA SƯ AI GỌN GÀNG VÀO CUỐI PHẦN PHÂN TÍCH
  // =========================================================================
  function findInsertContainer(resultContent) {
    const aiSectionBox = resultContent.querySelector(".border-indigo-200");
    if (aiSectionBox && !aiSectionBox.closest(`#${PANEL_ID}`)) {
      return aiSectionBox;
    }
    return resultContent;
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
    panel.innerHTML = `
      <div class="isp-wrap">
        <div class="isp-actions">
          <button type="button" class="isp-btn isp-btn-ai" id="isp-ask-ai-btn">
            🤖 Nhờ Gia sư AI tạo câu hỏi luyện tập
          </button>
        </div>
        <div class="isp-card" id="isp-ai-result-card" aria-live="polite"></div>
      </div>
    `;

    const targetBox = findInsertContainer(resultContent);
    targetBox.appendChild(panel);

    const askBtn = panel.querySelector("#isp-ask-ai-btn");
    const cardEl = panel.querySelector("#isp-ai-result-card");
    const requestQuiz = createSessionController(askBtn, cardEl, analysis);
    askBtn.addEventListener("click", requestQuiz);
  }

  if (typeof window.showModalResult === "function") {
    const origShowModalResult = window.showModalResult;
    window.showModalResult = function (score, breakdown) {
      lastBreakdown = breakdown || null;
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
