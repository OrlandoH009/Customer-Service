// Printable invoice for an order. Opens a print window; relies on esc(), money() and showAlert() from Customer.js.
function exportPDF(oid) {
  const o = orders.find(x => x.id === oid);
  if (!o) return;

  const isCash = o.payment.method === 'cash';
  const change = isCash ? o.payment.cashAmount - o.gross : 0;
  const issued = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

  const rows = o.products.map((p, i) => `
    <tr>
      <td class="num">${String(i + 1).padStart(2, '0')}</td>
      <td><div class="item">${esc(p.name)}</div><div class="code">${p.code}</div></td>
      <td class="c">${p.qty}</td>
      <td class="r">${money(p.price)}</td>
      <td class="r strong">${money(p.qty * p.price)}</td>
    </tr>`).join('');

  const line = (label, value, cls = '') => `<div class="sline ${cls}"><span>${label}</span><span>${value}</span></div>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Invoice ${o.id}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap">
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: 'Geist', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; color: #18181b; font-size: 12.5px; line-height: 1.5; background: #fff; }
    .sheet { width: 210mm; min-height: 297mm; margin: 0 auto; display: flex; flex-direction: column; }

    /* Header band */
    .band { background: #4f46e5; color: #fff; padding: 14mm 16mm 12mm; position: relative; overflow: hidden; }
    .band::after { content: ""; position: absolute; right: -40mm; top: -40mm; width: 110mm; height: 110mm; border-radius: 50%; background: rgba(255,255,255,.07); }
    .band::before { content: ""; position: absolute; right: 30mm; bottom: -55mm; width: 80mm; height: 80mm; border-radius: 50%; background: rgba(255,255,255,.05); }
    .band-top { display: flex; justify-content: space-between; align-items: flex-start; position: relative; z-index: 1; }
    .brand { display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 600; letter-spacing: -.01em; }
    .brand svg { width: 34px; height: 34px; }
    .doc { text-align: right; }
    .doc h1 { font-size: 30px; font-weight: 700; letter-spacing: -.03em; line-height: 1; }
    .doc .id { margin-top: 6px; font-size: 13px; opacity: .85; font-variant-numeric: tabular-nums; }
    .band-meta { display: flex; gap: 12mm; margin-top: 10mm; position: relative; z-index: 1; }
    .band-meta div span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: .08em; opacity: .7; }
    .band-meta div b { font-size: 13px; font-weight: 600; }
    .pill { display: inline-block; padding: 1px 9px; border-radius: 999px; font-size: 11px; font-weight: 600; text-transform: capitalize; background: rgba(255,255,255,.18); }

    .body { padding: 10mm 16mm 0; flex: 1; }

    /* Parties */
    .parties { display: grid; grid-template-columns: 1.2fr 1fr; gap: 6mm; margin-bottom: 9mm; }
    .box { border: 1px solid #e4e4e7; border-radius: 10px; padding: 12px 14px; }
    .label { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: #4f46e5; margin-bottom: 6px; }
    .who { font-size: 15px; font-weight: 600; margin-bottom: 2px; }
    .muted { color: #71717a; }
    .kv { display: flex; justify-content: space-between; gap: 10px; padding: 2px 0; }
    .kv span:first-child { color: #71717a; }
    .kv span:last-child { font-weight: 500; text-align: right; }

    /* Items */
    table { width: 100%; border-collapse: collapse; }
    thead th { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: #71717a; text-align: left; padding: 0 10px 8px; border-bottom: 2px solid #18181b; }
    tbody td { padding: 10px; border-bottom: 1px solid #f0f0f2; vertical-align: top; font-variant-numeric: tabular-nums; }
    tbody tr:nth-child(even) td { background: #fafafa; }
    .num { width: 34px; color: #a1a1aa; font-size: 11px; }
    .item { font-weight: 500; }
    .code { font-size: 10.5px; color: #a1a1aa; }
    .c { text-align: center; } .r { text-align: right; } .strong { font-weight: 600; }
    thead th.c { text-align: center; } thead th.r { text-align: right; }

    /* Summary */
    .bottom { display: grid; grid-template-columns: 1fr 72mm; gap: 8mm; margin-top: 8mm; align-items: start; }
    .note { padding-top: 4px; }
    .note h3 { font-size: 14px; font-weight: 600; margin-bottom: 4px; }
    .sline { display: flex; justify-content: space-between; padding: 5px 0; color: #52525b; font-variant-numeric: tabular-nums; }
    .sline.disc { color: #16a34a; }
    .total { margin-top: 8px; background: #18181b; color: #fff; border-radius: 10px; padding: 12px 14px; display: flex; justify-content: space-between; align-items: baseline; }
    .total span:first-child { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; opacity: .7; }
    .total span:last-child { font-size: 22px; font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
    .change { margin-top: 6px; font-size: 11.5px; text-align: right; color: #71717a; }

    .footer { margin: 12mm 16mm 10mm; padding-top: 10px; border-top: 1px solid #e4e4e7; display: flex; justify-content: space-between; font-size: 10.5px; color: #a1a1aa; }
    @media screen { body { background: #f4f4f5; padding: 20px 0; } .sheet { box-shadow: 0 10px 40px rgba(0,0,0,.12); background: #fff; } }
  </style>
</head>
<body>
  <div class="sheet">
    <header class="band">
      <div class="band-top">
        <div class="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="rgba(255,255,255,.16)"/><g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h5M2.5 16h6M4 20h5"/><path d="M12 11.5 19 8l7 3.5v9L19 24l-7-3.5z"/><path d="M12 11.5 19 15l7-3.5M19 15v9"/></g></svg>
          OrderFlow
        </div>
        <div class="doc">
          <h1>Invoice</h1>
          <div class="id">${o.id}</div>
        </div>
      </div>
      <div class="band-meta">
        <div><span>Order date</span><b>${o.date}</b></div>
        <div><span>Agent</span><b>${esc(o.employee)}</b></div>
        <div><span>Status</span><b class="pill">${o.status}</b></div>
        <div><span>Amount due</span><b>${money(o.gross)}</b></div>
      </div>
    </header>

    <main class="body">
      <section class="parties">
        <div class="box">
          <div class="label">Billed to</div>
          <div class="who">${esc(o.customer.name)}</div>
          <div class="muted">${esc(o.customer.addr)}</div>
          <div class="muted">${esc(o.customer.email)} &middot; ${esc(o.customer.phone)}</div>
        </div>
        <div class="box">
          <div class="label">Payment</div>
          <div class="kv"><span>Method</span><span>${isCash ? 'Cash' : 'Card'}</span></div>
          <div class="kv"><span>${isCash ? 'Received' : 'Card'}</span><span>${isCash ? money(o.payment.cashAmount) : '•••• ' + esc(String(o.payment.cardNumber).slice(-4))}</span></div>
          ${o.discountCode ? `<div class="kv"><span>Discount code</span><span>${esc(o.discountCode)}</span></div>` : ''}
        </div>
      </section>

      <table>
        <thead><tr><th class="num">#</th><th>Item</th><th class="c">Qty</th><th class="r">Unit price</th><th class="r">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>

      <section class="bottom">
        <div class="note">
          <h3>Thank you for your order.</h3>
          <p class="muted">Questions about this invoice? Contact ${esc(o.employee)} and mention ${o.id}.</p>
        </div>
        <div>
          ${line('Subtotal', money(o.net))}
          ${o.discountPercent > 0 ? line(`Discount (${(o.discountPercent * 100).toFixed(0)}%)`, '-' + money(o.discountAmount), 'disc') : ''}
          ${o.shippingCost > 0 ? line('Shipping', money(o.shippingCost)) : ''}
          ${line('Tax (13%)', money(o.tax))}
          <div class="total"><span>Total</span><span>${money(o.gross)}</span></div>
          ${isCash && change >= 0 ? `<div class="change">Change given: <b>${money(change)}</b></div>` : ''}
        </div>
      </section>
    </main>

    <footer class="footer">
      <span>Issued ${issued} &middot; OrderFlow</span>
      <span>${o.id}</span>
    </footer>
  </div>
</body>
</html>`;

  const w = window.open('', '_blank', `width=900,height=${Math.min(900, screen.availHeight - 40)}`);
  if (w) {
    w.document.write(html);
    w.document.close();
    // Wait for the web font so the printout doesn't fall back to a system font
    const print = () => w.print();
    (w.document.fonts ? w.document.fonts.ready : Promise.resolve()).then(() => setTimeout(print, 150));
  } else {
    showAlert('Browser Blocked Popup', 'Please allow popups for this page to export and print the order PDF invoice document.');
  }
}
