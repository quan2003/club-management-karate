import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  ArrowLeft,
  AlertCircle,
  Shield,
  CheckCircle2,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';

interface ClubLoginPageProps {
  onSuccess: () => void;
  onBackHome: () => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: Record<string, string | number>
          ) => void;
        };
      };
    };
  }
}

export const ClubLoginPage: React.FC<ClubLoginPageProps> = ({
  onSuccess,
  onBackHome,
}) => {
  const { loginClub, registerClub, loginClubWithGoogle } = useAppState();
  const [mode, setMode] = useState<'login' | 'register' | 'google_setup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [clubName, setClubName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [pendingGoogleCredential, setPendingGoogleCredential] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const googleClientId =
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID?.trim() || '';

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current || mode === 'google_setup') return;

    let cancelled = false;
    const renderGoogleBtn = () => {
      if (cancelled || !googleBtnRef.current || !window.google?.accounts?.id) return;
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response?.credential) return;
          setError(null);
          setSubmitting(true);
          const res = await loginClubWithGoogle(response.credential);
          setSubmitting(false);
          if (res.ok) {
            onSuccess();
          } else if (res.needsClubSetup) {
            setPendingGoogleCredential(response.credential);
            setFullName(res.profile?.fullName || '');
            setEmail(res.profile?.email || '');
            setClubName('');
            setMode('google_setup');
          } else {
            setError(res.error || 'Đăng nhập Google thất bại.');
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 360,
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleBtn();
      return () => {
        cancelled = true;
      };
    }

    const existingScript = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
    if (existingScript) {
      existingScript.addEventListener('load', renderGoogleBtn);
      return () => {
        cancelled = true;
        existingScript.removeEventListener('load', renderGoogleBtn);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = renderGoogleBtn;
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [googleClientId, loginClubWithGoogle, mode, onSuccess]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'google_setup') {
      if (!pendingGoogleCredential || !clubName.trim()) {
        setError('Vui lòng nhập Tên CLB / Võ đường của bạn.');
        return;
      }
      setSubmitting(true);
      const res = await loginClubWithGoogle(pendingGoogleCredential, {
        clubName: clubName.trim(),
        phone: phone.trim(),
        city: city.trim(),
      });
      setSubmitting(false);
      if (res.ok) {
        onSuccess();
      } else {
        setError(res.error || 'Không thể khởi tạo CLB.');
      }
      return;
    }

    if (mode === 'login') {
      if (!email.trim() || !password) {
        setError('Vui lòng nhập đầy đủ email và mật khẩu.');
        return;
      }
      setSubmitting(true);
      const res = await loginClub(email.trim(), password);
      setSubmitting(false);
      if (res.ok) {
        onSuccess();
      } else {
        setError(res.error || 'Đăng nhập thất bại.');
      }
      return;
    }

    if (!clubName.trim() || !fullName.trim() || !email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Tên CLB, Họ tên, Email và Mật khẩu.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu phải có tối thiểu 6 ký tự.');
      return;
    }

    setSubmitting(true);
    const res = await registerClub({
      clubName: clubName.trim(),
      fullName: fullName.trim(),
      email: email.trim(),
      password,
      phone: phone.trim(),
      city: city.trim(),
    });
    setSubmitting(false);
    if (res.ok) {
      onSuccess();
    } else {
      setError(res.error || 'Đăng ký thất bại.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex flex-col justify-between">
      {/* Top minimal bar */}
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
              Cổng quản lý CLB
            </span>
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Về trang chủ
          </button>
        </div>
      </div>

      {/* Main Auth Box */}
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12 items-stretch">
          {/* Left info card */}
          <div className="md:col-span-5 rounded-2xl bg-[#1D4ED8] p-7 text-white flex flex-col justify-between shadow-sm">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
                <Shield className="h-3.5 w-3.5" />
                Tài khoản CLB độc lập
              </div>
              <h1 className="mt-5 text-2xl font-bold leading-snug">
                Hệ thống quản lý CLB &amp; Võ đường K-SPORT
              </h1>
              <p className="mt-3 text-xs leading-relaxed text-blue-100">
                Dành riêng cho Chủ nhiệm CLB và Huấn luyện viên quản lý võ sinh, ca tập, điểm danh, phiếu học phí VietQR và đợt thi lên đai.
              </p>

              <ul className="mt-6 space-y-2.5 text-xs text-blue-50">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-200 mt-0.5" />
                  <span>Dữ liệu võ sinh, lịch tập và học phí của mỗi CLB được bảo mật và quản lý riêng biệt.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-200 mt-0.5" />
                  <span>Tự tạo phiếu học phí cố định tháng &amp; tự dừng nhắc ngay khi đã đóng.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-200 mt-0.5" />
                  <span>Phụ huynh không cần đăng nhập — chỉ cần mở Link phụ huynh riêng.</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 border-t border-white/15 pt-4 text-[11px] text-blue-100 space-y-1">
              <div>Cần hỗ trợ kích hoạt CLB / HLV hoặc gia hạn?</div>
              <div className="font-bold text-white">
                Hotline / Zalo:{' '}
                <a href="tel:0336440523" className="underline">
                  0336 440 523
                </a>{' '}
                •{' '}
                <a
                  href="https://zalo.me/0336440523"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  Chat Zalo ngay
                </a>
              </div>
            </div>
          </div>

          {/* Right login/register form */}
          <div className="md:col-span-7 rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-sm">
            {mode !== 'google_setup' && (
              <div className="mb-5 grid grid-cols-2 rounded-xl bg-[#F1F5F9] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Đăng nhập CLB / HLV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-[#1D4ED8] shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  Đăng ký CLB mới (14 ngày thử)
                </button>
              </div>
            )}

            <h2 className="text-xl font-bold text-[#0F172A]">
              {mode === 'google_setup'
                ? 'Đặt tên CLB / Võ đường của bạn'
                : mode === 'login'
                ? 'Đăng nhập Chủ CLB / HLV'
                : 'Tạo tài khoản CLB / Võ đường'}
            </h2>
            <p className="mt-1 text-xs text-[#64748B]">
              {mode === 'google_setup'
                ? `Xin chào ${fullName || email}! Hãy nhập tên chính thức của CLB / Võ đường để hoàn tất khởi tạo.`
                : mode === 'login'
                ? 'Nhập email và mật khẩu được cấp hoặc đăng nhập nhanh bằng Google.'
                : 'Khởi tạo không gian quản lý riêng cho CLB của bạn chỉ trong 30 giây.'}
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'google_setup' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Tên CLB / Võ đường *
                    </label>
                    <input
                      type="text"
                      autoFocus
                      value={clubName}
                      onChange={(e) => setClubName(e.target.value)}
                      placeholder="VD: Võ đường Hoàng Phúc"
                      className="saas-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Số điện thoại / Zalo
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="09xx xxx xxx"
                        className="saas-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Tỉnh / Thành phố
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="VD: TP. Huế"
                        className="saas-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              {mode === 'register' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Tên CLB / Võ đường *
                      </label>
                      <input
                        type="text"
                        value={clubName}
                        onChange={(e) => setClubName(e.target.value)}
                        placeholder="VD: Võ đường Hoàng Phúc"
                        className="saas-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Họ tên Chủ nhiệm / HLV *
                      </label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        className="saas-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Số điện thoại / Zalo
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="09xx xxx xxx"
                        className="saas-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Tỉnh / Thành phố
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="VD: TP. Huế"
                        className="saas-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              {mode !== 'google_setup' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Email đăng nhập *
                    </label>
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="vd: clb@k-sport.net"
                      className="saas-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      Mật khẩu *
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'login' ? 'Nhập mật khẩu tài khoản CLB' : 'Tối thiểu 6 ký tự'}
                        className="saas-input w-full px-3.5 py-2.5 pr-10 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] py-3 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50 transition-colors"
              >
                {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                {submitting
                  ? 'Đang xử lý...'
                  : mode === 'google_setup'
                  ? 'Hoàn tất & Vào quản lý CLB'
                  : mode === 'login'
                  ? 'Đăng nhập vào CLB'
                  : 'Đăng ký & Dùng thử ngay'}
              </button>

              {mode === 'google_setup' && (
                <button
                  type="button"
                  onClick={() => {
                    setPendingGoogleCredential(null);
                    setMode('login');
                    setError(null);
                  }}
                  className="w-full text-center text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
                >
                  Quay lại đăng nhập khác
                </button>
              )}
            </form>

            {googleClientId && mode !== 'google_setup' && (
              <div className="mt-5">
                <div className="relative flex items-center justify-center my-4">
                  <div className="border-t border-[#E2E8F0] w-full" />
                  <span className="bg-white px-3 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] whitespace-nowrap">
                    Hoặc tiếp tục với Google
                  </span>
                  <div className="border-t border-[#E2E8F0] w-full" />
                </div>
                <div ref={googleBtnRef} className="flex justify-center min-h-[42px]" />
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-[11px] text-[#94A3B8]">
        © 2026 K-SPORT — Cổng dành cho Chủ CLB &amp; Huấn luyện viên.
      </footer>
    </div>
  );
};
