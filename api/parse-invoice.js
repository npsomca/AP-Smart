// api/parse-invoice.js (Vercel Serverless Function)
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { filePath } = req.body;
    if (!filePath) return res.status(400).json({ error: 'Thiếu filePath' });

    const supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // 1. Tải file PDF từ private bucket 'ap-invoices'
    const { data: fileBlob, error: dlError } = await supabase.storage
      .from('ap-invoices')
      .download(filePath);

    if (dlError) throw dlError;

    const buffer = Buffer.from(await fileBlob.arrayBuffer());
    const base64Pdf = buffer.toString('base64');

    // 2. Gọi Gemini API để bóc tách JSON toàn bộ các trang PDF
    const prompt = `
Bạn là chuyên gia kế toán Việt Nam. Hãy đọc toàn bộ các trang của hóa đơn GTGT PDF đính kèm và trả về DUY NHẤT 1 đối tượng JSON (không markdown, không giải thích) theo cấu trúc sau:
{
  "vendor": {
    "vendor_name": "string",
    "tax_code": "string (chỉ giữ số và dấu gạch nối)",
    "address": "string",
    "bank_account": "string"
  },
  "invoice": {
    "serial": "string (ký hiệu hóa đơn, vd 1C26MAA)",
    "invoice_no": "string (số hóa đơn)",
    "invoice_date": "YYYY-MM-DD",
    "subtotal": number,
    "vat_amount": number,
    "total_amount": number,
    "currency": "VND"
  },
  "items": [
    {
      "description": "string",
      "unit": "string",
      "quantity": number,
      "unit_price": number,
      "amount": number
    }
  ]
}
Lưu ý: Đọc đầy đủ mọi dòng hàng xuyên suốt các trang, không bỏ sót dòng nào. Số tiền là số nguyên không có dấu chấm/phẩy.
`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,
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
    const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Gemini không trả về dữ liệu hợp lệ.');
    }

    const parsed = JSON.parse(rawText);
    return res.status(200).json({ ok: true, data: parsed, filePath });
  } catch (err) {
    console.error('[parse-invoice]', err);
    return res.status(500).json({ error: err.message });
  }
}
