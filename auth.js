/**
 * AP-SMART FRONTEND RBAC & SESSION GUARD (auth.js)
 * Phân quyền:
 * - director   : Toàn quyền (Giám đốc)
 * - chief_acc  : Duyệt chi trong hạn mức + Xác nhận chi tiền (Kế toán trưởng)
 * - accountant : Thêm NCC, Nhập HĐ, Xuất Excel UNC; KHÔNG duyệt chi & KHÔNG chốt chi tiền (Kế toán viên)
 * - viewer     : Chỉ xem báo cáo & danh sách (Chỉ xem)
 */

(function () {
  const isLoginPage = window.location.pathname.endsWith('index.html') || window.location.pathname === '/';
  const sheetId = sessionStorage.getItem('ap_sheet_id');
  const username = sessionStorage.getItem('ap_username');

  if (!isLoginPage && (!sheetId || !username)) {
    window.location.replace('index.html');
    return;
  }

  const ROLE_LABELS = {
    director: { text: 'Giám đốc', cls: 'bg-purple-100 text-purple-800 border-purple-200' },
    chief_acc: { text: 'Kế toán trưởng', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
    accountant: { text: 'Kế toán viên', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
    viewer: { text: 'Chỉ xem', cls: 'bg-slate-200 text-slate-700 border-slate-300' }
  };

  window.AP_AUTH = {
    sheetId: sheetId || '',
    username: username || '',
    companyName: sessionStorage.getItem('ap_company_name') || username || '',
    role: (sessionStorage.getItem('ap_role') || 'director').toLowerCase(),
    approveLimit: Number(sessionStorage.getItem('ap_approve_limit') || 0),

    canWrite() {
      return this.role !== 'viewer';
    },
    canApprove() {
      return this.role === 'director' || this.role === 'chief_acc';
    },
    canPay() {
      return this.role === 'director' || this.role === 'chief_acc';
    },
    canAdminConfig() {
      return this.role === 'director' || this.role === 'chief_acc';
    },
    logout() {
      sessionStorage.removeItem('ap_sheet_id');
      sessionStorage.removeItem('ap_company_name');
      sessionStorage.removeItem('ap_username');
      sessionStorage.removeItem('ap_role');
      sessionStorage.removeItem('ap_approve_limit');
      localStorage.removeItem('ar_smart_user');
      window.location.replace('index.html');
    }
  };

  function applyRolePermissionsToDOM() {
    if (isLoginPage) return;
    const auth = window.AP_AUTH;
    const roleMeta = ROLE_LABELS[auth.role] || ROLE_LABELS.director;

    // 1. Gắn huy hiệu chức danh cạnh tên công ty trên Header
    const badgeEl = document.getElementById('companyBadgeName');
    if (badgeEl && !badgeEl.dataset.roleRendered) {
      badgeEl.dataset.roleRendered = '1';
      const limitNote = (auth.role === 'chief_acc' && auth.approveLimit > 0)
        ? ` (≤ ${(auth.approveLimit / 1e6).toFixed(0)}tr)`
        : '';
      badgeEl.innerHTML = `${auth.companyName} <span class="ml-1 px-2 py-0.5 text-[10px] font-bold rounded-full border ${roleMeta.cls}">${roleMeta.text}${limitNote}</span>`;
    }

    // 2. Ẩn nút cấu hình API URL với Kế toán viên & Viewer
    if (!auth.canAdminConfig()) {
      document.querySelectorAll('button[onclick*="openConfigModal"]').forEach(el => el.classList.add('hidden'));
    }

    // 3. Nếu là Viewer: ẩn toàn bộ nút thêm/nhập/import/duyệt/chi
    if (!auth.canWrite()) {
      document.querySelectorAll(
        'button[onclick*="openVendorModal"], button[onclick*="openCreateModal"], button[onclick*="openImportModal"], button[onclick*="openPdfModal"], button[onclick*="openPayImportModal"], #saveBtn, #createSubmitBtn'
      ).forEach(el => el.classList.add('hidden'));
    }

    // 4. Nếu không có quyền Duyệt chi (accountant, viewer): ẩn nút duyệt chi hàng loạt & từng dòng
    if (!auth.canApprove()) {
      const batchApproveBtn = document.getElementById('batchApproveBtn');
      if (batchApproveBtn) batchApproveBtn.classList.add('hidden');

      document.querySelectorAll('button[onclick*="approveSingle"]').forEach(btn => {
        btn.outerHTML = '<span class="text-[11px] font-medium text-amber-600 bg-amber-50 px-2 py-1 rounded">Chờ sếp duyệt</span>';
      });
    }

    // 5. Nếu không có quyền Chốt chi tiền (accountant, viewer): khóa nút Xác nhận Đã Chi & Import Thanh toán
    if (!auth.canPay()) {
      const submitPayBtn = document.getElementById('submitPaymentBtn');
      if (submitPayBtn) {
        submitPayBtn.disabled = true;
        submitPayBtn.classList.add('hidden');
        if (!document.getElementById('noPayPermAlert')) {
          const note = document.createElement('div');
          note.id = 'noPayPermAlert';
          note.className = 'p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium text-center';
          note.innerHTML = '🔒 Tài khoản <strong>Kế toán viên</strong> chỉ được lập bảng kê & xuất Excel UNC. Cần Giám đốc hoặc Kế toán trưởng xác nhận chi.';
          submitPayBtn.parentNode.appendChild(note);
        }
      }
      document.querySelectorAll('button[onclick*="openPayImportModal"]').forEach(el => el.classList.add('hidden'));
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyRolePermissionsToDOM();
    // Tự động áp dụng lại mỗi khi bảng dữ liệu render động xong
    const observer = new MutationObserver(() => applyRolePermissionsToDOM());
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
