(function () {
  "use strict";

  // =========================================================================
  // 1. CẤU HÌNH DÙNG CHUNG CHO 28 BÀI HỌC & CÁC ĐỀ ÔN THI TỐT NGHIỆP
  // =========================================================================
  const CONFIG = {
    WORKER_URL: "https://" + "ictspark-ia.thithpttin12.workers.dev/",
    REPORT_URL: "https://" + "ictspark-ia.thithpttin12.workers.dev/report",
    ADVANCED_SCORE_THRESHOLD: 8.0, // >= 8.0: Vận dụng (advanced); < 8.0: Ôn lại lỗ hổng (remedial)
    BLANK_RATIO_THRESHOLD: 0.5,    // Bỏ trống > 50% tổng số câu/ý -> đổi lời nhắn chân thành
    SINGLE_ONLY_COUNT: 3,          // Chỉ sai Phần I -> tạo 3 câu 1 đáp án đúng
    TF_ONLY_COUNT: 2,              // Chỉ sai Phần II -> tạo 2 câu Đúng/Sai (mỗi câu 4 ý)
    MIXED_SINGLE_COUNT: 2,         // Sai cả 2 phần (hoặc chế độ nâng cao) -> 2 câu Phần I
    MIXED_TF_COUNT: 1,             // + 1 câu Đúng/Sai Phần II
    REQUEST_TIMEOUT_MS: 45000,
    HISTORY_PREFIX: "ictspark_ai_seen_v9_",
    HISTORY_MAX_ITEMS: 30,
    HISTORY_TTL_MS: 14 * 24 * 60 * 60 * 1000,

    // Link dự phòng nếu trên trang kết quả có nút Bảng điểm riêng
    SCOREBOARD_URL: ""
  };

  const BLANK_SINCERE_MESSAGE =
    "Em đã bỏ trống nhiều câu hỏi nên hệ thống chưa đo lường hết lỗ hổng kiến thức. Hãy thử tự sức làm đầy đủ các câu rồi nhờ Gia sư AI hỗ trợ nhé!";

  const PANEL_ID = "ictspark-ai-helper-panel";
  const STYLE_ID = "ictspark-ai-helper-style";
  let lastBreakdown = null;
  let lastScore = null;

  // =========================================================================
  // 2. CSS GIAO DIỆN & BẢNG MÀU CÚ PHÁP (NỀN XANH NHẠT + TÔNG MÀU EDITOR MẪU)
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
      .isp-wrap.is-remedial {
        background: linear-gradient(135deg, #eff6ff 0%, #fff7ed 100%);
        border-color: #60a5fa;
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.1);
      }
      .isp-wrap.is-advanced {
        background: linear-gradient(135deg, #f5f3ff 0%, #fefce8 100%);
        border-color: #a78bfa;
        box-shadow: 0 6px 18px rgba(109, 40, 217, 0.12);
      }
      .isp-encourage {
        margin: 0 0 12px;
        padding: 11px 14px;
        border-radius: 12px;
        font-size: 14.5px;
        line-height: 1.6;
        font-weight: 500;
      }
      .isp-encourage.is-remedial-msg {
        background: rgba(255, 255, 255, 0.88);
        border: 1px solid #bfdbfe;
        border-left: 4px solid #ea580c;
        color: #1e293b;
      }
      .isp-encourage.is-advanced-msg {
        background: rgba(255, 255, 255, 0.9);
        border: 1px solid #ddd6fe;
        border-left: 4px solid #d97706;
        color: #3b0764;
      }
      .isp-encourage.is-blank-msg {
        background: #fffbeb;
        border: 1px solid #fcd34d;
        border-left: 4px solid #d97706;
        color: #78350f;
      }
      .isp-topic-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 8px;
      }
      .isp-topic-chip {
        display: inline-flex;
        align-items: center;
        padding: 3px 10px;
        border-radius: 999px;
        background: #ffedd5;
        border: 1px solid #fdba74;
        color: #9a3412;
        font-size: 12.5px;
        font-weight: 700;
      }
      .isp-actions {
        display: grid;
        grid-template-columns: 1fr;
        gap: 10px;
      }
      .isp-sub-actions {
        margin-top: 10px;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 8px;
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
      .isp-btn-remedial {
        background: linear-gradient(135deg, #2563eb 0%, #0284c7 45%, #ea580c 100%);
        color: #ffffff;
        box-shadow: 0 6px 16px rgba(37, 99, 235, 0.3);
      }
      .isp-btn-remedial:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 8px 20px rgba(234, 88, 12, 0.36);
      }
      .isp-btn-advanced {
        background: linear-gradient(135deg, #6d28d9 0%, #9333ea 58%, #d97706 100%);
        color: #ffffff;
        border: 2px solid #facc15;
        box-shadow: 0 6px 18px rgba(109, 40, 217, 0.32);
      }
      .isp-btn-advanced:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 8px 22px rgba(124, 58, 237, 0.44);
      }
      .isp-btn-sub {
        min-height: 42px;
        padding: 9px 14px;
        border-radius: 12px;
        font-size: 13.5px;
        font-weight: 700;
      }
      .isp-btn-redo {
        background: #ffffff;
        color: #c2410c;
        border: 1.5px solid #fdba74;
      }
      .isp-btn-score {
        background: #ffffff;
        color: #1d4ed8;
        border: 1.5px solid #93c5fd;
      }
      .isp-btn-redo:hover, .isp-btn-score:hover {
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
      .isp-card.is-advanced-card {
        border-color: #a78bfa;
        box-shadow: 0 10px 24px rgba(109, 40, 217, 0.12);
      }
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
      .isp-card.is-advanced-card .isp-card-head {
        background: linear-gradient(135deg, #5b21b6 0%, #7c3aed 65%, #d97706 100%);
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

      /* Khung mã nguồn nền xanh nhạt */
      .isp-code-wrap {
        margin: 0 0 12px;
        border-radius: 12px;
        overflow: hidden;
        background: #f0f9ff;
        border: 1.5px solid #93c5fd;
        border-left: 4px solid #2563eb;
        box-shadow: 0 2px 8px rgba(37, 99, 235, 0.06);
      }
      .isp-code-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 5px 12px;
        background: #e0f2fe;
        border-bottom: 1px solid #bae6fd;
        color: #0369a1;
        font-size: 11.5px;
        font-weight: 800;
        letter-spacing: 0.5px;
        text-transform: uppercase;
      }
      .isp-code-block {
        margin: 0;
        padding: 12px 14px;
        background: #f0f9ff;
        color: #1e293b;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 14.5px;
        line-height: 1.65;
        overflow-x: auto;
        white-space: pre;
        border: none;
      }
      .isp-code-chip {
        display: inline;
        padding: 2px 6px;
        border-radius: 6px;
        background: #e0f2fe;
        border: 1px solid #93c5fd;
        color: #1e293b;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.9em;
        font-weight: 600;
        word-break: break-word;
      }

      /* Bảng màu cú pháp khớp ảnh mẫu trên nền xanh nhạt */
      .isp-tok-tag { color: #dc2626; font-weight: 700; }                      /* Thẻ HTML / selector thẻ (input, div, p) */
      .isp-tok-op { color: #dc2626; font-weight: 700; }                       /* Toán tử (+, =, >, <, *) */
      .isp-tok-attr { color: #9333ea; font-weight: 700; }                     /* Lớp/ID CSS (.option-label), thuộc tính HTML (type, style) */
      .isp-tok-prop { color: #1e293b; font-style: italic; font-weight: 600; } /* Thuộc tính CSS (background, color, border-color) */
      .isp-tok-pseudo { color: #1e293b; font-weight: 600; }                   /* Lớp giả (:checked, :first-child) */
      .isp-tok-val { color: #9333ea; font-style: italic; font-weight: 600; }  /* Giá trị chữ CSS (white, transparent, bold) */
      .isp-tok-unit { color: #9333ea; font-style: italic; font-weight: 600; } /* Đơn vị CSS (px, deg, em, rem) */
      .isp-tok-hex { color: #9333ea; font-weight: 700; }                      /* Mã màu hex (2563eb, ffffff) */
      .isp-tok-hash { color: #0d9488; font-weight: 700; }                     /* Dấu # trước mã màu */
      .isp-tok-str { color: #15803d; font-weight: 600; }                      /* Chuỗi ký tự ("radio", '...') */
      .isp-tok-fn { color: #0284c7; font-style: italic; font-weight: 700; }   /* Hàm (linear-gradient, rgba, print, COUNT) */
      .isp-tok-num { color: #ea580c; font-weight: 700; }                      /* Số & phần trăm (135, 0%, 100%, 0.3) */
      .isp-tok-kw { color: #9333ea; font-weight: 800; }                       /* Từ khóa Python/SQL/CSS (@media, def, SELECT) */
      .isp-tok-com { color: #64748b; font-style: italic; }                    /* Chú thích */
      .isp-tok-punc { color: #475569; font-weight: 600; }                     /* Dấu câu ({, }, (, ), ;, :, ,) */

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
        .isp-code-block { font-size: 13.5px; padding: 10px 12px; }
        .isp-opt-btn { font-size: 15px; padding: 11px 12px; }
        .isp-tf-top { flex-direction: column; }
        .isp-tf-btns { width: 100%; }
        .isp-tf-btn { flex: 1; }
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // 3. TIỆN ÍCH XỬ LÝ CHUỖI, SẮP XẾP CSS TRƯỚC HTML & TÔ MÀU CÚ PHÁP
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

  // Đảm bảo khi đoạn mã có cả CSS và HTML, phần CSS luôn hiển thị phía trên các thẻ lệnh HTML
  function orderCssBeforeHtml(rawCode) {
    const code = String(rawCode || "").trim();
    if (!code) return "";
    if (/<(?:html|head)\b/i.test(code)) return code;

    // Trường hợp 1: Có thẻ <style>...</style> nằm sau thẻ HTML
    const styleRegex = /<style\b[^>]*>[\s\S]*?<\/style>/gi;
    const styleBlocks = code.match(styleRegex);
    if (styleBlocks && styleBlocks.length > 0) {
      const firstStyleIdx = code.search(/<style\b/i);
      const beforeStyle = code.slice(0, firstStyleIdx).trim();
      if (beforeStyle.length > 0) {
        const htmlOnly = code.replace(styleRegex, "").replace(/\n{3,}/g, "\n\n").trim();
        return `${styleBlocks.join("\n").trim()}\n\n${htmlOnly}`.trim();
      }
      return code;
    }

    // Trường hợp 2: Không có thẻ <style>, thẻ HTML viết trước rồi mới đến khối quy tắc CSS phía sau
    if (/<[a-zA-Z][^>]*>/.test(code) && /\{[\s\S]*?[a-zA-Z-]+\s*:\s*[^;{}]+[\s\S]*?\}/.test(code)) {
      const trailingCssRe = /\n+((?:[a-zA-Z0-9.#*:\[\]>+~,\s="'-]+\{[^{}<>]*\}\s*)+)$/;
      const match = trailingCssRe.exec(code);
      if (match && /[a-zA-Z-]+\s*:\s*[^;{}]+/.test(match[1])) {
        const htmlPart = code.slice(0, match.index).trim();
        const cssPart = match[1].trim();
        if (htmlPart && /<[a-zA-Z][^>]*>/.test(htmlPart) && !htmlPart.includes("{")) {
          return `${cssPart}\n\n${htmlPart}`;
        }
      }
    }

    return code;
  }

  function detectCodeLanguage(rawCode) {
    const code = String(rawCode || "").trim();
    if (!code) return "text";

    // 1. Nhận diện HTML (bao gồm cả đoạn kết hợp CSS + HTML)
    if (
      /<!DOCTYPE\s+html/i.test(code) ||
      /<\/[a-zA-Z][a-zA-Z0-9-]*\s*>/.test(code) ||
      /<(?:html|head|body|title|meta|link|style|div|span|p|a|img|ul|ol|li|table|thead|tbody|tr|td|th|form|input|label|select|option|textarea|button|fieldset|legend|h[1-6]|br|hr|audio|video|source|iframe|strong|em|mark|header|nav|main|section|article|footer)\b[^>]*>/i.test(code)
    ) {
      return "html";
    }

    // 2. Nhận diện SQL
    if (
      /\b(?:SELECT\b[\s\S]*?\bFROM|INSERT\s+INTO|UPDATE\s+\w+\s+SET|DELETE\s+FROM|CREATE\s+(?:TABLE|DATABASE|VIEW|INDEX)|ALTER\s+TABLE|DROP\s+TABLE)\b/i.test(code) ||
      (/^\s*(?:SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/i.test(code) &&
        /\b(?:FROM|WHERE|VALUES|SET|TABLE|JOIN|GROUP\s+BY|ORDER\s+BY|PRIMARY\s+KEY)\b/i.test(code))
    ) {
      return "sql";
    }

    // 3. Nhận diện Python
    if (
      /\b(?:def\s+[a-zA-Z_]\w*\s*\(|elif\b|import\s+\w+|from\s+\w+\s+import|print\s*\(|range\s*\(|input\s*\(|len\s*\(|for\s+[a-zA-Z_]\w*\s+in\b|while\s+.+:|if\s+.+:)\b/.test(code) ||
      /^\s*(?:def|class|for|while|if|elif|else|return|import|from)\b/m.test(code)
    ) {
      return "python";
    }

    // 4. Nhận diện CSS
    if (
      /[a-zA-Z0-9.#*:\[\]>+~,\s="'-]+\{[\s\S]*?[a-zA-Z-]+\s*:\s*[^;{}]+[\s\S]*?\}/.test(code) ||
      /^\s*[a-zA-Z-]+\s*:\s*[^;{}]+;\s*$/m.test(code)
    ) {
      return "css";
    }

    return "text";
  }

  function highlightCssValue(val) {
    const re =
      /("(?:\\.|[^"])*"|'(?:\\.|[^'])*')|(#)([0-9a-fA-F]{3,8}\b)|(\b\d+(?:\.\d+)?)(%)|(\b\d+(?:\.\d+)?)(px|em|rem|pt|vh|vw|deg|s|ms|fr)\b|(\b\d+(?:\.\d+)?\b)|(!important\b)|(\b[a-zA-Z-]+\b)(?=\s*\()|(\b[a-zA-Z-]+\b)|([(),/])/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(val)) !== null) {
      if (m.index > last) {
        out += escapeHtml(val.slice(last, m.index));
      }
      if (m[1]) {
        out += `<span class="isp-tok-str">${escapeHtml(m[1])}</span>`;
      } else if (m[2]) {
        out += `<span class="isp-tok-hash">#</span><span class="isp-tok-hex">${escapeHtml(m[3])}</span>`;
      } else if (m[4]) {
        out += `<span class="isp-tok-num">${escapeHtml(m[4] + m[5])}</span>`;
      } else if (m[6]) {
        out += `<span class="isp-tok-num">${escapeHtml(m[6])}</span><span class="isp-tok-unit">${escapeHtml(m[7])}</span>`;
      } else if (m[8]) {
        out += `<span class="isp-tok-num">${escapeHtml(m[8])}</span>`;
      } else if (m[9]) {
        out += `<span class="isp-tok-kw">${escapeHtml(m[9])}</span>`;
      } else if (m[10]) {
        out += `<span class="isp-tok-fn">${escapeHtml(m[10])}</span>`;
      } else if (m[11]) {
        out += `<span class="isp-tok-val">${escapeHtml(m[11])}</span>`;
      } else if (m[12]) {
        out += `<span class="isp-tok-punc">${escapeHtml(m[12])}</span>`;
      }
      last = re.lastIndex;
    }
    if (last < val.length) {
      out += escapeHtml(val.slice(last));
    }
    return out;
  }

  function highlightCssSelector(selectorBuf) {
    const re =
      /("(?:\\.|[^"])*"|'(?:\\.|[^'])*')|(@[a-zA-Z-]+)|([.#][a-zA-Z_-][a-zA-Z0-9_-]*)|(:{1,2}[a-zA-Z-]+)|(\[)([a-zA-Z_-][a-zA-Z0-9_-]*)|(\b[a-zA-Z][a-zA-Z0-9-]*\b)|([+>=~*^$|])|([[\](),])/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(selectorBuf)) !== null) {
      if (m.index > last) out += escapeHtml(selectorBuf.slice(last, m.index));
      if (m[1]) {
        out += `<span class="isp-tok-str">${escapeHtml(m[1])}</span>`;
      } else if (m[2]) {
        out += `<span class="isp-tok-kw">${escapeHtml(m[2])}</span>`;
      } else if (m[3]) {
        out += `<span class="isp-tok-attr">${escapeHtml(m[3])}</span>`;
      } else if (m[4]) {
        out += `<span class="isp-tok-pseudo">${escapeHtml(m[4])}</span>`;
      } else if (m[5]) {
        out += `<span class="isp-tok-punc">[</span><span class="isp-tok-attr">${escapeHtml(m[6])}</span>`;
      } else if (m[7]) {
        out += `<span class="isp-tok-tag">${escapeHtml(m[7])}</span>`;
      } else if (m[8]) {
        out += `<span class="isp-tok-op">${escapeHtml(m[8])}</span>`;
      } else if (m[9]) {
        out += `<span class="isp-tok-punc">${escapeHtml(m[9])}</span>`;
      }
      last = re.lastIndex;
    }
    if (last < selectorBuf.length) out += escapeHtml(selectorBuf.slice(last));
    return out;
  }

  function highlightCss(code) {
    let out = "";
    let i = 0;
    const len = code.length;
    let inRuleBlock = false;
    const blockStack = [];
    let selectorBuf = "";

    const flushSelector = () => {
      if (!selectorBuf) return;
      out += highlightCssSelector(selectorBuf);
      selectorBuf = "";
    };

    // Nếu đoạn CSS chỉ gồm các cặp thuộc tính: giá trị (ví dụ trong style="...")
    const hasBraces = code.includes("{") || code.includes("}");
    if (!hasBraces) inRuleBlock = true;

    while (i < len) {
      if (code[i] === "/" && code[i + 1] === "*") {
        flushSelector();
        const end = code.indexOf("*/", i + 2);
        const stop = end === -1 ? len : end + 2;
        out += `<span class="isp-tok-com">${escapeHtml(code.slice(i, stop))}</span>`;
        i = stop;
        continue;
      }

      if (code[i] === "{") {
        const isAtBlock = /^\s*@(?:media|supports|keyframes)/i.test(selectorBuf);
        flushSelector();
        out += `<span class="isp-tok-punc">{</span>`;
        blockStack.push(inRuleBlock);
        inRuleBlock = !isAtBlock;
        i++;
        continue;
      }

      if (code[i] === "}") {
        flushSelector();
        out += `<span class="isp-tok-punc">}</span>`;
        inRuleBlock = blockStack.length ? blockStack.pop() : false;
        i++;
        continue;
      }

      if (inRuleBlock) {
        const rest = code.slice(i);
        const declMatch = /^([ \t\r\n]*)([a-zA-Z-]+)(\s*:\s*)((?:(?!\/\*|;|\{|\}|\n).)+)(;?)/.exec(rest);
        if (declMatch) {
          out += escapeHtml(declMatch[1]);
          out += `<span class="isp-tok-prop">${escapeHtml(declMatch[2])}</span>`;
          out += `<span class="isp-tok-punc">${escapeHtml(declMatch[3])}</span>`;
          out += highlightCssValue(declMatch[4]);
          if (declMatch[5]) out += `<span class="isp-tok-punc">;</span>`;
          i += declMatch[0].length;
          continue;
        }
        out += escapeHtml(code[i]);
        i++;
      } else {
        selectorBuf += code[i];
        i++;
      }
    }

    flushSelector();
    return out;
  }

  function highlightHtmlTag(tagStr) {
    const m = /^<(\/?)([a-zA-Z!][a-zA-Z0-9-]*)([\s\S]*?)(\/?)>$/.exec(tagStr);
    if (!m) return escapeHtml(tagStr);

    const openSlash = m[1];
    const tagName = m[2];
    const attrs = m[3];
    const closeSlash = m[4];

    let attrOut = "";
    const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)(\s*=\s*)("[^"]*"|'[^']*'|[^\s"'=<>`]+)|([a-zA-Z_:][a-zA-Z0-9_.:-]*)/g;
    let last = 0;
    let am;
    while ((am = attrRe.exec(attrs)) !== null) {
      if (am.index > last) attrOut += escapeHtml(attrs.slice(last, am.index));
      if (am[1]) {
        const attrName = am[1];
        const eqPart = am[2];
        const valPart = am[3];
        let valHtml = `<span class="isp-tok-str">${escapeHtml(valPart)}</span>`;

        // Tô màu cú pháp CSS ngay bên trong thuộc tính style="..."
        if (
          attrName.toLowerCase() === "style" &&
          valPart.length >= 2 &&
          ((valPart[0] === '"' && valPart[valPart.length - 1] === '"') ||
            (valPart[0] === "'" && valPart[valPart.length - 1] === "'"))
        ) {
          const quote = escapeHtml(valPart[0]);
          const innerCss = valPart.slice(1, -1);
          valHtml =
            `<span class="isp-tok-str">${quote}</span>` +
            highlightCss(innerCss) +
            `<span class="isp-tok-str">${quote}</span>`;
        }

        attrOut +=
          `<span class="isp-tok-attr">${escapeHtml(attrName)}</span>` +
          `<span class="isp-tok-op">${escapeHtml(eqPart)}</span>` +
          valHtml;
      } else if (am[4]) {
        attrOut += `<span class="isp-tok-attr">${escapeHtml(am[4])}</span>`;
      }
      last = attrRe.lastIndex;
    }
    if (last < attrs.length) attrOut += escapeHtml(attrs.slice(last));

    return (
      `<span class="isp-tok-punc">&lt;${escapeHtml(openSlash)}</span>` +
      `<span class="isp-tok-tag">${escapeHtml(tagName)}</span>` +
      attrOut +
      `<span class="isp-tok-punc">${escapeHtml(closeSlash)}&gt;</span>`
    );
  }

  function highlightHtml(code) {
    // Nếu có khối CSS viết trực tiếp ở đầu trước thẻ HTML đầu tiên thì tô màu CSS trước
    const firstTagIdx = code.indexOf("<");
    if (firstTagIdx > 0) {
      const prefix = code.slice(0, firstTagIdx);
      if (/\{[\s\S]*?[a-zA-Z-]+\s*:\s*[^;{}]+[\s\S]*?\}/.test(prefix)) {
        return highlightCss(prefix) + highlightHtml(code.slice(firstTagIdx));
      }
    }

    const re =
      /(<!--[\s\S]*?-->)|(<!DOCTYPE[^>]*>)|(<style\b[^>]*>)([\s\S]*?)(<\/style>)|(<\/?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^<>]*?)?\/?>)/gi;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) out += escapeHtml(code.slice(last, m.index));
      if (m[1]) {
        out += `<span class="isp-tok-com">${escapeHtml(m[1])}</span>`;
      } else if (m[2]) {
        out += `<span class="isp-tok-kw">${escapeHtml(m[2])}</span>`;
      } else if (m[3]) {
        out += highlightHtmlTag(m[3]) + highlightCss(m[4]) + highlightHtmlTag(m[5]);
      } else if (m[6]) {
        out += highlightHtmlTag(m[6]);
      }
      last = re.lastIndex;
    }
    if (last < code.length) out += escapeHtml(code.slice(last));
    return out;
  }

  function highlightPython(code) {
    const re =
      /(#[^\n]*)|((?:[rRbBfFuU]{0,2})(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|(\bdef\b)(\s+)([a-zA-Z_]\w*)|(\b(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)\b)|(\b(?:print|input|len|range|int|float|str|bool|list|dict|set|tuple|abs|min|max|sum|sorted|enumerate|zip|map|filter|open|type|round|pow|chr|ord|append|insert|remove|pop|sort|split|join|strip|replace|find|format)\b)|(\b\d+(?:\.\d+)?\b)|([+\-*/%=<>!&|^~])|([:()[\]{},.])/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) out += escapeHtml(code.slice(last, m.index));
      if (m[1]) out += `<span class="isp-tok-com">${escapeHtml(m[1])}</span>`;
      else if (m[2]) out += `<span class="isp-tok-str">${escapeHtml(m[2])}</span>`;
      else if (m[3]) {
        out +=
          `<span class="isp-tok-kw">${escapeHtml(m[3])}</span>` +
          escapeHtml(m[4]) +
          `<span class="isp-tok-fn">${escapeHtml(m[5])}</span>`;
      } else if (m[6]) out += `<span class="isp-tok-kw">${escapeHtml(m[6])}</span>`;
      else if (m[7]) out += `<span class="isp-tok-fn">${escapeHtml(m[7])}</span>`;
      else if (m[8]) out += `<span class="isp-tok-num">${escapeHtml(m[8])}</span>`;
      else if (m[9]) out += `<span class="isp-tok-op">${escapeHtml(m[9])}</span>`;
      else if (m[10]) out += `<span class="isp-tok-punc">${escapeHtml(m[10])}</span>`;
      last = re.lastIndex;
    }
    if (last < code.length) out += escapeHtml(code.slice(last));
    return out;
  }

  function highlightSql(code) {
    const re =
      /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:''|\\.|[^'])*'|"(?:""|\\.|[^"])*")|(\b(?:SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|TABLE|DATABASE|INDEX|VIEW|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|ON|AS|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|ORDER|BY|GROUP|HAVING|DISTINCT|LIMIT|OFFSET|TOP|ASC|DESC|PRIMARY|FOREIGN|KEY|REFERENCES|UNIQUE|CHECK|DEFAULT|AUTO_INCREMENT|AUTOINCREMENT|CONSTRAINT|ADD|COLUMN|UNION|ALL|CASE|WHEN|THEN|ELSE|END|EXISTS)\b)|(\b(?:COUNT|SUM|AVG|MIN|MAX|UPPER|LOWER|LENGTH|SUBSTR|ROUND|NOW|DATE|INT|INTEGER|BIGINT|SMALLINT|TINYINT|FLOAT|DOUBLE|DECIMAL|NUMERIC|VARCHAR|CHAR|TEXT|BOOLEAN|BOOL|DATETIME|TIMESTAMP)\b)|(\b\d+(?:\.\d+)?\b)|([=<>!*+\-/])|([(),;.])/gi;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      if (m.index > last) out += escapeHtml(code.slice(last, m.index));
      if (m[1]) out += `<span class="isp-tok-com">${escapeHtml(m[1])}</span>`;
      else if (m[2]) out += `<span class="isp-tok-str">${escapeHtml(m[2])}</span>`;
      else if (m[3]) out += `<span class="isp-tok-kw">${escapeHtml(m[3])}</span>`;
      else if (m[4]) out += `<span class="isp-tok-fn">${escapeHtml(m[4])}</span>`;
      else if (m[5]) out += `<span class="isp-tok-num">${escapeHtml(m[5])}</span>`;
      else if (m[6]) out += `<span class="isp-tok-op">${escapeHtml(m[6])}</span>`;
      else if (m[7]) out += `<span class="isp-tok-punc">${escapeHtml(m[7])}</span>`;
      last = re.lastIndex;
    }
    if (last < code.length) out += escapeHtml(code.slice(last));
    return out;
  }

  function highlightCode(rawCode) {
    const code = orderCssBeforeHtml(rawCode);
    const lang = detectCodeLanguage(code);
    let html = "";
    if (lang === "html") html = highlightHtml(code);
    else if (lang === "css") html = highlightCss(code);
    else if (lang === "python") html = highlightPython(code);
    else if (lang === "sql") html = highlightSql(code);
    else html = escapeHtml(code);

    const hasMixedCssHtml =
      lang === "html" &&
      (/<style\b/i.test(code) ||
        (code.indexOf("<") > 0 && /\{[\s\S]*?[a-zA-Z-]+\s*:\s*[^;{}]+[\s\S]*?\}/.test(code.slice(0, code.indexOf("<")))));

    const labels = {
      html: hasMixedCssHtml ? "CSS + HTML" : "HTML",
      css: "CSS",
      python: "Python",
      sql: "SQL",
      text: "Mã lệnh"
    };
    return { lang, label: labels[lang] || "Mã lệnh", html };
  }

  function renderCodeBlockHtml(rawCode) {
    const trimmed = String(rawCode || "").trim();
    if (!trimmed) return "";
    const { label, html } = highlightCode(trimmed);
    return `
      <div class="isp-code-wrap">
        <div class="isp-code-head">
          <span>&lt;/&gt; ${label}</span>
        </div>
        <pre class="isp-code-block"><code>${html}</code></pre>
      </div>
    `;
  }

  function formatRichText(raw) {
    const text = String(raw || "");
    const re = /`([^`]+)`|(<\/?[a-zA-Z!][a-zA-Z0-9-]*(?:\s+[^<>]*?)?\/?>)/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) out += escapeHtml(text.slice(last, m.index));
      if (m[1]) {
        const inner = highlightCode(m[1]).html;
        out += `<code class="isp-code-chip">${inner}</code>`;
      } else if (m[2]) {
        out += `<code class="isp-code-chip">${highlightHtmlTag(m[2])}</code>`;
      }
      last = re.lastIndex;
    }
    if (last < text.length) out += escapeHtml(text.slice(last));
    return out;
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

  function isAdvancedTierScore(scoreNum) {
    if (typeof scoreNum !== "number" || !Number.isFinite(scoreNum)) return false;
    return Math.round(scoreNum * 1000) / 1000 >= CONFIG.ADVANCED_SCORE_THRESHOLD;
  }

  function isUnansweredValue(val) {
    return val === undefined || val === null || val === "";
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
  // 4. ĐỌC DỮ LIỆU BÀI LÀM, TÁCH PHẦN I / PHẦN II & ĐẾM SỐ CÂU BỎ TRỐNG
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
    if (analysis.isAdvancedTier) {
      return {
        aiMode: "advanced",
        difficulty: "advanced",
        mode: "advanced",
        slots: [
          { type: "single", count: CONFIG.MIXED_SINGLE_COUNT },
          { type: "tf_cluster", count: CONFIG.MIXED_TF_COUNT }
        ],
        singleTargets: [],
        tfTargets: [],
        targets: []
      };
    }

    const hasSingleWrong = analysis.singleTopicsWithErrors.length > 0;
    const hasTfWrong = analysis.tfTopicsWithErrors.length > 0;

    if (hasSingleWrong && !hasTfWrong) {
      const singleTargets = pickRoundTargets(
        analysis.singleTopicsWithErrors,
        CONFIG.SINGLE_ONLY_COUNT,
        roundIndex
      );
      return {
        aiMode: "remedial",
        difficulty: "basic",
        mode: "single_only",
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
        aiMode: "remedial",
        difficulty: "basic",
        mode: "tf_only",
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
        aiMode: "remedial",
        difficulty: "basic",
        mode: "mixed",
        slots: [
          { type: "single", count: CONFIG.MIXED_SINGLE_COUNT },
          { type: "tf_cluster", count: CONFIG.MIXED_TF_COUNT }
        ],
        singleTargets,
        tfTargets,
        targets: singleTargets.concat(tfTargets)
      };
    }

    const fallbackTargets = analysis.weakTopicNames.slice(0, CONFIG.SINGLE_ONLY_COUNT).map((topicName) => ({
      part: "single",
      questionType: "single",
      topic: topicName,
      label: "Ôn lại kiến thức trọng tâm",
      context: "",
      question: `Củng cố kiến thức chuyên đề: ${topicName}`,
      correctAnswer: ""
    }));

    return {
      aiMode: "remedial",
      difficulty: "basic",
      mode: "remedial_basic",
      slots: [{ type: "single", count: CONFIG.SINGLE_ONLY_COUNT }],
      singleTargets: fallbackTargets,
      tfTargets: [],
      targets: fallbackTargets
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
    let totalUnanswered = 0;
    let totalSingleWrong = 0;
    let totalTfWrong = 0;

    questions.forEach((q, qIdx) => {
      if (q.type === "single" || (Array.isArray(q.options) && typeof q.correct === "number")) {
        totalItems++;
        const bucket = ensureBucket(singleByTopic, singleTopicOrder, q.topic);
        bucket.total++;
        const uAns = answers[q.id];
        const isBlank = isUnansweredValue(uAns);
        if (isBlank) totalUnanswered++;

        if (!isBlank && uAns === q.correct) {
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
            correctAnswer: truncate(prefix + optText, 120),
            isUnanswered: isBlank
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
          const flatAns = answers[`${q.id}_${itemId}`];
          const nestedAns = answers[q.id] && typeof answers[q.id] === "object" ? answers[q.id][itemId] : undefined;
          const uAns = !isUnansweredValue(flatAns) ? flatAns : nestedAns;
          const isBlank = isUnansweredValue(uAns);
          if (isBlank) totalUnanswered++;

          if (!isBlank && uAns === item.correct) {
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
              correctAnswer: expl ? truncate(`${ansWord} — ${expl}`, 120) : ansWord,
              isUnanswered: isBlank
            });
          }
        });
      }
    });

    const prioritizeAttemptedWrong = (bucket) => {
      bucket.wrongItems.sort((a, b) => Number(a.isUnanswered) - Number(b.isUnanswered));
      return bucket;
    };

    const singleTopicsWithErrors = singleTopicOrder
      .map((k) => singleByTopic[k])
      .filter((t) => t && t.wrongItems.length > 0)
      .map(prioritizeAttemptedWrong);

    const tfTopicsWithErrors = tfTopicOrder
      .map((k) => tfByTopic[k])
      .filter((t) => t && t.wrongItems.length > 0)
      .map(prioritizeAttemptedWrong);

    const weakTopicNames = [];
    const seenWeak = new Set();
    const pushWeakName = (name) => {
      const clean = cleanText(name);
      if (clean && !seenWeak.has(clean)) {
        seenWeak.add(clean);
        weakTopicNames.push(clean);
      }
    };

    if (lastBreakdown && Array.isArray(lastBreakdown.topicStats)) {
      lastBreakdown.topicStats
        .filter((t) => t && Number(t.total) > 0 && Number(t.correct) < Number(t.total))
        .sort((a, b) => a.correct / a.total - b.correct / b.total)
        .forEach((t) => pushWeakName(t.name));
    }
    singleTopicsWithErrors.forEach((t) => pushWeakName(t.name));
    tfTopicsWithErrors.forEach((t) => pushWeakName(t.name));

    if (totalItems === 0 && lastBreakdown) {
      const bdTotal = Number(lastBreakdown.totalItems || lastBreakdown.totalQuestions || 0);
      const bdBlank = Number(lastBreakdown.unanswered || lastBreakdown.blankCount || lastBreakdown.skipped || 0);
      if (bdTotal > 0) {
        totalItems = bdTotal;
        totalUnanswered = Math.max(0, Math.min(bdTotal, bdBlank));
      }
    }

    const scoreNum = extractScoreFromResult(resultEl, totalItems, totalCorrect);
    const totalWrong = totalSingleWrong + totalTfWrong;
    const scoreDisplay = scoreNum !== null ? `${scoreNum.toFixed(2)}/10` : "";
    const unansweredRatio = totalItems > 0 ? totalUnanswered / totalItems : 0;
    const isMostlyBlank = totalItems > 0 && unansweredRatio > CONFIG.BLANK_RATIO_THRESHOLD;
    const isAdvancedTier = isAdvancedTierScore(scoreNum);

    const studentSeed = hashKey(
      `${cleanText((student && (student.hoTen || student.name)) || "hs")}-${cleanText((student && student.lop) || "")}-${Math.random()}`
    );

    const analysis = {
      lessonTitle,
      student,
      scoreNum,
      scoreDisplay,
      scoreText: totalItems > 0 ? `${scoreDisplay} (sai ${totalWrong}/${totalItems})` : scoreDisplay,
      isAdvancedTier,
      totalItems,
      totalCorrect,
      totalWrong,
      totalUnanswered,
      unansweredRatio,
      isMostlyBlank,
      totalSingleWrong,
      totalTfWrong,
      singleTopicsWithErrors,
      tfTopicsWithErrors,
      weakTopicNames,
      historyKey: getStudentHistoryKey(student),
      studentSeed
    };

    analysis.previewPlan = buildQuestionPlanForRound(analysis, 0);
    return analysis;
  }

  // =========================================================================
  // 5. ĐIỀU HƯỚNG PHỤ & CẬP NHẬT "LỜI NHẮN CHÂN THÀNH" KHI BỎ TRỐNG > 50%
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

  function updateSincereMessageForBlankSubmission(resultContent, analysis) {
    if (!resultContent || !analysis || !analysis.isMostlyBlank) return;

    const allEls = Array.from(resultContent.querySelectorAll("p, div, span, li, blockquote, h3, h4, h5")).filter(
      (el) => !el.closest(`#${PANEL_ID}`)
    );

    const isDeepestMatch = (el, regex) => {
      const txt = cleanText(el.textContent);
      if (!regex.test(txt)) return false;
      return !Array.from(el.children).some((child) => regex.test(cleanText(child.textContent)));
    };

    const replaceKeepingInlineTitle = (el) => {
      if (!el || el.dataset.ispBlankPatched === "1") return true;
      const firstStrong = el.querySelector("strong, b");
      if (firstStrong && /lời\s*nhắn\s*chân\s*thành/i.test(cleanText(firstStrong.textContent))) {
        const labelHtml = firstStrong.outerHTML;
        el.innerHTML = `${labelHtml} ${escapeHtml(BLANK_SINCERE_MESSAGE)}`;
      } else {
        el.textContent = BLANK_SINCERE_MESSAGE;
      }
      el.dataset.ispBlankPatched = "1";
      return true;
    };

    const phraseRegex = /nhận\s*diện\s*đúng\s*phần\s*mình\s*đang\s*nhầm\s*lẫn/i;
    const phraseTarget = allEls.find((el) => isDeepestMatch(el, phraseRegex));
    if (phraseTarget) {
      replaceKeepingInlineTitle(phraseTarget);
      return;
    }

    const titleRegex = /lời\s*nhắn\s*chân\s*thành/i;
    const titleEl = allEls.find((el) => isDeepestMatch(el, titleRegex));
    if (!titleEl) return;

    const titleText = cleanText(titleEl.textContent);
    if (titleText.length > 45) {
      replaceKeepingInlineTitle(titleEl);
      return;
    }

    let sibling = titleEl.nextElementSibling;
    while (sibling) {
      if (!sibling.closest(`#${PANEL_ID}`) && cleanText(sibling.textContent).length > 10) {
        replaceKeepingInlineTitle(sibling);
        return;
      }
      sibling = sibling.nextElementSibling;
    }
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

  function renderLoading(cardEl, isAdvanced) {
    cardEl.classList.add("is-open");
    cardEl.classList.toggle("is-advanced-card", Boolean(isAdvanced));
    const headTitle = isAdvanced
      ? "🚀 Gia sư AI — Vận dụng chuẩn THPT"
      : "🤖 Gia sư AI — Ôn lại lỗ hổng";
    const loadingText = isAdvanced
      ? "⏳ Gia sư AI đang tạo bộ câu hỏi Vận dụng chuẩn thi Tốt nghiệp THPT..."
      : "⏳ Gia sư AI đang tạo câu hỏi Thông hiểu & Vận dụng thấp giúp em khắc phục các chuyên đề vừa làm sai...";

    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>${headTitle}</h5>
      </div>
      <div class="isp-card-body">
        <div class="isp-loading-row">
          <div class="isp-spinner"></div>
          <span>${loadingText}</span>
        </div>
      </div>
    `;
  }

  function renderError(cardEl, message, onRetry, isAdvanced) {
    cardEl.classList.add("is-open");
    cardEl.classList.toggle("is-advanced-card", Boolean(isAdvanced));
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>${isAdvanced ? "🚀 Gia sư AI — Vận dụng chuẩn THPT" : "🤖 Gia sư AI — Ôn lại lỗ hổng"}</h5>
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
    const isAdvanced = Boolean(analysis && analysis.isAdvancedTier);
    const questions = (Array.isArray(rawQuestions) ? rawQuestions : [])
      .map(normalizeAIQuestion)
      .filter(Boolean);

    if (!questions.length) {
      renderError(
        cardEl,
        escapeHtml(errorMsg || "AI đang bận, em hãy bấm thử lại sau vài giây nhé!"),
        onRegenerate,
        isAdvanced
      );
      return;
    }

    const letters = ["A", "B", "C", "D"];
    let totalChecks = 0;

    const qHtml = questions
      .map((q, qIdx) => {
        const codeBlock = renderCodeBlockHtml(q.code);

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

    const cardHeaderTitle = isAdvanced
      ? "🚀 Gia sư AI — Thử thách câu hỏi Vận dụng chuẩn THPT"
      : "🤖 Gia sư AI — Ôn lại lỗ hổng & Luyện Thông hiểu – Vận dụng";

    cardEl.classList.add("is-open");
    cardEl.classList.toggle("is-advanced-card", isAdvanced);
    cardEl.innerHTML = `
      <div class="isp-card-head">
        <h5>${cardHeaderTitle}</h5>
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
  // 7. GỌI CLOUDFLARE WORKER (MỞ CHO MỌI MỨC ĐIỂM, PHÂN HÓA REMEDIAL / ADVANCED)
  // =========================================================================
  function createSessionController(btnEl, cardEl, analysis) {
    async function requestQuiz() {
      const host = (window.location.hostname || "").toLowerCase();
      if (window.location.protocol === "file:" || (host && host !== "ictspark.io.vn" && host !== "www.ictspark.io.vn")) {
        renderError(
          cardEl,
          `Cloudflare Worker chỉ cho phép kết nối từ tên miền chính <strong>ictspark.io.vn</strong>. Bạn hãy mở trang trên tên miền chính để dùng Gia sư AI nhé!`,
          null,
          analysis.isAdvancedTier
        );
        cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
      }

      const history = readStudentHistory(analysis.historyKey);
      const currentRound = history.round;
      const plan = buildQuestionPlanForRound(analysis, currentRound);

      btnEl.disabled = true;
      renderLoading(cardEl, analysis.isAdvancedTier);
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

      try {
        const payload = {
          lessonTitle: analysis.lessonTitle,
          score: analysis.scoreNum,
          scoreText: analysis.scoreText,
          mode: plan.aiMode,
          difficulty: plan.difficulty,
          practiceMode: plan.mode,
          weakTopics: analysis.isAdvancedTier ? [] : analysis.weakTopicNames,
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
        renderError(cardEl, msg, requestQuiz, analysis.isAdvancedTier);
      } finally {
        window.clearTimeout(timer);
        btnEl.disabled = false;
      }
    }

    return requestQuiz;
  }

  // =========================================================================
  // 8. CHÈN GIAO DIỆN GIA SƯ AI PHÂN HÓA THEO ĐIỂM VÀO KHUNG KẾT QUẢ
  // =========================================================================
  function findInsertContainer(resultContent) {
    const aiSectionBox = resultContent.querySelector(".border-indigo-200");
    if (aiSectionBox && !aiSectionBox.closest(`#${PANEL_ID}`)) {
      return aiSectionBox;
    }
    return resultContent;
  }

  function buildPanelHtml(analysis) {
    const hasScoreBtn = Boolean(
      findExistingActionElement(["bảng điểm", "lịch sử điểm", "xem điểm", "scoreboard", "bangdiem"]) || CONFIG.SCOREBOARD_URL
    );

    if (analysis.isAdvancedTier) {
      const scoreBadge = analysis.scoreDisplay
        ? `<strong>${escapeHtml(analysis.scoreDisplay)}</strong>`
        : "từ <strong>8,0 điểm trở lên</strong>";

      return `
        <div class="isp-wrap is-advanced">
          <div class="isp-encourage is-advanced-msg">
            🎉 <strong>Chúc mừng em đã đạt ${scoreBadge}!</strong> Kiến thức nền tảng của em đã rất vững vàng.
            Hãy thử sức với các câu hỏi <strong>Vận dụng</strong> chuẩn thi Tốt nghiệp THPT cùng Gia sư AI để nâng cao điểm số nhé!
          </div>
          <div class="isp-actions">
            <button type="button" class="isp-btn isp-btn-advanced" id="isp-ask-ai-btn">
              🚀 Thử thách câu hỏi Vận dụng cùng Gia sư AI
            </button>
          </div>
          <div class="isp-card is-advanced-card" id="isp-ai-result-card" aria-live="polite"></div>
        </div>
      `;
    }

    const topicChipsHtml =
      !analysis.isMostlyBlank && analysis.weakTopicNames.length > 0
        ? `<div class="isp-topic-chips">${analysis.weakTopicNames
            .slice(0, 4)
            .map((t) => `<span class="isp-topic-chip">📌 ${escapeHtml(t)}</span>`)
            .join("")}</div>`
        : "";

    const encourageBoxHtml = analysis.isMostlyBlank
      ? `
        <div class="isp-encourage is-blank-msg">
          💌 <strong>Lời nhắn chân thành:</strong> ${escapeHtml(BLANK_SINCERE_MESSAGE)}
        </div>
      `
      : `
        <div class="isp-encourage is-remedial-msg">
          💪 <strong>Đừng nản nhé!</strong> Gia sư AI sẽ đồng hành giúp em ôn lại đúng các chuyên đề vừa làm sai bằng bộ câu hỏi Thông hiểu &amp; Vận dụng thấp để lấp đầy lỗ hổng kiến thức ngay lập tức.
          ${topicChipsHtml}
        </div>
      `;

    return `
      <div class="isp-wrap is-remedial">
        ${encourageBoxHtml}
        <div class="isp-actions">
          <button type="button" class="isp-btn isp-btn-remedial" id="isp-ask-ai-btn">
            🤖 Nhờ Gia sư AI ôn lại lỗ hổng &amp; luyện tập
          </button>
        </div>
        <div class="isp-sub-actions">
          <button type="button" class="isp-btn isp-btn-sub isp-btn-redo" id="isp-redo-btn">
            🔄 Làm lại bài
          </button>
          ${
            hasScoreBtn
              ? `<button type="button" class="isp-btn isp-btn-sub isp-btn-score" id="isp-scoreboard-btn">📊 Xem bảng điểm</button>`
              : ""
          }
        </div>
        <div class="isp-card" id="isp-ai-result-card" aria-live="polite"></div>
      </div>
    `;
  }

  function ensurePanelInjected() {
    const resultSection = document.getElementById("result-section");
    const resultContent = document.getElementById("result-content");
    if (!resultSection || !resultContent || resultSection.classList.contains("hidden")) return;
    if (cleanText(resultContent.textContent).length < 30) return;

    const analysis = analyzeLessonResult(resultContent);

    updateSincereMessageForBlankSubmission(resultContent, analysis);

    if (resultContent.querySelector(`#${PANEL_ID}`)) return;

    injectStyles();

    const panel = document.createElement("div");
    panel.id = PANEL_ID;
    panel.innerHTML = buildPanelHtml(analysis);

    const targetBox = findInsertContainer(resultContent);
    targetBox.appendChild(panel);

    const askBtn = panel.querySelector("#isp-ask-ai-btn");
    const cardEl = panel.querySelector("#isp-ai-result-card");
    if (askBtn && cardEl) {
      const requestQuiz = createSessionController(askBtn, cardEl, analysis);
      askBtn.addEventListener("click", requestQuiz);
    }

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
