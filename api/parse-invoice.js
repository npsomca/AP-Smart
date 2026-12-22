// api/parse-invoice.js (Vercel Serverless Function - Zero dependencies)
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
        error: 'Thiếu biến môi trường trên Vercel (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / GEMINI_API_KEY).'
      });
    }

    // 1. Tải file PDF trực tiếp từ private bucket 'ap-invoices' bằng REST API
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
        error: `Không tải được PDF từ Supabase (${storageRes.status}): ${errText}`
      });
    }

    const arrayBuffer = await storageRes.arrayBuffer();
    const base64Pdf = Buffer.from(arrayBuffer).toString('base64');

            // 2. Gọi Gemini API với Fallback khác cụm + retry 2 giây
    const MODELS = [
      'gemini-3.5-flash-lite',
      'gemini-2.0-flash',
      'gemini-2.0-flash-lite',
      'gemini-1.5-flash'
    ];

    let geminiData = null;
    let errorsLog = [];

    for (const model of MODELS) {
      try {
        const geminiRes = await fetch(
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
              generationConfig: {
                response_mime_type: 'application/json',
                temperature: 0.1
              }
            })
          }
        );

        const data = await geminiRes.json();
        if (geminiRes.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
          geminiData = data;
          console.log(`[parse-invoice] Đọc thành công bằng model: ${model}`);
          break;
        }

        const errMsg = data?.error?.message || `HTTP ${geminiRes.status}`;
        errorsLog.push(`${model} (${geminiRes.status}): ${errMsg}`);

        // Nếu bận (503) hoặc quá giới hạn (429) hoặc model không tồn tại (404) -> nghỉ 1.5s rồi thử model tiếp
        if ([503, 429, 404].includes(geminiRes.status)) {
          await new Promise(r => setTimeout(r, 1500));
          continue;
        }
        break;
      } catch (e) {
        errorsLog.push(`${model} (fetch error): ${e.message}`);
      }
    }

    if (!geminiData) {
      return res.status(500).json({
        ok: false,
        error: `Tất cả model đều lỗi: ${errorsLog.join(' | ')}`
      });
    }

Lưu ý: Đọc đầy đủ mọi dòng hàng xuyên suốt các trang, không bỏ sót dòng nào. Số tiền là số nguyên không có dấu chấm/phẩy.
`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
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
          generationConfig: {
            response_mime_type: 'application/json',
            temperature: 0.1
          }
        })
      }
    );

    const geminiData = await geminiRes.json();
    if (!geminiRes.ok) {
      return res.status(500).json({
        ok: false,
        error: `Lỗi Gemini API (${geminiRes.status}): ${geminiData?.error?.message || 'Unknown error'}`
      });
    }

    const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(500).json({ ok: false, error: 'Gemini không trả về dữ liệu hợp lệ.' });
    }

    const parsed = JSON.parse(rawText);
    return res.status(200).json({ ok: true, data: parsed, filePath });
  } catch (err) {
    console.error('[parse-invoice]', err);
    return res.status(500).json({ ok: false, error: err.message });
  }
};
