import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Plus,
  Search,
  Edit3,
  ExternalLink,
  Users,
  ChevronLeft,
  ChevronRight,
  Camera,
  Download,
  Copy,
  Check,
  UserPlus,
  CheckCircle2,
  XCircle,
  Trash2,
  Upload,
  FileSpreadsheet,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { ClubRegistration, FeeStatus, Student } from '../../types';
import { BeltBadge, FeeStatusBadge } from '../../components/ui/Badges';
import { Modal } from '../../components/ui/Modal';
import {
  EmptyState,
  TableSkeleton,
} from '../../components/ui/TableStates';
import { getInitials } from '../../utils/format';
import { copyTextToClipboard } from '../../utils/zaloReminder';
import { downloadIdPhoto, processIdPhotoFile } from '../../utils/photoUpload';

interface StudentsPageProps {
  globalSearch: string;
  onOpenParentLink: (studentId: string) => void;
}

const PAGE_SIZE = 10;

export const StudentsPage: React.FC<StudentsPageProps> = ({
  globalSearch,
  onOpenParentLink,
}) => {
  const {
    students,
    classes,
    beltRanks,
    clubSlug,
    registrations,
    importStudents,
    addOrUpdateStudent,
    approveRegistration,
    rejectRegistration,
    showToast,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<'students' | 'registrations'>('students');
  const [copiedRegLink, setCopiedRegLink] = useState(false);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [beltFilter, setBeltFilter] = useState('all');
  const [feeFilter, setFeeFilter] = useState<'all' | FeeStatus>('all');
  const [tableState, setTableState] = useState<'data' | 'loading' | 'empty'>('data');
  const [page, setPage] = useState(1);

  // Student Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importRows, setImportRows] = useState<Array<{
    fullName: string;
    birthDate?: string;
    birthYear?: number;
    gender?: string;
    beltName?: string;
    className?: string;
    parentName?: string;
    parentPhone?: string;
    medicalNote?: string;
    feeStatus?: string;
  }>>([]);
  const [importFileName, setImportFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Photo lightbox preview
  const [previewPhoto, setPreviewPhoto] = useState<{
    photoData: string;
    code: string;
    fullName: string;
  } | null>(null);

  // Per-registration class/belt override before approving
  const [regOverrides, setRegOverrides] = useState<
    Record<string, { classId: string; beltId: string }>
  >({});

  const [formState, setFormState] = useState({
    fullName: '',
    birthDate: '15/05/2016',
    gender: 'Nam' as 'Nam' | 'Nữ',
    beltId: 'belt-white',
    classId: 'cls-1',
    parentName: '',
    parentPhone: '',
    medicalNote: 'Bình thường',
    authorizedPickup: '',
    feeStatus: 'unpaid' as FeeStatus,
    photoData: '' as string,
  });

  const pendingRegistrations = registrations.filter((r) => r.status === 'pending');
  const registerUrl = `${window.location.origin}/dang-ky/${clubSlug}`;

  const combinedQuery = (search || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return students.filter((s) => {
      if (classFilter !== 'all' && s.classId !== classFilter) return false;
      if (beltFilter !== 'all' && s.beltId !== beltFilter) return false;
      if (feeFilter !== 'all' && s.feeStatus !== feeFilter) return false;
      if (combinedQuery) {
        const hay = `${s.fullName} ${s.code} ${s.parentName} ${s.parentPhone}`.toLowerCase();
        if (!hay.includes(combinedQuery)) return false;
      }
      return true;
    });
  }, [students, classFilter, beltFilter, feeFilter, combinedQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const siblingCounts = useMemo(() => {
    const map: Record<string, number> = {};
    students.forEach((s) => {
      map[s.parentId] = (map[s.parentId] ?? 0) + 1;
    });
    return map;
  }, [students]);

  const handleCopyRegisterLink = async () => {
    const ok = await copyTextToClipboard(registerUrl);
    if (ok) {
      setCopiedRegLink(true);
      showToast('Đã copy link Form đăng ký luyện tập! Gửi qua Zalo để phụ huynh tự điền hồ sơ & ảnh thẻ 3×4.');
      window.setTimeout(() => setCopiedRegLink(false), 2200);
    }
  };


  const handleDownloadExcelTemplate = () => {
    const sampleClassName = classes[0]?.name || 'Lớp Cơ bản';
    const sampleBeltName = beltRanks[0]?.name || 'Đai Trắng';
    const templateRows = [
      {
        'Họ và tên *': 'Nguyễn Minh An',
        'Ngày sinh (dd/mm/yyyy)': '15/05/2015',
        'Giới tính (Nam/Nữ)': 'Nam',
        'Cấp đai': sampleBeltName,
        'Lớp học': sampleClassName,
        'Họ tên phụ huynh': 'Nguyễn Văn Bình',
        'SĐT phụ huynh': '0912345678',
        'Ghi chú sức khỏe': 'Bình thường',
        'Trạng thái học phí (paid/unpaid)': 'unpaid',
      },
      {
        'Họ và tên *': 'Trần Bảo Ngọc',
        'Ngày sinh (dd/mm/yyyy)': '20/08/2016',
        'Giới tính (Nam/Nữ)': 'Nữ',
        'Cấp đai': sampleBeltName,
        'Lớp học': sampleClassName,
        'Họ tên phụ huynh': 'Trần Thị Lan',
        'SĐT phụ huynh': '0987654321',
        'Ghi chú sức khỏe': 'Bình thường',
        'Trạng thái học phí (paid/unpaid)': 'paid',
      },
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(templateRows);
    ws['!cols'] = [
      { wch: 24 },
      { wch: 22 },
      { wch: 18 },
      { wch: 16 },
      { wch: 20 },
      { wch: 22 },
      { wch: 16 },
      { wch: 20 },
      { wch: 28 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Danh_sach_vo_sinh');

    const guideRows = [
      { 'Mục': 'Lưu ý 1', 'Chi tiết': 'Cột "Họ và tên *" là bắt buộc. Có thể xóa 2 dòng ví dụ và nhập dữ liệu thật.' },
      { 'Mục': 'Lưu ý 2', 'Chi tiết': 'Nếu nhập tên Lớp học mới chưa có trong hệ thống, K-SPORT sẽ tự tạo lớp đó.' },
      { 'Mục': 'Các lớp hiện có', 'Chi tiết': classes.map((c) => c.name).join(', ') || 'Lớp Cơ bản' },
      { 'Mục': 'Các cấp đai hiện có', 'Chi tiết': beltRanks.map((b) => b.name).join(', ') || 'Đai Trắng' },
    ];
    const wsGuide = XLSX.utils.json_to_sheet(guideRows);
    wsGuide['!cols'] = [{ wch: 22 }, { wch: 70 }];
    XLSX.utils.book_append_sheet(wb, wsGuide, 'Huong_dan');

    XLSX.writeFile(wb, 'Mau_Danh_Sach_Vo_Sinh_KSPORT.xlsx');
  };

  const handleExcelFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

      const pick = (row: Record<string, unknown>, keys: string[]) => {
        for (const k of keys) {
          if (row[k] !== undefined && String(row[k]).trim() !== '') {
            return String(row[k]).trim();
          }
        }
        return '';
      };

      const parsed = rawRows
        .map((row) => ({
          fullName: pick(row, ['Họ và tên *', 'Họ và tên', 'Họ tên', 'fullName', 'Ten']),
          birthDate: pick(row, ['Ngày sinh (dd/mm/yyyy)', 'Ngày sinh', 'birthDate']),
          gender: pick(row, ['Giới tính (Nam/Nữ)', 'Giới tính', 'gender']),
          beltName: pick(row, ['Cấp đai', 'Đai', 'beltName']),
          className: pick(row, ['Lớp học', 'Lớp', 'className']),
          parentName: pick(row, ['Họ tên phụ huynh', 'Phụ huynh', 'parentName']),
          parentPhone: pick(row, ['SĐT phụ huynh', 'SĐT', 'Số điện thoại', 'parentPhone']),
          medicalNote: pick(row, ['Ghi chú sức khỏe', 'Ghi chú', 'medicalNote']),
          feeStatus: pick(row, ['Trạng thái học phí (paid/unpaid)', 'Trạng thái học phí', 'feeStatus']),
        }))
        .filter((r) => r.fullName.length > 0);

      if (parsed.length === 0) {
        setImportError('Không tìm thấy dòng dữ liệu hợp lệ (cần có cột "Họ và tên").');
      }
      setImportRows(parsed);
      setImportModalOpen(true);
    } catch {
      setImportError('Không thể đọc file Excel. Vui lòng dùng file .xlsx, .xls hoặc .csv hợp lệ.');
      setImportModalOpen(true);
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (importRows.length === 0) return;
    setImporting(true);
    setImportError(null);
    try {
      await importStudents(importRows);
      setImportModalOpen(false);
      setImportRows([]);
      setImportFileName('');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Import thất bại.');
    } finally {
      setImporting(false);
    }
  };

  const openAddModal = () => {
    setEditingStudent(null);
    setFormState({
      fullName: '',
      birthDate: '12/08/2016',
      gender: 'Nam',
      beltId: beltRanks[0]?.id ?? 'belt-white',
      classId: classes[0]?.id ?? 'cls-1',
      parentName: '',
      parentPhone: '',
      medicalNote: 'Bình thường',
      authorizedPickup: '',
      feeStatus: 'unpaid',
      photoData: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (st: Student) => {
    setEditingStudent(st);
    setFormState({
      fullName: st.fullName,
      birthDate: st.birthDate,
      gender: st.gender,
      beltId: st.beltId,
      classId: st.classId,
      parentName: st.parentName,
      parentPhone: st.parentPhone,
      medicalNote: st.medicalNote,
      authorizedPickup: st.authorizedPickup,
      feeStatus: st.feeStatus,
      photoData: st.photoData || '',
    });
    setModalOpen(true);
  };

  const handleStudentPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processIdPhotoFile(file);
      setFormState((prev) => ({ ...prev, photoData: processed }));
      showToast('Đã căn chuẩn ảnh thẻ 3×4! Bấm Lưu để cập nhật hồ sơ.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tải ảnh thẻ.', 'warning');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.fullName.trim() || !formState.parentName.trim()) return;
    const yearMatch = formState.birthDate.match(/(\d{4})$/);
    const birthYear = yearMatch ? Number(yearMatch[1]) : 2016;

    void addOrUpdateStudent(
      {
        fullName: formState.fullName.trim(),
        birthDate: formState.birthDate,
        birthYear,
        gender: formState.gender,
        beltId: formState.beltId,
        classId: formState.classId,
        parentId: editingStudent?.parentId ?? `ph-new-${Date.now()}`,
        parentName: formState.parentName.trim(),
        parentPhone: formState.parentPhone.trim() || '0905 000 000',
        medicalNote: formState.medicalNote.trim() || 'Bình thường',
        authorizedPickup:
          formState.authorizedPickup.trim() || `${formState.parentName.trim()} (Phụ huynh)`,
        feeStatus: formState.feeStatus,
        sessionsThisMonth: editingStudent?.sessionsThisMonth ?? 0,
        absencesThisMonth: editingStudent?.absencesThisMonth ?? 0,
        consecutiveAbsences: editingStudent?.consecutiveAbsences ?? 0,
        totalSessionsInBelt: editingStudent?.totalSessionsInBelt ?? 0,
        photoData: formState.photoData || undefined,
      },
      editingStudent?.id
    );
    setModalOpen(false);
  };

  const getRegChoice = (reg: ClubRegistration) =>
    regOverrides[reg.id] ?? { classId: reg.classId, beltId: reg.beltId };

  return (
    <div className="space-y-5">
      {/* Top Tabs + Share Parent Registration Link Banner */}
      <div className="saas-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === 'students'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Danh sách võ sinh ({students.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('registrations')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === 'registrations'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Đơn phụ huynh đăng ký
            {pendingRegistrations.length > 0 && (
              <span className="ml-0.5 rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                {pendingRegistrations.length} mới
              </span>
            )}
          </button>
        </div>

        {/* Link Form đăng ký cho phụ huynh mới */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyRegisterLink}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              copiedRegLink
                ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
            }`}
          >
            {copiedRegLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedRegLink ? 'Đã copy link Form ✓' : 'Copy link Form đăng ký cho PH'}
          </button>
          <button
            type="button"
            onClick={() => window.open(registerUrl, '_blank', 'noopener')}
            className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Mở Form
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: DANH SÁCH VÕ SINH CHÍNH THỨC + ẢNH THẺ 3x4                 */}
      {/* ================================================================= */}
      {activeTab === 'students' && (
        <>
          <div className="saas-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="relative min-w-[220px] flex-1 max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Tìm tên võ sinh, mã, SĐT phụ huynh..."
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
                  <option value="all">Tất cả lớp ({classes.length})</option>
                  {classes.length === 0 && <option value="">Chưa có lớp học — tạo ở mục Lớp &amp; Ca tập trước</option>}
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={beltFilter}
                  onChange={(e) => {
                    setBeltFilter(e.target.value);
                    setPage(1);
                  }}
                  className="saas-input px-3 py-2 text-xs"
                >
                  <option value="all">Tất cả cấp đai</option>
                  {beltRanks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>

                <select
                  value={feeFilter}
                  onChange={(e) => {
                    setFeeFilter(e.target.value as 'all' | FeeStatus);
                    setPage(1);
                  }}
                  className="saas-input px-3 py-2 text-xs"
                >
                  <option value="all">Trạng thái học phí</option>
                  <option value="paid">Đã đóng</option>
                  <option value="unpaid">Chưa đóng</option>
                  <option value="overdue">Quá hạn</option>
                </select>
              </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadExcelTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              title="Tải file Excel mẫu để nhập danh sách võ sinh"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />
              Tải mẫu Excel
            </button>
            <button
              type="button"
              onClick={() => excelInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              title="Import danh sách võ sinh từ file Excel"
            >
              <Upload className="h-4 w-4 text-[#1D4ED8]" />
              Import Excel
            </button>
            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={handleExcelFileSelected}
            />
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Plus className="h-4 w-4" />
              Thêm võ sinh
            </button>
          </div>
            </div>
          </div>

          <div className="saas-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                <Users className="h-4 w-4 text-[#1D4ED8]" />
                <span>
                  Danh sách võ sinh ({filtered.length}/{students.length})
                </span>
              </div>
              <span className="text-[11px] text-[#64748B]">
                Bấm vào ảnh thẻ 3×4 để xem phóng to hoặc tải file nộp thi lên đai / thi đấu
              </span>
            </div>

            {tableState === 'loading' ? (
              <TableSkeleton rows={8} cols={7} />
            ) : tableState === 'empty' || paginated.length === 0 ? (
              <EmptyState
                title="Chưa có võ sinh nào phù hợp"
                description="Hãy thêm võ sinh mới, gửi link Form đăng ký cho phụ huynh hoặc thay đổi bộ lọc."
                actionLabel="Thêm võ sinh đầu tiên"
                onAction={() => {
                  setTableState('data');
                  openAddModal();
                }}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                        <th className="px-5 py-3">Võ sinh &amp; Ảnh thẻ</th>
                        <th className="px-4 py-3">Năm sinh</th>
                        <th className="px-4 py-3">Cấp đai</th>
                        <th className="px-4 py-3">Lớp đang tập</th>
                        <th className="px-4 py-3">Phụ huynh &amp; SĐT</th>
                        <th className="px-4 py-3">Trạng thái phí</th>
                        <th className="px-5 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] text-xs">
                      {paginated.map((st) => {
                        const belt = beltRanks.find((b) => b.id === st.beltId);
                        const cls = classes.find((c) => c.id === st.classId);
                        const hasSiblings = (siblingCounts[st.parentId] ?? 0) > 1;
                        return (
                          <tr key={st.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                {st.photoData ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewPhoto({
                                        photoData: st.photoData!,
                                        code: st.code,
                                        fullName: st.fullName,
                                      })
                                    }
                                    title="Xem & tải ảnh thẻ 3x4"
                                    className="h-11 w-8.5 shrink-0 overflow-hidden rounded-md border border-[#93C5FD] bg-white hover:ring-2 hover:ring-[#1D4ED8]"
                                  >
                                    <img
                                      src={st.photoData}
                                      alt={`Ảnh thẻ ${st.fullName}`}
                                      className="h-full w-full object-cover"
                                    />
                                  </button>
                                ) : (
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-xs font-bold text-[#1D4ED8] border border-[#BFDBFE]">
                                    {getInitials(st.fullName)}
                                  </div>
                                )}
                                <div>
                                  <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                                    <span>{st.fullName}</span>
                                    {st.photoData && (
                                      <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 text-[10px] font-semibold text-[#15803D]">
                                        Có ảnh 3×4
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {st.code} • {st.gender}
                                    {st.medicalNote !== 'Bình thường' && (
                                      <span className="ml-1.5 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-medium text-[#B45309]">
                                        Lưu ý y tế
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 tabular-nums text-[#334155]">
                              {st.birthYear}
                            </td>
                            <td className="px-4 py-3">
                              {belt && <BeltBadge name={belt.name} colorKey={belt.colorKey} />}
                            </td>
                            <td className="px-4 py-3 text-[#334155]">{cls?.name}</td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-[#0F172A] flex items-center gap-1.5">
                                <span>{st.parentName}</span>
                                {hasSiblings && (
                                  <span
                                    title="Anh/chị/em ruột chung 1 tài khoản phụ huynh"
                                    className="rounded bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]"
                                  >
                                    Gia đình {siblingCounts[st.parentId]} con
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#64748B] tabular-nums">
                                {st.parentPhone}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <FeeStatusBadge status={st.feeStatus} />
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onOpenParentLink(st.parentLinkSlug || st.id)}
                                  title="Mở Link phụ huynh (mobile)"
                                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#334155] hover:bg-[#F1F5F9]"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  Link PH
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(st)}
                                  className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] font-medium text-[#334155] hover:bg-[#F1F5F9]"
                                >
                                  <Edit3 className="h-3 w-3" />
                                  Sửa
                                </button>
                              </div>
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
                    {Math.min(safePage * PAGE_SIZE, filtered.length)} trên tổng số{' '}
                    <strong>{filtered.length}</strong> võ sinh
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] disabled:opacity-40 hover:bg-[#F8FAFC]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Trước
                    </button>
                    <span className="px-2 font-semibold text-[#0F172A] tabular-nums">
                      Trang {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] disabled:opacity-40 hover:bg-[#F8FAFC]"
                    >
                      Sau <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ================================================================= */}
      {/* TAB 2: ĐƠN PHỤ HUYNH ĐĂNG KÝ LUYỆN TẬP MỚI (KÈM ẢNH THẺ 3x4)      */}
      {/* ================================================================= */}
      {activeTab === 'registrations' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#1E3A8A]">
            <div>
              <strong>Link Form đăng ký dành cho phụ huynh mới:</strong>{' '}
              <code className="font-mono font-bold text-[#1D4ED8]">{registerUrl}</code>
              <p className="mt-0.5 text-[11px] text-[#3B82F6]">
                Phụ huynh tự điền thông tin con em &amp; tải ảnh thẻ 3×4. Chủ nhiệm CLB kiểm tra lại lớp xếp vào rồi bấm Duyệt để tạo hồ sơ võ sinh và phiếu học phí cố định.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyRegisterLink}
              className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] shrink-0"
            >
              Copy link gửi phụ huynh
            </button>
          </div>

          {registrations.length === 0 ? (
            <div className="saas-card">
              <EmptyState
                title="Chưa có đơn đăng ký nào từ phụ huynh"
                description="Bấm 'Copy link Form đăng ký cho PH' gửi qua Zalo hoặc bấm 'Mở Form' để tự điền thử 1 hồ sơ võ sinh kèm ảnh thẻ 3×4."
                actionLabel="Mở Form đăng ký thử ngay"
                onAction={() => window.open(registerUrl, '_blank', 'noopener')}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {registrations.map((reg) => {
                const choice = getRegChoice(reg);
                const isPending = reg.status === 'pending';

                return (
                  <div
                    key={reg.id}
                    className={`saas-card p-5 flex flex-col md:flex-row gap-5 ${
                      isPending ? 'border-[#93C5FD]' : 'opacity-80'
                    }`}
                  >
                    {/* Ảnh thẻ 3x4 */}
                    <div className="flex flex-col items-center gap-2 shrink-0">
                      <div className="h-36 w-[108px] overflow-hidden rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center">
                        {reg.photoData ? (
                          <img
                            src={reg.photoData}
                            alt={`Ảnh thẻ ${reg.fullName}`}
                            onClick={() =>
                              setPreviewPhoto({
                                photoData: reg.photoData!,
                                code: reg.id,
                                fullName: reg.fullName,
                              })
                            }
                            className="h-full w-full object-cover cursor-pointer"
                          />
                        ) : (
                          <div className="text-center text-[11px] text-[#94A3B8] p-2">
                            <Camera className="h-5 w-5 mx-auto mb-1" />
                            Chưa có ảnh thẻ
                          </div>
                        )}
                      </div>
                      {reg.photoData && (
                        <button
                          type="button"
                          onClick={() => downloadIdPhoto(reg.photoData!, reg.id, reg.fullName)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                        >
                          <Download className="h-3 w-3" /> Tải ảnh 3×4
                        </button>
                      )}
                    </div>

                    {/* Thông tin chi tiết hồ sơ */}
                    <div className="flex-1 space-y-3 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-[#0F172A]">
                              {reg.fullName}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                reg.status === 'pending'
                                  ? 'bg-[#FEF3C7] text-[#B45309]'
                                  : reg.status === 'approved'
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : 'bg-[#FEE2E2] text-[#B91C1C]'
                              }`}
                            >
                              {reg.status === 'pending'
                                ? 'Chờ Chủ CLB duyệt'
                                : reg.status === 'approved'
                                ? 'Đã tiếp nhận vào CLB'
                                : 'Đã từ chối'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">
                            Gửi lúc: {reg.submittedAt} • Ngày sinh: {reg.birthDate} ({reg.gender})
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                        <div>
                          <span className="text-[10px] text-[#64748B] block">Phụ huynh &amp; SĐT Zalo</span>
                          <span className="font-bold text-[#0F172A]">{reg.parentName}</span>
                          <span className="block font-mono text-[#1D4ED8] font-semibold">{reg.parentPhone}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748B] block">Ghi chú y tế / Dị ứng</span>
                          <span className="font-medium text-[#0F172A]">{reg.medicalNote}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748B] block">Người được phép đón</span>
                          <span className="font-medium text-[#0F172A]">{reg.authorizedPickup}</span>
                        </div>
                        {reg.note && (
                          <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-[#E2E8F0]">
                            <span className="text-[10px] text-[#64748B] block">Ghi chú của phụ huynh</span>
                            <span className="text-[#334155]">{reg.note}</span>
                          </div>
                        )}
                      </div>

                      {/* Chọn/Xác nhận Lớp & Cấp đai trước khi duyệt */}
                      {isPending && (
                        <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                          <div className="flex flex-wrap items-center gap-2.5 flex-1">
                            <div>
                              <label className="block text-[10px] font-semibold text-[#64748B] mb-1">
                                Xác nhận Cấp đai
                              </label>
                              <select
                                value={choice.beltId}
                                onChange={(e) =>
                                  setRegOverrides((prev) => ({
                                    ...prev,
                                    [reg.id]: { ...choice, beltId: e.target.value },
                                  }))
                                }
                                className="saas-input px-2.5 py-1.5 text-xs"
                              >
                                {beltRanks.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="min-w-[220px] flex-1 max-w-sm">
                              <label className="block text-[10px] font-semibold text-[#64748B] mb-1">
                                Xác nhận Lớp xếp vào
                              </label>
                              <select
                                value={choice.classId}
                                onChange={(e) =>
                                  setRegOverrides((prev) => ({
                                    ...prev,
                                    [reg.id]: { ...choice, classId: e.target.value },
                                  }))
                                }
                                className="saas-input w-full px-2.5 py-1.5 text-xs"
                              >
                                {classes.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name} ({c.monthlyFixedFee.toLocaleString('vi-VN')}đ/tháng)
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void rejectRegistration(reg.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Từ chối
                            </button>
                            <button
                              type="button"
                              onClick={() => void approveRegistration(reg.id, choice)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803D]"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Duyệt &amp; Tiếp nhận võ sinh
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Thêm / Sửa Võ sinh (có Upload Ảnh thẻ 3x4) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStudent ? 'Cập nhật hồ sơ võ sinh' : 'Thêm võ sinh mới'}
        subtitle="Điền thông tin võ sinh, phụ huynh, ghi chú y tế và ảnh thẻ 3×4 phục vụ thi lên đai / thi đấu."
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              form="student-form"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              {editingStudent ? 'Lưu thay đổi' : 'Lưu hồ sơ võ sinh'}
            </button>
          </>
        }
      >
        <form id="student-form" onSubmit={handleSave} className="space-y-4 text-xs">
          {/* Upload / Preview Ảnh thẻ 3x4 */}
          <div className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div
              onClick={() => photoInputRef.current?.click()}
              className="flex h-28 w-[84px] shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-[#94A3B8] bg-white hover:border-[#1D4ED8]"
            >
              {formState.photoData ? (
                <img
                  src={formState.photoData}
                  alt="Ảnh thẻ 3x4"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center text-[10px] text-[#64748B] p-1">
                  <Camera className="h-4 w-4 mx-auto text-[#1D4ED8] mb-0.5" />
                  Ảnh 3×4
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <div className="font-bold text-[#0F172A]">
                Ảnh thẻ 3×4 (dùng cho hồ sơ thi lên đai &amp; thi đấu)
              </div>
              <p className="text-[11px] text-[#64748B]">
                Tự động cắt chuẩn tỉ lệ 3:4. Có thể tải xuống ảnh thẻ bất cứ lúc nào.
              </p>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handleStudentPhotoUpload}
                className="hidden"
              />
              <div className="flex flex-wrap gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                >
                  <Camera className="h-3 w-3" />
                  {formState.photoData ? 'Đổi ảnh thẻ' : 'Tải ảnh thẻ 3×4'}
                </button>
                {formState.photoData && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        downloadIdPhoto(
                          formState.photoData,
                          editingStudent?.code || 'NEW',
                          formState.fullName || 'VoSinh'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155]"
                    >
                      <Download className="h-3 w-3" /> Tải xuống
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormState((prev) => ({ ...prev, photoData: '' }))}
                      className="inline-flex items-center gap-1 rounded-md border border-[#FCA5A5] bg-white px-2 py-1 text-[11px] font-semibold text-[#DC2626]"
                    >
                      <Trash2 className="h-3 w-3" /> Xóa
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Họ và tên võ sinh *
              </label>
              <input
                type="text"
                required
                value={formState.fullName}
                onChange={(e) => setFormState({ ...formState, fullName: e.target.value })}
                placeholder="VD: Nguyễn Gia Bảo"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Ngày sinh (dd/mm/yyyy) *
              </label>
              <input
                type="text"
                required
                value={formState.birthDate}
                onChange={(e) => setFormState({ ...formState, birthDate: e.target.value })}
                placeholder="15/05/2016"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Giới tính</label>
              <select
                value={formState.gender}
                onChange={(e) =>
                  setFormState({ ...formState, gender: e.target.value as 'Nam' | 'Nữ' })
                }
                className="saas-input w-full px-3 py-2"
              >
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Cấp đai hiện tại</label>
              <select
                value={formState.beltId}
                onChange={(e) => setFormState({ ...formState, beltId: e.target.value })}
                className="saas-input w-full px-3 py-2"
              >
                {beltRanks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#334155] mb-1">Lớp theo cấp đai</label>
              <select
                value={formState.classId}
                onChange={(e) => setFormState({ ...formState, classId: e.target.value })}
                className="saas-input w-full px-3 py-2"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — Học phí cố định: {c.monthlyFixedFee.toLocaleString('vi-VN')}đ/tháng
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Họ tên phụ huynh *
              </label>
              <input
                type="text"
                required
                value={formState.parentName}
                onChange={(e) => setFormState({ ...formState, parentName: e.target.value })}
                placeholder="VD: Anh Nguyễn Văn An"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Số điện thoại phụ huynh (Zalo) *
              </label>
              <input
                type="text"
                required
                value={formState.parentPhone}
                onChange={(e) => setFormState({ ...formState, parentPhone: e.target.value })}
                placeholder="0905 xxx xxx"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Ghi chú y tế / Dị ứng
              </label>
              <input
                type="text"
                value={formState.medicalNote}
                onChange={(e) => setFormState({ ...formState, medicalNote: e.target.value })}
                placeholder="Bình thường / Hen suyễn nhẹ..."
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Người được phép đón võ sinh
              </label>
              <input
                type="text"
                value={formState.authorizedPickup}
                onChange={(e) =>
                  setFormState({ ...formState, authorizedPickup: e.target.value })
                }
                placeholder="VD: Ba, Mẹ hoặc Ông nội"
                className="saas-input w-full px-3 py-2"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Modal phóng to & tải ảnh thẻ 3x4 */}
      <Modal
        open={!!previewPhoto}
        onClose={() => setPreviewPhoto(null)}
        title={`Ảnh thẻ 3×4 — ${previewPhoto?.fullName ?? ''}`}
        subtitle={`Mã: ${previewPhoto?.code ?? ''} • Chuẩn 300×400px (tỉ lệ 3:4) phục vụ hồ sơ thi thăng đai & thi đấu`}
        maxWidthClass="max-w-sm"
        footer={
          previewPhoto && (
            <>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadIdPhoto(
                    previewPhoto.photoData,
                    previewPhoto.code,
                    previewPhoto.fullName
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Download className="h-4 w-4" />
                Tải ảnh thẻ 3×4
              </button>
            </>
          )
        }
      >
        {previewPhoto && (
          <div className="flex justify-center">
            <img
              src={previewPhoto.photoData}
              alt={`Ảnh thẻ ${previewPhoto.fullName}`}
              className="w-60 h-80 rounded-xl object-cover border border-[#CBD5E1] shadow-md"
            />
          </div>
        )}
      </Modal>

      {/* Modal Import Excel */}
      <Modal
        open={importModalOpen}
        onClose={() => !importing && setImportModalOpen(false)}
        title="Import danh sách võ sinh từ Excel"
        subtitle={importFileName ? `Tệp: ${importFileName} • Tìm thấy ${importRows.length} võ sinh hợp lệ` : 'Xem trước dữ liệu trước khi lưu vào hệ thống'}
        footer={
          <>
            <button
              type="button"
              disabled={importing}
              onClick={() => setImportModalOpen(false)}
              className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={importing || importRows.length === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              {importing ? 'Đang import...' : `Xác nhận Import (${importRows.length} võ sinh)`}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          {importError && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
              {importError}
            </div>
          )}
          {importRows.length > 0 && (
            <div className="max-h-72 overflow-auto rounded-lg border border-[#E2E8F0]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] text-[#475569] sticky top-0">
                  <tr>
                    <th className="px-3 py-2 font-semibold">#</th>
                    <th className="px-3 py-2 font-semibold">Họ và tên</th>
                    <th className="px-3 py-2 font-semibold">Ngày sinh</th>
                    <th className="px-3 py-2 font-semibold">Lớp</th>
                    <th className="px-3 py-2 font-semibold">Cấp đai</th>
                    <th className="px-3 py-2 font-semibold">SĐT PH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {importRows.slice(0, 50).map((r, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 text-[#64748B]">{idx + 1}</td>
                      <td className="px-3 py-2 font-semibold text-[#0F172A]">{r.fullName}</td>
                      <td className="px-3 py-2 text-[#475569]">{r.birthDate || '—'}</td>
                      <td className="px-3 py-2 text-[#475569]">{r.className || 'Mặc định'}</td>
                      <td className="px-3 py-2 text-[#475569]">{r.beltName || 'Đai đầu'}</td>
                      <td className="px-3 py-2 text-[#475569]">{r.parentPhone || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
