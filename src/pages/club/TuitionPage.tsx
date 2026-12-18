import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Search,
  Eye,
  CheckCircle2,
  Plus,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  MessageCircle,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { FeeStatus, InvoiceLineItem, TuitionInvoice } from '../../types';
import { FeeStatusBadge } from '../../components/ui/Badges';
import { Modal } from '../../components/ui/Modal';
import { VietQRPlaceholder } from '../../components/ui/VietQRPlaceholder';
import { ZaloQuickRemindModal } from '../../components/ui/ZaloQuickRemindModal';
import {
  EmptyState,
  TableSkeleton,
} from '../../components/ui/TableStates';
import { formatVnd, getInvoiceTotal } from '../../utils/format';

const PAGE_SIZE = 10;

export const TuitionPage: React.FC = () => {
  const {
    invoices,
    students,
    classes,
    clubSettings,
    markInvoicePaid,
    simulateBankWebhook,
    addExtraFeeToInvoice,
    generateMonthlyInvoices,
    showToast,
  } = useAppState();

  const [monthFilter, setMonthFilter] = useState('12/2026');
  const [statusFilter, setStatusFilter] = useState<'all' | FeeStatus>('all');
  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [tableState, setTableState] = useState<'data' | 'loading' | 'empty'>('data');
  const [page, setPage] = useState(1);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [zaloRemindOpen, setZaloRemindOpen] = useState(false);
  const [addingExtra, setAddingExtra] = useState(false);
  const [extraLabel, setExtraLabel] = useState('Võ phục Karate cotton');
  const [extraCategory, setExtraCategory] =
    useState<InvoiceLineItem['category']>('uniform');
  const [extraAmount, setExtraAmount] = useState('320000');

  const availableMonths = useMemo(() => {
    const set = new Set(invoices.map((i) => i.month));
    set.add('12/2026');
    return Array.from(set).sort().reverse();
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (inv.month !== monthFilter) return false;
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (classFilter !== 'all' && inv.classId !== classFilter) return false;
      if (q) {
        const st = students.find((s) => s.id === inv.studentId);
        const hay = `${inv.invoiceCode} ${st?.fullName ?? ''} ${st?.parentPhone ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [invoices, monthFilter, statusFilter, classFilter, search, students]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedInvoice: TuitionInvoice | undefined = invoices.find(
    (i) => i.id === selectedInvoiceId
  );
  const selectedStudent = selectedInvoice
    ? students.find((s) => s.id === selectedInvoice.studentId)
    : undefined;
  const selectedClass = selectedInvoice
    ? classes.find((c) => c.id === selectedInvoice.classId)
    : undefined;

  const summary = useMemo(() => {
    const monthInvs = invoices.filter((i) => i.month === monthFilter);
    const total = monthInvs.reduce((s, inv) => s + getInvoiceTotal(inv.items), 0);
    const collected = monthInvs
      .filter((i) => i.status === 'paid')
      .reduce((s, inv) => s + getInvoiceTotal(inv.items), 0);
    return {
      count: monthInvs.length,
      paidCount: monthInvs.filter((i) => i.status === 'paid').length,
      total,
      collected,
      remaining: total - collected,
    };
  }, [invoices, monthFilter]);

  const handleGenerateBulk = async () => {
    const targetMonth = monthFilter === '12/2026' ? '01/2027' : monthFilter;
    const created = await generateMonthlyInvoices(targetMonth);
    if (created > 0) {
      setMonthFilter(targetMonth);
      setPage(1);
    }
  };

  const handleAddExtra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    const amt = Number(extraAmount);
    if (!extraLabel.trim() || Number.isNaN(amt) || amt <= 0) return;
    addExtraFeeToInvoice(selectedInvoice.id, {
      label: extraLabel.trim(),
      category: extraCategory,
      amount: amt,
    });
    setAddingExtra(false);
  };

  return (
    <div className="space-y-5">
      {/* Top Rule & Summary Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="saas-card p-4">
          <div className="text-[11px] font-semibold uppercase text-[#64748B]">
            Tổng phải thu tháng {monthFilter}
          </div>
          <div className="mt-1.5 text-xl font-bold text-[#0F172A] tabular-nums">
            {formatVnd(summary.total)}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            {summary.count} phiếu (Học phí cố định + khoản phụ tách dòng)
          </div>
        </div>
        <div className="saas-card p-4">
          <div className="text-[11px] font-semibold uppercase text-[#64748B]">
            Đã thu ({summary.paidCount}/{summary.count} phiếu)
          </div>
          <div className="mt-1.5 text-xl font-bold text-[#15803D] tabular-nums">
            {formatVnd(summary.collected)}
          </div>
          <div className="mt-1 text-[11px] text-[#15803D]">
            Tự động dừng nhắc phí ngay khi xác nhận đóng
          </div>
        </div>
        <div className="saas-card p-4">
          <div className="text-[11px] font-semibold uppercase text-[#64748B]">
            Còn chưa thu
          </div>
          <div className="mt-1.5 text-xl font-bold text-[#B45309] tabular-nums">
            {formatVnd(summary.remaining)}
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">
            Không trừ/cộng tiền theo số buổi nghỉ
          </div>
        </div>
      </div>

      {/* Filters + Bulk Generate Action */}
      <div className="saas-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <select
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setPage(1);
              }}
              className="saas-input px-3 py-2 text-xs font-semibold"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  Tháng {m}
                </option>
              ))}
            </select>

            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm mã phiếu, tên võ sinh..."
                className="saas-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setPage(1);
              }}
              className="saas-input px-3 py-2 text-xs"
            >
              <option value="all">Tất cả lớp</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | FeeStatus);
                setPage(1);
              }}
              className="saas-input px-3 py-2 text-xs"
            >
              <option value="all">Mọi trạng thái</option>
              <option value="paid">Đã đóng</option>
              <option value="unpaid">Chưa đóng</option>
              <option value="overdue">Quá hạn</option>
            </select>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleGenerateBulk}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Tạo phiếu phí tháng này
            </button>
          </div>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="saas-card overflow-hidden">
        {tableState === 'loading' ? (
          <TableSkeleton rows={8} cols={7} />
        ) : tableState === 'empty' || paginated.length === 0 ? (
          <EmptyState
            title={`Chưa có phiếu học phí nào cho tháng ${monthFilter}`}
            description="Bấm nút 'Tạo phiếu phí tháng này' để hệ thống tự sinh hàng loạt phiếu theo đúng mức học phí cố định của từng lớp."
            actionLabel="Tạo phiếu phí hàng loạt"
            onAction={() => {
              setTableState('data');
              handleGenerateBulk();
            }}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                    <th className="px-5 py-3">Mã phiếu & Võ sinh</th>
                    <th className="px-4 py-3">Lớp</th>
                    <th className="px-4 py-3 text-right">Học phí cố định</th>
                    <th className="px-4 py-3 text-right">Khoản phụ</th>
                    <th className="px-4 py-3 text-right">Tổng cộng</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3">Ngày đóng</th>
                    <th className="px-5 py-3 text-right">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {paginated.map((inv) => {
                    const st = students.find((s) => s.id === inv.studentId);
                    const cls = classes.find((c) => c.id === inv.classId);
                    const fixedAmount =
                      inv.items.find((i) => i.category === 'fixed_tuition')?.amount ?? 0;
                    const extraTotal = inv.items
                      .filter((i) => i.category !== 'fixed_tuition')
                      .reduce((s, i) => s + i.amount, 0);
                    const total = fixedAmount + extraTotal;

                    return (
                      <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3">
                          <div className="font-semibold text-[#0F172A]">
                            {st?.fullName}
                          </div>
                          <div className="text-[11px] text-[#64748B] font-mono">
                            {inv.invoiceCode}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#475569]">{cls?.name}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#334155]">
                          {formatVnd(fixedAmount)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {extraTotal > 0 ? (
                            <span className="font-semibold text-[#1D4ED8]">
                              +{formatVnd(extraTotal)}
                            </span>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#0F172A] tabular-nums">
                          {formatVnd(total)}
                        </td>
                        <td className="px-4 py-3">
                          <FeeStatusBadge status={inv.status} />
                        </td>
                        <td className="px-4 py-3 text-[#475569] tabular-nums">
                          {inv.paidDate ?? '—'}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedInvoiceId(inv.id);
                              setAddingExtra(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Xem phiếu
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] px-5 py-3 text-xs text-[#64748B]">
              <span>
                Hiển thị {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} / {filtered.length} phiếu
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Trước
                </button>
                <span className="px-2 font-semibold text-[#0F172A] tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 disabled:opacity-40"
                >
                  Sau <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal Chi tiết phiếu học phí + VietQR + Ghi nhận đã đóng */}
      <Modal
        open={!!selectedInvoice}
        onClose={() => setSelectedInvoiceId(null)}
        title={`Chi tiết phiếu học phí ${selectedInvoice?.invoiceCode ?? ''}`}
        subtitle={`Tháng ${selectedInvoice?.month ?? ''} • Hạn đóng: ${selectedInvoice?.dueDate ?? ''}`}
        maxWidthClass="max-w-2xl"
        footer={
          selectedInvoice && selectedInvoice.status !== 'paid' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <button
                type="button"
                onClick={() => simulateBankWebhook(selectedInvoice.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
              >
                <ShieldCheck className="h-4 w-4" />
                Giả lập Webhook ngân hàng báo tiền về
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => markInvoicePaid(selectedInvoice.id, 'Tiền mặt')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#16A34A] bg-white px-3.5 py-2 text-xs font-semibold text-[#15803D] hover:bg-[#DCFCE7]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Đã đóng (Tiền mặt)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    markInvoicePaid(selectedInvoice.id, 'Chuyển khoản VietQR')
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Đã đóng (Chuyển khoản)
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSelectedInvoiceId(null)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Đóng
            </button>
          )
        }
      >
        {selectedInvoice && selectedStudent && selectedClass && (
          <div className="space-y-4 text-xs">
            {/* Header Info */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
              <div>
                <div className="text-sm font-bold text-[#0F172A]">
                  {selectedStudent.fullName} ({selectedStudent.code})
                </div>
                <div className="text-[#64748B] mt-0.5">
                  {selectedClass.name} • Phụ huynh: {selectedStudent.parentName} ({selectedStudent.parentPhone})
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selectedInvoice.status !== 'paid' && (
                  <button
                    type="button"
                    onClick={() => setZaloRemindOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#1E40AF]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Copy &amp; Nhắc Zalo (0đ)
                  </button>
                )}
                <FeeStatusBadge status={selectedInvoice.status} />
              </div>
            </div>

            {selectedInvoice.status === 'paid' && (
              <div className="flex items-center gap-2 rounded-xl border border-[#86EFAC] bg-[#DCFCE7]/60 px-3.5 py-2.5 text-[#166534]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  Đã thanh toán ngày <strong>{selectedInvoice.paidDate}</strong> qua{' '}
                  <strong>{selectedInvoice.paymentMethod}</strong>. Hệ thống đã tự động dừng nhắc phí.
                </span>
              </div>
            )}

            {/* Các dòng tiền tách rõ */}
            <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
              <div className="flex items-center justify-between bg-[#F8FAFC] px-4 py-2.5 border-b border-[#E2E8F0]">
                <span className="font-bold text-[#0F172A]">Chi tiết các khoản thu</span>
                {selectedInvoice.status !== 'paid' && (
                  <button
                    type="button"
                    onClick={() => setAddingExtra((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Cộng khoản phụ
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#F1F5F9]">
                {selectedInvoice.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <div className="font-medium text-[#0F172A]">{item.label}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {item.category === 'fixed_tuition'
                          ? 'Học phí cố định theo tháng của lớp (không phụ thuộc số buổi tập)'
                          : 'Khoản thu phụ cộng thêm trong tháng'}
                      </div>
                    </div>
                    <span className="font-bold text-[#0F172A] tabular-nums">
                      {formatVnd(item.amount)}
                    </span>
                  </div>
                ))}
              </div>

              {addingExtra && (
                <form
                  onSubmit={handleAddExtra}
                  className="border-t border-[#E2E8F0] bg-[#EFF6FF]/60 p-3.5 space-y-2.5"
                >
                  <div className="font-semibold text-[#1E40AF]">
                    Thêm khoản phụ vào phiếu tháng {selectedInvoice.month}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={extraCategory}
                      onChange={(e) => {
                        const val = e.target.value as InvoiceLineItem['category'];
                        setExtraCategory(val);
                        if (val === 'belt_exam') {
                          setExtraLabel('Phí thi lên đai');
                          setExtraAmount('250000');
                        } else if (val === 'uniform') {
                          setExtraLabel('Võ phục Karate cotton');
                          setExtraAmount('320000');
                        } else if (val === 'tournament') {
                          setExtraLabel('Phí tham dự giải đấu');
                          setExtraAmount('200000');
                        }
                      }}
                      className="saas-input px-2.5 py-1.5"
                    >
                      <option value="belt_exam">Phí thi lên đai</option>
                      <option value="uniform">Võ phục</option>
                      <option value="tournament">Phí giải đấu</option>
                      <option value="other">Khoản phụ khác</option>
                    </select>
                    <input
                      type="text"
                      value={extraLabel}
                      onChange={(e) => setExtraLabel(e.target.value)}
                      placeholder="Tên khoản thu phụ"
                      className="saas-input px-2.5 py-1.5"
                    />
                    <input
                      type="number"
                      value={extraAmount}
                      onChange={(e) => setExtraAmount(e.target.value)}
                      placeholder="Số tiền (VND)"
                      className="saas-input px-2.5 py-1.5"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddingExtra(false)}
                      className="rounded-md px-2.5 py-1 text-[#475569] hover:bg-white"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-[#1D4ED8] px-3 py-1 font-semibold text-white"
                    >
                      Thêm dòng này
                    </button>
                  </div>
                </form>
              )}

              <div className="flex items-center justify-between bg-[#F8FAFC] px-4 py-3 border-t border-[#E2E8F0]">
                <span className="font-bold text-[#0F172A] uppercase text-[11px]">
                  Tổng số tiền cần đóng
                </span>
                <span className="text-base font-extrabold text-[#1D4ED8] tabular-nums">
                  {formatVnd(getInvoiceTotal(selectedInvoice.items))}
                </span>
              </div>
            </div>

            {/* VietQR Placeholder */}
            <VietQRPlaceholder
              bankBin={clubSettings.bankBin}
              bankName={clubSettings.bankName}
              accountNumber={clubSettings.bankAccountNumber}
              accountHolder={clubSettings.bankAccountHolder}
              amount={getInvoiceTotal(selectedInvoice.items)}
              transferNote={`HP ${selectedInvoice.month.replace('/', '')} ${selectedStudent.code}`}
              onCopy={(text) => {
                navigator.clipboard?.writeText(text);
                showToast(`Đã sao chép nội dung chuyển khoản: ${text}`, 'info');
              }}
            />
          </div>
        )}
      </Modal>

      <ZaloQuickRemindModal
        open={zaloRemindOpen}
        onClose={() => setZaloRemindOpen(false)}
        student={selectedStudent ?? null}
        invoice={selectedInvoice ?? null}
      />
    </div>
  );
};
