import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CURRENT_MONTH_LABEL } from '../data/mockData';

const EMPTY_CLUB_SETTINGS: ClubSettings = {
  clubName: '',
  tagline: '',
  address: '',
  phone: '',
  email: '',
  zaloLink: '',
  bankBin: '970436',
  bankName: 'Vietcombank',
  bankAccountNumber: '',
  bankAccountHolder: '',
  transferTemplate: 'HP {THANG} {MA_VS}',
  reminderTemplate:
    'Kính gửi Phụ huynh {PHU_HUYNH}, học phí tháng {THANG} của võ sinh {VO_SINH} là {SO_TIEN}. Trân trọng!',
  absenceNoticeTemplate:
    'Kính gửi Phụ huynh {PHU_HUYNH}, hôm nay võ sinh {VO_SINH} vắng buổi tập lúc {GIO_TAP}.',
};
import type {
  AdminAuditLog,
  AdminCoachAccount,
  AdminContactSummary,
  AdminRevenueSummary,
  AdminTrafficSummary,
  AttendanceRecord,
  AttendanceStatus,
  AuthUser,
  BankTransactionLog,
  BeltExam,
  BeltRank,
  ClassSessionSlot,
  ClubAccount,
  ClubAnnouncement,
  ClubRegistration,
  ClubSettings,
  Coach,
  CoachAccount,
  CoachRegistration,
  CoachWithoutAccount,
  ConsultationLead,
  InvoiceLineItem,
  KarateClass,
  MessagingStatusInfo,
  PlatformPayment,
  ReminderLog,
  ReminderMilestone,
  Student,
  TenantStatus,
  TuitionInvoice,
} from '../types';
import {
  apiRequest,
  getTokenForScope,
  setTokenForScope,
} from '../services/api';
import { formatVnd } from '../utils/format';

interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning';
}

interface ClubBootstrapResponse {
  clubId: string;
  clubSlug: string;
  clubStatus: TenantStatus;
  clubSettings: ClubSettings;
  beltRanks: BeltRank[];
  coaches: Coach[];
  classes: KarateClass[];
  sessionSlots: ClassSessionSlot[];
  students: Student[];
  invoices: TuitionInvoice[];
  attendanceRecords: AttendanceRecord[];
  reminderMilestones: ReminderMilestone[];
  reminderLogs: ReminderLog[];
  beltExams: BeltExam[];
  announcements: ClubAnnouncement[];
  bankTransactions: BankTransactionLog[];
  registrations: ClubRegistration[];
  coachAccounts: CoachAccount[];
  coachRegistrations: CoachRegistration[];
  messagingStatus: MessagingStatusInfo;
}

