/**
 * Renders a formatted bill receipt onto an offscreen HTML5 Canvas
 * and returns a PNG Blob (avoids external libraries & Tailwind CSS parsing issues).
 */
export async function generateBillPngBlob(bill, shop = null) {
  const width = 640;
  const rowHeight = 32;
  const height = 340 + bill.items.length * rowHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // White paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(shop?.shop_name || 'HisabKitab', 32, 46);

  ctx.fillStyle = '#64748b';
  ctx.font = '12px system-ui, sans-serif';
  const subHeader = [shop?.shop_address, shop?.shop_phone ? `Ph: ${shop.shop_phone}` : '']
    .filter(Boolean)
    .join(' · ');
  ctx.fillText(subHeader || 'Retail & Wholesale Cash Memo', 32, 68);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`Bill #${bill.id}`, width - 32, 44);
  ctx.fillStyle = '#64748b';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(new Date(bill.created_at).toLocaleString(), width - 32, 66);

  // Divider
  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(32, 86);
  ctx.lineTo(width - 32, 86);
  ctx.stroke();

  // Customer & Payment Info
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Billed To: ${bill.customer_name || 'Walk-in Customer'}`, 32, 114);
  if (bill.customer_phone) {
    ctx.fillText(`Phone: ${bill.customer_phone}`, 32, 134);
  }

  ctx.textAlign = 'right';
  ctx.fillText(`Payment: ${bill.payment_mode}`, width - 32, 114);
  ctx.fillText(`Staff: ${bill.staff_name}`, width - 32, 134);

  // Table Header
  let y = 170;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(32, y - 20, width - 64, 28);

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Item', 40, y);
  ctx.textAlign = 'right';
  ctx.fillText('Qty', 390, y);
  ctx.fillText('Rate', 490, y);
  ctx.fillText('Amount', width - 40, y);

  // Table Rows
  y += 28;
  ctx.font = '13px system-ui, sans-serif';
  for (const item of bill.items) {
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'left';
    const label = item.product_name.length > 34
      ? `${item.product_name.slice(0, 31)}...`
      : item.product_name;
    ctx.fillText(label, 40, y);

    ctx.textAlign = 'right';
    ctx.fillText(String(item.quantity), 390, y);
    ctx.fillText(`₹${item.unit_price}`, 490, y);
    ctx.fillText(`₹${item.line_total}`, width - 40, y);

    y += rowHeight;
  }

  // Totals Divider
  ctx.strokeStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(32, y - 10);
  ctx.lineTo(width - 32, y - 10);
  ctx.stroke();

  y += 18;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('Grand Total', 32, y);
  ctx.textAlign = 'right';
  ctx.fillText(`₹${bill.total_amount}`, width - 32, y);

  y += 24;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#047857';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Amount Paid', 32, y);
  ctx.textAlign = 'right';
  ctx.fillText(`₹${bill.amount_paid}`, width - 32, y);

  const balanceDue = (Number(bill.total_amount) - Number(bill.amount_paid)).toFixed(2);
  if (Number(balanceDue) > 0) {
    y += 24;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#b45309';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('Udhaar / Balance Added', 32, y);
    ctx.textAlign = 'right';
    ctx.fillText(`₹${balanceDue}`, width - 32, y);
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Thank you for your business! — HisabKitab', width / 2, height - 24);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
