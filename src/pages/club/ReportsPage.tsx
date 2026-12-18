import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { BellRing, FileText, Send } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { MONTHLY_REVENUE_CHART_DATA, CURRENT_MONTH_LABEL } from '../../data/mockData';
import { BeltBadge, FeeStatusBadge } from '../../components/ui/Badges';
import { formatVnd, getInvoiceTotal } from '../../utils/format';

export const ReportsPage: React.FC = () => {
  const {
    students,
    classes,
    beltRanks,
    invoices,
    sendImmediateReminder,
    showToast,
  } = useAppState();

  const [previewStudentId, setPreviewStudentId] = useState(students[0]?.id ?? 'vs-01');

  const classStats = classes.map((cls) => {
    const classStudents = students.filter((s) => s.classId === cls.id);
    const totalPresent = classStudents.reduce((s, st) => s + st.sessionsThisMonth, 0);
    const totalPossible = classStudents.reduce(
      (s, st) => s + st.sessionsThisMonth + st.absencesThisMonth,
      0
    );
    const rate = totalPossible > 0 ? Math.round((totalPresent / totalPossible) * 100) : 0;
    return {
      cls,
      studentCount: classStudents.length,
      rate,
    };
  });

  const unpaidInvoices = invoices.filter(
    (i) => i.month === CURRENT_MONTH_LABEL && i.status !== 'paid'
  );

  const previewStudent =
    students.find((s) => s.id === previewStudentId) ?? students[0];
  const previewClass = classes.find((c) => c.id === previewStudent?.classId);
  const previewBelt = beltRanks.find((b) => b.id === previewStudent?.beltId);
  const nextBelt = beltRanks.find((b) => b.order === (previewBelt?.order ?? 1) + 1);

  return (
    <div className="space-y-6">
      {/* Row 1: Revenue Chart + Attendance Rate by Class */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="saas-card p-5 xl:col-span-7">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Báo cáo doanh thu học phí theo tháng (6 tháng)
          </h2>
          <p className="text-xs text-[#64748B] mb-4">
            Thống kê tổng học phí cố định + khoản thu phụ (thi lên đai, võ phục) — Dữ liệu mẫu
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MONTHLY_REVENUE_CHART_DATA}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  tickFormatter={(v) => `${Math.round(v / 1000000)}tr`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  width={40}
                />
                <Tooltip
                  formatter={(v: number) => [formatVnd(v), 'Số tiền']}
                  contentStyle={{ borderRadius: 10, fontSize: 12 }}
                />
                <Bar dataKey="collected" name="Đã thu" fill="#1D4ED8" radius={[5, 5, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="saas-card p-5 xl:col-span-5">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Tỉ lệ chuyên cần tháng {CURRENT_MONTH_LABEL} theo lớp
          </h2>
          <p className="text-xs text-[#64748B] mb-4">
            Theo dõi mức độ đi tập đều của từng lớp để HLV kịp thời động viên
          </p>
          <div className="space-y-4">
            {classStats.map(({ cls, studentCount, rate }) => (
              <div key={cls.id}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <div>
                    <span className="font-semibold text-[#0F172A]">{cls.name}</span>
                    <span className="ml-1.5 text-[11px] text-[#64748B]">
                      ({studentCount} võ sinh)
                    </span>
                  </div>
                  <span className="font-bold text-[#15803D] tabular-nums">{rate}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#16A34A]"
                    style={{ width: `${rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Unpaid Debt List + Monthly Progress Report Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="saas-card xl:col-span-6 overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0]">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Danh sách nợ phí tháng {CURRENT_MONTH_LABEL} ({unpaidInvoices.length} võ sinh)
            </h3>
            <p className="text-xs text-[#64748B]">
              Các phiếu chưa đóng hoặc đã quá hạn ngày 10/{CURRENT_MONTH_LABEL}
            </p>
          </div>
          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr className="text-[11px] font-semibold uppercase text-[#64748B]">
                  <th className="px-4 py-2.5">Võ sinh</th>
                  <th className="px-3 py-2.5 text-right">Còn nợ</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5 text-right">Nhắc</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {unpaidInvoices.map((inv) => {
                  const st = students.find((s) => s.id === inv.studentId);
                  if (!st) return null;
                  return (
                    <tr key={inv.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#0F172A]">{st.fullName}</div>
                        <div className="text-[11px] text-[#64748B]">{st.parentPhone}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums text-[#0F172A]">
                        {formatVnd(getInvoiceTotal(inv.items))}
                      </td>
                      <td className="px-3 py-2.5">
                        <FeeStatusBadge status={inv.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => sendImmediateReminder(st.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                        >
                          <BellRing className="h-3 w-3" /> Nhắc
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Xem trước Báo cáo tiến bộ tháng gửi phụ huynh */}
        <div className="saas-card p-5 xl:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#1D4ED8]" />
              <h3 className="text-sm font-bold text-[#0F172A]">
                Xem trước: Báo cáo tiến bộ tháng gửi phụ huynh
              </h3>
            </div>
            <select
              value={previewStudent?.id ?? ''}
              onChange={(e) => setPreviewStudentId(e.target.value)}
              className="saas-input px-2.5 py-1.5 text-xs"
            >
              {students.slice(0, 15).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.code})
                </option>
              ))}
            </select>
          </div>

          {previewStudent && (
            <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div>
                  <div className="text-[11px] font-semibold text-[#1D4ED8] uppercase">
                    Phiếu nhận xét tháng {CURRENT_MONTH_LABEL} — CLB Karate [Mẫu]
                  </div>
                  <div className="text-base font-bold text-[#0F172A] mt-0.5">
                    Võ sinh: {previewStudent.fullName}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    {previewClass?.name} • Phụ huynh: {previewStudent.parentName}
                  </div>
                </div>
                {previewBelt && (
                  <BeltBadge name={previewBelt.name} colorKey={previewBelt.colorKey} />
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-white border border-[#E2E8F0] p-2.5">
                  <div className="text-[10px] text-[#64748B]">Chuyên cần tháng</div>
                  <div className="text-sm font-bold text-[#15803D] tabular-nums mt-0.5">
                    {previewStudent.sessionsThisMonth} buổi có mặt
                  </div>
                </div>
                <div className="rounded-lg bg-white border border-[#E2E8F0] p-2.5">
                  <div className="text-[10px] text-[#64748B]">Số buổi vắng</div>
                  <div className="text-sm font-bold text-[#B45309] tabular-nums mt-0.5">
                    {previewStudent.absencesThisMonth} buổi
                  </div>
                </div>
                <div className="rounded-lg bg-white border border-[#E2E8F0] p-2.5">
                  <div className="text-[10px] text-[#64748B]">Tích lũy lên đai</div>
                  <div className="text-sm font-bold text-[#1D4ED8] tabular-nums mt-0.5">
                    {previewStudent.totalSessionsInBelt} buổi
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-white border border-[#E2E8F0] p-3 leading-relaxed text-[#334155]">
                <div className="font-bold text-[#0F172A] mb-1">Nhận xét của HLV đứng lớp:</div>
                Võ sinh {previewStudent.fullName} giữ thái độ tập luyện nghiêm túc, chào lễ đúng nghi thức Karate,
                tấn pháp cơ bản chắc chắn hơn so với tháng trước.{' '}
                {nextBelt
                  ? `Nếu duy trì đều đặn 3 buổi/tuần, con sẽ đủ điều kiện dự thi lên ${nextBelt.name}.`
                  : 'Con đang duy trì phong độ rất tốt ở nhóm Đai Đen.'}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      `Đã gửi báo cáo tiến bộ tháng ${CURRENT_MONTH_LABEL} tới Link phụ huynh của ${previewStudent.fullName}.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <Send className="h-3.5 w-3.5" />
                  Gửi báo cáo này tới Link phụ huynh
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
