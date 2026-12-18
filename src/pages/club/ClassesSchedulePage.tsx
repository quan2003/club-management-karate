import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Plus,
  AlertOctagon,
  AlertTriangle,
  Users,
  MapPin,
  User,
  Trash2,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { ClassSessionSlot } from '../../types';
import { Modal } from '../../components/ui/Modal';
import { formatVnd, getDayLabel } from '../../utils/format';

const DAYS: (2 | 3 | 4 | 5 | 6 | 7 | 8)[] = [2, 3, 4, 5, 6, 7, 8];
const TIME_ROWS = [
  { startTime: '08:00', endTime: '09:30', label: '08:00 – 09:30 (Sáng)' },
  { startTime: '17:30', endTime: '19:00', label: '17:30 – 19:00 (Ca 1 chiều)' },
  { startTime: '19:00', endTime: '20:30', label: '19:00 – 20:30 (Ca 2 tối)' },
];
const BASE_COURTS = ['Sân A (Chính)', 'Sân B (Thi đấu)', 'Sân C'];

// Bảng màu nhẹ riêng cho từng HLV để nhìn 1 giây phân biệt ngay ai đứng lớp
const COACH_PALETTES = [
  {
    card: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]',
    dot: 'bg-[#1D4ED8]',
    pill: 'bg-white/80 text-[#1D4ED8] border-[#BFDBFE]',
  },
  {
    card: 'border-emerald-200 bg-emerald-50/80 text-emerald-950',
    dot: 'bg-emerald-600',
    pill: 'bg-white/80 text-emerald-700 border-emerald-200',
  },
  {
    card: 'border-violet-200 bg-violet-50/80 text-violet-950',
    dot: 'bg-violet-600',
    pill: 'bg-white/80 text-violet-700 border-violet-200',
  },
  {
    card: 'border-amber-200 bg-amber-50/80 text-amber-950',
    dot: 'bg-amber-600',
    pill: 'bg-white/80 text-amber-800 border-amber-200',
  },
];

