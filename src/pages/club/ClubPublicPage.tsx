import React from 'react';
import { MapPin, Phone, Mail, Clock, Shield, Users, ExternalLink } from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { formatVnd } from '../../utils/format';

/**
 * Trang công khai của CLB cho người ngoài / phụ huynh xem thông tin.
 * QUY TẮC BẮT BUỘC: TUYỆT ĐỐI KHÔNG có nút hoặc form "Đăng ký tập thử".
 */
export const ClubPublicPage: React.FC = () => {
  const { clubSettings, classes, coaches } = useAppState();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-[#475569]">
          <ExternalLink className="h-4 w-4 text-[#1D4ED8]" />
          <span>
            Đường dẫn công khai của CLB:{' '}
            <strong className="font-mono text-[#0F172A]">
              k-sport.vn/clb/karate-mau
            </strong>
          </span>
        </div>
        <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
          Đang hiển thị công khai
        </span>
      </div>

      {/* Preview khung trang công khai */}
      <div className="saas-card overflow-hidden">
        {/* Hero CLB */}
        <div className="bg-[#0F172A] px-6 sm:px-10 py-10 text-white">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-200">
              <Shield className="h-3.5 w-3.5" /> Câu lạc bộ Karate truyền thống
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
              {clubSettings.clubName}
            </h2>
            <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
              {clubSettings.tagline}
            </p>
            <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-blue-400" /> {clubSettings.address}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-blue-400" /> {clubSettings.phone}
              </span>
            </div>
          </div>
        </div>

        {/* Nội dung chính */}
        <div className="p-6 sm:p-10 space-y-8 bg-white">
          {/* Lịch ca tập & Học phí cố định */}
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">
              Lịch ca tập & Mức học phí cố định theo tháng
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Học phí thu cố định hàng tháng theo từng lớp cấp đai. Phụ huynh vui lòng liên hệ trực tiếp HLV để được tư vấn xếp lớp phù hợp độ tuổi.
            </p>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              {classes.map((cls) => {
                const coach = coaches.find((h) => h.id === cls.coachId);
                return (
                  <div
                    key={cls.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                          {cls.beltRange}
                        </span>
                        <span className="text-base font-extrabold text-[#1D4ED8] tabular-nums">
                          {formatVnd(cls.monthlyFixedFee)}
                          <span className="text-xs font-normal text-[#64748B]">/tháng</span>
                        </span>
                      </div>
                      <h4 className="mt-2.5 text-sm font-bold text-[#0F172A]">{cls.name}</h4>
                      <div className="mt-2 space-y-1 text-xs text-[#475569]">
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-[#64748B]" /> {cls.scheduleSummary}
                        </div>
                        <div className="flex items-center gap-2">
                          <Users className="h-3.5 w-3.5 text-[#64748B]" /> Phụ trách: {coach?.name} ({coach?.rank})
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Đội ngũ HLV */}
          <div>
            <h3 className="text-lg font-bold text-[#0F172A]">Đội ngũ Huấn luyện viên</h3>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {coaches.map((coach) => (
                <div
                  key={coach.id}
                  className="flex items-center gap-4 rounded-xl border border-[#E2E8F0] p-4"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1E293B] text-sm font-bold text-white">
                    {coach.name.split(' ').slice(-1)[0].slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">{coach.name}</div>
                    <div className="text-xs font-semibold text-[#1D4ED8]">{coach.rank}</div>
                    <div className="text-xs text-[#64748B] mt-0.5">{coach.role}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Liên hệ trực tiếp (KHÔNG CÓ FORM ĐĂNG KÝ TẬP THỬ) */}
          <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-6">
            <h3 className="text-base font-bold text-[#0F172A]">
              Thông tin liên hệ {clubSettings.clubName}
            </h3>
            <p className="mt-1 text-xs text-[#475569]">
              Phụ huynh cần hỏi thêm về lịch tập, võ phục hoặc lộ trình thi lên đai vui lòng liên hệ trực tiếp qua điện thoại hoặc Zalo của Chủ nhiệm CLB:
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg bg-white border border-[#DBEAFE] p-3">
                <div className="text-[#64748B] flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#1D4ED8]" /> Điện thoại / Zalo
                </div>
                <div className="mt-1 font-bold text-[#0F172A]">{clubSettings.phone}</div>
              </div>
              <div className="rounded-lg bg-white border border-[#DBEAFE] p-3">
                <div className="text-[#64748B] flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#1D4ED8]" /> Email CLB
                </div>
                <div className="mt-1 font-bold text-[#0F172A]">{clubSettings.email}</div>
              </div>
              <div className="rounded-lg bg-white border border-[#DBEAFE] p-3">
                <div className="text-[#64748B] flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#1D4ED8]" /> Địa điểm sân tập
                </div>
                <div className="mt-1 font-bold text-[#0F172A]">{clubSettings.address}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
