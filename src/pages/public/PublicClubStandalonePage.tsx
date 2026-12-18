import React, { useEffect, useState } from 'react';
import { MapPin, Phone, Mail, Clock, Shield, Users, ArrowLeft } from 'lucide-react';
import { formatVnd } from '../../utils/format';

interface PublicClubData {
  club: {
    clubName: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
    zaloLink: string;
  };
  classes: {
    id: string;
    name: string;
    beltRange: string;
    coachId: string;
    monthlyFixedFee: number;
    scheduleSummary: string;
    court: string;
  }[];
  coaches: {
    id: string;
    name: string;
    rank: string;
    role: string;
  }[];
}

export const PublicClubStandalonePage: React.FC<{
  slug: string;
  onBackHome: () => void;
}> = ({ slug, onBackHome }) => {
  const [data, setData] = useState<PublicClubData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/public/club/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        if (!r.ok) {
          const j = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error || 'Không tìm thấy trang công khai của CLB.');
        }
        return r.json();
      })
      .then((json: PublicClubData) => setData(json))
      .catch((e) => setError(e instanceof Error ? e.message : 'Lỗi tải dữ liệu.'));
  }, [slug]);

  if (error) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center p-4">
        <div className="saas-card p-6 max-w-md text-center space-y-3">
          <h1 className="text-base font-bold text-[#0F172A]">{error}</h1>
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

  if (!data) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center text-xs text-[#64748B]">
        Đang tải trang công khai CLB...
      </div>
    );
  }

  const { club, classes, coaches } = data;

  return (
    <div className="min-h-screen bg-[#F6F8FA] py-6 px-4">
      <div className="mx-auto max-w-4xl space-y-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Về trang chủ
        </button>

        <div className="saas-card overflow-hidden">
          <div className="bg-[#0F172A] px-6 sm:px-10 py-10 text-white">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-200">
              <Shield className="h-3.5 w-3.5" /> Trang công khai CLB võ thuật
            </span>
            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
              {club.clubName}
            </h1>
            <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">{club.tagline}</p>
            <div className="mt-5 flex flex-wrap gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-blue-400" /> {club.address}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-blue-400" /> {club.phone}
              </span>
            </div>
          </div>

          <div className="p-6 sm:p-10 space-y-8 bg-white">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">
                Lịch ca tập & Học phí cố định theo tháng
              </h2>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {classes.map((cls) => {
                  const coach = coaches.find((h) => h.id === cls.coachId);
                  return (
                    <div
                      key={cls.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                          {cls.beltRange}
                        </span>
                        <span className="text-base font-extrabold text-[#1D4ED8] tabular-nums">
                          {formatVnd(cls.monthlyFixedFee)}
                          <span className="text-xs font-normal text-[#64748B]">/tháng</span>
                        </span>
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-[#0F172A]">{cls.name}</h3>
                      <div className="mt-2 space-y-1 text-xs text-[#475569]">
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-[#64748B]" /> {cls.scheduleSummary}
                        </div>
                        {coach && (
                          <div className="flex items-center gap-2">
                            <Users className="h-3.5 w-3.5 text-[#64748B]" /> {coach.name} ({coach.rank})
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-5">
              <h2 className="text-base font-bold text-[#0F172A]">Liên hệ trực tiếp CLB</h2>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-white border border-[#DBEAFE] p-3">
                  <div className="text-[#64748B] flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-[#1D4ED8]" /> Điện thoại / Zalo
                  </div>
                  <div className="mt-1 font-bold text-[#0F172A]">{club.phone}</div>
                </div>
                <div className="rounded-lg bg-white border border-[#DBEAFE] p-3">
                  <div className="text-[#64748B] flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-[#1D4ED8]" /> Email
                  </div>
                  <div className="mt-1 font-bold text-[#0F172A]">{club.email}</div>
                </div>
                <div className="rounded-lg bg-white border border-[#DBEAFE] p-3">
                  <div className="text-[#64748B] flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#1D4ED8]" /> Sân tập
                  </div>
                  <div className="mt-1 font-bold text-[#0F172A]">{club.address}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
