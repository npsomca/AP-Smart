// api/parse-invoice.js (Zero dependencies, tránh timeout 10s của Vercel Hobby)
module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const { filePath } = req.body || {};
    if (!filePath) {
      return res.status(400).json({ ok: false, error: 'Thiếu filePath' });
    }

    const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    if (!supabaseUrl || !serviceKey || !geminiKey) {
      return res.status(500).json({
        ok: false,
        error: 'Thiếu biến môi trường trên Vercel.'
      });
    }

    // 1. Tải PDF từ Supabase Storage (bucket private 'ap-invoices')
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const storageRes = await fetch(
      `${supabaseUrl}/storage/v1/object/authenticated/ap-invoices/${encodedPath}`,
      {
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey
        }
      }
    );

    if (!storageRes.ok) {
      const errText = await storageRes.text();
      return res.status(500).json({
        ok: false,
        error: `Lỗi tải PDF (${storageRes.status}): ${errText}`
      });
    }

    const arrayBuffer = await storageRes.arrayBuffer();
    const base64Pdf = Buffer.from(arrayBuffer).toString('base64');

    // 2. Prompt ngắn gọn để AI trả JSON nhanh nhất
    const prompt = `Đọc toàn bộ các trang hóa đơn GTGT PDF đính kèm và trả về DUY NHẤT JSON:
{"vendor":{"vendor_name":"","tax_code":"","address":"","bank_account":""},"invoice":{"serial":"","invoice_no":"","invoice_date":"YYYY-MM-DD","subtotal":0,"vat_amount":0,"total_amount":0,"currency":"VND"},"items":[{"description":"","unit":"","quantity":0,"unit_price":0,"amount":0}]}`;

    // 3. Thử tối đa 2 model nhanh nhất, không sleep để tránh timeout 10s
    const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
    let geminiData = null;
    const errors = [];

      for (const model of MODELS) {
      // Chỉ tắt thinking cho gemini-3.8-flash, tránh lỗi 400 ở gemini-3.5-flash-lite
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
            contents: [{
              parts: [
                { text: prompt },
                { inline_data: { mime_type: 'application/pdf', data: base64Pdf } }
              ]
            }],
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

    const rawText = geminiData.candidates[0].content.parts[0].text;
    const parsed = JSON.parse(rawText);
    return res.status(200).json({ ok: true, data: parsed, filePath });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
