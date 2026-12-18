import React, { useState } from 'react';
import { Save, Plus, Building2, Award, Landmark, MessageSquare, UserCheck, Trash2 } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import type { BeltColorKey } from '../../types';
import { BeltBadge } from '../../components/ui/Badges';
import { VietQRPlaceholder } from '../../components/ui/VietQRPlaceholder';
import { VIETNAM_BANKS, findBankByBinOrName } from '../../data/vietnamBanks';

export const ClubSettingsPage: React.FC = () => {
  const {
    clubSettings,
    updateClubSettings,
    beltRanks,
    saveBeltRanks,
    coaches,
    classes,
    coachAccounts,
    createCoachAccount,
    deleteCoachAccount,
    showToast,
  } = useAppState();

  const [form, setForm] = useState(() => {
    const matched = findBankByBinOrName(clubSettings.bankBin, clubSettings.bankName);
    return {
      ...clubSettings,
      bankBin: clubSettings.bankBin || matched.bin,
    };
  });
  React.useEffect(() => {
    const matched = findBankByBinOrName(clubSettings.bankBin, clubSettings.bankName);
    setForm({
      ...clubSettings,
      bankBin: clubSettings.bankBin || matched.bin,
    });
  }, [clubSettings]);
  const [newBeltName, setNewBeltName] = useState('');
  const [newBeltColor, setNewBeltColor] = useState<BeltColorKey>('yellow');
  const [newBeltSessions, setNewBeltSessions] = useState('20');

  const [coachForm, setCoachForm] = useState({
    coachId: '__new__',
    fullName: '',
    rank: 'Đai Đen 2 Đẳng',
    email: '',
    password: '',
  });

  const handleAddCoachAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachForm.fullName.trim() || !coachForm.email.trim() || !coachForm.password) return;
    const ok = await createCoachAccount(coachForm);
    if (ok) {
      setCoachForm({
        coachId: '__new__',
        fullName: '',
        rank: 'Đai Đen 2 Đẳng',
        email: '',
        password: '',
      });
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateClubSettings(form);
  };

  const handleAddBelt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBeltName.trim()) return;
    const next = [
      ...beltRanks,
      {
        id: `belt-${Date.now()}`,
        name: newBeltName.trim(),
        colorKey: newBeltColor,
        order: beltRanks.length + 1,
        minSessionsRequired: Number(newBeltSessions) || 20,
      },
    ];
    await saveBeltRanks(next);
    setNewBeltName('');
    showToast(`Đã lưu cấp đai "${newBeltName.trim()}" vào cơ sở dữ liệu SQLite.`);
  };

  const handleUpdateBeltSessions = (id: string, minSessions: number) => {
    const next = beltRanks.map((b) =>
      b.id === id ? { ...b, minSessionsRequired: Math.max(1, minSessions) } : b
    );
    void saveBeltRanks(next);
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Thông tin CLB */}
        <div className="saas-card p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <Building2 className="h-4 w-4 text-[#1D4ED8]" />
            <h2 className="text-sm font-bold text-[#0F172A]">Thông tin chung của CLB</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Tên CLB</label>
              <input
                type="text"
                value={form.clubName}
                onChange={(e) => setForm({ ...form, clubName: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Số điện thoại / Zalo chủ nhiệm
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold text-[#334155] mb-1">
                Địa chỉ sân tập
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Email liên hệ</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Đường dẫn Zalo</label>
              <input
                type="text"
                value={form.zaloLink}
                onChange={(e) => setForm({ ...form, zaloLink: e.target.value })}
                className="saas-input w-full px-3 py-2"
              />
            </div>
          </div>
        </div>

        {/* Tài khoản ngân hàng nhận học phí (VietQR) */}
        <div className="saas-card p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <Landmark className="h-4 w-4 text-[#1D4ED8]" />
            <h2 className="text-sm font-bold text-[#0F172A]">
              Tài khoản ngân hàng nhận học phí (sinh mã VietQR tự động)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Chọn ngân hàng nhận học phí *
              </label>
              <select
                value={findBankByBinOrName(form.bankBin, form.bankName).bin}
                onChange={(e) => {
                  const chosen = VIETNAM_BANKS.find((b) => b.bin === e.target.value);
                  if (chosen) {
                    setForm({
                      ...form,
                      bankBin: chosen.bin,
                      bankName: chosen.shortName,
                    });
                  }
                }}
                className="saas-input w-full px-3 py-2 font-medium"
              >
                {VIETNAM_BANKS.map((bank) => (
                  <option key={bank.bin} value={bank.bin}>
                    {bank.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">Số tài khoản *</label>
              <input
                type="text"
                value={form.bankAccountNumber}
                onChange={(e) =>
                  setForm({ ...form, bankAccountNumber: e.target.value })
                }
                placeholder="VD: 0161 0016 88299"
                className="saas-input w-full px-3 py-2 tabular-nums font-semibold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Tên chủ tài khoản (viết HOA không dấu) *
              </label>
              <input
                type="text"
                value={form.bankAccountHolder}
                onChange={(e) =>
                  setForm({ ...form, bankAccountHolder: e.target.value.toUpperCase() })
                }
                placeholder="VD: NGUYEN VAN HUNG"
                className="saas-input w-full px-3 py-2 uppercase"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Cú pháp nội dung chuyển khoản
              </label>
              <input
                type="text"
                value={form.transferTemplate}
                onChange={(e) =>
                  setForm({ ...form, transferTemplate: e.target.value })
                }
                className="saas-input w-full px-3 py-2 font-mono"
              />
            </div>
          </div>

          {/* Xem trước mã VietQR thật ngay lập tức để Chủ CLB quét kiểm tra */}
          {form.bankAccountNumber.trim() && (
            <div className="pt-2">
              <div className="text-[11px] font-semibold text-[#475569] mb-2">
                Xem trước mã VietQR thực tế (bạn có thể mở app ngân hàng quét thử ngay):
              </div>
              <VietQRPlaceholder
                bankBin={form.bankBin}
                bankName={form.bankName}
                accountNumber={form.bankAccountNumber}
                accountHolder={form.bankAccountHolder}
                amount={450000}
                transferNote="HP 1226 VS2601"
              />
            </div>
          )}
        </div>

        {/* Mẫu tin nhắn */}
        <div className="saas-card p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <MessageSquare className="h-4 w-4 text-[#1D4ED8]" />
            <h2 className="text-sm font-bold text-[#0F172A]">
              Mẫu tin nhắn nhắc phí & báo vắng buổi
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Mẫu tin nhắc học phí
              </label>
              <textarea
                rows={4}
                value={form.reminderTemplate}
                onChange={(e) =>
                  setForm({ ...form, reminderTemplate: e.target.value })
                }
                className="saas-input w-full p-3 leading-relaxed"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Mẫu tin báo phụ huynh khi võ sinh vắng không phép
              </label>
              <textarea
                rows={4}
                value={form.absenceNoticeTemplate}
                onChange={(e) =>
                  setForm({ ...form, absenceNoticeTemplate: e.target.value })
                }
                className="saas-input w-full p-3 leading-relaxed"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <Save className="h-4 w-4" />
              Lưu toàn bộ cài đặt CLB
            </button>
          </div>
        </div>
      </form>

      {/* Cấu hình Hệ cấp đai theo môn */}
      <div className="saas-card p-5 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
          <Award className="h-4 w-4 text-[#1D4ED8]" />
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Cấu hình hệ cấp đai theo môn (từ thấp tới cao)
            </h2>
            <p className="text-xs text-[#64748B]">
              CLB có thể tự điều chỉnh tên đai, số buổi yêu cầu lên đai hoặc thêm cấp đai phụ (VD: Đai Cam, Đai Tím).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {beltRanks.map((belt) => (
            <div
              key={belt.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white border border-[#CBD5E1] text-[11px] font-bold text-[#475569] tabular-nums">
                  {belt.order}
                </span>
                <BeltBadge name={belt.name} colorKey={belt.colorKey} />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-[#64748B]">Tối thiểu:</span>
                <input
                  type="number"
                  value={belt.minSessionsRequired}
                  onChange={(e) =>
                    handleUpdateBeltSessions(belt.id, Number(e.target.value))
                  }
                  className="saas-input w-14 px-2 py-1 text-center font-semibold tabular-nums"
                />
                <span className="text-[11px] text-[#64748B]">buổi</span>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddBelt}
          className="pt-3 border-t border-[#E2E8F0] flex flex-wrap items-end gap-3 text-xs"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="block font-semibold text-[#334155] mb-1">
              Tên cấp đai mới
            </label>
            <input
              type="text"
              value={newBeltName}
              onChange={(e) => setNewBeltName(e.target.value)}
              placeholder="VD: Đai Vàng 1 vạch"
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Màu hiển thị</label>
            <select
              value={newBeltColor}
              onChange={(e) => setNewBeltColor(e.target.value as BeltColorKey)}
              className="saas-input px-3 py-2"
            >
              <option value="white">Trắng</option>
              <option value="yellow">Vàng</option>
              <option value="green">Xanh lá</option>
              <option value="blue">Xanh dương</option>
              <option value="brown">Nâu</option>
              <option value="black">Đen</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Số buổi yêu cầu</label>
            <input
              type="number"
              value={newBeltSessions}
              onChange={(e) => setNewBeltSessions(e.target.value)}
              className="saas-input w-24 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1D4ED8] bg-[#EFF6FF] px-3.5 py-2 font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
          >
            <Plus className="h-4 w-4" />
            Thêm cấp đai
          </button>
        </form>
      </div>

      {/* Phân quyền tài khoản HLV (Xem lịch dạy của mình & Điểm danh lớp mình dạy) */}
      <div className="saas-card p-5 space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
          <UserCheck className="h-4 w-4 text-[#1D4ED8]" />
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Phân quyền Huấn luyện viên (Xem lịch dạy &amp; Điểm danh lớp mình dạy)
            </h2>
            <p className="text-xs text-[#64748B]">
              Mỗi HLV gắn với các lớp được phân công: chỉ xem lịch dạy và điểm danh đúng lớp của mình, không xem lớp HLV khác hay học phí.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {coachAccounts.map((acc) => {
            const assignedClasses = classes.filter((c) => c.coachId === acc.coachId);
            return (
              <div
                key={acc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-[#0F172A] flex flex-wrap items-center gap-2">
                    <span>{acc.fullName}</span>
                    <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                      Role: HLV ({assignedClasses.length} lớp)
                    </span>
                  </div>
                  <div className="text-[11px] text-[#64748B] font-mono">{acc.email}</div>
                  {assignedClasses.length > 0 && (
                    <div className="mt-1 text-[11px] text-[#334155]">
                      Phụ trách: <strong>{assignedClasses.map((c) => c.name.split(' (')[0]).join(', ')}</strong>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void deleteCoachAccount(acc.id)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#FCA5A5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                >
                  <Trash2 className="h-3 w-3" /> Thu hồi
                </button>
              </div>
            );
          })}
          {coachAccounts.length === 0 && (
            <div className="text-xs text-[#64748B] py-2">
              Chưa có tài khoản HLV thuê nào. Tạo mới bên dưới để phân quyền.
            </div>
          )}
        </div>

        <form
          onSubmit={handleAddCoachAccount}
          className="pt-3 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs"
        >
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Gắn với hồ sơ HLV</label>
            <select
              value={coachForm.coachId}
              onChange={(e) => {
                const val = e.target.value;
                const found = coaches.find((h) => h.id === val);
                setCoachForm({
                  ...coachForm,
                  coachId: val,
                  fullName: found ? found.name : coachForm.fullName,
                });
              }}
              className="saas-input w-full px-3 py-2"
            >
              <option value="__new__">+ Tạo HLV mới hoàn toàn</option>
              {coaches.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Họ tên HLV *</label>
            <input
              type="text"
              required
              value={coachForm.fullName}
              onChange={(e) => setCoachForm({ ...coachForm, fullName: e.target.value })}
              placeholder="VD: HLV Lê Văn An"
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Email đăng nhập *</label>
            <input
              type="email"
              required
              value={coachForm.email}
              onChange={(e) => setCoachForm({ ...coachForm, email: e.target.value })}
              placeholder="an.hlv@clb.vn"
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Mật khẩu *</label>
            <input
              type="password"
              required
              minLength={6}
              value={coachForm.password}
              onChange={(e) => setCoachForm({ ...coachForm, password: e.target.value })}
              placeholder="Tối thiểu 6 ký tự"
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 font-semibold text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-4 w-4" />
            Cấp tài khoản HLV
          </button>
        </form>
      </div>
    </div>
  );
};
