import { db } from '../db';

export interface MessagingStatus {
  zaloMode: 'LIVE' | 'SANDBOX';
  smsMode: 'LIVE' | 'SANDBOX';
  zaloOaId: string;
  smsBrandname: string;
}

export function getMessagingStatus(): MessagingStatus {
  return {
    zaloMode: process.env.ZALO_ZNS_ACCESS_TOKEN ? 'LIVE' : 'SANDBOX',
    smsMode: process.env.SMS_API_URL && process.env.SMS_API_KEY ? 'LIVE' : 'SANDBOX',
    zaloOaId: process.env.ZALO_OA_ID || 'OA-KARATE-PLATFORM-SANDBOX',
    smsBrandname: process.env.SMS_BRANDNAME || 'QLCLBVOTHUAT',
  };
}

function nowFormatted(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function normalizePhoneVN(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `84${digits.slice(1)}`;
  return digits;
}

async function callZaloZnsLive(
  phone: string,
  templateData: Record<string, string>
): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.ZALO_ZNS_ACCESS_TOKEN;
  const templateId = process.env.ZALO_ZNS_TEMPLATE_ID;
  if (!token || !templateId) return { ok: false, error: 'Chưa cấu hình Zalo ZNS' };

  try {
    const resp = await fetch('https://business.openapi.zalo.me/message/template', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        access_token: token,
      },
      body: JSON.stringify({
        phone: normalizePhoneVN(phone),
        template_id: templateId,
        template_data: templateData,
        tracking_id: `zns_${Date.now()}`,
      }),
    });
    const json = (await resp.json()) as { error?: number; message?: string };
    if (resp.ok && json.error === 0) return { ok: true };
    return { ok: false, error: json.message || `HTTP ${resp.status}` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi kết nối Zalo' };
  }
}

async function callSmsLive(
  phone: string,
  content: string
): Promise<{ ok: boolean; error?: string }> {
  const apiUrl = process.env.SMS_API_URL;
  const apiKey = process.env.SMS_API_KEY;
  if (!apiUrl || !apiKey) return { ok: false, error: 'Chưa cấu hình SMS Gateway' };

  try {
    const resp = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        to: normalizePhoneVN(phone),
        brandname: process.env.SMS_BRANDNAME || 'QLCLBVOTHUAT',
        message: content,
      }),
    });
    if (resp.ok) return { ok: true };
    return { ok: false, error: `SMS HTTP ${resp.status}` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Lỗi kết nối SMS' };
  }
}

export interface SendReminderResult {
  sent: boolean;
  stoppedBecausePaid?: boolean;
  channel: 'Zalo ZNS' | 'SMS dự phòng';
  status: 'Đã gửi' | 'Đã xem' | 'Thất bại' | 'Đã dừng (đã đóng phí)';
  costVnd: number;
  providerMode: 'LIVE' | 'SANDBOX';
  note: string;
}

/**
 * Gửi tin nhắc học phí cho 1 võ sinh:
 * 1. Kiểm tra QUY TẮC CỨNG: Nếu phiếu đã đóng -> CHẶN GỬI & ghi log dừng nhắc.
 * 2. Ưu tiên Zalo ZNS trước; nếu không gửi được qua Zalo & CLB bật SMS dự phòng -> tự chuyển SMS.
 */
