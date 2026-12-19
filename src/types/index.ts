export type AppArea = 'landing' | 'club' | 'admin' | 'parent';

export type ClubPageId =
  | 'dashboard'
  | 'students'
  | 'coaches'
  | 'classes'
  | 'attendance'
  | 'tuition'
  | 'reminders'
  | 'belt-exams'
  | 'reports'
  | 'public-page'
  | 'settings';

export type AdminPageId =
  | 'analytics'
  | 'coach-accounts'
  | 'accounts'
  | 'revenue'
  | 'contacts'
  | 'features'
  | 'system-config'
  | 'logs';

export type BeltColorKey = 'white' | 'yellow' | 'green' | 'blue' | 'brown' | 'black';

export interface BeltRank {
  id: string;
  name: string;
  colorKey: BeltColorKey;
  order: number;
  minSessionsRequired: number;
}

export interface Coach {
  id: string;
  name: string;
  rank: string;
  phone: string;
  role: string;
  birthDate?: string;
  email?: string;
  specialty?: string;
  certificate?: string;
  experienceYears?: number;
  bio?: string;
  photoData?: string;
  status?: 'active' | 'inactive';
}

export interface CoachRegistration {
  id: string;
  submittedAt: string;
  fullName: string;
  birthDate: string;
  phone: string;
  email: string;
  rank: string;
  specialty: string;
  certificate: string;
  experienceYears: number;
  bio: string;
  photoData?: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedCoachId?: string;
  reviewedAt?: string;
}

export interface ClassSessionSlot {
  id: string;
  classId: string;
  dayOfWeek: 2 | 3 | 4 | 5 | 6 | 7 | 8; // 2 = Thứ 2 ... 8 = Chủ nhật
  startTime: string; // "17:30"
  endTime: string;   // "19:00"
  court: string;     // "Sân A" | "Sân B"
  coachId: string;
}

export interface KarateClass {
  id: string;
  name: string;
  beltRange: string;
  coachId: string;
  monthlyFixedFee: number; // HỌC PHÍ CỐ ĐỊNH THEO THÁNG (VND)
  scheduleSummary: string;
  court: string;
  maxCapacity: number;
}

export type FeeStatus = 'paid' | 'unpaid' | 'overdue';

export interface Student {
  id: string;
  code: string;
  fullName: string;
  birthYear: number;
  birthDate: string; // dd/mm/yyyy
  gender: 'Nam' | 'Nữ';
  beltId: string;
  classId: string;
  parentId: string;
  parentName: string;
  parentPhone: string;
  medicalNote: string;
  authorizedPickup: string;
  feeStatus: FeeStatus;
  sessionsThisMonth: number;
  absencesThisMonth: number;
  consecutiveAbsences: number;
  totalSessionsInBelt: number;
  parentLinkSlug: string;
  photoData?: string; // Ảnh thẻ 3x4 (Data URL) phục vụ hồ sơ thi lên đai / thi đấu
}

export interface ClubRegistration {
  id: string;
  submittedAt: string;
  fullName: string;
  birthDate: string;
  birthYear: number;
  gender: 'Nam' | 'Nữ';
  beltId: string;
  classId: string;
  parentName: string;
  parentPhone: string;
  medicalNote: string;
  authorizedPickup: string;
  note: string;
  photoData?: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedStudentId?: string;
  reviewedAt?: string;
}

export interface InvoiceLineItem {
  id: string;
  label: string;
  category: 'fixed_tuition' | 'belt_exam' | 'uniform' | 'tournament' | 'other';
  amount: number;
}

export interface TuitionInvoice {
  id: string;
  invoiceCode: string;
  month: string; // "12/2026"
  studentId: string;
  classId: string;
  items: InvoiceLineItem[]; // Luôn có dòng học phí cố định tháng + các khoản phụ tách riêng
  dueDate: string; // dd/mm/yyyy
  status: FeeStatus;
  paidDate?: string; // dd/mm/yyyy
  paymentMethod?: 'Chuyển khoản VietQR' | 'Tiền mặt';
  reminderStopped: boolean; // Quy tắc cứng: đã đóng => tự dừng nhắc
}

export type AttendanceStatus = 'present' | 'excused' | 'unexcused';

export interface AttendanceRecord {
  id: string;
  date: string; // dd/mm/yyyy
  classId: string;
  sessionTime: string;
  coachId: string;
  entries: Record<string, AttendanceStatus>;
  completed: boolean;
}

export interface ReminderMilestone {
  id: string;
  dayOfMonth: number;
  title: string;
  description: string;
  channel: 'Zalo OA/ZNS' | 'Zalo -> SMS dự phòng';
  enabled: boolean;
}

export interface ReminderLog {
  id: string;
  timestamp: string;
  studentId: string;
  studentName: string;
  parentPhone: string;
  channel: 'Zalo ZNS' | 'SMS dự phòng' | 'Zalo cá nhân (0đ)';
  status: 'Đã gửi' | 'Đã xem' | 'Thất bại' | 'Đã dừng (đã đóng phí)';
  costVnd: number;
  note: string;
}

export interface BeltExamCandidate {
  id: string;
  examId: string;
  studentId: string;
  currentBeltId: string;
  targetBeltId: string;
  eligibility: 'eligible' | 'special' | 'ineligible';
  examResult: 'pending' | 'passed' | 'failed';
  note: string;
}

