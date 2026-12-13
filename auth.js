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

  const TRIAL_TEXT = {
    vi: {
      normal: (d, n) => `⏳ Bạn đang dùng thử đến hết ngày <strong>${d}</strong> — còn <strong>${n} ngày</strong> dùng thử.`,
      warn: (d, n) => `⚠️ Sắp hết hạn dùng thử! Gói của bạn dùng thử đến ngày <strong>${d}</strong> — chỉ còn <strong>${n} ngày</strong>.`,
      lastDay: (d) => `🚨 Hôm nay (<strong>${d}</strong>) là ngày dùng thử cuối cùng (còn <strong>0 ngày</strong>). Vui lòng liên hệ gia hạn để không gián đoạn dữ liệu.`,
      expired: (d, n) => `⛔ Thời gian dùng thử đã kết thúc vào ngày <strong>${d}</strong> (quá hạn <strong>${n} ngày</strong>). Vui lòng liên hệ để nâng cấp/gia hạn.`,
      limitNote: (m) => ` (≤ ${m}tr)`,
      waitApproval: 'Chờ sếp duyệt',
      noPayAlert: '🔒 Tài khoản <strong>Kế toán viên</strong> chỉ được lập bảng kê & xuất Excel UNC. Cần Giám đốc hoặc Kế toán trưởng xác nhận chi.',
      titleInfo: (u, rText, rCode) => `Tài khoản: ${u} | Vai trò: ${rText} (${rCode})`
    },
    en: {
      normal: (d, n) => `⏳ Trial valid until <strong>${d}</strong> — <strong>${n} days</strong> remaining.`,
      warn: (d, n) => `⚠️ Trial expiring soon! Valid until <strong>${d}</strong> — only <strong>${n} days</strong> left.`,
      lastDay: (d) => `🚨 Today (<strong>${d}</strong>) is your last trial day (<strong>0 days</strong> left). Please contact us to renew.`,
      expired: (d, n) => `⛔ Your trial ended on <strong>${d}</strong> (<strong>${n} days</strong> overdue). Please contact us to upgrade or renew.`,
      limitNote: (m) => ` (≤ ${m}M)`,
      waitApproval: 'Pending approval',
      noPayAlert: '🔒 <strong>Accountant</strong> accounts can only prepare payment runs & export bank Excel. Director or Chief Accountant approval is required to confirm payment.',
      titleInfo: (u, rText, rCode) => `Account: ${u} | Role: ${rText} (${rCode})`
    },
    fr: {
      normal: (d, n) => `⏳ Essai valable jusqu'au <strong>${d}</strong> — <strong>${n} jours</strong> restants.`,
      warn: (d, n) => `⚠️ L'essai expire bientôt ! Valable jusqu'au <strong>${d}</strong> — plus que <strong>${n} jours</strong>.`,
      lastDay: (d) => `🚨 Aujourd'hui (<strong>${d}</strong>) est le dernier jour d'essai (<strong>0 jour</strong> restant). Contactez-nous pour renouveler.`,
      expired: (d, n) => `⛔ Votre essai a pris fin le <strong>${d}</strong> (<strong>${n} jours</strong> de retard). Contactez-nous pour prolonger.`,
      limitNote: (m) => ` (≤ ${m}M)`,
      waitApproval: 'En attente',
      noPayAlert: '🔒 Le rôle <strong>Comptable</strong> permet uniquement de préparer les paiements et exporter Excel. Validation du Directeur ou Chef comptable requise.',
      titleInfo: (u, rText, rCode) => `Compte : ${u} | Rôle : ${rText} (${rCode})`
    },
    ja: {
      normal: (d, n) => `⏳ 試用期限は <strong>${d}</strong> までです — 残り <strong>${n} 日</strong>。`,
      warn: (d, n) => `⚠️ 試用期限が近づいています！期限 <strong>${d}</strong> — 残り <strong>${n} 日</strong>。`,
      lastDay: (d) => `🚨 本日（<strong>${d}</strong>）が試用最終日です（残り <strong>0 日</strong>）。継続利用はお問い合わせください。`,
      expired: (d, n) => `⛔ 試用期間は <strong>${d}</strong> に終了しました（<strong>${n} 日</strong>経過）。更新・アップグレードはお問い合わせください。`,
      limitNote: (m) => ` (≤ ${m}M)`,
      waitApproval: '承認待ち',
      noPayAlert: '🔒 <strong>経理担当</strong>は支払バッチ作成と振込Excel出力のみ可能です。支払確定には取締役または経理部長の承認が必要です。',
      titleInfo: (u, rText, rCode) => `アカウント: ${u} | 権限: ${rText} (${rCode})`
    },
    ko: {
      normal: (d, n) => `⏳ 체험판 만료일: <strong>${d}</strong> — <strong>${n}일</strong> 남음.`,
      warn: (d, n) => `⚠️ 체험판 만료 임박! 만료일 <strong>${d}</strong> — <strong>${n}일</strong> 남음.`,
      lastDay: (d) => `🚨 오늘(<strong>${d}</strong>)이 체험 마지막 날입니다(<strong>0일</strong> 남음). 연장하려면 문의해 주세요.`,
      expired: (d, n) => `⛔ 체험 기간이 <strong>${d}</strong>에 종료되었습니다(<strong>${n}일</strong> 경과). 업그레이드/연장을 문의해 주세요.`,
      limitNote: (m) => ` (≤ ${m}M)`,
      waitApproval: '결재 대기',
      noPayAlert: '🔒 <strong>회계담당자</strong>는 지급 내역 작성 및 이체 Excel 내보내기만 가능합니다. 지급 확정은 대표이사 또는 회계팀장 승인이 필요합니다.',
      titleInfo: (u, rText, rCode) => `계정: ${u} | 역할: ${rText} (${rCode})`
    },
    zh: {
      normal: (d, n) => `⏳ 试用有效期至 <strong>${d}</strong> — 剩余 <strong>${n} 天</strong>。`,
      warn: (d, n) => `⚠️ 试用期即将结束！有效期至 <strong>${d}</strong> — 仅剩 <strong>${n} 天</strong>。`,
      lastDay: (d) => `🚨 今天（<strong>${d}</strong>）是试用的最后一天（剩余 <strong>0 天</strong>）。请联系续费以免影响使用。`,
      expired: (d, n) => `⛔ 试用期已于 <strong>${d}</strong> 结束（已超期 <strong>${n} 天</strong>）。请联系升级或续费。`,
      limitNote: (m) => ` (≤ ${m}M)`,
      waitApproval: '待审批',
      noPayAlert: '🔒 <strong>会计专员</strong>仅可编制付款批次与导出银行 Excel，确认付款需经总经理或财务主管审批。',
      titleInfo: (u, rText, rCode) => `账号：${u} | 角色：${rText} (${rCode})`
    }
  };

  function getActiveLang() {
    const lang = window.getCurrentLang ? window.getCurrentLang() : (localStorage.getItem('AP_SMART_LANG') || 'vi');
    return TRIAL_TEXT[lang] ? lang : 'vi';
  }

  function getI18nBundle() {
    const lang = getActiveLang();
    return TRIAL_TEXT[lang] || TRIAL_TEXT.vi;
  }

  function normalizeRole(rawRole) {
    const r = (rawRole || '').trim().toLowerCase();
    if (r === 'chief_acc') return 'chief_account';
    return r || 'director';
  }

  function getRoleText(roleKey) {
    const lang = getActiveLang();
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

    const tpl = getI18nBundle();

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
      message = tpl.normal(trial.formattedDate, trial.daysLeft);
    } else if (trial.daysLeft > 0) {
      styleClass = 'bg-amber-50 border-amber-300 text-amber-900';
      message = tpl.warn(trial.formattedDate, trial.daysLeft);
    } else if (trial.daysLeft === 0) {
      styleClass = 'bg-rose-50 border-rose-300 text-rose-900';
      message = tpl.lastDay(trial.formattedDate);
    } else {
      styleClass = 'bg-rose-100 border-rose-300 text-rose-950';
      message = tpl.expired(trial.formattedDate, Math.abs(trial.daysLeft));
    }

    banner.className = `w-full border-b px-4 py-2 text-xs sm:text-sm flex flex-wrap items-center justify-center gap-2 text-center ${styleClass}`;
    banner.innerHTML = `<span>${message}</span>`;
  }

  function applyRolePermissionsToDOM() {
    if (isLoginPage) return;
    const auth = window.AP_AUTH;
    const tpl = getI18nBundle();
    const roleMeta = ROLE_LABELS[auth.role] || ROLE_LABELS.director;
    const roleText = getRoleText(auth.role);

    renderTrialBanner();

    // 1. Gắn huy hiệu chức danh cạnh tên công ty trên Header
    const badgeEl = findCompanyBadgeElement(auth.companyName);
    if (badgeEl) {
      const limitNote = (auth.role === 'chief_account' && auth.approveLimit > 0)
        ? tpl.limitNote((auth.approveLimit / 1e6).toFixed(0))
        : '';
      const hasDot = (badgeEl.textContent || '').trim().startsWith('●');
      const dotPrefix = hasDot ? '● ' : '';
      const nextHtml = `${dotPrefix}${auth.companyName} <span class="ml-1 px-2 py-0.5 text-[10px] font-bold rounded-full border ${roleMeta.cls}">${roleText}${limitNote}</span>`;
      if (badgeEl.innerHTML !== nextHtml) {
        badgeEl.innerHTML = nextHtml;
      }
      badgeEl.title = tpl.titleInfo(auth.username, roleText, auth.role);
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
        btn.outerHTML = `<span class="text-[11px] font-medium text-amber-600 bg-amber-50 px-2 py-1 rounded">${tpl.waitApproval}</span>`;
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
          submitPayBtn.parentNode.appendChild(note);
        }
        const alertEl = document.getElementById('noPayPermAlert');
        if (alertEl && alertEl.innerHTML !== tpl.noPayAlert) {
          alertEl.innerHTML = tpl.noPayAlert;
        }
      }
      document.querySelectorAll('button[onclick*="openPayImportModal"]').forEach(el => el.classList.add('hidden'));
    }
  }

  let lastSeenLang = getActiveLang();

  function syncOnLanguageChange() {
    const curLang = getActiveLang();
    if (curLang !== lastSeenLang) {
      lastSeenLang = curLang;
      const badgeEl = findCompanyBadgeElement(window.AP_AUTH?.companyName);
      if (badgeEl) delete badgeEl.dataset.roleRendered;
    }
    applyRolePermissionsToDOM();
  }

  document.addEventListener('DOMContentLoaded', () => {
    syncOnLanguageChange();

    const prevLangCb = window.onLanguageChanged;
    window.onLanguageChanged = function (lang) {
      if (typeof prevLangCb === 'function') prevLangCb(lang);
      syncOnLanguageChange();
    };

    document.addEventListener('change', (e) => {
      if (e.target && e.target.closest('[data-lang-mount], .ap-lang-select, select[id*="lang"], select[class*="lang"]')) {
        setTimeout(syncOnLanguageChange, 0);
      }
    });

    window.addEventListener('i18n:change', syncOnLanguageChange);
    window.addEventListener('languagechange', syncOnLanguageChange);

    setInterval(() => {
      const curLang = getActiveLang();
      if (curLang !== lastSeenLang) {
        syncOnLanguageChange();
      }
    }, 300);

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
