(function () {
  "use strict";

  // =========================================================================
  // 1. CẤU HÌNH DÙNG CHUNG CHO CẢ 28 BÀI HỌC (bai1.html -> bai28.html)
  // =========================================================================
  const CONFIG = {
    WORKER_URL: "https://ictspark-ia.thithpttin12.workers.dev/",
    LAB_URL: "/lab.html",
    SHOW_LAB_BUTTON: true, // Đổi thành false nếu bạn chưa tải file lab.html lên GitHub
    MAX_WRONG_ITEMS: 5,
    REQUEST_TIMEOUT_MS: 25000,
    CACHE_PREFIX: "ictspark_ai_helper_v3_",
    CACHE_TTL_MS: 7 * 24 * 60 * 60 * 1000, // Lưu đệm 7 ngày (0 token khi bấm lại)
    LAB_SNIPPET_KEY: "ictspark_lab_snippet"
  };

  const PANEL_ID = "ictspark-ai-helper-panel";
  const STYLE_ID = "ictspark-ai-helper-style";
  let lastBreakdown = null;

  // =========================================================================
  // 2. CSS ĐỒNG BỘ TÔNG XANH DƯƠNG & FONT BE VIETNAM PRO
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
      .isp-top-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 12px;
      }
      .isp-top-title {
        font-size: 13.5px;
        font-weight: 800;
        color: #1e40af;
        text-transform: uppercase;
        letter-spacing: 0.03em;
      }
      .isp-weak-badge {
        font-size: 12.5px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 999px;
        background: #fef2f2;
        border: 1px solid #fecaca;
        color: #b91c1c;
      }
      .isp-weak-badge.is-perfect {
        background: #ecfdf5;
        border-color: #a7f3d0;
        color: #047857;
      }
      .isp-actions {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .isp-actions.is-single {
        grid-template-columns: 1fr;
      }
      .isp-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 100%;
        min-height: 54px;
        padding: 12px 16px;
        border-radius: 14px;
        font-size: 15px;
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
      .isp-btn-lab {
        background: #ffffff;
        color: #1d4ed8;
        border: 2px solid #3b82f6;
      }
      .isp-btn-lab:hover {
        background: #dbeafe;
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
      .isp-tag {
        font-size: 12px;
        font-weight: 700;
        padding: 3px 10px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.22);
        color: #ffffff;
      }
      .isp-card-body {
        padding: 16px 18px;
        color: #0f172a;
        font-size: 16px;
        line-height: 1.7;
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
      .isp-subhead {
        font-size: 14.5px;
        font-weight: 800;
        text-transform: uppercase;
        color: #1d4ed8;
        margin: 0 0 10px;
      }
      .isp-bullets {
        margin: 0 0 14px;
        padding-left: 22px;
        list-style-type: disc;
      }
      .isp-bullets li {
        margin-bottom: 8px;
        font-weight: 500;
        color: #1e293b;
      }
      .isp-bullets li::marker { color: #2563eb; }
      .isp-code-chip {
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
      .isp-advice-box {
        background: #eff6ff;
        border: 1.5px solid #bfdbfe;
        border-left: 5px solid #2563eb;
        border-radius: 12px;
        padding: 13px 15px;
        color: #1e3a8a;
        font-weight: 500;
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
        .isp-actions { grid-template-columns: 1fr; }
        .isp-btn { font-size: 14.5px; padding: 12px; }
        .isp-card-body { padding: 14px; font-size: 15px; }
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // 3. TIỆN ÍCH XỬ LÝ CHUỖI, CHỐNG XSS & BỘ NHỚ ĐỆM LOCALSTORAGE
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
    safe = safe.replace(/`([^`]+)`/g, '<code class="isp-code-chip">$1</code>');
    safe = safe.replace(
      /(&lt;\/?[a-zA-Z!][a-zA-Z0-9-]*(?:\s+[^&]*?)?\/?&gt;)/g,
      '<code class="isp-code-chip">$1</code>'
    );
    return safe;
  }

  function hashKey(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    }
    return h.toString(36);
  }

  function readCache(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !obj.data) return null;
      if (Date.now() - (obj.savedAt || 0) > CONFIG.CACHE_TTL_MS) {
        localStorage.removeItem(key);
        return null;
      }
      return obj.data;
    } catch (_) {
      return null;
    }
  }

  function writeCache(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
    } catch (_) {}
  }

  // =========================================================================
  // 4. ĐỌC DỮ LIỆU BÀI LÀM & LỌC TỐI ĐA 5 CÂU SAI CỦA CHUYÊN ĐỀ YẾU NHẤT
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

  function pickEvenly(arr, count) {
    if (count <= 0 || arr.length === 0) return [];
    if (arr.length <= count) return arr.slice();
    if (count === 1) return [arr[0]];
    const out = [];
    const step = (arr.length - 1) / (count - 1);
    for (let i = 0; i < count; i++) {
      out.push(arr[Math.round(i * step)]);
    }
    return out;
  }

  function analyzeLessonResult(resultEl) {
    const { questions, answers, topicMeta, student } = getPageState();
    const lessonTitle = detectLessonTitle(student);
    const letters = ["A", "B", "C", "D", "E", "F"];

    const byTopic = {};
    const part1AllWrong = [];
    const part2AllWrongMap = new Map();

    const ensureTopic = (key) => {
      const k = key || "general";
      if (!byTopic[k]) {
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
          wrongItems: [],
          codeSnippet: ""
        };
      }
      return byTopic[k];
    };

    let totalItems = 0;
    let totalWrong = 0;
    let fallbackCodeSnippet = "";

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
          part1AllWrong.push(num);
          const qText = truncate(stripHtml(q.question).replace(/^Câu\s*\d+\s*[.:]\s*/i, ""), 210);
          const optText = q.options && q.options[q.correct] !== undefined ? stripHtml(q.options[q.correct]) : "";
          const prefix = letters[q.correct] ? `${letters[q.correct]}. ` : "";
          bucket.wrongItems.push({
            label: `Phần I - Câu ${num}`,
            question: qText,
            correctAnswer: truncate(prefix + optText, 140)
          });
        }
      } else if (q.type === "tf_cluster" && Array.isArray(q.items)) {
        const num = q.num || qIdx + 1;
        let clusterCode = "";
        if (q.context) {
          const tmp = document.createElement("div");
          tmp.innerHTML = q.context;
          const pre = tmp.querySelector("pre.code-block, pre");
          if (pre && pre.textContent.trim().length > 15) {
            clusterCode = pre.textContent.trim();
          }
        }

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
            if (!part2AllWrongMap.has(num)) part2AllWrongMap.set(num, []);
            part2AllWrongMap.get(num).push(itemId);

            if (clusterCode && !bucket.codeSnippet) bucket.codeSnippet = clusterCode;
            if (clusterCode && !fallbackCodeSnippet) fallbackCodeSnippet = clusterCode;

            const stmt = truncate(stripHtml(item.text).replace(/^[a-dA-D]\s*[.)]\s*/, ""), 210);
            const ansWord = item.correct ? "Đúng" : "Sai";
            const expl = item.expl ? stripHtml(item.expl).replace(/^(ĐÚNG|SAI)\s*[.:]\s*/i, "") : "";
            bucket.wrongItems.push({
              label: `Phần II - Câu ${num} ý ${itemId}`,
              question: stmt,
              correctAnswer: expl ? truncate(`${ansWord} — ${expl}`, 140) : ansWord
            });
          }
        });
      }
    });

    // Chuyên đề yếu nhất (% thấp nhất; nếu bằng % thì ưu tiên chuyên đề sai nhiều câu hơn)
    const topicsWithErrors = Object.values(byTopic)
      .filter((t) => t.total > 0 && t.wrongItems.length > 0)
      .map((t) => ({ ...t, pct: Math.round((t.correct / t.total) * 100) }))
      .sort((a, b) => (a.pct !== b.pct ? a.pct - b.pct : b.wrongItems.length - a.wrongItems.length));

    const weakest = topicsWithErrors[0] || null;

    // Chỉ lấy tối đa 5 câu sai thuộc chuyên đề yếu nhất (cân đối Phần I & Phần II)
    let selectedWrongItems = [];
    if (weakest) {
      const list = weakest.wrongItems;
      if (list.length <= CONFIG.MAX_WRONG_ITEMS) {
        selectedWrongItems = list;
      } else {
        const p1 = list.filter((x) => !/Phần\s*II/i.test(x.label));
        const p2 = list.filter((x) => /Phần\s*II/i.test(x.label));
        let p1Take = Math.min(p1.length, Math.ceil(CONFIG.MAX_WRONG_ITEMS / 2));
        const p2Take = Math.min(p2.length, CONFIG.MAX_WRONG_ITEMS - p1Take);
        p1Take = Math.min(p1.length, CONFIG.MAX_WRONG_ITEMS - p2Take);
        selectedWrongItems = [...pickEvenly(p1, p1Take), ...pickEvenly(p2, p2Take)];
      }
    }

    // Lưu sẵn đoạn mã HTML/CSS câu sai sang localStorage cho Phòng Lab
    const snippetToSave = (weakest && weakest.codeSnippet) || fallbackCodeSnippet;
    if (snippetToSave) {
      try {
        localStorage.setItem(
          CONFIG.LAB_SNIPPET_KEY,
          JSON.stringify({
            lessonTitle,
            topicKey: weakest ? weakest.key : "",
            topicName: weakest ? weakest.name : "",
            code: snippetToSave,
            savedAt: Date.now()
          })
        );
      } catch (_) {}
    }

    let scoreVal = "";
    if (lastBreakdown && typeof lastBreakdown.total === "number") {
      scoreVal = `${lastBreakdown.total.toFixed(2)}/10`;
    } else if (resultEl) {
      const m = cleanText(resultEl.textContent).match(/(\d+(?:[.,]\d+)?)\s*\/\s*10/);
      scoreVal = m ? `${m[1].replace(",", ".")}/10` : "Chưa xác định";
    }

    const scoreText =
      totalItems > 0
        ? `${scoreVal} (sai/chưa làm ${totalWrong}/${totalItems} ý)`
        : scoreVal;

    const groupedSummary = {
      part1: part1AllWrong,
      part2: Array.from(part2AllWrongMap.entries()).map(([q, items]) => ({ q, items }))
    };

    return {
      lessonTitle,
      scoreText,
      groupedSummary,
      totalWrong,
      weakest,
      wrongItems: selectedWrongItems
    };
  }

  // =========================================================================
  // 5. GỌI CLOUDFLARE WORKER ictspark-ia & HIỂN THỊ KẾT QUẢ
  // =========================================================================
  function parseBullets(text) {
    if (Array.isArray(text)) {
      return text.map((s) => cleanText(s).replace(/^[-*•]\s*/, "")).filter(Boolean);
    }
    return String(text || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.replace(/^[-*•]\s*/, ""));
  }

  function renderLoading(cardEl, weakest) {
    cardEl.classList.add("is-open");
    const targetText = weakest
      ? `chuyên đề "${escapeHtml(weakest.name)}" (${weakest.pct}%)`
      : "bài làm của em";
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>🤖 Gia sư AI Chuyên Sâu — ICT Spark</h5>
        <span class="isp-tag">Đang phân tích</span>
      </div>
      <div class="isp-card-body">
        <div class="isp-loading-row">
          <div class="isp-spinner"></div>
          <span>⏳ Gia sư AI đang phân tích chuyên sâu ${targetText}...</span>
        </div>
      </div>
    `;
  }

  function renderAIResult(cardEl, data, weakest, fromCache) {
    const bullets = parseBullets(data.phan_can_on);
    const listHtml = bullets.length
      ? bullets.map((item) => `<li>${formatRichText(item)}</li>`).join("")
      : `<li>Em hãy ôn kỹ các khái niệm, cú pháp và quy tắc trọng tâm trong bài học này nhé.</li>`;

    const advice =
      cleanText(data.loi_khuyen_hoc) ||
      "Em hãy ôn kỹ kiến thức cốt lõi phía trên, xem lại mục Giải thích rồi thực hành lại nhé.";

    const subHeading = weakest
      ? `🎯 Kiến thức cốt lõi cần ôn — ${escapeHtml(weakest.name)}`
      : "🎯 Kiến thức cốt lõi cần ôn";

    cardEl.classList.add("is-open");
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>🤖 Gia sư AI Chuyên Sâu — Phần Cốt Lõi Cần Ôn</h5>
        <span class="isp-tag">${fromCache ? "⚡ Tải tức thì (0 token)" : "✨ Gia sư AI"}</span>
      </div>
      <div class="isp-card-body">
        <div class="isp-subhead">${subHeading}</div>
        <ul class="isp-bullets">${listHtml}</ul>
        <div class="isp-advice-box">
          <strong>💡 Lời khuyên học tập:</strong> ${formatRichText(advice)}
        </div>
      </div>
    `;
  }

  function renderError(cardEl, message) {
    cardEl.classList.add("is-open");
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>🤖 Gia sư AI Chuyên Sâu — ICT Spark</h5>
        <span class="isp-tag">Thông báo</span>
      </div>
      <div class="isp-card-body">
        <div class="isp-error-box">⚠️ ${message}</div>
      </div>
    `;
  }

  async function handleAskAI(btnEl, cardEl, analysis) {
    // Nếu đúng 100% -> hiện kết quả ngay (0 token)
    if (!analysis.wrongItems.length) {
      renderAIResult(
        cardEl,
        {
          phan_can_on: `- Em đã hoàn thành chính xác 100% các câu hỏi của ${analysis.lessonTitle}! Không phát hiện lỗ hổng kiến thức nào.`,
          loi_khuyen_hoc: "Em có thể sang Phòng Lab thực hành mở rộng mã nguồn hoặc chuyển sang bài học tiếp theo nhé."
        },
        null,
        true
      );
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    // Kiểm tra bộ nhớ đệm localStorage theo bài học + chuyên đề + tổ hợp câu sai
    const pageKey = (window.location.pathname || "lesson").toLowerCase();
    const sig = analysis.wrongItems.map((w) => w.label).sort().join("|");
    const cacheKey =
      CONFIG.CACHE_PREFIX +
      hashKey(`${pageKey}::${analysis.lessonTitle}::${analysis.weakest ? analysis.weakest.key : ""}::${sig}`);

    const cached = readCache(cacheKey);
    if (cached) {
      renderAIResult(cardEl, cached, analysis.weakest, true);
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    // Cảnh báo rõ nếu đang mở file trực tiếp trên máy tính (Worker chỉ cho phép miền ictspark.io.vn)
    const host = (window.location.hostname || "").toLowerCase();
    if (window.location.protocol === "file:" || (host && host !== "ictspark.io.vn" && host !== "www.ictspark.io.vn")) {
      renderError(
        cardEl,
        `Cloudflare Worker chỉ cho phép kết nối từ tên miền chính <strong>https://ictspark.io.vn</strong>. Bạn hãy đẩy file lên GitHub và mở trang qua <strong>https://ictspark.io.vn</strong> để dùng Gia sư AI nhé!`
      );
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    btnEl.disabled = true;
    renderLoading(cardEl, analysis.weakest);
    cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

    try {
      const payload = {
        lessonTitle: analysis.lessonTitle,
        scoreText: analysis.scoreText,
        groupedSummary: analysis.groupedSummary,
        wrongItems: analysis.wrongItems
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

      const normalized = {
        phan_can_on: data.phan_can_on || "",
        loi_khuyen_hoc: data.loi_khuyen_hoc || ""
      };

      writeCache(cacheKey, normalized);
      renderAIResult(cardEl, normalized, analysis.weakest, false);
    } catch (err) {
      const msg =
        err && err.name === "AbortError"
          ? "Kết nối quá thời gian chờ do mạng chậm. Em hãy chờ vài giây rồi bấm thử lại nhé!"
          : `${escapeHtml((err && err.message) || "Không thể kết nối Gia sư AI")}. Em hãy kiểm tra mạng rồi bấm thử lại sau vài giây nhé!`;
      renderError(cardEl, msg);
    } finally {
      window.clearTimeout(timer);
      btnEl.disabled = false;
    }
  }

  // =========================================================================
  // 6. TỰ ĐỘNG CHÈN VÀO NGAY DƯỚI KHUNG LỜI NHẮN / 3 BƯỚC LẤY LẠI GỐC
  // =========================================================================
  function buildLabLink(weakest) {
    const params = new URLSearchParams();
    const match = (window.location.pathname || "").match(/(bai\d+)/i);
    if (match) params.set("from", match[1].toLowerCase());
    if (weakest) {
      params.set("topic", weakest.key);
      params.set("topicName", weakest.name);
    }
    const qs = params.toString();
    return qs ? `${CONFIG.LAB_URL}?${qs}` : CONFIG.LAB_URL;
  }

  function findInsertContainer(resultContent) {
    // Khối lớn "AI Phân Tích Khoa Học & Lộ Trình Học" trong bai1.html..bai28.html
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
    const labUrl = buildLabLink(analysis.weakest);

    const badgeHtml = analysis.weakest
      ? `<span class="isp-weak-badge">🎯 Yếu nhất: ${escapeHtml(analysis.weakest.name)} (${analysis.weakest.pct}%)</span>`
      : `<span class="isp-weak-badge is-perfect">🌟 Đạt 100% các chuyên đề</span>`;

    const labBtnHtml = CONFIG.SHOW_LAB_BUTTON
      ? `<a href="${escapeHtml(labUrl)}" class="isp-btn isp-btn-lab" id="isp-open-lab-btn">💻 Sang Phòng Lab thực hành sửa lỗi ngay</a>`
      : "";

    const panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.innerHTML = `
      <div class="isp-wrap">
        <div class="isp-top-row">
          <span class="isp-top-title">🚀 Gia sư AI chuyên sâu &amp; Thực hành</span>
          ${badgeHtml}
        </div>
        <div class="isp-actions ${CONFIG.SHOW_LAB_BUTTON ? "" : "is-single"}">
          <button type="button" class="isp-btn isp-btn-ai" id="isp-ask-ai-btn">
            🤖 Nhờ Gia sư AI phân tích chuyên sâu &amp; gợi ý ôn phần yếu nhất
          </button>
          ${labBtnHtml}
        </div>
        <div class="isp-card" id="isp-ai-result-card" aria-live="polite"></div>
      </div>
    `;

    // Đặt ngay cuối khung "AI Phân Tích Khoa Học & Lộ Trình Học" (dưới mục Lời nhắn / 3 bước nhỏ)
    const targetBox = findInsertContainer(resultContent);
    targetBox.appendChild(panel);

    const askBtn = panel.querySelector("#isp-ask-ai-btn");
    const cardEl = panel.querySelector("#isp-ai-result-card");
    askBtn.addEventListener("click", () => handleAskAI(askBtn, cardEl, analysis));
  }

  // Bắt trực tiếp dữ liệu breakdown khi showModalResult chạy
  if (typeof window.showModalResult === "function") {
    const origShowModalResult = window.showModalResult;
    window.showModalResult = function (score, breakdown) {
      lastBreakdown = breakdown || null;
      const out = origShowModalResult.apply(this, arguments);
      window.requestAnimationFrame(ensurePanelInjected);
      return out;
    };
  }

  // Dự phòng MutationObserver cho mọi bài học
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