export interface BeltExam {
  id: string;
  title: string;
  examDate: string; // dd/mm/yyyy
  targetBeltIds: string[];
  targetBeltLabel: string;
  examFee: number; // Cộng vào phiếu học phí tháng dưới dạng dòng phụ riêng
  minSessionsRequired: number;
  status: 'Sắp diễn ra' | 'Đã hoàn thành';
  location: string;
  candidates?: BeltExamCandidate[];
}

export interface ClubAnnouncement {
  id: string;
  date: string;
  title: string;
  content: string;
}

export interface ClubSettings {
  clubName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  zaloLink: string;
  bankBin?: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  transferTemplate: string;
  reminderTemplate: string;
  absenceNoticeTemplate: string;
}

export type TenantStatus = 'trial' | 'active' | 'expired_readonly' | 'locked';

export interface ClubServicePackage {
  id: string;
  name: string;
  maxStudents: number;
  priceK: number; // Đơn vị: nghìn đồng (VD: 499 = 499.000đ)
  billingCycle: 'year' | 'lifetime';
}

export interface ClubAccount {
  id: string;
  slug?: string;
  clubName: string;
  ownerName: string;
  ownerPhone: string;
  ownerEmail?: string;
  city: string;
  createdAt: string; // dd/mm/yyyy
  expiresAt: string; // dd/mm/yyyy | 'Vĩnh viễn'
  status: TenantStatus;
  monthlyFee?: number;
  packageId?: string;
  packageName?: string;
  maxStudents?: number;
  billingCycle?: 'year' | 'lifetime';
  packagePrice?: number;
  studentCount: number;
  coachAccountCount?: number;
  daysRemaining?: number;
  isExpiringSoon?: boolean;
  features: {
    autoTuition: boolean;
    zaloReminder: boolean;
    smsFallback: boolean;
    beltExamModule: boolean;
    parentLink: boolean;
    publicClubPage: boolean;
  };
}

export interface AdminCoachAccount {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  clubId: string;
  clubName: string;
  coachId: string | null;
  coachName: string;
  coachRank: string;
  classCount: number;
  accountStatus: 'active' | 'locked' | 'expired';
  expiresAt: string;
  monthlyFee: number;
  createdAt: string;
  lastLoginAt: string;
  daysRemaining: number;
  isExpiringSoon: boolean;
}

export interface CoachWithoutAccount {
  id: string;
  clubId: string;
  clubName: string;
  name: string;
  phone: string;
  email: string;
  rank: string;
}

export interface PlatformPayment {
  id: string;
  paidAt: string;
  billingMonth: string;
  targetType: 'coach' | 'club';
  targetId: string;
  targetName: string;
  clubId: string | null;
  clubName: string;
  actionType: 'new_account' | 'renewal' | 'manual';
  months: number;
  unitPrice: number;
  amount: number;
  paymentMethod: string;
  note: string;
  recordedBy: string;
  packageId?: string;
  packageName?: string;
  billingCycle?: 'year' | 'lifetime' | string;
}

export interface AdminRevenueSummary {
  currentMonth: string;
  currentMonthRevenue: number;
  totalRevenue: number;
  estimatedMonthlyMrr: number;
  estimatedAnnualArr: number;
  annualPackageRevenue: number;
  lifetimePackageRevenue: number;
  activeAnnualClubsCount: number;
  activeLifetimeClubsCount: number;
  coachRevenue: number;
  clubRevenue: number;
  transactionCount: number;
  expiringSoonCount: number;
  monthlyChart: {
    month: string;
    annualRevenue: number;
    lifetimeRevenue: number;
    coachRevenue: number;
    clubRevenue: number;
    total: number;
  }[];
}

export interface AdminTrafficSummary {
  totalVisits: number;
  todayVisits: number;
  last7DaysVisits: number;
  landingVisits: number;
  clubPublicVisits: number;
  parentLinkVisits: number;
  registrationVisits: number;
  contactCallClicks: number;
  contactZaloClicks: number;
  mobileShare: number;
  recentVisits: {
    id: number;
    createdAt: string;
    area: string;
    source: string;
    path: string;
    device: string;
  }[];
}

export interface AdminContactSummary {
  hotline: string;
  totalLeads: number;
  newLeads: number;
  contactedLeads: number;
  convertedLeads: number;
  conversionRate: number;
  callClicks: number;
  zaloClicks: number;
}

export interface AdminAuditLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  targetClub: string;
  detail: string;
}

export interface ConsultationLead {
  id: string;
  created_at: string;
  contact_name: string;
  club_name: string;
  phone: string;
  city: string;
  student_size: string;
  status: string;
  note?: string;
  channel?: string;
}

export interface BankTransactionLog {
  id: string;
  received_at: string;
  club_id: string | null;
  invoice_id: string | null;
  bank_tx_ref: string;
  amount: number;
  description: string;
  matched: number;
  match_note: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: 'platform_admin' | 'club_owner' | 'coach';
  clubId: string | null;
  coachId?: string | null;
}

export interface CoachAccount {
  id: string;
  email: string;
  fullName: string;
  coachId?: string | null;
  createdAt: string;
}

export interface MessagingStatusInfo {
  zaloMode: 'LIVE' | 'SANDBOX';
  smsMode: 'LIVE' | 'SANDBOX';
  zaloOaId: string;
  smsBrandname: string;
}
