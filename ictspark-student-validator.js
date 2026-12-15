/*================================================================================================
  ICTSPARK - BỘ KIỂM TRA HỌ TÊN & LỚP HỌC SINH DÙNG CHUNG (v2.1)
  Đặt file này ở thư mục gốc website (ngang hàng với index.html và ictspark-ai-helper.js)
  Nhúng vào cuối thẻ <body> của các trang bài học:
      <script src="/ictspark-student-validator.js"></script>
=================================================================================================*/
(function (global) {
    'use strict';

    // Chuẩn hóa Unicode NFC, xóa ký tự ẩn và đổi dấu cách đặc biệt về dấu cách thường
    function normalizeCleanText(str) {
        var s = String(str || '');
        if (typeof s.normalize === 'function') {
            s = s.normalize('NFC');
        }
        // Xóa ký tự ẩn (Zero-Width, BOM, Soft Hyphen) do bàn phím gợi ý trên điện thoại chèn vào
        s = s.replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '');
        // Chuẩn hóa mọi loại dấu cách đặc biệt (Non-Breaking Space...) về dấu cách thường
        s = s.replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000\t\r\n]/g, ' ');
        // Chuẩn hóa dấu nháy cong trên iOS/macOS về nháy đơn thường
        s = s.replace(/[’‘`]/g, "'");
        return s;
    }

    // Chuyển tiếng Việt có dấu sang không dấu để kiểm tra bộ lọc cụm từ cấm
    function removeVietnameseTones(str) {
        var s = normalizeCleanText(str);
        if (typeof s.normalize === 'function') {
            s = s.normalize('NFD');
        }
        return s
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .toLowerCase();
    }

    // Đầy đủ toàn bộ chữ cái tiếng Việt có dấu + chữ Latin + dấu cách + dấu ' và - (tên dân tộc / tên ghép)
    var VALID_VIETNAMESE_NAME_REGEX = /^[a-zA-ZàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ\s'\-]+$/;
    var INVALID_PUNCTUATION_REGEX = /(?:^['\-]|['\-]$|\s['\-]|['\-]\s|['\-]{2,})/;

    // Từ thô tục tiếng Việt: kiểm tra CHÍNH XÁC CÓ DẤU để không chặn nhầm tên thật (Đại, Đài, Lớn, Đèo, Bưởi, Các, Ngũ...)
    var EXACT_BAD_WORDS_WITH_TONES = [
        'địt', 'đụ', 'đéo', 'đệch', 'lồn', 'cặc', 'buồi', 'dái', 'đĩ', 'điếm', 'phò',
        'chó', 'ngu', 'đần', 'khùng', 'điên', 'rác', 'cứt', 'ỉa', 'đái', 'mẹ', 'má', 'cha', 'bố'
    ];

    // Chỉ giữ từ viết tắt thô tục / tiếng Anh / rác KHÔNG trùng với tên tiếng Việt có dấu khi bỏ dấu
    var SAFE_SINGLE_BAD_NO_TONES = [
        'dm', 'dkm', 'dcm', 'dit', 'ditme', 'duma', 'dume', 'vcl', 'vl', 'cl', 'cc', 'ccc',
        'dech', 'loz', 'l0n', 'c4c', 'dmm', 'vkl', 'ml',
        'fuck', 'shit', 'bitch', 'dick', 'pussy', 'asshole', 'wtf',
        'admin', 'test', 'testing', 'abc', 'xyz', 'asdf', 'qwerty', 'haha', 'hihi', 'hehe',
        'huhu', 'kkk', 'kkkk', 'lol', 'lmao', 'noob', 'hacker', 'bot', 'guest', 'user'
    ];

    // Cụm từ cấm kiểm tra CÓ DẤU (tránh chặn nhầm tên thật như Lâm Thư, Lâm Thu, Đỗ Diễn, Đỗ Điền, Đỗ Ngũ...)
    var BAD_PHRASES_WITH_TONES = [
        'không tên', 'ẩn danh', 'học sinh', 'người lạ', 'vô danh', 'con chó', 'đồ ngu',
        'súc vật', 'mất dạy', 'bố láo', 'tào lao', 'đụ má', 'địt mẹ', 'con đĩ', 'thằng ngu',
        'con ngu', 'cái lồn', 'con cặc', 'thằng chó', 'đồ khùng', 'đồ điên',
        'không biết', 'chưa biết', 'test thử', 'làm thử', 'tên gì', 'ai biết', 'bố mày', 'mẹ mày', 'cha mày'
    ];

    // Cụm từ cấm không dấu an toàn (không trùng tên thật)
    var BAD_PHRASES_NO_TONES_SAFE = [
        'khong ten', 'hoc sinh', 'nguoi la', 'vo danh', 'con cho',
        'suc vat', 'mat day', 'bo lao', 'tao lao', 'du ma', 'dit me',
        'thang ngu', 'thang cho', 'do khung', 'khong biet', 'chua biet', 'test thu', 'ai biet'
    ];

    function hasExactPhrase(paddedText, phrase) {
        return paddedText.indexOf(' ' + phrase + ' ') !== -1;
    }

    function validateStudentInput(rawName, rawClass) {
        var name = normalizeCleanText(rawName).trim().replace(/\s+/g, ' ');
        var lop = normalizeCleanText(rawClass).trim().replace(/\s+/g, '').toLocaleUpperCase('vi-VN');

        if (!name || !lop) {
            return { ok: false, msg: '⚠️ Vui lòng nhập đầy đủ Họ và tên và Lớp trước khi bắt đầu!' };
        }

        if (!VALID_VIETNAMESE_NAME_REGEX.test(name) || INVALID_PUNCTUATION_REGEX.test(name)) {
            return { ok: false, msg: '⚠️ Họ và tên chỉ được chứa chữ cái tiếng Việt, không nhập số hoặc ký tự đặc biệt!' };
        }

        var words = name.split(' ');
        if (words.length < 2 || name.length < 4) {
            return { ok: false, msg: '⚠️ Vui lòng nhập đầy đủ cả Họ và Tên thật (ít nhất 2 từ)!' };
        }

        if (/(.)\1{2,}/i.test(name)) {
            return { ok: false, msg: '⚠️ Họ và tên không hợp lệ! Vui lòng nhập tên thật của em.' };
        }

        var lowerOriginal = name.toLocaleLowerCase('vi-VN');
        var lowerNoTone = removeVietnameseTones(name);
        var paddedOriginal = ' ' + lowerOriginal + ' ';
        var paddedNoTone = ' ' + lowerNoTone + ' ';
        var origTokens = lowerOriginal.split(' ');
        var noToneTokens = lowerNoTone.split(' ');

        var i;
        for (i = 0; i < BAD_PHRASES_WITH_TONES.length; i++) {
            if (hasExactPhrase(paddedOriginal, BAD_PHRASES_WITH_TONES[i])) {
                return { ok: false, msg: '🚫 Hệ thống phát hiện tên không phù hợp! Vui lòng nhập đúng Họ và Tên thật của em.' };
            }
        }
        for (i = 0; i < BAD_PHRASES_NO_TONES_SAFE.length; i++) {
            if (hasExactPhrase(paddedNoTone, BAD_PHRASES_NO_TONES_SAFE[i])) {
                return { ok: false, msg: '🚫 Hệ thống phát hiện tên không phù hợp! Vui lòng nhập đúng Họ và Tên thật của em.' };
            }
        }
        for (i = 0; i < origTokens.length; i++) {
            if (EXACT_BAD_WORDS_WITH_TONES.indexOf(origTokens[i]) !== -1) {
                return { ok: false, msg: '🚫 Nghiêm cấm nhập từ ngữ thiếu văn hóa! Vui lòng nhập đúng Họ và Tên thật.' };
            }
        }
        for (i = 0; i < noToneTokens.length; i++) {
            if (SAFE_SINGLE_BAD_NO_TONES.indexOf(noToneTokens[i]) !== -1) {
                return { ok: false, msg: '🚫 Tên không hợp lệ hoặc chứa từ ngữ bị cấm! Vui lòng nhập đúng Họ và Tên thật.' };
            }
        }

        if (lop.length < 2 || lop.length > 12 || !/^[0-9A-ZĐ/.\-]+$/.test(lop)) {
            return { ok: false, msg: '⚠️ Tên lớp không hợp lệ! Ví dụ hợp lệ: 10A1, 11A2, 12A1.' };
        }
        if (SAFE_SINGLE_BAD_NO_TONES.indexOf(lop.toLowerCase()) !== -1) {
            return { ok: false, msg: '🚫 Tên lớp không phù hợp! Vui lòng nhập đúng lớp của em.' };
        }

        var formattedName = words
            .map(function (w) {
                return w
                    .toLocaleLowerCase('vi-VN')
                    .split(/(['\-])/)
                    .map(function (part) {
                        if (part === "'" || part === '-' || !part) return part;
                        return part.charAt(0).toLocaleUpperCase('vi-VN') + part.slice(1);
                    })
                    .join('');
            })
            .join(' ');

        return { ok: true, hoTen: formattedName, lop: lop };
    }

    // Tự động ẩn thông báo lỗi khi học sinh gõ lại ô Họ tên hoặc Lớp
    function bindAutoClearLoginError() {
        var ids = ['hoTen', 'lop'];
        ids.forEach(function (id) {
            var el = document.getElementById(id);
            if (el && !el.dataset.ictsparkValidatorBound) {
                el.dataset.ictsparkValidatorBound = '1';
                el.addEventListener('input', function () {
                    var errDiv = document.getElementById('login-error');
                    if (errDiv) errDiv.classList.add('hidden');
                });
            }
        });
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', bindAutoClearLoginError);
        } else {
            bindAutoClearLoginError();
        }
    }

    // Gắn ra phạm vi toàn cục (tự động ghi đè hàm validateStudentInput cũ nếu có trong trang HTML)
    global.normalizeCleanText = normalizeCleanText;
    global.removeVietnameseTones = removeVietnameseTones;
    global.validateStudentInput = validateStudentInput;
    global.ICTSparkValidator = {
        version: '2.1.0',
        normalizeCleanText: normalizeCleanText,
        removeVietnameseTones: removeVietnameseTones,
        validateStudentInput: validateStudentInput
    };
})(window);
