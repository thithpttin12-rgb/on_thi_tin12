(function () {
  'use strict';

  var BXH_PASSWORD = '135135';
  var KEEP_UNLOCKED_IN_TAB = false; // Đổi thành true nếu muốn nhập 1 lần dùng suốt khi chưa đóng tab
  var SESSION_KEY = 'ictspark_bxh_unlocked_v1';

  var TARGET_FN_NAMES = [
    'viewScoresAction',
    'viewScores',
    'showScores',
    'openScores',
    'openLeaderboard',
    'showLeaderboard',
    'xemBangXepHang'
  ];

  // Các khung đăng nhập cần khóa nút bảng xếp hạng
  var LOGIN_SECTIONS = [
    '#login-section',
    '#start-section',
    '#login-screen',
    '#start-screen',
    '#welcome-section',
    '#intro-section'
  ].join(', ');

  // Các khung phía trong sau khi làm bài — luôn mở bình thường, không hỏi mật khẩu
  var PAGE_INTERNAL_SECTIONS = [
    '#result-section',
    '#result-content',
    '#result-screen',
    '#ket-qua-section',
    '#ketqua-section',
    '#quiz-section',
    '#quiz-screen',
    '#question-container',
    '#lam-bai-section',
    '#review-section',
    '#review-content',
    '#review-screen',
    '#xem-lai-section',
    '#scores-section',
    '#scores-screen',
    '#leaderboard-section',
    '#bxh-section'
  ].join(', ');

  var INTERNAL_SECTIONS = PAGE_INTERNAL_SECTIONS + ', #feedback-modal, #confirm-submit-modal, #result-modal';

  var modalOpen = false;
  var pendingAction = null;
  var prevBodyOverflow = '';

  function isUnlocked() {
    if (!KEEP_UNLOCKED_IN_TAB) return false;
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch (e) {
      return false;
    }
  }

  function markUnlocked() {
    if (!KEEP_UNLOCKED_IN_TAB) return;
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch (e) {}
  }

  function isVisible(el) {
    return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  }

  function hasVisibleInternalSection() {
    var nodes = document.querySelectorAll(PAGE_INTERNAL_SECTIONS);
    for (var i = 0; i < nodes.length; i++) {
      if (isVisible(nodes[i])) return true;
    }
    return false;
  }

  function isLoginFormVisible() {
    var el = document.querySelector(LOGIN_SECTIONS + ', #login-form, #hoTen, #start-btn');
    return isVisible(el);
  }

  function injectStyles() {
    if (document.getElementById('bxh-lock-style')) return;
    var style = document.createElement('style');
    style.id = 'bxh-lock-style';
    style.textContent = [
      '#bxh-lock-modal{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;padding:16px;background:rgba(15,23,42,.68);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);font-family:"Be Vietnam Pro",system-ui,-apple-system,sans-serif;}',
      '#bxh-lock-modal.bxh-show{display:flex;}',
      '#bxh-lock-card{width:100%;max-width:380px;background:#fff;border-radius:24px;border:3px solid #fb923c;padding:24px 22px 22px;box-shadow:0 24px 48px rgba(15,23,42,.28);text-align:center;box-sizing:border-box;}',
      '#bxh-lock-card *{box-sizing:border-box;}',
      '@keyframes bxhShake{0%,100%{transform:translateX(0);}20%,60%{transform:translateX(-8px);}40%,80%{transform:translateX(8px);}}',
      '.bxh-shake{animation:bxhShake .32s ease;}',
      '.bxh-icon{width:62px;height:62px;margin:0 auto 12px;border-radius:9999px;background:linear-gradient(135deg,#f97316,#dc2626);color:#fff;font-size:28px;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px rgba(234,88,12,.32);}',
      '.bxh-title{margin:0 0 6px;font-size:20px;font-weight:800;color:#c2410c;line-height:1.3;}',
      '.bxh-desc{margin:0 0 16px;font-size:14px;font-weight:600;color:#475569;line-height:1.45;}',
      '.bxh-input-wrap{position:relative;margin-bottom:10px;}',
      '#bxh-lock-input{width:100%;padding:13px 46px 13px 14px;border:2px solid #cbd5e1;border-radius:14px;font-size:16px!important;font-weight:700;letter-spacing:2px;color:#0f172a;outline:none;text-align:center;transition:border-color .15s,box-shadow .15s;}',
      '#bxh-lock-input:focus{border-color:#f97316;box-shadow:0 0 0 4px rgba(249,115,22,.16);}',
      '#bxh-lock-toggle{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:none;background:transparent;font-size:18px;cursor:pointer;padding:6px 8px;color:#64748b;line-height:1;}',
      '#bxh-lock-err{display:none;margin:0 0 12px;padding:9px 12px;border-radius:10px;background:#fef2f2;border:1px solid #fecaca;color:#dc2626;font-size:13px;font-weight:700;line-height:1.35;}',
      '#bxh-lock-err.bxh-show{display:block;}',
      '.bxh-actions{display:flex;gap:10px;margin-top:14px;}',
      '.bxh-btn{flex:1;min-height:46px;border-radius:14px;font-size:15px;font-weight:800;cursor:pointer;border:none;font-family:inherit;transition:opacity .15s;}',
      '.bxh-btn:active{opacity:.88;}',
      '.bxh-btn-cancel{background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;}',
      '.bxh-btn-submit{background:linear-gradient(135deg,#f97316,#dc2626);color:#fff;box-shadow:0 6px 14px rgba(234,88,12,.28);}'
    ].join('');
    document.head.appendChild(style);
  }

  function ensureModal() {
    var existing = document.getElementById('bxh-lock-modal');
    if (existing) return existing;

    injectStyles();

    var overlay = document.createElement('div');
    overlay.id = 'bxh-lock-modal';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'bxh-lock-title');
    overlay.innerHTML = [
      '<div id="bxh-lock-card">',
      '  <div class="bxh-icon">🔒</div>',
      '  <h3 id="bxh-lock-title" class="bxh-title">Khu vực dành riêng cho giáo viên</h3>',
      '  <p class="bxh-desc">Vui lòng nhập mật khẩu để mở <b>Bảng xếp hạng</b>.</p>',
      '  <form id="bxh-lock-form" autocomplete="off">',
      '    <div class="bxh-input-wrap">',
      '      <input id="bxh-lock-input" name="bxh_pin_nocache" type="password" inputmode="numeric" autocomplete="new-password" placeholder="Nhập mật khẩu">',
      '      <button type="button" id="bxh-lock-toggle" aria-label="Hiện hoặc ẩn mật khẩu">👁</button>',
      '    </div>',
      '    <div id="bxh-lock-err">⚠️ Sai mật khẩu! Vui lòng nhập lại.</div>',
      '    <div class="bxh-actions">',
      '      <button type="button" id="bxh-lock-cancel" class="bxh-btn bxh-btn-cancel">Hủy</button>',
      '      <button type="submit" class="bxh-btn bxh-btn-submit">Mở khóa</button>',
      '    </div>',
      '  </form>',
      '</div>'
    ].join('');
    document.body.appendChild(overlay);

    var card = document.getElementById('bxh-lock-card');
    var form = document.getElementById('bxh-lock-form');
    var input = document.getElementById('bxh-lock-input');
    var toggleBtn = document.getElementById('bxh-lock-toggle');
    var cancelBtn = document.getElementById('bxh-lock-cancel');
    var errBox = document.getElementById('bxh-lock-err');

    toggleBtn.addEventListener('click', function () {
      if (input.type === 'password') {
        input.type = 'text';
        toggleBtn.textContent = '🙈';
      } else {
        input.type = 'password';
        toggleBtn.textContent = '👁';
      }
      input.focus();
    });

    cancelBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = (input.value || '').trim();
      if (val === BXH_PASSWORD) {
        markUnlocked();
        var cb = pendingAction;
        closeModal();
        if (typeof cb === 'function') {
          try { cb(); } catch (err) { console.error(err); }
        }
      } else {
        errBox.classList.add('bxh-show');
        card.classList.remove('bxh-shake');
        void card.offsetWidth;
        card.classList.add('bxh-shake');
        input.focus();
        input.select();
      }
    });

    return overlay;
  }

  function openPasswordModal(onSuccess) {
    if (isUnlocked()) {
      if (typeof onSuccess === 'function') onSuccess();
      return;
    }
    if (modalOpen) return;

    var overlay = ensureModal();
    var input = document.getElementById('bxh-lock-input');
    var toggleBtn = document.getElementById('bxh-lock-toggle');
    var errBox = document.getElementById('bxh-lock-err');

    pendingAction = onSuccess || null;
    modalOpen = true;
    prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    input.value = '';
    input.type = 'password';
    toggleBtn.textContent = '👁';
    errBox.classList.remove('bxh-show');
    overlay.classList.add('bxh-show');

    setTimeout(function () {
      try { input.focus(); } catch (e) {}
    }, 60);
  }

  function closeModal() {
    var input = document.getElementById('bxh-lock-input');
    if (input) {
      try { input.blur(); } catch (e) {}
    }
    var overlay = document.getElementById('bxh-lock-modal');
    if (overlay) overlay.classList.remove('bxh-show');
    document.body.style.overflow = prevBodyOverflow || '';
    modalOpen = false;
    pendingAction = null;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalOpen) closeModal();
  });

  function isLeaderboardTrigger(el) {
    if (!el) return false;
    if (el.id === 'view-scores-btn') return true;
    var onclickAttr = (el.getAttribute && el.getAttribute('onclick')) || '';
    for (var i = 0; i < TARGET_FN_NAMES.length; i++) {
      if (onclickAttr.indexOf(TARGET_FN_NAMES[i]) !== -1) return true;
    }
    var txt = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    return /bảng\s*xếp\s*hạng|xem\s*bxh/.test(txt);
  }

  function isLoginLeaderboardTrigger(el) {
    if (!el) return false;
    if (el.closest('#bxh-lock-modal')) return false;
    if (el.closest(INTERNAL_SECTIONS)) return false;
    if (!isLeaderboardTrigger(el)) return false;

    // 1. Nút nằm trong khung đăng nhập
    if (el.closest(LOGIN_SECTIONS)) return true;

    // 2. Dự phòng nếu file đề khác không bọc trong #login-section
    if (el.id === 'view-scores-btn' && !hasVisibleInternalSection()) return true;
    if (isLoginFormVisible() && !hasVisibleInternalSection()) return true;

    return false;
  }

  // Chỉ chặn ở pha capture đối với nút bảng xếp hạng ngoài màn hình đăng nhập
  document.addEventListener('click', function (e) {
    var rawTarget = e.target && e.target.nodeType === 1
      ? e.target
      : (e.target && e.target.parentElement);
    var target = rawTarget && rawTarget.closest
      ? rawTarget.closest('button, a, [role="button"]')
      : null;

    if (!target) return;
    if (target.dataset && target.dataset.bxhBypass === '1') {
      delete target.dataset.bxhBypass;
      return;
    }
    if (!isLoginLeaderboardTrigger(target)) return;
    if (isUnlocked()) return;

    e.preventDefault();
    e.stopPropagation();
    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();

    openPasswordModal(function () {
      target.dataset.bxhBypass = '1';
      target.click();
    });
  }, true);
})();