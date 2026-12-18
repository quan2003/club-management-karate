import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Shield,
  ArrowLeft,
  AlertCircle,
  Phone,
  MapPin,
  Trash2,
} from 'lucide-react';
import { processIdPhotoFile } from '../../utils/photoUpload';

interface CoachRegMeta {
  club: {
    id: string;
    slug: string;
    clubName: string;
    address: string;
    phone: string;
    email: string;
  };
}

interface CoachRegistrationPageProps {
  clubSlug: string;
  onBackHome: () => void;
}

/**
 * Form đăng ký hồ sơ Huấn luyện viên mới (công khai, không cần đăng nhập).
 * Chủ nhiệm CLB gửi link cho HLV mới tự điền thông tin, đẳng cấp, chứng chỉ và ảnh 3×4.
 */
export const CoachRegistrationPage: React.FC<CoachRegistrationPageProps> = ({
  clubSlug,
  onBackHome,
}) => {
  const [meta, setMeta] = useState<CoachRegMeta | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    birthDate: '',
    phone: '',
    email: '',
    rank: 'Đai Đen 2 Đẳng',
    specialty: 'Karate Căn bản & Kata',
    certificate: '',
    experienceYears: '3',
    bio: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{
    id: string;
    clubName: string;
    fullName: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/public/register-coach/${encodeURIComponent(clubSlug)}`)
      .then(async (r) => {
        if (!r.ok) {
          const j = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error || 'Không tìm thấy biểu mẫu đăng ký HLV.');
        }
        return r.json();
      })
      .then((json: CoachRegMeta) => setMeta(json))
      .catch((e) => setLoadError(e instanceof Error ? e.message : 'Lỗi tải biểu mẫu.'));
  }, [clubSlug]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError(null);
    try {
      const processed = await processIdPhotoFile(file);
      setPhotoData(processed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Không xử lý được ảnh.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!form.fullName.trim() || !form.phone.trim() || !form.email.trim() || !form.rank.trim()) {
      setSubmitError('Vui lòng điền đầy đủ họ tên, đẳng cấp đai, SĐT và email.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch(`/api/public/register-coach/${encodeURIComponent(clubSlug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          experienceYears: Number(form.experienceYears) || 2,
          photoData,
        }),
      });
      const json = (await resp.json()) as { id?: string; clubName?: string; error?: string };
      if (!resp.ok) throw new Error(json.error || 'Gửi hồ sơ HLV thất bại.');

      setReceipt({
        id: json.id || '',
        clubName: json.clubName || meta?.club.clubName || '',
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center p-4">
        <div className="saas-card p-6 max-w-md text-center space-y-3">
          <AlertCircle className="h-8 w-8 text-[#DC2626] mx-auto" />
          <h1 className="text-base font-bold text-[#0F172A]">{loadError}</h1>
          <button
            type="button"
            onClick={onBackHome}
            className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white"
          >
            Về trang chủ
          </button>
        </div>
      </div>
    );
  }

  if (!meta) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center text-xs text-[#64748B]">
        Đang tải biểu mẫu đăng ký HLV...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FA] py-6 px-4">
      <div className="mx-auto max-w-2xl space-y-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Về trang chủ
        </button>

        <div className="rounded-2xl bg-[#0F172A] p-6 text-white">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-blue-200">
            <Shield className="h-3.5 w-3.5" /> Phiếu đăng ký Huấn luyện viên
          </span>
          <h1 className="mt-3 text-xl sm:text-2xl font-extrabold">{meta.club.clubName}</h1>
          <div className="mt-2.5 flex flex-wrap gap-4 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-blue-400" /> {meta.club.address}
            </span>
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5 text-blue-400" /> Chủ nhiệm: {meta.club.phone}
            </span>
          </div>
        </div>

        {receipt ? (
          <div className="saas-card p-6 sm:p-8 text-center space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A] mx-auto">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="text-lg font-extrabold text-[#0F172A]">
              Đã gửi hồ sơ HLV thành công!
            </h2>
            <p className="text-xs text-[#475569] leading-relaxed max-w-md mx-auto">
              Hồ sơ của <strong>{receipt.fullName}</strong> đã chuyển tới Chủ nhiệm{' '}
              <strong>{receipt.clubName}</strong>. Sau khi Chủ nhiệm CLB duyệt, tài khoản đăng nhập sẽ dùng email{' '}
              <strong className="font-mono text-[#1D4ED8]">{receipt.email}</strong>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="saas-card p-5 sm:p-7 space-y-5 text-xs">
            {submitError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[#991B1B]">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626] mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Ảnh chân dung 3x4 HLV */}
            <div className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex h-28 w-[84px] shrink-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-[#94A3B8] bg-white hover:border-[#1D4ED8]"
              >
                {photoData ? (
                  <img src={photoData} alt="Ảnh HLV 3x4" className="h-full w-full object-cover" />
                ) : (
                  <div className="text-center text-[10px] text-[#64748B] p-1">
                    <Camera className="h-4 w-4 mx-auto text-[#1D4ED8] mb-0.5" />
                    Ảnh 3×4
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <div className="font-bold text-[#0F172A]">Ảnh chân dung / Ảnh thẻ 3×4 HLV</div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    {photoData ? 'Đổi ảnh' : 'Chọn / Chụp ảnh'}
                  </button>
                  {photoData && (
                    <button
                      type="button"
                      onClick={() => setPhotoData(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#DC2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Xóa
                    </button>
                  )}
                </div>
                {photoError && <div className="text-[11px] text-[#DC2626]">{photoError}</div>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Họ và tên HLV *</label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="VD: Lê Hoàng Nam"
                  className="saas-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Ngày sinh (dd/mm/yyyy)</label>
                <input
                  type="text"
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  placeholder="VD: 15/08/1995"
                  className="saas-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Số điện thoại (Zalo) *</label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="0905 xxx xxx"
                  className="saas-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Email (dùng đăng nhập tài khoản HLV) *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="nam.hlv@gmail.com"
                  className="saas-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Đẳng cấp đai *</label>
                <input
                  type="text"
                  required
                  value={form.rank}
                  onChange={(e) => setForm({ ...form, rank: e.target.value })}
                  placeholder="VD: Đai Đen 2 Đẳng"
                  className="saas-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Số năm kinh nghiệm</label>
                <input
                  type="number"
                  min={0}
                  value={form.experienceYears}
                  onChange={(e) => setForm({ ...form, experienceYears: e.target.value })}
                  className="saas-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Chuyên môn giảng dạy</label>
                <input
                  type="text"
                  value={form.specialty}
                  onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                  placeholder="VD: Kata, Kumite, Thiếu nhi căn bản..."
                  className="saas-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Chứng chỉ / Bằng cấp HLV</label>
                <input
                  type="text"
                  value={form.certificate}
                  onChange={(e) => setForm({ ...form, certificate: e.target.value })}
                  placeholder="VD: HLV Quốc gia — Liên đoàn Karate VN"
                  className="saas-input w-full px-3 py-2.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[#334155] mb-1">Giới thiệu ngắn / Thành tích</label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="VD: Từng đạt HCV Giải Karate trẻ toàn quốc, có kinh nghiệm dạy lớp thiếu nhi..."
                  className="saas-input w-full p-3 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#1D4ED8] py-3 text-sm font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {submitting ? 'Đang gửi hồ sơ...' : 'Gửi hồ sơ đăng ký Huấn luyện viên'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
