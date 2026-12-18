import React from 'react';
import { CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';

export const ToastContainer: React.FC = () => {
  const { toasts } = useAppState();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-xs font-medium text-[#0F172A] shadow-lg"
        >
          {t.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A] mt-0.5" />}
          {t.type === 'info' && <Info className="h-4 w-4 shrink-0 text-[#1D4ED8] mt-0.5" />}
          {t.type === 'warning' && <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706] mt-0.5" />}
          <span className="leading-relaxed">{t.message}</span>
        </div>
      ))}
    </div>
  );
};
