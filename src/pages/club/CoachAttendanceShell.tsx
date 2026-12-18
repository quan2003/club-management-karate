import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardCheck,
  CalendarDays,
  UserCircle2,
  KeyRound,
  LogOut,
  ChevronDown,
  MapPin,
  Users,
  Clock,
  Camera,
  Save,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { AttendancePage } from './AttendancePage';
import { Modal } from '../../components/ui/Modal';
import { getDayLabel } from '../../utils/format';
import { processIdPhotoFile } from '../../utils/photoUpload';

interface CoachAttendanceShellProps {
  onLogout: () => void;
}

/**
 * Cổng dành riêng cho tài khoản Huấn luyện viên (role === 'coach'):
 * Gồm 3 tab gọn nhẹ tối ưu điện thoại:
 * 1. Điểm danh lớp tôi
 * 2. Lịch dạy của tôi
 * 3. Hồ sơ của tôi (HLV tự cập nhật ảnh 3×4, SĐT, đẳng cấp, chứng chỉ...)
 */
export const CoachAttendanceShell: React.FC<CoachAttendanceShellProps> = ({
  onLogout,
}) => {
  const {
    clubSettings,
    clubUser,
    coaches,
    classes,
    sessionSlots,
    students,
    changePassword,
    updateMyCoachProfile,
    showToast,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<'attendance' | 'schedule' | 'profile'>('attendance');
  const [menuOpen, setMenuOpen] = useState(false);

  // Self-profile form
  const myCoach = coaches[0];
  const photoRef = useRef<HTMLInputElement | null>(null);
  const [profileForm, setProfileForm] = useState({
    name: myCoach?.name || clubUser?.fullName || '',
    rank: myCoach?.rank || '',
    phone: myCoach?.phone || '',
    birthDate: myCoach?.birthDate || '',
    specialty: myCoach?.specialty || 'Karate tổng hợp',
    certificate: myCoach?.certificate || '',
    experienceYears: String(myCoach?.experienceYears ?? 3),
    bio: myCoach?.bio || '',
    photoData: myCoach?.photoData || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!myCoach) return;
    setProfileForm({
      name: myCoach.name || clubUser?.fullName || '',
      rank: myCoach.rank || '',
      phone: myCoach.phone || '',
      birthDate: myCoach.birthDate || '',
      specialty: myCoach.specialty || 'Karate tổng hợp',
      certificate: myCoach.certificate || '',
      experienceYears: String(myCoach.experienceYears ?? 3),
      bio: myCoach.bio || '',
      photoData: myCoach.photoData || '',
    });
  }, [myCoach, clubUser]);

  const [pwdOpen, setPwdOpen] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdErr, setPwdErr] = useState<string | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const scheduleByDay = useMemo(() => {
    const grouped: { day: number; slots: typeof sessionSlots }[] = [];
    for (const day of [2, 3, 4, 5, 6, 7, 8]) {
      const daySlots = sessionSlots
        .filter((s) => s.dayOfWeek === day)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      if (daySlots.length > 0) {
        grouped.push({ day, slots: daySlots });
      }
    }
    return grouped;
  }, [sessionSlots]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processIdPhotoFile(file);
      setProfileForm((prev) => ({ ...prev, photoData: processed }));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lỗi xử lý ảnh.', 'warning');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    await updateMyCoachProfile({
      name: profileForm.name.trim(),
      rank: profileForm.rank.trim(),
      phone: profileForm.phone.trim(),
      birthDate: profileForm.birthDate.trim(),
      specialty: profileForm.specialty.trim(),
      certificate: profileForm.certificate.trim(),
      experienceYears: Number(profileForm.experienceYears) || 2,
      bio: profileForm.bio.trim(),
      photoData: profileForm.photoData || undefined,
    });
    setSavingProfile(false);
  };

  const handleChangePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr(null);
    if (newPwd.length < 6) {
      setPwdErr('Mật khẩu mới cần tối thiểu 6 ký tự.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdErr('Xác nhận mật khẩu không khớp.');
      return;
    }
    setSavingPwd(true);
    const res = await changePassword('club', curPwd, newPwd);
    setSavingPwd(false);
    if (res.ok) {
      setPwdOpen(false);
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } else {
      setPwdErr(res.error || 'Đổi mật khẩu thất bại.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white border border-[#E2E8F0] p-0.5">
              <img
                src="/ksport-icon.png"
                alt="K-SPORT"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-bold text-[#0F172A]">
                {clubSettings.clubName}
              </div>
              <div className="text-[11px] font-semibold text-[#1D4ED8]">
                Huấn luyện viên • {classes.length} lớp phụ trách
              </div>
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <span className="max-w-[120px] truncate">
                {clubUser?.fullName || 'HLV'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-[#E2E8F0] bg-white shadow-xl py-1.5 text-xs z-40">
                <div className="px-3.5 py-2 border-b border-[#F1F5F9]">
                  <div className="font-bold text-[#0F172A] truncate">{clubUser?.fullName}</div>
                  <div className="text-[11px] text-[#64748B] truncate">{clubUser?.email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPwdErr(null);
                    setPwdOpen(true);
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <KeyRound className="h-3.5 w-3.5 text-[#64748B]" />
                  Đổi mật khẩu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="flex w-full items-center gap-2 px-3.5 py-2 text-left font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3 Tab gọn nhẹ tối ưu điện thoại cho HLV */}
        <div className="mx-auto max-w-3xl px-3 sm:px-5 pb-2.5">
          <div className="grid grid-cols-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('attendance')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold transition-colors ${
                activeTab === 'attendance'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Điểm danh</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold transition-colors ${
                activeTab === 'schedule'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5 shrink-0" />
              <span>Lịch dạy ({sessionSlots.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold transition-colors ${
                activeTab === 'profile'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <UserCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Hồ sơ tôi</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl p-3 sm:p-5">
        {activeTab === 'attendance' && <AttendancePage />}

        {activeTab === 'schedule' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {classes.map((cls) => {
                const count = students.filter((s) => s.classId === cls.id).length;
                return (
                  <div key={cls.id} className="saas-card p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                        {cls.beltRange}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F172A] tabular-nums">
                        <Users className="h-3.5 w-3.5 text-[#64748B]" /> {count} võ sinh
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#0F172A]">{cls.name}</div>
                    <div className="text-xs text-[#475569] space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#64748B]" /> {cls.scheduleSummary}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#64748B]" /> {cls.court}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="saas-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                <span className="text-sm font-bold text-[#0F172A]">
                  Lịch ca dạy trong tuần của tôi
                </span>
                <span className="text-xs font-semibold text-[#1D4ED8] tabular-nums">
                  {sessionSlots.length} ca / tuần
                </span>
              </div>

              {scheduleByDay.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748B]">
                  Chủ nhiệm CLB chưa phân công ca dạy nào cho bạn trong tuần này.
                </div>
              ) : (
                <div className="divide-y divide-[#F1F5F9]">
                  {scheduleByDay.map(({ day, slots }) => (
                    <div key={day} className="p-4 space-y-2.5">
                      <div className="text-xs font-extrabold uppercase tracking-wide text-[#1D4ED8]">
                        {getDayLabel(day)}
                      </div>
                      <div className="space-y-2">
                        {slots.map((slot) => {
                          const cls = classes.find((c) => c.id === slot.classId);
                          const count = students.filter((s) => s.classId === slot.classId).length;
                          return (
                            <div
                              key={slot.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="rounded-md bg-[#1D4ED8] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                                    {slot.startTime} – {slot.endTime}
                                  </span>
                                  <span className="text-[11px] font-medium text-[#475569]">
                                    {slot.court}
                                  </span>
                                </div>
                                <div className="mt-1 text-xs font-bold text-[#0F172A] truncate">
                                  {cls?.name}
                                </div>
                                <div className="text-[11px] text-[#64748B]">
                                  Sĩ số: {count} võ sinh
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveTab('attendance')}
                                className="shrink-0 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs font-bold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                              >
                                Điểm danh
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="saas-card p-4 sm:p-6 space-y-4 text-xs">
            <div className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div
                onClick={() => photoRef.current?.click()}
                className="flex h-24 w-[72px] shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-[#94A3B8] bg-white"
              >
                {profileForm.photoData ? (
                  <img
                    src={profileForm.photoData}
                    alt="Ảnh thẻ HLV"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Camera className="h-5 w-5 text-[#1D4ED8]" />
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-sm font-bold text-[#0F172A]">Ảnh chân dung 3×4</div>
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
                  className="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8]"
                >
                  {profileForm.photoData ? 'Đổi ảnh 3×4' : 'Tải ảnh 3×4'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Họ tên HLV *</label>
                <input
                  type="text"
                  required
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="saas-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Đẳng cấp đai *</label>
                <input
                  type="text"
                  required
                  value={profileForm.rank}
                  onChange={(e) => setProfileForm({ ...profileForm, rank: e.target.value })}
                  className="saas-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Số điện thoại</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="saas-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Ngày sinh</label>
                <input
                  type="text"
                  value={profileForm.birthDate}
                  onChange={(e) => setProfileForm({ ...profileForm, birthDate: e.target.value })}
                  placeholder="dd/mm/yyyy"
                  className="saas-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Chuyên môn</label>
                <input
                  type="text"
                  value={profileForm.specialty}
                  onChange={(e) => setProfileForm({ ...profileForm, specialty: e.target.value })}
                  className="saas-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Năm kinh nghiệm</label>
                <input
                  type="number"
                  min={0}
                  value={profileForm.experienceYears}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, experienceYears: e.target.value })
                  }
                  className="saas-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#334155] mb-1">Chứng chỉ / Bằng cấp</label>
                <input
                  type="text"
                  value={profileForm.certificate}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, certificate: e.target.value })
                  }
                  className="saas-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#334155] mb-1">Giới thiệu ngắn</label>
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="saas-input w-full p-3 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] py-3 text-sm font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingProfile ? 'Đang lưu...' : 'Lưu thông tin cá nhân'}
            </button>
          </form>
        )}
      </main>

      <Modal
        open={pwdOpen}
        onClose={() => setPwdOpen(false)}
        title="Đổi mật khẩu HLV"
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPwdOpen(false)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="coach-pwd-form"
              disabled={savingPwd}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {savingPwd ? 'Đang lưu...' : 'Lưu mật khẩu'}
            </button>
          </>
        }
      >
        <form id="coach-pwd-form" onSubmit={handleChangePwd} className="space-y-3 text-xs">
          {pwdErr && (
            <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-2.5 text-[#991B1B]">
              {pwdErr}
            </div>
          )}
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Mật khẩu hiện tại *</label>
            <input
              type="password"
              required
              value={curPwd}
              onChange={(e) => setCurPwd(e.target.value)}
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Mật khẩu mới *</label>
            <input
              type="password"
              required
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Xác nhận mật khẩu mới *</label>
            <input
              type="password"
              required
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              className="saas-input w-full px-3 py-2"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
