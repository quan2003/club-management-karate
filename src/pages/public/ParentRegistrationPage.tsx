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
  UserPlus,
} from 'lucide-react';
import { formatVnd } from '../../utils/format';
import { processIdPhotoFile } from '../../utils/photoUpload';

interface PublicRegMeta {
  club: {
    id: string;
    slug: string;
    clubName: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
  };
  beltRanks: { id: string; name: string; colorKey: string; order: number }[];
  classes: {
    id: string;
    name: string;
    beltRange: string;
    monthlyFixedFee: number;
    scheduleSummary: string;
    court: string;
  }[];
}

interface ParentRegistrationPageProps {
  clubSlug: string;
  onBackHome: () => void;
}

/**
 * Form đăng ký luyện tập chính thức dành cho phụ huynh tự điền (KHÔNG cần đăng nhập).
 * Bao gồm ảnh thẻ 3x4 chuẩn để CLB lưu hồ sơ phục vụ đăng ký thi lên đai & thi đấu.
 * Thông tin gửi thẳng về Chủ nhiệm CLB duyệt tiếp nhận.
 */
export const ParentRegistrationPage: React.FC<ParentRegistrationPageProps> = ({
  clubSlug,
  onBackHome,
}) => {
  const [meta, setMeta] = useState<PublicRegMeta | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    birthDate: '',
    gender: 'Nam' as 'Nam' | 'Nữ',
    beltId: '',
    classId: '',
    parentName: '',
    parentPhone: '',
    medicalNote: 'Bình thường',
    authorizedPickup: '',
    note: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    id: string;
    clubName: string;
    fullName: string;
    className: string;
    photoData: string | null;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/public/register/${encodeURIComponent(clubSlug)}`)
      .then(async (r) => {
        if (!r.ok) {
          const j = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error || 'Không tìm thấy biểu mẫu đăng ký của CLB này.');
        }
        return r.json();
      })
      .then((json: PublicRegMeta) => {
        setMeta(json);
        setForm((prev) => ({
          ...prev,
          beltId: prev.beltId || json.beltRanks[0]?.id || '',
          classId: prev.classId || json.classes[0]?.id || '',
        }));
      })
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
      setPhotoError(err instanceof Error ? err.message : 'Không xử lý được ảnh thẻ.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!form.fullName.trim() || !form.birthDate.trim() || !form.parentName.trim() || !form.parentPhone.trim()) {
      setSubmitError('Vui lòng điền đầy đủ các trường bắt buộc có dấu (*).');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch(`/api/public/register/${encodeURIComponent(clubSlug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          photoData,
        }),
      });
      const json = (await resp.json()) as { id?: string; clubName?: string; error?: string };
      if (!resp.ok) {
        throw new Error(json.error || 'Gửi hồ sơ đăng ký thất bại.');
      }
      const selectedClass = meta?.classes.find((c) => c.id === form.classId);
      setSubmittedReceipt({
        id: json.id || '',
        clubName: json.clubName || meta?.club.clubName || '',
        fullName: form.fullName.trim(),
        className: selectedClass?.name || '',
        photoData,
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.');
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
        Đang tải biểu mẫu đăng ký võ sinh...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8FA] py-6 px-4">
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Back button */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Về trang chủ
          </button>
          <span className="text-[11px] font-medium text-[#64748B]">
            Không cần đăng nhập
          </span>
        </div>

        {/* Header CLB */}
        <div className="rounded-2xl bg-[#1D4ED8] p-6 text-white shadow-sm">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
            <Shield className="h-3.5 w-3.5" /> Phiếu đăng ký luyện tập võ sinh mới
          </div>
          <h1 className="mt-3 text-xl sm:text-2xl font-extrabold leading-snug">
            {meta.club.clubName}
          </h1>
          <p className="mt-1.5 text-xs text-blue-100 leading-relaxed">
            Phụ huynh điền thông tin của con em và tải ảnh thẻ 3×4. Hồ sơ sẽ được chuyển trực tiếp tới Chủ nhiệm CLB để xếp lớp và lưu hồ sơ thi lên đai / thi đấu.
          </p>
          <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-blue-100">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {meta.club.address}
            </span>
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5" /> Zalo HLV: {meta.club.phone}
            </span>
          </div>
        </div>

        {/* Nếu đã gửi thành công */}
        {submittedReceipt ? (
          <div className="saas-card p-6 sm:p-8 text-center space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A] mx-auto">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0F172A]">
                Đã gửi hồ sơ đăng ký thành công!
              </h2>
              <p className="mt-1.5 text-xs text-[#475569] leading-relaxed max-w-md mx-auto">
                Thông tin của võ sinh <strong>{submittedReceipt.fullName}</strong> đã được chuyển thẳng tới Chủ nhiệm{' '}
                <strong>{submittedReceipt.clubName}</strong>. Sau khi Chủ nhiệm CLB xác nhận tiếp nhận, phụ huynh sẽ nhận được Link phụ huynh qua Zalo.
              </p>
            </div>

            {submittedReceipt.photoData && (
              <div className="flex flex-col items-center gap-1.5 pt-2">
                <img
                  src={submittedReceipt.photoData}
                  alt="Ảnh thẻ 3x4 đã gửi"
                  className="h-32 w-24 rounded-lg object-cover border-2 border-[#BFDBFE] shadow-xs"
                />
                <span className="text-[11px] font-medium text-[#15803D]">
                  Đã đính kèm ảnh thẻ 3×4 chuẩn hồ sơ thi lên đai / thi đấu
                </span>
              </div>
            )}

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 text-xs text-left max-w-md mx-auto space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Mã hồ sơ:</span>
                <span className="font-mono font-bold text-[#0F172A]">{submittedReceipt.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Võ sinh:</span>
                <span className="font-bold text-[#0F172A]">{submittedReceipt.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Lớp đăng ký:</span>
                <span className="font-semibold text-[#1D4ED8] text-right">{submittedReceipt.className}</span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSubmittedReceipt(null);
                  setPhotoData(null);
                  setForm((prev) => ({
                    ...prev,
                    fullName: '',
                    birthDate: '',
                    medicalNote: 'Bình thường',
                    note: '',
                  }));
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <UserPlus className="h-4 w-4" />
                Đăng ký thêm con thứ 2 (anh/chị/em ruột)
              </button>
            </div>
          </div>
        ) : (
          /* Form đăng ký chính thức */
          <form onSubmit={handleSubmit} className="saas-card p-5 sm:p-7 space-y-6 text-xs">
            {submitError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-[#991B1B]">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626] mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* 1. Ảnh thẻ 3x4 (phục vụ hồ sơ thi lên đai / thi đấu) */}
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/40 p-4">
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative flex h-36 w-[108px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#93C5FD] bg-white overflow-hidden hover:border-[#1D4ED8] transition-colors"
                >
                  {photoData ? (
                    <img
                      src={photoData}
                      alt="Xem trước ảnh thẻ 3x4"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="p-2 text-center text-[#64748B]">
                      <Camera className="h-6 w-6 mx-auto text-[#1D4ED8]" />
                      <span className="mt-1.5 block text-[11px] font-bold text-[#1E3A8A]">
                        Ảnh thẻ 3×4
                      </span>
                      <span className="block text-[10px] text-[#64748B]">Chạm để chọn / chụp</span>
                    </div>
                  )}
                </div>

                <div className="flex-1 text-center sm:text-left space-y-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#0F172A]">
                      Ảnh thẻ 3×4 của võ sinh (Thi lên đai &amp; Thi đấu)
                    </h2>
                    <p className="mt-0.5 text-[11px] text-[#475569] leading-relaxed">
                      Phụ huynh có thể chụp thẳng bằng điện thoại hoặc chọn ảnh chân dung rõ mặt (nền sáng/xanh). Hệ thống tự căn chuẩn tỉ lệ ảnh thẻ 3×4 để Chủ nhiệm CLB làm hồ sơ thi thăng đai và giải đấu.
                    </p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      {photoData ? 'Đổi ảnh thẻ khác' : 'Chọn / Chụp ảnh thẻ 3×4'}
                    </button>
                    {photoData && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoData(null);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-white px-2.5 py-2 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Xóa ảnh
                      </button>
                    )}
                  </div>
                  {photoError && (
                    <p className="text-[11px] font-semibold text-[#DC2626]">{photoError}</p>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Thông tin võ sinh (khớp 100% với form Hồ sơ võ sinh của Chủ CLB) */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-[#0F172A] border-b border-[#F1F5F9] pb-2">
                Thông tin võ sinh &amp; lớp tập
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Họ và tên võ sinh *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="VD: Nguyễn Minh Khang"
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Ngày sinh (dd/mm/yyyy) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    placeholder="VD: 02/01/2016"
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">Giới tính</label>
                  <select
                    value={form.gender}
                    onChange={(e) =>
                      setForm({ ...form, gender: e.target.value as 'Nam' | 'Nữ' })
                    }
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Cấp đai hiện tại
                  </label>
                  <select
                    value={form.beltId}
                    onChange={(e) => setForm({ ...form, beltId: e.target.value })}
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  >
                    {meta.beltRanks.map((b, idx) => (
                      <option key={b.id} value={b.id}>
                        {b.name} {idx === 0 ? '(Mới bắt đầu)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#334155] mb-1">
                    Lớp đăng ký theo cấp đai
                  </label>
                  <select
                    value={form.classId}
                    onChange={(e) => setForm({ ...form, classId: e.target.value })}
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  >
                    {meta.classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} — Học phí cố định: {formatVnd(c.monthlyFixedFee)}/tháng ({c.scheduleSummary})
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-[#64748B]">
                    Lưu ý: Học phí áp dụng cố định hàng tháng theo lớp. Chủ nhiệm CLB sẽ xác nhận xếp lớp phù hợp nhất cho con.
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Thông tin phụ huynh & Y tế / Đưa đón */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-[#0F172A] border-b border-[#F1F5F9] pb-2">
                Thông tin phụ huynh, sức khỏe &amp; đưa đón
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Họ tên phụ huynh *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.parentName}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                    placeholder="VD: Anh Nguyễn Văn Nam"
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Số điện thoại phụ huynh (Zalo) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.parentPhone}
                    onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                    placeholder="VD: 0905 234 811"
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Ghi chú y tế / Dị ứng
                  </label>
                  <input
                    type="text"
                    value={form.medicalNote}
                    onChange={(e) => setForm({ ...form, medicalNote: e.target.value })}
                    placeholder="VD: Bình thường / Dị ứng phấn hoa..."
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Người được phép đón võ sinh
                  </label>
                  <input
                    type="text"
                    value={form.authorizedPickup}
                    onChange={(e) => setForm({ ...form, authorizedPickup: e.target.value })}
                    placeholder="VD: Ba, Mẹ hoặc Ông nội"
                    className="saas-input w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#334155] mb-1">
                    Ghi chú thêm gửi Chủ nhiệm CLB (không bắt buộc)
                  </label>
                  <textarea
                    rows={2}
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    placeholder="VD: Con cần đăng ký mua thêm 1 bộ võ phục size 1m30..."
                    className="saas-input w-full p-3 text-sm"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#1D4ED8] py-3.5 text-sm font-bold text-white hover:bg-[#1E40AF] disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Đang gửi hồ sơ tới Chủ nhiệm CLB...' : 'Gửi hồ sơ đăng ký tập luyện'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
