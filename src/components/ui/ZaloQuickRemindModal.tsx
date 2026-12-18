import React, { useEffect, useState } from 'react';
import { Copy, Check, ExternalLink, MessageCircle, ShieldCheck } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { Student, TuitionInvoice } from '../../types';
import { Modal } from './Modal';
import { FeeStatusBadge } from './Badges';
import { formatVnd, getInvoiceTotal } from '../../utils/format';
import {
  buildPersonalizedReminderText,
  buildZaloChatUrl,
  copyTextToClipboard,
} from '../../utils/zaloReminder';

interface ZaloQuickRemindModalProps {
  open: boolean;
  onClose: () => void;
  student: Student | null;
  invoice: TuitionInvoice | null;
}

export const ZaloQuickRemindModal: React.FC<ZaloQuickRemindModalProps> = ({
  open,
  onClose,
  student,
  invoice,
}) => {
  const { clubSettings, logManualZaloReminder, showToast } = useAppState();
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open && student && invoice) {
      setMessageText(
        buildPersonalizedReminderText({
          template: clubSettings.reminderTemplate,
          clubSettings,
          student,
          invoice,
        })
      );
      setCopied(false);
    }
  }, [open, student, invoice, clubSettings]);

  if (!student || !invoice) return null;

  const total = getInvoiceTotal(invoice.items);
  const zaloUrl = buildZaloChatUrl(student.parentPhone);

  const handleCopyOnly = async () => {
    const ok = await copyTextToClipboard(messageText);
    if (ok) {
      setCopied(true);
      showToast(`Đã copy tin nhắn nhắc của ${student.fullName}! Chỉ cần dán vào Zalo.`, 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } else {
      showToast('Không thể copy tự động — bạn hãy chọn toàn bộ văn bản trong ô và sao chép.', 'warning');
    }
  };

  const handleCopyAndOpenZalo = async () => {
    await copyTextToClipboard(messageText);
    setCopied(true);
    await logManualZaloReminder(student.id, invoice.month);
    window.open(zaloUrl, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => setCopied(false), 2200);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nhắc học phí qua Zalo miễn phí (0đ)"
      subtitle="Bấm Copy tin nhắn rồi mở thẳng khung chat Zalo phụ huynh — tiện thao tác 1 tay trên điện thoại."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        {/* Thông tin võ sinh & số tiền */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-[#0F172A]">{student.fullName}</div>
            <div className="text-[#475569] mt-0.5">
              Phụ huynh: <strong>{student.parentName}</strong> •{' '}
              <span className="font-mono font-semibold text-[#1D4ED8]">{student.parentPhone}</span>
            </div>
            <div className="mt-1 text-xs text-[#64748B]">
              Tổng phiếu T{invoice.month}:{' '}
              <strong className="text-[#0F172A] tabular-nums">{formatVnd(total)}</strong>
            </div>
          </div>
          <FeeStatusBadge status={invoice.status} />
        </div>

        {invoice.status === 'paid' ? (
          <div className="rounded-xl border border-[#86EFAC] bg-[#DCFCE7] p-3.5 flex items-center gap-2 text-[#15803D] font-semibold">
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <span>
              Võ sinh này đã hoàn tất học phí — hệ thống tự động dừng nhắc theo quy tắc cứng.
            </span>
          </div>
        ) : (
          <>
            {/* Ô nội dung tin nhắn đã soạn sẵn, có thể chỉnh nhanh nếu muốn */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-bold text-[#0F172A]">
                  Nội dung tin nhắn đã soạn sẵn (có kèm Link phụ huynh)
                </label>
                <span className="rounded bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                  MIỄN PHÍ 0Đ
                </span>
              </div>
              <textarea
                rows={6}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="saas-input w-full p-3 text-xs leading-relaxed text-[#0F172A]"
              />
            </div>

            {/* 2 nút to dễ bấm trên điện thoại */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCopyOnly}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border py-3 px-4 text-sm font-bold transition-colors ${
                  copied
                    ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                    : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Đã Copy tin nhắn ✓' : 'Copy tin nhắn'}
              </button>

              <button
                type="button"
                onClick={handleCopyAndOpenZalo}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] py-3 px-4 text-sm font-bold text-white hover:bg-[#1E40AF]"
              >
                <MessageCircle className="h-4 w-4" />
                Copy & Mở Zalo
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </button>
            </div>

            <p className="text-[11px] text-[#64748B] leading-relaxed">
              Mẹo dùng trên điện thoại: Bấm <strong>Copy &amp; Mở Zalo</strong> → ứng dụng Zalo sẽ mở thẳng cuộc trò chuyện với SĐT{' '}
              <strong className="text-[#0F172A]">{student.parentPhone}</strong> → bạn chỉ cần chạm vào ô nhập tin, chọn <strong>Dán (Paste)</strong> rồi bấm <strong>Gửi</strong>.
            </p>
          </>
        )}
      </div>
    </Modal>
  );
};
