/**
 * ============================================================================
 * DỮ LIỆU MẪU (MOCK DATA) — DÙNG CHO BẢN DEMO GIAO DIỆN
 * Toàn bộ tên CLB, võ sinh, phụ huynh, SĐT, ngân hàng, số liệu dưới đây là
 * dữ liệu giả lập kiểu Việt Nam (khu vực Huế – Đà Nẵng), KHÔNG phải số liệu thật.
 * ============================================================================
 */

import type {
  AdminAuditLog,
  AttendanceRecord,
  AttendanceStatus,
  BeltExam,
  BeltRank,
  ClassSessionSlot,
  ClubAccount,
  ClubAnnouncement,
  ClubSettings,
  Coach,
  FeeStatus,
  InvoiceLineItem,
  KarateClass,
  ReminderLog,
  ReminderMilestone,
  Student,
  TuitionInvoice,
} from '../types';

export const CURRENT_MONTH_LABEL = '12/2026';
export const TODAY_DATE_STR = '02/12/2026';

export const INITIAL_BELT_RANKS: BeltRank[] = [
  { id: 'belt-white', name: 'Đai Trắng', colorKey: 'white', order: 1, minSessionsRequired: 16 },
  { id: 'belt-yellow', name: 'Đai Vàng', colorKey: 'yellow', order: 2, minSessionsRequired: 20 },
  { id: 'belt-green', name: 'Đai Xanh lá', colorKey: 'green', order: 3, minSessionsRequired: 24 },
  { id: 'belt-blue', name: 'Đai Xanh dương', colorKey: 'blue', order: 4, minSessionsRequired: 28 },
  { id: 'belt-brown', name: 'Đai Nâu', colorKey: 'brown', order: 5, minSessionsRequired: 36 },
  { id: 'belt-black', name: 'Đai Đen', colorKey: 'black', order: 6, minSessionsRequired: 48 },
];

export const INITIAL_COACHES: Coach[] = [
  {
    id: 'hlv-1',
    name: 'HLV Nguyễn Văn Hùng',
    rank: 'Đai Đen 4 Đẳng',
    phone: '0905 112 889',
    role: 'Chủ nhiệm CLB / HLV Trưởng',
  },
  {
    id: 'hlv-2',
    name: 'HLV Trần Minh Tuấn',
    rank: 'Đai Đen 2 Đẳng',
    phone: '0914 338 204',
    role: 'HLV Phụ trách lớp Căn bản & Trung cấp',
  },
];

// 4 lớp theo cấp đai — MỖI LỚP 1 MỨC HỌC PHÍ CỐ ĐỊNH THEO THÁNG (400.000đ – 600.000đ)
export const INITIAL_CLASSES: KarateClass[] = [
  {
    id: 'cls-1',
    name: 'Lớp Căn bản (Đai Trắng – Vàng)',
    beltRange: 'Đai Trắng – Đai Vàng',
    coachId: 'hlv-2',
    monthlyFixedFee: 400000,
    scheduleSummary: 'Thứ 2, 4, 6 • 17:30 – 19:00',
    court: 'Sân A (Chính)',
    maxCapacity: 22,
  },
  {
    id: 'cls-2',
    name: 'Lớp Trung cấp 1 (Đai Xanh lá)',
    beltRange: 'Đai Xanh lá',
    coachId: 'hlv-2',
    monthlyFixedFee: 450000,
    scheduleSummary: 'Thứ 3, 5, 7 • 17:30 – 19:00',
    court: 'Sân A (Chính)',
    maxCapacity: 20,
  },
  {
    id: 'cls-3',
    name: 'Lớp Trung cấp 2 (Đai Xanh dương)',
    beltRange: 'Đai Xanh dương',
    coachId: 'hlv-1',
    monthlyFixedFee: 500000,
    scheduleSummary: 'Thứ 2, 4, 6 • 19:00 – 20:30',
    court: 'Sân A (Chính)',
    maxCapacity: 18,
  },
  {
    id: 'cls-4',
    name: 'Lớp Nâng cao (Đai Nâu – Đen)',
    beltRange: 'Đai Nâu – Đai Đen',
    coachId: 'hlv-1',
    monthlyFixedFee: 600000,
    scheduleSummary: 'Thứ 3, 5, 7 • 19:00 – 20:30',
    court: 'Sân B (Thi đấu)',
    maxCapacity: 16,
  },
];

export const INITIAL_SESSION_SLOTS: ClassSessionSlot[] = [
  // Lớp 1: T2-T4-T6 17:30-19:00 Sân A
  { id: 'slot-1', classId: 'cls-1', dayOfWeek: 2, startTime: '17:30', endTime: '19:00', court: 'Sân A (Chính)', coachId: 'hlv-2' },
  { id: 'slot-2', classId: 'cls-1', dayOfWeek: 4, startTime: '17:30', endTime: '19:00', court: 'Sân A (Chính)', coachId: 'hlv-2' },
  { id: 'slot-3', classId: 'cls-1', dayOfWeek: 6, startTime: '17:30', endTime: '19:00', court: 'Sân A (Chính)', coachId: 'hlv-2' },
  // Lớp 2: T3-T5-T7 17:30-19:00 Sân A
  { id: 'slot-4', classId: 'cls-2', dayOfWeek: 3, startTime: '17:30', endTime: '19:00', court: 'Sân A (Chính)', coachId: 'hlv-2' },
  { id: 'slot-5', classId: 'cls-2', dayOfWeek: 5, startTime: '17:30', endTime: '19:00', court: 'Sân A (Chính)', coachId: 'hlv-2' },
  { id: 'slot-6', classId: 'cls-2', dayOfWeek: 7, startTime: '17:30', endTime: '19:00', court: 'Sân A (Chính)', coachId: 'hlv-2' },
  // Lớp 3: T2-T4-T6 19:00-20:30 Sân A
  { id: 'slot-7', classId: 'cls-3', dayOfWeek: 2, startTime: '19:00', endTime: '20:30', court: 'Sân A (Chính)', coachId: 'hlv-1' },
  { id: 'slot-8', classId: 'cls-3', dayOfWeek: 4, startTime: '19:00', endTime: '20:30', court: 'Sân A (Chính)', coachId: 'hlv-1' },
  { id: 'slot-9', classId: 'cls-3', dayOfWeek: 6, startTime: '19:00', endTime: '20:30', court: 'Sân A (Chính)', coachId: 'hlv-1' },
  // Lớp 4: T3-T5-T7 19:00-20:30 Sân B
  { id: 'slot-10', classId: 'cls-4', dayOfWeek: 3, startTime: '19:00', endTime: '20:30', court: 'Sân B (Thi đấu)', coachId: 'hlv-1' },
  { id: 'slot-11', classId: 'cls-4', dayOfWeek: 5, startTime: '19:00', endTime: '20:30', court: 'Sân B (Thi đấu)', coachId: 'hlv-1' },
  { id: 'slot-12', classId: 'cls-4', dayOfWeek: 7, startTime: '19:00', endTime: '20:30', court: 'Sân B (Thi đấu)', coachId: 'hlv-1' },
];

