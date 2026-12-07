const escapeHtml = (value) => String(value ?? '').replace(/[<>&"']/g, (character) => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;',
})[character]);

const currencyLabel = (currency) => currency === 'USD' ? 'USD · Dólares' : 'CRC · Colones';

function formatAmount(value, currency) {
  try {
    return new Intl.NumberFormat('es-CR', {
      style: 'currency', currency,
      minimumFractionDigits: currency === 'USD' ? 2 : 0,
      maximumFractionDigits: currency === 'USD' ? 2 : 0,
    }).format(Number(value) || 0);
  } catch {
    return `${Number(value || 0).toLocaleString('es-CR')} ${escapeHtml(currency)}`;
  }
}

function amountSummaries(movements) {
  const summary = new Map();
  movements.forEach((movement) => {
    const currency = movement.currency || 'CRC';
    const row = summary.get(currency) || { income: 0, expenses: 0, other: 0, count: 0 };
    const type = String(movement.type || '').toUpperCase();
    const amount = Number(movement.amount) || 0;
    if (type === 'INGRESO') row.income += amount;
    else if (type === 'GASTO') row.expenses += amount;
    else row.other += amount;
    row.count += 1;
    summary.set(currency, row);
  });
  return [...summary.entries()].map(([currency, values]) => ({ currency, ...values, balance: values.income - values.expenses }));
}

export function renderClosureReportPdf(report, printWindow) {
  if (!printWindow || printWindow.closed) throw new Error('No se pudo abrir la vista para preparar el PDF.');
  const movements = Array.isArray(report.movements) ? report.movements : [];
  const summaries = amountSummaries(movements);
  const summaryCards = summaries.length
    ? summaries.map((item) => `<article class="summary-card"><span>${currencyLabel(item.currency)}</span><strong>${formatAmount(item.balance, item.currency)}</strong><small>Balance · ${item.count} movimientos</small><div class="summary-detail"><span>Ingresos ${formatAmount(item.income, item.currency)}</span><span>Gastos ${formatAmount(item.expenses, item.currency)}</span></div></article>`).join('')
    : '<article class="summary-card empty"><span>Actividad financiera</span><strong>Sin movimientos</strong><small>No hay registros en este periodo.</small></article>';
  const rows = movements.length
    ? movements.map((movement) => `<tr><td>${escapeHtml(movement.date)}</td><td class="description">${escapeHtml(movement.description)}</td><td>${escapeHtml(movement.category || 'Otros')}</td><td>${escapeHtml(movement.type)}</td><td><span class="status">${escapeHtml(movement.status)}</span></td><td class="amount">${escapeHtml(formatAmount(movement.amount, movement.currency || 'CRC'))}</td><td>${escapeHtml(movement.financialSpace)}</td></tr>`).join('')
    : '<tr><td class="empty-row" colspan="7">No hay movimientos disponibles para este periodo.</td></tr>';
  const generated = new Date(report.generatedAt || Date.now()).toLocaleDateString('es-CR', { day: 'numeric', month: 'long', year: 'numeric' });
  const documentHtml = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Actividad financiera · Verdia</title><style>
    @page{size:A4;margin:13mm}*{box-sizing:border-box}body{margin:0;color:#26342B;background:#fff;font:9pt Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.report{max-width:184mm;margin:0 auto}.hero{background:#0F3D2E;color:#fff;padding:22px 25px;border-radius:15px;position:relative;overflow:hidden}.brand{color:#A9D29A;font-size:8pt;font-weight:700;letter-spacing:1px}.hero h1{font-size:23pt;margin:11px 0 6px}.hero p{margin:0;color:#DFEAE0}.period{margin-top:12px;font-size:8pt;color:#DFEAE0}.leaf{position:absolute;right:34px;top:22px;width:44px;height:68px;border:8px solid #A9D29A30;border-radius:100% 0 100% 0;transform:rotate(36deg)}.notice{margin:13px 0;padding:11px 14px;background:#E4EDE1;border-radius:10px;color:#285E45;font-size:8pt;line-height:1.45}.summaries{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin-bottom:15px}.summary-card{border:1px solid #DCE7DC;border-radius:11px;padding:12px;break-inside:avoid}.summary-card>span,.summary-card>small{display:block;color:#718078;font-size:7pt}.summary-card>strong{display:block;margin:7px 0 4px;font-size:13pt}.summary-detail{display:grid;gap:3px;margin-top:8px;padding-top:7px;border-top:1px solid #E9EFE8;color:#526158;font-size:7pt}.section-title{margin:15px 0 8px;color:#26342B;font-size:12pt}.table-wrap{border:1px solid #DCE7DC;border-radius:11px;overflow:hidden}table{width:100%;border-collapse:collapse;font-size:7pt}thead{display:table-header-group}thead th{background:#E4EDE1;color:#285E45;text-align:left;font-size:6.5pt;padding:8px 6px}tbody td{padding:7px 6px;border-bottom:1px solid #E9EFE8;vertical-align:top;overflow-wrap:anywhere}tbody tr{break-inside:avoid}.description{max-width:45mm}.amount{text-align:right;white-space:nowrap;font-weight:700}.status{display:inline-block;padding:3px 5px;border-radius:8px;background:#F3F6EF;color:#526158;font-size:6pt}.empty-row{text-align:center;color:#718078;padding:20px}.footer{margin-top:13px;padding-top:9px;border-top:1px solid #DCE7DC;display:flex;justify-content:space-between;gap:12px;color:#718078;font-size:7pt}.footer strong{color:#285E45}@media print{.table-wrap{overflow:visible}}
    </style></head><body><main class="report"><header class="hero"><span class="leaf"></span><div class="brand">VERDIA · TUS FINANZAS, MÁS CLARAS</div><h1>Tu actividad financiera</h1><p>Reporte para guardar antes del cierre de tu cuenta</p><div class="period">Periodo: ${escapeHtml(report.periodFrom)} al ${escapeHtml(report.periodTo)}</div></header><div class="notice">Este reporte incluye los movimientos disponibles de los últimos tres meses. Los montos de CRC y USD se muestran por separado, sin conversiones.</div><section class="summaries">${summaryCards}</section><h2 class="section-title">Detalle de movimientos</h2><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th>Tipo</th><th>Estado</th><th>Monto</th><th>Espacio</th></tr></thead><tbody>${rows}</tbody></table></div><footer class="footer"><span>Generado el ${escapeHtml(generated)} · Información de Verdia</span><strong>Verdia</strong></footer></main><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300),{once:true});</script></body></html>`;
  printWindow.document.open();
  printWindow.document.write(documentHtml);
  printWindow.document.close();
  printWindow.focus();
}
