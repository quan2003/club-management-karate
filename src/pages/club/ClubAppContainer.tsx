import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  CalendarRange,
  ClipboardCheck,
  Receipt,
  BellRing,
  Award,
  BarChart3,
  Globe,
  Settings,
  Smartphone,
} from 'lucide-react';
import type { ClubPageId } from '../../types';
import { useAppState } from '../../context/AppStateContext';
import { CURRENT_MONTH_LABEL } from '../../data/mockData';
import { DashboardShell, type NavItemConfig } from '../../components/layout/DashboardShell';
import { DashboardPage } from './DashboardPage';
import { StudentsPage } from './StudentsPage';
import { CoachesPage } from './CoachesPage';
import { ClassesSchedulePage } from './ClassesSchedulePage';
import { AttendancePage } from './AttendancePage';
import { TuitionPage } from './TuitionPage';
import { RemindersPage } from './RemindersPage';
import { BeltExamsPage } from './BeltExamsPage';
import { ReportsPage } from './ReportsPage';
import { ClubPublicPage } from './ClubPublicPage';
import { ClubSettingsPage } from './ClubSettingsPage';
import { CoachAttendanceShell } from './CoachAttendanceShell';

interface ClubAppContainerProps {
  activePage: ClubPageId;
  onSelectPage: (page: ClubPageId) => void;
  onOpenParentLink: (studentId: string) => void;
  onLogout: () => void;
}

