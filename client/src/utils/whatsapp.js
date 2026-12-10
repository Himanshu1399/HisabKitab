/**
 * Builds a WhatsApp deep link (wa.me) pre-filled with a polite udhaar reminder
 * and the latest unpaid bill summary when available.
 */
export function buildWhatsAppReminderUrl(customer, bill = null, shopName = 'HisabKitab') {
  const digits = String(customer.phone || '').replace(/\D/g, '');
  const phoneWithCountry = digits.length === 10 ? `91${digits}` : digits;

  let text = `Hello ${customer.name}, friendly reminder from ${shopName}: your pending credit (udhaar) balance is ₹${customer.current_balance}.`;

  if (bill?.sale_id) {
    text += `\n\nLatest Bill #${bill.sale_id}: Total ₹${bill.total_amount}, Paid ₹${bill.amount_paid}`;
    if (bill.items_summary) {
      text += `\nItems: ${bill.items_summary}`;
    }
  }

  text += `\n\nPlease clear it at your convenience. Thank you!`;

  return `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(text)}`;
}