interface AdminBootstrapResponse {
  clubAccounts: ClubAccount[];
  coachUsers: AdminCoachAccount[];
  coachesWithoutAccount: CoachWithoutAccount[];
  platformPayments: PlatformPayment[];
  revenueSummary: AdminRevenueSummary;
  trafficSummary: AdminTrafficSummary;
  contactSummary: AdminContactSummary;
  trafficChart: {
    date: string;
    landing: number;
    clubPublic: number;
    parentLink: number;
    registration?: number;
  }[];
  trafficSources: { source: string; visits: number; share: number }[];
  systemConfig: Record<string, string>;
  reminderLogs: (ReminderLog & { clubName?: string })[];
  auditLogs: AdminAuditLog[];
  consultationLeads: ConsultationLead[];
  bankTransactions: BankTransactionLog[];
  messagingStatus: MessagingStatusInfo;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AppStateContextValue {
  // Backend & Separated Auth status (NO auto-login, strictly separated tokens)
  backendOnline: boolean;
  authChecked: boolean;
  clubUser: AuthUser | null;
  adminUser: AuthUser | null;
  clubDataLoaded: boolean;
  adminDataLoaded: boolean;
  messagingStatus: MessagingStatusInfo;
  loginClub: (email: string, password: string) => Promise<AuthResult>;
  registerClub: (payload: {
    clubName: string;
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
  }) => Promise<AuthResult>;
  loginClubWithGoogle: (credential: string, setup?: { clubName: string; phone?: string; city?: string }) => Promise<AuthResult & { needsClubSetup?: boolean; profile?: { email: string; fullName: string } }>;
  logoutClub: () => void;
  loginAdmin: (email: string, password: string) => Promise<AuthResult>;
  logoutAdmin: () => void;
  changePassword: (
    scope: 'club' | 'admin',
    currentPassword: string,
    newPassword: string
  ) => Promise<AuthResult>;

  // Club domain data
  beltRanks: BeltRank[];
  setBeltRanks: React.Dispatch<React.SetStateAction<BeltRank[]>>;
  saveBeltRanks: (ranks: BeltRank[]) => Promise<void>;
  coaches: Coach[];
  classes: KarateClass[];
  setClasses: React.Dispatch<React.SetStateAction<KarateClass[]>>;
  sessionSlots: ClassSessionSlot[];
  addSessionSlot: (slot: Omit<ClassSessionSlot, 'id'>) => Promise<boolean>;
  updateSessionSlot: (id: string, slot: Omit<ClassSessionSlot, 'id'>) => Promise<boolean>;
  deleteSessionSlot: (id: string) => Promise<void>;
  students: Student[];
  importStudents: (rows: Array<{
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
  }>) => Promise<{ imported: number; skipped: number }>;
  addOrUpdateStudent: (
    student: Omit<Student, 'id' | 'code' | 'parentLinkSlug'>,
    editId?: string
  ) => Promise<void>;
  invoices: TuitionInvoice[];
  markInvoicePaid: (
    invoiceId: string,
    method: 'Chuyển khoản VietQR' | 'Tiền mặt'
  ) => Promise<void>;
  simulateBankWebhook: (invoiceId: string) => Promise<void>;
  addExtraFeeToInvoice: (
    invoiceId: string,
    item: Omit<InvoiceLineItem, 'id'>
  ) => Promise<void>;
  generateMonthlyInvoices: (monthLabel: string) => Promise<number>;
  attendanceRecords: AttendanceRecord[];
  saveAttendance: (
    recordId: string,
    entries: Record<string, AttendanceStatus>,
    markComplete: boolean
  ) => Promise<void>;
  reminderMilestones: ReminderMilestone[];
  toggleReminderMilestone: (id: string) => Promise<void>;
  reminderLogs: ReminderLog[];
  sendImmediateReminder: (studentId: string) => Promise<void>;
  logManualZaloReminder: (studentId: string, month?: string) => Promise<boolean>;
  runBatchReminderSweep: () => Promise<void>;
  beltExams: BeltExam[];
  addBeltExam: (exam: Omit<BeltExam, 'id'> & { autoPopulate?: boolean }) => Promise<void>;
  updateBeltExam: (id: string, exam: Partial<BeltExam>) => Promise<void>;
  deleteBeltExam: (id: string) => Promise<void>;
  addExamCandidate: (
    examId: string,
    payload: {
      studentId: string;
      targetBeltId: string;
      eligibility: 'eligible' | 'special' | 'ineligible';
      note: string;
    }
  ) => Promise<boolean>;
  updateExamCandidate: (
    examId: string,
    candidateId: string,
    payload: {
      targetBeltId: string;
      eligibility: 'eligible' | 'special' | 'ineligible';
      examResult: 'pending' | 'passed' | 'failed';
      note: string;
      upgradeStudentBelt?: boolean;
    }
  ) => Promise<boolean>;
  deleteExamCandidate: (examId: string, candidateId: string) => Promise<void>;
  addExamFeeToEligibleStudents: (examId: string) => Promise<number>;
  announcements: ClubAnnouncement[];
  clubSettings: ClubSettings;
  clubSlug: string;
  registrations: ClubRegistration[];
  coachAccounts: CoachAccount[];
  coachRegistrations: CoachRegistration[];
  addOrUpdateCoach: (
    coach: Omit<Coach, 'id'> & { createLogin?: boolean; loginPassword?: string },
    editId?: string
  ) => Promise<boolean>;
  deleteCoach: (id: string) => Promise<void>;
  approveCoachRegistration: (
    id: string,
    password?: string
  ) => Promise<{ ok: boolean; email?: string; tempPassword?: string } | null>;
  rejectCoachRegistration: (id: string) => Promise<void>;
  updateMyCoachProfile: (profile: Partial<Coach>) => Promise<boolean>;
  createCoachAccount: (acc: {
    coachId?: string;
    fullName: string;
    rank?: string;
    phone?: string;
    email: string;
    password: string;
  }) => Promise<boolean>;
  resetCoachAccountPassword: (
    accountId: string,
    newPassword?: string
  ) => Promise<{ email: string; fullName: string; newPassword: string } | null>;
  deleteCoachAccount: (id: string) => Promise<void>;
  approveRegistration: (id: string, overrides?: { classId?: string; beltId?: string }) => Promise<void>;
  rejectRegistration: (id: string) => Promise<void>;
  updateClubSettings: (next: ClubSettings) => Promise<void>;
  bankTransactions: BankTransactionLog[];

  // Public landing consultation submit
  submitConsultationLead: (lead: {
    name: string;
    clubName: string;
    phone: string;
    city: string;
    studentSize: string;
  }) => Promise<void>;

  // Platform Admin data (ONLY populated when adminUser is authenticated)
  clubAccounts: ClubAccount[];
  adminCoachAccounts: AdminCoachAccount[];
  coachesWithoutAccount: CoachWithoutAccount[];
  platformPayments: PlatformPayment[];
  adminRevenueSummary: AdminRevenueSummary;
  adminTrafficSummary: AdminTrafficSummary;
  adminContactSummary: AdminContactSummary;
  adminTrafficChart: {
    date: string;
    landing: number;
    clubPublic: number;
    parentLink: number;
    registration?: number;
  }[];
  adminTrafficSources: { source: string; visits: number; share: number }[];
  adminReminderLogs: (ReminderLog & { clubName?: string })[];
  adminSystemConfig: Record<string, string>;
  consultationLeads: ConsultationLead[];
  adminBankTransactions: BankTransactionLog[];
  refreshAdminData: () => Promise<void>;
  addClubAccount: (
    acc: Omit<ClubAccount, 'id' | 'createdAt' | 'studentCount' | 'features'> & {
      monthlyFee?: number;
      months?: number;
      years?: number;
      collectInitialPayment?: boolean;
    }
  ) => Promise<void>;
  adminRenewClub: (
    clubId: string,
    payload: {
      months: number;
      years?: number;
      amount?: number;
      monthlyFee?: number;
      paymentMethod?: string;
      note?: string;
      packageId?: string;
      packageName?: string;
      maxStudents?: number;
      billingCycle?: 'year' | 'lifetime';
      packagePrice?: number;
    }
  ) => Promise<{ ok: boolean }>;
  updateClubAccountStatus: (
    id: string,
    status: TenantStatus,
    newExpiresAt?: string
  ) => Promise<void>;
  toggleClubFeature: (
    accountId: string,
    featureKey: keyof ClubAccount['features']
  ) => Promise<void>;
  resetClubPassword: (accountId: string) => Promise<void>;
  adminCreateCoachAccount: (payload: {
    clubId: string;
    coachId?: string;
    fullName?: string;
    phone?: string;
    rank?: string;
    email?: string;
    password?: string;
    monthlyFee: number;
    months: number;
    collectPayment: boolean;
    paymentMethod?: string;
    note?: string;
  }) => Promise<{
    ok: boolean;
    email?: string;
    tempPassword?: string;
    fullName?: string;
    phone?: string;
    expiresAt?: string;
    error?: string;
  }>;
  adminRenewCoachAccount: (
    userId: string,
    payload: {
      months: number;
      amount?: number;
      monthlyFee?: number;
      paymentMethod?: string;
      note?: string;
    }
  ) => Promise<{ ok: boolean; expiresAt?: string }>;
  adminUpdateCoachAccount: (
    userId: string,
    payload: {
      accountStatus?: 'active' | 'locked' | 'expired';
      monthlyFee?: number;
      expiresAt?: string;
    }
  ) => Promise<void>;
  adminResetCoachPassword: (
    userId: string
  ) => Promise<{ ok: boolean; tempPassword?: string; email?: string; fullName?: string }>;
  adminDeleteCoachAccount: (userId: string) => Promise<void>;
  adminRecordPayment: (payload: {
    targetType: 'coach' | 'club';
    targetName: string;
    clubId?: string;
    clubName?: string;
    months: number;
    unitPrice?: number;
    amount: number;
    paymentMethod: string;
    note?: string;
    packageId?: string;
    packageName?: string;
    billingCycle?: string;
  }) => Promise<{ ok: boolean }>;
  adminDeletePayment: (paymentId: string) => Promise<void>;
  saveAdminSystemConfig: (cfg: Record<string, string>) => Promise<void>;
  adminCreateConsultation: (payload: {
    contactName: string;
    clubName?: string;
    phone: string;
    city?: string;
    studentSize?: string;
    channel?: string;
    note?: string;
  }) => Promise<{ ok: boolean }>;
  updateConsultationStatus: (id: string, status: string, note?: string) => Promise<void>;
  adminDeleteConsultation: (id: string) => Promise<void>;
  auditLogs: AdminAuditLog[];

  // Toast feedback
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastItem['type']) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [backendOnline, setBackendOnline] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  const [clubUser, setClubUser] = useState<AuthUser | null>(null);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);
  const [clubDataLoaded, setClubDataLoaded] = useState(false);
  const [adminDataLoaded, setAdminDataLoaded] = useState(false);

  const [messagingStatus, setMessagingStatus] = useState<MessagingStatusInfo>({
    zaloMode: 'SANDBOX',
    smsMode: 'SANDBOX',
    zaloOaId: 'OA-KARATE-PLATFORM-SANDBOX',
    smsBrandname: 'QLCLBVOTHUAT',
  });

  // Club state (khởi tạo dữ liệu mẫu để Landing Page preview hiển thị ngay; khi đăng nhập CLB sẽ ghi đè bằng dữ liệu thật của CLB đó từ SQLite)
  const [beltRanks, setBeltRanks] = useState<BeltRank[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [classes, setClasses] = useState<KarateClass[]>([]);
  const [sessionSlots, setSessionSlots] = useState<ClassSessionSlot[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [invoices, setInvoices] = useState<TuitionInvoice[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [reminderMilestones, setReminderMilestones] = useState<ReminderMilestone[]>([]);
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>([]);
  const [beltExams, setBeltExams] = useState<BeltExam[]>([]);
  const [announcements, setAnnouncements] = useState<ClubAnnouncement[]>([]);
  const [clubSettings, setClubSettings] = useState<ClubSettings>(EMPTY_CLUB_SETTINGS);
  const [clubSlug, setClubSlug] = useState<string>('');
  const [registrations, setRegistrations] = useState<ClubRegistration[]>([]);
  const [coachAccounts, setCoachAccounts] = useState<CoachAccount[]>([]);
  const [coachRegistrations, setCoachRegistrations] = useState<CoachRegistration[]>([]);
  const [bankTransactions, setBankTransactions] = useState<BankTransactionLog[]>([]);

  // Admin state
  const [clubAccounts, setClubAccounts] = useState<ClubAccount[]>([]);
  const [adminCoachAccounts, setAdminCoachAccounts] = useState<AdminCoachAccount[]>([]);
  const [coachesWithoutAccount, setCoachesWithoutAccount] = useState<CoachWithoutAccount[]>([]);
  const [platformPayments, setPlatformPayments] = useState<PlatformPayment[]>([]);
  const [adminRevenueSummary, setAdminRevenueSummary] = useState<AdminRevenueSummary>({
    currentMonth: '12/2026',
    currentMonthRevenue: 0,
    totalRevenue: 0,
    estimatedMonthlyMrr: 0,
    estimatedAnnualArr: 0,
    annualPackageRevenue: 0,
    lifetimePackageRevenue: 0,
    activeAnnualClubsCount: 0,
    activeLifetimeClubsCount: 0,
    coachRevenue: 0,
    clubRevenue: 0,
    transactionCount: 0,
    expiringSoonCount: 0,
    monthlyChart: [],
  });
  const [adminTrafficSummary, setAdminTrafficSummary] = useState<AdminTrafficSummary>({
    totalVisits: 0,
    todayVisits: 0,
    last7DaysVisits: 0,
    landingVisits: 0,
    clubPublicVisits: 0,
    parentLinkVisits: 0,
    registrationVisits: 0,
    contactCallClicks: 0,
    contactZaloClicks: 0,
    mobileShare: 0,
    recentVisits: [],
  });
  const [adminContactSummary, setAdminContactSummary] = useState<AdminContactSummary>({
    hotline: '0336440523',
    totalLeads: 0,
    newLeads: 0,
    contactedLeads: 0,
    convertedLeads: 0,
    conversionRate: 0,
    callClicks: 0,
    zaloClicks: 0,
  });
  const [adminTrafficChart, setAdminTrafficChart] = useState<
    { date: string; landing: number; clubPublic: number; parentLink: number; registration?: number }[]
  >([])
  const [adminTrafficSources, setAdminTrafficSources] = useState<
    { source: string; visits: number; share: number }[]
  >([]);
  const [adminReminderLogs, setAdminReminderLogs] = useState<
    (ReminderLog & { clubName?: string })[]
  >([]);
  const [adminSystemConfig, setAdminSystemConfig] = useState<Record<string, string>>({
    supportHotline: '0336440523',
    supportZalo: 'https://zalo.me/0336440523',
    defaultCoachMonthlyFee: '150000',
    defaultClubMonthlyFee: '300000',
    zaloOaId: 'OA-KARATE-PLATFORM-SANDBOX',
    zaloZnsTemplateId: 'ZNS_HOCPHI_V2',
    smsBrandname: 'QLCLBVOTHUAT',
    smsProvider: 'VNPT / Viettel Brandname SMS (Dự phòng)',
    vietqrGateway: 'VietQR Napas 247 + Bank Webhook đối soát tự động',
    defaultReminderTemplate: EMPTY_CLUB_SETTINGS.reminderTemplate,
  });
  const [consultationLeads, setConsultationLeads] = useState<ConsultationLead[]>([]);
  const [adminBankTransactions, setAdminBankTransactions] = useState<BankTransactionLog[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const loadClubData = useCallback(async (tokenOverride?: string) => {
    const data = await apiRequest<ClubBootstrapResponse>('/api/club/bootstrap', {
      scope: 'club',
      tokenOverride,
    });
    setClubSettings(data.clubSettings);
    setClubSlug(data.clubSlug || 'karate-mau');
    setBeltRanks(data.beltRanks);
    setCoaches(data.coaches);
    setClasses(data.classes);
    setSessionSlots(data.sessionSlots);
    setStudents(data.students);
    setInvoices(data.invoices);
    setAttendanceRecords(data.attendanceRecords);
    setReminderMilestones(data.reminderMilestones);
    setReminderLogs(data.reminderLogs);
    setBeltExams(data.beltExams);
    setAnnouncements(data.announcements);
    setBankTransactions(data.bankTransactions || []);
    setRegistrations(data.registrations || []);
    setCoachAccounts(data.coachAccounts || []);
    setCoachRegistrations(data.coachRegistrations || []);
    setMessagingStatus(data.messagingStatus);
    setClubDataLoaded(true);
  }, []);

  const loadAdminData = useCallback(async (tokenOverride?: string) => {
    const data = await apiRequest<AdminBootstrapResponse>('/api/admin/bootstrap', {
      scope: 'admin',
      tokenOverride,
    });
    setClubAccounts(data.clubAccounts);
    setAdminCoachAccounts(data.coachUsers || []);
    setCoachesWithoutAccount(data.coachesWithoutAccount || []);
    setPlatformPayments(data.platformPayments || []);
    if (data.revenueSummary) setAdminRevenueSummary(data.revenueSummary);
    if (data.trafficSummary) setAdminTrafficSummary(data.trafficSummary);
    if (data.contactSummary) setAdminContactSummary(data.contactSummary);
    setAdminTrafficChart(data.trafficChart);
    setAdminTrafficSources(data.trafficSources || []);
    setAdminSystemConfig(data.systemConfig);
    setAdminReminderLogs(data.reminderLogs);
    setAuditLogs(data.auditLogs);
    setConsultationLeads(data.consultationLeads);
    setAdminBankTransactions(data.bankTransactions || []);
    setMessagingStatus(data.messagingStatus);
    setAdminDataLoaded(true);
  }, []);

  // Kiểm tra phiên đăng nhập ĐÃ CÓ sẵn trong localStorage (KHÔNG tự động đăng nhập!)
  useEffect(() => {
    let cancelled = false;
    async function restoreExistingSessions() {
      try {
        const health = await apiRequest<{ ok: boolean; messaging: MessagingStatusInfo }>(
          '/api/health',
          { scope: 'none' }
        );
        if (cancelled) return;
        setBackendOnline(Boolean(health.ok));
        if (health.messaging) setMessagingStatus(health.messaging);

        // 1. Khôi phục phiên User CLB nếu có token hợp lệ
        const clubToken = getTokenForScope('club');
        if (clubToken) {
          try {
            const me = await apiRequest<{ user: AuthUser }>('/api/auth/me', {
              scope: 'club',
              tokenOverride: clubToken,
            });
            if (!cancelled && me.user.role !== 'platform_admin' && me.user.clubId) {
              setClubUser(me.user);
              await loadClubData(clubToken);
            } else {
              setTokenForScope('club', null);
            }
          } catch {
            setTokenForScope('club', null);
          }
        }

        // 2. Khôi phục phiên Admin Nền tảng nếu có token hợp lệ (độc lập hoàn toàn)
        const adminToken = getTokenForScope('admin');
        if (adminToken) {
          try {
            const me = await apiRequest<{ user: AuthUser }>('/api/auth/me', {
              scope: 'admin',
              tokenOverride: adminToken,
            });
            if (!cancelled && me.user.role === 'platform_admin') {
              setAdminUser(me.user);
              await loadAdminData(adminToken);
            } else {
              setTokenForScope('admin', null);
            }
          } catch {
            setTokenForScope('admin', null);
          }
        }
      } catch {
        setBackendOnline(false);
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    }
    restoreExistingSessions();
    return () => {
      cancelled = true;
    };
  }, [loadClubData, loadAdminData]);

  // === SEPARATED AUTH ACTIONS ===
  const loginClub = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        scope: 'none',
        body: { email, password, portal: 'club' },
      });
      setTokenForScope('club', res.token);
      setClubUser(res.user);
      setBackendOnline(true);
      await loadClubData(res.token);
      showToast(`Chào mừng ${res.user.fullName} đã đăng nhập!`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Đăng nhập thất bại.',
      };
    }
  };

  const registerClub = async (payload: {
    clubName: string;
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    city?: string;
  }): Promise<AuthResult> => {
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        scope: 'none',
        body: payload,
      });
      setTokenForScope('club', res.token);
      setClubUser(res.user);
      setBackendOnline(true);
      await loadClubData(res.token);
      showToast(`Đăng ký thành công! Chào mừng ${res.user.fullName}.`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Đăng ký thất bại.',
      };
    }
  };

  const loginClubWithGoogle = async (
    credential: string,
    setup?: { clubName: string; phone?: string; city?: string }
  ): Promise<AuthResult & { needsClubSetup?: boolean; profile?: { email: string; fullName: string } }> => {
    try {
      const res = await apiRequest<{
        token?: string;
        user?: AuthUser;
        needsClubSetup?: boolean;
        profile?: { email: string; fullName: string };
      }>('/api/auth/google', {
        method: 'POST',
        scope: 'none',
        body: { credential, ...(setup || {}) },
      });
      if (res.needsClubSetup) {
        return { ok: false, needsClubSetup: true, profile: res.profile };
      }
      if (!res.token || !res.user) {
        return { ok: false, error: 'Đăng nhập Google thất bại.' };
      }
      setTokenForScope('club', res.token);
      setClubUser(res.user);
      setBackendOnline(true);
      await loadClubData(res.token);
      showToast(`Chào mừng ${res.user.fullName}!`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Đăng nhập Google thất bại.',
      };
    }
  };

  const logoutClub = () => {
    setTokenForScope('club', null);
    setClubUser(null);
    setClubDataLoaded(false);
    // Đặt lại về dữ liệu preview mặc định cho Landing Page
    setClubSettings(EMPTY_CLUB_SETTINGS);
    setStudents([]);
    setClasses([]);
    setInvoices([]);
    showToast('Đã đăng xuất khỏi tài khoản CLB.', 'info');
  };

  const loginAdmin = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        scope: 'none',
        body: { email, password, portal: 'admin' },
      });
      setTokenForScope('admin', res.token);
      setAdminUser(res.user);
      setBackendOnline(true);
      await loadAdminData(res.token);
      showToast(`Đã đăng nhập Cổng Quản trị nền tảng (${res.user.fullName}).`);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Đăng nhập quản trị thất bại.',
      };
    }
  };

  const logoutAdmin = () => {
    setTokenForScope('admin', null);
    setAdminUser(null);
    setAdminDataLoaded(false);
    showToast('Đã đăng xuất khỏi Cổng Admin nền tảng.', 'info');
  };

  const changePassword = async (
    scope: 'club' | 'admin',
    currentPassword: string,
    newPassword: string
  ): Promise<AuthResult> => {
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        scope,
        body: { currentPassword, newPassword },
      });
      showToast('Đã đổi mật khẩu thành công!');
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Đổi mật khẩu thất bại.',
      };
    }
  };

  const refreshClub = async () => {
    if (!clubUser) return;
    await loadClubData();
  };

  const refreshAdminData = async () => {
    if (!adminUser) return;
    await loadAdminData();
  };

  // === CLUB MUTATIONS (Strictly scoped with scope: 'club') ===
  const addSessionSlot = async (slot: Omit<ClassSessionSlot, 'id'>): Promise<boolean> => {
    try {
      await apiRequest('/api/club/session-slots', {
        method: 'POST',
        scope: 'club',
        body: slot,
      });
      await refreshClub();
      showToast('Đã lưu ca tập mới vào lịch tuần.');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tạo ca tập.', 'warning');
      return false;
    }
  };

  const updateSessionSlot = async (
    id: string,
    slot: Omit<ClassSessionSlot, 'id'>
  ): Promise<boolean> => {
    try {
      await apiRequest(`/api/club/session-slots/${id}`, {
        method: 'PUT',
        scope: 'club',
        body: slot,
      });
      await refreshClub();
      showToast('Đã cập nhật ca tập trên lịch tuần.');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể cập nhật ca tập.', 'warning');
      return false;
    }
  };

  const deleteSessionSlot = async (id: string) => {
    try {
      await apiRequest(`/api/club/session-slots/${id}`, {
        method: 'DELETE',
        scope: 'club',
      });
      await refreshClub();
      showToast('Đã xóa ca tập khỏi lịch tuần.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể xóa ca tập.', 'warning');
    }
  };

  const importStudents = async (rows: Array<{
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
  }>) => {
    const res = await apiRequest<{ imported: number; skipped: number }>('/api/club/students/import', {
      method: 'POST',
      scope: 'club',
      body: { rows },
    });
    await loadClubData();
    showToast(`Đã import ${res.imported} võ sinh từ Excel!`);
    return res;
  };

  const addOrUpdateStudent = async (
    data: Omit<Student, 'id' | 'code' | 'parentLinkSlug'>,
    editId?: string
  ) => {
    try {
      if (editId) {
        await apiRequest(`/api/club/students/${editId}`, {
          method: 'PUT',
          scope: 'club',
          body: data,
        });
        showToast(`Đã cập nhật hồ sơ võ sinh ${data.fullName}.`);
      } else {
        await apiRequest('/api/club/students', {
          method: 'POST',
          scope: 'club',
          body: data,
        });
        showToast(`Đã thêm võ sinh ${data.fullName} & tự khởi tạo phiếu học phí cố định.`);
      }
      await refreshClub();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu hồ sơ võ sinh.', 'warning');
    }
  };

  const markInvoicePaid = async (
    invoiceId: string,
    method: 'Chuyển khoản VietQR' | 'Tiền mặt'
  ) => {
    try {
      await apiRequest(`/api/club/invoices/${invoiceId}/mark-paid`, {
        method: 'POST',
        scope: 'club',
        body: { method },
      });
      await refreshClub();
      showToast(`Đã ghi nhận thanh toán (${method}) & tự dừng nhắc phí ngay.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể cập nhật thanh toán.', 'warning');
    }
  };

  const simulateBankWebhook = async (invoiceId: string) => {
    try {
      const res = await apiRequest<{
        matched: boolean;
        txRef: string;
        message: string;
      }>(`/api/club/invoices/${invoiceId}/simulate-bank-webhook`, {
        method: 'POST',
        scope: 'club',
      });
      await refreshClub();
      showToast(res.message, res.matched ? 'success' : 'warning');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi giả lập Webhook ngân hàng.', 'warning');
    }
  };

  const addExtraFeeToInvoice = async (
    invoiceId: string,
    item: Omit<InvoiceLineItem, 'id'>
  ) => {
    try {
      await apiRequest(`/api/club/invoices/${invoiceId}/extra-items`, {
        method: 'POST',
        scope: 'club',
        body: item,
      });
      await refreshClub();
      showToast(`Đã cộng thêm khoản "${item.label}" (${formatVnd(item.amount)}) vào phiếu.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi thêm khoản phụ.', 'warning');
    }
  };

  const generateMonthlyInvoices = async (monthLabel: string): Promise<number> => {
    try {
      const res = await apiRequest<{ created: number; month: string }>(
        '/api/club/invoices/generate',
        {
          method: 'POST',
          scope: 'club',
          body: { month: monthLabel },
        }
      );
      await refreshClub();
      if (res.created > 0) {
        showToast(`Đã tạo hàng loạt ${res.created} phiếu học phí cố định tháng ${res.month}.`);
      } else {
        showToast(`Toàn bộ võ sinh đã có phiếu học phí cố định tháng ${res.month}.`, 'info');
      }
      return res.created;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tạo phiếu hàng loạt.', 'warning');
      return 0;
    }
  };

  const saveAttendance = async (
    recordId: string,
    entries: Record<string, AttendanceStatus>,
    markComplete: boolean
  ) => {
    try {
      const res = await apiRequest<{ ok: boolean; notifiedCount: number }>(
        `/api/club/attendance/${recordId}`,
        {
          method: 'PUT',
          scope: 'club',
          body: { entries, markComplete },
        }
      );
      await refreshClub();
      if (markComplete) {
        showToast(
          res.notifiedCount > 0
            ? `Đã chốt điểm danh & gửi báo vắng Zalo cho ${res.notifiedCount} phụ huynh (không ảnh hưởng học phí).`
            : 'Đã chốt điểm danh ca tập! Toàn bộ võ sinh đi tập đầy đủ.'
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu điểm danh.', 'warning');
    }
  };

  const toggleReminderMilestone = async (id: string) => {
    try {
      await apiRequest(`/api/club/reminders/milestones/${id}/toggle`, {
        method: 'PATCH',
        scope: 'club',
      });
      await refreshClub();
      showToast('Đã lưu trạng thái mốc nhắc tự động.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật mốc nhắc.', 'warning');
    }
  };

  const sendImmediateReminder = async (studentId: string) => {
    try {
      const res = await apiRequest<{
        sent: boolean;
        stoppedBecausePaid?: boolean;
        channel: string;
        note: string;
      }>('/api/club/reminders/send-one', {
        method: 'POST',
        scope: 'club',
        body: { studentId, month: CURRENT_MONTH_LABEL },
      });
      await refreshClub();
      showToast(res.note, res.sent ? 'success' : 'warning');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi gửi tin nhắc.', 'warning');
    }
  };

  const logManualZaloReminder = async (
    studentId: string,
    month = CURRENT_MONTH_LABEL
  ): Promise<boolean> => {
    try {
      const res = await apiRequest<{
        logged: boolean;
        stoppedBecausePaid: boolean;
        note: string;
      }>('/api/club/reminders/log-manual-zalo', {
        method: 'POST',
        scope: 'club',
        body: { studentId, month },
      });
      await refreshClub();
      showToast(
        res.logged
          ? 'Đã copy tin nhắn & mở Zalo (0đ) — lịch sử đã lưu vào Nhật ký nhắc phí.'
          : res.note,
        res.logged ? 'success' : 'warning'
      );
      return res.logged;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Đã copy tin nhắn để dán vào Zalo.',
        'info'
      );
      return false;
    }
  };

  const runBatchReminderSweep = async () => {
    try {
      const res = await apiRequest<{
        totalUnpaid: number;
        sentZalo: number;
        sentSmsFallback: number;
        skippedPaid: number;
        totalCostVnd: number;
      }>('/api/club/reminders/run-batch', {
        method: 'POST',
        scope: 'club',
        body: { month: CURRENT_MONTH_LABEL },
      });
      await refreshClub();
      showToast(
        `Quét nhắc phí xong: gửi ${res.sentZalo} Zalo + ${res.sentSmsFallback} SMS dự phòng (${formatVnd(res.totalCostVnd)}). Đã tự bỏ qua ${res.skippedPaid} võ sinh đã đóng!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi chạy quét nhắc phí.', 'warning');
    }
  };

  const addBeltExam = async (exam: Omit<BeltExam, 'id'> & { autoPopulate?: boolean }) => {
    try {
      await apiRequest('/api/club/belt-exams', {
        method: 'POST',
        scope: 'club',
        body: exam,
      });
      await refreshClub();
      showToast(`Đã tạo đợt thi lên đai "${exam.title}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tạo đợt thi.', 'warning');
    }
  };

  const updateBeltExam = async (id: string, exam: Partial<BeltExam>) => {
    try {
      await apiRequest(`/api/club/belt-exams/${id}`, {
        method: 'PUT',
        scope: 'club',
        body: exam,
      });
      await refreshClub();
      showToast('Đã cập nhật thông tin đợt thi lên đai.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật đợt thi.', 'warning');
    }
  };

  const deleteBeltExam = async (id: string) => {
    try {
      await apiRequest(`/api/club/belt-exams/${id}`, {
        method: 'DELETE',
        scope: 'club',
      });
      await refreshClub();
      showToast('Đã xóa đợt thi lên đai.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa đợt thi.', 'warning');
    }
  };

  const addExamCandidate = async (
    examId: string,
    payload: {
      studentId: string;
      targetBeltId: string;
      eligibility: 'eligible' | 'special' | 'ineligible';
      note: string;
    }
  ): Promise<boolean> => {
    try {
      await apiRequest(`/api/club/belt-exams/${examId}/candidates`, {
        method: 'POST',
        scope: 'club',
        body: payload,
      });
      await refreshClub();
      showToast('Đã thêm võ sinh vào danh sách dự thi lên đai.');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi thêm võ sinh vào đợt thi.', 'warning');
      return false;
    }
  };

  const updateExamCandidate = async (
    examId: string,
    candidateId: string,
    payload: {
      targetBeltId: string;
      eligibility: 'eligible' | 'special' | 'ineligible';
      examResult: 'pending' | 'passed' | 'failed';
      note: string;
      upgradeStudentBelt?: boolean;
    }
  ): Promise<boolean> => {
    try {
      await apiRequest(`/api/club/belt-exams/${examId}/candidates/${candidateId}`, {
        method: 'PUT',
        scope: 'club',
        body: payload,
      });
      await refreshClub();
      showToast(
        payload.upgradeStudentBelt && payload.examResult === 'passed'
          ? 'Đã cập nhật kết quả Đạt & tự nâng cấp đai trong hồ sơ võ sinh!'
          : 'Đã cập nhật thông tin võ sinh trong đợt thi.'
      );
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật võ sinh dự thi.', 'warning');
      return false;
    }
  };

  const deleteExamCandidate = async (examId: string, candidateId: string) => {
    try {
      await apiRequest(`/api/club/belt-exams/${examId}/candidates/${candidateId}`, {
        method: 'DELETE',
        scope: 'club',
      });
      await refreshClub();
      showToast('Đã xóa võ sinh khỏi danh sách đợt thi.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa võ sinh khỏi đợt thi.', 'warning');
    }
  };

  const addExamFeeToEligibleStudents = async (examId: string): Promise<number> => {
    try {
      const res = await apiRequest<{ addedCount: number; examFee: number }>(
        `/api/club/belt-exams/${examId}/apply-fee`,
        {
          method: 'POST',
          scope: 'club',
        }
      );
      await refreshClub();
      if (res.addedCount > 0) {
        showToast(
          `Đã cộng dòng phí thi (${formatVnd(res.examFee)}) vào phiếu T12 của ${res.addedCount} võ sinh đủ điều kiện.`
        );
      } else {
        showToast('Các võ sinh đủ điều kiện đã được cộng phí thi trước đó.', 'info');
      }
      return res.addedCount;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cộng phí thi.', 'warning');
      return 0;
    }
  };

  const addOrUpdateCoach = async (
    coach: Omit<Coach, 'id'> & { createLogin?: boolean; loginPassword?: string },
    editId?: string
  ): Promise<boolean> => {
    try {
      if (editId) {
        await apiRequest(`/api/club/coaches/${editId}`, {
          method: 'PUT',
          scope: 'club',
          body: coach,
        });
        showToast(`Đã cập nhật hồ sơ ${coach.name}.`);
      } else {
        await apiRequest('/api/club/coaches', {
          method: 'POST',
          scope: 'club',
          body: coach,
        });
        showToast(
          coach.createLogin
            ? `Đã thêm ${coach.name} và cấp tài khoản đăng nhập (${coach.email}).`
            : `Đã thêm hồ sơ ${coach.name}.`
        );
      }
      await refreshClub();
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu thông tin HLV.', 'warning');
      return false;
    }
  };

  const deleteCoach = async (id: string) => {
    try {
      await apiRequest(`/api/club/coaches/${id}`, {
        method: 'DELETE',
        scope: 'club',
      });
      await refreshClub();
      showToast('Đã xóa hồ sơ HLV.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể xóa HLV.', 'warning');
    }
  };

  const approveCoachRegistration = async (id: string, password = 'Coach@123') => {
    try {
      const res = await apiRequest<{
        ok: boolean;
        email: string;
        loginCreated: boolean;
        tempPassword: string;
      }>(`/api/club/coach-registrations/${id}/approve`, {
        method: 'POST',
        scope: 'club',
        body: { password },
      });
      await refreshClub();
      showToast(
        res.loginCreated
          ? `Đã duyệt HLV & cấp tài khoản đăng nhập: ${res.email}`
          : 'Đã duyệt hồ sơ HLV vào danh sách CLB.'
      );
      return {
        ok: res.ok,
        email: res.email,
        tempPassword: res.tempPassword,
      };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi duyệt đơn HLV.', 'warning');
      return null;
    }
  };

  const rejectCoachRegistration = async (id: string) => {
    try {
      await apiRequest(`/api/club/coach-registrations/${id}/reject`, {
        method: 'POST',
        scope: 'club',
      });
      await refreshClub();
      showToast('Đã từ chối đơn đăng ký HLV.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi từ chối đơn HLV.', 'warning');
    }
  };

  const updateMyCoachProfile = async (profile: Partial<Coach>): Promise<boolean> => {
    try {
      await apiRequest('/api/club/my-coach-profile', {
        method: 'PUT',
        scope: 'club',
        body: profile,
      });
      await refreshClub();
      if (profile.name && clubUser) {
        setClubUser({ ...clubUser, fullName: profile.name });
      }
      showToast('Đã cập nhật thông tin cá nhân của bạn!');
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật hồ sơ.', 'warning');
      return false;
    }
  };

  const createCoachAccount = async (acc: {
    coachId?: string;
    fullName: string;
    rank?: string;
    phone?: string;
    email: string;
    password: string;
  }): Promise<boolean> => {
    try {
      await apiRequest('/api/club/coach-accounts', {
        method: 'POST',
        scope: 'club',
        body: acc,
      });
      await refreshClub();
      showToast(`Đã cấp tài khoản HLV điểm danh cho ${acc.fullName} (${acc.email}).`);
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tạo tài khoản HLV.', 'warning');
      return false;
    }
  };

  const resetCoachAccountPassword = async (
    accountId: string,
    newPassword?: string
  ): Promise<{ email: string; fullName: string; newPassword: string } | null> => {
    try {
      const res = await apiRequest<{
        ok: boolean;
        email: string;
        fullName: string;
        newPassword: string;
      }>(`/api/club/coach-accounts/${accountId}/reset-password`, {
        method: 'POST',
        scope: 'club',
        body: newPassword ? { newPassword } : {},
      });
      showToast(`Đã đặt lại mật khẩu mới cho ${res.fullName}.`);
      return {
        email: res.email,
        fullName: res.fullName,
        newPassword: res.newPassword,
      };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đặt lại mật khẩu HLV.', 'warning');
      return null;
    }
  };

  const deleteCoachAccount = async (id: string) => {
    try {
      await apiRequest(`/api/club/coach-accounts/${id}`, {
        method: 'DELETE',
        scope: 'club',
      });
      await refreshClub();
      showToast('Đã xóa tài khoản HLV điểm danh.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa tài khoản HLV.', 'warning');
    }
  };

  const approveRegistration = async (
    id: string,
    overrides?: { classId?: string; beltId?: string }
  ) => {
    try {
      const res = await apiRequest<{ ok: boolean; code: string }>(
        `/api/club/registrations/${id}/approve`,
        {
          method: 'POST',
          scope: 'club',
          body: overrides || {},
        }
      );
      await refreshClub();
      showToast(
        `Đã duyệt & tiếp nhận võ sinh mới (Mã ${res.code}) kèm ảnh thẻ 3×4 và phiếu học phí cố định!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi duyệt đơn đăng ký.', 'warning');
    }
  };

  const rejectRegistration = async (id: string) => {
    try {
      await apiRequest(`/api/club/registrations/${id}/reject`, {
        method: 'POST',
        scope: 'club',
      });
      await refreshClub();
      showToast('Đã từ chối đơn đăng ký.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi từ chối đơn đăng ký.', 'warning');
    }
  };

  const updateClubSettings = async (next: ClubSettings) => {
    try {
      await apiRequest('/api/club/settings', {
        method: 'PUT',
        scope: 'club',
        body: next,
      });
      await refreshClub();
      showToast('Đã lưu cài đặt CLB thành công.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu cài đặt.', 'warning');
    }
  };

  const saveBeltRanks = async (ranks: BeltRank[]) => {
    setBeltRanks(ranks);
    try {
      await apiRequest('/api/club/belt-ranks', {
        method: 'PUT',
        scope: 'club',
        body: ranks,
      });
      await refreshClub();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu hệ cấp đai.', 'warning');
    }
  };

  const submitConsultationLead = async (lead: {
    name: string;
    clubName: string;
    phone: string;
    city: string;
    studentSize: string;
  }) => {
    try {
      await apiRequest('/api/public/consultations', {
        method: 'POST',
        scope: 'none',
        body: lead,
      });
      showToast(
        `Đã ghi nhận yêu cầu tư vấn của ${lead.name}! Đội ngũ sẽ liên hệ Zalo ${lead.phone}.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi gửi yêu cầu tư vấn.', 'warning');
    }
  };

  // === ADMIN MUTATIONS (Strictly scoped with scope: 'admin') ===
  const addClubAccount = async (
    acc: Omit<ClubAccount, 'id' | 'createdAt' | 'studentCount' | 'features'> & {
      monthlyFee?: number;
      months?: number;
      years?: number;
      collectInitialPayment?: boolean;
    }
  ) => {
    try {
      const res = await apiRequest<{ id: string; ownerEmail: string }>('/api/admin/clubs', {
        method: 'POST',
        scope: 'admin',
        body: acc,
      });
      await loadAdminData();
      showToast(
        `Đã tạo tài khoản ${acc.clubName} (Email: ${res.ownerEmail} • Mật khẩu tạm: Club@123).`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi tạo tài khoản CLB.', 'warning');
    }
  };

  const adminRenewClub = async (
    clubId: string,
    payload: {
      months: number;
      years?: number;
      amount?: number;
      monthlyFee?: number;
      paymentMethod?: string;
      note?: string;
      packageId?: string;
      packageName?: string;
      maxStudents?: number;
      billingCycle?: 'year' | 'lifetime';
      packagePrice?: number;
    }
  ): Promise<{ ok: boolean }> => {
    try {
      const res = await apiRequest<{ ok: boolean; expiresAt: string; amount: number }>(
        `/api/admin/clubs/${clubId}/renew`,
        {
          method: 'POST',
          scope: 'admin',
          body: payload,
        }
      );
      await loadAdminData();
      showToast(`Đã gia hạn CLB đến ${res.expiresAt} & ghi nhận doanh thu ${res.amount.toLocaleString('vi-VN')}đ.`);
      return { ok: true };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi gia hạn CLB.', 'warning');
      return { ok: false };
    }
  };

  const updateClubAccountStatus = async (
    id: string,
    status: TenantStatus,
    newExpiresAt?: string
  ) => {
    try {
      await apiRequest(`/api/admin/clubs/${id}/status`, {
        method: 'PATCH',
        scope: 'admin',
        body: { status, expiresAt: newExpiresAt },
      });
      await loadAdminData();
      showToast('Đã cập nhật trạng thái tài khoản CLB.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái.', 'warning');
    }
  };

  const toggleClubFeature = async (
    accountId: string,
    featureKey: keyof ClubAccount['features']
  ) => {
    try {
      await apiRequest(`/api/admin/clubs/${accountId}/features`, {
        method: 'PATCH',
        scope: 'admin',
        body: { featureKey },
      });
      await loadAdminData();
      showToast('Đã cập nhật phân quyền tính năng.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đổi phân quyền.', 'warning');
    }
  };

  const resetClubPassword = async (accountId: string) => {
    try {
      const res = await apiRequest<{ ok: boolean; tempPassword: string }>(
        `/api/admin/clubs/${accountId}/reset-password`,
        { method: 'POST', scope: 'admin' }
      );
      await loadAdminData();
      showToast(`Đã đặt lại mật khẩu tạm mới: ${res.tempPassword} (đã ghi Audit Log).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đặt lại mật khẩu.', 'warning');
    }
  };

  const adminCreateCoachAccount = async (payload: {
    clubId: string;
    coachId?: string;
    fullName?: string;
    phone?: string;
    rank?: string;
    email?: string;
    password?: string;
    monthlyFee: number;
    months: number;
    collectPayment: boolean;
    paymentMethod?: string;
    note?: string;
  }) => {
    try {
      const res = await apiRequest<{
        id: string;
        email: string;
        tempPassword: string;
        fullName: string;
        phone: string;
        expiresAt: string;
      }>('/api/admin/coaches/accounts', {
        method: 'POST',
        scope: 'admin',
        body: payload,
      });
      await loadAdminData();
      showToast(`Đã cấp tài khoản HLV ${res.fullName} (hạn ${res.expiresAt}).`);
      return { ok: true, ...res };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi cấp tài khoản HLV.';
      showToast(msg, 'warning');
      return { ok: false, error: msg };
    }
  };

  const adminRenewCoachAccount = async (
    userId: string,
    payload: {
      months: number;
      amount?: number;
      monthlyFee?: number;
      paymentMethod?: string;
      note?: string;
    }
  ) => {
    try {
      const res = await apiRequest<{ ok: boolean; expiresAt: string; amount: number }>(
        `/api/admin/coaches/accounts/${userId}/renew`,
        {
          method: 'POST',
          scope: 'admin',
          body: payload,
        }
      );
      await loadAdminData();
      showToast(`Đã gia hạn TK HLV đến ${res.expiresAt} (+${res.amount.toLocaleString('vi-VN')}đ).`);
      return { ok: true, expiresAt: res.expiresAt };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi gia hạn tài khoản HLV.', 'warning');
      return { ok: false };
    }
  };

  const adminUpdateCoachAccount = async (
    userId: string,
    payload: {
      accountStatus?: 'active' | 'locked' | 'expired';
      monthlyFee?: number;
      expiresAt?: string;
    }
  ) => {
    try {
      await apiRequest(`/api/admin/coaches/accounts/${userId}`, {
        method: 'PATCH',
        scope: 'admin',
        body: payload,
      });
      await loadAdminData();
      showToast('Đã cập nhật tài khoản HLV.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật tài khoản HLV.', 'warning');
    }
  };

  const adminResetCoachPassword = async (userId: string) => {
    try {
      const res = await apiRequest<{
        ok: boolean;
        tempPassword: string;
        email: string;
        fullName: string;
      }>(`/api/admin/coaches/accounts/${userId}/reset-password`, {
        method: 'POST',
        scope: 'admin',
      });
      await loadAdminData();
      showToast(`Đã đặt lại mật khẩu tạm mới cho ${res.fullName}: ${res.tempPassword}`);
      return res;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi đặt lại mật khẩu HLV.', 'warning');
      return { ok: false };
    }
  };

  const adminDeleteCoachAccount = async (userId: string) => {
    try {
      await apiRequest(`/api/admin/coaches/accounts/${userId}`, {
        method: 'DELETE',
        scope: 'admin',
      });
      await loadAdminData();
      showToast('Đã thu hồi tài khoản đăng nhập của HLV.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi thu hồi tài khoản HLV.', 'warning');
    }
  };

  const adminRecordPayment = async (payload: {
    targetType: 'coach' | 'club';
    targetName: string;
    clubId?: string;
    clubName?: string;
    months: number;
    unitPrice?: number;
    amount: number;
    paymentMethod: string;
    note?: string;
    packageId?: string;
    packageName?: string;
    billingCycle?: string;
  }) => {
    try {
      await apiRequest('/api/admin/payments', {
        method: 'POST',
        scope: 'admin',
        body: payload,
      });
      await loadAdminData();
      showToast(`Đã ghi nhận doanh thu ${payload.amount.toLocaleString('vi-VN')}đ.`);
      return { ok: true };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi ghi nhận khoản thu.', 'warning');
      return { ok: false };
    }
  };

  const adminDeletePayment = async (paymentId: string) => {
    try {
      await apiRequest(`/api/admin/payments/${paymentId}`, {
        method: 'DELETE',
        scope: 'admin',
      });
      await loadAdminData();
      showToast('Đã xóa giao dịch thu phí.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa giao dịch.', 'warning');
    }
  };

  const saveAdminSystemConfig = async (cfg: Record<string, string>) => {
    try {
      await apiRequest('/api/admin/system-config', {
        method: 'PUT',
        scope: 'admin',
        body: cfg,
      });
      await loadAdminData();
      showToast('Đã lưu cấu hình hạ tầng hệ thống.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi lưu cấu hình.', 'warning');
    }
  };

  const adminCreateConsultation = async (payload: {
    contactName: string;
    clubName?: string;
    phone: string;
    city?: string;
    studentSize?: string;
    channel?: string;
    note?: string;
  }) => {
    try {
      await apiRequest('/api/admin/consultations', {
        method: 'POST',
        scope: 'admin',
        body: payload,
      });
      await loadAdminData();
      showToast('Đã thêm liên hệ mới vào danh sách.');
      return { ok: true };
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi thêm liên hệ.', 'warning');
      return { ok: false };
    }
  };

  const updateConsultationStatus = async (id: string, status: string, note?: string) => {
    try {
      await apiRequest(`/api/admin/consultations/${id}`, {
        method: 'PATCH',
        scope: 'admin',
        body: { status, note },
      });
      await loadAdminData();
      showToast(`Đã cập nhật liên hệ (${status}).`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi cập nhật.', 'warning');
    }
  };

  const adminDeleteConsultation = async (id: string) => {
    try {
      await apiRequest(`/api/admin/consultations/${id}`, {
        method: 'DELETE',
        scope: 'admin',
      });
      await loadAdminData();
      showToast('Đã xóa liên hệ.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xóa liên hệ.', 'warning');
    }
  };

  return (
    <AppStateContext.Provider
      value={{
        backendOnline,
        authChecked,
        clubUser,
        adminUser,
        clubDataLoaded,
        adminDataLoaded,
        messagingStatus,
        loginClub,
        registerClub,
        loginClubWithGoogle,
        logoutClub,
        loginAdmin,
        logoutAdmin,
        changePassword,
        beltRanks,
        setBeltRanks,
        saveBeltRanks,
        coaches,
        classes,
        setClasses,
        sessionSlots,
        addSessionSlot,
        updateSessionSlot,
        deleteSessionSlot,
        students,
        importStudents,
        addOrUpdateStudent,
        invoices,
        markInvoicePaid,
        simulateBankWebhook,
        addExtraFeeToInvoice,
        generateMonthlyInvoices,
        attendanceRecords,
        saveAttendance,
        reminderMilestones,
        toggleReminderMilestone,
        reminderLogs,
        sendImmediateReminder,
        logManualZaloReminder,
        runBatchReminderSweep,
        beltExams,
        addBeltExam,
        updateBeltExam,
        deleteBeltExam,
        addExamCandidate,
        updateExamCandidate,
        deleteExamCandidate,
        addExamFeeToEligibleStudents,
        announcements,
        clubSettings,
        clubSlug,
        registrations,
        coachAccounts,
        coachRegistrations,
        addOrUpdateCoach,
        deleteCoach,
        approveCoachRegistration,
        rejectCoachRegistration,
        updateMyCoachProfile,
        createCoachAccount,
        resetCoachAccountPassword,
        deleteCoachAccount,
        approveRegistration,
        rejectRegistration,
        updateClubSettings,
        bankTransactions,
        submitConsultationLead,
        clubAccounts,
        adminCoachAccounts,
        coachesWithoutAccount,
        platformPayments,
        adminRevenueSummary,
        adminTrafficSummary,
        adminContactSummary,
        adminTrafficChart,
        adminTrafficSources,
        adminReminderLogs,
        adminSystemConfig,
        consultationLeads,
        adminBankTransactions,
        refreshAdminData,
        addClubAccount,
        adminRenewClub,
        updateClubAccountStatus,
        toggleClubFeature,
        resetClubPassword,
        adminCreateCoachAccount,
        adminRenewCoachAccount,
        adminUpdateCoachAccount,
        adminResetCoachPassword,
        adminDeleteCoachAccount,
        adminRecordPayment,
        adminDeletePayment,
        saveAdminSystemConfig,
        adminCreateConsultation,
        updateConsultationStatus,
        adminDeleteConsultation,
        auditLogs,
        toasts,
        showToast,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
};

export function useAppState(): AppStateContextValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
