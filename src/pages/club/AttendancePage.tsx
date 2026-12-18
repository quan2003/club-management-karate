import React, { useState } from 'react';
import {
  Check,
  Clock,
  XCircle,
  CheckCircle2,
  History,
  ClipboardCheck,
  Info,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { AttendanceStatus } from '../../types';
import { BeltBadge } from '../../components/ui/Badges';
import {
  EmptyState,
  TableSkeleton,
} from '../../components/ui/TableStates';
import { getInitials } from '../../utils/format';

interface AttendancePageProps {
  compactMobile?: boolean;
}

export const AttendancePage: React.FC<AttendancePageProps> = ({
  compactMobile = false,
}) => {
  const { attendanceRecords, classes, students, beltRanks, coaches, saveAttendance } =
    useAppState();

  const [mode, setMode] = useState<'take' | 'history'>('take');
  const [selectedRecordId, setSelectedRecordId] = useState(
    attendanceRecords[0]?.id ?? ''
  );
  const [historyState, setHistoryState] = useState<'data' | 'loading' | 'empty'>('data');
  const [historyClassFilter, setHistoryClassFilter] = useState('all');

  const currentRecord =
    attendanceRecords.find((r) => r.id === selectedRecordId) ?? attendanceRecords[0];

  const [draftEntries, setDraftEntries] = useState<Record<string, Record<string, AttendanceStatus>>>({});

  const entries: Record<string, AttendanceStatus> = currentRecord
    ? draftEntries[currentRecord.id] ?? currentRecord.entries
    : {};

  const classStudents = currentRecord
    ? students.filter((s) => s.classId === currentRecord.classId)
    : [];

  const presentCount = classStudents.filter((s) => entries[s.id] === 'present').length;
  const excusedCount = classStudents.filter((s) => entries[s.id] === 'excused').length;
  const unexcusedCount = classStudents.filter((s) => entries[s.id] === 'unexcused').length;

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    if (!currentRecord) return;
    setDraftEntries((prev) => ({
      ...prev,
      [currentRecord.id]: {
        ...(prev[currentRecord.id] ?? currentRecord.entries),
        [studentId]: status,
      },
    }));
  };

  const handleComplete = () => {
    if (!currentRecord) return;
    saveAttendance(currentRecord.id, entries, true);
  };

  const filteredHistory = attendanceRecords.filter(
    (r) => historyClassFilter === 'all' || r.classId === historyClassFilter
  );

  return (
    <div className="space-y-5">
      {/* Mode tabs */}
      {!compactMobile && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1">
            <button
              type="button"
              onClick={() => setMode('take')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                mode === 'take'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              Điểm danh
            </button>
            <button
              type="button"
              onClick={() => setMode('history')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                mode === 'history'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <History className="h-4 w-4" />
              Lịch sử ({attendanceRecords.length})
            </button>
          </div>
        </div>
      )}

      {mode === 'take' && currentRecord ? (
        <div className={compactMobile ? 'space-y-3' : 'max-w-2xl mx-auto space-y-4'}>
          {/* Chọn ca tập */}
          <div className="saas-card p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#0F172A]">Chọn ca tập điểm danh</label>
              {currentRecord.completed && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Đã hoàn tất điểm danh
                </span>
              )}
            </div>
            <select
              value={currentRecord.id}
              onChange={(e) => setSelectedRecordId(e.target.value)}
              className="saas-input w-full px-3 py-2.5 text-xs font-medium"
            >
              {attendanceRecords.map((r) => {
                const cls = classes.find((c) => c.id === r.classId);
                return (
                  <option key={r.id} value={r.id}>
                    {r.date} • {r.sessionTime} — {cls?.name} {r.completed ? '(Đã chốt)' : '(Đang mở)'}
                  </option>
                );
              })}
            </select>

            {/* Real-time live headcount counters */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-xl border border-[#86EFAC] bg-[#DCFCE7]/70 p-2.5 text-center">
                <div className="text-lg font-extrabold text-[#15803D] tabular-nums">
                  {presentCount}
                </div>
                <div className="text-[11px] font-semibold text-[#166534]">Có mặt</div>
              </div>
              <div className="rounded-xl border border-[#FCD34D] bg-[#FEF3C7]/70 p-2.5 text-center">
                <div className="text-lg font-extrabold text-[#B45309] tabular-nums">
                  {excusedCount}
                </div>
                <div className="text-[11px] font-semibold text-[#92400E]">Vắng có phép</div>
              </div>
              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEE2E2]/70 p-2.5 text-center">
                <div className="text-lg font-extrabold text-[#B91C1C] tabular-nums">
                  {unexcusedCount}
                </div>
                <div className="text-[11px] font-semibold text-[#991B1B]">Vắng KP</div>
              </div>
            </div>
          </div>

          {/* Mobile-optimized Quick Tap List */}
          <div className="space-y-2.5">
            {(compactMobile ? classStudents.slice(0, 6) : classStudents).map((st) => {
              const status = entries[st.id] ?? 'present';
              const belt = beltRanks.find((b) => b.id === st.beltId);
              return (
                <div
                  key={st.id}
                  className="saas-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-bold text-[#1D4ED8] border border-[#BFDBFE]">
                      {getInitials(st.fullName)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#0F172A] truncate">
                        {st.fullName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        {belt && <BeltBadge name={belt.name} colorKey={belt.colorKey} />}
                        <span className="text-[11px] text-[#64748B]">{st.code}</span>
                      </div>
                    </div>
                  </div>

                  {/* 3 Large Touch Buttons for 390px Mobile */}
                  <div className="grid grid-cols-3 gap-1.5 sm:w-[276px] shrink-0">
                    <button
                      type="button"
                      onClick={() => setStudentStatus(st.id, 'present')}
                      className={`flex items-center justify-center gap-1 rounded-lg border py-2.5 px-2 text-xs font-semibold transition-colors ${
                        status === 'present'
                          ? 'border-[#16A34A] bg-[#16A34A] text-white'
                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Có mặt
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentStatus(st.id, 'excused')}
                      className={`flex items-center justify-center gap-1 rounded-lg border py-2.5 px-2 text-xs font-semibold transition-colors ${
                        status === 'excused'
                          ? 'border-[#D97706] bg-[#D97706] text-white'
                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      Có phép
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudentStatus(st.id, 'unexcused')}
                      className={`flex items-center justify-center gap-1 rounded-lg border py-2.5 px-2 text-xs font-semibold transition-colors ${
                        status === 'unexcused'
                          ? 'border-[#DC2626] bg-[#DC2626] text-white'
                          : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Vắng KP
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sticky Complete Button */}
          <div className="sticky bottom-3 z-20 rounded-2xl border border-[#CBD5E1] bg-white/95 p-3.5 shadow-lg flex items-center justify-between gap-3">
            <div className="text-xs">
              <div className="font-bold text-[#0F172A] tabular-nums">
                Sĩ số: {presentCount}/{classStudents.length} có mặt
              </div>
              <div className="text-[11px] text-[#64748B]">
                {unexcusedCount > 0
                  ? `Tự báo Zalo cho ${unexcusedCount} phụ huynh vắng không phép`
                  : 'Không có võ sinh vắng không phép'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleComplete}
              className="rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1E40AF] shrink-0"
            >
              Hoàn tất điểm danh
            </button>
          </div>
        </div>
      ) : (
        /* Lịch sử điểm danh */
        <div className="saas-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-bold text-[#0F172A]">Lịch sử điểm danh theo ngày / lớp</h2>
              <select
                value={historyClassFilter}
                onChange={(e) => setHistoryClassFilter(e.target.value)}
                className="saas-input px-3 py-1.5 text-xs"
              >
                <option value="all">Tất cả lớp</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {historyState === 'loading' ? (
            <TableSkeleton rows={5} cols={6} />
          ) : historyState === 'empty' || filteredHistory.length === 0 ? (
            <EmptyState
              title="Chưa có lịch sử điểm danh"
              description="Các buổi điểm danh sau khi HLV hoàn tất sẽ được lưu trữ đầy đủ tại đây để phục vụ xét thi lên đai."
              actionLabel="Điểm danh ca hôm nay"
              onAction={() => {
                setHistoryState('data');
                setMode('take');
              }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                    <th className="px-5 py-3">Ngày</th>
                    <th className="px-4 py-3">Ca tập & Lớp</th>
                    <th className="px-4 py-3">HLV đứng lớp</th>
                    <th className="px-4 py-3 text-center">Có mặt</th>
                    <th className="px-4 py-3 text-center">Vắng CP / KP</th>
                    <th className="px-5 py-3 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredHistory.map((rec) => {
                    const cls = classes.find((c) => c.id === rec.classId);
                    const coach = coaches.find((h) => h.id === rec.coachId);
                    const vals = Object.values(rec.entries);
                    const p = vals.filter((v) => v === 'present').length;
                    const e = vals.filter((v) => v === 'excused').length;
                    const u = vals.filter((v) => v === 'unexcused').length;
                    return (
                      <tr key={rec.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3 font-semibold text-[#0F172A] tabular-nums">
                          {rec.date}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A]">{cls?.name}</div>
                          <div className="text-[11px] text-[#64748B]">{rec.sessionTime}</div>
                        </td>
                        <td className="px-4 py-3 text-[#475569]">{coach?.name}</td>
                        <td className="px-4 py-3 text-center font-bold text-[#15803D] tabular-nums">
                          {p}/{vals.length}
                        </td>
                        <td className="px-4 py-3 text-center tabular-nums">
                          <span className="text-[#B45309] font-semibold">{e} CP</span>
                          <span className="mx-1 text-[#CBD5E1]">/</span>
                          <span className="text-[#B91C1C] font-semibold">{u} KP</span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRecordId(rec.id);
                              setMode('take');
                            }}
                            className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
                          >
                            {rec.completed ? 'Xem lại' : 'Tiếp tục'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
