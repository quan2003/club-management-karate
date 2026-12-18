import React, { useCallback, useEffect, useState } from 'react';
import type { ClubPageId } from './types';
import { AppStateProvider, useAppState } from './context/AppStateContext';
import { ToastContainer } from './components/ui/ToastContainer';
import { LandingPage } from './pages/landing/LandingPage';
import { ClubLoginPage } from './pages/auth/ClubLoginPage';
import { AdminLoginPage } from './pages/auth/AdminLoginPage';
import { ClubAppContainer } from './pages/club/ClubAppContainer';
import { AdminAppContainer } from './pages/admin/AdminAppContainer';
import { ParentLinkPage } from './pages/parent/ParentLinkPage';
import { PublicClubStandalonePage } from './pages/public/PublicClubStandalonePage';
import { ParentRegistrationPage } from './pages/public/ParentRegistrationPage';
import { CoachRegistrationPage } from './pages/public/CoachRegistrationPage';

/**
 * Router tách biệt hoàn toàn các cổng bằng URL thật:
 * - `/`               : Website thương mại (công khai)
 * - `/login`          : Đăng nhập dành riêng cho Chủ CLB / HLV
 * - `/app`            : Web App Quản lý CLB (BẮT BUỘC đăng nhập tài khoản CLB)
 * - `/admin/login`    : Đăng nhập dành riêng cho Quản trị viên nền tảng
 * - `/admin`          : Trang Admin Nền tảng (BẮT BUỘC đăng nhập platform_admin)
 * - `/ph/:slug`       : Link Phụ huynh di động 390px (công khai, KHÔNG đăng nhập)
 * - `/clb/:slug`      : Trang công khai của CLB (công khai, KHÔNG đăng nhập)
 */
