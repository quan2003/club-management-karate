import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';

interface AdminLoginPageProps {
  onSuccess: () => void;
  onBackHome: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  onSuccess,
  onBackHome,
}) => {
  const { loginAdmin } = useAppState();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email quản trị và mật khẩu.');
      return;
    }
    setSubmitting(true);
    const res = await loginAdmin(email.trim(), password);
    setSubmitting(false);
    if (res.ok) {
      onSuccess();
    } else {
      setError(res.error || 'Đăng nhập quản trị thất bại.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex flex-col justify-between">
      {/* Top minimal bar — đồng bộ 100% với ClubLoginPage & LandingPage */}
      <div className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-3 text-left"
          >
            <img
              src="/ksport-logo.png"
              alt="K-SPORT"
              className="h-9 w-auto object-contain"
            />
            <span className="hidden sm:inline-block border-l border-[#E2E8F0] pl-3 text-[11px] font-semibold text-[#64748B]">
              Quản trị nền tảng
            </span>
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Về trang chủ
          </button>
        </div>
      </div>

      {/* Main 2-column Login Card — đồng màu #1D4ED8 & UI với trang Đăng nhập CLB */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left primary blue panel */}
          <div className="lg:col-span-5 rounded-2xl bg-[#1D4ED8] p-7 text-white flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" /> Quản trị viên nền tảng
              </span>
              <h1 className="mt-4 text-2xl font-extrabold leading-snug">
                Cổng điều hành CLB, tài khoản HLV & Doanh thu
              </h1>
              <p className="mt-2.5 text-xs text-blue-100 leading-relaxed">
                Quản lý tập trung tài khoản Huấn luyện viên, cấp mới & gia hạn hàng tháng, theo dõi lượt truy cập website, doanh thu và danh sách liên hệ.
              </p>

              <ul className="mt-6 space-y-2.5 text-xs text-blue-50">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-200 mt-0.5" />
                  <span>Cấp tài khoản, gia hạn, khóa & thu hồi tài khoản HLV theo tháng.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-200 mt-0.5" />
                  <span>Đếm lượt truy cập thực tế, thống kê doanh thu & liên hệ từ Hotline.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-200 mt-0.5" />
                  <span>Tách biệt phiên đăng nhập hoàn toàn với cổng CLB và ghi nhận Audit Log.</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-4 border-t border-white/15 text-[11px] text-blue-100">
              Hotline / Zalo vận hành: <strong className="text-white">0336 440 523</strong>
            </div>
          </div>

          {/* Right clean white login form */}
          <div className="lg:col-span-7 saas-card p-6 sm:p-8 flex flex-col justify-center">
            <div>
              <h2 className="text-xl font-extrabold text-[#0F172A]">
                Đăng nhập Admin Nền tảng
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">
                Chỉ tài khoản quản trị hệ thống mới có quyền truy cập khu vực này.
              </p>
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626] mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#334155] mb-1.5">
                  Email quản trị viên *
                </label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@k-sport.net"
                  className="saas-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#334155] mb-1.5">
                  Mật khẩu quản trị *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu quản trị"
                    className="saas-input w-full pl-3.5 pr-10 py-2.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-2.5 text-[#64748B] hover:text-[#0F172A]"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50 transition-colors"
              >
                <ShieldCheck className="h-4 w-4" />
                {submitting ? 'Đang xác thực quyền Admin...' : 'Đăng nhập Admin Nền tảng'}
              </button>
            </form>

            
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-[11px] text-[#64748B]">
        Cổng quản trị nội bộ K-SPORT — Mọi thao tác đều được ghi nhận vào Audit Log.
      </footer>
    </div>
  );
};
