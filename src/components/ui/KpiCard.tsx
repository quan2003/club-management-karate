import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: string;
  trendTone?: 'positive' | 'warning' | 'danger' | 'neutral';
  icon: LucideIcon;
  iconBg?: string;
  iconColor?: string;
  onClick?: () => void;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  trend,
  trendTone = 'neutral',
  icon: Icon,
  iconBg = 'bg-[#EFF6FF]',
  iconColor = 'text-[#1D4ED8]',
  onClick,
}) => {
  const trendClasses: Record<NonNullable<KpiCardProps['trendTone']>, string> = {
    positive: 'bg-[#DCFCE7] text-[#15803D]',
    warning: 'bg-[#FEF3C7] text-[#B45309]',
    danger: 'bg-[#FEE2E2] text-[#B91C1C]',
    neutral: 'bg-[#F1F5F9] text-[#475569]',
  };

  return (
    <div
      onClick={onClick}
      className={`saas-card p-5 transition-colors ${
        onClick ? 'cursor-pointer hover:border-[#BFDBFE]' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748B] uppercase tracking-wide">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums tracking-tight">
            {value}
          </p>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon className={`h-5 w-5 ${iconColor}`} />
        </div>
      </div>

      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 pt-3 border-t border-[#F1F5F9]">
          {subtitle && (
            <span className="text-xs text-[#64748B] truncate">{subtitle}</span>
          )}
          {trend && (
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${trendClasses[trendTone]}`}
            >
              {trend}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
