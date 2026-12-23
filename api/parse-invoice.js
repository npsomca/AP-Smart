// api/parse-invoice.js (Hybrid siêu tốc: ưu tiên rawText từ pdf.js, fallback PDF base64)
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const { filePath, rawText } = req.body || {};
    if (!filePath && !rawText) {
      return res.status(400).json({ ok: false, error: 'Thiếu filePath hoặc rawText' });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      return res.status(500).json({ ok: false, error: 'Thiếu GEMINI_API_KEY trên Vercel.' });
    }

    const prompt = `Đọc hóa đơn GTGT sau và trả về DUY NHẤT JSON (không markdown, không giải thích):
{"vendor":{"vendor_name":"","tax_code":"","address":"","bank_account":""},"invoice":{"serial":"","invoice_no":"","invoice_date":"YYYY-MM-DD","subtotal":0,"vat_amount":0,"total_amount":0,"currency":"VND"},"items":[{"description":"","unit":"","quantity":0,"unit_price":0,"amount":0}]}
Lưu ý: Đọc đầy đủ mọi dòng hàng, số tiền là số nguyên.`;

    const parts = [];

    if (rawText && rawText.trim().length > 30) {
      // CHẾ ĐỘ SIÊU TỐC (1–2 giây): đọc thẳng text đã bóc từ trình duyệt
      parts.push({ text: `${prompt}\n\n--- NỘI DUNG HÓA ĐƠN ---\n${rawText.slice(0, 30000)}` });
    } else {
      // FALLBACK: Hóa đơn ảnh scan -> tải PDF từ Supabase Storage
      const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!supabaseUrl || !serviceKey) {
        return res.status(500).json({ ok: false, error: 'Thiếu cấu hình Supabase trên Vercel.' });
      }
      const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
      const storageRes = await fetch(
        `${supabaseUrl}/storage/v1/object/authenticated/ap-invoices/${encodedPath}`,
        { headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey } }
      );
      if (!storageRes.ok) {
        const errText = await storageRes.text();
        return res.status(500).json({ ok: false, error: `Lỗi tải PDF (${storageRes.status}): ${errText}` });
      }
      const arrayBuffer = await storageRes.arrayBuffer();
      const base64Pdf = Buffer.from(arrayBuffer).toString('base64');
      parts.push({ text: prompt });
      parts.push({ inline_data: { mime_type: 'application/pdf', data: base64Pdf } });
    }

    const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
    let geminiData = null;
    const errors = [];

    for (const model of MODELS) {
      const generationConfig = {
        response_mime_type: 'application/json',
        temperature: 0.1
      };
      if (model === 'gemini-3.8-flash') {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig
          })
        }
      );

      const text = await r.text();
      let data = null;
      try { data = JSON.parse(text); } catch (_) {}

      if (r.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        geminiData = data;
        break;
      }

      errors.push(`${model} (${r.status}): ${data?.error?.message || text.slice(0, 120)}`);
    }

    if (!geminiData) {
      return res.status(500).json({ ok: false, error: errors.join(' | ') });
    }

    const outText = geminiData.candidates[0].content.parts[0].text;
    const parsed = JSON.parse(outText);
    return res.status(200).json({ ok: true, data: parsed, filePath });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
