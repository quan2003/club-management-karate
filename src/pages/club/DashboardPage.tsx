import React, { useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  Wallet,
  AlertCircle,
  Calendar,
  Clock,
  ArrowRight,
  BellRing,
  AlertTriangle,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useAppState } from '../../context/AppStateContext';
import { CURRENT_MONTH_LABEL, TODAY_DATE_STR } from '../../data/mockData';
import type { ClubPageId, Student, TuitionInvoice } from '../../types';
import { KpiCard } from '../../components/ui/KpiCard';
import { FeeStatusBadge } from '../../components/ui/Badges';
import { ZaloQuickRemindModal } from '../../components/ui/ZaloQuickRemindModal';
import { formatVnd, getInvoiceTotal } from '../../utils/format';

interface DashboardPageProps {
  onNavigate: (page: ClubPageId) => void;
  compactPreview?: boolean;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  compactPreview = false,
}) => {
  const {
    students,
    classes,
    sessionSlots,
    coaches,
    invoices,
    attendanceRecords,
  } = useAppState();

  const [remindTarget, setRemindTarget] = useState<{
    student: Student;
    invoice: TuitionInvoice;
  } | null>(null);

  const currentInvoices = invoices.filter((i) => i.month === CURRENT_MONTH_LABEL);
  const paidInvoices = currentInvoices.filter((i) => i.status === 'paid');
  const unpaidInvoices = currentInvoices.filter((i) => i.status !== 'paid');

  const collectedTotal = paidInvoices.reduce(
    (sum, inv) => sum + getInvoiceTotal(inv.items),
    0
  );
  const unpaidTotal = unpaidInvoices.reduce(
    (sum, inv) => sum + getInvoiceTotal(inv.items),
    0
  );

  // Hôm nay (02/12/2026 - Thứ 4) có 2 ca tập: Lớp 1 và Lớp 3
  const revenueChartData = useMemo(() => {
    const byMonth = new Map<string, { month: string; expected: number; collected: number }>();
    for (const inv of invoices) {
      const total = getInvoiceTotal(inv.items);
      const cur = byMonth.get(inv.month) ?? { month: inv.month, expected: 0, collected: 0 };
      cur.expected += total;
      if (inv.status === 'paid') cur.collected += total;
      byMonth.set(inv.month, cur);
    }
    return Array.from(byMonth.values()).slice(-6);
  }, [invoices]);

  const attendanceChartData = useMemo(() => {
    const byDate = new Map<string, { week: string; present: number; total: number }>();
    for (const rec of attendanceRecords) {
      const entries = Object.values(rec.entries || {});
      if (entries.length === 0) continue;
      const cur = byDate.get(rec.date) ?? { week: rec.date, present: 0, total: 0 };
      cur.total += entries.length;
      cur.present += entries.filter((st) => st === 'present').length;
      byDate.set(rec.date, cur);
    }
    return Array.from(byDate.values())
      .slice(-6)
      .map((d) => ({
        week: d.week,
        presentRate: d.total > 0 ? Math.round((d.present / d.total) * 100) : 0,
      }));
  }, [attendanceRecords]);

  const todayRecords = attendanceRecords.filter((r) => r.date === TODAY_DATE_STR);
  const presentToday = todayRecords.reduce(
    (acc, r) =>
      acc + Object.values(r.entries).filter((status) => status === 'present').length,
    0
  );
  const totalScheduledToday = todayRecords.reduce(
    (acc, r) => acc + Object.keys(r.entries).length,
    0
  );

  const atRiskStudents = students.filter((s) => s.consecutiveAbsences >= 2);

  return (
    <div className="space-y-6">
      {/* Banner nhắc nguyên tắc nghiệp vụ cốt lõi */}
      {!compactPreview && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A]">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
            <span>
              <strong>Kỳ thu tháng {CURRENT_MONTH_LABEL}</strong> • Học phí áp dụng{' '}
              <strong>mức cố định theo tháng của từng lớp</strong> (không tính theo buổi tập). Hôm nay: Thứ 4, {TODAY_DATE_STR}.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tuition')}
            className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
          >
            Xem phiếu học phí <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Tổng võ sinh đang tập"
          value={`${students.length} võ sinh`}
          subtitle={`${classes.length} lớp theo cấp đai • ${coaches.length} HLV`}
          trend="Ổn định"
          trendTone="neutral"
          icon={Users}
          iconBg="bg-[#EFF6FF]"
          iconColor="text-[#1D4ED8]"
          onClick={() => onNavigate('students')}
        />
        <KpiCard
          title="Võ sinh có mặt hôm nay"
          value={`${presentToday}/${totalScheduledToday}`}
          subtitle={sessionSlots.length > 0 ? `${sessionSlots.length} ca tập / tuần` : "Chưa có ca tập"}
          trend={`${Math.round((presentToday / Math.max(1, totalScheduledToday)) * 100)}% chuyên cần`}
          trendTone="positive"
          icon={UserCheck}
          iconBg="bg-[#DCFCE7]"
          iconColor="text-[#15803D]"
          onClick={() => onNavigate('attendance')}
        />
        <KpiCard
          title={`Học phí đã thu T${CURRENT_MONTH_LABEL.slice(0, 2)}`}
          value={formatVnd(collectedTotal)}
          subtitle={`${paidInvoices.length}/${currentInvoices.length} phiếu đã hoàn tất`}
          trend={`${Math.round((paidInvoices.length / Math.max(1, currentInvoices.length)) * 100)}% đã thu`}
          trendTone="positive"
          icon={Wallet}
          iconBg="bg-[#ECFDF5]"
          iconColor="text-[#059669]"
          onClick={() => onNavigate('tuition')}
        />
        <KpiCard
          title="Chưa đóng học phí"
          value={formatVnd(unpaidTotal)}
          subtitle={`${unpaidInvoices.length} võ sinh chưa đóng / quá hạn`}
          trend="Tự nhắc Zalo"
          trendTone="warning"
          icon={AlertCircle}
          iconBg="bg-[#FEF3C7]"
          iconColor="text-[#D97706]"
          onClick={() => onNavigate('reminders')}
        />
      </div>

      {/* Charts Row: Revenue 6 months + Weekly Attendance */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Biểu đồ cột doanh thu học phí 6 tháng */}
        <div className="saas-card p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Doanh thu học phí 6 tháng gần nhất
              </h2>
              <p className="text-xs text-[#64748B]">
                Tổng hợp từ các phiếu học phí thực tế của CLB theo từng tháng
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-[#64748B]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#1D4ED8]" /> Đã thu
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#CBD5E1]" /> Phải thu
              </span>
            </div>
          </div>

          {revenueChartData.length === 0 ? (
            <div className="h-64 w-full flex items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              Chưa có dữ liệu thu học phí thực tế.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={revenueChartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                barGap={4}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${Math.round(v / 1000000)}tr`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={38}
                />
                <Tooltip
                  formatter={(value: number, name: string) => [
                    formatVnd(value),
                    name === 'collected' ? 'Đã thu' : 'Tổng phải thu',
                  ]}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="expected" fill="#E2E8F0" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="collected" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Biểu đồ chuyên cần theo tuần */}
        <div className="saas-card p-5 xl:col-span-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Tỉ lệ chuyên cần theo tuần
              </h2>
              <p className="text-xs text-[#64748B]">
                Dùng để theo dõi tập luyện & xét thi lên đai (không liên quan tiền)
              </p>
            </div>
          </div>

          {attendanceChartData.length === 0 ? (
            <div className="h-64 w-full flex items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
              Chưa có dữ liệu điểm danh thực tế.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={attendanceChartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="week"
                  tickFormatter={(v: string) => v.split(' (')[0]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={36}
                />
                <Tooltip
                  formatter={(value: number) => [`${value}%`, 'Tỉ lệ có mặt']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="presentRate" fill="#16A34A" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: Unpaid List + Today Schedule + Drop-out Risk Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Danh sách Chưa đóng học phí */}
        <div className="saas-card xl:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Danh sách chưa đóng học phí tháng {CURRENT_MONTH_LABEL}
              </h2>
              <p className="text-xs text-[#64748B]">
                Bấm &ldquo;Nhắc ngay&rdquo; để gửi tin Zalo kèm Link phụ huynh & VietQR
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tuition')}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
            >
              Xem tất cả ({unpaidInvoices.length})
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                  <th className="px-5 py-3">Võ sinh</th>
                  <th className="px-4 py-3">Lớp</th>
                  <th className="px-4 py-3 text-right">Số tiền</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-xs">
                {unpaidInvoices.slice(0, 6).map((inv) => {
                  const st = students.find((s) => s.id === inv.studentId);
                  const cls = classes.find((c) => c.id === inv.classId);
                  if (!st || !cls) return null;
                  const total = getInvoiceTotal(inv.items);
                  return (
                    <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3">
                        <div className="font-semibold text-[#0F172A]">{st.fullName}</div>
                        <div className="text-[11px] text-[#64748B]">
                          PH: {st.parentName} • {st.parentPhone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#475569]">{cls.name}</td>
                      <td className="px-4 py-3 text-right font-bold text-[#0F172A] tabular-nums">
                        {formatVnd(total)}
                      </td>
                      <td className="px-4 py-3">
                        <FeeStatusBadge status={inv.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setRemindTarget({ student: st, invoice: inv })}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                        >
                          <BellRing className="h-3 w-3" />
                          Nhắc Zalo (0đ)
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {unpaidInvoices.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-xs text-[#64748B]">
                      Tất cả võ sinh đã hoàn tất học phí tháng {CURRENT_MONTH_LABEL}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right column: Today's Sessions + Absence Risk Alert */}
        <div className="xl:col-span-5 space-y-5">
          {/* Lịch ca tập hôm nay */}
          <div className="saas-card p-5">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#1D4ED8]" />
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Lịch ca tập hôm nay (Thứ 4)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('classes')}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                Lịch tuần
              </button>
            </div>

            <div className="space-y-3">
              {todayRecords.map((rec) => {
                const cls = classes.find((c) => c.id === rec.classId);
                const coach = coaches.find((h) => h.id === rec.coachId);
                const present = Object.values(rec.entries).filter((v) => v === 'present').length;
                const total = Object.keys(rec.entries).length;
                if (!cls) return null;
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-[#1D4ED8] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                          {rec.sessionTime}
                        </span>
                        <span className="text-[11px] font-medium text-[#64748B]">
                          {cls.court}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-[#0F172A] truncate">
                        {cls.name}
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        {coach?.name} • Có mặt: <strong>{present}/{total}</strong> võ sinh
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('attendance')}
                      className="shrink-0 rounded-lg bg-white border border-[#CBD5E1] px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
                    >
                      Điểm danh
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cảnh báo võ sinh vắng 2-3 buổi liên tiếp */}
          <div className="saas-card border-[#FECACA] bg-white p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#DC2626]">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Cảnh báo nguy cơ bỏ tập
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    Võ sinh vắng 2–3 buổi liên tiếp gần đây
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-xs font-bold text-[#B91C1C]">
                {atRiskStudents.length} võ sinh
              </span>
            </div>

            <div className="space-y-2.5">
              {atRiskStudents.map((st) => {
                const cls = classes.find((c) => c.id === st.classId);
                return (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#FEE2E2] bg-[#FEF2F2]/60 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#0F172A] truncate">
                        {st.fullName}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate">
                        {cls?.name} • PH: {st.parentPhone}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                      Vắng {st.consecutiveAbsences} buổi liền
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <ZaloQuickRemindModal
        open={!!remindTarget}
        onClose={() => setRemindTarget(null)}
        student={remindTarget?.student ?? null}
        invoice={remindTarget?.invoice ?? null}
      />
    </div>
  );
};
