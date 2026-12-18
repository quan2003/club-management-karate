import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Award,
  Megaphone,
  FileText,
  Phone,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useAppState } from '../../context/AppStateContext';
import { CURRENT_MONTH_LABEL } from '../../data/mockData';
import type { BeltColorKey, FeeStatus } from '../../types';
import { BeltBadge, FeeStatusBadge } from '../../components/ui/Badges';
import { VietQRPlaceholder } from '../../components/ui/VietQRPlaceholder';
import { formatVnd, getDayLabel, getInvoiceTotal } from '../../utils/format';

interface PublicParentPayload {
  club: {
    clubName: string;
    phone: string;
    bankBin?: string;
    bankName: string;
    bankAccountNumber: string;
    bankAccountHolder: string;
  };
  student: {
    id: string;
    code: string;
    fullName: string;
    parentLinkSlug: string;
    sessionsThisMonth: number;
    absencesThisMonth: number;
    totalSessionsInBelt: number;
  };
  siblings: { id: string; fullName: string; code: string; parentLinkSlug: string }[];
  classInfo: { name: string; monthlyFixedFee: number; scheduleSummary: string } | null;
  coach: { name: string; rank: string; phone: string } | null;
  currentBelt: {
    id: string;
    name: string;
    colorKey: BeltColorKey;
    minSessionsRequired: number;
  } | null;
  nextBelt: { name: string } | null;
  slots: { id: string; dayOfWeek: number; startTime: string; endTime: string; court: string }[];
  invoice: {
    id: string;
    invoiceCode: string;
    month: string;
    dueDate: string;
    status: FeeStatus;
    paidDate?: string;
    paymentMethod?: string;
    items: { id: string; label: string; category: string; amount: number }[];
    totalAmount: number;
    transferNote: string;
    vietQrUrl: string;
  } | null;
  announcements: { id: string; date: string; title: string; content: string }[];
}

interface ParentLinkContentProps {
  studentId: string;
  onSelectSibling?: (id: string) => void;
  responsive?: boolean;
}

/**
 * Nội dung Link Phụ huynh (390px mobile-first, chữ to dễ đọc cho phụ huynh lớn tuổi).
 * Tải trực tiếp từ API công khai KHÔNG ĐĂNG NHẬP (/api/public/parent/:id) — không gửi token.
 * KHÔNG có nút đăng nhập, KHÔNG mật khẩu, KHÔNG hiển thị thông tin võ sinh khác.
 */