export async function sendTuitionReminder(
  clubId: string,
  studentId: string,
  month = '12/2026',
  triggerLabel = 'Nhắc thủ công'
): Promise<SendReminderResult> {
  const club = (await db.get('SELECT club_name, features_json, reminder_template FROM clubs WHERE id = ?', [clubId])) as { club_name: string; features_json: string; reminder_template: string } | undefined;

  const student = (await db.get('SELECT id, code, full_name, parent_name, parent_phone, parent_link_slug FROM students WHERE id = ? AND club_id = ?', [studentId, clubId])) as
    | {
        id: string;
        code: string;
        full_name: string;
        parent_name: string;
        parent_phone: string;
        parent_link_slug: string;
      }
    | undefined;

  const invoice = (await db.get('SELECT id, invoice_code, status, due_date, reminder_stopped FROM tuition_invoices WHERE student_id = ? AND club_id = ? AND month = ?', [studentId, clubId, month])) as
    | { id: string; invoice_code: string; status: string; due_date: string; reminder_stopped: number }
    | undefined;

  if (!club || !student || !invoice) {
    throw new Error('Không tìm thấy thông tin võ sinh hoặc phiếu học phí.');
  }

  const totalRow = (await db.get('SELECT COALESCE(SUM(amount), 0) as total FROM invoice_line_items WHERE invoice_id = ?', [invoice.id])) as { total: number };
  const totalAmount = totalRow.total;
  const formattedAmount = `${totalAmount.toLocaleString('vi-VN')}đ`;

  const ts = nowFormatted();
  const insertLog = `
    INSERT INTO reminder_logs (id, club_id, timestamp, student_id, student_name, parent_phone, channel, status, cost_vnd, note, provider_mode)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  // QUY TẮC CỨNG: Đã đóng -> tự dừng nhắc ngay!
  if (invoice.status === 'paid' || invoice.reminder_stopped === 1) {
    const note = 'Hệ thống tự chặn gửi nhắc vì phiếu học phí đã được thanh toán.';
    (await db.run(insertLog, [`log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, clubId, ts, student.id, student.full_name, student.parent_phone, 'Zalo ZNS', 'Đã dừng (đã đóng phí)', 0, note, getMessagingStatus().zaloMode]));
    return {
      sent: false,
      stoppedBecausePaid: true,
      channel: 'Zalo ZNS',
      status: 'Đã dừng (đã đóng phí)',
      costVnd: 0,
      providerMode: getMessagingStatus().zaloMode,
      note,
    };
  }

  const features = JSON.parse(club.features_json) as {
    zaloReminder?: boolean;
    smsFallback?: boolean;
  };
  const status = getMessagingStatus();

  const messageBody = (club.reminder_template || '')
    .replace('{TEN_PHU_HUYNH}', student.parent_name)
    .replace('{TEN_VO_SINH}', student.full_name)
    .replace('{THANG}', month)
    .replace('{SO_TIEN}', formattedAmount)
    .replace('{HAN_DONG}', invoice.due_date)
    .replace('{LINK_PHU_HUYNH}', `phuhuynh.k-sport.vn/${student.parent_link_slug}`);

  // Bước 1: Thử Zalo ZNS trước
  let zaloOk = false;
  let zaloErr = '';

  if (status.zaloMode === 'LIVE') {
    const res = await callZaloZnsLive(student.parent_phone, {
      student_name: student.full_name,
      parent_name: student.parent_name,
      month,
      amount: formattedAmount,
      due_date: invoice.due_date,
    });
    zaloOk = res.ok;
    zaloErr = res.error || '';
  } else {
    // Chế độ SANDBOX: mô phỏng SĐT đuôi '3' không dùng Zalo để kiểm chứng luồng SMS dự phòng
    const clean = student.parent_phone.replace(/\D/g, '');
    if (clean.endsWith('3')) {
      zaloOk = false;
      zaloErr = 'SĐT không kích hoạt Zalo (Sandbox)';
    } else {
      zaloOk = true;
    }
  }

  if (zaloOk) {
    const note = `${triggerLabel} phiếu ${invoice.invoice_code} (${formattedAmount}) qua Zalo ZNS [${status.zaloMode}]`;
    (await db.run(insertLog, [`log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, clubId, ts, student.id, student.full_name, student.parent_phone, 'Zalo ZNS', 'Đã gửi', 220, note, status.zaloMode]));
    return {
      sent: true,
      channel: 'Zalo ZNS',
      status: 'Đã gửi',
      costVnd: 220,
      providerMode: status.zaloMode,
      note,
    };
  }

  // Bước 2: Fallback sang SMS dự phòng nếu CLB bật smsFallback
  if (features.smsFallback) {
    let smsOk = true;
    let smsErr = '';
    if (status.smsMode === 'LIVE') {
      const smsRes = await callSmsLive(student.parent_phone, messageBody);
      smsOk = smsRes.ok;
      smsErr = smsRes.error || '';
    }

    const smsStatus = smsOk ? 'Đã gửi' : 'Thất bại';
    const smsCost = smsOk ? 650 : 0;
    const note = smsOk
      ? `Zalo không nhận (${zaloErr}) -> Tự chuyển SMS dự phòng (${formattedAmount}) [${status.smsMode}]`
      : `Zalo lỗi (${zaloErr}) & SMS lỗi (${smsErr})`;

    (await db.run(insertLog, [`log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, clubId, ts, student.id, student.full_name, student.parent_phone, 'SMS dự phòng', smsStatus, smsCost, note, status.smsMode]));

    return {
      sent: smsOk,
      channel: 'SMS dự phòng',
      status: smsStatus,
      costVnd: smsCost,
      providerMode: status.smsMode,
      note,
    };
  }

  // Không bật SMS dự phòng -> ghi thất bại Zalo
  const failNote = `Gửi Zalo thất bại (${zaloErr}); CLB chưa bật SMS dự phòng.`;
  (await db.run(insertLog, [`log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, clubId, ts, student.id, student.full_name, student.parent_phone, 'Zalo ZNS', 'Thất bại', 0, failNote, status.zaloMode]));
  return {
    sent: false,
    channel: 'Zalo ZNS',
    status: 'Thất bại',
    costVnd: 0,
    providerMode: status.zaloMode,
    note: failNote,
  };
}

/**
 * Quét hàng loạt theo mốc nhắc tự động:
 * Chỉ gửi cho các phiếu chưa đóng / quá hạn; bỏ qua 100% võ sinh đã đóng.
 */
export async function runBatchReminderSweep(
  clubId: string,
  month = '12/2026'
): Promise<{
  totalUnpaid: number;
  sentZalo: number;
  sentSmsFallback: number;
  skippedPaid: number;
  totalCostVnd: number;
}> {
  const allInvoices = (await db.all('SELECT student_id, status FROM tuition_invoices WHERE club_id = ? AND month = ?', [clubId, month])) as { student_id: string; status: string }[];

  let sentZalo = 0;
  let sentSmsFallback = 0;
  let skippedPaid = 0;
  let totalCostVnd = 0;

  const unpaid = allInvoices.filter((i) => i.status !== 'paid');
  skippedPaid = allInvoices.length - unpaid.length;

  for (const inv of unpaid) {
    const res = await sendTuitionReminder(
      clubId,
      inv.student_id,
      month,
      'Quét nhắc phí tự động theo mốc'
    );
    if (res.sent) {
      totalCostVnd += res.costVnd;
      if (res.channel === 'Zalo ZNS') sentZalo += 1;
      else sentSmsFallback += 1;
    }
  }

  return {
    totalUnpaid: unpaid.length,
    sentZalo,
    sentSmsFallback,
    skippedPaid,
    totalCostVnd,
  };
}

/**
 * Báo phụ huynh khi võ sinh vắng không phép trong buổi điểm danh
 * (Điểm danh KHÔNG liên quan tiền)
 */
export async function sendAbsenceNotifications(
  clubId: string,
  date: string,
  sessionTime: string,
  unexcusedStudentIds: string[]
): Promise<number> {
  if (unexcusedStudentIds.length === 0) return 0;
  const ts = nowFormatted();
  const mode = getMessagingStatus().zaloMode;
  const insertLog = `
    INSERT INTO reminder_logs (id, club_id, timestamp, student_id, student_name, parent_phone, channel, status, cost_vnd, note, provider_mode)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  let count = 0;
  for (const stId of unexcusedStudentIds) {
    const st = (await db.get('SELECT id, full_name, parent_phone FROM students WHERE id = ? AND club_id = ?', [stId, clubId])) as { id: string; full_name: string; parent_phone: string } | undefined;
    if (!st) continue;
    (await db.run(insertLog, [`log-abs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, clubId, ts, st.id, st.full_name, st.parent_phone, 'Zalo ZNS', 'Đã gửi', 220, `Báo phụ huynh: võ sinh vắng không phép ca ${sessionTime} ngày ${date} [${mode}]`, mode]));
    count += 1;
  }
  return count;
}