export const ClassesSchedulePage: React.FC = () => {
  const {
    classes,
    coaches,
    students,
    sessionSlots,
    addSessionSlot,
    updateSessionSlot,
    deleteSessionSlot,
  } = useAppState();

  const [coachFilter, setCoachFilter] = useState<string>('all');
  const [courtFilter, setCourtFilter] = useState<string>('all');
  const [mobileDay, setMobileDay] = useState<2 | 3 | 4 | 5 | 6 | 7 | 8>(2);

  // Modal tạo / sửa ca tập
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<ClassSessionSlot | null>(null);
  const [useCustomCourt, setUseCustomCourt] = useState(false);
  const [formSlot, setFormSlot] = useState({
    classId: classes[0]?.id ?? 'cls-1',
    dayOfWeek: 2 as 2 | 3 | 4 | 5 | 6 | 7 | 8,
    timeIndex: 1,
    court: 'Sân A (Chính)',
    customCourt: '',
    coachId: coaches[0]?.id ?? 'hlv-1',
  });

  // Gom toàn bộ danh sách sân hiện có (mặc định + sân mới chủ CLB tự thêm)
  const allCourts = useMemo(() => {
    const set = new Set<string>(BASE_COURTS);
    classes.forEach((c) => c.court && set.add(c.court));
    sessionSlots.forEach((s) => s.court && set.add(s.court));
    return Array.from(set);
  }, [classes, sessionSlots]);

  const coachPaletteMap = useMemo(() => {
    const map: Record<string, (typeof COACH_PALETTES)[number]> = {};
    coaches.forEach((h, idx) => {
      map[h.id] = COACH_PALETTES[idx % COACH_PALETTES.length];
    });
    return map;
  }, [coaches]);

  const visibleSlots = useMemo(() => {
    return sessionSlots.filter((s) => {
      if (coachFilter !== 'all' && s.coachId !== coachFilter) return false;
      if (courtFilter !== 'all' && s.court !== courtFilter) return false;
      return true;
    });
  }, [sessionSlots, coachFilter, courtFilter]);

  const effectiveCourt = (useCustomCourt ? formSlot.customCourt : formSlot.court).trim();

  // Quy tắc chồng ca:
  // 1. CHẶN ĐỎ: Trùng đồng thời Thứ + Giờ + CÙNG HLV + CÙNG SÂN
  // 2. Lưu ý nhẹ (vẫn xếp lịch được): cùng giờ nhưng chỉ trùng Sân (khác HLV) hoặc chỉ trùng HLV (khác sân)
  const { exactConflicts, softNotices } = useMemo(() => {
    const time = TIME_ROWS[formSlot.timeIndex];
    const sameTimeSlots = sessionSlots.filter(
      (s) =>
        s.id !== editingSlot?.id &&
        s.dayOfWeek === formSlot.dayOfWeek &&
        s.startTime === time.startTime
    );

    const exact = sameTimeSlots.filter(
      (s) =>
        s.coachId === formSlot.coachId &&
        s.court.trim().toLowerCase() === effectiveCourt.toLowerCase()
    );

    const soft = sameTimeSlots.filter(
      (s) =>
        !exact.includes(s) &&
        (s.coachId === formSlot.coachId ||
          s.court.trim().toLowerCase() === effectiveCourt.toLowerCase())
    );

    return { exactConflicts: exact, softNotices: soft };
  }, [sessionSlots, editingSlot, formSlot, effectiveCourt]);

  const openCreateModal = (day: 2 | 3 | 4 | 5 | 6 | 7 | 8 = 2, timeIdx = 1) => {
    setEditingSlot(null);
    setUseCustomCourt(false);
    const defaultClass = classes[0];
    setFormSlot({
      classId: defaultClass?.id ?? 'cls-1',
      dayOfWeek: day,
      timeIndex: timeIdx,
      court: defaultClass?.court ?? allCourts[0] ?? 'Sân A (Chính)',
      customCourt: '',
      coachId: defaultClass?.coachId ?? coaches[0]?.id ?? 'hlv-1',
    });
    setSlotModalOpen(true);
  };

  const openEditModal = (slot: ClassSessionSlot) => {
    setEditingSlot(slot);
    const tIdx = Math.max(
      0,
      TIME_ROWS.findIndex((t) => t.startTime === slot.startTime)
    );
    const known = allCourts.includes(slot.court);
    setUseCustomCourt(!known);
    setFormSlot({
      classId: slot.classId,
      dayOfWeek: slot.dayOfWeek,
      timeIndex: tIdx,
      court: known ? slot.court : allCourts[0] ?? 'Sân A (Chính)',
      customCourt: known ? '' : slot.court,
      coachId: slot.coachId,
    });
    setSlotModalOpen(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exactConflicts.length > 0 || !effectiveCourt) return;
    const time = TIME_ROWS[formSlot.timeIndex];
    const payload: Omit<ClassSessionSlot, 'id'> = {
      classId: formSlot.classId,
      dayOfWeek: formSlot.dayOfWeek,
      startTime: time.startTime,
      endTime: time.endTime,
      court: effectiveCourt,
      coachId: formSlot.coachId,
    };
    const ok = editingSlot
      ? await updateSessionSlot(editingSlot.id, payload)
      : await addSessionSlot(payload);
    if (ok) {
      setSlotModalOpen(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!editingSlot) return;
    await deleteSessionSlot(editingSlot.id);
    setSlotModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* 1. Danh sách lớp theo cấp đai */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Danh sách lớp ({classes.length} lớp)
          </h2>
          <button
            type="button"
            onClick={() => openCreateModal(2, 1)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-4 w-4" />
            Xếp ca tập mới
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {classes.map((cls) => {
            const coach = coaches.find((h) => h.id === cls.coachId);
            const count = students.filter((s) => s.classId === cls.id).length;
            return (
              <div key={cls.id} className="saas-card p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                      {cls.beltRange}
                    </span>
                    <span className="text-[11px] font-medium text-[#64748B] tabular-nums">
                      {count}/{cls.maxCapacity} võ sinh
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-[#0F172A] leading-snug">
                    {cls.name}
                  </h3>
                  <div className="mt-2.5 space-y-1 text-xs text-[#475569]">
                    <div className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-[#64748B]" />
                      <span className="font-medium text-[#0F172A]">{coach?.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-[#64748B]" />
                      <span>{cls.scheduleSummary}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#64748B]" />
                      <span>{cls.court}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-[#F1F5F9] flex items-center justify-between">
                  <span className="text-[11px] text-[#64748B]">Học phí cố định/tháng</span>
                  <span className="text-sm font-bold text-[#1D4ED8] tabular-nums">
                    {formatVnd(cls.monthlyFixedFee)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Lịch tuần tổng hợp nhiều sân & nhiều HLV */}
      <div className="saas-card overflow-hidden">
        {/* Header lọc nhanh theo HLV + Sân + tổng ca/HLV */}
        <div className="p-4 border-b border-[#E2E8F0] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Lịch phân công theo tuần ({visibleSlots.length} ca)
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Bấm vào <strong>ô trống</strong> để xếp ca mới • Bấm vào <strong>thẻ ca tập</strong> để đổi HLV, đổi sân hoặc xóa.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={courtFilter}
                onChange={(e) => setCourtFilter(e.target.value)}
                className="saas-input px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="all">Tất cả sân ({allCourts.length})</option>
                {allCourts.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Thanh pill lọc theo từng HLV kèm số ca/tuần */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCoachFilter('all')}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                coachFilter === 'all'
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              Tất cả HLV ({sessionSlots.length} ca)
            </button>
            {coaches.map((h) => {
              const count = sessionSlots.filter((s) => s.coachId === h.id).length;
              const palette = coachPaletteMap[h.id] ?? COACH_PALETTES[0];
              const active = coachFilter === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setCoachFilter(active ? 'all' : h.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#E2E8F0] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${palette.dot}`} />
                  <span>{h.name}</span>
                  <span className="text-[#64748B] tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Giao diện Điện thoại (chọn Thứ T2..CN -> danh sách ca dọc) */}
        <div className="md:hidden p-3 space-y-3">
          <div className="flex gap-1 overflow-x-auto pb-1">
            {DAYS.map((day) => {
              const cnt = visibleSlots.filter((s) => s.dayOfWeek === day).length;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setMobileDay(day)}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                    mobileDay === day
                      ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#475569]'
                  }`}
                >
                  {day === 8 ? 'CN' : `T${day}`} {cnt > 0 ? `(${cnt})` : ''}
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {TIME_ROWS.map((row, tIdx) => {
              const daySlots = visibleSlots.filter(
                (s) => s.dayOfWeek === mobileDay && s.startTime === row.startTime
              );
              return (
                <div key={row.startTime} className="rounded-xl border border-[#E2E8F0] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A] tabular-nums">
                      {row.startTime} – {row.endTime}
                    </span>
                    <button
                      type="button"
                      onClick={() => openCreateModal(mobileDay, tIdx)}
                      className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                    >
                      + Xếp ca
                    </button>
                  </div>
                  {daySlots.length === 0 ? (
                    <div className="text-[11px] text-[#94A3B8]">Trống</div>
                  ) : (
                    daySlots.map((slot) => {
                      const cls = classes.find((c) => c.id === slot.classId);
                      const coach = coaches.find((h) => h.id === slot.coachId);
                      const count = students.filter((s) => s.classId === slot.classId).length;
                      const palette = coachPaletteMap[slot.coachId] ?? COACH_PALETTES[0];
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => openEditModal(slot)}
                          className={`w-full text-left rounded-lg border p-2.5 text-xs space-y-1 ${palette.card}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">{cls?.name.split(' (')[0]}</span>
                            <span className="text-[11px] font-semibold tabular-nums">
                              {count} VS
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                            <User className="h-3 w-3 shrink-0" />
                            <span>{coach?.name ?? 'Chưa gán HLV'}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] opacity-90">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span>{slot.court}</span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Giao diện Desktop (Lưới Thứ × Khung giờ — hỗ trợ nhiều sân/nhiều HLV cùng 1 ô) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#475569]">
                <th className="w-40 px-4 py-3 border-r border-[#E2E8F0]">Khung giờ</th>
                {DAYS.map((day) => (
                  <th
                    key={day}
                    className="px-3 py-3 text-center border-r last:border-r-0 border-[#E2E8F0]"
                  >
                    {getDayLabel(day)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {TIME_ROWS.map((row, tIdx) => (
                <tr key={row.startTime}>
                  <td className="px-4 py-4 align-top border-r border-[#E2E8F0] bg-[#F8FAFC]/60">
                    <div className="text-xs font-bold text-[#0F172A] tabular-nums">
                      {row.startTime} – {row.endTime}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      {row.label.split('(')[1]?.replace(')', '')}
                    </div>
                  </td>

                  {DAYS.map((day) => {
                    const cellSlots = visibleSlots.filter(
                      (s) => s.dayOfWeek === day && s.startTime === row.startTime
                    );
                    return (
                      <td
                        key={day}
                        className="p-2 align-top border-r last:border-r-0 border-[#E2E8F0] min-w-[132px]"
                      >
                        <div className="space-y-2">
                          {cellSlots.map((slot) => {
                            const cls = classes.find((c) => c.id === slot.classId);
                            const coach = coaches.find((h) => h.id === slot.coachId);
                            const count = students.filter(
                              (s) => s.classId === slot.classId
                            ).length;
                            const palette =
                              coachPaletteMap[slot.coachId] ?? COACH_PALETTES[0];

                            return (
                              <button
                                key={slot.id}
                                type="button"
                                onClick={() => openEditModal(slot)}
                                title="Bấm để sửa HLV, sân tập hoặc xóa ca"
                                className={`w-full text-left rounded-lg border p-2.5 text-[11px] transition-all hover:shadow-sm ${palette.card}`}
                              >
                                <div className="font-bold leading-tight text-[#0F172A]">
                                  {cls?.name.split(' (')[0]}
                                </div>
                                <div className="mt-1.5 flex items-center gap-1 font-semibold">
                                  <User className="h-3 w-3 shrink-0" />
                                  <span className="truncate">
                                    {coach?.name ?? 'Chưa gán HLV'}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center justify-between gap-1 text-[10px]">
                                  <span className="inline-flex items-center gap-1 truncate font-medium">
                                    <MapPin className="h-3 w-3 shrink-0" />
                                    <span className="truncate">{slot.court}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 shrink-0 font-bold tabular-nums">
                                    <Users className="h-2.5 w-2.5" /> {count}
                                  </span>
                                </div>
                              </button>
                            );
                          })}

                          {/* Nút + nhỏ ở đáy ô để xếp thêm ca ở sân/HLV khác cùng khung giờ */}
                          <button
                            type="button"
                            onClick={() => openCreateModal(day, tIdx)}
                            className={`w-full rounded-lg border border-dashed border-[#CBD5E1] text-[10px] font-semibold text-[#94A3B8] hover:border-[#1D4ED8] hover:text-[#1D4ED8] hover:bg-[#EFF6FF]/40 transition-colors ${
                              cellSlots.length === 0 ? 'h-20' : 'py-1'
                            }`}
                          >
                            + Xếp ca
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tạo / Sửa ca tập */}
      <Modal
        open={slotModalOpen}
        onClose={() => setSlotModalOpen(false)}
        title={editingSlot ? 'Sửa phân công ca tập' : 'Xếp ca tập mới vào lịch tuần'}
        subtitle="Cho phép nhiều sân & nhiều HLV dạy cùng giờ — chỉ chặn đỏ khi trùng cùng giờ, cùng HLV và cùng sân."
        footer={
          <div className="flex items-center justify-between gap-2 w-full">
            {editingSlot ? (
              <button
                type="button"
                onClick={() => void handleDeleteCurrent()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
              >
                <Trash2 className="h-3.5 w-3.5" /> Xóa ca này
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSlotModalOpen(false)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                Đóng
              </button>
              <button
                type="submit"
                form="create-slot-form"
                disabled={exactConflicts.length > 0 || !effectiveCourt}
                className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:bg-slate-300 disabled:cursor-not-allowed"
              >
                {editingSlot ? 'Lưu thay đổi' : 'Lưu ca tập'}
              </button>
            </div>
          </div>
        }
      >
        <form id="create-slot-form" onSubmit={handleSaveSlot} className="space-y-4 text-xs">
          {/* 1. CHẶN ĐỎ: Trùng đồng thời Cùng giờ + Cùng HLV + Cùng sân */}
          {exactConflicts.length > 0 && (
            <div className="rounded-xl border-2 border-[#EF4444] bg-[#FEF2F2] p-3.5 text-[#991B1B]">
              <div className="flex items-start gap-2.5">
                <AlertOctagon className="h-5 w-5 shrink-0 text-[#DC2626] mt-0.5" />
                <div>
                  <div className="font-bold text-xs uppercase tracking-wide text-[#DC2626]">
                    BÁO CHỒNG CA (KHÔNG THỂ LƯU)
                  </div>
                  <p className="mt-1 leading-relaxed">
                    Cùng <strong>{getDayLabel(formSlot.dayOfWeek)}</strong> ({TIME_ROWS[formSlot.timeIndex].startTime}–{TIME_ROWS[formSlot.timeIndex].endTime}),{' '}
                    <strong>cùng HLV</strong> và <strong>cùng sân {effectiveCourt}</strong> đã có lịch dạy:
                  </p>
                  <ul className="mt-1 list-disc pl-4 font-semibold">
                    {exactConflicts.map((c) => {
                      const cls = classes.find((x) => x.id === c.classId);
                      return <li key={c.id}>{cls?.name}</li>;
                    })}
                  </ul>
                  <p className="mt-1.5 text-[11px]">
                    Hãy đổi sang <strong>HLV khác</strong>, <strong>Sân khác</strong> hoặc <strong>Khung giờ khác</strong> để xếp lịch.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 2. LƯU Ý VÀNG (KHÔNG CHẶN — VẪN XẾP LỊCH ĐƯỢC) */}
          {exactConflicts.length === 0 && softNotices.length > 0 && (
            <div className="rounded-xl border border-[#FCD34D] bg-[#FEF3C7]/60 p-3 text-[#92400E]">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706] mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">Lưu ý lịch song song (vẫn xếp được):</div>
                  {softNotices.map((s) => {
                    const cls = classes.find((x) => x.id === s.classId);
                    const hlv = coaches.find((x) => x.id === s.coachId);
                    const sameCourt =
                      s.court.trim().toLowerCase() === effectiveCourt.toLowerCase();
                    return (
                      <div key={s.id} className="text-[11px]">
                        • Khung giờ này có <strong>{cls?.name.split(' (')[0]}</strong> ({hlv?.name} • {s.court}) —{' '}
                        {sameCourt
                          ? 'chung sân nhưng khác HLV'
                          : 'cùng HLV nhưng khác sân'}
                        .
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#334155] mb-1">Chọn lớp</label>
              <select
                value={formSlot.classId}
                onChange={(e) => {
                  const clsId = e.target.value;
                  const cls = classes.find((c) => c.id === clsId);
                  setFormSlot({
                    ...formSlot,
                    classId: clsId,
                    coachId: cls?.coachId ?? formSlot.coachId,
                  });
                }}
                className="saas-input w-full px-3 py-2"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">Thứ trong tuần</label>
              <select
                value={formSlot.dayOfWeek}
                onChange={(e) =>
                  setFormSlot({
                    ...formSlot,
                    dayOfWeek: Number(e.target.value) as 2 | 3 | 4 | 5 | 6 | 7 | 8,
                  })
                }
                className="saas-input w-full px-3 py-2"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {getDayLabel(d)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">Khung giờ ca tập</label>
              <select
                value={formSlot.timeIndex}
                onChange={(e) =>
                  setFormSlot({ ...formSlot, timeIndex: Number(e.target.value) })
                }
                className="saas-input w-full px-3 py-2"
              >
                {TIME_ROWS.map((t, i) => (
                  <option key={t.startTime} value={i}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">HLV đứng lớp</label>
              <select
                value={formSlot.coachId}
                onChange={(e) => setFormSlot({ ...formSlot, coachId: e.target.value })}
                className="saas-input w-full px-3 py-2"
              >
                {coaches.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#334155] mb-1">Sân tập / Cơ sở</label>
              <select
                value={useCustomCourt ? '__custom__' : formSlot.court}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setUseCustomCourt(true);
                  } else {
                    setUseCustomCourt(false);
                    setFormSlot({ ...formSlot, court: e.target.value });
                  }
                }}
                className="saas-input w-full px-3 py-2"
              >
                {allCourts.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__custom__">+ Nhập tên sân / cơ sở mới...</option>
              </select>
              {useCustomCourt && (
                <input
                  type="text"
                  required
                  value={formSlot.customCourt}
                  onChange={(e) =>
                    setFormSlot({ ...formSlot, customCourt: e.target.value })
                  }
                  placeholder="VD: Sân Cơ sở 2 (Hương Thủy)"
                  className="saas-input w-full px-3 py-2 mt-2"
                />
              )}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
