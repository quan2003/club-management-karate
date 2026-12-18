import type { ClubSettings, Student, TuitionInvoice } from '../types';
import { formatVnd, getInvoiceTotal } from './format';

/**
 * Chuẩn hóa số điện thoại để mở thẳng khung chat Zalo (https://zalo.me/<SĐT>)
 */
export function buildZaloChatUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.startsWith('84') ? `0${digits.slice(2)}` : digits;
  return `https://zalo.me/${local}`;
}

/**
 * Ghép mẫu tin nhắn nhắc học phí cá nhân hóa cho từng võ sinh
 */
export function buildPersonalizedReminderText(params: {
  template: string;
  clubSettings: ClubSettings;
  student: Student;
  invoice: TuitionInvoice;
}): string {
  const total = getInvoiceTotal(params.invoice.items);
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://k-sport.vn';
  const parentLink = `${origin}/ph/${params.student.parentLinkSlug}`;

  const baseTemplate =
    params.template?.trim() ||
    'Kính chào quý phụ huynh {TEN_PHU_HUYNH}, {TEN_CLB} xin gửi phiếu học phí tháng {THANG} của võ sinh {TEN_VO_SINH} với tổng số tiền {SO_TIEN} (hạn đóng {HAN_DONG}). Quý phụ huynh xem chi tiết và mã VietQR tại: {LINK_PHU_HUYNH}. Nếu đã chuyển khoản xin bỏ qua tin này. Trân trọng!';

  return baseTemplate
    .replace(/\{TEN_CLB\}/g, params.clubSettings.clubName)
    .replace(/\{TEN_PHU_HUYNH\}/g, params.student.parentName)
    .replace(/\{TEN_VO_SINH\}/g, params.student.fullName)
    .replace(/\{THANG\}/g, params.invoice.month)
    .replace(/\{SO_TIEN\}/g, formatVnd(total))
    .replace(/\{HAN_DONG\}/g, params.invoice.dueDate)
    .replace(/\{LINK_PHU_HUYNH\}/g, parentLink);
}

/**
 * Copy vào clipboard tương thích tốt cả trên điện thoại iOS/Android & HTTP nội bộ
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback xuống textarea bên dưới
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
