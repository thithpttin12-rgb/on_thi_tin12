const WORKER_URL = "https://api-diem-thi.thithpttin12.workers.dev";
let DU_LIEU_BANG_DIEM = [];

// Tự động lấy tên file HTML làm mã đề (ví dụ: bai1.html -> bai1)
function layMaDeTuDong() {
  const customMaDe = document.body?.getAttribute("data-ma-de");
  if (customMaDe && customMaDe.trim() !== "") return customMaDe.trim();

  let path = decodeURIComponent(window.location.pathname || "");
  path = path.replace(/^\/+|\/+$/g, "").replace(/\.html?$/i, "");
  if (!path || path === "index") return "trang_chu";
  return path.replace(/[^a-zA-Z0-9_-]+/g, "_");
}

const MA_DE_HIEN_TAI = layMaDeTuDong();
const STORAGE_KEY_MY_IDS = `my_submits_${MA_DE_HIEN_TAI}`;

function layDanhSachIdCuaEm() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY_MY_IDS) || "[]");
  } catch {
    return [];
  }
}

function luuIdCuaEm(id) {
  if (!id) return;
  const ds = layDanhSachIdCuaEm();
  if (!ds.includes(id)) {
    ds.push(id);
    localStorage.setItem(STORAGE_KEY_MY_IDS, JSON.stringify(ds));
  }
}

// Gọi hàm này khi học sinh bấm Nộp bài
async function luuDiemLenD1(hoTen, lop, diemSo, chiTietBaiLam) {
  try {
    const res = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        maDe: MA_DE_HIEN_TAI,
        hoTen: hoTen,
        lop: lop,
        diem: Number(diemSo),
        baiLam: chiTietBaiLam
      })
    });

    const data = await res.json();
    if (data.success) {
      luuIdCuaEm(data.id);
      await taiBangXepHang();
    }
    return data;
  } catch (error) {
    console.error("Lỗi lưu điểm lên D1:", error);
  }
}

// Tự động tải và hiển thị bảng xếp hạng của bài hiện tại
async function taiBangXepHang() {
  const tbody = document.getElementById("bang-xep-hang-body");
  if (!tbody) return;

  try {
    const res = await fetch(`${WORKER_URL}?maDe=${encodeURIComponent(MA_DE_HIEN_TAI)}`);
    const danhSach = await res.json();
    if (!Array.isArray(danhSach)) return;

    DU_LIEU_BANG_DIEM = danhSach;
    const myIds = layDanhSachIdCuaEm();
    const tongSoBai = danhSach.length;

    const indexBaiCuaEm = danhSach.findIndex((item) => myIds.includes(item.ID));
    if (indexBaiCuaEm !== -1 && typeof capNhatTheHocSinhThi === "function") {
      capNhatTheHocSinhThi(danhSach[indexBaiCuaEm], indexBaiCuaEm + 1, tongSoBai);
    }

    tbody.innerHTML = danhSach
      .map((item, index) => {
        const laCuaEm = myIds.includes(item.ID);
        const nhanEm = laCuaEm ? `<span class="badge-em">Em</span>` : "";
        const diemHienThi = Number(item.DIEM).toFixed(2);

        return `
          <tr class="${laCuaEm ? "row-cua-em" : ""}">
            <td>${index + 1}</td>
            <td>${item.LOP}</td>
            <td>${item.HO_TEN} ${nhanEm}</td>
            <td><strong>${diemHienThi}</strong></td>
            <td>${item.NGAY_THI}</td>
            <td>
              <button type="button" class="btn-xem-lai" onclick="moXemLaiTuD1(${index})">
                👀 Xem lại
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  } catch (error) {
    console.error("Lỗi tải bảng xếp hạng:", error);
  }
}

function moXemLaiTuD1(index) {
  const banGhi = DU_LIEU_BANG_DIEM[index];
  if (!banGhi) return;

  let chiTiet = {};
  try {
    chiTiet = typeof banGhi.BAI_LAM === "string" ? JSON.parse(banGhi.BAI_LAM) : banGhi.BAI_LAM;
  } catch {
    chiTiet = {};
  }

  if (typeof xemLaiBai === "function") {
    xemLaiBai({
      hoTen: banGhi.HO_TEN,
      lop: banGhi.LOP,
      diem: banGhi.DIEM,
      ngayThi: banGhi.NGAY_THI,
      ...chiTiet
    });
  }
}

document.addEventListener("DOMContentLoaded", taiBangXepHang);
