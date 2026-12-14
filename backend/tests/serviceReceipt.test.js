import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeServiceReceipt } from '../src/services/vera/serviceReceipt.service.js';

const png = {
  mimeType: 'image/png',
  contentBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB10AAAAASUVORK5CYII=',
};

function receiptPdf() {
  const contents = 'BT /F1 12 Tf 50 700 Td (Total pagado CRC 25321.45 el 10/12/2025) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${contents.length} >>\nstream\n${contents}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [];
  for (const [index, object] of objects.entries()) {
    offsets.push(String(pdf.length).padStart(10, '0'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += 'xref\n0 6\n0000000000 65535 f \n';
  pdf += offsets.map((offset) => `${offset} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { mimeType: 'application/pdf', contentBase64: Buffer.from(pdf).toString('base64') };
}

test('Vera sends extracted PDF text to the text model', async () => {
  const result = await analyzeServiceReceipt(receiptPdf(), (model) => {
    assert.equal(model, undefined);
    return {
      configured: true,
      async generate({ prompt }) {
        assert.match(JSON.parse(prompt).comprobante, /Total pagado CRC 25321\.45 el 10\/12\/2025/);
        return { text: '{"amount":25321.45,"currency":"CRC","date":"2025-12-10"}' };
      },
    };
  });
  assert.deepEqual(result, { status: 'detected', amount: 25321.45, currency: 'CRC', date: '2025-12-10' });
});

test('Vera reads the receipt image without forwarding unrelated data and discards invalid dates', async () => {
  const result = await analyzeServiceReceipt({ ...png, accountId: 'fixture-account' }, () => ({
    configured: true,
    async generate({ prompt, responseFormat }) {
      assert.equal(prompt[1].image_url.url, `data:image/png;base64,${png.contentBase64}`);
      assert.ok(!JSON.stringify(prompt).includes('fixture-account'));
      assert.deepEqual(responseFormat, { type: 'json_object' });
      return { text: '{"amount":1200.50,"currency":"CRC","date":"2025-02-30","extra":"discard"}' };
    },
  }));
  assert.deepEqual(result, { status: 'detected', amount: 1200.50, currency: 'CRC', date: null });
});

test('Vera can return a valid payment date even when it cannot read the amount', async () => {
  const result = await analyzeServiceReceipt(png, () => ({
    configured: true, generate: async () => ({ text: '{"amount":null,"currency":null,"date":"2025-12-10"}' }),
  }));
  assert.deepEqual(result, { status: 'detected', amount: null, currency: null, date: '2025-12-10' });
});

test('Vera rejects an invalid receipt and returns no amount on ambiguous or unavailable analysis', async () => {
  const doNotCall = () => assert.fail('Invalid input must not reach the provider');
  assert.deepEqual(await analyzeServiceReceipt({ ...png, mimeType: 'image/jpeg' }, doNotCall), { status: 'invalid' });
  const unreadable = await analyzeServiceReceipt(png, () => ({
    configured: true, generate: async () => ({ text: '{"amount":200,"currency":null}' }),
  }));
  assert.deepEqual(unreadable, { status: 'unreadable' });
  assert.deepEqual(await analyzeServiceReceipt(png, () => ({ configured: false })), { status: 'unavailable' });
});
