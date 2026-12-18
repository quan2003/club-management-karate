import React from 'react';
import type { BeltColorKey, FeeStatus, TenantStatus } from '../../types';

export const FeeStatusBadge: React.FC<{ status: FeeStatus }> = ({ status }) => {
  const config: Record<FeeStatus, { label: string; classes: string; dot: string }> = {
    paid: {
      label: 'Đã đóng',
      classes: 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]',
      dot: 'bg-[#16A34A]',
    },
    unpaid: {
      label: 'Chưa đóng',
      classes: 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]',
      dot: 'bg-[#D97706]',
    },
    overdue: {
      label: 'Quá hạn',
      classes: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]',
      dot: 'bg-[#DC2626]',
    },
  };

  const c = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${c.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
};

export const BeltBadge: React.FC<{ name: string; colorKey: BeltColorKey }> = ({
  name,
  colorKey,
}) => {
  const styles: Record<BeltColorKey, string> = {
    white: 'bg-white text-slate-700 border-slate-300',
    yellow: 'bg-[#FEF08A] text-[#854D0E] border-[#EAB308]',
    green: 'bg-[#BBF7D0] text-[#166534] border-[#22C55E]',
    blue: 'bg-[#DBEAFE] text-[#1E40AF] border-[#3B82F6]',
    brown: 'bg-[#E7D3BE] text-[#6B3410] border-[#A16207]',
    black: 'bg-[#0F172A] text-white border-[#0F172A]',
  };
  const stripe: Record<BeltColorKey, string> = {
    white: 'bg-slate-200 border border-slate-400',
    yellow: 'bg-[#EAB308]',
    green: 'bg-[#16A34A]',
    blue: 'bg-[#2563EB]',
    brown: 'bg-[#78350F]',
    black: 'bg-amber-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${styles[colorKey]}`}
    >
      <span className={`h-2 w-2 rounded-sm ${stripe[colorKey]}`} />
      {name}
    </span>
  );
};

export const TenantStatusBadge: React.FC<{ status: TenantStatus }> = ({ status }) => {
  const map: Record<TenantStatus, { label: string; cls: string }> = {
    active: { label: 'Đang hoạt động', cls: 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' },
    trial: { label: 'Dùng thử', cls: 'bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]' },
    expired_readonly: { label: 'Hết hạn chỉ đọc', cls: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]' },
    locked: { label: 'Đã khóa', cls: 'bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]' },
  };
  const item = map[status];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${item.cls}`}>
      {item.label}
    </span>
  );
};
