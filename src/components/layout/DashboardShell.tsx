import React, { useState } from 'react';
import {
  Bell,
  Menu,
  Search,
  X,
  ChevronRight,
  LogOut,
  KeyRound,
  ChevronDown,
  type LucideIcon,
} from 'lucide-react';
import { Modal } from '../ui/Modal';

export interface NavItemConfig {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: string | number;
  group?: string;
}

interface DashboardShellProps {
  brandTitle: string;
  brandSubtitle: string;
  brandAccentClass?: string;
  navItems: NavItemConfig[];
  activeId: string;
  onSelect: (id: string) => void;
  pageTitle: string;
  pageSubtitle?: string;
  userName: string;
  userEmail?: string;
  userRole: string;
  onLogout?: () => void;
  onChangePassword?: (currentPassword: string, newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  searchPlaceholder?: string;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  topbarAction?: React.ReactNode;
  sidebarFooter?: React.ReactNode;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  brandTitle,
  brandSubtitle,
  brandAccentClass = 'bg-[#1D4ED8]',
  navItems,
  activeId,
  onSelect,
  pageTitle,
  pageSubtitle,
  userName,
  userEmail,
  userRole,
  onLogout,
  onChangePassword,
  searchPlaceholder = 'Tìm kiếm võ sinh, lớp, phiếu học phí...',
  searchQuery = '',
  onSearchChange,
  topbarAction,
  sidebarFooter,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  // Change password modal state
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSubmitting, setPwdSubmitting] = useState(false);

  const groupedNav = navItems.reduce<Record<string, NavItemConfig[]>>((acc, item) => {
    const key = item.group ?? 'CHÍNH';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (newPwd.length < 6) {
      setPwdError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    if (!onChangePassword) return;
    setPwdSubmitting(true);
    const res = await onChangePassword(curPwd, newPwd);
    setPwdSubmitting(false);
    if (res.ok) {
      setPwdModalOpen(false);
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } else {
      setPwdError(res.error || 'Đổi mật khẩu thất bại.');
    }
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between gap-2 border-b border-[#E2E8F0] px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E2E8F0] p-0.5">
            <img
              src="/ksport-icon.png"
              alt="K-SPORT"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-[#0F172A] leading-tight">
              {brandTitle}
            </div>
            <div className="truncate text-[11px] font-medium text-[#64748B]">
              {brandSubtitle}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {Object.entries(groupedNav).map(([groupName, items]) => (
          <div key={groupName}>
            <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
              {groupName}
            </div>
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(item.id);
                        setMobileOpen(false);
                      }}
                      className={`group flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                          : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive
                              ? 'text-[#1D4ED8]'
                              : 'text-[#64748B] group-hover:text-[#0F172A]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge !== 0 && (
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            isActive
                              ? 'bg-[#1D4ED8] text-white'
                              : 'bg-[#F1F5F9] text-[#475569]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {sidebarFooter && (
        <div className="border-t border-[#E2E8F0] p-3.5">{sidebarFooter}</div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F8FA]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 border-r border-[#E2E8F0] bg-white sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[264px] max-w-[85vw] h-full shadow-2xl">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white px-4 lg:px-7">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-[#E2E8F0] p-2 text-[#475569] hover:bg-[#F8FAFC]"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#64748B]">
                <span className="truncate">{brandTitle}</span>
                <ChevronRight className="h-3 w-3 shrink-0" />
                <span className="font-medium text-[#0F172A] truncate">{pageTitle}</span>
              </div>
              <h1 className="text-base font-bold text-[#0F172A] truncate leading-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {onSearchChange && (
              <div className="hidden md:flex relative items-center w-64 xl:w-72">
                <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#94A3B8]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="saas-input w-full pl-9 pr-3 py-1.5 text-xs"
                />
              </div>
            )}

            {topbarAction}

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]"
                aria-label="Thông báo"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#DC2626] ring-2 ring-white" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#E2E8F0] bg-white shadow-xl p-3 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-[#F1F5F9]">
                    <span className="text-xs font-bold text-[#0F172A]">Thông báo hệ thống</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-[#1D4ED8] hover:underline"
                    >
                      Đóng
                    </button>
                  </div>
                  <div className="mt-2 space-y-2 text-xs">
                    <div className="rounded-lg bg-[#EFF6FF] p-2.5 border border-[#BFDBFE]">
                      <div className="font-semibold text-[#1E40AF]">Hệ thống đang kết nối SQLite</div>
                      <p className="mt-0.5 text-[#1E3A8A]">
                        Mọi thay đổi dữ liệu và lịch sử thanh toán đều được lưu bền vững.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown with Change Password & Logout */}
            <div className="relative pl-2 border-l border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-[#F8FAFC] transition-colors text-left"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1E293B] text-xs font-bold text-white shrink-0">
                  {userName
                    .split(' ')
                    .slice(-2)
                    .map((p) => p[0])
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-semibold text-[#0F172A]">{userName}</div>
                  <div className="text-[11px] text-[#64748B]">{userRole}</div>
                </div>
                <ChevronDown className="hidden sm:block h-3.5 w-3.5 text-[#64748B]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[#E2E8F0] bg-white shadow-xl py-2 z-40 text-xs">
                  <div className="px-3.5 py-2 border-b border-[#F1F5F9]">
                    <div className="font-bold text-[#0F172A] truncate">{userName}</div>
                    {userEmail && (
                      <div className="text-[11px] text-[#64748B] truncate">{userEmail}</div>
                    )}
                    <div className="mt-1 inline-block rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                      {userRole}
                    </div>
                  </div>

                  {onChangePassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setPwdError(null);
                        setPwdModalOpen(true);
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[#334155] hover:bg-[#F8FAFC]"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-[#64748B]" />
                      Đổi mật khẩu
                    </button>
                  )}

                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onLogout();
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Đăng xuất
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Scrollable Page Content */}
        <main className="flex-1 p-3 sm:p-5 lg:p-7 max-w-[1440px] w-full mx-auto">
          {pageSubtitle && (
            <p className="mb-4 text-xs text-[#64748B]">{pageSubtitle}</p>
          )}
          {children}
        </main>
      </div>

      {/* Change Password Modal */}
      <Modal
        open={pwdModalOpen}
        onClose={() => setPwdModalOpen(false)}
        title="Đổi mật khẩu tài khoản"
        subtitle={userEmail ? `Tài khoản: ${userEmail}` : undefined}
        maxWidthClass="max-w-md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setPwdModalOpen(false)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="change-pwd-form"
              disabled={pwdSubmitting}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {pwdSubmitting ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
            </button>
          </>
        }
      >
        <form id="change-pwd-form" onSubmit={handlePasswordSubmit} className="space-y-3.5 text-xs">
          {pwdError && (
            <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-2.5 text-[#991B1B]">
              {pwdError}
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
            <label className="block font-semibold text-[#334155] mb-1">Mật khẩu mới (tối thiểu 6 ký tự) *</label>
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
