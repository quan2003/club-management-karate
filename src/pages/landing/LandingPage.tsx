import React, { useState } from 'react';
import {
  Receipt,
  BellRing,
  ClipboardCheck,
  CalendarRange,
  Award,
  Smartphone,
  AlertCircle,
  Clock,
  FileSpreadsheet,
  HelpCircle,
  CheckCircle2,
  ChevronDown,
  ArrowRight,
  MessageCircle,
  Shield,
  Users,
  Layers,
  Mail,
  Phone,
  Menu,
  X,
} from 'lucide-react';
import type { ClubPageId } from '../../types';
import { useAppState } from '../../context/AppStateContext';
import { Modal } from '../../components/ui/Modal';
import { DashboardPage } from '../club/DashboardPage';
import { AttendancePage } from '../club/AttendancePage';
import { ParentLinkContent } from '../parent/ParentLinkPage';

interface LandingPageProps {
  onOpenClubLogin: () => void;
  onOpenAdminLogin: () => void;
  onOpenParentDemo: () => void;
  onOpenPublicClub: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Học phí tính thế nào nếu con nghỉ nhiều buổi?',
    a: 'Hệ thống áp dụng mức học phí cố định theo tháng của từng lớp, không tính theo số buổi đi tập và không cộng/trừ tiền theo buổi vắng. Điểm danh chỉ dùng để theo dõi chuyên cần, báo phụ huynh khi con vắng và xét điều kiện thi lên đai.',
  },
  {
    q: 'Phụ huynh có cần cài app hay nhớ mật khẩu không?',
    a: 'Không cần cài ứng dụng và không cần đăng nhập. Mỗi võ sinh có 1 Link phụ huynh riêng gửi qua Zalo; phụ huynh chỉ cần bấm vào link là xem được ngay lịch ca tập, chuyên cần và phiếu học phí có mã VietQR.',
  },
  {
    q: 'Hệ thống nhắc học phí qua kênh nào?',
    a: 'Hệ thống ưu tiên gửi tin nhắc lịch sự qua Zalo (Zalo OA/ZNS) để tiết kiệm chi phí, và tự động chuyển sang SMS dự phòng nếu số điện thoại phụ huynh chưa sử dụng Zalo. Võ sinh đã đóng phí sẽ được tự động dừng nhắc ngay lập tức.',
  },
  {
    q: 'HLV điểm danh trực tiếp bằng điện thoại tại sân tập được không?',
    a: 'Được. Màn hình điểm danh được thiết kế riêng cho thao tác chạm nhanh 1 tay trên điện thoại 390px: chọn ca tập, chạm Có mặt / Vắng có phép / Vắng không phép, đếm sĩ số theo thời gian thực và hoàn tất chỉ trong chưa đầy 1 phút.',
  },
  {
    q: 'Dữ liệu của các CLB có tách riêng nhau không?',
    a: 'Có. Mỗi CLB là 1 tài khoản độc lập (kiến trúc multi-tenant): danh sách võ sinh, học phí, lịch tập và tài khoản ngân hàng nhận VietQR hoàn toàn tách biệt, các CLB không bao giờ thấy dữ liệu của nhau.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenClubLogin,
  onOpenAdminLogin,
  onOpenParentDemo,
  onOpenPublicClub,
}) => {
  const onOpenClubDemo = (_page?: ClubPageId) => onOpenClubLogin();
  const { submitConsultationLead } = useAppState();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState<'dashboard' | 'attendance' | 'parent'>(
    'dashboard'
  );
  const [openFaqIdx, setOpenFaqIdx] = useState<number>(0);

  // Modal Nhận tư vấn (KHÔNG phải bảng giá, KHÔNG phải đăng ký tập thử)
  const [consultOpen, setConsultOpen] = useState(false);
  const [consultForm, setConsultForm] = useState({
    name: '',
    clubName: '',
    phone: '',
    city: 'Huế / Đà Nẵng',
    studentSize: '40 – 80 võ sinh',
  });

  const trackedRef = React.useRef(false);

  const trackPublicEvent = (area: string, source: string) => {
    fetch('/api/public/traffic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        area,
        source,
        path: window.location.pathname || '/',
      }),
    }).catch(() => {});
  };

  React.useEffect(() => {
    if (trackedRef.current) return;
    trackedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const utm = params.get('utm_source')?.toLowerCase() || '';
    const ref = (document.referrer || '').toLowerCase();
    let source = 'Truy cập trực tiếp';
    if (utm.includes('zalo') || ref.includes('zalo')) source = 'Zalo chia sẻ';
    else if (utm.includes('fb') || utm.includes('facebook') || ref.includes('facebook')) source = 'Facebook';
    else if (utm.includes('google') || ref.includes('google')) source = 'Google Tìm kiếm';
    trackPublicEvent('landing', source);
  }, []);

  const handleConsultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultForm.name.trim() || !consultForm.phone.trim()) return;
    setConsultOpen(false);
    await submitConsultationLead(consultForm);
    setConsultForm({
      name: '',
      clubName: '',
      phone: '',
      city: 'Huế / Đà Nẵng',
      studentSize: '40 – 80 võ sinh',
    });
  };

  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      {/* 1. STICKY HEADER */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-2 shrink-0">
            <img
              src="/ksport-logo.png"
              alt="K-SPORT"
              className="h-9 sm:h-10 w-auto object-contain"
            />
          </a>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <a href="#tinh-nang" className="hover:text-[#1D4ED8] transition-colors">
              Tính năng
            </a>
            <a href="#cach-hoat-dong" className="hover:text-[#1D4ED8] transition-colors">
              Cách hoạt động
            </a>
            <a href="#man-hinh" className="hover:text-[#1D4ED8] transition-colors">
              Màn hình sản phẩm
            </a>
            <a href="#doi-tuong" className="hover:text-[#1D4ED8] transition-colors">
              Đối tượng
            </a>
            <a href="#faq" className="hover:text-[#1D4ED8] transition-colors">
              Câu hỏi thường gặp
            </a>
          </nav>

          <div className="hidden sm:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenClubLogin()}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Đăng nhập CLB
            </button>
            <button
              type="button"
              onClick={() => setConsultOpen(true)}
              className="rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              Nhận tư vấn
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden rounded-lg border border-[#E2E8F0] p-2 text-[#475569]"
            aria-label="Mở menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-3 text-sm">
            <div className="flex flex-col space-y-2 font-medium text-[#334155]">
              <a href="#tinh-nang" onClick={() => setMobileMenuOpen(false)}>Tính năng</a>
              <a href="#cach-hoat-dong" onClick={() => setMobileMenuOpen(false)}>Cách hoạt động</a>
              <a href="#man-hinh" onClick={() => setMobileMenuOpen(false)}>Màn hình sản phẩm</a>
              <a href="#doi-tuong" onClick={() => setMobileMenuOpen(false)}>Đối tượng</a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>Câu hỏi thường gặp</a>
            </div>
            <div className="flex gap-2 pt-2 border-t border-[#F1F5F9]">
              <button
                type="button"
                onClick={() => onOpenClubDemo('dashboard')}
                className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-xs font-semibold"
              >
                Xem demo
              </button>
              <button
                type="button"
                onClick={() => setConsultOpen(true)}
                className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-xs font-semibold text-white"
              >
                Nhận tư vấn
              </button>
            </div>
          </div>
        )}
      </header>

      {/* 2. HERO SECTION */}
      <section id="top" className="bg-[#F6F8FA] border-b border-[#E2E8F0] pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              <Shield className="h-3.5 w-3.5" /> Dành riêng cho CLB Karate & Võ thuật tại Việt Nam
            </span>
            <h1 className="mt-5 text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight text-[#0F172A] leading-[1.15]">
              Ngừng ghi sổ giấy và nhắn tay từng phụ huynh để thu học phí CLB
            </h1>
            <p className="mt-4 text-base text-[#475569] leading-relaxed max-w-2xl mx-auto">
              Đầu tháng hệ thống tự tạo phiếu học phí cố định cho từng võ sinh, tự động nhắc phụ huynh chưa đóng qua Zalo/SMS và gửi 1 Link phụ huynh không cần đăng nhập để xem lịch tập lẫn số tiền cần đóng.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onOpenClubDemo('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#1E40AF]"
              >
                Xem demo trực tiếp
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setConsultOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-6 py-3 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                <MessageCircle className="h-4 w-4 text-[#1D4ED8]" />
                Nhận tư vấn qua Zalo
              </button>
            </div>
          </div>

          {/* Browser Mockup Frame hiển thị CHÍNH giao diện Dashboard Phần 2 */}
          <div className="mt-12 rounded-2xl border border-[#CBD5E1] bg-white shadow-xl overflow-hidden">
            {/* Browser chrome bar */}
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              </div>
              <div className="rounded-md border border-[#E2E8F0] bg-white px-4 py-1 text-[11px] font-mono text-[#64748B]">
                app.k-sport.vn/tong-quan — CLB Karate [Mẫu]
              </div>
              <button
                type="button"
                onClick={() => onOpenClubDemo('dashboard')}
                className="text-[11px] font-semibold text-[#1D4ED8] hover:underline"
              >
                Mở toàn màn hình →
              </button>
            </div>

            {/* Live embedded Dashboard (cropped neatly with interactive preview) */}
            <div className="bg-[#F6F8FA] p-4 sm:p-6 max-h-[540px] overflow-y-auto">
              <DashboardPage
                compactPreview
                onNavigate={(page) => onOpenClubDemo(page)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. DẢI TIN CẬY (SOCIAL PROOF TRUNG THỰC — KHÔNG BỊA SỐ LIỆU / ĐÁNH GIÁ) */}
      <section className="border-b border-[#E2E8F0] bg-white py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Đang triển khai thí điểm tại các CLB Karate khu vực Huế – Đà Nẵng
          </p>
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[1, 2, 3, 4, 5].map((num) => (
              <div
                key={num}
                className="flex h-14 items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#94A3B8]"
              >
                Logo CLB #{num}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. KHỐI "NỖI ĐAU" — 4 THẺ */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Thực trạng tại nhiều CLB võ thuật
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
              4 việc ngốn nhiều thời gian nhất của Chủ nhiệm CLB & HLV
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: AlertCircle,
                title: 'Thu học phí sót hoặc thu trễ',
                desc: 'Ghi tay vào sổ thu chi khiến cuối tháng khó đối chiếu ai đã chuyển khoản, ai còn nợ học phí hay phí thi lên đai.',
              },
              {
                icon: Clock,
                title: 'Nhắc phí thủ công tốn thời gian',
                desc: 'Đầu tháng HLV phải mở Zalo nhắn riêng từng phụ huynh, vừa mất công vừa ngại nhắc đi nhắc lại.',
              },
              {
                icon: FileSpreadsheet,
                title: 'Điểm danh & lịch tập rời rạc',
                desc: 'Sổ điểm danh giấy và file Excel nằm nhiều nơi; tới kỳ thi lên đai lại mất cả buổi ngồi cộng số buổi tập từng võ sinh.',
              },
              {
                icon: HelpCircle,
                title: 'Phụ huynh không nắm rõ lịch & phí',
                desc: 'Phụ huynh hay nhắn hỏi giờ ca tập tuần này, số tiền cần đóng, số tài khoản ngân hàng và tình hình đi tập của con.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="saas-card p-5 space-y-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#DC2626]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0F172A]">{item.title}</h3>
                  <p className="text-xs text-[#475569] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. KHỐI TÍNH NĂNG — LƯỚI 6 THẺ */}
      <section id="tinh-nang" className="py-16 lg:py-20 bg-[#F6F8FA] border-y border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Tính năng trọng tâm
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
              Đúng những gì CLB Karate cần — gọn gàng, không rườm rà
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Receipt,
                title: 'Tự tạo phiếu học phí đầu tháng',
                desc: 'Tạo hàng loạt phiếu học phí cố định theo mức phí từng lớp chỉ với 1 bấm. Tách riêng dòng khoản phụ (phí thi lên đai, võ phục, giải đấu) kèm mã VietQR.',
              },
              {
                icon: BellRing,
                title: 'Tự nhắc phụ huynh chưa đóng qua Zalo/SMS',
                desc: 'Cấu hình sẵn lịch nhắc ngày 1, 5, 10, 15 qua Zalo (dự phòng SMS). Quy tắc cứng: võ sinh vừa đóng xong là hệ thống tự dừng nhắc ngay.',
              },
              {
                icon: ClipboardCheck,
                title: 'Điểm danh nhanh theo ca tập',
                desc: 'HLV chạm nhanh trên điện thoại tại sân tập: Có mặt / Vắng có phép / Vắng không phép, tự báo phụ huynh khi vắng và lưu chuyên cần xét thi đai.',
              },
              {
                icon: CalendarRange,
                title: 'Lịch ca tập trực quan, cảnh báo trùng lịch/sân',
                desc: 'Xem toàn bộ ca tập trong tuần theo lưới Thứ × Khung giờ. Hệ thống tự cảnh báo đỏ khi xếp trùng giờ, trùng sân tập hoặc trùng HLV.',
              },
              {
                icon: Award,
                title: 'Quản lý cấp đai và đợt thi lên đai',
                desc: 'Cấu hình hệ cấp đai theo môn võ. Tự động lọc danh sách võ sinh đủ/chưa đủ số buổi dự thi và cộng lệ phí thi vào phiếu học phí tháng.',
              },
              {
                icon: Smartphone,
                title: 'Link phụ huynh không cần đăng nhập',
                desc: 'Phụ huynh mở 1 link riêng trên điện thoại (chữ to dễ đọc) để xem lịch ca tập, chuyên cần, tiến trình đai và quét mã VietQR đóng học phí.',
              },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="saas-card p-6 space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#0F172A]">{f.title}</h3>
                  <p className="text-xs text-[#475569] leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. KHỐI "CÁCH HOẠT ĐỘNG" — 3 BƯỚC */}
      <section id="cach-hoat-dong" className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Quy trình vận hành đơn giản
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
              Chỉ 3 bước để CLB chạy gọn gàng mỗi tháng
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: 'Bước 01',
                title: 'Tạo CLB và danh sách võ sinh',
                desc: 'Thiết lập các lớp theo cấp đai, mức học phí cố định hàng tháng, tài khoản ngân hàng nhận VietQR và nhập danh sách võ sinh cùng SĐT phụ huynh.',
              },
              {
                step: 'Bước 02',
                title: 'Xếp ca tập, điểm danh hằng ngày',
                desc: 'Xếp lịch ca tập trên lưới tuần chống trùng sân/HLV. Mỗi buổi tập, HLV mở điện thoại điểm danh nhanh để theo dõi chuyên cần và báo phụ huynh khi con vắng.',
              },
              {
                step: 'Bước 03',
                title: 'Đầu tháng tự ra phiếu & tự nhắc phí',
                desc: 'Ngày 01 hệ thống tự phát hành phiếu học phí kèm Link phụ huynh & VietQR. Ai chưa đóng sẽ được tự động nhắc nhẹ nhàng qua Zalo/SMS; đóng xong dừng nhắc ngay.',
              },
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 space-y-3"
              >
                <span className="inline-flex rounded-full bg-[#1D4ED8] px-3 py-1 text-xs font-bold text-white">
                  {s.step}
                </span>
                <h3 className="text-base font-bold text-[#0F172A]">{s.title}</h3>
                <p className="text-xs text-[#475569] leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. KHỐI MÀN HÌNH SẢN PHẨM (3 TAB GIAO DIỆN THẬT ĐÃ DỰNG) */}
      <section id="man-hinh" className="py-16 lg:py-20 bg-[#F6F8FA] border-y border-[#E2E8F0]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                Màn hình sản phẩm thực tế
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
                Trải nghiệm trực tiếp 3 màn hình quan trọng nhất
              </h2>
            </div>

            <div className="inline-flex rounded-xl border border-[#CBD5E1] bg-white p-1 self-start">
              {(
                [
                  ['dashboard', 'Dashboard quản lý'],
                  ['attendance', 'Điểm danh trên điện thoại'],
                  ['parent', 'Link phụ huynh'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreviewTab(id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    previewTab === id
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8">
            {previewTab === 'dashboard' && (
              <div className="rounded-2xl border border-[#CBD5E1] bg-white shadow-lg overflow-hidden">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    Giao diện Web App cho Chủ nhiệm CLB (Desktop 1440px / 1280px)
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenClubDemo('dashboard')}
                    className="font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Dùng thử đầy đủ 10 màn hình →
                  </button>
                </div>
                <div className="p-5 bg-[#F6F8FA] max-h-[560px] overflow-y-auto">
                  <DashboardPage
                    compactPreview
                    onNavigate={(p) => onOpenClubDemo(p)}
                  />
                </div>
              </div>
            )}

            {previewTab === 'attendance' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <h3 className="text-xl font-bold text-[#0F172A]">
                    Điểm danh chạm nhanh trên điện thoại ngay tại sân tập
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    HLV chọn đúng ca tập chiều/tối, chạm 1 lần cho từng võ sinh và thấy ngay sĩ số thực tế. Hệ thống tự gửi thông báo Zalo cho phụ huynh khi võ sinh vắng không phép.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenClubDemo('attendance')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    Mở màn hình Điểm danh đầy đủ <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                <div className="lg:col-span-7 flex justify-center">
                  <div className="w-full max-w-[390px] rounded-[34px] border-[8px] border-[#0F172A] bg-[#F6F8FA] shadow-2xl overflow-hidden">
                    <div className="bg-[#0F172A] px-5 py-2 text-[11px] font-semibold text-white flex justify-between">
                      <span>17:35</span>
                      <span>Điểm danh ca tập</span>
                      <span>5G</span>
                    </div>
                    <div className="p-3 max-h-[580px] overflow-y-auto">
                      <AttendancePage compactMobile />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {previewTab === 'parent' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-5 space-y-4">
                  <h3 className="text-xl font-bold text-[#0F172A]">
                    Link phụ huynh — Mở là xem, không cần tài khoản hay mật khẩu
                  </h3>
                  <p className="text-sm text-[#475569] leading-relaxed">
                    Thiết kế chữ to rõ ràng cho cả ông bà, cha mẹ lớn tuổi: xem lịch ca tập tuần này, tiến trình lên đai, chuyên cần tháng và quét mã VietQR đóng học phí ngay trên điện thoại.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenParentDemo}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    Trải nghiệm Link phụ huynh đầy đủ <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
                <div className="lg:col-span-7 flex justify-center">
                  <div className="w-full max-w-[390px] rounded-[34px] border-[8px] border-[#0F172A] bg-white shadow-2xl overflow-hidden">
                    <div className="bg-[#1D4ED8] px-5 py-2 text-[11px] font-semibold text-white flex justify-between">
                      <span>19:15</span>
                      <span>Link phụ huynh</span>
                      <span>5G</span>
                    </div>
                    <div className="max-h-[580px] overflow-y-auto">
                      <ParentLinkContent studentId="vs-01" />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 8. KHỐI DÀNH RIÊNG CHO KARATE / CLB VÕ THUẬT */}
      <section id="doi-tuong" className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Thiết kế chuyên biệt cho võ thuật
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
              Không phải phần mềm trung tâm ngoại ngữ hay phòng gym gắn nhãn lại
            </h2>
            <p className="mt-2.5 text-sm text-[#475569]">
              Mọi thuật ngữ và quy trình được xây dựng đúng theo cách vận hành thực tế của CLB Karate và các lớp võ thuật năng khiếu tại Việt Nam.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                icon: Award,
                title: 'Hệ cấp đai cấu hình linh hoạt theo từng môn võ',
                desc: 'Mặc định sẵn hệ đai Karate (Trắng, Vàng, Xanh lá, Xanh dương, Nâu, Đen) kèm số buổi tối thiểu mỗi cấp — dễ dàng thêm/sửa cho Taekwondo, Vovinam hoặc Võ cổ truyền.',
              },
              {
                icon: Receipt,
                title: 'Đợt thi lên đai tự xét chuyên cần & tự sinh phí thi',
                desc: 'Hệ thống tự lọc võ sinh đủ buổi tập để dự thi lên đai và cộng lệ phí thi thành dòng riêng trên phiếu học phí tháng đó.',
              },
              {
                icon: Layers,
                title: 'Quản lý danh sách võ sinh theo lớp cấp đai',
                desc: 'Mỗi lớp gắn với cấp đai, HLV đứng lớp, khung giờ chiều tối (17:30–19:00, 19:00–20:30) và 1 mức học phí cố định hàng tháng.',
              },
              {
                icon: Users,
                title: 'Anh/chị/em ruột chung 1 tài khoản phụ huynh',
                desc: 'Gia đình có 2–3 con cùng tập Karate chỉ cần 1 số điện thoại phụ huynh, chuyển qua lại giữa các con dễ dàng ngay trên Link phụ huynh.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="saas-card p-6 flex items-start gap-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#0F172A]">{item.title}</h3>
                    <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. FAQ — ĐÚNG 5 CÂU THEO BRIEF */}
      <section id="faq" className="py-16 lg:py-20 bg-[#F6F8FA] border-t border-[#E2E8F0]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Giải đáp nhanh
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A]">
              Câu hỏi thường gặp
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(open ? -1 : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {open && (
                    <div className="border-t border-[#F1F5F9] px-5 py-4 text-xs text-[#475569] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 10. KHỐI CTA CUỐI TRANG (KHÔNG GIÁ TIỀN, KHÔNG ĐẾM NGƯỢC, KHÔNG ĐĂNG KÝ TẬP THỬ) */}
      <section className="bg-[#0F172A] py-16 text-white">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Sẵn sàng đưa CLB Karate của thầy/cô lên quy trình gọn gàng?
          </h2>
          <p className="mt-3 text-sm text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Trải nghiệm trực tiếp bản demo có sẵn 60 võ sinh mẫu hoặc nhắn Zalo để đội ngũ hỗ trợ cài đặt và hướng dẫn triển khai cho CLB của bạn.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onOpenClubDemo('dashboard')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-6 py-3 text-sm font-semibold text-white hover:bg-[#1E40AF]"
            >
              Xem demo trực tiếp
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setConsultOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-700"
            >
              <MessageCircle className="h-4 w-4" />
              Nhận tư vấn qua Zalo
            </button>
          </div>
        </div>
      </section>

      {/* FOOTER ĐẦY ĐỦ */}
      <footer className="bg-white border-t border-[#E2E8F0] pt-12 pb-8 text-xs text-[#475569]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-[#E2E8F0]">
            <div className="md:col-span-2 space-y-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/ksport-logo.png"
                  alt="K-SPORT"
                  className="h-9 w-auto object-contain"
                />
              </div>
              <p className="max-w-md leading-relaxed text-[#64748B]">
                Phần mềm quản lý chuyên biệt cho CLB võ thuật và lớp năng khiếu tại Việt Nam:
                tự tạo phiếu học phí cố định hàng tháng, tự nhắc phụ huynh qua Zalo/SMS, điểm danh nhanh và Link phụ huynh không cần đăng nhập.
              </p>
            </div>

            <div>
              <h4 className="font-bold text-[#0F172A] mb-3">Liên kết nhanh & Cổng truy cập</h4>
              <ul className="space-y-2">
                <li><a href="#tinh-nang" className="hover:text-[#1D4ED8]">Tính năng sản phẩm</a></li>
                <li><a href="#man-hinh" className="hover:text-[#1D4ED8]">Màn hình sản phẩm</a></li>
                <li>
                  <button type="button" onClick={onOpenClubLogin} className="hover:text-[#1D4ED8] font-medium">
                    Đăng nhập Chủ CLB / HLV (/login)
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenParentDemo} className="hover:text-[#1D4ED8]">
                    Xem mẫu Link phụ huynh (/ph/karate-mau-01)
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onOpenPublicClub} className="hover:text-[#1D4ED8]">
                    Trang công khai CLB mẫu (/clb/karate-mau)
                  </button>
                </li>
                <li className="pt-1 border-t border-[#F1F5F9]">
                  <button type="button" onClick={onOpenAdminLogin} className="text-[#64748B] hover:text-[#0F172A]">
                    Cổng Quản trị nền tảng (/admin/login)
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-[#0F172A] mb-3">Liên hệ tư vấn & Cấp tài khoản</h4>
              <ul className="space-y-2 text-[#64748B]">
                <li>
                  <a
                    href="tel:0336440523"
                    onClick={() => trackPublicEvent('contact_call', 'Footer Gọi 0336440523')}
                    className="flex items-center gap-2 font-semibold text-[#0F172A] hover:text-[#1D4ED8]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#1D4ED8]" /> 0336 440 523 (Gọi trực tiếp)
                  </a>
                </li>
                <li>
                  <a
                    href="https://zalo.me/0336440523"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackPublicEvent('contact_zalo', 'Footer Zalo 0336440523')}
                    className="flex items-center gap-2 font-semibold text-[#1D4ED8] hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[#1D4ED8]" /> zalo.me/0336440523 (Chat Zalo)
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-[#1D4ED8]" /> Hỗ trợ triển khai 24/7 cho CLB & HLV
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
            <span>© 2026 K-SPORT. Bản quyền thuộc về đội ngũ phát triển.</span>
            <span>Hotline / Zalo hỗ trợ chính thức: 0336 440 523</span>
          </div>
        </div>
      </footer>

      {/* Nút liên hệ nhanh Gọi / Zalo 0336 440 523 (ghi nhận lượt bấm vào thống kê Admin) */}
      <div className="fixed bottom-4 right-4 z-40 flex flex-col gap-2">
        <a
          href="https://zalo.me/0336440523"
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackPublicEvent('contact_zalo', 'Nút nổi Zalo 0336440523')}
          className="inline-flex items-center gap-2 rounded-full bg-[#0068FF] px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#0055D4] transition-colors"
        >
          <MessageCircle className="h-4 w-4" />
          Zalo 0336 440 523
        </a>
        <a
          href="tel:0336440523"
          onClick={() => trackPublicEvent('contact_call', 'Nút nổi Gọi 0336440523')}
          className="inline-flex items-center gap-2 rounded-full bg-[#15803D] px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#166534] transition-colors"
        >
          <Phone className="h-4 w-4" />
          Gọi 0336 440 523
        </a>
      </div>

      {/* Modal Nhận tư vấn qua Zalo */}
      <Modal
        open={consultOpen}
        onClose={() => setConsultOpen(false)}
        title="Nhận tư vấn & Cấp tài khoản CLB / HLV"
        subtitle="Gửi thông tin bên dưới hoặc nhắn trực tiếp Zalo / gọi Hotline 0336 440 523."
        footer={
          <>
            <button
              type="button"
              onClick={() => setConsultOpen(false)}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#334155]"
            >
              Đóng
            </button>
            <button
              type="submit"
              form="consult-form"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
            >
              <CheckCircle2 className="h-4 w-4" />
              Gửi yêu cầu tư vấn
            </button>
          </>
        }
      >
        <form id="consult-form" onSubmit={handleConsultSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#334155] mb-1">
              Họ tên Chủ nhiệm CLB / HLV *
            </label>
            <input
              type="text"
              required
              value={consultForm.name}
              onChange={(e) => setConsultForm({ ...consultForm, name: e.target.value })}
              placeholder="VD: HLV Nguyễn Văn Hùng"
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Tên CLB</label>
            <input
              type="text"
              value={consultForm.clubName}
              onChange={(e) => setConsultForm({ ...consultForm, clubName: e.target.value })}
              placeholder="VD: CLB Karate TP. Huế"
              className="saas-input w-full px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Số điện thoại / Zalo *
              </label>
              <input
                type="text"
                required
                value={consultForm.phone}
                onChange={(e) => setConsultForm({ ...consultForm, phone: e.target.value })}
                placeholder="0905 xxx xxx"
                className="saas-input w-full px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-1">
                Quy mô võ sinh hiện tại
              </label>
              <select
                value={consultForm.studentSize}
                onChange={(e) =>
                  setConsultForm({ ...consultForm, studentSize: e.target.value })
                }
                className="saas-input w-full px-3 py-2"
              >
                <option value="Dưới 40 võ sinh">Dưới 40 võ sinh</option>
                <option value="40 – 80 võ sinh">40 – 80 võ sinh</option>
                <option value="80 – 150 võ sinh">80 – 150 võ sinh</option>
                <option value="Trên 150 võ sinh">Trên 150 võ sinh</option>
              </select>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
