// ============================================================
// AP-Smart Auth Module (Supabase Auth + Multi-tenant Profiles)
// Dùng chung project Supabase với ARSmart
// ============================================================

(function () {
    'use strict';

    const PUBLIC_PAGES = ['index.html', '', '/'];

    function getCurrentPage() {
        const path = window.location.pathname;
        const page = path.substring(path.lastIndexOf('/') + 1);
        return page || 'index.html';
    }

        function getSupabaseClient() {
        if (window.supabaseClient) return window.supabaseClient;
        if (typeof sbClient !== 'undefined' && sbClient) {
            window.supabaseClient = sbClient;
            return window.supabaseClient;
        }
        const url = window.SUPABASE_URL || (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : null);
        const key = window.SUPABASE_ANON_KEY || (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : null);
        if (window.supabase && typeof window.supabase.createClient === 'function' && url && key) {
            window.supabaseClient = window.supabase.createClient(url, key);
            return window.supabaseClient;
        }
        return null;
        }

    function redirectToLogin() {
        const page = getCurrentPage();
        if (!PUBLIC_PAGES.includes(page)) {
            window.location.href = 'index.html';
        }
    }

    function renderTrialBanner(profile) {
        if (!profile || !profile.trial_end_date) return;

        const now = new Date();
        const trialEnd = new Date(profile.trial_end_date);
        const diffDays = Math.ceil((trialEnd - now) / (1000 * 60 * 60 * 24));

        if (profile.subscription_status === 'active') return;

        let existing = document.getElementById('ap-trial-banner');
        if (!existing) {
            existing = document.createElement('div');
            existing.id = 'ap-trial-banner';
            existing.style.cssText = [
                'width: 100%',
                'padding: 8px 16px',
                'font-size: 13px',
                'font-weight: 500',
                'text-align: center',
                'z-index: 9999',
                'position: sticky',
                'top: 0',
                'left: 0'
            ].join(';');
            document.body.prepend(existing);
        }

        if (diffDays <= 0) {
            existing.style.background = '#fee2e2';
            existing.style.color = '#991b1b';
            existing.style.borderBottom = '1px solid #fca5a5';
            existing.textContent = 'Thời gian dùng thử AP-Smart đã hết hạn. Vui lòng liên hệ để gia hạn.';
        } else {
            existing.style.background = '#fef3c7';
            existing.style.color = '#92400e';
            existing.style.borderBottom = '1px solid #fcd34d';
            existing.textContent = `Tài khoản dùng thử AP-Smart — còn ${diffDays} ngày.`;
        }
    }

    function applyRBAC(role) {
        const normalizedRole = (role || 'viewer').toLowerCase();

        // Ẩn các nút yêu cầu quyền duyệt (director / chief_account)
        document.querySelectorAll('[data-require-role]').forEach((el) => {
            const allowed = el.getAttribute('data-require-role')
                .split(',')
                .map((r) => r.trim().toLowerCase());
            if (!allowed.includes(normalizedRole)) {
                el.style.display = 'none';
            }
        });

        // Khóa nút chỉnh sửa nếu là viewer
        if (normalizedRole === 'viewer') {
            document.querySelectorAll('.btn-edit, .btn-create, .btn-delete, .btn-approve').forEach((el) => {
                el.disabled = true;
                el.style.opacity = '0.5';
                el.style.cursor = 'not-allowed';
                el.title = 'Tài khoản chỉ có quyền xem (Viewer)';
            });
        }
    }

    async function loadUserSession() {
        const sb = getSupabaseClient();
        if (!sb) {
            console.error('[AP-Auth] Không tìm thấy Supabase client. Kiểm tra supabase-config.js.');
            return null;
        }

        const { data: { session }, error: sessionError } = await sb.auth.getSession();
        if (sessionError || !session || !session.user) {
            window.currentUser = null;
            window.currentProfile = null;
            redirectToLogin();
            return null;
        }

        const { data: profile, error: profileError } = await sb
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .single();

        if (profileError || !profile) {
            console.error('[AP-Auth] Không lấy được profile:', profileError);
            redirectToLogin();
            return null;
        }

        window.currentUser = session.user;
        window.currentProfile = profile;
        window.AP_AUTH = {
            userId: session.user.id,
            email: session.user.email,
            companyId: String(profile.company_id),
            role: profile.role || 'viewer',
            fullName: profile.full_name || session.user.email,
            companyName: profile.company_name || ''
        };

        // Cập nhật UI hiển thị tên người dùng / công ty nếu có element tương ứng
        const nameEl = document.getElementById('userFullName') || document.querySelector('.user-name');
        if (nameEl) nameEl.textContent = window.AP_AUTH.fullName;

        const roleEl = document.getElementById('userRole') || document.querySelector('.user-role');
        if (roleEl) roleEl.textContent = window.AP_AUTH.role;

        const compEl = document.getElementById('companyName') || document.querySelector('.company-name');
        if (compEl && window.AP_AUTH.companyName) compEl.textContent = window.AP_AUTH.companyName;

        renderTrialBanner(profile);
        applyRBAC(window.AP_AUTH.role);

        return window.AP_AUTH;
    }

    async function signIn(email, password) {
        const sb = getSupabaseClient();
        if (!sb) throw new Error('Supabase client chưa sẵn sàng.');
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data;
    }

    async function signOut() {
        const sb = getSupabaseClient();
        if (sb) await sb.auth.signOut();
        window.currentUser = null;
        window.currentProfile = null;
        window.AP_AUTH = null;
        window.location.href = 'index.html';
    }

    // Export hàm tiện ích global
    window.apAuth = {
        getClient: getSupabaseClient,
        loadSession: loadUserSession,
        signIn,
        signOut,
        getCompanyId: () => window.AP_AUTH?.companyId || null,
        getRole: () => window.AP_AUTH?.role || 'viewer',
        canApprove: () => ['director', 'chief_account', 'admin'].includes((window.AP_AUTH?.role || '').toLowerCase()),
        canEdit: () => ['director', 'chief_account', 'accountant', 'admin'].includes((window.AP_AUTH?.role || '').toLowerCase())
    };

    // Tự động kiểm tra session khi trang tải xong (trừ index.html)
    document.addEventListener('DOMContentLoaded', () => {
        const page = getCurrentPage();
        if (!PUBLIC_PAGES.includes(page)) {
            window.apAuthReady = loadUserSession();
        }
    });
})();
