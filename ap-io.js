// ============================================================
// AP-Smart Import / Export Module (Excel .xlsx & CSV)
// Hỗ trợ đúng 4 bảng Supabase: ap_vendors, ap_invoices,
// ap_invoice_items, ap_payments
// ============================================================

(function () {
    'use strict';

    const SYSTEM_COLS = new Set(['id', 'company_id', 'created_at', 'updated_at']);

    // Khớp tên 4 bảng trên Supabase Table Editor
    const AP_TABLES = [
        { id: 'ap_vendors', labelKey: 'io.tbl.vendors', fallback: 'Nhà cung cấp (ap_vendors)' },
        { id: 'ap_invoices', labelKey: 'io.tbl.invoices', fallback: 'Hóa đơn đầu vào (ap_invoices)' },
        { id: 'ap_invoice_items', labelKey: 'io.tbl.items', fallback: 'Chi tiết dòng HĐ (ap_invoice_items)' },
        { id: 'ap_payments', labelKey: 'io.tbl.payments', fallback: 'Thanh toán & UNC (ap_payments)' }
    ];

    // Cột mẫu mặc định khi bảng chưa có dữ liệu để tải template
    const DEFAULT_TEMPLATES = {
        ap_vendors: ['vendor_id', 'vendor_name', 'tax_code', 'category', 'payment_terms', 'bank_name', 'bank_bin', 'bank_account', 'contact_name', 'phone', 'email', 'status'],
        ap_invoices: ['vendor_id', 'invoice_no', 'invoice_date', 'due_date', 'po_number', 'description', 'subtotal', 'vat_amount', 'total_amount', 'status'],
        ap_invoice_items: ['invoice_id', 'description', 'quantity', 'unit_price', 'amount'],
        ap_payments: ['invoice_id', 'vendor_id', 'payment_date', 'amount', 'payment_method', 'bank_ref', 'notes']
    };

    function tr(key, fallback) {
        if (typeof window.t === 'function') {
            const val = window.t(key);
            if (val && val !== key) return val;
        }
        return fallback;
    }

    function getSb() {
        return window.apAuth && typeof window.apAuth.getClient === 'function'
            ? window.apAuth.getClient()
            : window.supabaseClient;
    }

    function setStatus(msg, isError = false) {
        const el = document.getElementById('apIoStatus');
        if (!el) return;
        el.textContent = msg;
        el.style.color = isError ? '#dc2626' : '#0f766e';
    }

    function ensureStyles() {
        if (document.getElementById('ap-io-styles')) return;
        const style = document.createElement('style');
        style.id = 'ap-io-styles';
        style.textContent = `
            .ap-io-toolbar {
                display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
                padding: 10px 12px; margin-bottom: 12px;
                background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            }
            .ap-io-select {
                padding: 7px 11px; border: 1px solid #cbd5e1; border-radius: 7px;
                background: #fff; color: #0f172a; font-size: 13px; font-weight: 500; outline: none;
            }
            .ap-io-btn {
                padding: 7px 13px; border-radius: 7px; font-size: 13px; font-weight: 600;
                cursor: pointer; border: 1px solid transparent; transition: all 0.15s;
                display: inline-flex; align-items: center; gap: 6px;
            }
            .ap-io-export { background: #fff; border-color: #cbd5e1; color: #0f172a; }
            .ap-io-export:hover { background: #f1f5f9; }
            .ap-io-tpl { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
            .ap-io-tpl:hover { background: #dbeafe; }
            .ap-io-import { background: #2563eb; color: #fff; }
            .ap-io-import:hover { background: #1d4ed8; }
            .ap-io-status { font-size: 12.5px; font-weight: 500; margin-left: 4px; color: #334155; }
        `;
        document.head.appendChild(style);
    }

    function renderToolbar(container, defaultTable) {
        ensureStyles();
        const opts = AP_TABLES.map((tb) =>
            `<option value="${tb.id}" ${tb.id === defaultTable ? 'selected' : ''}>${tr(tb.labelKey, tb.fallback)}</option>`
        ).join('');

        container.innerHTML = `
            <div class="ap-io-toolbar">
                <select id="apIoTableSelect" class="ap-io-select">${opts}</select>
                <button type="button" class="ap-io-btn ap-io-export" onclick="apIO.exportData('xlsx')">⬇ ${tr('io.exportXlsx', 'Xuất Excel (.xlsx)')}</button>
                <button type="button" class="ap-io-btn ap-io-export" onclick="apIO.exportData('csv')">⬇ ${tr('io.exportCsv', 'Xuất CSV')}</button>
                <button type="button" class="ap-io-btn ap-io-tpl" onclick="apIO.downloadTemplate()">📄 ${tr('io.template', 'Tải mẫu')}</button>
                <label class="ap-io-btn ap-io-import">
                    ⬆ ${tr('io.import', 'Nhập Excel / CSV')}
                    <input type="file" accept=".xlsx,.xls,.csv" onchange="apIO.importData(event)" hidden />
                </label>
                <span id="apIoStatus" class="ap-io-status"></span>
            </div>
        `;
    }

    async function exportData(format = 'xlsx') {
        const sb = getSb();
        if (!sb) return setStatus('Chưa kết nối Supabase.', true);
        if (typeof XLSX === 'undefined') return setStatus('Chưa nạp thư viện SheetJS (XLSX).', true);

        const table = document.getElementById('apIoTableSelect')?.value || 'ap_invoices';
        setStatus(`Đang tải ${table}...`);

        try {
            const { data, error } = await sb.from(table).select('*');
            if (error) throw error;
            if (!data || !data.length) {
                setStatus(`Bảng ${table} chưa có dữ liệu để xuất.`, true);
                return;
            }

            const cleanRows = data.map((row) => {
                const out = {};
                Object.keys(row).forEach((k) => {
                    if (!SYSTEM_COLS.has(k)) out[k] = row[k];
                });
                return out;
            });

            const ws = XLSX.utils.json_to_sheet(cleanRows);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, table);

            const dateStr = new Date().toISOString().slice(0, 10);
            const fileName = `${table}_${dateStr}.${format}`;
            XLSX.writeFile(wb, fileName, format === 'csv' ? { bookType: 'csv' } : undefined);
            setStatus(`Đã xuất ${cleanRows.length} dòng → ${fileName}`);
        } catch (err) {
            console.error('[AP-IO Export]', err);
            setStatus(`Lỗi xuất file: ${err.message}`, true);
        }
    }

    async function downloadTemplate() {
        const sb = getSb();
        if (typeof XLSX === 'undefined') return setStatus('Chưa nạp thư viện SheetJS (XLSX).', true);

        const table = document.getElementById('apIoTableSelect')?.value || 'ap_invoices';
        let cols = DEFAULT_TEMPLATES[table] || [];

        if (sb) {
            const { data } = await sb.from(table).select('*').limit(1);
            if (data && data.length) {
                cols = Object.keys(data[0]).filter((k) => !SYSTEM_COLS.has(k));
            }
        }

        const ws = XLSX.utils.aoa_to_sheet([cols]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Template');
        XLSX.writeFile(wb, `Mau_Import_${table}.xlsx`);
        setStatus(`Đã tải file mẫu cho ${table}.`);
    }

    async function importData(event) {
        const file = event.target.files?.[0];
        if (!file) return;

        const sb = getSb();
        if (!sb) return setStatus('Chưa kết nối Supabase.', true);
        if (typeof XLSX === 'undefined') return setStatus('Chưa nạp thư viện SheetJS (XLSX).', true);

        const table = document.getElementById('apIoTableSelect')?.value || 'ap_invoices';
        setStatus(`Đang đọc file ${file.name}...`);

        try {
            if (window.apAuthReady) await window.apAuthReady;
            const companyId = window.apAuth?.getCompanyId();
            if (!companyId) throw new Error('Không tìm thấy company_id. Vui lòng đăng nhập lại.');

            const buffer = await file.arrayBuffer();
            const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
            const rawRows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null });
            if (!rawRows.length) throw new Error('File không có dữ liệu.');

            const payload = rawRows.map((row) => {
                const clean = { company_id: companyId };
                Object.keys(row).forEach((k) => {
                    if (SYSTEM_COLS.has(k)) return;
                    let val = row[k];
                    if (val === '' || val === undefined) return;
                    if (val instanceof Date) val = val.toISOString().slice(0, 10);
                    clean[k] = val;
                });
                return clean;
            });

            const CHUNK = 200;
            let done = 0;
            for (let i = 0; i < payload.length; i += CHUNK) {
                const { error } = await sb.from(table).insert(payload.slice(i, i + CHUNK));
                if (error) throw error;
                done += Math.min(CHUNK, payload.length - i);
                setStatus(`Đang nhập: ${done}/${payload.length} dòng...`);
            }

            setStatus(`Hoàn tất! Đã nhập ${done} dòng vào ${table}.`);
            event.target.value = '';
            if (typeof window.loadDashboardData === 'function') window.loadDashboardData();
            if (typeof window.refreshCurrentPage === 'function') window.refreshCurrentPage();
        } catch (err) {
            console.error('[AP-IO Import]', err);
            setStatus(`Lỗi nhập file: ${err.message}`, true);
            event.target.value = '';
        }
    }

    function mountAll() {
        document.querySelectorAll('[data-ap-io-mount]').forEach((el) => {
            const defTable = el.getAttribute('data-default-table') || 'ap_invoices';
            renderToolbar(el, defTable);
        });
    }

    window.apIO = { exportData, downloadTemplate, importData, mountAll };
    document.addEventListener('DOMContentLoaded', mountAll);
})();
