import React, { useMemo, useState } from 'react';
import {
  Award,
  Plus,
  CheckCircle2,
  XCircle,
  Receipt,
  Calendar,
  MapPin,
  Download,
  Camera,
  UserPlus,
  Edit3,
  Trash2,
  Sparkles,
  Search,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { BeltExam, BeltExamCandidate } from '../../types';
import { BeltBadge } from '../../components/ui/Badges';
import { Modal } from '../../components/ui/Modal';
import {
  EmptyState,
  TableSkeleton,
} from '../../components/ui/TableStates';
import { formatVnd } from '../../utils/format';
import { downloadIdPhoto } from '../../utils/photoUpload';

export const BeltExamsPage: React.FC = () => {
  const {
    beltExams,
    students,
    beltRanks,
    classes,
    addBeltExam,
    updateBeltExam,
    deleteBeltExam,
    addExamCandidate,
    updateExamCandidate,
    deleteExamCandidate,
    addExamFeeToEligibleStudents,
  } = useAppState();

  const [selectedExamId, setSelectedExamId] = useState(beltExams[0]?.id ?? '');
  const [tableState, setTableState] = useState<'data' | 'loading' | 'empty'>('data');
  const [search, setSearch] = useState('');

  // Modal tạo / sửa Đợt thi
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<BeltExam | null>(null);
  const [examForm, setExamForm] = useState({
    title: 'Đợt thi lên đai Quý I/2027',
    examDate: '21/03/2027',
    targetBeltId: 'belt-yellow',
    targetBeltLabel: 'Đai Vàng → Đai Xanh lá',
    examFee: '250000',
    minSessionsRequired: '20',
    status: 'Sắp diễn ra' as 'Sắp diễn ra' | 'Đã hoàn thành',
    location: 'Sân A — CLB Karate [Mẫu]',
    autoPopulate: true,
  });

  // Modal Thêm võ sinh vào đợt thi
  const [addCandModalOpen, setAddCandModalOpen] = useState(false);
  const [candStudentSearch, setCandStudentSearch] = useState('');
  const [newCandForm, setNewCandForm] = useState({
    studentId: '',
    targetBeltId: '',
    eligibility: 'eligible' as 'eligible' | 'special' | 'ineligible',
    note: '',
  });

  // Modal Sửa võ sinh trong đợt thi
  const [editingCand, setEditingCand] = useState<BeltExamCandidate | null>(null);
  const [editCandForm, setEditCandForm] = useState({
    targetBeltId: '',
    eligibility: 'eligible' as 'eligible' | 'special' | 'ineligible',
    examResult: 'pending' as 'pending' | 'passed' | 'failed',
    note: '',
    upgradeStudentBelt: true,
  });

  const selectedExam = beltExams.find((e) => e.id === selectedExamId) ?? beltExams[0];
  const examCandidates = selectedExam?.candidates ?? [];

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return examCandidates;
    return examCandidates.filter((c) => {
      const st = students.find((s) => s.id === c.studentId);
      const hay = `${st?.fullName ?? ''} ${st?.code ?? ''} ${c.note}`.toLowerCase();
      return hay.includes(q);
    });
  }, [examCandidates, students, search]);

  const existingStudentIds = useMemo(
    () => new Set(examCandidates.map((c) => c.studentId)),
    [examCandidates]
  );

  const availableStudentsToAdd = useMemo(() => {
    const q = candStudentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (existingStudentIds.has(s.id)) return false;
      if (!q) return true;
      return `${s.fullName} ${s.code}`.toLowerCase().includes(q);
    });
  }, [students, existingStudentIds, candStudentSearch]);

  const eligibleCount = examCandidates.filter(
    (c) => c.eligibility === 'eligible' || c.eligibility === 'special'
  ).length;

  const openCreateExamModal = () => {
    setEditingExam(null);
    const defaultBelt = beltRanks[0];
    const nextBelt = beltRanks[1];
    setExamForm({
      title: 'Đợt thi lên đai Quý I/2027',
      examDate: '21/03/2027',
      targetBeltId: defaultBelt?.id ?? 'belt-white',
      targetBeltLabel: `${defaultBelt?.name ?? 'Đai Trắng'} → ${nextBelt?.name ?? 'Đai Vàng'}`,
      examFee: '250000',
      minSessionsRequired: '18',
      status: 'Sắp diễn ra',
      location: 'Sân A — CLB Karate [Mẫu]',
      autoPopulate: true,
    });
    setExamModalOpen(true);
  };

  const openEditExamModal = (exam: BeltExam) => {
    setEditingExam(exam);
    setExamForm({
      title: exam.title,
      examDate: exam.examDate,
      targetBeltId: exam.targetBeltIds[0] ?? 'belt-white',
      targetBeltLabel: exam.targetBeltLabel,
      examFee: String(exam.examFee),
      minSessionsRequired: String(exam.minSessionsRequired),
      status: exam.status,
      location: exam.location,
      autoPopulate: false,
    });
    setExamModalOpen(true);
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingExam) {
      await updateBeltExam(editingExam.id, {
        title: examForm.title,
        examDate: examForm.examDate,
        targetBeltLabel: examForm.targetBeltLabel,
        examFee: Number(examForm.examFee) || 250000,
        minSessionsRequired: Number(examForm.minSessionsRequired) || 18,
        status: examForm.status,
        location: examForm.location,
      });
    } else {
      const beltIdx = beltRanks.findIndex((b) => b.id === examForm.targetBeltId);
      const curBelt = beltRanks[beltIdx];
      const nextBelt = beltRanks[beltIdx + 1];
      await addBeltExam({
        title: examForm.title,
        examDate: examForm.examDate,
        targetBeltIds: [examForm.targetBeltId],
        targetBeltLabel:
          examForm.targetBeltLabel.trim() ||
          `${curBelt?.name ?? 'Đai Trắng'} → ${nextBelt?.name ?? 'Cấp tiếp theo'}`,
        examFee: Number(examForm.examFee) || 250000,
        minSessionsRequired: Number(examForm.minSessionsRequired) || 18,
        status: examForm.status,
        location: examForm.location,
        autoPopulate: examForm.autoPopulate,
      });
    }
    setExamModalOpen(false);
  };

  const openAddCandModal = () => {
    setCandStudentSearch('');
    const firstAvail = students.find((s) => !existingStudentIds.has(s.id));
    const curIdx = firstAvail
      ? beltRanks.findIndex((b) => b.id === firstAvail.beltId)
      : 0;
    const nextBelt = beltRanks[curIdx + 1] ?? beltRanks[curIdx];
    const minReq = selectedExam?.minSessionsRequired ?? 18;
    const isElig = firstAvail && firstAvail.totalSessionsInBelt >= minReq;
    setNewCandForm({
      studentId: firstAvail?.id ?? '',
      targetBeltId: nextBelt?.id ?? beltRanks[1]?.id ?? 'belt-yellow',
      eligibility: isElig ? 'eligible' : 'special',
      note: isElig ? '' : 'Đặc cách dự thi theo đánh giá của HLV',
    });
    setAddCandModalOpen(true);
  };

  const handleSelectNewCandStudent = (studentId: string) => {
    const st = students.find((s) => s.id === studentId);
    const curIdx = st ? beltRanks.findIndex((b) => b.id === st.beltId) : 0;
    const nextBelt = beltRanks[curIdx + 1] ?? beltRanks[curIdx];
    const minReq = selectedExam?.minSessionsRequired ?? 18;
    const isElig = st && st.totalSessionsInBelt >= minReq;
    setNewCandForm((prev) => ({
      ...prev,
      studentId,
      targetBeltId: nextBelt?.id ?? prev.targetBeltId,
      eligibility: isElig ? 'eligible' : 'special',
    }));
  };

  const handleAddCandidateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !newCandForm.studentId) return;
    const ok = await addExamCandidate(selectedExam.id, newCandForm);
    if (ok) setAddCandModalOpen(false);
  };

  const openEditCandidate = (cand: BeltExamCandidate) => {
    setEditingCand(cand);
    setEditCandForm({
      targetBeltId: cand.targetBeltId,
      eligibility: cand.eligibility,
      examResult: cand.examResult,
      note: cand.note,
      upgradeStudentBelt: true,
    });
  };

  const handleEditCandidateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExam || !editingCand) return;
    const ok = await updateExamCandidate(selectedExam.id, editingCand.id, editCandForm);
    if (ok) setEditingCand(null);
  };

  return (
    <div className="space-y-6">
      {/* Header + Create Exam */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#0F172A]">
            Quản lý đợt thi lên đai ({beltExams.length} đợt)
          </h2>
          <p className="text-xs text-[#64748B]">
            Tự lọc võ sinh đủ buổi tập, cho phép Chủ CLB thêm / sửa / xóa võ sinh dự thi và cộng phí thi vào phiếu học phí.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateExamModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
        >
          <Plus className="h-4 w-4" />
          Tạo đợt thi lên đai
        </button>
      </div>

      {/* Exam Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {beltExams.map((exam) => {
          const cands = exam.candidates ?? [];
          const qualified = cands.filter(
            (c) => c.eligibility === 'eligible' || c.eligibility === 'special'
          ).length;
          const isSelected = selectedExam?.id === exam.id;

          return (
            <div
              key={exam.id}
              onClick={() => setSelectedExamId(exam.id)}
              className={`saas-card p-5 cursor-pointer transition-all ${
                isSelected ? 'ring-2 ring-[#1D4ED8] border-[#1D4ED8]' : 'hover:border-[#BFDBFE]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    exam.status === 'Sắp diễn ra'
                      ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'bg-[#DCFCE7] text-[#15803D]'
                  }`}
                >
                  {exam.status}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#0F172A] tabular-nums mr-1">
                    Phí thi: {formatVnd(exam.examFee)}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditExamModal(exam);
                    }}
                    title="Sửa thông tin đợt thi"
                    className="rounded-md border border-[#E2E8F0] bg-white p-1 text-[#475569] hover:bg-[#F1F5F9]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteBeltExam(exam.id);
                    }}
                    title="Xóa đợt thi"
                    className="rounded-md border border-[#FCA5A5] bg-white p-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="mt-2.5 text-sm font-bold text-[#0F172A]">{exam.title}</h3>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Ngày thi: {exam.examDate}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {exam.location}
                </span>
              </div>

              <div className="mt-3.5 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
                <span className="text-[#475569]">
                  Đích: <strong>{exam.targetBeltLabel}</strong>
                </span>
                <span className="font-bold text-[#15803D] tabular-nums">
                  Dự thi: {qualified}/{cands.length} võ sinh
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Danh sách võ sinh dự thi (có Thêm / Sửa / Xóa từng võ sinh) */}
      {selectedExam && (
        <div className="saas-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2.5">
              <Award className="h-5 w-5 text-[#1D4ED8] shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Danh sách võ sinh dự thi — {selectedExam.title}
                </h3>
                <p className="text-xs text-[#64748B]">
                  Mốc chuyên cần: <strong>≥ {selectedExam.minSessionsRequired} buổi</strong> • Được dự thi:{' '}
                  <strong>{eligibleCount}/{examCandidates.length}</strong> võ sinh
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#94A3B8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm võ sinh..."
                  className="saas-input pl-8 pr-2.5 py-1.5 text-xs w-44"
                />
              </div>
              <button
                type="button"
                onClick={openAddCandModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Thêm võ sinh
              </button>
              {selectedExam.status === 'Sắp diễn ra' && (
                <button
                  type="button"
                  onClick={() => void addExamFeeToEligibleStudents(selectedExam.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Cộng phí thi vào phiếu T12
                </button>
              )}
            </div>
          </div>

          {tableState === 'loading' ? (
            <TableSkeleton rows={6} cols={7} />
          ) : tableState === 'empty' || filteredCandidates.length === 0 ? (
            <EmptyState
              title="Chưa có võ sinh nào trong danh sách đợt thi này"
              description="Bấm 'Thêm võ sinh' để bổ sung võ sinh dự thi lên đai vào danh sách."
              actionLabel="Thêm võ sinh vào đợt thi"
              onAction={() => {
                setTableState('data');
                openAddCandModal();
              }}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                    <th className="px-4 py-3">Võ sinh</th>
                    <th className="px-3 py-3">Ảnh thẻ 3×4</th>
                    <th className="px-3 py-3">Đai hiện tại → Đai thi</th>
                    <th className="px-3 py-3 text-center">Buổi tập</th>
                    <th className="px-3 py-3">Xét duyệt &amp; Kết quả</th>
                    <th className="px-3 py-3 text-right">Phí thi</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredCandidates.map((cand) => {
                    const st = students.find((s) => s.id === cand.studentId);
                    if (!st) return null;
                    const curBelt = beltRanks.find((b) => b.id === cand.currentBeltId);
                    const tgtBelt = beltRanks.find((b) => b.id === cand.targetBeltId);
                    const cls = classes.find((c) => c.id === st.classId);
                    const canTakeExam =
                      cand.eligibility === 'eligible' || cand.eligibility === 'special';

                    return (
                      <tr key={cand.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A]">{st.fullName}</div>
                          <div className="text-[11px] text-[#64748B]">
                            {st.code} • {cls?.name.split(' (')[0]}
                          </div>
                          {cand.note && (
                            <div className="mt-0.5 text-[10px] italic text-[#475569]">
                              Ghi chú: {cand.note}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {st.photoData ? (
                            <div className="flex items-center gap-1.5">
                              <img
                                src={st.photoData}
                                alt={`Ảnh thẻ ${st.fullName}`}
                                className="h-10 w-8 rounded object-cover border border-[#93C5FD]"
                              />
                              <button
                                type="button"
                                onClick={() => downloadIdPhoto(st.photoData!, st.code, st.fullName)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-1 text-[10px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                              >
                                <Download className="h-3 w-3" /> Tải
                              </button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F5F9] px-2 py-1 text-[10px] text-[#64748B]">
                              <Camera className="h-3 w-3" /> Chưa có ảnh
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {curBelt && <BeltBadge name={curBelt.name} colorKey={curBelt.colorKey} />}
                            <span className="text-[#94A3B8] font-bold">→</span>
                            {tgtBelt && <BeltBadge name={tgtBelt.name} colorKey={tgtBelt.colorKey} />}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center tabular-nums">
                          <span
                            className={`font-bold ${
                              st.totalSessionsInBelt >= selectedExam.minSessionsRequired
                                ? 'text-[#15803D]'
                                : 'text-[#B45309]'
                            }`}
                          >
                            {st.totalSessionsInBelt}
                          </span>
                          <span className="text-[#64748B]">/{selectedExam.minSessionsRequired}</span>
                        </td>
                        <td className="px-3 py-3 space-y-1">
                          <div>
                            {cand.eligibility === 'eligible' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] border border-[#86EFAC] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]">
                                <CheckCircle2 className="h-3 w-3" /> Đủ điều kiện
                              </span>
                            ) : cand.eligibility === 'special' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] border border-[#93C5FD] px-2 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
                                <Sparkles className="h-3 w-3" /> Đặc cách dự thi
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] border border-[#FCA5A5] px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                                <XCircle className="h-3 w-3" /> Chưa đủ buổi
                              </span>
                            )}
                          </div>
                          {cand.examResult !== 'pending' && (
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                cand.examResult === 'passed'
                                  ? 'bg-[#16A34A] text-white'
                                  : 'bg-[#DC2626] text-white'
                              }`}
                            >
                              {cand.examResult === 'passed' ? 'Kết quả: Đạt' : 'Kết quả: Chưa đạt'}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#0F172A]">
                          {canTakeExam ? formatVnd(selectedExam.examFee) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditCandidate(cand)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                            >
                              <Edit3 className="h-3 w-3" /> Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteExamCandidate(selectedExam.id, cand.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#FCA5A5] bg-white px-2 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="h-3 w-3" /> Xóa
                            </button>
                          </div>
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

      {/* MODAL 1: THÊM VÕ SINH VÀO ĐỢT THI */}
      <Modal
        open={addCandModalOpen}
        onClose={() => setAddCandModalOpen(false)}
        title="Thêm võ sinh vào đợt thi lên đai"
        subtitle={selectedExam?.title}
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddCandModalOpen(false)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="add-cand-form"
              disabled={!newCandForm.studentId}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              Thêm vào danh sách thi
            </button>
          </>
        }
      >
        <form id="add-cand-form" onSubmit={handleAddCandidateSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Tìm nhanh võ sinh</label>
            <input
              type="text"
              value={candStudentSearch}
              onChange={(e) => setCandStudentSearch(e.target.value)}
              placeholder="Gõ tên hoặc mã võ sinh..."
              className="saas-input w-full px-3 py-2 mb-2"
            />
            <label className="block font-semibold text-[#334155] mb-1">
              Chọn võ sinh ({availableStudentsToAdd.length} võ sinh chưa có trong đợt thi) *
            </label>
            <select
              required
              value={newCandForm.studentId}
              onChange={(e) => handleSelectNewCandStudent(e.target.value)}
              className="saas-input w-full px-3 py-2"
            >
              <option value="">-- Chọn võ sinh --</option>
              {availableStudentsToAdd.map((s) => {
                const b = beltRanks.find((x) => x.id === s.beltId);
                return (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.code}) — {b?.name} • {s.totalSessionsInBelt} buổi
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Cấp đai dự thi</label>
              <select
                value={newCandForm.targetBeltId}
                onChange={(e) =>
                  setNewCandForm({ ...newCandForm, targetBeltId: e.target.value })
                }
                className="saas-input w-full px-3 py-2"
              >
                {beltRanks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Trạng thái xét duyệt</label>
              <select
                value={newCandForm.eligibility}
                onChange={(e) =>
                  setNewCandForm({
                    ...newCandForm,
                    eligibility: e.target.value as 'eligible' | 'special' | 'ineligible',
                  })
                }
                className="saas-input w-full px-3 py-2"
              >
                <option value="eligible">Đủ điều kiện dự thi</option>
                <option value="special">Đặc cách dự thi (HLV duyệt)</option>
                <option value="ineligible">Chưa đủ điều kiện</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">Ghi chú (nếu có)</label>
            <input
              type="text"
              value={newCandForm.note}
              onChange={(e) => setNewCandForm({ ...newCandForm, note: e.target.value })}
              placeholder="VD: Đặc cách thi vượt cấp / Đã nộp ảnh thẻ..."
              className="saas-input w-full px-3 py-2"
            />
          </div>
        </form>
      </Modal>

      {/* MODAL 2: SỬA THÔNG TIN VÕ SINH TRONG ĐỢT THI */}
      <Modal
        open={!!editingCand}
        onClose={() => setEditingCand(null)}
        title={`Cập nhật võ sinh dự thi — ${
          students.find((s) => s.id === editingCand?.studentId)?.fullName ?? ''
        }`}
        subtitle={selectedExam?.title}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingCand(null)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="edit-cand-form"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              Lưu thay đổi
            </button>
          </>
        }
      >
        <form id="edit-cand-form" onSubmit={handleEditCandidateSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Cấp đai dự thi</label>
            <select
              value={editCandForm.targetBeltId}
              onChange={(e) =>
                setEditCandForm({ ...editCandForm, targetBeltId: e.target.value })
              }
              className="saas-input w-full px-3 py-2"
            >
              {beltRanks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Xét duyệt dự thi</label>
              <select
                value={editCandForm.eligibility}
                onChange={(e) =>
                  setEditCandForm({
                    ...editCandForm,
                    eligibility: e.target.value as 'eligible' | 'special' | 'ineligible',
                  })
                }
                className="saas-input w-full px-3 py-2"
              >
                <option value="eligible">Đủ điều kiện</option>
                <option value="special">Đặc cách dự thi</option>
                <option value="ineligible">Chưa đủ điều kiện</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Kết quả thi</label>
              <select
                value={editCandForm.examResult}
                onChange={(e) =>
                  setEditCandForm({
                    ...editCandForm,
                    examResult: e.target.value as 'pending' | 'passed' | 'failed',
                  })
                }
                className="saas-input w-full px-3 py-2"
              >
                <option value="pending">Chờ thi</option>
                <option value="passed">Đạt (Lên đai)</option>
                <option value="failed">Chưa đạt</option>
              </select>
            </div>
          </div>

          {editCandForm.examResult === 'passed' && (
            <label className="flex items-center gap-2 rounded-lg border border-[#86EFAC] bg-[#DCFCE7]/50 p-3 font-semibold text-[#15803D] cursor-pointer">
              <input
                type="checkbox"
                checked={editCandForm.upgradeStudentBelt}
                onChange={(e) =>
                  setEditCandForm({ ...editCandForm, upgradeStudentBelt: e.target.checked })
                }
                className="accent-[#16A34A]"
              />
              Tự động cập nhật cấp đai mới vào hồ sơ võ sinh khi lưu
            </label>
          )}

          <div>
            <label className="block font-semibold text-[#334155] mb-1">Ghi chú</label>
            <input
              type="text"
              value={editCandForm.note}
              onChange={(e) => setEditCandForm({ ...editCandForm, note: e.target.value })}
              placeholder="Ghi chú chuyên môn hoặc hồ sơ..."
              className="saas-input w-full px-3 py-2"
            />
          </div>
        </form>
      </Modal>

      {/* MODAL 3: TẠO / SỬA ĐỢT THI LÊN ĐAI */}
      <Modal
        open={examModalOpen}
        onClose={() => setExamModalOpen(false)}
        title={editingExam ? 'Sửa thông tin đợt thi lên đai' : 'Tạo đợt thi lên đai mới'}
        subtitle="Phí thi được cộng thành dòng riêng vào phiếu học phí tháng của võ sinh dự thi."
        footer={
          <>
            <button
              type="button"
              onClick={() => setExamModalOpen(false)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="exam-form"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              {editingExam ? 'Lưu đợt thi' : 'Tạo đợt thi'}
            </button>
          </>
        }
      >
        <form id="exam-form" onSubmit={handleSaveExam} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Tên đợt thi *</label>
            <input
              type="text"
              required
              value={examForm.title}
              onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Ngày thi *</label>
              <input
                type="text"
                required
                value={examForm.examDate}
                onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Trạng thái</label>
              <select
                value={examForm.status}
                onChange={(e) =>
                  setExamForm({
                    ...examForm,
                    status: e.target.value as 'Sắp diễn ra' | 'Đã hoàn thành',
                  })
                }
                className="saas-input w-full px-3 py-2"
              >
                <option value="Sắp diễn ra">Sắp diễn ra</option>
                <option value="Đã hoàn thành">Đã hoàn thành</option>
              </select>
            </div>
            {!editingExam && (
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Cấp đai hiện tại xét thi</label>
                <select
                  value={examForm.targetBeltId}
                  onChange={(e) => {
                    const idx = beltRanks.findIndex((b) => b.id === e.target.value);
                    const cur = beltRanks[idx];
                    const nxt = beltRanks[idx + 1];
                    setExamForm({
                      ...examForm,
                      targetBeltId: e.target.value,
                      targetBeltLabel: `${cur?.name ?? ''} → ${nxt?.name ?? 'Cấp tiếp theo'}`,
                    });
                  }}
                  className="saas-input w-full px-3 py-2"
                >
                  {beltRanks.slice(0, -1).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={editingExam ? 'col-span-2' : ''}>
              <label className="block font-semibold text-[#334155] mb-1">Nhãn cấp đai đích</label>
              <input
                type="text"
                value={examForm.targetBeltLabel}
                onChange={(e) => setExamForm({ ...examForm, targetBeltLabel: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Lệ phí thi (VND)</label>
              <input
                type="number"
                value={examForm.examFee}
                onChange={(e) => setExamForm({ ...examForm, examFee: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Số buổi tối thiểu</label>
              <input
                type="number"
                value={examForm.minSessionsRequired}
                onChange={(e) =>
                  setExamForm({ ...examForm, minSessionsRequired: e.target.value })
                }
                className="saas-input w-full px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Địa điểm thi</label>
            <input
              type="text"
              value={examForm.location}
              onChange={(e) => setExamForm({ ...examForm, location: e.target.value })}
              className="saas-input w-full px-3 py-2"
            />
          </div>
          {!editingExam && (
            <label className="flex items-center gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3 font-semibold text-[#1E3A8A] cursor-pointer">
              <input
                type="checkbox"
                checked={examForm.autoPopulate}
                onChange={(e) =>
                  setExamForm({ ...examForm, autoPopulate: e.target.checked })
                }
                className="accent-[#1D4ED8]"
              />
              Tự động nạp danh sách võ sinh thuộc cấp đai trên (sau đó vẫn thêm / sửa / xóa thoải mái)
            </label>
          )}
        </form>
      </Modal>
    </div>
  );
};