export const ClubAppContainer: React.FC<ClubAppContainerProps> = ({
  activePage,
  onSelectPage,
  onOpenParentLink,
  onLogout,
}) => {
  const { students, coaches, invoices, registrations, coachRegistrations, clubSettings, clubUser, changePassword } = useAppState();
  const [globalSearch, setGlobalSearch] = useState('');

  // PHÂN QUYỀN NGHIÊM NGẶT: Tài khoản HLV (role === 'coach') CHỈ vào thẳng cổng HLV
  if (clubUser?.role === 'coach') {
    return <CoachAttendanceShell onLogout={onLogout} />;
  }

  const pendingRegCount = registrations.filter((r) => r.status === 'pending').length;
  const pendingCoachRegCount = coachRegistrations.filter((r) => r.status === 'pending').length;
  const unpaidCount = invoices.filter(
    (i) => i.month === CURRENT_MONTH_LABEL && i.status !== 'paid'
  ).length;

  const navItems: NavItemConfig[] = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, group: 'QUẢN LÝ CHÍNH' },
    {
      id: 'students',
      label: 'Võ sinh',
      icon: Users,
      badge: pendingRegCount > 0 ? `+${pendingRegCount} đơn` : students.length,
      group: 'QUẢN LÝ CHÍNH',
    },
    {
      id: 'coaches',
      label: 'Huấn luyện viên',
      icon: UserCheck,
      badge: pendingCoachRegCount > 0 ? `+${pendingCoachRegCount} đơn` : coaches.length,
      group: 'QUẢN LÝ CHÍNH',
    },
    { id: 'classes', label: 'Lớp và Ca tập', icon: CalendarRange, group: 'QUẢN LÝ CHÍNH' },
    { id: 'attendance', label: 'Điểm danh', icon: ClipboardCheck, group: 'QUẢN LÝ CHÍNH' },
    { id: 'tuition', label: 'Học phí', icon: Receipt, badge: unpaidCount, group: 'HỌC PHÍ & THÔNG BÁO' },
    { id: 'reminders', label: 'Nhắc phí tự động', icon: BellRing, group: 'HỌC PHÍ & THÔNG BÁO' },
    { id: 'belt-exams', label: 'Thi lên đai', icon: Award, group: 'CHUYÊN MÔN & BÁO CÁO' },
    { id: 'reports', label: 'Báo cáo', icon: BarChart3, group: 'CHUYÊN MÔN & BÁO CÁO' },
    { id: 'public-page', label: 'Trang công khai CLB', icon: Globe, group: 'THIẾT LẬP' },
    { id: 'settings', label: 'Cài đặt CLB', icon: Settings, group: 'THIẾT LẬP' },
  ];

  const pageMeta: Record<ClubPageId, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Tổng quan CLB',
      subtitle: 'Tình hình võ sinh, chuyên cần hôm nay và tiến độ thu học phí cố định tháng hiện tại.',
    },
    students: {
      title: 'Danh sách võ sinh',
      subtitle: 'Quản lý hồ sơ võ sinh, ảnh thẻ 3×4, đơn đăng ký mới và trạng thái học phí.',
    },
    coaches: {
      title: 'Đội ngũ Huấn luyện viên',
      subtitle: 'Quản lý hồ sơ HLV, duyệt đơn đăng ký HLV mới và phân công giảng dạy.',
    },
    classes: {
      title: 'Lớp và Ca tập',
      subtitle: 'Quản lý các lớp theo cấp đai, mức học phí cố định tháng và lịch tuần chống trùng sân/HLV.',
    },
    attendance: {
      title: 'Điểm danh theo ca tập',
      subtitle: 'Chạm nhanh trên điện thoại hoặc máy tính. Chỉ phục vụ chuyên cần, báo phụ huynh và xét thi lên đai.',
    },
    tuition: {
      title: 'Phiếu học phí theo tháng',
      subtitle: 'Học phí cố định theo tháng của lớp + các khoản thu phụ tách dòng riêng + mã VietQR.',
    },
    reminders: {
      title: 'Nhắc học phí',
      subtitle: '',
    },
    'belt-exams': {
      title: 'Đợt thi lên đai',
      subtitle: 'Xét điều kiện chuyên cần tự động và cộng lệ phí thi vào phiếu học phí tháng.',
    },
    reports: {
      title: 'Báo cáo & Thống kê',
      subtitle: 'Doanh thu học phí theo tháng, tỉ lệ chuyên cần từng lớp, nợ phí và mẫu báo cáo gửi phụ huynh.',
    },
    'public-page': {
      title: 'Trang công khai của CLB',
      subtitle: 'Bản xem trước trang giới thiệu lịch tập và học phí dành cho phụ huynh bên ngoài.',
    },
    settings: {
      title: 'Cài đặt CLB',
      subtitle: 'Thông tin CLB, cấu hình hệ cấp đai theo môn, tài khoản ngân hàng VietQR và mẫu tin nhắn.',
    },
  };

  return (
    <DashboardShell
      brandTitle={clubSettings.clubName}
      brandSubtitle="K-SPORT • Quản lý CLB"
      navItems={navItems}
      activeId={activePage}
      onSelect={(id) => onSelectPage(id as ClubPageId)}
      pageTitle={pageMeta[activePage].title}
      pageSubtitle={pageMeta[activePage].subtitle}
      userName={clubUser?.fullName || 'Chủ nhiệm CLB'}
      userEmail={clubUser?.email}
      userRole="Chủ nhiệm CLB"
      onLogout={onLogout}
      onChangePassword={(cur, next) => changePassword('club', cur, next)}
      searchQuery={globalSearch}
      onSearchChange={(q) => {
        setGlobalSearch(q);
        if (q.trim() && activePage !== 'students') {
          onSelectPage('students');
        }
      }}
      sidebarFooter={
        <button
          type="button"
          onClick={() => onOpenParentLink(students[0]?.parentLinkSlug || students[0]?.id || 'vs-01')}
          className="flex w-full items-center gap-2.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3 text-left hover:bg-[#DBEAFE] transition-colors"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#1E3A8A] truncate">
              Xem Link phụ huynh
            </div>
            <div className="text-[10px] text-[#3B82F6] truncate">
              Khung di động 390px
            </div>
          </div>
        </button>
      }
    >
      {activePage === 'dashboard' && <DashboardPage onNavigate={onSelectPage} />}
      {activePage === 'students' && (
        <StudentsPage
          globalSearch={globalSearch}
          onOpenParentLink={onOpenParentLink}
        />
      )}
      {activePage === 'coaches' && <CoachesPage />}
      {activePage === 'classes' && <ClassesSchedulePage />}
      {activePage === 'attendance' && <AttendancePage />}
      {activePage === 'tuition' && <TuitionPage />}
      {activePage === 'reminders' && <RemindersPage />}
      {activePage === 'belt-exams' && <BeltExamsPage />}
      {activePage === 'reports' && <ReportsPage />}
      {activePage === 'public-page' && <ClubPublicPage />}
      {activePage === 'settings' && <ClubSettingsPage />}
    </DashboardShell>
  );
};
