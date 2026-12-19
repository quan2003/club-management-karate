import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Sliders,
  Settings,
  ScrollText,
  Plus,
  KeyRound,
  Lock,
  Unlock,
  CalendarPlus,
  Globe,
  Smartphone,
  Eye,
  Save,
  ShieldAlert,
  UserCheck,
  Wallet,
  PhoneCall,
  MessageSquare,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  Download,
  AlertTriangle,
  TrendingUp,
  UserPlus,
  ExternalLink,
  Search,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type {
  AdminCoachAccount,
  AdminPageId,
  ClubAccount,
  ClubServicePackage,
  ConsultationLead,
  TenantStatus,
} from '../../types';

const DEFAULT_CLUB_PACKAGES: ClubServicePackage[] = [
  { id: 'pkg-lam-quen', name: 'Làm quen', maxStudents: 50, priceK: 499, billingCycle: 'year' },
  { id: 'pkg-khoi-dong', name: 'Khởi động', maxStudents: 100, priceK: 999, billingCycle: 'year' },
  { id: 'pkg-tang-toc', name: 'Tăng tốc', maxStudents: 200, priceK: 1999, billingCycle: 'year' },
  { id: 'pkg-but-pha', name: 'Bứt phá', maxStudents: 300, priceK: 2490, billingCycle: 'year' },
  { id: 'pkg-chuyen-nghiep', name: 'Chuyên nghiệp', maxStudents: 500, priceK: 2999, billingCycle: 'year' },
];

function parseClubPackages(raw: string | undefined): ClubServicePackage[] {
  if (!raw) return DEFAULT_CLUB_PACKAGES;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore malformed json
  }
  return DEFAULT_CLUB_PACKAGES;
}
import { useAppState } from '../../context/AppStateContext';
import { DashboardShell, type NavItemConfig } from '../../components/layout/DashboardShell';
import { KpiCard } from '../../components/ui/KpiCard';
import { TenantStatusBadge } from '../../components/ui/Badges';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/TableStates';
import { formatVnd } from '../../utils/format';
import { buildZaloChatUrl, copyTextToClipboard } from '../../utils/zaloReminder';

interface AdminAppContainerProps {
  onLogout: () => void;
}

const HOTLINE_RAW = '0336440523';
const HOTLINE_DISPLAY = '0336 440 523';

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const AREA_LABELS: Record<string, string> = {
  landing: 'Website chính',
  club_public: 'Trang công khai CLB',
  parent_link: 'Link phụ huynh',
  registration: 'Form đăng ký',
  contact_call: 'Bấm gọi 0336 440 523',
  contact_zalo: 'Bấm Zalo 0336 440 523',
};