export const ParentLinkContent: React.FC<ParentLinkContentProps> = ({
  studentId,
  onSelectSibling,
  responsive = false,
}) => {
  const {
    students,
    classes,
    coaches,
    beltRanks,
    sessionSlots,
    invoices,
    announcements,
    clubSettings,
    showToast,
  } = useAppState();

  const [publicData, setPublicData] = useState<PublicParentPayload | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/public/parent/${encodeURIComponent(studentId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: PublicParentPayload | null) => {
        if (active && json?.student) setPublicData(json);
      })
      .catch(() => {
        if (active) setPublicData(null);
      });
    return () => {
      active = false;
    };
  }, [studentId, invoices]);

  // Fallback từ state cục bộ nếu API chưa phản hồi kịp
  const fallbackStudent = students.find((s) => s.id === studentId) ?? students[0];
  const fallbackSiblings = students.filter((s) => s.parentId === fallbackStudent.parentId);
  const fallbackClass = classes.find((c) => c.id === fallbackStudent.classId);
  const fallbackCoach = coaches.find((h) => h.id === fallbackClass?.coachId);
  const fallbackBelt = beltRanks.find((b) => b.id === fallbackStudent.beltId);
  const fallbackNextBelt = beltRanks.find((b) => b.order === (fallbackBelt?.order ?? 1) + 1);
  const fallbackSlots = sessionSlots.filter((s) => s.classId === fallbackStudent.classId);
  const fallbackInvoice = invoices.find(
    (i) => i.studentId === fallbackStudent.id && i.month === CURRENT_MONTH_LABEL
  );

  const student = publicData?.student ?? fallbackStudent;
  const club = publicData?.club ?? {
    clubName: clubSettings.clubName,
    phone: clubSettings.phone,
    bankName: clubSettings.bankName,
    bankAccountNumber: clubSettings.bankAccountNumber,
    bankAccountHolder: clubSettings.bankAccountHolder,
  };
  const siblings = publicData?.siblings ?? fallbackSiblings;
  const className = publicData?.classInfo?.name ?? fallbackClass?.name ?? '';
  const coachName = publicData?.coach?.name ?? fallbackCoach?.name ?? 'HLV CLB';
  const currentBelt = publicData?.currentBelt ?? fallbackBelt;
  const nextBeltName = publicData?.nextBelt?.name ?? fallbackNextBelt?.name ?? 'Đẳng tiếp theo';
  const slots = publicData?.slots ?? fallbackSlots;
  const activeAnnouncements = publicData?.announcements ?? announcements;

  const invoice = publicData?.invoice ?? (fallbackInvoice
    ? {
        id: fallbackInvoice.id,
        invoiceCode: fallbackInvoice.invoiceCode,
        month: fallbackInvoice.month,
        dueDate: fallbackInvoice.dueDate,
        status: fallbackInvoice.status,
        paidDate: fallbackInvoice.paidDate,
        paymentMethod: fallbackInvoice.paymentMethod,
        items: fallbackInvoice.items,
        totalAmount: getInvoiceTotal(fallbackInvoice.items),
        transferNote: `HP ${CURRENT_MONTH_LABEL.replace('/', '')} ${fallbackStudent.code}`,
      }
    : null);

  const invoiceTotal = invoice?.totalAmount ?? fallbackClass?.monthlyFixedFee ?? 0;
  const targetSessions = currentBelt?.minSessionsRequired ?? 20;
  const beltProgressPct = Math.min(
    100,
    Math.round((student.totalSessionsInBelt / targetSessions) * 100)
  );

  return (
    <div className="bg-[#F6F8FA] text-[#0F172A] min-h-full pb-8">
      {/* Header CLB thân thiện, chữ to */}
      <div className="bg-[#1D4ED8] px-4 pt-5 pb-7 text-white">
        <div className="flex items-center justify-between gap-2 text-xs text-blue-100">
          <span className="font-semibold">{club.clubName}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px]">
            <Lock className="h-3 w-3" /> Link riêng phụ huynh
          </span>
        </div>

        <h2 className="mt-3 text-xl font-extrabold tracking-tight leading-snug">
          {student.fullName}
        </h2>
        <p className="mt-1 text-sm text-blue-100">
          {className} • Mã: {student.code}
        </p>

        {/* Chuyển đổi nhanh nếu gia đình có anh/chị/em ruột cùng học */}
        {siblings.length > 1 && onSelectSibling && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {siblings.map((sib) => (
              <button
                key={sib.id}
                type="button"
                onClick={() => onSelectSibling(sib.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  sib.id === student.id
                    ? 'bg-white text-[#1D4ED8]'
                    : 'bg-white/20 text-white hover:bg-white/30'
                }`}
              >
                {sib.fullName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main responsive grid (1 col mobile / 2 cols desktop) */}
      <div className={responsive ? "px-4 sm:px-6 -mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start" : "px-4 -mt-4 space-y-4"}>
        <div className={responsive ? "lg:col-span-7 space-y-4" : "space-y-4"}>
        {/* 1. Cấp đai & Thanh tiến trình lên đai */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
              <Award className="h-4 w-4 text-[#1D4ED8]" />
              Tiến trình cấp đai
            </span>
            {currentBelt && (
              <BeltBadge name={currentBelt.name} colorKey={currentBelt.colorKey} />
            )}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span>{currentBelt?.name}</span>
            <span>→ {nextBeltName}</span>
          </div>
          <div className="mt-1.5 h-3 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#1D4ED8]"
              style={{ width: `${beltProgressPct}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#475569]">
            <span>
              Đã tập: <strong className="text-[#0F172A]">{student.totalSessionsInBelt} buổi</strong>
            </span>
            <span>
              Mốc xét thi: <strong>{targetSessions} buổi</strong>
            </span>
          </div>
        </div>

        {/* 3. Lịch ca tập tuần này */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#1D4ED8]" />
            <h3 className="text-base font-bold text-[#0F172A]">Lịch ca tập tuần này</h3>
          </div>
          <div className="space-y-2">
            {slots.map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
              >
                <div>
                  <div className="font-bold text-[#0F172A]">{getDayLabel(slot.dayOfWeek)}</div>
                  <div className="text-xs text-[#64748B]">{slot.court}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-[#1D4ED8] tabular-nums">
                    {slot.startTime} – {slot.endTime}
                  </div>
                  <div className="text-xs text-[#64748B]">{coachName}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Chuyên cần tháng này */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3">
          <h3 className="text-base font-bold text-[#0F172A]">
            Chuyên cần tháng {CURRENT_MONTH_LABEL}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#DCFCE7]/70 border border-[#86EFAC] p-3 text-center">
              <div className="text-2xl font-extrabold text-[#15803D] tabular-nums">
                {student.sessionsThisMonth}
              </div>
              <div className="text-xs font-semibold text-[#166534] mt-0.5">Buổi có mặt</div>
            </div>
            <div className="rounded-xl bg-[#FEF3C7]/70 border border-[#FCD34D] p-3 text-center">
              <div className="text-2xl font-extrabold text-[#B45309] tabular-nums">
                {student.absencesThisMonth}
              </div>
              <div className="text-xs font-semibold text-[#92400E] mt-0.5">Buổi nghỉ</div>
            </div>
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            Ghi chú: Học phí thu cố định hàng tháng theo lớp. Dữ liệu chuyên cần giúp phụ huynh theo dõi con đi tập đều và xét điều kiện thi lên đai.
          </p>
        </div>

        {/* 5. Báo cáo tiến bộ tháng */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-2.5">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#1D4ED8]" />
            <h3 className="text-base font-bold text-[#0F172A]">
              Báo cáo tiến bộ tháng {CURRENT_MONTH_LABEL}
            </h3>
          </div>
          <div className="rounded-xl bg-[#EFF6FF]/60 border border-[#BFDBFE] p-3.5 text-sm text-[#1E3A8A] leading-relaxed">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] mb-1">
              <Sparkles className="h-3.5 w-3.5" /> Nhận xét từ {coachName}
            </div>
            Võ sinh {student.fullName} đi tập chăm chỉ, lễ phép, thực hiện tốt các đòn cơ bản và bài quyền theo cấp đai. Tiếp tục giữ nhịp tập đều để sẵn sàng cho đợt thi lên đai sắp tới.
          </div>
        </div>

        {/* 6. Thông báo mới nhất của CLB */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#1D4ED8]" />
            <h3 className="text-base font-bold text-[#0F172A]">Thông báo mới từ CLB</h3>
          </div>
          <div className="space-y-3">
            {activeAnnouncements.map((a) => (
              <div key={a.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <div className="text-xs font-semibold text-[#64748B]">{a.date}</div>
                <div className="mt-0.5 text-sm font-bold text-[#0F172A]">{a.title}</div>
                <p className="mt-1 text-xs text-[#475569] leading-relaxed">{a.content}</p>
              </div>
            ))}
          </div>
        </div>

        </div>
        <div className={responsive ? "lg:col-span-5 space-y-4" : "space-y-4"}>
        {/* 2. Học phí tháng này + VietQR */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#0F172A]">
              Học phí tháng {invoice?.month ?? CURRENT_MONTH_LABEL}
            </h3>
            {invoice && <FeeStatusBadge status={invoice.status} />}
          </div>

          {invoice && (
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] divide-y divide-[#E2E8F0] text-sm">
              {invoice.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="text-[#334155] text-[13px] leading-snug">{item.label}</span>
                  <span className="font-bold text-[#0F172A] tabular-nums shrink-0">
                    {formatVnd(item.amount)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 px-3.5 py-3 bg-[#EFF6FF]">
                <span className="font-bold text-[#1E3A8A]">Tổng cần đóng</span>
                <span className="text-lg font-extrabold text-[#1D4ED8] tabular-nums">
                  {formatVnd(invoiceTotal)}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-[#475569]">
            <span>Hạn đóng học phí:</span>
            <strong className="text-[#0F172A] tabular-nums">
              {invoice?.dueDate ?? '10/12/2026'}
            </strong>
          </div>

          {invoice?.status === 'paid' ? (
            <div className="rounded-xl border border-[#86EFAC] bg-[#DCFCE7] p-3.5 flex items-center gap-2.5 text-sm font-semibold text-[#15803D]">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div>
                <div>Phụ huynh đã đóng đủ tháng {invoice.month}</div>
                <div className="text-xs font-normal text-[#166534]">
                  Ngày xác nhận: {invoice.paidDate} ({invoice.paymentMethod})
                </div>
              </div>
            </div>
          ) : (
            <VietQRPlaceholder
              compact
              bankBin={club.bankBin}
              bankName={club.bankName}
              accountNumber={club.bankAccountNumber}
              accountHolder={club.bankAccountHolder}
              amount={invoiceTotal}
              transferNote={invoice?.transferNote ?? `HP 1226 ${student.code}`}
              onCopy={(text) => {
                navigator.clipboard?.writeText(text);
                showToast(`Đã sao chép nội dung chuyển khoản: ${text}`, 'info');
              }}
            />
          )}
        </div>

        {/* Liên hệ HLV */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-center space-y-1.5">
          <div className="text-xs text-[#64748B]">Cần trao đổi trực tiếp với HLV?</div>
          <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1D4ED8]">
            <Phone className="h-4 w-4" /> {club.phone} ({coachName})
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};

interface ParentLinkPageProps {
  studentId: string;
  onSelectStudentId: (id: string) => void;
}

export const ParentLinkPage: React.FC<ParentLinkPageProps> = ({
  studentId,
  onSelectStudentId,
}) => {
  return (
    <div className="min-h-screen bg-[#F6F8FA] sm:py-6 sm:px-4 lg:px-8 flex justify-center items-start">
      <div className="w-full max-w-5xl min-h-screen sm:min-h-0 sm:rounded-2xl sm:border sm:border-[#E2E8F0] sm:shadow-sm bg-[#F6F8FA] overflow-hidden">
        <ParentLinkContent
          studentId={studentId}
          onSelectSibling={(sibId) => onSelectStudentId(sibId)}
          responsive
        />
      </div>
    </div>
  );
};
