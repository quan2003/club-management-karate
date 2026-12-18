import React, { useRef, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  Camera,
  UserCheck,
  UserPlus,
  Phone,
  Mail,
  Award,
  CheckCircle2,
  XCircle,
  KeyRound,
  RefreshCw,
  ShieldOff,
  MessageSquare,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { Coach } from '../../types';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/TableStates';
import { getInitials } from '../../utils/format';
import { buildZaloChatUrl, copyTextToClipboard } from '../../utils/zaloReminder';
import { processIdPhotoFile } from '../../utils/photoUpload';

interface IssuedCredentialInfo {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  title: string;
}

function generateTempPassword(): string {
  return `Coach@${Math.floor(1000 + Math.random() * 9000)}`;
}

export const CoachesPage: React.FC = () => {
  const {
    coaches,
    classes,
    sessionSlots,
    clubSlug,
    clubSettings,
    coachAccounts,
    coachRegistrations,
    addOrUpdateCoach,
    deleteCoach,
    createCoachAccount,
    resetCoachAccountPassword,
    deleteCoachAccount,
    approveCoachRegistration,
    rejectCoachRegistration,
    showToast,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<'list' | 'registrations'>('list');
  const [copiedLink, setCopiedLink] = useState(false);

  // Add/Edit Coach Profile Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoach, setEditingCoach] = useState<Coach | null>(null);
  const photoRef = useRef<HTMLInputElement | null>(null);

  // Grant Login Account Modal (for an existing coach without an account)
  const [grantCoach, setGrantCoach] = useState<Coach | null>(null);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantPassword, setGrantPassword] = useState('');
  const [granting, setGranting] = useState(false);

  // Issued Credentials Handoff Modal (Copy & Send via Zalo 1-tap)
  const [issuedCred, setIssuedCred] = useState<IssuedCredentialInfo | null>(null);
  const [copiedCred, setCopiedCred] = useState(false);

  const [form, setForm] = useState({
    name: '',
    birthDate: '',
    rank: 'Đai Đen 2 Đẳng',
    phone: '',
    email: '',
    role: 'Huấn luyện viên giảng dạy',
    specialty: 'Karate tổng hợp',
    certificate: '',
    experienceYears: '3',
    bio: '',
    status: 'active' as 'active' | 'inactive',
    photoData: '',
    createLogin: true,
    loginPassword: generateTempPassword(),
  });

  const registerCoachUrl = `${window.location.origin}/dang-ky-hlv/${clubSlug}`;
  const loginUrl = `${window.location.origin}/login`;
  const pendingCount = coachRegistrations.filter((r) => r.status === 'pending').length;

  const buildCredentialMessage = (cred: IssuedCredentialInfo) =>
    `Chào ${cred.fullName},\n${clubSettings.clubName} đã cấp tài khoản Huấn luyện viên để bạn xem lịch dạy và điểm danh lớp phụ trách:\n- Link đăng nhập: ${loginUrl}\n- Email: ${cred.email}\n- Mật khẩu tạm: ${cred.password}\nSau khi đăng nhập, bạn có thể đổi mật khẩu mới ở góc phải màn hình.`;

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(registerCoachUrl);
    if (ok) {
      setCopiedLink(true);
      showToast('Đã copy link đăng ký HLV! Gửi qua Zalo để HLV mới tự điền hồ sơ.');
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const openAddModal = () => {
    setEditingCoach(null);
    setForm({
      name: '',
      birthDate: '',
      rank: 'Đai Đen 2 Đẳng',
      phone: '',
      email: '',
      role: 'Huấn luyện viên giảng dạy',
      specialty: 'Karate tổng hợp',
      certificate: '',
      experienceYears: '3',
      bio: '',
      status: 'active',
      photoData: '',
      createLogin: true,
      loginPassword: generateTempPassword(),
    });
    setModalOpen(true);
  };

  const openEditModal = (c: Coach) => {
    setEditingCoach(c);
    setForm({
      name: c.name,
      birthDate: c.birthDate || '',
      rank: c.rank,
      phone: c.phone,
      email: c.email || '',
      role: c.role,
      specialty: c.specialty || 'Karate tổng hợp',
      certificate: c.certificate || '',
      experienceYears: String(c.experienceYears ?? 3),
      bio: c.bio || '',
      status: c.status || 'active',
      photoData: c.photoData || '',
      createLogin: false,
      loginPassword: '',
    });
    setModalOpen(true);
  };

  const openGrantAccountModal = (coach: Coach) => {
    setGrantCoach(coach);
    setGrantEmail(coach.email || '');
    setGrantPassword(generateTempPassword());
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantCoach || !grantEmail.trim() || grantPassword.length < 6) return;
    setGranting(true);
    const ok = await createCoachAccount({
      coachId: grantCoach.id,
      fullName: grantCoach.name,
      email: grantEmail.trim().toLowerCase(),
      password: grantPassword,
    });
    setGranting(false);
    if (ok) {
      const target = grantCoach;
      setGrantCoach(null);
      setCopiedCred(false);
      setIssuedCred({
        title: 'Đã cấp tài khoản đăng nhập cho HLV',
        fullName: target.name,
        phone: target.phone,
        email: grantEmail.trim().toLowerCase(),
        password: grantPassword,
      });
    }
  };

  const handleResetPassword = async (coach: Coach, accountId: string) => {
    const res = await resetCoachAccountPassword(accountId);
    if (res) {
      setCopiedCred(false);
      setIssuedCred({
        title: 'Đã đặt lại mật khẩu tài khoản HLV',
        fullName: coach.name,
        phone: coach.phone,
        email: res.email,
        password: res.newPassword,
      });
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processIdPhotoFile(file);
      setForm((prev) => ({ ...prev, photoData: processed }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xử lý ảnh.', 'warning');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.rank.trim()) return;
    const creatingWithLogin = !editingCoach && form.createLogin;
    const ok = await addOrUpdateCoach(
      {
        name: form.name.trim(),
        birthDate: form.birthDate.trim(),
        rank: form.rank.trim(),
        phone: form.phone.trim(),
        email: form.email.trim().toLowerCase(),
        role: form.role.trim(),
        specialty: form.specialty.trim(),
        certificate: form.certificate.trim(),
        experienceYears: Number(form.experienceYears) || 2,
        bio: form.bio.trim(),
        status: form.status,
        photoData: form.photoData || undefined,
        createLogin: creatingWithLogin,
        loginPassword: form.loginPassword,
      },
      editingCoach?.id
    );
    if (ok) {
      setModalOpen(false);
      if (creatingWithLogin && form.email.trim() && form.loginPassword) {
        setCopiedCred(false);
        setIssuedCred({
          title: 'Đã thêm HLV & cấp tài khoản đăng nhập',
          fullName: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.loginPassword,
        });
      }
    }
  };

  const handleApproveReg = async (regId: string, fullName: string, phone: string) => {
    const pwd = generateTempPassword();
    const res = await approveCoachRegistration(regId, pwd);
    if (res?.ok && res.email && res.tempPassword) {
      setCopiedCred(false);
      setIssuedCred({
        title: 'Đã duyệt hồ sơ & cấp tài khoản HLV',
        fullName,
        phone,
        email: res.email,
        password: res.tempPassword,
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Tabs + Share Coach Registration Link */}
      <div className="saas-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
              activeTab === 'list'
                ? 'bg-[#1D4ED8] text-white'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Đội ngũ HLV ({coaches.length})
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
            Đơn đăng ký HLV mới
            {pendingCount > 0 && (
              <span className="ml-0.5 rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                {pendingCount} mới
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
              copiedLink
                ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
            }`}
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'Đã copy link ✓' : 'Copy link đăng ký HLV'}
          </button>
          <button
            type="button"
            onClick={() => window.open(registerCoachUrl, '_blank', 'noopener')}
            className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Mở Form
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-4 w-4" />
            Thêm HLV
          </button>
        </div>
      </div>

      {/* TAB 1: DANH SÁCH ĐỘI NGŨ HLV + CẤP / ĐỔI MK / THU HỒI TÀI KHOẢN NGAY TRÊN THẺ */}
      {activeTab === 'list' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {coaches.map((coach) => {
            const assignedClasses = classes.filter((c) => c.coachId === coach.id);
            const weeklySlots = sessionSlots.filter((s) => s.coachId === coach.id).length;
            const loginAcc = coachAccounts.find((a) => a.coachId === coach.id);
            const isClubOwnerCoach = coach.id === 'hlv-1';

            return (
              <div key={coach.id} className="saas-card p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    {coach.photoData ? (
                      <img
                        src={coach.photoData}
                        alt={coach.name}
                        className="h-16 w-12 shrink-0 rounded-lg object-cover border border-[#CBD5E1]"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-sm font-bold text-white">
                        {getInitials(coach.name.replace(/^HLV\s+/i, ''))}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-[#0F172A] truncate">
                          {coach.name}
                        </h3>
                        {coach.status === 'inactive' && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            Tạm ngưng
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                        <Award className="h-3 w-3" /> {coach.rank}
                      </div>
                      <div className="mt-1 text-[11px] text-[#64748B]">{coach.role}</div>
                    </div>
                  </div>

                  {/* Thông tin hồ sơ */}
                  <div className="space-y-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs text-[#334155]">
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-[#64748B]" />
                      <span className="tabular-nums font-medium">
                        {coach.phone || 'Chưa cập nhật'}
                      </span>
                    </div>
                    {(loginAcc?.email || coach.email) && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-[#64748B]" />
                        <span className="font-mono text-[11px] truncate">
                          {loginAcc?.email || coach.email}
                        </span>
                      </div>
                    )}
                    <div className="text-[11px] text-[#475569]">
                      Chuyên môn: <strong>{coach.specialty || 'Karate tổng hợp'}</strong>
                      {coach.experienceYears ? ` • ${coach.experienceYears} năm KN` : ''}
                    </div>
                    {coach.certificate && (
                      <div className="text-[11px] text-[#475569]">
                        Chứng chỉ: <strong>{coach.certificate}</strong>
                      </div>
                    )}
                    <div className="pt-1.5 border-t border-[#E2E8F0] text-[11px]">
                      Phụ trách: <strong>{assignedClasses.length} lớp</strong> ({weeklySlots} ca/tuần)
                    </div>
                  </div>

                  {/* Khối Tài khoản đăng nhập của HLV (Cấp / Đặt lại MK / Thu hồi) */}
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5 text-[#1D4ED8]" />
                        Tài khoản đăng nhập
                      </span>
                      {isClubOwnerCoach ? (
                        <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                          Tài khoản Chủ CLB
                        </span>
                      ) : loginAcc ? (
                        <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                          Đang hoạt động
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
                          Chưa cấp tài khoản
                        </span>
                      )}
                    </div>

                    {isClubOwnerCoach ? (
                      <div className="text-[11px] text-[#64748B]">
                        Chủ nhiệm CLB dùng tài khoản quản trị CLB hiện tại.
                      </div>
                    ) : loginAcc ? (
                      <div className="space-y-2">
                        <div className="font-mono text-[11px] text-[#334155] truncate">
                          {loginAcc.email}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleResetPassword(coach, loginAcc.id)}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                          >
                            <RefreshCw className="h-3 w-3" /> Đặt lại MK
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteCoachAccount(loginAcc.id)}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                          >
                            <ShieldOff className="h-3 w-3" /> Thu hồi TK
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openGrantAccountModal(coach)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-2 text-xs font-bold text-white hover:bg-[#1E40AF]"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Cấp tài khoản đăng nhập cho HLV
                      </button>
                    )}
                  </div>
                </div>

                {/* Nút sửa/xóa hồ sơ */}
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
                  <button
                    type="button"
                    onClick={() => openEditModal(coach)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Sửa hồ sơ
                  </button>
                  {!isClubOwnerCoach && (
                    <button
                      type="button"
                      onClick={() => void deleteCoach(coach.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Xóa HLV
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: ĐƠN ĐĂNG KÝ HLV MỚI */}
      {activeTab === 'registrations' && (
        <div className="space-y-4">
          {coachRegistrations.length === 0 ? (
            <div className="saas-card">
              <EmptyState
                title="Chưa có đơn đăng ký HLV nào"
                description="Bấm 'Copy link đăng ký HLV' gửi qua Zalo để HLV mới tự điền thông tin, đẳng cấp, chứng chỉ và ảnh 3×4."
                actionLabel="Mở Form đăng ký HLV"
                onAction={() => window.open(registerCoachUrl, '_blank', 'noopener')}
              />
            </div>
          ) : (
            coachRegistrations.map((reg) => (
              <div
                key={reg.id}
                className={`saas-card p-5 flex flex-col md:flex-row gap-5 ${
                  reg.status === 'pending' ? 'border-[#93C5FD]' : 'opacity-80'
                }`}
              >
                <div className="h-32 w-24 shrink-0 overflow-hidden rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-center">
                  {reg.photoData ? (
                    <img
                      src={reg.photoData}
                      alt={reg.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Camera className="h-6 w-6 text-[#94A3B8]" />
                  )}
                </div>

                <div className="flex-1 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#0F172A]">{reg.fullName}</h3>
                      <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                        {reg.rank}
                      </span>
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
                          ? 'Chờ duyệt'
                          : reg.status === 'approved'
                          ? 'Đã duyệt & cấp TK'
                          : 'Đã từ chối'}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#64748B]">Gửi lúc {reg.submittedAt}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                    <div>
                      <span className="block text-[10px] text-[#64748B]">SĐT &amp; Email đăng nhập</span>
                      <span className="font-bold text-[#0F172A]">{reg.phone}</span>
                      <span className="block font-mono text-[#1D4ED8]">{reg.email}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#64748B]">Chuyên môn &amp; Kinh nghiệm</span>
                      <span className="font-semibold text-[#0F172A]">{reg.specialty}</span>
                      <span className="block text-[#475569]">{reg.experienceYears} năm kinh nghiệm</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#64748B]">Chứng chỉ</span>
                      <span className="font-medium text-[#0F172A]">
                        {reg.certificate || 'Chưa cung cấp'}
                      </span>
                    </div>
                    {reg.bio && (
                      <div className="sm:col-span-3 pt-2 border-t border-[#E2E8F0] text-[#334155]">
                        {reg.bio}
                      </div>
                    )}
                  </div>

                  {reg.status === 'pending' && (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => void rejectCoachRegistration(reg.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Từ chối
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleApproveReg(reg.id, reg.fullName, reg.phone)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-xs font-bold text-white hover:bg-[#15803D]"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Duyệt &amp; Cấp tài khoản HLV
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODAL 1: CẤP TÀI KHOẢN ĐĂNG NHẬP CHO HLV CÓ SẴN */}
      <Modal
        open={!!grantCoach}
        onClose={() => setGrantCoach(null)}
        title={`Cấp tài khoản đăng nhập — ${grantCoach?.name ?? ''}`}
        subtitle="Tài khoản Role HLV chỉ xem được lịch dạy của mình, điểm danh lớp mình dạy và tự cập nhật hồ sơ."
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setGrantCoach(null)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="grant-coach-account-form"
              disabled={granting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {granting ? 'Đang cấp...' : 'Xác nhận cấp tài khoản'}
            </button>
          </>
        }
      >
        <form id="grant-coach-account-form" onSubmit={handleGrantSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">
              Email đăng nhập của HLV *
            </label>
            <input
              type="email"
              required
              value={grantEmail}
              onChange={(e) => setGrantEmail(e.target.value)}
              placeholder="vd: tenhlv@clbkarate.vn"
              className="saas-input w-full px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-semibold text-[#334155]">
                Mật khẩu tạm (tối thiểu 6 ký tự) *
              </label>
              <button
                type="button"
                onClick={() => setGrantPassword(generateTempPassword())}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
              >
                <RefreshCw className="h-3 w-3" /> Tạo ngẫu nhiên
              </button>
            </div>
            <input
              type="text"
              required
              minLength={6}
              value={grantPassword}
              onChange={(e) => setGrantPassword(e.target.value)}
              className="saas-input w-full px-3 py-2.5 font-mono text-sm font-bold"
            />
          </div>
        </form>
      </Modal>

      {/* MODAL 2: BÀN GIAO THÔNG TIN ĐĂNG NHẬP QUA ZALO (1 CHẠM) */}
      <Modal
        open={!!issuedCred}
        onClose={() => setIssuedCred(null)}
        title={issuedCred?.title || 'Thông tin tài khoản HLV'}
        subtitle="Sao chép và gửi trực tiếp qua Zalo để HLV đăng nhập ngay trên điện thoại."
        maxWidthClass="max-w-md"
      >
        {issuedCred && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#86EFAC] bg-[#DCFCE7]/50 p-3.5 space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[#475569]">Link đăng nhập:</span>
                <span className="font-mono font-bold text-[#1D4ED8]">{loginUrl}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#475569]">Email:</span>
                <span className="font-mono font-bold text-[#0F172A]">{issuedCred.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#475569]">Mật khẩu tạm:</span>
                <span className="font-mono font-extrabold text-[#15803D] text-sm">
                  {issuedCred.password}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 whitespace-pre-wrap text-[11px] text-[#334155] leading-relaxed">
              {buildCredentialMessage(issuedCred)}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextToClipboard(buildCredentialMessage(issuedCred));
                  if (ok) {
                    setCopiedCred(true);
                    showToast('Đã copy thông tin đăng nhập gửi HLV!');
                  }
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-3 text-xs font-bold ${
                  copiedCred
                    ? 'border-[#16A34A] bg-[#DCFCE7] text-[#15803D]'
                    : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                {copiedCred ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedCred ? 'Đã Copy ✓' : 'Copy thông tin'}
              </button>

              <button
                type="button"
                onClick={async () => {
                  await copyTextToClipboard(buildCredentialMessage(issuedCred));
                  setCopiedCred(true);
                  if (issuedCred.phone) {
                    window.open(buildZaloChatUrl(issuedCred.phone), '_blank', 'noopener,noreferrer');
                  }
                  showToast('Đã copy tin nhắn & mở Zalo HLV — chỉ cần Dán và Gửi!');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] py-2.5 px-3 text-xs font-bold text-white hover:bg-[#1E40AF]"
              >
                <MessageSquare className="h-4 w-4" />
                Copy &amp; Mở Zalo HLV
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 3: THÊM / SỬA HỒ SƠ HLV */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCoach ? 'Cập nhật thông tin Huấn luyện viên' : 'Thêm Huấn luyện viên mới'}
        subtitle="Thông tin HLV dùng để phân công lịch dạy, điểm danh và hiển thị trên Trang công khai CLB."
        maxWidthClass="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="coach-profile-form"
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              {editingCoach ? 'Lưu cập nhật' : 'Lưu hồ sơ HLV'}
            </button>
          </>
        }
      >
        <form id="coach-profile-form" onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div
              onClick={() => photoRef.current?.click()}
              className="flex h-24 w-[72px] shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-[#94A3B8] bg-white"
            >
              {form.photoData ? (
                <img src={form.photoData} alt="Ảnh HLV" className="h-full w-full object-cover" />
              ) : (
                <Camera className="h-5 w-5 text-[#1D4ED8]" />
              )}
            </div>
            <div className="space-y-1.5">
              <div className="font-bold text-[#0F172A]">Ảnh chân dung 3×4 HLV</div>
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                className="rounded-md bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]"
              >
                {form.photoData ? 'Đổi ảnh' : 'Tải ảnh 3×4'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Họ tên HLV *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: HLV Lê Hoàng Nam"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Đẳng cấp đai *</label>
              <input
                type="text"
                required
                value={form.rank}
                onChange={(e) => setForm({ ...form, rank: e.target.value })}
                placeholder="VD: Đai Đen 3 Đẳng"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Số điện thoại (Zalo)</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0905 xxx xxx"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Ngày sinh</label>
              <input
                type="text"
                value={form.birthDate}
                onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                placeholder="dd/mm/yyyy"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Email {form.createLogin && !editingCoach ? '(dùng đăng nhập) *' : ''}
              </label>
              <input
                type="email"
                required={!editingCoach && form.createLogin}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="nam.hlv@clb.vn"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Vai trò tại CLB</label>
              <input
                type="text"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Chuyên môn</label>
              <input
                type="text"
                value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Số năm kinh nghiệm</label>
              <input
                type="number"
                min={0}
                value={form.experienceYears}
                onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#334155] mb-1">Chứng chỉ / Bằng cấp</label>
              <input
                type="text"
                value={form.certificate}
                onChange={(e) => setForm({ ...form, certificate: e.target.value })}
                placeholder="VD: Chứng chỉ HLV Quốc gia Liên đoàn Karate"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#334155] mb-1">Giới thiệu ngắn</label>
              <textarea
                rows={2}
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                className="saas-input w-full p-2.5"
              />
            </div>
          </div>

          {!editingCoach && (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3.5 space-y-2.5">
              <label className="flex items-center gap-2 font-bold text-[#1E3A8A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.createLogin}
                  onChange={(e) => setForm({ ...form, createLogin: e.target.checked })}
                  className="accent-[#1D4ED8]"
                />
                Cấp luôn tài khoản đăng nhập (Role: HLV)
              </label>
              {form.createLogin && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-[#334155]">Mật khẩu tạm *</label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, loginPassword: generateTempPassword() })
                      }
                      className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Tạo ngẫu nhiên
                    </button>
                  </div>
                  <input
                    type="text"
                    required={form.createLogin}
                    minLength={6}
                    value={form.loginPassword}
                    onChange={(e) => setForm({ ...form, loginPassword: e.target.value })}
                    className="saas-input w-full px-3 py-2 bg-white font-mono font-bold"
                  />
                </div>
              )}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
};
