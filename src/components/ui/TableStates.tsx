import React from 'react';
import { Inbox } from 'lucide-react';

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 6,
}) => (
  <div className="divide-y divide-[#F1F5F9] p-4">
    {Array.from({ length: rows }).map((_, rIdx) => (
      <div key={rIdx} className="flex items-center gap-4 py-3.5 animate-pulse">
        {Array.from({ length: cols }).map((__, cIdx) => (
          <div
            key={cIdx}
            className={`h-3.5 rounded bg-slate-200 ${
              cIdx === 0 ? 'w-32' : cIdx === cols - 1 ? 'w-20 ml-auto' : 'flex-1'
            }`}
          />
        ))}
      </div>
    ))}
  </div>
);

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F9] text-[#64748B]">
      <Inbox className="h-6 w-6" />
    </div>
    <h4 className="mt-3 text-sm font-semibold text-[#0F172A]">{title}</h4>
    <p className="mt-1 max-w-sm text-xs text-[#64748B] leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
