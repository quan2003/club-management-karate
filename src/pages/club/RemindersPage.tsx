import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  MessageSquare,
  Save,
  BellRing,
  CheckCircle2,
  XCircle,
  PauseCircle,
  Copy,
  Check,
  ExternalLink,
  Smartphone,
  Sliders,
  Search,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { CURRENT_MONTH_LABEL } from '../../data/mockData';
import { FeeStatusBadge } from '../../components/ui/Badges';
import {
  EmptyState,
  TableSkeleton,
} from '../../components/ui/TableStates';
import { formatVnd, getInvoiceTotal } from '../../utils/format';
import {
  buildPersonalizedReminderText,
  buildZaloChatUrl,
  copyTextToClipboard,
} from '../../utils/zaloReminder';

export const RemindersPage: React.FC = () => {
  const {
    students,
    classes,
    invoices,
    reminderMilestones,
    toggleReminderMilestone,
    reminderLogs,
    logManualZaloReminder,
    runBatchReminderSweep,
    messagingStatus,
    clubSettings,
    updateClubSettings,
    showToast,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<'free_zalo' | 'auto_config'>('free_zalo');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [remindedIds, setRemindedIds] = useState<Record<string, boolean>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [templateDraft, setTemplateDraft] = useState(clubSettings.reminderTemplate);
  const [channelPriority, setChannelPriority] = useState<'zalo_sms' | 'zalo_only'>(
    'zalo_sms'
  );
  const [logState, setLogState] = useState<'data' | 'loading' | 'empty'>('data');

  const unpaidQueue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .filter((inv) => inv.month === CURRENT_MONTH_LABEL && inv.status !== 'paid')
      .map((inv) => {
        const student = students.find((s) => s.id === inv.studentId);
        const cls = classes.find((c) => c.id === inv.classId);
        return { inv, student, cls };
      })
      .filter(
        (
          item
        ): item is {
          inv: typeof item.inv;
          student: NonNullable<typeof item.student>;
          cls: typeof item.cls;
        } => {
          if (!item.student) return false;
          if (classFilter !== 'all' && item.inv.classId !== classFilter) return false;
          if (q) {
            const hay = `${item.student.fullName} ${item.student.parentName} ${item.student.parentPhone}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        }
      );
  }, [invoices, students, classes, search, classFilter]);

  const previewText = templateDraft
    .replace('{TEN_CLB}', clubSettings.clubName)
    .replace('{TEN_PHU_HUYNH}', 'Anh Nguyễn Văn Nam')
    .replace('{THANG}', CURRENT_MONTH_LABEL)
    .replace('{TEN_VO_SINH}', 'Nguyễn Minh Khang')
    .replace('{SO_TIEN}', '650.000đ')
    .replace('{HAN_DONG}', '10/12/2026')
    .replace('{LINK_PHU_HUYNH}', `${window.location.origin}/ph/karate-mau-01`);

  const totalCost = reminderLogs.reduce((sum, l) => sum + l.costVnd, 0);
  const remindedCount = unpaidQueue.filter((item) => remindedIds[item.student.id]).length;

  const handleCopyOne = async (studentId: string, text: string, studentName: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedId(studentId);
      showToast(`Đã copy tin nhắc của ${studentName}`, 'success');
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === studentId ? null : cur));
      }, 2200);
    } else {
      showToast('Không copy tự động được — hãy bấm "Xem tin" để chọn và sao chép.', 'warning');
    }
  };

  const handleCopyAndOpenZalo = async (
    studentId: string,
    phone: string,
    month: string,
    text: string
  ) => {
    await copyTextToClipboard(text);
    setCopiedId(studentId);
    setRemindedIds((prev) => ({ ...prev, [studentId]: true }));
    await logManualZaloReminder(studentId, month);
    window.open(buildZaloChatUrl(phone), '_blank', 'noopener,noreferrer');
    window.setTimeout(() => {
      setCopiedId((cur) => (cur === studentId ? null : cur));
    }, 2200);
  };

  return (
    <div className="space-y-4">
      {/* Thanh chuyển tab gọn nhẹ tối ưu điện thoại */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex rounded-xl border border-[#CBD5E1] bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('free_zalo')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === 'free_zalo'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Zalo 0đ ({unpaidQueue.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('auto_config')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === 'auto_config'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Cấu hình ZNS / SMS
          </button>
        </div>

        {/* Badge quy tắc cứng siêu gọn 1 dòng */}
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#86EFAC] bg-[#DCFCE7]/80 px-3 py-1 text-[11px] font-semibold text-[#15803D]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          Đã đóng phí tự dừng nhắc • T{CURRENT_MONTH_LABEL}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: GỬI ZALO 0Đ — GỌN NHẸ TỐI ƯU ĐIỆN THOẠI                    */}
      {/* ================================================================= */}
      {activeTab === 'free_zalo' && (
        <div className="space-y-3">
          {/* Tìm kiếm + Lọc lớp + Tiến độ 1 dòng */}
          <div className="saas-card p-3 flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên võ sinh, phụ huynh, SĐT..."
                className="saas-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="saas-input flex-1 sm:flex-none px-2.5 py-2 text-xs"
              >
                <option value="all">Tất cả lớp</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <span className="shrink-0 rounded-lg bg-[#EFF6FF] px-2.5 py-2 text-xs font-bold text-[#1D4ED8] tabular-nums">
                Đã gửi: {remindedCount}/{unpaidQueue.length}
              </span>
            </div>
          </div>

          {unpaidQueue.length === 0 ? (
            <div className="saas-card">
              <EmptyState
                title="Không còn phụ huynh nào cần nhắc"
                description={`Tất cả võ sinh đã hoàn tất học phí tháng ${CURRENT_MONTH_LABEL}.`}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {unpaidQueue.map(({ inv, student, cls }) => {
                const total = getInvoiceTotal(inv.items);
                const msg = buildPersonalizedReminderText({
                  template: templateDraft,
                  clubSettings,
                  student,
                  invoice: inv,
                });
                const isCopied = copiedId === student.id;
                const isReminded = Boolean(remindedIds[student.id]);
                const isExpanded = expandedId === student.id;

                return (
                  <div
                    key={inv.id}
                    className={`saas-card p-3.5 space-y-2.5 transition-colors ${
                      isReminded ? 'border-[#86EFAC] bg-[#F0FDF4]/50' : ''
                    }`}
                  >
                    {/* Thông tin ngắn gọn 2 dòng */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-[#0F172A] truncate">
                            {student.fullName}
                          </span>
                          <FeeStatusBadge status={inv.status} />
                          {isReminded && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                              <Check className="h-3 w-3" /> Đã gửi
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-[#475569] truncate">
                          {student.parentName} •{' '}
                          <span className="font-mono font-semibold text-[#1D4ED8]">
                            {student.parentPhone}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#64748B]">
                          <span className="truncate">{cls?.name.split(' (')[0]}</span>
                          <span>•</span>
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : student.id)}
                            className="font-semibold text-[#1D4ED8] hover:underline shrink-0"
                          >
                            {isExpanded ? 'Ẩn tin' : 'Xem tin'}
                          </button>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[15px] font-extrabold text-[#1D4ED8] tabular-nums">
                          {formatVnd(total)}
                        </div>
                        <div className="text-[10px] text-[#64748B]">Hạn {inv.dueDate}</div>
                      </div>
                    </div>

                    {/* Chỉ mở nội dung tin nhắn khi cần xem */}
                    {isExpanded && (
                      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px] text-[#334155] whitespace-pre-wrap leading-relaxed">
                        {msg}
                      </div>
                    )}

                    {/* 2 nút bấm to, vừa ngón tay cái trên điện thoại */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyOne(student.id, msg, student.fullName)}
                        className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                          isCopied
                            ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                            : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        {isCopied ? 'Đã Copy ✓' : 'Copy tin'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleCopyAndOpenZalo(
                            student.id,
                            student.parentPhone,
                            inv.month,
                            msg
                          )
                        }
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3 text-xs font-bold text-white hover:bg-[#1E40AF]"
                      >
                        <MessageSquare className="h-4 w-4" />
                        Copy &amp; Mở Zalo
                        <ExternalLink className="h-3 w-3 opacity-80" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: CẤU HÌNH MỐC NHẮC TỰ ĐỘNG ZNS / SMS & MẪU TIN NHẮN         */}
      {/* ================================================================= */}
      {activeTab === 'auto_config' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="saas-card p-4 sm:p-5 xl:col-span-7 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#0F172A]">Mốc nhắc tự động</h3>
                <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                  ZNS: {messagingStatus.zaloMode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => runBatchReminderSweep()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <BellRing className="h-3.5 w-3.5" />
                Chạy quét ZNS
              </button>
            </div>

            <div className="space-y-2.5">
              {reminderMilestones.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                    m.enabled
                      ? 'border-[#BFDBFE] bg-[#EFF6FF]/40'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-75'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg bg-white border border-[#E2E8F0]">
                      <span className="text-[8px] uppercase font-semibold text-[#64748B]">Ngày</span>
                      <span className="text-xs font-extrabold text-[#1D4ED8] leading-none tabular-nums">
                        {String(m.dayOfMonth).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0F172A] truncate">{m.title}</div>
                      <div className="text-[11px] text-[#64748B] truncate">{m.channel}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleReminderMilestone(m.id)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      m.enabled ? 'bg-[#1D4ED8]' : 'bg-slate-300'
                    }`}
                    aria-label={`Bật tắt ${m.title}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        m.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap gap-2 text-xs">
              <label
                className={`flex-1 min-w-[160px] flex items-center gap-2 rounded-lg border p-2.5 cursor-pointer ${
                  channelPriority === 'zalo_sms'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 font-semibold'
                    : 'border-[#E2E8F0] bg-white'
                }`}
              >
                <input
                  type="radio"
                  checked={channelPriority === 'zalo_sms'}
                  onChange={() => setChannelPriority('zalo_sms')}
                  className="accent-[#1D4ED8]"
                />
                <span>Zalo trước → SMS dự phòng</span>
              </label>

              <label
                className={`flex-1 min-w-[160px] flex items-center gap-2 rounded-lg border p-2.5 cursor-pointer ${
                  channelPriority === 'zalo_only'
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 font-semibold'
                    : 'border-[#E2E8F0] bg-white'
                }`}
              >
                <input
                  type="radio"
                  checked={channelPriority === 'zalo_only'}
                  onChange={() => setChannelPriority('zalo_only')}
                  className="accent-[#1D4ED8]"
                />
                <span>Chỉ Zalo OA/ZNS</span>
              </label>
            </div>
          </div>

          <div className="saas-card p-4 sm:p-5 xl:col-span-5 flex flex-col justify-between space-y-3">
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-[#0F172A]">Mẫu tin nhắn nhắc học phí</h3>
              <textarea
                rows={5}
                value={templateDraft}
                onChange={(e) => setTemplateDraft(e.target.value)}
                className="saas-input w-full p-3 text-xs leading-relaxed"
              />
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#334155] leading-relaxed">
                <div className="text-[10px] font-bold uppercase text-[#64748B] mb-1">Xem trước</div>
                {previewText}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                updateClubSettings({ ...clubSettings, reminderTemplate: templateDraft })
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E40AF]"
            >
              <Save className="h-4 w-4" />
              Lưu mẫu tin nhắn
            </button>
          </div>
        </div>
      )}

      {/* Nhật ký gửi tin nhắc */}
      <div className="saas-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2 text-xs">
            <BellRing className="h-4 w-4 text-[#1D4ED8]" />
            <span className="font-bold text-[#0F172A]">
              Nhật ký nhắc ({reminderLogs.length})
            </span>
            <span className="text-[#64748B]">• Chi phí: {formatVnd(totalCost)}</span>
          </div>
        </div>

        {logState === 'loading' ? (
          <TableSkeleton rows={5} cols={6} />
        ) : logState === 'empty' || reminderLogs.length === 0 ? (
          <EmptyState
            title="Chưa có nhật ký tin nhắc"
            description="Lịch sử gửi Zalo/SMS sẽ tự động ghi nhận tại đây."
            actionLabel="Hiện lại dữ liệu"
            onAction={() => setLogState('data')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                  <th className="px-4 py-2.5">Thời gian</th>
                  <th className="px-3 py-2.5">Võ sinh</th>
                  <th className="px-3 py-2.5">Kênh</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-3 py-2.5 text-right">Phí tin</th>
                  <th className="px-4 py-2.5">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {reminderLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-2.5 tabular-nums text-[#475569] whitespace-nowrap">
                      {log.timestamp}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[#0F172A]">{log.studentName}</div>
                      <div className="text-[11px] text-[#64748B] tabular-nums">
                        {log.parentPhone}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                          log.channel === 'Zalo cá nhân (0đ)'
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : log.channel === 'Zalo ZNS'
                            ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'bg-[#FEF3C7] text-[#B45309]'
                        }`}
                      >
                        {log.channel}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {log.status === 'Đã xem' || log.status === 'Đã gửi' ? (
                        <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> {log.status}
                        </span>
                      ) : log.status === 'Thất bại' ? (
                        <span className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold">
                          <XCircle className="h-3.5 w-3.5" /> {log.status}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#0F766E] font-semibold">
                          <PauseCircle className="h-3.5 w-3.5" /> {log.status}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                      {formatVnd(log.costVnd)}
                    </td>
                    <td className="px-4 py-2.5 text-[#475569]">{log.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