export const AdminAppContainer: React.FC<AdminAppContainerProps> = ({ onLogout }) => {
  const {
    adminUser,
    changePassword,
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
    messagingStatus,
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
    refreshAdminData,
    showToast,
  } = useAppState();

  React.useEffect(() => {
    void refreshAdminData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const defaultCoachFee = Number(adminSystemConfig.defaultCoachMonthlyFee || 150000);
  const defaultClubFee = Number(adminSystemConfig.defaultClubMonthlyFee || 300000);
  const supportHotline = adminSystemConfig.supportHotline || HOTLINE_RAW;

  const [activePage, setActivePage] = useState<AdminPageId>('analytics');
  const [accountSearch, setAccountSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Coach accounts filters & modals
  const [coachClubFilter, setCoachClubFilter] = useState<string>('all');
  const [coachStatusFilter, setCoachStatusFilter] = useState<string>('all');
  const [coachSearch, setCoachSearch] = useState('');
  const [createCoachOpen, setCreateCoachOpen] = useState(false);
  const [coachForm, setCoachForm] = useState({
    clubId: '',
    mode: 'existing' as 'existing' | 'new',
    coachId: '',
    fullName: '',
    phone: '',
    rank: 'Đai Đen 2 Đẳng',
    email: '',
    password: '',
    monthlyFee: defaultCoachFee,
    months: 1,
    collectPayment: true,
    paymentMethod: 'Chuyển khoản',
    note: '',
  });
  const [issuedCred, setIssuedCred] = useState<{
    title: string;
    fullName: string;
    phone: string;
    email: string;
    password: string;
    expiresAt?: string;
  } | null>(null);
  const [copiedCred, setCopiedCred] = useState(false);

  // Renew modal (shared for Coach or Club)
  const [renewTarget, setRenewTarget] = useState<
    | { type: 'coach'; id: string; name: string; sub: string; currentExpiry: string; unitFee: number }
    | {
        type: 'club';
        id: string;
        name: string;
        sub: string;
        currentExpiry: string;
        unitFee: number;
        packageId?: string;
        billingCycle?: 'year' | 'lifetime';
      }
    | null
  >(null);
  const [renewForm, setRenewForm] = useState({
    months: 3,
    years: 1,
    unitFee: 150000,
    amount: 450000,
    packageId: DEFAULT_CLUB_PACKAGES[0].id,
    packageName: DEFAULT_CLUB_PACKAGES[0].name,
    maxStudents: DEFAULT_CLUB_PACKAGES[0].maxStudents,
    billingCycle: DEFAULT_CLUB_PACKAGES[0].billingCycle as 'year' | 'lifetime',
    packagePrice: DEFAULT_CLUB_PACKAGES[0].priceK * 1000,
    paymentMethod: 'Chuyển khoản',
    note: '',
  });

  // Create Club Account Modal
  const [createClubOpen, setCreateClubOpen] = useState(false);
  const [newClub, setNewClub] = useState({
    clubName: '',
    ownerName: '',
    ownerPhone: '',
    city: 'TP. Huế',
    expiresAt: '31/03/2027',
    status: 'active' as TenantStatus,
    packageId: DEFAULT_CLUB_PACKAGES[0].id,
    years: 1,
    collectInitialPayment: true,
  });

  // Manual Payment Modal (Revenue page)
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'year' | 'lifetime'>('all');
  const [manualPayOpen, setManualPayOpen] = useState(false);
  const [manualPayForm, setManualPayForm] = useState({
    targetType: 'club' as 'coach' | 'club',
    targetName: '',
    clubId: '',
    clubName: '',
    packageId: DEFAULT_CLUB_PACKAGES[0].id,
    packageName: DEFAULT_CLUB_PACKAGES[0].name,
    billingCycle: DEFAULT_CLUB_PACKAGES[0].billingCycle as 'year' | 'lifetime',
    months: 12,
    amount: DEFAULT_CLUB_PACKAGES[0].priceK * 1000,
    paymentMethod: 'Chuyển khoản',
    note: '',
  });

  // Contacts / Leads state
  const [leadFilter, setLeadFilter] = useState<string>('all');
  const [createLeadOpen, setCreateLeadOpen] = useState(false);
  const [newLeadForm, setNewLeadForm] = useState({
    contactName: '',
    clubName: '',
    phone: '',
    city: 'TP. Huế',
    studentSize: '40 – 80 võ sinh',
    channel: `Gọi Hotline ${HOTLINE_DISPLAY}`,
    note: '',
  });
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  // System Config State synced from SQLite
  const [sysConfig, setSysConfig] = useState<Record<string, string>>(adminSystemConfig);
  React.useEffect(() => {
    setSysConfig(adminSystemConfig);
  }, [adminSystemConfig]);

  const clubPackages = useMemo(
    () => parseClubPackages(sysConfig.clubPackages || adminSystemConfig.clubPackages),
    [sysConfig.clubPackages, adminSystemConfig.clubPackages]
  );

  const updateClubPackages = (next: ClubServicePackage[]) => {
    setSysConfig((p) => ({ ...p, clubPackages: JSON.stringify(next) }));
  };

  const expiringCoaches = useMemo(
    () => adminCoachAccounts.filter((c) => c.isExpiringSoon || c.accountStatus === 'expired'),
    [adminCoachAccounts]
  );

  const navItems: NavItemConfig[] = [
    { id: 'analytics', label: 'Tổng quan & Truy cập', icon: BarChart3, group: 'VẬN HÀNH & KINH DOANH' },
    {
      id: 'coach-accounts',
      label: 'Tài khoản HLV',
      icon: UserCheck,
      badge: adminCoachAccounts.length,
      group: 'VẬN HÀNH & KINH DOANH',
    },
    {
      id: 'accounts',
      label: 'Tài khoản CLB',
      icon: Building2,
      badge: clubAccounts.length,
      group: 'VẬN HÀNH & KINH DOANH',
    },
    {
      id: 'revenue',
      label: 'Doanh thu & Thu phí',
      icon: Wallet,
      group: 'VẬN HÀNH & KINH DOANH',
    },
    {
      id: 'contacts',
      label: 'Liên hệ & Tư vấn',
      icon: PhoneCall,
      badge: adminContactSummary.newLeads > 0 ? adminContactSummary.newLeads : undefined,
      group: 'VẬN HÀNH & KINH DOANH',
    },
    { id: 'features', label: 'Bật/tắt tính năng CLB', icon: Sliders, group: 'HẠ TẦNG & CẤU HÌNH' },
    { id: 'system-config', label: 'Cấu hình hệ thống', icon: Settings, group: 'HẠ TẦNG & CẤU HÌNH' },
    { id: 'logs', label: 'Nhật ký hệ thống', icon: ScrollText, group: 'HẠ TẦNG & CẤU HÌNH' },
  ];

  const pageMeta: Record<AdminPageId, { title: string; subtitle: string }> = {
    analytics: {
      title: 'Tổng quan & Lượt truy cập Website',
      subtitle: 'Bộ đếm lượt truy cập thực tế từ SQLite, hiệu suất doanh thu và tương tác liên hệ.',
    },
    'coach-accounts': {
      title: 'Quản lý tài khoản Huấn luyện viên',
      subtitle: 'Cấp tài khoản, thu phí duy trì hàng tháng, gia hạn, khóa/mở khóa và thu hồi tài khoản HLV.',
    },
    accounts: {
      title: 'Quản lý tài khoản CLB (Multi-tenant)',
      subtitle: 'Tạo CLB mới, gia hạn kèm thu phí, khóa/mở khóa và đặt lại mật khẩu Chủ nhiệm CLB.',
    },
    revenue: {
      title: 'Thống kê doanh thu & Lịch sử thu phí',
      subtitle: 'Tổng hợp doanh thu theo bảng gói dịch vụ CLB (theo số lượng võ sinh & Năm / Vĩnh viễn).',
    },
    contacts: {
      title: `Thống kê liên hệ & Tư vấn (${HOTLINE_DISPLAY})`,
      subtitle: 'Theo dõi yêu cầu tư vấn từ Website, lượt bấm Gọi/Zalo trực tiếp và tỷ lệ chuyển đổi.',
    },
    features: {
      title: 'Phân quyền tính năng theo CLB',
      subtitle: 'Bật/tắt các phân hệ chức năng riêng cho từng câu lạc bộ.',
    },
    'system-config': {
      title: 'Cấu hình hạ tầng & Đơn giá',
      subtitle: 'Cấu hình Hotline liên hệ, đơn giá tài khoản mặc định, Zalo OA/ZNS, SMS và VietQR.',
    },
    logs: {
      title: 'Nhật ký tin nhắn & Audit Log',
      subtitle: 'Theo dõi log ZNS/SMS, đối soát Webhook ngân hàng và toàn bộ thao tác của Admin.',
    },
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshAdminData();
    setRefreshing(false);
    showToast('Đã cập nhật dữ liệu mới nhất.', 'info');
  };

  const filteredCoachAccounts = useMemo(() => {
    const q = coachSearch.trim().toLowerCase();
    return adminCoachAccounts.filter((u) => {
      if (coachClubFilter !== 'all' && u.clubId !== coachClubFilter) return false;
      if (coachStatusFilter === 'active' && u.accountStatus !== 'active') return false;
      if (coachStatusFilter === 'expiring' && !u.isExpiringSoon) return false;
      if (
        coachStatusFilter === 'inactive' &&
        u.accountStatus !== 'locked' &&
        u.accountStatus !== 'expired'
      ) {
        return false;
      }
      if (!q) return true;
      return `${u.fullName} ${u.email} ${u.phone} ${u.clubName}`.toLowerCase().includes(q);
    });
  }, [adminCoachAccounts, coachClubFilter, coachStatusFilter, coachSearch]);

  const filteredAccounts = clubAccounts.filter((a) => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return true;
    return `${a.clubName} ${a.ownerName} ${a.ownerPhone} ${a.city}`.toLowerCase().includes(q);
  });

  const filteredPayments = useMemo(
    () =>
      platformPayments.filter((p) => {
        if (paymentFilter === 'all') return true;
        if (paymentFilter === 'lifetime') return p.billingCycle === 'lifetime';
        return p.billingCycle === 'year' || (!p.billingCycle && p.targetType === 'club');
      }),
    [platformPayments, paymentFilter]
  );

  const filteredLeads = useMemo(
    () =>
      consultationLeads.filter((l) => (leadFilter === 'all' ? true : l.status === leadFilter)),
    [consultationLeads, leadFilter]
  );

  const openCreateCoachModal = () => {
    const firstClubId = clubAccounts[0]?.id || '';
    const available = coachesWithoutAccount.filter((c) => c.clubId === firstClubId);
    setCoachForm({
      clubId: firstClubId,
      mode: available.length > 0 ? 'existing' : 'new',
      coachId: available[0]?.id || '',
      fullName: '',
      phone: '',
      rank: 'Đai Đen 2 Đẳng',
      email: '',
      password: '',
      monthlyFee: defaultCoachFee,
      months: 1,
      collectPayment: true,
      paymentMethod: 'Chuyển khoản',
      note: '',
    });
    setCreateCoachOpen(true);
  };

  const handleSubmitCreateCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachForm.clubId) return;
    const res = await adminCreateCoachAccount({
      clubId: coachForm.clubId,
      coachId: coachForm.mode === 'existing' ? coachForm.coachId : undefined,
      fullName: coachForm.mode === 'new' ? coachForm.fullName : undefined,
      phone: coachForm.mode === 'new' ? coachForm.phone : undefined,
      rank: coachForm.mode === 'new' ? coachForm.rank : undefined,
      email: coachForm.email || undefined,
      password: coachForm.password || undefined,
      monthlyFee: Number(coachForm.monthlyFee) || 0,
      months: Number(coachForm.months) || 1,
      collectPayment: coachForm.collectPayment,
      paymentMethod: coachForm.paymentMethod,
      note: coachForm.note,
    });
    if (res.ok && res.email && res.tempPassword) {
      setCreateCoachOpen(false);
      setIssuedCred({
        title: 'Đã cấp tài khoản HLV thành công',
        fullName: res.fullName || coachForm.fullName || 'HLV',
        phone: res.phone || coachForm.phone || '',
        email: res.email,
        password: res.tempPassword,
        expiresAt: res.expiresAt,
      });
    }
  };

  const openRenewModal = (
    target:
      | { type: 'coach'; id: string; name: string; sub: string; currentExpiry: string; unitFee: number }
      | {
          type: 'club';
          id: string;
          name: string;
          sub: string;
          currentExpiry: string;
          unitFee: number;
          packageId?: string;
          billingCycle?: 'year' | 'lifetime';
        }
  ) => {
    setRenewTarget(target);
    if (target.type === 'club') {
      const matchedPkg =
        clubPackages.find((p) => p.id === target.packageId) || clubPackages[0] || DEFAULT_CLUB_PACKAGES[0];
      const pkgPrice = matchedPkg.priceK * 1000;
      setRenewForm({
        months: matchedPkg.billingCycle === 'lifetime' ? 0 : 12,
        years: 1,
        unitFee: pkgPrice,
        amount: pkgPrice,
        packageId: matchedPkg.id,
        packageName: matchedPkg.name,
        maxStudents: matchedPkg.maxStudents,
        billingCycle: matchedPkg.billingCycle,
        packagePrice: pkgPrice,
        paymentMethod: 'Chuyển khoản',
        note: '',
      });
    } else {
      setRenewForm((prev) => ({
        ...prev,
        months: 3,
        years: 1,
        unitFee: target.unitFee,
        amount: target.unitFee * 3,
        paymentMethod: 'Chuyển khoản',
        note: '',
      }));
    }
  };

  const handleConfirmRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewTarget) return;
    const res =
      renewTarget.type === 'coach'
        ? await adminRenewCoachAccount(renewTarget.id, {
            months: Number(renewForm.months) || 1,
            monthlyFee: Number(renewForm.unitFee) || 0,
            amount: Number(renewForm.amount) || 0,
            paymentMethod: renewForm.paymentMethod,
            note: renewForm.note,
          })
        : await adminRenewClub(renewTarget.id, {
            months: renewForm.billingCycle === 'lifetime' ? 0 : (Number(renewForm.years) || 1) * 12,
            years: Number(renewForm.years) || 1,
            amount: Number(renewForm.amount) || 0,
            paymentMethod: renewForm.paymentMethod,
            note: renewForm.note,
            packageId: renewForm.packageId,
            packageName: renewForm.packageName,
            maxStudents: renewForm.maxStudents,
            billingCycle: renewForm.billingCycle,
            packagePrice: renewForm.packagePrice,
          });
    if (res.ok) {
      setRenewTarget(null);
    }
  };

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClub.clubName.trim() || !newClub.ownerName.trim()) return;
    const selectedPkg =
      clubPackages.find((p) => p.id === newClub.packageId) || clubPackages[0] || DEFAULT_CLUB_PACKAGES[0];
    const pkgPrice = selectedPkg.priceK * 1000;
    const years = selectedPkg.billingCycle === 'lifetime' ? 1 : Math.max(1, Number(newClub.years) || 1);
    await addClubAccount({
      clubName: newClub.clubName.trim(),
      ownerName: newClub.ownerName.trim(),
      ownerPhone: newClub.ownerPhone.trim() || '0905 000 111',
      city: newClub.city,
      expiresAt: selectedPkg.billingCycle === 'lifetime' ? 'Vĩnh viễn' : '',
      status: newClub.status,
      packageId: selectedPkg.id,
      packageName: selectedPkg.name,
      maxStudents: selectedPkg.maxStudents,
      billingCycle: selectedPkg.billingCycle,
      packagePrice: pkgPrice,
      years,
      months: selectedPkg.billingCycle === 'lifetime' ? 0 : years * 12,
      collectInitialPayment: newClub.collectInitialPayment,
    });
    setNewClub({
      clubName: '',
      ownerName: '',
      ownerPhone: '',
      city: 'TP. Huế',
      expiresAt: '31/03/2027',
      status: 'active',
      packageId: clubPackages[0]?.id || DEFAULT_CLUB_PACKAGES[0].id,
      years: 1,
      collectInitialPayment: true,
    });
    setCreateClubOpen(false);
  };

  const handleConvertLeadToClub = (lead: ConsultationLead) => {
    setNewClub({
      clubName: lead.club_name || `CLB ${lead.contact_name}`,
      ownerName: lead.contact_name,
      ownerPhone: lead.phone,
      city: lead.city || 'TP. Huế',
      expiresAt: '31/03/2027',
      status: 'active',
      packageId: clubPackages[0]?.id || DEFAULT_CLUB_PACKAGES[0].id,
      years: 1,
      collectInitialPayment: true,
    });
    setCreateClubOpen(true);
    void updateConsultationStatus(lead.id, 'Đã chuyển đổi', lead.note);
  };

  const handleRemindCoachZalo = async (coach: AdminCoachAccount) => {
    const msg = `Chào ${coach.fullName}, tài khoản điểm danh HLV (${coach.email}) của ${coach.clubName} sắp đến hạn gia hạn (${coach.expiresAt}). Phí duy trì ${formatVnd(coach.monthlyFee)}/tháng. Vui lòng liên hệ Admin qua Zalo/Hotline ${HOTLINE_DISPLAY} để gia hạn tiếp tục sử dụng nhé!`;
    await copyTextToClipboard(msg);
    showToast('Đã copy tin nhắn nhắc gia hạn! Đang mở Zalo...', 'info');
    window.open(buildZaloChatUrl(coach.phone || supportHotline), '_blank', 'noopener,noreferrer');
  };

  const buildCredentialMessage = (cred: NonNullable<typeof issuedCred>) =>
    `Thông tin đăng nhập tài khoản HLV (${cred.fullName}):\n` +
    `- Link đăng nhập: ${window.location.origin}/login\n` +
    `- Email: ${cred.email}\n` +
    `- Mật khẩu tạm: ${cred.password}\n` +
    (cred.expiresAt ? `- Hạn sử dụng: ${cred.expiresAt}\n` : '') +
    `Hỗ trợ kỹ thuật & gia hạn: Zalo/Hotline ${HOTLINE_DISPLAY}`;

  const FEATURE_LABELS: { key: keyof ClubAccount['features']; label: string }[] = [
    { key: 'autoTuition', label: 'Tự tạo phiếu học phí' },
    { key: 'zaloReminder', label: 'Nhắc phí Zalo ZNS' },
    { key: 'smsFallback', label: 'SMS dự phòng' },
    { key: 'beltExamModule', label: 'Thi lên đai' },
    { key: 'parentLink', label: 'Link phụ huynh' },
    { key: 'publicClubPage', label: 'Trang công khai CLB' },
  ];

  const totalZnsSmsCost = adminReminderLogs.reduce((s, l) => s + l.costVnd, 0);
  const activeCoachAccounts = adminCoachAccounts.filter((c) => c.accountStatus === 'active');
  const coachMonthlyExpected = activeCoachAccounts.reduce((s, c) => s + c.monthlyFee, 0);

  return (
    <DashboardShell
      brandTitle="K-SPORT Admin"
      brandSubtitle="Quản trị nền tảng"
      brandAccentClass="bg-[#1D4ED8]"
      navItems={navItems}
      activeId={activePage}
      onSelect={(id) => setActivePage(id as AdminPageId)}
      pageTitle={pageMeta[activePage].title}
      pageSubtitle={pageMeta[activePage].subtitle}
      userName={adminUser?.fullName || 'Admin Vận hành'}
      userEmail={adminUser?.email}
      userRole="Quản trị viên nền tảng"
      onLogout={onLogout}
      onChangePassword={(cur, next) => changePassword('admin', cur, next)}
      searchPlaceholder="Tìm HLV, CLB, liên hệ..."
      searchQuery={activePage === 'coach-accounts' ? coachSearch : accountSearch}
      onSearchChange={(q) => {
        if (activePage === 'coach-accounts') {
          setCoachSearch(q);
        } else {
          setAccountSearch(q);
          if (q.trim() && activePage !== 'accounts') setActivePage('accounts');
        }
      }}
      topbarAction={
        <a
          href="/"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors"
        >
          <Globe className="h-3.5 w-3.5" />
          Xem Website
        </a>
      }
      sidebarFooter={
        <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] p-3 text-xs">
          <div className="font-bold text-[#1E3A8A]">Hotline / Zalo hỗ trợ</div>
          <div className="mt-0.5 font-extrabold text-[#1D4ED8] tabular-nums">
            {HOTLINE_DISPLAY}
          </div>
          <a
            href={`https://zalo.me/${supportHotline}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1E40AF]"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Mở Zalo Admin
          </a>
        </div>
      }
    >
      {/* ================================================================ */}
      {/* 1. TỔNG QUAN & LƯỢT TRUY CẬP WEBSITE (100% SQLite THẬT)          */}
      {/* ================================================================ */}
      {activePage === 'analytics' && (
        <div className="space-y-5">
          {/* Cảnh báo tài khoản sắp hết hạn */}
          {expiringCoaches.length > 0 && (
            <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-[#92400E]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
                <span>
                  Có <strong>{expiringCoaches.length} tài khoản HLV</strong> sắp hết hạn hoặc đã quá hạn sử dụng cần gia hạn.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCoachStatusFilter('expiring');
                  setActivePage('coach-accounts');
                }}
                className="rounded-lg bg-[#D97706] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B45309]"
              >
                Xem & Gia hạn ngay
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              title="Tổng lượt truy cập Web"
              value={adminTrafficSummary.totalVisits.toLocaleString('vi-VN')}
              subtitle={`Hôm nay: ${adminTrafficSummary.todayVisits} • 7 ngày: ${adminTrafficSummary.last7DaysVisits}`}
              trend={`Mobile ${adminTrafficSummary.mobileShare}%`}
              trendTone="positive"
              icon={Globe}
            />
            <KpiCard
              title="Doanh thu tháng này"
              value={formatVnd(adminRevenueSummary.currentMonthRevenue)}
              subtitle={`Tháng ${adminRevenueSummary.currentMonth} • Dự thu gói năm ${formatVnd(adminRevenueSummary.estimatedAnnualArr)}/năm`}
              trend={`Tổng ${formatVnd(adminRevenueSummary.totalRevenue)}`}
              trendTone="positive"
              icon={Wallet}
              iconBg="bg-[#DCFCE7]"
              iconColor="text-[#15803D]"
            />
            <KpiCard
              title="Tài khoản HLV & CLB"
              value={`${activeCoachAccounts.length} HLV / ${clubAccounts.length} CLB`}
              subtitle={`Dự thu HLV: ${formatVnd(coachMonthlyExpected)}/tháng`}
              trend={`${adminCoachAccounts.length} TK HLV`}
              trendTone="neutral"
              icon={UserCheck}
            />
            <KpiCard
              title={`Liên hệ (${HOTLINE_DISPLAY})`}
              value={`${adminContactSummary.totalLeads} khách`}
              subtitle={`Bấm gọi: ${adminContactSummary.callClicks} • Bấm Zalo: ${adminContactSummary.zaloClicks}`}
              trend={`${adminContactSummary.newLeads} mới chưa xử lý`}
              trendTone={adminContactSummary.newLeads > 0 ? 'warning' : 'positive'}
              icon={PhoneCall}
              iconBg="bg-[#FEF3C7]"
              iconColor="text-[#B45309]"
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="saas-card p-5 xl:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Biểu đồ lượt truy cập thực tế (7 ngày gần nhất)
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Tự động cộng dồn mỗi khi khách mở Website, Trang CLB, Link phụ huynh hoặc Form đăng ký
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  Làm mới
                </button>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={adminTrafficChart}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} width={36} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area
                      type="monotone"
                      dataKey="parentLink"
                      name="Link phụ huynh"
                      stroke="#16A34A"
                      fill="#DCFCE7"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="landing"
                      name="Website chính"
                      stroke="#1D4ED8"
                      fill="#DBEAFE"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="clubPublic"
                      name="Trang CLB"
                      stroke="#D97706"
                      fill="#FEF3C7"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="saas-card p-5 xl:col-span-4 space-y-4">
              <h2 className="text-sm font-bold text-[#0F172A]">Nguồn truy cập thực tế</h2>
              <div className="space-y-3">
                {adminTrafficSources.map((src) => (
                  <div key={src.source}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-[#334155]">{src.source}</span>
                      <span className="font-bold text-[#0F172A] tabular-nums">
                        {src.share}% ({src.visits})
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F1F5F9] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1D4ED8]"
                        style={{ width: `${Math.max(4, src.share)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F1F5F9] text-xs">
                <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                  <div className="text-[11px] text-[#64748B]">Website chính</div>
                  <div className="text-base font-extrabold text-[#0F172A] tabular-nums">
                    {adminTrafficSummary.landingVisits}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                  <div className="text-[11px] text-[#64748B]">Link phụ huynh</div>
                  <div className="text-base font-extrabold text-[#15803D] tabular-nums">
                    {adminTrafficSummary.parentLinkVisits}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                  <div className="text-[11px] text-[#64748B]">Trang CLB</div>
                  <div className="text-base font-extrabold text-[#B45309] tabular-nums">
                    {adminTrafficSummary.clubPublicVisits}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F8FAFC] p-2.5">
                  <div className="text-[11px] text-[#64748B]">Form đăng ký</div>
                  <div className="text-base font-extrabold text-[#1D4ED8] tabular-nums">
                    {adminTrafficSummary.registrationVisits}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 15 lượt truy cập gần nhất */}
          <div className="saas-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">Lượt truy cập & tương tác gần nhất</h2>
              <span className="text-[11px] text-[#64748B]">Ghi nhận trực tiếp vào SQLite</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                    <th className="px-5 py-2.5">Thời gian</th>
                    <th className="px-4 py-2.5">Khu vực</th>
                    <th className="px-4 py-2.5">Đường dẫn</th>
                    <th className="px-4 py-2.5">Nguồn</th>
                    <th className="px-5 py-2.5 text-right">Thiết bị</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {adminTrafficSummary.recentVisits.slice(0, 12).map((v) => (
                    <tr key={v.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-2.5 tabular-nums text-[#64748B]">{v.createdAt}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                        {AREA_LABELS[v.area] || v.area}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-[#475569]">{v.path}</td>
                      <td className="px-4 py-2.5 text-[#334155]">{v.source}</td>
                      <td className="px-5 py-2.5 text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            v.device === 'Mobile'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : 'bg-[#F1F5F9] text-[#475569]'
                          }`}
                        >
                          <Smartphone className="h-3 w-3" />
                          {v.device}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {adminTrafficSummary.recentVisits.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-[#64748B]">
                        Chưa ghi nhận lượt truy cập nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 2. QUẢN LÝ TÀI KHOẢN HUẤN LUYỆN VIÊN (Cấp, Phí tháng, Gia hạn, Thu hồi) */}
      {/* ================================================================ */}
      {activePage === 'coach-accounts' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <KpiCard
              title="Tổng TK HLV"
              value={String(adminCoachAccounts.length)}
              subtitle={`${activeCoachAccounts.length} đang hoạt động`}
              icon={UserCheck}
            />
            <KpiCard
              title="Sắp hết hạn / Quá hạn"
              value={String(expiringCoaches.length)}
              subtitle="Trong 15 ngày tới"
              trendTone={expiringCoaches.length > 0 ? 'warning' : 'positive'}
              icon={AlertTriangle}
              iconBg="bg-[#FEF3C7]"
              iconColor="text-[#B45309]"
            />
            <KpiCard
              title="Dự thu TK HLV / tháng"
              value={formatVnd(coachMonthlyExpected)}
              subtitle={`Đơn giá mặc định ${formatVnd(defaultCoachFee)}/tháng`}
              icon={Wallet}
              iconBg="bg-[#DCFCE7]"
              iconColor="text-[#15803D]"
            />
            <KpiCard
              title="Tổng thu từ TK HLV"
              value={formatVnd(adminRevenueSummary.coachRevenue)}
              subtitle="Lũy kế toàn bộ lịch sử"
              icon={TrendingUp}
            />
          </div>

          <div className="saas-card overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={coachSearch}
                    onChange={(e) => setCoachSearch(e.target.value)}
                    placeholder="Tìm tên, email, SĐT HLV..."
                    className="saas-input pl-8 pr-3 py-1.5 text-xs w-52"
                  />
                </div>
                <select
                  value={coachClubFilter}
                  onChange={(e) => setCoachClubFilter(e.target.value)}
                  className="saas-input px-2.5 py-1.5 text-xs"
                >
                  <option value="all">Tất cả CLB ({clubAccounts.length})</option>
                  {clubAccounts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.clubName}
                    </option>
                  ))}
                </select>
                <select
                  value={coachStatusFilter}
                  onChange={(e) => setCoachStatusFilter(e.target.value)}
                  className="saas-input px-2.5 py-1.5 text-xs"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="active">Đang hoạt động</option>
                  <option value="expiring">Sắp hết hạn (≤15 ngày)</option>
                  <option value="inactive">Đã khóa / Hết hạn</option>
                </select>
              </div>
              <button
                type="button"
                onClick={openCreateCoachModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Cấp tài khoản HLV
              </button>
            </div>

            {filteredCoachAccounts.length === 0 ? (
              <EmptyState
                title="Không có tài khoản HLV nào phù hợp"
                description="Bấm Cấp tài khoản HLV để tạo tài khoản mới và tính phí duy trì hàng tháng."
                actionLabel="Cấp tài khoản HLV"
                onAction={openCreateCoachModal}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                      <th className="px-4 py-3">Huấn luyện viên & Email</th>
                      <th className="px-4 py-3">Thuộc CLB</th>
                      <th className="px-4 py-3 text-right">Phí / tháng</th>
                      <th className="px-4 py-3">Hạn dùng & Trạng thái</th>
                      <th className="px-4 py-3">Đăng nhập gần nhất</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredCoachAccounts.map((coach) => (
                      <tr key={coach.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A]">{coach.fullName}</div>
                          <div className="text-[11px] text-[#1D4ED8] font-mono">{coach.email}</div>
                          <div className="text-[11px] text-[#64748B]">
                            {coach.phone || 'Chưa có SĐT'} • {coach.classCount} lớp phụ trách
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#334155]">{coach.clubName}</div>
                          <div className="text-[11px] text-[#64748B]">{coach.coachRank}</div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="font-bold text-[#0F172A] tabular-nums">
                            {formatVnd(coach.monthlyFee)}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const input = window.prompt(
                                `Nhập mức phí tháng mới (VNĐ) cho ${coach.fullName}:`,
                                String(coach.monthlyFee)
                              );
                              if (input !== null && !Number.isNaN(Number(input))) {
                                void adminUpdateCoachAccount(coach.id, {
                                  monthlyFee: Math.max(0, Number(input)),
                                });
                              }
                            }}
                            className="text-[11px] text-[#1D4ED8] hover:underline"
                          >
                            Sửa giá
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A] tabular-nums">
                            {coach.expiresAt}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {coach.accountStatus === 'locked' && (
                              <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                                Đã khóa
                              </span>
                            )}
                            {coach.accountStatus === 'expired' && (
                              <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[10px] font-semibold text-[#B91C1C]">
                                Đã hết hạn
                              </span>
                            )}
                            {coach.accountStatus === 'active' && coach.isExpiringSoon && (
                              <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                                Sắp hết hạn (còn {coach.daysRemaining} ngày)
                              </span>
                            )}
                            {coach.accountStatus === 'active' && !coach.isExpiringSoon && (
                              <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]">
                                Đang hoạt động
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[11px] text-[#64748B] tabular-nums">
                          {coach.lastLoginAt || 'Chưa đăng nhập'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                openRenewModal({
                                  type: 'coach',
                                  id: coach.id,
                                  name: coach.fullName,
                                  sub: `${coach.clubName} • ${coach.email}`,
                                  currentExpiry: coach.expiresAt,
                                  unitFee: coach.monthlyFee,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-1 text-[11px] font-semibold text-[#15803D] hover:bg-[#BBF7D0]"
                            >
                              <CalendarPlus className="h-3 w-3" />
                              Gia hạn
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await adminResetCoachPassword(coach.id);
                                if (res.ok && res.tempPassword) {
                                  setIssuedCred({
                                    title: 'Đã cấp lại mật khẩu HLV',
                                    fullName: coach.fullName,
                                    phone: coach.phone,
                                    email: coach.email,
                                    password: res.tempPassword,
                                    expiresAt: coach.expiresAt,
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] px-2 py-1 text-[11px] font-medium text-[#334155] hover:bg-[#F8FAFC]"
                              title="Đặt lại mật khẩu"
                            >
                              <KeyRound className="h-3 w-3" />
                              Đổi MK
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRemindCoachZalo(coach)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                              title="Nhắc gia hạn qua Zalo"
                            >
                              <MessageSquare className="h-3 w-3" />
                              Zalo
                            </button>
                            {coach.accountStatus !== 'locked' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void adminUpdateCoachAccount(coach.id, { accountStatus: 'locked' })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] px-2 py-1 text-[11px] font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                              >
                                <Lock className="h-3 w-3" />
                                Khóa
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  void adminUpdateCoachAccount(coach.id, { accountStatus: 'active' })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#BBF7D0] px-2 py-1 text-[11px] font-medium text-[#15803D] hover:bg-[#F0FDF4]"
                              >
                                <Unlock className="h-3 w-3" />
                                Mở
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Thu hồi vĩnh viễn tài khoản đăng nhập "${coach.email}" của ${coach.fullName}? (Hồ sơ HLV & lịch sử lớp vẫn được giữ lại)`
                                  )
                                ) {
                                  void adminDeleteCoachAccount(coach.id);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] px-2 py-1 text-[11px] font-medium text-[#64748B] hover:border-[#FCA5A5] hover:text-[#DC2626]"
                              title="Thu hồi tài khoản"
                            >
                              <Trash2 className="h-3 w-3" />
                              Thu hồi
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 3. QUẢN LÝ TÀI KHOẢN CLB (MULTI-TENANT)                          */}
      {/* ================================================================ */}
      {activePage === 'accounts' && (
        <div className="space-y-4">
          <div className="saas-card overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Danh sách tài khoản CLB ({filteredAccounts.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Mỗi CLB dữ liệu tách biệt hoàn toàn — gia hạn kèm thu phí sẽ tự cộng vào Doanh thu
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateClubOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo tài khoản CLB
              </button>
            </div>

            {filteredAccounts.length === 0 ? (
              <EmptyState
                title="Không có tài khoản CLB phù hợp"
                description="Thử xóa từ khóa tìm kiếm hoặc tạo tài khoản CLB mới."
                actionLabel="Tạo tài khoản CLB"
                onAction={() => setCreateClubOpen(true)}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                      <th className="px-4 py-3">Câu lạc bộ</th>
                      <th className="px-4 py-3">Chủ nhiệm / SĐT</th>
                      <th className="px-4 py-3 text-center">VS / TK HLV</th>
                      <th className="px-4 py-3 text-right">Gói dịch vụ</th>
                      <th className="px-4 py-3">Hạn dùng</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredAccounts.map((acc) => (
                      <tr key={acc.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A]">{acc.clubName}</div>
                          <div className="text-[11px] text-[#64748B]">
                            {acc.city} • {acc.ownerEmail || acc.createdAt}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#334155]">{acc.ownerName}</div>
                          <div className="text-[11px] text-[#64748B] tabular-nums">{acc.ownerPhone}</div>
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-[#0F172A] tabular-nums">
                          {acc.studentCount} VS •{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setCoachClubFilter(acc.id);
                              setActivePage('coach-accounts');
                            }}
                            className="text-[#1D4ED8] hover:underline"
                          >
                            {acc.coachAccountCount ?? 0} HLV
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {acc.packageName ? (
                            <div>
                              <div className="font-bold text-[#0F172A]">
                                {acc.packageName} ({acc.maxStudents || 0} VS)
                              </div>
                              <div className="text-[11px] text-[#15803D] font-semibold">
                                {formatVnd(acc.packagePrice || 0)}
                                {acc.billingCycle === 'lifetime' ? ' • Vĩnh viễn' : ' / năm'}
                              </div>
                            </div>
                          ) : (
                            <span className="text-[#94A3B8]">Chưa gắn gói</span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-medium text-[#334155]">
                          {acc.expiresAt}
                        </td>
                        <td className="px-4 py-3">
                          <TenantStatusBadge status={acc.status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                openRenewModal({
                                  type: 'club',
                                  id: acc.id,
                                  name: acc.clubName,
                                  sub: `${acc.ownerName} • ${acc.ownerPhone}`,
                                  currentExpiry: acc.expiresAt,
                                  unitFee: acc.packagePrice || 0,
                                  packageId: acc.packageId,
                                  billingCycle: acc.billingCycle,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-[#DCFCE7] px-2 py-1 text-[11px] font-semibold text-[#15803D] hover:bg-[#BBF7D0]"
                            >
                              <CalendarPlus className="h-3 w-3" />
                              Gia hạn
                            </button>
                            <button
                              type="button"
                              onClick={() => void resetClubPassword(acc.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] px-2 py-1 text-[11px] font-medium text-[#334155] hover:bg-[#F8FAFC]"
                            >
                              <KeyRound className="h-3 w-3" />
                              Đổi MK
                            </button>
                            {acc.status !== 'locked' ? (
                              <button
                                type="button"
                                onClick={() => void updateClubAccountStatus(acc.id, 'locked')}
                                className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] px-2 py-1 text-[11px] font-medium text-[#DC2626] hover:bg-[#FEF2F2]"
                              >
                                <Lock className="h-3 w-3" />
                                Khóa
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void updateClubAccountStatus(acc.id, 'active')}
                                className="inline-flex items-center gap-1 rounded-md border border-[#BBF7D0] px-2 py-1 text-[11px] font-medium text-[#15803D] hover:bg-[#F0FDF4]"
                              >
                                <Unlock className="h-3 w-3" />
                                Mở khóa
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 4. THỐNG KÊ DOANH THU & LỊCH SỬ THU PHÍ NỀN TẢNG                */}
      {/* ================================================================ */}
      {activePage === 'revenue' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              title={`Doanh thu tháng ${adminRevenueSummary.currentMonth}`}
              value={formatVnd(adminRevenueSummary.currentMonthRevenue)}
              subtitle="Thu từ cấp mới & gia hạn TK"
              trendTone="positive"
              icon={Wallet}
              iconBg="bg-[#DCFCE7]"
              iconColor="text-[#15803D]"
            />
            <KpiCard
              title="Tổng doanh thu lũy kế"
              value={formatVnd(adminRevenueSummary.totalRevenue)}
              subtitle={`Gói Năm: ${formatVnd(adminRevenueSummary.annualPackageRevenue)} • Vĩnh viễn: ${formatVnd(adminRevenueSummary.lifetimePackageRevenue)}`}
              icon={TrendingUp}
            />
            <KpiCard
              title="Dự kiến định kỳ (Năm)"
              value={formatVnd(adminRevenueSummary.estimatedAnnualArr)}
              subtitle={`Tính trên ${adminRevenueSummary.activeAnnualClubsCount} CLB gói Năm (${adminRevenueSummary.activeLifetimeClubsCount} Vĩnh viễn)`}
              icon={BarChart3}
            />
            <KpiCard
              title="Số giao dịch đã thu"
              value={`${adminRevenueSummary.transactionCount} phiếu`}
              subtitle={`Sắp hết hạn cần thu: ${adminRevenueSummary.expiringSoonCount} TK`}
              icon={CalendarPlus}
              iconBg="bg-[#FEF3C7]"
              iconColor="text-[#B45309]"
            />
          </div>

          <div className="saas-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Biểu đồ doanh thu 6 tháng gần nhất
                </h2>
                <p className="text-xs text-[#64748B]">
                  Phân tách nguồn thu theo Gói Năm và Gói Vĩnh viễn từ bảng gói dịch vụ CLB
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `doanh-thu-nen-tang-${adminRevenueSummary.currentMonth.replace('/', '-')}.csv`,
                      ['Thời gian', 'Kỳ', 'Loại', 'Đối tượng', 'CLB', 'Số tháng', 'Số tiền (VNĐ)', 'Phương thức', 'Ghi chú'],
                      filteredPayments.map((p) => [
                        p.paidAt,
                        p.billingMonth,
                        p.targetType === 'coach' ? 'Tài khoản HLV' : 'Tài khoản CLB',
                        p.targetName,
                        p.clubName,
                        p.months,
                        p.amount,
                        p.paymentMethod,
                        p.note,
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Xuất CSV
                </button>
                <button
                  type="button"
                  onClick={() => setManualPayOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ghi nhận khoản thu
                </button>
              </div>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={adminRevenueSummary.monthlyChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                    width={48}
                  />
                  <Tooltip
                    formatter={(val) => formatVnd(Number(val))}
                    contentStyle={{ borderRadius: 10, fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="annualRevenue" name="Gói Năm" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="lifetimeRevenue" name="Gói Vĩnh viễn" fill="#16A34A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="saas-card overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Lịch sử thu phí tài khoản ({filteredPayments.length})
              </h2>
              <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
                {(
                  [
                    ['all', 'Tất cả'],
                    ['year', 'Gói Năm'],
                    ['lifetime', 'Vĩnh viễn'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPaymentFilter(k)}
                    className={`rounded-md px-2.5 py-1 font-medium ${
                      paymentFilter === k ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {filteredPayments.length === 0 ? (
              <EmptyState
                title="Chưa có giao dịch thu phí nào"
                description="Mỗi khi bạn cấp hoặc gia hạn tài khoản HLV/CLB có thu tiền, giao dịch sẽ tự động lưu tại đây."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                      <th className="px-4 py-3">Thời gian</th>
                      <th className="px-4 py-3">Loại</th>
                      <th className="px-4 py-3">Đối tượng / CLB</th>
                      <th className="px-4 py-3 text-center">Kỳ hạn</th>
                      <th className="px-4 py-3 text-right">Số tiền</th>
                      <th className="px-4 py-3">Hình thức & Ghi chú</th>
                      <th className="px-4 py-3 text-right">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 tabular-nums text-[#64748B]">{p.paidAt}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              p.billingCycle === 'lifetime'
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : 'bg-[#DBEAFE] text-[#1D4ED8]'
                            }`}
                          >
                            {p.packageName
                              ? `${p.packageName} (${p.billingCycle === 'lifetime' ? 'Vĩnh viễn' : 'Năm'})`
                              : p.targetType === 'coach'
                              ? 'TK HLV'
                              : 'TK CLB'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A]">{p.targetName}</div>
                          {p.clubName && p.clubName !== p.targetName && (
                            <div className="text-[11px] text-[#64748B]">{p.clubName}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center font-medium text-[#334155]">
                          {p.billingCycle === 'lifetime'
                            ? 'Vĩnh viễn'
                            : p.months >= 12
                            ? `${Math.round(p.months / 12)} năm`
                            : `${p.months} tháng`}
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-[#15803D] tabular-nums">
                          +{formatVnd(p.amount)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#334155]">{p.paymentMethod}</div>
                          <div className="text-[11px] text-[#64748B]">{p.note}</div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Xóa phiếu thu ${formatVnd(p.amount)} của ${p.targetName}?`)) {
                                void adminDeletePayment(p.id);
                              }
                            }}
                            className="rounded-md p-1.5 text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                            title="Xóa phiếu thu"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 5. THỐNG KÊ LIÊN HỆ & TƯ VẤN (HOTLINE 0336 440 523)             */}
      {/* ================================================================ */}
      {activePage === 'contacts' && (
        <div className="space-y-5">
          {/* Banner Hotline/Zalo chính thức */}
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                <PhoneCall className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#0F172A]">
                  Số Hotline & Zalo liên hệ chính thức: <span className="text-[#1D4ED8] text-sm">{HOTLINE_DISPLAY}</span>
                </div>
                <div className="text-[11px] text-[#475569]">
                  Website đang gắn trực tiếp số <strong>{supportHotline}</strong> • Khách bấm gọi:{' '}
                  <strong>{adminContactSummary.callClicks}</strong> lượt • Khách bấm Zalo:{' '}
                  <strong>{adminContactSummary.zaloClicks}</strong> lượt
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={`https://zalo.me/${supportHotline}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Mở Zalo {HOTLINE_DISPLAY}
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <KpiCard
              title="Tổng yêu cầu liên hệ"
              value={String(adminContactSummary.totalLeads)}
              subtitle="Form web + gọi trực tiếp"
              icon={PhoneCall}
            />
            <KpiCard
              title="Mới chưa xử lý"
              value={String(adminContactSummary.newLeads)}
              subtitle="Cần gọi / nhắn Zalo sớm"
              trendTone={adminContactSummary.newLeads > 0 ? 'warning' : 'positive'}
              icon={AlertTriangle}
              iconBg="bg-[#FEF3C7]"
              iconColor="text-[#B45309]"
            />
            <KpiCard
              title="Đã liên hệ Zalo"
              value={String(adminContactSummary.contactedLeads)}
              subtitle="Đang tư vấn triển khai"
              icon={MessageSquare}
            />
            <KpiCard
              title="Tỷ lệ chuyển đổi"
              value={`${adminContactSummary.conversionRate}%`}
              subtitle={`${adminContactSummary.convertedLeads} CLB đã cấp tài khoản`}
              trendTone="positive"
              icon={TrendingUp}
              iconBg="bg-[#DCFCE7]"
              iconColor="text-[#15803D]"
            />
          </div>

          <div className="saas-card overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Danh sách liên hệ ({filteredLeads.length})
                </h2>
                <select
                  value={leadFilter}
                  onChange={(e) => setLeadFilter(e.target.value)}
                  className="saas-input px-2.5 py-1 text-xs"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="Mới">Mới</option>
                  <option value="Đã liên hệ Zalo">Đã liên hệ Zalo</option>
                  <option value="Đã cấp dùng thử">Đã cấp dùng thử</option>
                  <option value="Đã chuyển đổi">Đã chuyển đổi</option>
                  <option value="Không phù hợp">Không phù hợp</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      'danh-sach-lien-he-tu-van.csv',
                      ['Thời gian', 'Người liên hệ', 'CLB', 'SĐT', 'Thành phố', 'Quy mô', 'Kênh', 'Trạng thái', 'Ghi chú'],
                      filteredLeads.map((l) => [
                        l.created_at,
                        l.contact_name,
                        l.club_name,
                        l.phone,
                        l.city,
                        l.student_size,
                        l.channel || 'Form Website',
                        l.status,
                        l.note || '',
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Xuất CSV
                </button>
                <button
                  type="button"
                  onClick={() => setCreateLeadOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm liên hệ
                </button>
              </div>
            </div>

            {filteredLeads.length === 0 ? (
              <EmptyState
                title="Chưa có liên hệ nào"
                description={`Mỗi khi khách gửi form tư vấn trên website hoặc bạn ghi nhận khách gọi vào ${HOTLINE_DISPLAY}, thông tin sẽ hiện tại đây.`}
                actionLabel="Thêm liên hệ mới"
                onAction={() => setCreateLeadOpen(true)}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                      <th className="px-4 py-3">Thời gian & Kênh</th>
                      <th className="px-4 py-3">Người liên hệ & CLB</th>
                      <th className="px-4 py-3">SĐT / Zalo</th>
                      <th className="px-4 py-3">Ghi chú chăm sóc</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {filteredLeads.map((lead) => (
                      <tr key={lead.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3">
                          <div className="tabular-nums text-[#475569]">{lead.created_at}</div>
                          <div className="text-[10px] text-[#64748B]">{lead.channel || 'Form Website'}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A]">{lead.contact_name}</div>
                          <div className="text-[11px] text-[#64748B]">
                            {lead.club_name} • {lead.city} ({lead.student_size})
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-[#1D4ED8] tabular-nums">{lead.phone}</div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <a
                              href={`tel:${lead.phone.replace(/\s+/g, '')}`}
                              className="text-[11px] text-[#15803D] hover:underline"
                            >
                              Gọi
                            </a>
                            <span className="text-[#CBD5E1]">•</span>
                            <a
                              href={buildZaloChatUrl(lead.phone)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-[#1D4ED8] hover:underline"
                            >
                              Mở Zalo
                            </a>
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-[220px]">
                          {editingNoteId === lead.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editingNoteText}
                                onChange={(e) => setEditingNoteText(e.target.value)}
                                className="saas-input px-2 py-1 text-xs flex-1"
                                placeholder="Ghi chú..."
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  await updateConsultationStatus(lead.id, lead.status, editingNoteText);
                                  setEditingNoteId(null);
                                }}
                                className="rounded bg-[#1D4ED8] px-2 py-1 text-[11px] text-white"
                              >
                                Lưu
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteId(lead.id);
                                setEditingNoteText(lead.note || '');
                              }}
                              className="text-left text-[11px] text-[#475569] hover:text-[#1D4ED8]"
                            >
                              {lead.note ? lead.note : '+ Thêm ghi chú'}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={lead.status}
                            onChange={(e) =>
                              void updateConsultationStatus(lead.id, e.target.value, lead.note)
                            }
                            className="saas-input px-2 py-1 text-xs font-medium"
                          >
                            <option value="Mới">Mới</option>
                            <option value="Đã liên hệ Zalo">Đã liên hệ Zalo</option>
                            <option value="Đã cấp dùng thử">Đã cấp dùng thử</option>
                            <option value="Đã chuyển đổi">Đã chuyển đổi</option>
                            <option value="Không phù hợp">Không phù hợp</option>
                          </select>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConvertLeadToClub(lead)}
                              className="rounded-md bg-[#DCFCE7] px-2 py-1 text-[11px] font-semibold text-[#15803D] hover:bg-[#BBF7D0]"
                            >
                              Tạo CLB
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa liên hệ của ${lead.contact_name}?`)) {
                                  void adminDeleteConsultation(lead.id);
                                }
                              }}
                              className="rounded-md p-1 text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 6. BẬT/TẮT TÍNH NĂNG THEO CLB                                    */}
      {/* ================================================================ */}
      {activePage === 'features' && (
        <div className="saas-card overflow-hidden">
          <div className="p-4 border-b border-[#E2E8F0]">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Ma trận bật/tắt tính năng theo tài khoản CLB
            </h2>
            <p className="text-xs text-[#64748B]">
              Điều khiển nhanh các phân hệ đang kích hoạt cho từng CLB.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                  <th className="px-5 py-3">Câu lạc bộ</th>
                  {FEATURE_LABELS.map((f) => (
                    <th key={f.key} className="px-3 py-3 text-center">
                      {f.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {clubAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-[#0F172A]">{acc.clubName}</div>
                      <div className="mt-0.5">
                        <TenantStatusBadge status={acc.status} />
                      </div>
                    </td>
                    {FEATURE_LABELS.map((f) => {
                      const on = acc.features[f.key];
                      return (
                        <td key={f.key} className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => void toggleClubFeature(acc.id, f.key)}
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                              on ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
                            }`}
                            aria-label={`${f.label} - ${acc.clubName}`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                on ? 'translate-x-4.5' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* 7. CẤU HÌNH HẠ TẦNG & ĐƠN GIÁ HỆ THỐNG                           */}
      {/* ================================================================ */}
      {activePage === 'system-config' && (
        <div className="saas-card p-6 max-w-3xl space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F1F5F9]">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Hotline liên hệ, Đơn giá tài khoản & Hạ tầng gửi tin
            </h2>
            <div className="flex items-center gap-2 text-[11px]">
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  messagingStatus.zaloMode === 'LIVE'
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                Zalo ZNS: {messagingStatus.zaloMode}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  messagingStatus.smsMode === 'LIVE'
                    ? 'bg-[#DCFCE7] text-[#15803D]'
                    : 'bg-[#FEF3C7] text-[#B45309]'
                }`}
              >
                SMS: {messagingStatus.smsMode}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Số Hotline / Zalo liên hệ chính
              </label>
              <input
                type="text"
                value={sysConfig.supportHotline || HOTLINE_RAW}
                onChange={(e) => setSysConfig((p) => ({ ...p, supportHotline: e.target.value }))}
                className="saas-input w-full px-3 py-2 font-semibold text-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Đường dẫn Zalo hỗ trợ
              </label>
              <input
                type="text"
                value={sysConfig.supportZalo || `https://zalo.me/${HOTLINE_RAW}`}
                onChange={(e) => setSysConfig((p) => ({ ...p, supportZalo: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Đơn giá mặc định TK HLV / tháng (VNĐ)
              </label>
              <input
                type="number"
                value={sysConfig.defaultCoachMonthlyFee || '150000'}
                onChange={(e) =>
                  setSysConfig((p) => ({ ...p, defaultCoachMonthlyFee: e.target.value }))
                }
                className="saas-input w-full px-3 py-2 font-semibold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Zalo OA ID</label>
              <input
                type="text"
                value={sysConfig.zaloOaId || ''}
                onChange={(e) => setSysConfig((p) => ({ ...p, zaloOaId: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Template ID Zalo ZNS
              </label>
              <input
                type="text"
                value={sysConfig.zaloZnsTemplateId || ''}
                onChange={(e) => setSysConfig((p) => ({ ...p, zaloZnsTemplateId: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                SMS Brandname dự phòng
              </label>
              <input
                type="text"
                value={sysConfig.smsBrandname || ''}
                onChange={(e) => setSysConfig((p) => ({ ...p, smsBrandname: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Cổng VietQR</label>
              <input
                type="text"
                value={sysConfig.vietqrGateway || ''}
                onChange={(e) => setSysConfig((p) => ({ ...p, vietqrGateway: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">
              Mẫu tin nhắc học phí mặc định
            </label>
            <textarea
              rows={3}
              value={sysConfig.defaultReminderTemplate || ''}
              onChange={(e) =>
                setSysConfig((p) => ({ ...p, defaultReminderTemplate: e.target.value }))
              }
              className="saas-input w-full px-3 py-2"
            />
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  Bảng gói dịch vụ CLB (theo số lượng võ sinh & Năm / Vĩnh viễn)
                </h3>
                <p className="text-[11px] text-[#64748B]">
                  Dùng làm chuẩn khi gia hạn / nâng cấp gói cho các CLB và báo cáo doanh thu.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateClubPackages([
                    ...clubPackages,
                    {
                      id: `pkg-${Date.now()}`,
                      name: 'Gói mới',
                      maxStudents: 100,
                      priceK: 999,
                      billingCycle: 'year',
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF]"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm gói CLB
              </button>
            </div>
            <div className="space-y-2">
              {clubPackages.map((pkg, idx) => (
                <div
                  key={pkg.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-[#E2E8F0] bg-white p-2.5"
                >
                  <input
                    type="text"
                    value={pkg.name}
                    onChange={(e) => {
                      const next = [...clubPackages];
                      next[idx] = { ...pkg, name: e.target.value };
                      updateClubPackages(next);
                    }}
                    placeholder="Tên gói"
                    className="saas-input sm:col-span-3 px-2.5 py-1.5 font-semibold"
                  />
                  <div className="sm:col-span-3 flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      value={pkg.maxStudents}
                      onChange={(e) => {
                        const next = [...clubPackages];
                        next[idx] = { ...pkg, maxStudents: Number(e.target.value) || 0 };
                        updateClubPackages(next);
                      }}
                      className="saas-input w-full px-2.5 py-1.5 font-semibold tabular-nums"
                    />
                    <span className="shrink-0 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-[11px] text-[#475569]">
                      võ sinh
                    </span>
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      value={pkg.priceK}
                      onChange={(e) => {
                        const next = [...clubPackages];
                        next[idx] = { ...pkg, priceK: Number(e.target.value) || 0 };
                        updateClubPackages(next);
                      }}
                      className="saas-input w-full px-2.5 py-1.5 font-semibold tabular-nums"
                    />
                    <span className="shrink-0 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1.5 text-[11px] text-[#475569]">
                      .000đ
                    </span>
                  </div>
                  <select
                    value={pkg.billingCycle}
                    onChange={(e) => {
                      const next = [...clubPackages];
                      next[idx] = {
                        ...pkg,
                        billingCycle: e.target.value === 'lifetime' ? 'lifetime' : 'year',
                      };
                      updateClubPackages(next);
                    }}
                    className="saas-input sm:col-span-2 px-2 py-1.5 font-medium"
                  >
                    <option value="year">/ năm</option>
                    <option value="lifetime">Vĩnh viễn</option>
                  </select>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => updateClubPackages(clubPackages.filter((_, i) => i !== idx))}
                      className="rounded-lg border border-[#FECACA] p-1.5 text-[#DC2626] hover:bg-[#FEF2F2]"
                      title="Xóa gói"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void saveAdminSystemConfig(sysConfig)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            <Save className="h-3.5 w-3.5" />
            Lưu cấu hình hệ thống
          </button>
        </div>
      )}

      {/* ================================================================ */}
      {/* 8. NHẬT KÝ HỆ THỐNG & AUDIT LOG                                  */}
      {/* ================================================================ */}
      {activePage === 'logs' && (
        <div className="space-y-6">
          <div className="saas-card overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#0F172A]">
                  Log tin nhắn ZNS / SMS toàn hệ thống ({adminReminderLogs.length})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Tổng chi phí tin nhắn: <strong className="text-[#0F172A]">{formatVnd(totalZnsSmsCost)}</strong>
                </p>
              </div>
            </div>
            {adminReminderLogs.length === 0 ? (
              <EmptyState title="Chưa có log tin nhắn" description="Chưa ghi nhận tin nhắn ZNS/SMS nào." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                      <th className="px-5 py-3">Thời gian</th>
                      <th className="px-4 py-3">CLB / Võ sinh</th>
                      <th className="px-4 py-3">Kênh</th>
                      <th className="px-4 py-3 text-right">Chi phí</th>
                      <th className="px-5 py-3">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {adminReminderLogs.slice(0, 30).map((log) => (
                      <tr key={log.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3 tabular-nums text-[#64748B]">{log.timestamp}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#0F172A]">{log.studentName}</div>
                          <div className="text-[11px] text-[#64748B]">
                            {log.clubName || 'CLB'} • {log.parentPhone}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-[#334155]">
                          {log.channel}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">
                          {formatVnd(log.costVnd)}
                        </td>
                        <td className="px-5 py-3 text-[#475569]">{log.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="saas-card overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0]">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Log đối soát Webhook ngân hàng VietQR ({adminBankTransactions.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold uppercase text-[#64748B]">
                    <th className="px-5 py-3">Thời gian</th>
                    <th className="px-4 py-3">Mã GD</th>
                    <th className="px-4 py-3 text-right">Số tiền</th>
                    <th className="px-4 py-3">Nội dung CK</th>
                    <th className="px-5 py-3">Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {adminBankTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-5 py-3 tabular-nums text-[#64748B]">{tx.received_at}</td>
                      <td className="px-4 py-3 font-mono text-[11px] font-semibold text-[#0F172A]">
                        {tx.bank_tx_ref}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#15803D] tabular-nums">
                        {formatVnd(tx.amount)}
                      </td>
                      <td className="px-4 py-3 text-[#334155]">{tx.description}</td>
                      <td className="px-5 py-3 text-[#475569]">{tx.match_note}</td>
                    </tr>
                  ))}
                  {adminBankTransactions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-6 text-center text-[#64748B]">
                        Chưa có giao dịch webhook ngân hàng nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="saas-card overflow-hidden">
            <div className="p-4 border-b border-[#E2E8F0] flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-[#1D4ED8]" />
              <h2 className="text-sm font-bold text-[#0F172A]">Audit Log thao tác quản trị viên</h2>
            </div>
            <div className="divide-y divide-[#F1F5F9]">
              {auditLogs.map((a) => (
                <div key={a.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#0F172A]">{a.action}</span>{' '}
                    <span className="text-[#64748B]">• {a.targetClub}</span>
                    <div className="text-[11px] text-[#475569] mt-0.5">{a.detail}</div>
                  </div>
                  <div className="text-right text-[11px] text-[#64748B]">
                    <div>{a.actor}</div>
                    <div className="tabular-nums">{a.timestamp}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* MODAL 1: CẤP TÀI KHOẢN HUẤN LUYỆN VIÊN                           */}
      {/* ================================================================ */}
      <Modal
        open={createCoachOpen}
        onClose={() => setCreateCoachOpen(false)}
        title="Cấp tài khoản Huấn luyện viên"
        subtitle="Thiết lập tài khoản đăng nhập, mức phí duy trì hàng tháng và thời hạn sử dụng."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmitCreateCoach} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Chọn câu lạc bộ *</label>
            <select
              required
              value={coachForm.clubId}
              onChange={(e) => {
                const nextClub = e.target.value;
                const avail = coachesWithoutAccount.filter((c) => c.clubId === nextClub);
                setCoachForm((p) => ({
                  ...p,
                  clubId: nextClub,
                  mode: avail.length > 0 ? 'existing' : 'new',
                  coachId: avail[0]?.id || '',
                }));
              }}
              className="saas-input w-full px-3 py-2"
            >
              {clubAccounts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.clubName} ({c.city})
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCoachForm((p) => ({ ...p, mode: 'existing' }))}
              className={`flex-1 rounded-lg border px-3 py-2 font-semibold ${
                coachForm.mode === 'existing'
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              Chọn HLV sẵn có ({coachesWithoutAccount.filter((c) => c.clubId === coachForm.clubId).length})
            </button>
            <button
              type="button"
              onClick={() => setCoachForm((p) => ({ ...p, mode: 'new', coachId: '' }))}
              className={`flex-1 rounded-lg border px-3 py-2 font-semibold ${
                coachForm.mode === 'new'
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              Tạo hồ sơ HLV mới
            </button>
          </div>

          {coachForm.mode === 'existing' ? (
            <div>
              <label className="block font-semibold text-[#334155] mb-1">HLV chưa có tài khoản *</label>
              <select
                required
                value={coachForm.coachId}
                onChange={(e) => setCoachForm((p) => ({ ...p, coachId: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              >
                <option value="">-- Chọn HLV --</option>
                {coachesWithoutAccount
                  .filter((c) => c.clubId === coachForm.clubId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.rank} • {c.phone})
                    </option>
                  ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Họ tên HLV *</label>
                <input
                  type="text"
                  required
                  value={coachForm.fullName}
                  onChange={(e) => setCoachForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="HLV Lê Văn Hải"
                  className="saas-input w-full px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">SĐT Zalo HLV</label>
                <input
                  type="text"
                  value={coachForm.phone}
                  onChange={(e) => setCoachForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="0905 xxx xxx"
                  className="saas-input w-full px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#334155] mb-1">Đẳng đai</label>
                <input
                  type="text"
                  value={coachForm.rank}
                  onChange={(e) => setCoachForm((p) => ({ ...p, rank: e.target.value }))}
                  className="saas-input w-full px-3 py-2"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Email đăng nhập (để trống tự tạo)
              </label>
              <input
                type="email"
                value={coachForm.email}
                onChange={(e) => setCoachForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="hlv@clb-karate.vn"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Mật khẩu tạm (để trống tự sinh)
              </label>
              <input
                type="text"
                value={coachForm.password}
                onChange={(e) => setCoachForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Coach@xxxx"
                className="saas-input w-full px-3 py-2"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-3">
            <div className="font-bold text-[#0F172A]">Phí duy trì tài khoản hàng tháng & Thời hạn</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                  Phí / tháng (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={coachForm.monthlyFee}
                  onChange={(e) =>
                    setCoachForm((p) => ({ ...p, monthlyFee: Number(e.target.value) }))
                  }
                  className="saas-input w-full px-2.5 py-1.5 font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                  Số tháng cấp
                </label>
                <select
                  value={coachForm.months}
                  onChange={(e) => setCoachForm((p) => ({ ...p, months: Number(e.target.value) }))}
                  className="saas-input w-full px-2.5 py-1.5 font-semibold"
                >
                  <option value={1}>1 tháng</option>
                  <option value={3}>3 tháng</option>
                  <option value={6}>6 tháng</option>
                  <option value={12}>12 tháng</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                  Hình thức thu
                </label>
                <select
                  value={coachForm.paymentMethod}
                  onChange={(e) => setCoachForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                  className="saas-input w-full px-2.5 py-1.5"
                >
                  <option value="Chuyển khoản">Chuyển khoản</option>
                  <option value="Tiền mặt">Tiền mặt</option>
                  <option value="ZaloPay / MoMo">ZaloPay / MoMo</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 font-medium text-[#334155]">
                <input
                  type="checkbox"
                  checked={coachForm.collectPayment}
                  onChange={(e) =>
                    setCoachForm((p) => ({ ...p, collectPayment: e.target.checked }))
                  }
                />
                Ghi nhận vào sổ doanh thu ngay
              </label>
              <div className="text-right">
                <span className="text-[11px] text-[#64748B]">Thành tiền: </span>
                <span className="text-sm font-extrabold text-[#15803D] tabular-nums">
                  {formatVnd((Number(coachForm.monthlyFee) || 0) * (Number(coachForm.months) || 1))}
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateCoachOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]"
            >
              Cấp tài khoản HLV
            </button>
          </div>
        </form>
      </Modal>

      {/* ================================================================ */}
      {/* MODAL 2: GIA HẠN & THU PHÍ (DÙNG CHUNG CHO HLV VÀ CLB)           */}
      {/* ================================================================ */}
      <Modal
        open={Boolean(renewTarget)}
        onClose={() => setRenewTarget(null)}
        title={
          renewTarget?.type === 'coach'
            ? `Gia hạn tài khoản HLV: ${renewTarget.name}`
            : `Gia hạn tài khoản CLB: ${renewTarget?.name || ''}`
        }
        subtitle={renewTarget ? `${renewTarget.sub} • Hạn hiện tại: ${renewTarget.currentExpiry}` : ''}
      >
        {renewTarget && (
          <form onSubmit={handleConfirmRenew} className="space-y-4 text-xs">
            {renewTarget.type === 'club' ? (
              <>
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Chọn gói dịch vụ CLB
                  </label>
                  <select
                    value={renewForm.packageId}
                    onChange={(e) => {
                      const pkg =
                        clubPackages.find((p) => p.id === e.target.value) || clubPackages[0];
                      if (!pkg) return;
                      const price = pkg.priceK * 1000;
                      const yrs = pkg.billingCycle === 'lifetime' ? 1 : renewForm.years || 1;
                      setRenewForm((p) => ({
                        ...p,
                        packageId: pkg.id,
                        packageName: pkg.name,
                        maxStudents: pkg.maxStudents,
                        billingCycle: pkg.billingCycle,
                        packagePrice: price,
                        unitFee: price,
                        amount: pkg.billingCycle === 'lifetime' ? price : price * yrs,
                      }));
                    }}
                    className="saas-input w-full px-3 py-2 font-semibold"
                  >
                    {clubPackages.map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.name} ({pkg.maxStudents} võ sinh) — {formatVnd(pkg.priceK * 1000)}
                        {pkg.billingCycle === 'lifetime' ? ' • Vĩnh viễn' : ' / năm'}
                      </option>
                    ))}
                  </select>
                </div>

                {renewForm.billingCycle === 'year' && (
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3].map((y) => (
                      <button
                        key={y}
                        type="button"
                        onClick={() =>
                          setRenewForm((p) => ({
                            ...p,
                            years: y,
                            months: y * 12,
                            amount: p.packagePrice * y,
                          }))
                        }
                        className={`rounded-lg border py-2 text-center font-bold ${
                          renewForm.years === y
                            ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#E2E8F0] text-[#334155]'
                        }`}
                      >
                        +{y} năm
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Đơn giá gói (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={renewForm.packagePrice}
                      onChange={(e) => {
                        const price = Number(e.target.value) || 0;
                        const yrs = renewForm.billingCycle === 'lifetime' ? 1 : renewForm.years || 1;
                        setRenewForm((p) => ({
                          ...p,
                          packagePrice: price,
                          unitFee: price,
                          amount: renewForm.billingCycle === 'lifetime' ? price : price * yrs,
                        }));
                      }}
                      className="saas-input w-full px-3 py-2 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Thực thu (VNĐ — có thể giảm giá)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={renewForm.amount}
                      onChange={(e) =>
                        setRenewForm((p) => ({ ...p, amount: Number(e.target.value) || 0 }))
                      }
                      className="saas-input w-full px-3 py-2 font-extrabold text-[#15803D]"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 3, 6, 12].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        setRenewForm((p) => ({ ...p, months: m, amount: p.unitFee * m }))
                      }
                      className={`rounded-lg border py-2 text-center font-bold ${
                        renewForm.months === m
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#E2E8F0] text-[#334155]'
                      }`}
                    >
                      +{m} tháng
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Đơn giá / tháng (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={renewForm.unitFee}
                      onChange={(e) => {
                        const fee = Number(e.target.value) || 0;
                        setRenewForm((p) => ({ ...p, unitFee: fee, amount: fee * p.months }));
                      }}
                      className="saas-input w-full px-3 py-2 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Thực thu (VNĐ — có thể giảm giá)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={10000}
                      value={renewForm.amount}
                      onChange={(e) =>
                        setRenewForm((p) => ({ ...p, amount: Number(e.target.value) || 0 }))
                      }
                      className="saas-input w-full px-3 py-2 font-extrabold text-[#15803D]"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Phương thức thu</label>
                <select
                  value={renewForm.paymentMethod}
                  onChange={(e) => setRenewForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                  className="saas-input w-full px-3 py-2"
                >
                  <option value="Chuyển khoản">Chuyển khoản</option>
                  <option value="Tiền mặt">Tiền mặt</option>
                  <option value="ZaloPay / MoMo">ZaloPay / MoMo</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={renewForm.note}
                  onChange={(e) => setRenewForm((p) => ({ ...p, note: e.target.value }))}
                  placeholder="VD: Đã CK qua VCB"
                  className="saas-input w-full px-3 py-2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRenewTarget(null)}
                className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#15803D] px-4 py-2 font-semibold text-white hover:bg-[#166534]"
              >
                Xác nhận gia hạn & Thu {formatVnd(renewForm.amount)}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* ================================================================ */}
      {/* MODAL 3: BÀN GIAO THÔNG TIN ĐĂNG NHẬP HLV (COPY & MỞ ZALO)       */}
      {/* ================================================================ */}
      <Modal
        open={Boolean(issuedCred)}
        onClose={() => {
          setIssuedCred(null);
          setCopiedCred(false);
        }}
        title={issuedCred?.title || 'Thông tin tài khoản HLV'}
        subtitle="Sao chép hoặc gửi trực tiếp qua Zalo cho Huấn luyện viên."
      >
        {issuedCred && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-4 space-y-2">
              <div className="flex justify-between">
                <span className="text-[#475569]">Huấn luyện viên:</span>
                <strong className="text-[#0F172A]">{issuedCred.fullName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Email đăng nhập:</span>
                <strong className="font-mono text-[#1D4ED8]">{issuedCred.email}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#475569]">Mật khẩu tạm:</span>
                <strong className="font-mono text-[#DC2626]">{issuedCred.password}</strong>
              </div>
              {issuedCred.expiresAt && (
                <div className="flex justify-between">
                  <span className="text-[#475569]">Hạn sử dụng:</span>
                  <strong className="text-[#15803D]">{issuedCred.expiresAt}</strong>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await copyTextToClipboard(buildCredentialMessage(issuedCred));
                  setCopiedCred(true);
                  showToast('Đã sao chép thông tin đăng nhập!');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3.5 py-2 font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                {copiedCred ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCred ? 'Đã sao chép' : 'Copy tin nhắn'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await copyTextToClipboard(buildCredentialMessage(issuedCred));
                  window.open(
                    buildZaloChatUrl(issuedCred.phone || supportHotline),
                    '_blank',
                    'noopener,noreferrer'
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 font-semibold text-white hover:bg-[#1E40AF]"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Copy & Mở Zalo gửi HLV
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ================================================================ */}
      {/* MODAL 4: TẠO TÀI KHOẢN CLB MỚI                                   */}
      {/* ================================================================ */}
      <Modal
        open={createClubOpen}
        onClose={() => setCreateClubOpen(false)}
        title="Tạo tài khoản CLB mới"
        subtitle="Cấp không gian dữ liệu độc lập (multi-tenant) cho câu lạc bộ mới."
      >
        <form onSubmit={handleCreateClub} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Tên câu lạc bộ *</label>
            <input
              type="text"
              required
              value={newClub.clubName}
              onChange={(e) => setNewClub((p) => ({ ...p, clubName: e.target.value }))}
              placeholder="CLB Karate Hương Thủy"
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Chủ nhiệm CLB *</label>
              <input
                type="text"
                required
                value={newClub.ownerName}
                onChange={(e) => setNewClub((p) => ({ ...p, ownerName: e.target.value }))}
                placeholder="HLV Lê Minh Đức"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Số điện thoại Zalo</label>
              <input
                type="text"
                value={newClub.ownerPhone}
                onChange={(e) => setNewClub((p) => ({ ...p, ownerPhone: e.target.value }))}
                placeholder="0905 xxx xxx"
                className="saas-input w-full px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Khu vực</label>
              <input
                type="text"
                value={newClub.city}
                onChange={(e) => setNewClub((p) => ({ ...p, city: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Gói dịch vụ CLB</label>
              <select
                value={newClub.packageId}
                onChange={(e) => setNewClub((p) => ({ ...p, packageId: e.target.value }))}
                className="saas-input w-full px-3 py-2 font-semibold"
              >
                {clubPackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name} ({pkg.maxStudents} VS) — {formatVnd(pkg.priceK * 1000)}
                    {pkg.billingCycle === 'lifetime' ? ' • Vĩnh viễn' : '/năm'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Thời hạn</label>
              {(() => {
                const selPkg =
                  clubPackages.find((p) => p.id === newClub.packageId) || clubPackages[0];
                if (selPkg?.billingCycle === 'lifetime') {
                  return (
                    <div className="saas-input w-full px-3 py-2 bg-[#F8FAFC] font-semibold text-[#15803D]">
                      Vĩnh viễn
                    </div>
                  );
                }
                return (
                  <select
                    value={newClub.years}
                    onChange={(e) => setNewClub((p) => ({ ...p, years: Number(e.target.value) }))}
                    className="saas-input w-full px-3 py-2"
                  >
                    <option value={1}>1 năm</option>
                    <option value={2}>2 năm</option>
                    <option value={3}>3 năm</option>
                  </select>
                );
              })()}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-[#F8FAFC] p-3">
            <label className="inline-flex items-center gap-2 font-medium text-[#334155]">
              <input
                type="checkbox"
                checked={newClub.collectInitialPayment}
                onChange={(e) =>
                  setNewClub((p) => ({ ...p, collectInitialPayment: e.target.checked }))
                }
              />
              Ghi nhận doanh thu ngay
            </label>
            <strong className="text-[#15803D]">
              {(() => {
                const selPkg =
                  clubPackages.find((p) => p.id === newClub.packageId) || clubPackages[0];
                if (!selPkg) return '0đ';
                const total =
                  selPkg.billingCycle === 'lifetime'
                    ? selPkg.priceK * 1000
                    : selPkg.priceK * 1000 * (Number(newClub.years) || 1);
                return formatVnd(total);
              })()}
            </strong>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateClubOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]"
            >
              Tạo tài khoản CLB
            </button>
          </div>
        </form>
      </Modal>

      {/* ================================================================ */}
      {/* MODAL 5: GHI NHẬN KHOẢN THU THỦ CÔNG                             */}
      {/* ================================================================ */}
      <Modal
        open={manualPayOpen}
        onClose={() => setManualPayOpen(false)}
        title="Ghi nhận khoản thu nền tảng"
        subtitle="Lưu phiếu thu chuyển khoản / tiền mặt vào sổ doanh thu."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await adminRecordPayment(manualPayForm);
            if (res.ok) {
              setManualPayOpen(false);
              const firstPkg = clubPackages[0] || DEFAULT_CLUB_PACKAGES[0];
              setManualPayForm({
                targetType: 'club',
                targetName: '',
                clubId: '',
                clubName: '',
                packageId: firstPkg.id,
                packageName: firstPkg.name,
                billingCycle: firstPkg.billingCycle,
                months: firstPkg.billingCycle === 'lifetime' ? 0 : 12,
                amount: firstPkg.priceK * 1000,
                paymentMethod: 'Chuyển khoản',
                note: '',
              });
            }
          }}
          className="space-y-3.5 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Gói dịch vụ CLB</label>
              <select
                value={manualPayForm.packageId}
                onChange={(e) => {
                  const pkg =
                    clubPackages.find((p) => p.id === e.target.value) || clubPackages[0];
                  if (!pkg) return;
                  setManualPayForm((p) => ({
                    ...p,
                    packageId: pkg.id,
                    packageName: pkg.name,
                    billingCycle: pkg.billingCycle,
                    months: pkg.billingCycle === 'lifetime' ? 0 : 12,
                    amount: pkg.priceK * 1000,
                  }));
                }}
                className="saas-input w-full px-3 py-2 font-semibold"
              >
                {clubPackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name} ({pkg.maxStudents} VS) — {formatVnd(pkg.priceK * 1000)}
                    {pkg.billingCycle === 'lifetime' ? ' • Vĩnh viễn' : ' / năm'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Chọn CLB (nếu có)</label>
              <select
                value={manualPayForm.clubId}
                onChange={(e) => {
                  const club = clubAccounts.find((c) => c.id === e.target.value);
                  setManualPayForm((p) => ({
                    ...p,
                    clubId: e.target.value,
                    clubName: club ? club.clubName : '',
                    targetName: club ? club.clubName : p.targetName,
                  }));
                }}
                className="saas-input w-full px-3 py-2"
              >
                <option value="">-- Nhập tay bên dưới --</option>
                {clubAccounts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.clubName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Tên CLB nộp phí *</label>
            <input
              type="text"
              required
              value={manualPayForm.targetName}
              onChange={(e) => setManualPayForm((p) => ({ ...p, targetName: e.target.value }))}
              placeholder="CLB Karate..."
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Số tiền thu (VNĐ) *</label>
              <input
                type="number"
                required
                min={1000}
                step={10000}
                value={manualPayForm.amount}
                onChange={(e) =>
                  setManualPayForm((p) => ({ ...p, amount: Number(e.target.value) || 0 }))
                }
                className="saas-input w-full px-3 py-2 font-bold text-[#15803D]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Phương thức</label>
              <select
                value={manualPayForm.paymentMethod}
                onChange={(e) => setManualPayForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              >
                <option value="Chuyển khoản">Chuyển khoản</option>
                <option value="Tiền mặt">Tiền mặt</option>
                <option value="ZaloPay / MoMo">ZaloPay / MoMo</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Ghi chú</label>
            <input
              type="text"
              value={manualPayForm.note}
              onChange={(e) => setManualPayForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="Nội dung chuyển khoản..."
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setManualPayOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#15803D] px-4 py-2 font-semibold text-white hover:bg-[#166534]"
            >
              Lưu khoản thu
            </button>
          </div>
        </form>
      </Modal>

      {/* ================================================================ */}
      {/* MODAL 6: THÊM LIÊN HỆ MỚI (TỪ HOTLINE 0336 440 523 / ZALO)       */}
      {/* ================================================================ */}
      <Modal
        open={createLeadOpen}
        onClose={() => setCreateLeadOpen(false)}
        title="Thêm liên hệ khách hàng mới"
        subtitle={`Ghi nhận khách gọi vào Hotline ${HOTLINE_DISPLAY} hoặc nhắn Zalo trực tiếp.`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await adminCreateConsultation(newLeadForm);
            if (res.ok) {
              setCreateLeadOpen(false);
              setNewLeadForm({
                contactName: '',
                clubName: '',
                phone: '',
                city: 'TP. Huế',
                studentSize: '40 – 80 võ sinh',
                channel: `Gọi Hotline ${HOTLINE_DISPLAY}`,
                note: '',
              });
            }
          }}
          className="space-y-3.5 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Tên người liên hệ *</label>
              <input
                type="text"
                required
                value={newLeadForm.contactName}
                onChange={(e) => setNewLeadForm((p) => ({ ...p, contactName: e.target.value }))}
                placeholder="Anh Nguyễn Văn Minh"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Số điện thoại / Zalo *</label>
              <input
                type="text"
                required
                value={newLeadForm.phone}
                onChange={(e) => setNewLeadForm((p) => ({ ...p, phone: e.target.value }))}
                placeholder="0905 xxx xxx"
                className="saas-input w-full px-3 py-2"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Tên CLB</label>
              <input
                type="text"
                value={newLeadForm.clubName}
                onChange={(e) => setNewLeadForm((p) => ({ ...p, clubName: e.target.value }))}
                placeholder="CLB Karate..."
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Kênh liên hệ</label>
              <select
                value={newLeadForm.channel}
                onChange={(e) => setNewLeadForm((p) => ({ ...p, channel: e.target.value }))}
                className="saas-input w-full px-3 py-2"
              >
                <option value={`Gọi Hotline ${HOTLINE_DISPLAY}`}>Gọi Hotline {HOTLINE_DISPLAY}</option>
                <option value={`Nhắn Zalo ${HOTLINE_DISPLAY}`}>Nhắn Zalo {HOTLINE_DISPLAY}</option>
                <option value="Giới thiệu">Được CLB khác giới thiệu</option>
                <option value="Facebook">Facebook</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Ghi chú nhu cầu</label>
            <textarea
              rows={2}
              value={newLeadForm.note}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, note: e.target.value }))}
              placeholder="Cần cấp 3 tài khoản HLV, khoảng 70 võ sinh..."
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateLeadOpen(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-semibold text-[#475569]"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 font-semibold text-white hover:bg-[#1E40AF]"
            >
              Lưu liên hệ
            </button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};
