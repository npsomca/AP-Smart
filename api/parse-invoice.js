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

        // 2. Gọi Gemini API với cơ chế tự động chuyển model dự phòng khi gặp lỗi 503/429
    const MODELS = [
      'gemini-3.5-flash-lite',
      'gemini-3.0-flash',
      'gemini-2.5-flash'
    ];

    let geminiData = null;
    let lastError = 'Unknown error';
    let lastStatus = 500;

    for (const model of MODELS) {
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
        break; // Thành công thì dừng vòng lặp ngay
      }

      lastStatus = geminiRes.status;
      lastError = data?.error?.message || `HTTP ${geminiRes.status}`;

      // Nếu lỗi quá tải (503) hoặc chạm giới hạn tốc độ (429) thì tự thử model kế tiếp
      if (geminiRes.status === 503 || geminiRes.status === 429) {
        console.warn(`[parse-invoice] Model ${model} bận (${geminiRes.status}), đang chuyển sang model dự phòng...`);
        continue;
      } else {
        break; // Lỗi khác (sai key, sai cấu trúc...) thì dừng luôn
      }
    }

    if (!geminiData) {
      return res.status(500).json({
        ok: false,
        error: `Lỗi Gemini API (${lastStatus}): ${lastError}`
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
