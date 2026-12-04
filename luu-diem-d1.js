const WORKER_URL = "https://api-diem-thi.ten-tai-khoan.workers.dev";

// Tự động tạo mã đề duy nhất dựa trên đường dẫn và tên file HTML
function layMaDeTuDong() {
  // Nếu thẻ <body> có gắn sẵn data-ma-de thì ưu tiên dùng
  const customMaDe = document.body?.getAttribute("data-ma-de");
  if (customMaDe && customMaDe.trim() !== "") {
    return customMaDe.trim();
  }

  // Lấy đường dẫn file (ví dụ: /tin12/bai1.html -> tin12_bai1)
  let path = decodeURIComponent(window.location.pathname || "");
  path = path.replace(/^\/+|\/+$/g, ""); // Xóa dấu / đầu và cuối
  path = path.replace(/\.html?$/i, "");   // Xóa đuôi .html hoặc .htm

  if (!path || path === "index") {
    return "trang_chu";
  }

  // Chuyển dấu / hoặc ký tự đặc biệt thành dấu gạch dưới _
  return path.replace(/[^a-zA-Z0-9_-]+/g, "_");
}

const MA_DE_HIEN_TAI = layMaDeTuDong();

// Hàm lưu điểm lên Cloudflare D1 (gọi khi học sinh nộp bài)
async function luuDiemLenD1(hoTen, lop, diemSo) {
  try {
    const res = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        maDe: MA_DE_HIEN_TAI,
        hoTen: hoTen,
        lop: lop,
        diem: diemSo
      })
    });
    const data = await res.json();
    if (data.success) {
      await taiBangXepHang();
    }
    return data;
  } catch (error) {
    console.error("Lỗi khi lưu điểm lên D1:", error);
  }
}

// Hàm tải và hiển thị bảng xếp hạng riêng của file hiện tại
async function taiBangXepHang() {
  const tbody = document.getElementById("bang-xep-hang-body");
  if (!tbody) return;

  try {
    const res = await fetch(`${WORKER_URL}?maDe=${encodeURIComponent(MA_DE_HIEN_TAI)}`);
    const danhSach = await res.json();

    if (!Array.isArray(danhSach) || danhSach.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;">Chưa có dữ liệu điểm cho bài này</td></tr>`;
      return;
    }

    tbody.innerHTML = danhSach
      .map(
        (item, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${item.HO_TEN}</td>
          <td>${item.LOP}</td>
          <td><strong>${item.DIEM}</strong></td>
          <td>${item.NGAY_THI}</td>
        </tr>
      `
      )
      .join("");
  } catch (error) {
    console.error("Lỗi tải bảng xếp hạng:", error);
  }
}

// Tự động tải bảng xếp hạng ngay khi mở trang
document.addEventListener("DOMContentLoaded", taiBangXepHang);