// Danh sách 60 võ sinh mẫu thực tế Việt Nam (phân bổ: 18 + 16 + 14 + 12 = 60 võ sinh)
// Có các cặp anh/chị/em ruột dùng chung 1 tài khoản phụ huynh (parentId giống nhau)
interface RawStudentSeed {
  name: string;
  gender: 'Nam' | 'Nữ';
  birthYear: number;
  classId: string;
  beltId: string;
  parentId?: string;
  parentName: string;
  parentPhone: string;
  feeStatus: FeeStatus;
  consecutiveAbsences?: number;
  medicalNote?: string;
  totalSessionsInBelt: number;
  sessionsThisMonth: number;
  absencesThisMonth: number;
}

const RAW_STUDENT_SEEDS: RawStudentSeed[] = [
  // === LỚP 1: Căn bản (Đai Trắng – Vàng) — 18 võ sinh ===
  { name: 'Nguyễn Minh Khang', gender: 'Nam', birthYear: 2016, classId: 'cls-1', beltId: 'belt-yellow', parentId: 'ph-01', parentName: 'Anh Nguyễn Văn Nam', parentPhone: '0905 234 811', feeStatus: 'unpaid', totalSessionsInBelt: 22, sessionsThisMonth: 10, absencesThisMonth: 1, medicalNote: 'Dị ứng nhẹ phấn hoa' },
  { name: 'Nguyễn Bảo An', gender: 'Nữ', birthYear: 2018, classId: 'cls-1', beltId: 'belt-white', parentId: 'ph-01', parentName: 'Anh Nguyễn Văn Nam', parentPhone: '0905 234 811', feeStatus: 'paid', totalSessionsInBelt: 18, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Trần Gia Huy', gender: 'Nam', birthYear: 2015, classId: 'cls-1', beltId: 'belt-yellow', parentName: 'Chị Lê Thị Thu Hà', parentPhone: '0913 442 190', feeStatus: 'paid', totalSessionsInBelt: 24, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Lê Ngọc Khánh Chi', gender: 'Nữ', birthYear: 2017, classId: 'cls-1', beltId: 'belt-white', parentName: 'Anh Lê Quang Dũng', parentPhone: '0935 881 203', feeStatus: 'overdue', consecutiveAbsences: 3, totalSessionsInBelt: 11, sessionsThisMonth: 5, absencesThisMonth: 4 },
  { name: 'Phạm Đức Anh', gender: 'Nam', birthYear: 2016, classId: 'cls-1', beltId: 'belt-white', parentName: 'Chị Phạm Thị Mai', parentPhone: '0982 119 445', feeStatus: 'paid', totalSessionsInBelt: 19, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Hoàng Nhật Minh', gender: 'Nam', birthYear: 2015, classId: 'cls-1', beltId: 'belt-yellow', parentName: 'Anh Hoàng Văn Sơn', parentPhone: '0905 771 312', feeStatus: 'unpaid', totalSessionsInBelt: 21, sessionsThisMonth: 9, absencesThisMonth: 2 },
  { name: 'Võ Thảo Vy', gender: 'Nữ', birthYear: 2017, classId: 'cls-1', beltId: 'belt-white', parentName: 'Chị Võ Thị Kim Oanh', parentPhone: '0914 605 721', feeStatus: 'paid', totalSessionsInBelt: 17, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Đặng Quốc Bảo', gender: 'Nam', birthYear: 2016, classId: 'cls-1', beltId: 'belt-yellow', parentName: 'Anh Đặng Hữu Phước', parentPhone: '0934 229 804', feeStatus: 'paid', totalSessionsInBelt: 25, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Bùi Hoàng Phúc', gender: 'Nam', birthYear: 2017, classId: 'cls-1', beltId: 'belt-white', parentName: 'Chị Bùi Thị Hạnh', parentPhone: '0976 312 690', feeStatus: 'unpaid', consecutiveAbsences: 2, totalSessionsInBelt: 13, sessionsThisMonth: 7, absencesThisMonth: 3 },
  { name: 'Đỗ Phương Linh', gender: 'Nữ', birthYear: 2016, classId: 'cls-1', beltId: 'belt-yellow', parentName: 'Anh Đỗ Thanh Tùng', parentPhone: '0905 642 118', feeStatus: 'paid', totalSessionsInBelt: 22, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Hồ Minh Quân', gender: 'Nam', birthYear: 2018, classId: 'cls-1', beltId: 'belt-white', parentName: 'Chị Hồ Thị Lan Anh', parentPhone: '0918 553 209', feeStatus: 'paid', totalSessionsInBelt: 16, sessionsThisMonth: 9, absencesThisMonth: 2 },
  { name: 'Ngô Tấn Phát', gender: 'Nam', birthYear: 2015, classId: 'cls-1', beltId: 'belt-yellow', parentName: 'Anh Ngô Văn Hiếu', parentPhone: '0935 904 117', feeStatus: 'paid', totalSessionsInBelt: 23, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Dương Gia Hân', gender: 'Nữ', birthYear: 2017, classId: 'cls-1', beltId: 'belt-white', parentName: 'Chị Dương Thị Ngọc', parentPhone: '0906 411 882', feeStatus: 'overdue', totalSessionsInBelt: 14, sessionsThisMonth: 8, absencesThisMonth: 2 },
  { name: 'Lý Thiên Ân', gender: 'Nam', birthYear: 2016, classId: 'cls-1', beltId: 'belt-yellow', parentName: 'Anh Lý Minh Trí', parentPhone: '0912 874 330', feeStatus: 'paid', totalSessionsInBelt: 20, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Trương Anh Kiệt', gender: 'Nam', birthYear: 2017, classId: 'cls-1', beltId: 'belt-white', parentName: 'Chị Trương Thị Thảo', parentPhone: '0989 201 547', feeStatus: 'paid', totalSessionsInBelt: 18, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Phan Bảo Ngọc', gender: 'Nữ', birthYear: 2016, classId: 'cls-1', beltId: 'belt-yellow', parentId: 'ph-16', parentName: 'Anh Phan Đức Thiện', parentPhone: '0905 339 762', feeStatus: 'paid', totalSessionsInBelt: 21, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Nguyễn Hải Đăng', gender: 'Nam', birthYear: 2018, classId: 'cls-1', beltId: 'belt-white', parentName: 'Chị Nguyễn Thị Quỳnh', parentPhone: '0932 618 409', feeStatus: 'unpaid', totalSessionsInBelt: 12, sessionsThisMonth: 8, absencesThisMonth: 2 },
  { name: 'Tôn Thất Gia Bảo', gender: 'Nam', birthYear: 2015, classId: 'cls-1', beltId: 'belt-yellow', parentName: 'Anh Tôn Thất Minh', parentPhone: '0905 882 145', feeStatus: 'paid', totalSessionsInBelt: 24, sessionsThisMonth: 11, absencesThisMonth: 0, medicalNote: 'Hen suyễn nhẹ, mang ống hít' },

  // === LỚP 2: Trung cấp 1 (Đai Xanh lá) — 16 võ sinh ===
  { name: 'Phan Hoàng Long', gender: 'Nam', birthYear: 2013, classId: 'cls-2', beltId: 'belt-green', parentId: 'ph-16', parentName: 'Anh Phan Đức Thiện', parentPhone: '0905 339 762', feeStatus: 'paid', totalSessionsInBelt: 27, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Trần Khánh Ngân', gender: 'Nữ', birthYear: 2014, classId: 'cls-2', beltId: 'belt-green', parentName: 'Chị Trần Thị Mỹ Linh', parentPhone: '0914 228 901', feeStatus: 'paid', totalSessionsInBelt: 26, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Lê Hoàng Việt', gender: 'Nam', birthYear: 2013, classId: 'cls-2', beltId: 'belt-green', parentName: 'Anh Lê Văn Hòa', parentPhone: '0905 449 231', feeStatus: 'unpaid', totalSessionsInBelt: 22, sessionsThisMonth: 9, absencesThisMonth: 2 },
  { name: 'Nguyễn Tuấn Kiệt', gender: 'Nam', birthYear: 2014, classId: 'cls-2', beltId: 'belt-green', parentName: 'Chị Nguyễn Thị Hồng', parentPhone: '0935 112 678', feeStatus: 'paid', totalSessionsInBelt: 28, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Phạm Quỳnh Anh', gender: 'Nữ', birthYear: 2014, classId: 'cls-2', beltId: 'belt-green', parentName: 'Anh Phạm Công Danh', parentPhone: '0983 554 912', feeStatus: 'overdue', consecutiveAbsences: 3, totalSessionsInBelt: 19, sessionsThisMonth: 6, absencesThisMonth: 4 },
  { name: 'Võ Minh Trí', gender: 'Nam', birthYear: 2013, classId: 'cls-2', beltId: 'belt-green', parentName: 'Chị Võ Thị Bích', parentPhone: '0905 667 340', feeStatus: 'paid', totalSessionsInBelt: 25, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Hoàng Gia Khánh', gender: 'Nam', birthYear: 2015, classId: 'cls-2', beltId: 'belt-green', parentName: 'Anh Hoàng Đức Mạnh', parentPhone: '0913 789 456', feeStatus: 'paid', totalSessionsInBelt: 24, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Đặng Thùy Dương', gender: 'Nữ', birthYear: 2014, classId: 'cls-2', beltId: 'belt-green', parentName: 'Chị Đặng Thị Hoa', parentPhone: '0934 901 234', feeStatus: 'unpaid', totalSessionsInBelt: 23, sessionsThisMonth: 9, absencesThisMonth: 1 },
  { name: 'Bùi Nhật Huy', gender: 'Nam', birthYear: 2013, classId: 'cls-2', beltId: 'belt-green', parentName: 'Anh Bùi Xuân Trường', parentPhone: '0977 345 678', feeStatus: 'paid', totalSessionsInBelt: 29, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Nguyễn Ngọc Diệp', gender: 'Nữ', birthYear: 2014, classId: 'cls-2', beltId: 'belt-green', parentName: 'Chị Nguyễn Thị Thanh', parentPhone: '0905 812 903', feeStatus: 'paid', totalSessionsInBelt: 26, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Huỳnh Tấn Dũng', gender: 'Nam', birthYear: 2013, classId: 'cls-2', beltId: 'belt-green', parentName: 'Anh Huỳnh Văn Lợi', parentPhone: '0915 432 876', feeStatus: 'unpaid', consecutiveAbsences: 2, totalSessionsInBelt: 20, sessionsThisMonth: 7, absencesThisMonth: 3 },
  { name: 'Đoàn Minh Khôi', gender: 'Nam', birthYear: 2014, classId: 'cls-2', beltId: 'belt-green', parentName: 'Chị Đoàn Thị Nga', parentPhone: '0935 678 123', feeStatus: 'paid', totalSessionsInBelt: 25, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Lê Thanh Trúc', gender: 'Nữ', birthYear: 2015, classId: 'cls-2', beltId: 'belt-green', parentName: 'Anh Lê Đình Trọng', parentPhone: '0906 234 567', feeStatus: 'paid', totalSessionsInBelt: 24, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Trần Quang Vinh', gender: 'Nam', birthYear: 2013, classId: 'cls-2', beltId: 'belt-green', parentName: 'Chị Trần Thị Yến', parentPhone: '0919 876 543', feeStatus: 'paid', totalSessionsInBelt: 27, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Mai Bảo Trâm', gender: 'Nữ', birthYear: 2014, classId: 'cls-2', beltId: 'belt-green', parentName: 'Anh Mai Văn Quang', parentPhone: '0984 123 789', feeStatus: 'paid', totalSessionsInBelt: 25, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Châu Minh Đạt', gender: 'Nam', birthYear: 2013, classId: 'cls-2', beltId: 'belt-green', parentName: 'Chị Châu Thị Hương', parentPhone: '0905 998 412', feeStatus: 'paid', totalSessionsInBelt: 26, sessionsThisMonth: 11, absencesThisMonth: 0 },

  // === LỚP 3: Trung cấp 2 (Đai Xanh dương) — 14 võ sinh ===
  { name: 'Nguyễn Quốc Khánh', gender: 'Nam', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Anh Nguyễn Hữu Tài', parentPhone: '0905 123 654', feeStatus: 'paid', totalSessionsInBelt: 32, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Trần Bảo Hân', gender: 'Nữ', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Chị Trần Thị Phương', parentPhone: '0913 567 890', feeStatus: 'unpaid', totalSessionsInBelt: 29, sessionsThisMonth: 9, absencesThisMonth: 2 },
  { name: 'Lê Anh Tuấn', gender: 'Nam', birthYear: 2011, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Anh Lê Văn Thắng', parentPhone: '0935 234 987', feeStatus: 'paid', totalSessionsInBelt: 34, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Phạm Gia Thịnh', gender: 'Nam', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Chị Phạm Thị Tuyết', parentPhone: '0982 654 321', feeStatus: 'paid', totalSessionsInBelt: 30, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Hoàng Khánh Ly', gender: 'Nữ', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Anh Hoàng Văn Thành', parentPhone: '0905 789 012', feeStatus: 'overdue', consecutiveAbsences: 2, totalSessionsInBelt: 24, sessionsThisMonth: 7, absencesThisMonth: 3 },
  { name: 'Võ Đức Duy', gender: 'Nam', birthYear: 2011, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Chị Võ Thị Dung', parentPhone: '0914 890 123', feeStatus: 'paid', totalSessionsInBelt: 31, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Đặng Minh Thư', gender: 'Nữ', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Anh Đặng Văn Khoa', parentPhone: '0934 345 612', feeStatus: 'paid', totalSessionsInBelt: 29, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Bùi Thành Đạt', gender: 'Nam', birthYear: 2011, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Chị Bùi Thị Loan', parentPhone: '0976 789 234', feeStatus: 'unpaid', totalSessionsInBelt: 27, sessionsThisMonth: 9, absencesThisMonth: 2 },
  { name: 'Nguyễn Hữu Nghĩa', gender: 'Nam', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Anh Nguyễn Văn Cường', parentPhone: '0905 321 876', feeStatus: 'paid', totalSessionsInBelt: 33, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Hồ Thảo Nguyên', gender: 'Nữ', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Chị Hồ Thị Bích Ngọc', parentPhone: '0918 456 789', feeStatus: 'paid', totalSessionsInBelt: 30, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Trương Quốc Hưng', gender: 'Nam', birthYear: 2011, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Anh Trương Văn Bình', parentPhone: '0935 876 543', feeStatus: 'paid', totalSessionsInBelt: 32, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Ngô Minh Anh', gender: 'Nữ', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Chị Ngô Thị Hằng', parentPhone: '0906 543 219', feeStatus: 'unpaid', totalSessionsInBelt: 26, sessionsThisMonth: 9, absencesThisMonth: 2 },
  { name: 'Đỗ Hoàng Nam', gender: 'Nam', birthYear: 2011, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Anh Đỗ Văn Hải', parentPhone: '0912 345 890', feeStatus: 'paid', totalSessionsInBelt: 31, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Phan Thanh Phong', gender: 'Nam', birthYear: 2012, classId: 'cls-3', beltId: 'belt-blue', parentName: 'Chị Phan Thị Cúc', parentPhone: '0989 678 432', feeStatus: 'paid', totalSessionsInBelt: 30, sessionsThisMonth: 10, absencesThisMonth: 1 },

  // === LỚP 4: Nâng cao (Đai Nâu – Đen) — 12 võ sinh ===
  { name: 'Nguyễn Hoàng Bách', gender: 'Nam', birthYear: 2010, classId: 'cls-4', beltId: 'belt-black', parentName: 'Anh Nguyễn Văn Hùng (PH)', parentPhone: '0905 456 781', feeStatus: 'paid', totalSessionsInBelt: 54, sessionsThisMonth: 12, absencesThisMonth: 0 },
  { name: 'Trần Nhật Linh', gender: 'Nữ', birthYear: 2010, classId: 'cls-4', beltId: 'belt-brown', parentName: 'Chị Trần Thị Kim Chi', parentPhone: '0914 567 812', feeStatus: 'paid', totalSessionsInBelt: 40, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Lê Đức Trọng', gender: 'Nam', birthYear: 2009, classId: 'cls-4', beltId: 'belt-black', parentName: 'Anh Lê Quang Huy', parentPhone: '0935 678 923', feeStatus: 'paid', totalSessionsInBelt: 58, sessionsThisMonth: 11, absencesThisMonth: 1 },
  { name: 'Phạm Minh Huyền', gender: 'Nữ', birthYear: 2010, classId: 'cls-4', beltId: 'belt-brown', parentName: 'Chị Phạm Thị Dung', parentPhone: '0982 789 034', feeStatus: 'unpaid', totalSessionsInBelt: 37, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Võ Quang Khải', gender: 'Nam', birthYear: 2009, classId: 'cls-4', beltId: 'belt-brown', parentName: 'Anh Võ Văn Tâm', parentPhone: '0905 890 145', feeStatus: 'paid', totalSessionsInBelt: 42, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Hoàng Anh Quân', gender: 'Nam', birthYear: 2010, classId: 'cls-4', beltId: 'belt-brown', parentName: 'Chị Hoàng Thị Mai', parentPhone: '0913 901 256', feeStatus: 'overdue', totalSessionsInBelt: 35, sessionsThisMonth: 8, absencesThisMonth: 2 },
  { name: 'Đặng Bảo Châu', gender: 'Nữ', birthYear: 2009, classId: 'cls-4', beltId: 'belt-black', parentName: 'Anh Đặng Minh Đức', parentPhone: '0934 012 367', feeStatus: 'paid', totalSessionsInBelt: 52, sessionsThisMonth: 12, absencesThisMonth: 0 },
  { name: 'Bùi Khánh Duy', gender: 'Nam', birthYear: 2010, classId: 'cls-4', beltId: 'belt-brown', parentName: 'Chị Bùi Thị Thúy', parentPhone: '0976 123 478', feeStatus: 'paid', totalSessionsInBelt: 39, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Nguyễn Tiến Đạt', gender: 'Nam', birthYear: 2008, classId: 'cls-4', beltId: 'belt-black', parentName: 'Anh Nguyễn Thanh Sơn', parentPhone: '0905 234 589', feeStatus: 'paid', totalSessionsInBelt: 60, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Tôn Nữ Diệu Hiền', gender: 'Nữ', birthYear: 2010, classId: 'cls-4', beltId: 'belt-brown', parentName: 'Chị Tôn Nữ Lan Phương', parentPhone: '0918 345 690', feeStatus: 'paid', totalSessionsInBelt: 38, sessionsThisMonth: 11, absencesThisMonth: 0 },
  { name: 'Lê Bảo Lâm', gender: 'Nam', birthYear: 2009, classId: 'cls-4', beltId: 'belt-brown', parentName: 'Anh Lê Văn Phong', parentPhone: '0935 456 701', feeStatus: 'paid', totalSessionsInBelt: 41, sessionsThisMonth: 10, absencesThisMonth: 1 },
  { name: 'Huỳnh Ngọc Ánh', gender: 'Nữ', birthYear: 2010, classId: 'cls-4', beltId: 'belt-brown', parentName: 'Chị Huỳnh Thị Liên', parentPhone: '0906 567 812', feeStatus: 'paid', totalSessionsInBelt: 39, sessionsThisMonth: 11, absencesThisMonth: 0 },
];

export const INITIAL_STUDENTS: Student[] = RAW_STUDENT_SEEDS.map((seed, index) => {
  const num = String(index + 1).padStart(2, '0');
  const day = String(((index * 7) % 26) + 2).padStart(2, '0');
  const month = String((index % 12) + 1).padStart(2, '0');
  return {
    id: `vs-${num}`,
    code: `VS26${num}`,
    fullName: seed.name,
    birthYear: seed.birthYear,
    birthDate: `${day}/${month}/${seed.birthYear}`,
    gender: seed.gender,
    beltId: seed.beltId,
    classId: seed.classId,
    parentId: seed.parentId ?? `ph-${num}`,
    parentName: seed.parentName,
    parentPhone: seed.parentPhone,
    medicalNote: seed.medicalNote ?? 'Bình thường',
    authorizedPickup: `${seed.parentName} (Phụ huynh)`,
    feeStatus: seed.feeStatus,
    sessionsThisMonth: seed.sessionsThisMonth,
    absencesThisMonth: seed.absencesThisMonth,
    consecutiveAbsences: seed.consecutiveAbsences ?? 0,
    totalSessionsInBelt: seed.totalSessionsInBelt,
    parentLinkSlug: `karate-mau-${num}`,
  };
});

// Tạo 60 phiếu học phí tháng 12/2026:
// QUYẾT ĐỊNH NGHIỆP VỤ 1 & 3:
// - Dòng 1 luôn là HỌC PHÍ CỐ ĐỊNH THEO THÁNG của lớp (không phụ thuộc số buổi đi tập).
// - Các khoản phụ (phí thi lên đai, võ phục, phí giải đấu) được cộng thêm thành dòng riêng.
export const INITIAL_INVOICES: TuitionInvoice[] = INITIAL_STUDENTS.map((student, idx) => {
  const cls = INITIAL_CLASSES.find((c) => c.id === student.classId)!;
  const items: InvoiceLineItem[] = [
    {
      id: `item-${student.id}-fixed`,
      label: `Học phí cố định tháng ${CURRENT_MONTH_LABEL} (${cls.name})`,
      category: 'fixed_tuition',
      amount: cls.monthlyFixedFee,
    },
  ];

  // Thêm khoản phụ tách riêng cho 1 số võ sinh (thi lên đai, võ phục, giải đấu)
  if (student.id === 'vs-01' || student.id === 'vs-02' || student.id === 'vs-03' || student.id === 'vs-06' || student.id === 'vs-08') {
    items.push({
      id: `item-${student.id}-exam`,
      label: 'Phí thi lên đai Quý IV/2026',
      category: 'belt_exam',
      amount: 250000,
    });
  }
  if (student.id === 'vs-05' || student.id === 'vs-17') {
    items.push({
      id: `item-${student.id}-uniform`,
      label: 'Võ phục Karate cotton (1 bộ)',
      category: 'uniform',
      amount: 320000,
    });
  }
  if (student.id === 'vs-49' || student.id === 'vs-51') {
    items.push({
      id: `item-${student.id}-tour`,
      label: 'Phí tham dự Giải Karate trẻ mở rộng',
      category: 'tournament',
      amount: 200000,
    });
  }

  const paidDay = String((idx % 4) + 1).padStart(2, '0');
  const isPaid = student.feeStatus === 'paid';

  return {
    id: `inv-${student.id}`,
    invoiceCode: `HP1226-${String(idx + 1).padStart(3, '0')}`,
    month: CURRENT_MONTH_LABEL,
    studentId: student.id,
    classId: student.classId,
    items,
    dueDate: '10/12/2026',
    status: student.feeStatus,
    paidDate: isPaid ? `${paidDay}/12/2026` : undefined,
    paymentMethod: isPaid ? (idx % 3 === 0 ? 'Tiền mặt' : 'Chuyển khoản VietQR') : undefined,
    reminderStopped: isPaid, // Đã đóng -> tự dừng nhắc ngay
  };
});

// Doanh thu học phí 6 tháng gần nhất (Dữ liệu mẫu)
export const MONTHLY_REVENUE_CHART_DATA = [
  { month: '07/2026', collected: 23800000, expected: 25200000 },
  { month: '08/2026', collected: 25400000, expected: 26400000 },
  { month: '09/2026', collected: 27900000, expected: 28500000 },
  { month: '10/2026', collected: 26600000, expected: 27800000 },
  { month: '11/2026', collected: 28200000, expected: 29100000 },
  { month: '12/2026', collected: 22450000, expected: 30440000 },
];

// Chuyên cần theo tuần (4 tuần gần nhất — Dữ liệu mẫu)
export const WEEKLY_ATTENDANCE_CHART_DATA = [
  { week: 'Tuần 1 (11/2026)', presentRate: 91, presentCount: 164, absentCount: 16 },
  { week: 'Tuần 2 (11/2026)', presentRate: 88, presentCount: 158, absentCount: 22 },
  { week: 'Tuần 3 (11/2026)', presentRate: 93, presentCount: 167, absentCount: 13 },
  { week: 'Tuần 4 (11/2026)', presentRate: 89, presentCount: 160, absentCount: 20 },
  { week: 'Tuần này (12/2026)', presentRate: 92, presentCount: 165, absentCount: 15 },
];

// Lịch sử điểm danh mẫu (Hôm nay 02/12/2026 là Thứ 4 -> Lớp 1 & Lớp 3 có ca tập)
function buildAttendanceEntries(classId: string, unexcusedIds: string[], excusedIds: string[]): Record<string, AttendanceStatus> {
  const entries: Record<string, AttendanceStatus> = {};
  INITIAL_STUDENTS.filter((s) => s.classId === classId).forEach((s) => {
    if (unexcusedIds.includes(s.id)) entries[s.id] = 'unexcused';
    else if (excusedIds.includes(s.id)) entries[s.id] = 'excused';
    else entries[s.id] = 'present';
  });
  return entries;
}

export const INITIAL_ATTENDANCE_RECORDS: AttendanceRecord[] = [
  {
    id: 'att-today-1',
    date: '02/12/2026',
    classId: 'cls-1',
    sessionTime: '17:30 – 19:00',
    coachId: 'hlv-2',
    entries: buildAttendanceEntries('cls-1', ['vs-04', 'vs-09'], ['vs-06']),
    completed: false,
  },
  {
    id: 'att-today-3',
    date: '02/12/2026',
    classId: 'cls-3',
    sessionTime: '19:00 – 20:30',
    coachId: 'hlv-1',
    entries: buildAttendanceEntries('cls-3', ['vs-39'], ['vs-42']),
    completed: false,
  },
  {
    id: 'att-prev-2',
    date: '01/12/2026',
    classId: 'cls-2',
    sessionTime: '17:30 – 19:00',
    coachId: 'hlv-2',
    entries: buildAttendanceEntries('cls-2', ['vs-23', 'vs-29'], []),
    completed: true,
  },
  {
    id: 'att-prev-4',
    date: '01/12/2026',
    classId: 'cls-4',
    sessionTime: '19:00 – 20:30',
    coachId: 'hlv-1',
    entries: buildAttendanceEntries('cls-4', [], ['vs-54']),
    completed: true,
  },
  {
    id: 'att-prev-1',
    date: '30/11/2026',
    classId: 'cls-1',
    sessionTime: '17:30 – 19:00',
    coachId: 'hlv-2',
    entries: buildAttendanceEntries('cls-1', ['vs-04', 'vs-09'], []),
    completed: true,
  },
];

export const INITIAL_REMINDER_MILESTONES: ReminderMilestone[] = [
  {
    id: 'rm-1',
    dayOfMonth: 1,
    title: 'Ngày 01 — Phát hành phiếu học phí tháng',
    description: 'Tự động gửi thông báo phiếu học phí cố định tháng kèm Link phụ huynh & mã VietQR.',
    channel: 'Zalo OA/ZNS',
    enabled: true,
  },
  {
    id: 'rm-2',
    dayOfMonth: 5,
    title: 'Ngày 05 — Nhắc lần 1 (nhẹ nhàng)',
    description: 'Chỉ gửi tới phụ huynh có trạng thái Chưa đóng phí. Bỏ qua ngay nếu đã đóng.',
    channel: 'Zalo OA/ZNS',
    enabled: true,
  },
  {
    id: 'rm-3',
    dayOfMonth: 10,
    title: 'Ngày 10 — Nhắc lần 2 (đến hạn đóng)',
    description: 'Gửi qua Zalo ZNS trước; nếu phụ huynh không dùng Zalo sau 2 giờ sẽ tự chuyển SMS dự phòng.',
    channel: 'Zalo -> SMS dự phòng',
    enabled: true,
  },
  {
    id: 'rm-4',
    dayOfMonth: 15,
    title: 'Ngày 15 — Nhắc quá hạn lần 3',
    description: 'Thông báo phiếu quá hạn cho phụ huynh & tổng hợp danh sách gửi Chủ nhiệm CLB.',
    channel: 'Zalo -> SMS dự phòng',
    enabled: true,
  },
];

export const INITIAL_REMINDER_LOGS: ReminderLog[] = [
  {
    id: 'log-1',
    timestamp: '02/12/2026 08:15',
    studentId: 'vs-01',
    studentName: 'Nguyễn Minh Khang',
    parentPhone: '0905 234 811',
    channel: 'Zalo ZNS',
    status: 'Đã xem',
    costVnd: 220,
    note: 'Thông báo phiếu học phí tháng 12/2026 (650.000đ)',
  },
  {
    id: 'log-2',
    timestamp: '02/12/2026 08:15',
    studentId: 'vs-04',
    studentName: 'Lê Ngọc Khánh Chi',
    parentPhone: '0935 881 203',
    channel: 'SMS dự phòng',
    status: 'Đã gửi',
    costVnd: 650,
    note: 'Zalo không nhận -> tự chuyển SMS nhắc quá hạn',
  },
  {
    id: 'log-3',
    timestamp: '02/12/2026 08:16',
    studentId: 'vs-03',
    studentName: 'Trần Gia Huy',
    parentPhone: '0913 442 190',
    channel: 'Zalo ZNS',
    status: 'Đã dừng (đã đóng phí)',
    costVnd: 0,
    note: 'Hệ thống tự động dừng nhắc vì phiếu đã thanh toán ngày 01/12/2026',
  },
  {
    id: 'log-4',
    timestamp: '01/12/2026 19:30',
    studentId: 'vs-23',
    studentName: 'Phạm Quỳnh Anh',
    parentPhone: '0983 554 912',
    channel: 'Zalo ZNS',
    status: 'Đã gửi',
    costVnd: 220,
    note: 'Nhắc quá hạn học phí tháng 12/2026 (450.000đ)',
  },
  {
    id: 'log-5',
    timestamp: '01/12/2026 08:05',
    studentId: 'vs-06',
    studentName: 'Hoàng Nhật Minh',
    parentPhone: '0905 771 312',
    channel: 'Zalo ZNS',
    status: 'Đã xem',
    costVnd: 220,
    note: 'Phát hành phiếu học phí tháng 12/2026 (650.000đ)',
  },
  {
    id: 'log-6',
    timestamp: '01/12/2026 08:04',
    studentId: 'vs-39',
    studentName: 'Hoàng Khánh Ly',
    parentPhone: '0905 789 012',
    channel: 'SMS dự phòng',
    status: 'Thất bại',
    costVnd: 0,
    note: 'Số thuê bao tạm khóa 1 chiều — cần HLV liên hệ trực tiếp',
  },
];

export const INITIAL_BELT_EXAMS: BeltExam[] = [
  {
    id: 'exam-q4-2026',
    title: 'Đợt thi lên đai Quý IV/2026 (Trắng → Vàng, Vàng → Xanh lá)',
    examDate: '20/12/2026',
    targetBeltIds: ['belt-white', 'belt-yellow'],
    targetBeltLabel: 'Đai Trắng → Vàng, Đai Vàng → Xanh lá',
    examFee: 250000,
    minSessionsRequired: 18,
    status: 'Sắp diễn ra',
    location: 'Sân A — Nhà Thi đấu CLB Karate [Mẫu]',
  },
  {
    id: 'exam-q3-2026',
    title: 'Đợt thi lên đai Quý III/2026 (Xanh lá → Xanh dương)',
    examDate: '15/09/2026',
    targetBeltIds: ['belt-green'],
    targetBeltLabel: 'Đai Xanh lá → Xanh dương',
    examFee: 250000,
    minSessionsRequired: 24,
    status: 'Đã hoàn thành',
    location: 'Sân A — Nhà Thi đấu CLB Karate [Mẫu]',
  },
];

export const INITIAL_ANNOUNCEMENTS: ClubAnnouncement[] = [
  {
    id: 'ann-1',
    date: '02/12/2026',
    title: 'Lịch thi lên đai Quý IV ngày 20/12/2026',
    content: 'Kính gửi quý phụ huynh, CLB tổ chức đợt thi lên đai vào sáng Chủ nhật 20/12/2026 tại Sân A. Võ sinh đủ từ 18 buổi tập trở lên sẽ có tên trong danh sách dự thi; lệ phí thi (250.000đ) đã được cộng thành dòng riêng trong phiếu học phí tháng 12.',
  },
  {
    id: 'ann-2',
    date: '28/11/2026',
    title: 'Lưu ý trang phục võ phục khi trời lạnh',
    content: 'Thời tiết Huế bắt đầu trở lạnh vào buổi tối, phụ huynh có thể cho võ sinh mặc áo giữ nhiệt trắng mỏng bên trong võ phục Karate để đảm bảo sức khỏe.',
  },
];

export const INITIAL_CLUB_SETTINGS: ClubSettings = {
  clubName: 'CLB Karate [Mẫu]',
  tagline: 'Rèn thể lực – Luyện kỷ luật – Nuôi dưỡng bản lĩnh cho võ sinh từ 6 đến 18 tuổi',
  address: '48 Nguyễn Huệ, TP. Huế (Địa chỉ mẫu)',
  phone: '0905 112 889',
  email: 'lienhe@clbkarate-mau.vn',
  zaloLink: 'zalo.me/clbkarate-mau',
  bankName: 'Vietcombank — CN Huế',
  bankAccountNumber: '0161001889922',
  bankAccountHolder: 'NGUYEN VAN HUNG - CLB KARATE MAU',
  transferTemplate: 'HP {THANG} {TEN_VO_SINH} {MA_VS}',
  reminderTemplate:
    'Kính chào quý phụ huynh {TEN_PHU_HUYNH}, CLB Karate [Mẫu] xin gửi phiếu học phí tháng {THANG} của võ sinh {TEN_VO_SINH} với tổng số tiền {SO_TIEN} (hạn đóng {HAN_DONG}). Quý phụ huynh xem chi tiết và mã VietQR tại: {LINK_PHU_HUYNH}. Nếu đã chuyển khoản xin bỏ qua tin này. Trân trọng!',
  absenceNoticeTemplate:
    'Kính chào quý phụ huynh {TEN_PHU_HUYNH}, võ sinh {TEN_VO_SINH} vắng buổi tập ca {CA_TAP} ngày {NGAY}. Phụ huynh vui lòng nhắn lại cho HLV nếu có lý do đột xuất. Trân trọng!',
};

// === DỮ LIỆU MẪU PHẦN 3A — ADMIN NỀN TẢNG (KHÔNG CÓ GIÁ TIỀN / GÓI CƯỚC / DOANH THU SAAS) ===
export const ADMIN_TRAFFIC_CHART_DATA = [
  { date: '26/11', landing: 310, clubPublic: 145, parentLink: 420 },
  { date: '27/11', landing: 285, clubPublic: 132, parentLink: 398 },
  { date: '28/11', landing: 340, clubPublic: 168, parentLink: 455 },
  { date: '29/11', landing: 295, clubPublic: 152, parentLink: 410 },
  { date: '30/11', landing: 412, clubPublic: 190, parentLink: 530 },
  { date: '01/12', landing: 488, clubPublic: 224, parentLink: 780 },
  { date: '02/12', landing: 520, clubPublic: 248, parentLink: 845 },
];

export const ADMIN_TRAFFIC_SOURCES = [
  { source: 'Zalo (chia sẻ link trực tiếp)', visits: 1840, share: 48 },
  { source: 'Facebook / Hội nhóm CLB', visits: 960, share: 25 },
  { source: 'Tìm kiếm Google', visits: 615, share: 16 },
  { source: 'Truy cập trực tiếp', visits: 420, share: 11 },
];

export const INITIAL_CLUB_ACCOUNTS: ClubAccount[] = [
  {
    id: 'acc-1',
    clubName: 'CLB Karate [Mẫu]',
    ownerName: 'HLV Nguyễn Văn Hùng',
    ownerPhone: '0905 112 889',
    city: 'TP. Huế',
    createdAt: '10/08/2026',
    expiresAt: '10/08/2027',
    status: 'active',
    studentCount: 60,
    features: {
      autoTuition: true,
      zaloReminder: true,
      smsFallback: true,
      beltExamModule: true,
      parentLink: true,
      publicClubPage: true,
    },
  },
  {
    id: 'acc-2',
    clubName: 'CLB Karate Phú Xuân [Mẫu]',
    ownerName: 'HLV Lê Đình Bảo',
    ownerPhone: '0914 221 908',
    city: 'TP. Huế',
    createdAt: '05/10/2026',
    expiresAt: '05/04/2027',
    status: 'active',
    studentCount: 74,
    features: {
      autoTuition: true,
      zaloReminder: true,
      smsFallback: false,
      beltExamModule: true,
      parentLink: true,
      publicClubPage: true,
    },
  },
  {
    id: 'acc-3',
    clubName: 'CLB Karate Hải Châu [Mẫu]',
    ownerName: 'HLV Phạm Quốc Việt',
    ownerPhone: '0935 774 319',
    city: 'Đà Nẵng',
    createdAt: '18/11/2026',
    expiresAt: '18/12/2026',
    status: 'trial',
    studentCount: 42,
    features: {
      autoTuition: true,
      zaloReminder: true,
      smsFallback: false,
      beltExamModule: true,
      parentLink: true,
      publicClubPage: false,
    },
  },
  {
    id: 'acc-4',
    clubName: 'CLB Karate Sơn Trà [Mẫu]',
    ownerName: 'HLV Võ Tấn Đạt',
    ownerPhone: '0905 883 210',
    city: 'Đà Nẵng',
    createdAt: '12/06/2026',
    expiresAt: '12/11/2026',
    status: 'expired_readonly',
    studentCount: 51,
    features: {
      autoTuition: false,
      zaloReminder: false,
      smsFallback: false,
      beltExamModule: true,
      parentLink: true,
      publicClubPage: true,
    },
  },
  {
    id: 'acc-5',
    clubName: 'CLB Võ cổ truyền Thanh Khê [Mẫu]',
    ownerName: 'HLV Trần Minh Quang',
    ownerPhone: '0913 552 804',
    city: 'Đà Nẵng',
    createdAt: '02/09/2026',
    expiresAt: '02/03/2027',
    status: 'locked',
    studentCount: 28,
    features: {
      autoTuition: false,
      zaloReminder: false,
      smsFallback: false,
      beltExamModule: false,
      parentLink: false,
      publicClubPage: false,
    },
  },
];

export const INITIAL_ADMIN_AUDIT_LOGS: AdminAuditLog[] = [
  {
    id: 'aud-1',
    timestamp: '02/12/2026 09:40',
    actor: 'Admin Vận hành 01',
    action: 'Gia hạn thủ công',
    targetClub: 'CLB Karate [Mẫu]',
    detail: 'Gia hạn trạng thái Đang hoạt động đến 10/08/2027',
  },
  {
    id: 'aud-2',
    timestamp: '01/12/2026 16:15',
    actor: 'Admin Vận hành 01',
    action: 'Bật tính năng',
    targetClub: 'CLB Karate Hải Châu [Mẫu]',
    detail: 'Bật công tắc "Đợt thi lên đai" cho tài khoản dùng thử',
  },
  {
    id: 'aud-3',
    timestamp: '29/11/2026 14:02',
    actor: 'Admin Kỹ thuật 02',
    action: 'Đặt lại mật khẩu',
    targetClub: 'CLB Karate Phú Xuân [Mẫu]',
    detail: 'Gửi mật khẩu tạm mới tới SĐT chủ tài khoản',
  },
  {
    id: 'aud-4',
    timestamp: '15/11/2026 10:22',
    actor: 'Admin Vận hành 01',
    action: 'Khóa tài khoản',
    targetClub: 'CLB Võ cổ truyền Thanh Khê [Mẫu]',
    detail: 'Tạm khóa theo yêu cầu tạm ngưng hoạt động mùa mưa',
  },
];
