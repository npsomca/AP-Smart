// supabase-config.js
const SUPABASE_URL = 'https://fhgtqbgmxwbtmrhqtccc.supabase.co'; // <-- Thay bằng Project URL của anh
const SUPABASE_ANON_KEY = 'sb_publishable_8s1KVw9S7bKhOcNrGp-6xg__gPzUR-I'; // <-- Thay bằng Publishable key của anh

// Khởi tạo Supabase client
const sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Hàm tiện ích: lấy thông tin user + company_id + role đang đăng nhập
async function getCurrentSessionUser() {
    const { data: { session }, error } = await sbClient.auth.getSession();
    if (error || !session) return null;

    const { data: profile } = await sbClient
        .from('profiles')
        .select('id, company_id, full_name, email, role, is_active, companies(name, plan, status, currency, trial_end)')
        .eq('id', session.user.id)
        .single();

    return profile;
}
