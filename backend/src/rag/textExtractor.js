const DOCX_MIME_TYPES = new Set([
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const PDF_MIME_TYPES = new Set(['application/pdf']);

async function extractDocxWithMammoth(buffer) {
  try {
    const mammoth = await import('mammoth');
    const result = await mammoth.default.extractRawText({ buffer });
    return result.value;
  } catch (error) {
    throw new Error(`DOCX extraction failed: ${error.message}`);
  }
}

async function extractPdfWithUnpdf(buffer, maxPages) {
  let pdf;
  try {
    const unpdf = await import('unpdf');
    pdf = await unpdf.getDocumentProxy(new Uint8Array(buffer));
    if (pdf.numPages > maxPages) throw new Error('PDF exceeds the allowed page count');
    const pages = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const rows = [];
      for (const item of content.items.filter((entry) => entry.str?.trim())) {
        const x = Number(item.transform?.[4] || 0);
        const y = Number(item.transform?.[5] || 0);
        let row = rows.find((entry) => Math.abs(entry.y - y) <= 2.5);
        if (!row) { row = { y, items: [] }; rows.push(row); }
        row.items.push({ x, text: item.str.trim() });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const row of rows) row.items.sort((a, b) => a.x - b.x);
      const header = rows.find((row) => /d[eé]bitos/i.test(row.items.map((item) => item.text).join(' '))
        && /cr[eé]ditos/i.test(row.items.map((item) => item.text).join(' ')));
      if (!header) {
        pages.push(rows.map((row) => row.items.map((item) => item.text).join(' ')).join('\n'));
        continue;
      }
      const debitX = header.items.find((item) => /d[eé]bitos/i.test(item.text))?.x;
      const creditX = header.items.find((item) => /cr[eé]ditos/i.test(item.text))?.x;
      const dividerX = Number.isFinite(debitX) && Number.isFinite(creditX) ? (debitX + creditX) / 2 : null;
      pages.push(rows.map((row) => {
        const amounts = row.items.filter((item) => /\d[\d,.]*[,.]\d{2}$/.test(item.text));
        if (!amounts.length || dividerX === null) return row.items.map((item) => item.text).join(' ');
        const amountItems = new Set(amounts);
        const tagged = amounts.map((amount) => {
          const currency = row.items.find((item) => Math.abs(item.x - amount.x) <= 16 && /^[₡$]$/.test(item.text))?.text || '';
          return `${amount.x < dividerX ? 'DÉBITO' : 'CRÉDITO'} ${currency}${amount.text}`;
        });
        const text = row.items.filter((item) => !amountItems.has(item)).map((item) => item.text).join(' ');
        return `${text} ${tagged.join(' ')}`.trim();
      }).join('\n'));
    }
    return pages.join('\n\n');
  } catch (error) {
    throw new Error(`PDF extraction failed: ${error.message}`);
  } finally {
    await pdf?.loadingTask.destroy();
  }
}

export async function extractText({ buffer, mimeType, fileName = '', maxPages = Infinity }) {
  if (!Buffer.isBuffer(buffer)) throw new Error('A file buffer is required');

  if (fileName.toLowerCase().endsWith('.csv') || mimeType === 'application/csv' || mimeType === 'application/vnd.ms-excel') {
    return buffer.toString('utf8');
  }

  if (mimeType?.startsWith('text/') ||
      ['application/json', 'application/xml', 'application/javascript'].includes(mimeType)) {
    return buffer.toString('utf8');
  }

  if (DOCX_MIME_TYPES.has(mimeType) || fileName.toLowerCase().endsWith('.docx')) {
    return extractDocxWithMammoth(buffer);
  }

  if (PDF_MIME_TYPES.has(mimeType) || fileName.toLowerCase().endsWith('.pdf')) {
    return extractPdfWithUnpdf(buffer, maxPages);
  }

  throw new Error(`Unsupported file type for text extraction: ${mimeType || fileName}`);
}
