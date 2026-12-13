/**
 * AP-SMART FRONTEND RBAC, TRIAL COUNTDOWN & SESSION GUARD (auth.js)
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
    director: {
      vi: 'Giám đốc',
      en: 'Director',
      fr: 'Directeur',
      ja: '取締役',
      ko: '대표이사',
      zh: '总经理',
      cls: 'bg-purple-100 text-purple-800 border-purple-200'
    },
    chief_account: {
      vi: 'Kế toán trưởng',
      en: 'Chief Accountant',
      fr: 'Chef comptable',
      ja: '経理部長',
      ko: '회계팀장',
      zh: '财务主管',
      cls: 'bg-indigo-100 text-indigo-800 border-indigo-200'
    },
    chief_acc: {
      vi: 'Kế toán trưởng',
      en: 'Chief Accountant',
      fr: 'Chef comptable',
      ja: '経理部長',
      ko: '회계팀장',
      zh: '财务主管',
      cls: 'bg-indigo-100 text-indigo-800 border-indigo-200'
    },
    accountant: {
      vi: 'Kế toán viên',
      en: 'Accountant',
      fr: 'Comptable',
      ja: '経理担当',
      ko: '회계담당자',
      zh: '会计专员',
      cls: 'bg-sky-100 text-sky-800 border-sky-200'
    },
    viewer: {
      vi: 'Chỉ xem',
      en: 'Viewer',
      fr: 'Lecture seule',
      ja: '閲覧のみ',
      ko: '조회 전용',
      zh: '仅查看',
      cls: 'bg-slate-200 text-slate-700 border-slate-300'
    }
  };

  function normalizeRole(rawRole) {
    const r = (rawRole || '').trim().toLowerCase();
    if (r === 'chief_acc') return 'chief_account';
    return r || 'director';
  }

  function getRoleText(roleKey) {
    const lang = window.getCurrentLang ? window.getCurrentLang() : 'vi';
    const meta = ROLE_LABELS[roleKey] || ROLE_LABELS.director;
    return meta[lang] || meta.vi;
  }

  function parseExpiryDate(rawVal) {
    if (!rawVal) return null;
    const str = String(rawVal).trim();
    const matchYmd = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (matchYmd) {
      return new Date(Number(matchYmd[1]), Number(matchYmd[2]) - 1, Number(matchYmd[3]));
    }
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return null;
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }

  function formatDateDisplay(d) {
    if (!d) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  function getTrialStatus() {
    const expiryDate = parseExpiryDate(sessionStorage.getItem('ap_expiry_date'));
    if (!expiryDate) return null;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((expiryDate - today) / 86400000);

    return {
      expiryDate,
      formattedDate: formatDateDisplay(expiryDate),
      daysLeft: diffDays
    };
  }

  const rawRole = normalizeRole(sessionStorage.getItem('ap_role'));

  window.AP_AUTH = {
    sheetId: sheetId || '',
    username: username || '',
    companyName: sessionStorage.getItem('ap_company_name') || username || '',
    role: rawRole,
    approveLimit: Number(sessionStorage.getItem('ap_approve_limit') || 0),
    expiryDate: sessionStorage.getItem('ap_expiry_date') || '',
    getTrialStatus,

    canWrite() {
      return this.role !== 'viewer';
    },
    canApprove() {
      return this.role === 'director' || this.role === 'chief_account';
    },
    canPay() {
      return this.role === 'director' || this.role === 'chief_account';
    },
    canAdminConfig() {
      return this.role === 'director' || this.role === 'chief_account';
    },
    logout() {
      sessionStorage.removeItem('ap_sheet_id');
      sessionStorage.removeItem('ap_company_name');
      sessionStorage.removeItem('ap_username');
      sessionStorage.removeItem('ap_role');
      sessionStorage.removeItem('ap_approve_limit');
      sessionStorage.removeItem('ap_expiry_date');
      localStorage.removeItem('ar_smart_user');
      window.location.replace('index.html');
    }
  };

  function findCompanyBadgeElement(companyName) {
    const byId = document.getElementById('companyBadgeName');
    if (byId) return byId;

    if (!companyName) return null;
    const candidates = Array.from(document.querySelectorAll('nav a, nav button, nav span, nav div, header a, header button, header span, header div'));
    return candidates.find(el => {
      if (el.querySelector('a, button, select, input')) return false;
      const txt = (el.textContent || '').trim();
      return txt === companyName || txt.startsWith(companyName + ' ') || txt.includes('● ' + companyName);
    }) || null;
  }

  function renderTrialBanner() {
    const trial = getTrialStatus();
    if (!trial) return;

    let banner = document.getElementById('apTrialCountdownBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'apTrialCountdownBanner';
      const navEl = document.querySelector('nav, header');
      if (navEl && navEl.parentNode) {
        navEl.insertAdjacentElement('afterend', banner);
      } else {
        document.body.prepend(banner);
      }
    }

    let styleClass = 'bg-indigo-50 border-indigo-200 text-indigo-900';
    let message = '';

    if (trial.daysLeft > 7) {
      message = `⏳ Bạn đang dùng thử đến hết ngày <strong>${trial.formattedDate}</strong> — còn <strong>${trial.daysLeft} ngày</strong> dùng thử.`;
    } else if (trial.daysLeft > 0) {
      styleClass = 'bg-amber-50 border-amber-300 text-amber-900';
      message = `⚠️ Sắp hết hạn dùng thử! Gói của bạn dùng thử đến ngày <strong>${trial.formattedDate}</strong> — chỉ còn <strong>${trial.daysLeft} ngày</strong>.`;
    } else if (trial.daysLeft === 0) {
      styleClass = 'bg-rose-50 border-rose-300 text-rose-900';
      message = `🚨 Hôm nay (<strong>${trial.formattedDate}</strong>) là ngày dùng thử cuối cùng (còn <strong>0 ngày</strong>). Vui lòng liên hệ gia hạn để không gián đoạn dữ liệu.`;
    } else {
      styleClass = 'bg-rose-100 border-rose-300 text-rose-950';
      message = `⛔ Thời gian dùng thử đã kết thúc vào ngày <strong>${trial.formattedDate}</strong> (quá hạn <strong>${Math.abs(trial.daysLeft)} ngày</strong>). Vui lòng liên hệ để nâng cấp/gia hạn.`;
    }

    banner.className = `w-full border-b px-4 py-2 text-xs sm:text-sm flex flex-wrap items-center justify-center gap-2 text-center ${styleClass}`;
    banner.innerHTML = `<span>${message}</span>`;
  }

  function applyRolePermissionsToDOM() {
    if (isLoginPage) return;
    const auth = window.AP_AUTH;
    const roleMeta = ROLE_LABELS[auth.role] || ROLE_LABELS.director;
    const roleText = getRoleText(auth.role);

    renderTrialBanner();

    // 1. Gắn huy hiệu chức danh cạnh tên công ty trên Header
    const badgeEl = findCompanyBadgeElement(auth.companyName);
    if (badgeEl) {
      const limitNote = (auth.role === 'chief_account' && auth.approveLimit > 0)
        ? ` (≤ ${(auth.approveLimit / 1e6).toFixed(0)}tr)`
        : '';
      const hasDot = (badgeEl.textContent || '').trim().startsWith('●');
      const dotPrefix = hasDot ? '● ' : '';
      const nextHtml = `${dotPrefix}${auth.companyName} <span class="ml-1 px-2 py-0.5 text-[10px] font-bold rounded-full border ${roleMeta.cls}">${roleText}${limitNote}</span>`;
      if (badgeEl.innerHTML !== nextHtml) {
        badgeEl.innerHTML = nextHtml;
      }
      badgeEl.title = `Tài khoản: ${auth.username} | Vai trò: ${roleText} (${auth.role})`;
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
    const prevLangCb = window.onLanguageChanged;
    window.onLanguageChanged = function (lang) {
      if (typeof prevLangCb === 'function') prevLangCb(lang);
      applyRolePermissionsToDOM();
    };

    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        applyRolePermissionsToDOM();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
