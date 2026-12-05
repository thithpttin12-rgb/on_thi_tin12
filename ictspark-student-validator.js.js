/*================================================================================================
  ICTSPARK - BỘ KIỂM TRA HỌ TÊN & LỚP HỌC SINH DÙNG CHUNG (v2.0)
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
        s = s.replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ');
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

    // Đầy đủ toàn bộ 134 chữ cái tiếng Việt có dấu (bao gồm ế, Ế, ý) + chữ Latin + dấu cách
    var VALID_VIETNAMESE_NAME_REGEX = /^[a-zA-ZàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ\s]+$/;

    var EXACT_BAD_WORDS_WITH_TONES = [
        'địt', 'đụ', 'đéo', 'đệch', 'lồn', 'cặc', 'buồi', 'dái', 'đĩ', 'điếm', 'phò',
        'chó', 'ngu', 'đần', 'khùng', 'điên', 'rác', 'cứt', 'ỉa', 'đái', 'mẹ', 'má', 'cha', 'bố'
    ];

    // Không đưa "dai", "ngu" vào mảng không dấu để tránh chặn nhầm tên thật (Đại, Đài, Ngũ)
    var SAFE_SINGLE_BAD_NO_TONES = [
        'dm', 'dkm', 'dcm', 'dit', 'ditme', 'duma', 'dume', 'vcl', 'vl', 'cl', 'cc', 'ccc',
        'lon', 'cac', 'buoi', 'deo', 'dech', 'loz', 'l0n', 'c4c', 'dmm', 'vkl', 'ml',
        'fuck', 'shit', 'bitch', 'dick', 'pussy', 'asshole', 'wtf', 'cho', 'cut',
        'admin', 'test', 'testing', 'abc', 'xyz', 'asdf', 'qwerty', 'haha', 'hihi', 'hehe',
        'huhu', 'kkk', 'kkkk', 'lol', 'lmao', 'noob', 'hacker', 'bot', 'guest', 'user'
    ];

    var BAD_PHRASES_NO_TONES = [
        'khong ten', 'an danh', 'hoc sinh', 'nguoi la', 'vo danh', 'con cho', 'do ngu',
        'suc vat', 'mat day', 'bo lao', 'tao lao', 'du ma', 'dit me', 'con di', 'thang ngu',
        'con ngu', 'cu cai', 'cai lon', 'con cac', 'thang cho', 'do khung', 'do dien',
        'khong biet', 'chua biet', 'test thu', 'lam thu', 'ten gi', 'ai biet', 'bo may', 'me may', 'cha may'
    ];

    function validateStudentInput(rawName, rawClass) {
        var name = normalizeCleanText(rawName).trim().replace(/\s+/g, ' ');
        var lop = normalizeCleanText(rawClass).trim().replace(/\s+/g, '').toLocaleUpperCase('vi-VN');

        if (!name || !lop) {
            return { ok: false, msg: '⚠️ Vui lòng nhập đầy đủ Họ và tên và Lớp trước khi bắt đầu!' };
        }

        if (!VALID_VIETNAMESE_NAME_REGEX.test(name)) {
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
        var paddedNoTone = ' ' + lowerNoTone + ' ';
        var origTokens = lowerOriginal.split(' ');
        var noToneTokens = lowerNoTone.split(' ');

        var i;
        for (i = 0; i < BAD_PHRASES_NO_TONES.length; i++) {
            if (paddedNoTone.indexOf(' ' + BAD_PHRASES_NO_TONES[i] + ' ') !== -1) {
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
            return { ok: false, msg: '⚠️ Tên lớp không hợp lệ! Ví dụ hợp lệ: 12A1, 12A6, 12A8.' };
        }
        if (SAFE_SINGLE_BAD_NO_TONES.indexOf(lop.toLowerCase()) !== -1) {
            return { ok: false, msg: '🚫 Tên lớp không phù hợp! Vui lòng nhập đúng lớp của em.' };
        }

        var formattedName = words
            .map(function (w) {
                return w.charAt(0).toLocaleUpperCase('vi-VN') + w.slice(1).toLocaleLowerCase('vi-VN');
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
        version: '2.0.0',
        normalizeCleanText: normalizeCleanText,
        removeVietnameseTones: removeVietnameseTones,
        validateStudentInput: validateStudentInput
    };
})(window);