const AppRouter: React.FC = () => {
  const { authChecked, clubUser, adminUser, logoutClub, logoutAdmin } = useAppState();
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [clubPage, setClubPage] = useState<ClubPageId>('dashboard');

  const navigate = useCallback((nextPath: string, replace = false) => {
    if (replace) {
      window.history.replaceState({}, '', nextPath);
    } else {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Route Guards tự động chuyển hướng đúng cổng đăng nhập khi chưa xác thực
  useEffect(() => {
    if (!authChecked) return;

    if (pathname === '/') {
      navigate(clubUser ? '/app' : '/login', true);
      return;
    }
    if ((pathname === '/app' || pathname.startsWith('/app/')) && !clubUser) {
      navigate('/login', true);
      return;
    }
    if (pathname === '/login' && clubUser) {
      navigate('/app', true);
      return;
    }
    if ((pathname === '/admin' || pathname.startsWith('/admin/')) && pathname !== '/admin/login' && !adminUser) {
      navigate('/admin/login', true);
      return;
    }
    if (pathname === '/admin/login' && adminUser) {
      navigate('/admin', true);
    }
  }, [authChecked, pathname, clubUser, adminUser, navigate]);

  const isProtectedRoute =
    pathname === '/app' ||
    pathname.startsWith('/app/') ||
    pathname === '/admin' ||
    (pathname.startsWith('/admin/') && pathname !== '/admin/login');

  if (!authChecked && isProtectedRoute) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] flex items-center justify-center text-xs font-medium text-[#64748B]">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  // 1. Cổng đăng nhập Chủ CLB / HLV
  if (pathname === '/login') {
    return (
      <>
        <ClubLoginPage
          onSuccess={() => navigate('/app', true)}
          onBackHome={() => { const mainClubIntroUrl = (import.meta as { env?: Record<string, string> }).env?.VITE_MAIN_SITE_URL || 'https://k-sport.net/club-management'; window.location.href = mainClubIntroUrl; }}
        />
        <ToastContainer />
      </>
    );
  }

  // 2. Web App Quản lý CLB (chỉ dành cho User CLB đã đăng nhập)
  if (pathname === '/app' || pathname.startsWith('/app/')) {
    if (!clubUser) {
      return (
        <>
          <ClubLoginPage
            onSuccess={() => navigate('/app', true)}
            onBackHome={() => { const mainClubIntroUrl = (import.meta as { env?: Record<string, string> }).env?.VITE_MAIN_SITE_URL || 'https://k-sport.net/club-management'; window.location.href = mainClubIntroUrl; }}
          />
          <ToastContainer />
        </>
      );
    }
    return (
      <>
        <ClubAppContainer
          activePage={clubPage}
          onSelectPage={(p) => {
            setClubPage(p);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenParentLink={(studentIdOrSlug) => {
            window.open(`/ph/${encodeURIComponent(studentIdOrSlug)}`, '_blank', 'noopener');
          }}
          onLogout={() => {
            logoutClub();
            navigate('/login', true);
          }}
        />
        <ToastContainer />
      </>
    );
  }

  // 3. Cổng đăng nhập riêng cho Admin Nền tảng
  if (pathname === '/admin/login') {
    return (
      <>
        <AdminLoginPage
          onSuccess={() => navigate('/admin', true)}
          onBackHome={() => { const mainClubIntroUrl = (import.meta as { env?: Record<string, string> }).env?.VITE_MAIN_SITE_URL || 'https://k-sport.net/club-management'; window.location.href = mainClubIntroUrl; }}
        />
        <ToastContainer />
      </>
    );
  }

  // 4. Trang Admin Nền tảng (chỉ dành cho platform_admin đã đăng nhập)
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!adminUser) {
      return (
        <>
          <AdminLoginPage
            onSuccess={() => navigate('/admin', true)}
            onBackHome={() => { const mainClubIntroUrl = (import.meta as { env?: Record<string, string> }).env?.VITE_MAIN_SITE_URL || 'https://k-sport.net/club-management'; window.location.href = mainClubIntroUrl; }}
          />
          <ToastContainer />
        </>
      );
    }
    return (
      <>
        <AdminAppContainer
          onLogout={() => {
            logoutAdmin();
            navigate('/admin/login', true);
          }}
        />
        <ToastContainer />
      </>
    );
  }

  // 5. Link Phụ huynh (công khai, mobile-first, KHÔNG đăng nhập)
  if (pathname.startsWith('/ph/')) {
    const slug = decodeURIComponent(pathname.slice(4).split('/')[0] || 'vs-01');
    return (
      <>
        <ParentLinkPage
          studentId={slug}
          onSelectStudentId={(nextId) => navigate(`/ph/${encodeURIComponent(nextId)}`)}
        />
        <ToastContainer />
      </>
    );
  }

  // 6. Trang công khai CLB (công khai, KHÔNG đăng nhập)
  if (pathname.startsWith('/clb/')) {
    const slug = decodeURIComponent(pathname.slice(5).split('/')[0] || 'karate-mau');
    return (
      <>
        <PublicClubStandalonePage slug={slug} onBackHome={() => { const mainClubIntroUrl = (import.meta as { env?: Record<string, string> }).env?.VITE_MAIN_SITE_URL || 'https://k-sport.net/club-management'; window.location.href = mainClubIntroUrl; }} />
        <ToastContainer />
      </>
    );
  }

  // 6B. Form phụ huynh đăng ký luyện tập + ảnh thẻ 3x4 (công khai, KHÔNG đăng nhập)
  if (pathname.startsWith('/dang-ky/')) {
    const slug = decodeURIComponent(pathname.slice(9).split('/')[0] || 'karate-mau');
    return (
      <>
        <ParentRegistrationPage clubSlug={slug} onBackHome={() => { const mainClubIntroUrl = (import.meta as { env?: Record<string, string> }).env?.VITE_MAIN_SITE_URL || 'https://k-sport.net/club-management'; window.location.href = mainClubIntroUrl; }} />
        <ToastContainer />
      </>
    );
  }

  // 6C. Form đăng ký Huấn luyện viên mới (công khai, KHÔNG đăng nhập)
  if (pathname.startsWith('/dang-ky-hlv/')) {
    const slug = decodeURIComponent(pathname.slice(13).split('/')[0] || 'karate-mau');
    return (
      <>
        <CoachRegistrationPage clubSlug={slug} onBackHome={() => { const mainClubIntroUrl = (import.meta as { env?: Record<string, string> }).env?.VITE_MAIN_SITE_URL || 'https://k-sport.net/club-management'; window.location.href = mainClubIntroUrl; }} />
        <ToastContainer />
      </>
    );
  }

  // 7. Mặc định: Website thương mại (`/`)
  return (
    <>
      <LandingPage
        onOpenClubLogin={() => navigate(clubUser ? '/app' : '/login')}
        onOpenAdminLogin={() => navigate(adminUser ? '/admin' : '/admin/login')}
        onOpenParentDemo={() => navigate('/ph/karate-mau-01')}
        onOpenPublicClub={() => navigate('/clb/karate-mau')}
      />
      <ToastContainer />
    </>
  );
};

export const App: React.FC = () => (
  <AppStateProvider>
    <AppRouter />
  </AppStateProvider>
);

export default App;
