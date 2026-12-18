import React, { useState } from 'react';
import { QrCode, Copy } from 'lucide-react';
import { formatVnd } from '../../utils/format';

interface VietQRPlaceholderProps {
  bankBin?: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  amount: number;
  transferNote: string;
  compact?: boolean;
  onCopy?: (text: string) => void;
}

export const VietQRPlaceholder: React.FC<VietQRPlaceholderProps> = ({
  bankBin = '970436',
  bankName,
  accountNumber,
  accountHolder,
  amount,
  transferNote,
  compact = false,
  onCopy,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanAcc = accountNumber.replace(/\s+/g, '');
  const vietQrUrl = cleanAcc
    ? `https://img.vietqr.io/image/${bankBin}-${cleanAcc}-compact2.png?amount=${Math.round(
        amount
      )}&addInfo=${encodeURIComponent(transferNote)}&accountName=${encodeURIComponent(
        accountHolder
      )}`
    : '';

  React.useEffect(() => {
    setImgFailed(false);
  }, [vietQrUrl]);

  return (
    <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#1D4ED8] text-white">
            <QrCode className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-bold tracking-wide text-[#0F172A]">
            VietQR Napas 247 — Đối soát tự động
          </span>
        </div>
        <span className="rounded bg-[#EFF6FF] border border-[#BFDBFE] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
          {vietQrUrl && !imgFailed ? 'VIETQR CHUẨN' : 'QR OFFLINE'}
        </span>
      </div>

      <div
        className={`mt-3 flex ${
          compact ? 'flex-col items-center text-center' : 'flex-col sm:flex-row items-center'
        } gap-4`}
      >
        <div className="flex h-40 w-40 shrink-0 flex-col items-center justify-center rounded-xl border border-[#CBD5E1] bg-white p-2 overflow-hidden">
          {vietQrUrl && !imgFailed ? (
            <img
              src={vietQrUrl}
              alt={`Mã VietQR ${transferNote}`}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-contain"
            />
          ) : (
            <>
              <svg
                viewBox="0 0 100 100"
                className="h-24 w-24 text-[#0F172A]"
                aria-label="Mã VietQR"
              >
                <rect x="4" y="4" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                <rect x="12" y="12" width="10" height="10" fill="currentColor" />
                <rect x="70" y="4" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                <rect x="78" y="12" width="10" height="10" fill="currentColor" />
                <rect x="4" y="70" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                <rect x="12" y="78" width="10" height="10" fill="currentColor" />
                <rect x="40" y="10" width="8" height="8" fill="currentColor" />
                <rect x="52" y="10" width="8" height="16" fill="currentColor" />
                <rect x="40" y="26" width="8" height="12" fill="currentColor" />
                <rect x="10" y="42" width="14" height="8" fill="currentColor" />
                <rect x="32" y="44" width="16" height="8" fill="currentColor" />
                <rect x="54" y="42" width="12" height="12" fill="currentColor" />
                <rect x="74" y="42" width="18" height="8" fill="currentColor" />
                <rect x="40" y="60" width="10" height="10" fill="currentColor" />
                <rect x="58" y="62" width="14" height="8" fill="currentColor" />
                <rect x="78" y="58" width="14" height="14" fill="currentColor" />
                <rect x="42" y="78" width="16" height="14" fill="currentColor" />
                <rect x="66" y="78" width="8" height="14" fill="currentColor" />
                <rect x="80" y="80" width="12" height="12" fill="currentColor" />
              </svg>
              <span className="mt-1 text-[10px] font-medium text-[#64748B]">
                Quét bằng App Ngân hàng
              </span>
            </>
          )}
        </div>

        <div className="flex-1 space-y-1.5 text-xs w-full text-left">
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Ngân hàng:</span>
            <span className="font-semibold text-[#0F172A] text-right">{bankName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Số tài khoản:</span>
            <span className="font-semibold text-[#0F172A] tabular-nums">{accountNumber}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Chủ tài khoản:</span>
            <span className="font-semibold text-[#0F172A] text-right">{accountHolder}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#64748B]">Số tiền:</span>
            <span className="font-bold text-[#1D4ED8] tabular-nums">{formatVnd(amount)}</span>
          </div>
          <div className="mt-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[10px] text-[#64748B]">
                Nội dung chuyển khoản (tự khớp gạch nợ)
              </span>
              <span className="block truncate font-mono text-xs font-semibold text-[#0F172A]">
                {transferNote}
              </span>
            </div>
            {onCopy && (
              <button
                type="button"
                onClick={() => onCopy(transferNote)}
                className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] px-2 py-1 text-[11px] font-medium text-[#334155] hover:bg-[#F1F5F9]"
              >
                <Copy className="h-3 w-3" />
                Sao chép
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
