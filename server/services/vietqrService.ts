import { db, withTransaction } from '../db';

export function buildVietQrImageUrl(params: {
  bankBin: string;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  transferNote: string;
}): string {
  const cleanAcc = params.accountNumber.replace(/\s+/g, '');
  const qs = new URLSearchParams({
    amount: String(Math.round(params.amount)),
    addInfo: params.transferNote,
    accountName: params.accountHolder,
  });
  return `https://img.vietqr.io/image/${params.bankBin || '970436'}-${cleanAcc}-compact2.png?${qs.toString()}`;
}

export interface BankWebhookPayload {
  bankTxRef: string;
  amount: number;
  description: string;
  accountNumber?: string;
}

export interface ReconciliationResult {
  matched: boolean;
  alreadyProcessed?: boolean;
  invoiceId?: string;
  invoiceCode?: string;
  studentName?: string;
  clubId?: string;
  message: string;
}

function todayFormatted(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function nowFormatted(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Xử lý Webhook đối soát ngân hàng tự động (tương thích Casso / SePay / VietQR):
 * 1. Chống xử lý trùng bằng bankTxRef (idempotency).
 * 2. Tự nhận diện mã phiếu (HP1226-001) hoặc mã võ sinh (VS2601) trong nội dung chuyển khoản.
 * 3. Khớp đủ số tiền -> Gạch nợ phiếu sang 'paid' + Cập nhật võ sinh + DỪNG NHẮC PHÍ NGAY.
 */
export async function processBankTransferWebhook(
  payload: BankWebhookPayload
): Promise<ReconciliationResult> {
  const txRef = payload.bankTxRef.trim();
  const amount = Math.round(Number(payload.amount) || 0);
  const descUpper = (payload.description || '').toUpperCase();

  // Kiểm tra trùng mã giao dịch ngân hàng
  const existingTx = (await db.get('SELECT id, invoice_id, matched, match_note FROM bank_transactions WHERE bank_tx_ref = ?', [txRef])) as { id: string; invoice_id: string | null; matched: number; match_note: string } | undefined;

  if (existingTx) {
    return {
      matched: existingTx.matched === 1,
      alreadyProcessed: true,
      invoiceId: existingTx.invoice_id ?? undefined,
      message: `Giao dịch ${txRef} đã được xử lý trước đó (${existingTx.match_note}).`,
    };
  }

  // Tìm phiếu học phí chưa đóng khớp mã phiếu hoặc mã võ sinh
  const candidates = (await db.all(`
      SELECT
        inv.id, inv.club_id, inv.invoice_code, inv.month, inv.student_id, inv.status,
        st.code as student_code, st.full_name as student_name, st.parent_phone,
        (SELECT COALESCE(SUM(amount), 0) FROM invoice_line_items WHERE invoice_id = inv.id) as total_amount
      FROM tuition_invoices inv
      JOIN students st ON st.id = inv.student_id
      WHERE inv.status != 'paid'
    `)) as {
      id: string;
      club_id: string;
      invoice_code: string;
      month: string;
      student_id: string;
      status: string;
      student_code: string;
      student_name: string;
      parent_phone: string;
      total_amount: number;
    }[];

  const matchedInv = candidates.find(
    (c) =>
      descUpper.includes(c.invoice_code.toUpperCase()) ||
      descUpper.includes(c.student_code.toUpperCase())
  );

  const now = nowFormatted();
  const today = todayFormatted();

  if (!matchedInv) {
    const note = 'Không tìm thấy mã phiếu hoặc mã võ sinh chưa đóng trong nội dung chuyển khoản.';
    (await db.run(`
      INSERT INTO bank_transactions (id, received_at, club_id, invoice_id, bank_tx_ref, amount, description, matched, match_note)
      VALUES (?, ?, NULL, NULL, ?, ?, ?, 0, ?)
    `, [`tx-${Date.now()}`, now, txRef, amount, payload.description, note]));
    return { matched: false, message: note };
  }

  if (amount < matchedInv.total_amount) {
    const note = `Khớp phiếu ${matchedInv.invoice_code} (${matchedInv.student_name}) nhưng số tiền chuyển (${amount.toLocaleString('vi-VN')}đ) nhỏ hơn tổng phiếu (${matchedInv.total_amount.toLocaleString('vi-VN')}đ). Cần HLV kiểm tra.`;
    (await db.run(`
      INSERT INTO bank_transactions (id, received_at, club_id, invoice_id, bank_tx_ref, amount, description, matched, match_note)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
    `, [`tx-${Date.now()}`, now, matchedInv.club_id, matchedInv.id, txRef, amount, payload.description, note]));
    return {
      matched: false,
      invoiceId: matchedInv.id,
      invoiceCode: matchedInv.invoice_code,
      studentName: matchedInv.student_name,
      message: note,
    };
  }

  // Gạch nợ tự động trong 1 transaction nguyên tử
  await withTransaction(async (db) => {
    (await db.run(`
      UPDATE tuition_invoices
      SET status = 'paid',
          paid_date = ?,
          payment_method = 'Chuyển khoản VietQR',
          reminder_stopped = 1,
          bank_tx_ref = ?
      WHERE id = ?
    `, [today, txRef, matchedInv.id]));

    (await db.run(`UPDATE students SET fee_status = 'paid' WHERE id = ?`, [matchedInv.student_id]));

    const successNote = `Đối soát tự động thành công phiếu ${matchedInv.invoice_code} (${matchedInv.student_name}) — ${amount.toLocaleString('vi-VN')}đ`;

    (await db.run(`
      INSERT INTO bank_transactions (id, received_at, club_id, invoice_id, bank_tx_ref, amount, description, matched, match_note)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `, [`tx-${Date.now()}`, now, matchedInv.club_id, matchedInv.id, txRef, amount, payload.description, successNote]));

    (await db.run(`
      INSERT INTO reminder_logs (id, club_id, timestamp, student_id, student_name, parent_phone, channel, status, cost_vnd, note, provider_mode)
      VALUES (?, ?, ?, ?, ?, ?, 'Zalo ZNS', 'Đã dừng (đã đóng phí)', 0, ?, 'WEBHOOK')
    `, [`log-wh-${Date.now()}`, matchedInv.club_id, now, matchedInv.student_id, matchedInv.student_name, matchedInv.parent_phone, `Đối soát VietQR tự động (Mã GD: ${txRef}) -> Đã gạch nợ & tự dừng nhắc phí ngay.`]));
return {
      matched: true,
      invoiceId: matchedInv.id,
      invoiceCode: matchedInv.invoice_code,
      studentName: matchedInv.student_name,
      clubId: matchedInv.club_id,
      message: `${successNote}. Hệ thống đã tự dừng nhắc phí ngay.`,
    };
  
});
}
