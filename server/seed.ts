import crypto from 'node:crypto';
import { db, withTransaction } from './db';
import {
  INITIAL_ADMIN_AUDIT_LOGS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ATTENDANCE_RECORDS,
  INITIAL_BELT_EXAMS,
  INITIAL_BELT_RANKS,
  INITIAL_CLASSES,
  INITIAL_CLUB_ACCOUNTS,
  INITIAL_CLUB_SETTINGS,
  INITIAL_COACHES,
  INITIAL_INVOICES,
  INITIAL_REMINDER_LOGS,
  INITIAL_REMINDER_MILESTONES,
  INITIAL_SESSION_SLOTS,
  INITIAL_STUDENTS,
  TODAY_DATE_STR,
} from '../src/data/mockData';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(12).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

export async function seedDatabaseIfEmpty(): Promise<void> {
  const row = (await db.get('SELECT COUNT(*) as cnt FROM clubs')) as { cnt: number };
  if (row.cnt > 0) return;

  console.log('[DB] Đang khởi tạo dữ liệu mẫu SQLite lần đầu (60 võ sinh + 5 CLB multi-tenant)...');

  await withTransaction(async (db) => {
    // 1. Seed 5 tài khoản CLB (multi-tenant)
    const insertClub = `
      INSERT INTO clubs (
        id, slug, club_name, tagline, owner_name, owner_phone, city, address, email, zalo_link,
        bank_bin, bank_name, bank_account_number, bank_account_holder, transfer_template,
        reminder_template, absence_notice_template, created_at, expires_at, status, features_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const slugMap: Record<string, string> = {
      'acc-1': 'karate-mau',
      'acc-2': 'karate-phu-xuan',
      'acc-3': 'karate-hai-chau',
      'acc-4': 'karate-son-tra',
      'acc-5': 'vo-co-truyen-thanh-khe',
    };

    for (const acc of INITIAL_CLUB_ACCOUNTS) {
      const isPrimary = acc.id === 'acc-1';
      (await db.run(insertClub, [acc.id, slugMap[acc.id] ?? acc.id, acc.clubName, isPrimary
          ? INITIAL_CLUB_SETTINGS.tagline
          : `Câu lạc bộ võ thuật tại ${acc.city} — Dữ liệu mẫu`, acc.ownerName, acc.ownerPhone, acc.city, isPrimary ? INITIAL_CLUB_SETTINGS.address : `Địa chỉ mẫu, ${acc.city}`, isPrimary ? INITIAL_CLUB_SETTINGS.email : `lienhe@${slugMap[acc.id] ?? acc.id}.vn`, isPrimary ? INITIAL_CLUB_SETTINGS.zaloLink : `zalo.me/${slugMap[acc.id] ?? acc.id}`, '970436', INITIAL_CLUB_SETTINGS.bankName, isPrimary ? INITIAL_CLUB_SETTINGS.bankAccountNumber : '0161001998877', isPrimary
          ? INITIAL_CLUB_SETTINGS.bankAccountHolder
          : acc.ownerName.toUpperCase(), INITIAL_CLUB_SETTINGS.transferTemplate, INITIAL_CLUB_SETTINGS.reminderTemplate, INITIAL_CLUB_SETTINGS.absenceNoticeTemplate, acc.createdAt, acc.expiresAt, acc.status, JSON.stringify(acc.features)]));
    }

    // 2. Seed Users (Admin nền tảng + 2 Chủ nhiệm CLB để test Multi-tenant isolation thật)
    const insertUser = `
      INSERT INTO users (id, email, password_hash, full_name, role, club_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    (await db.run(insertUser, ['usr-admin-1', 'admin@platform.vn', hashPassword('Admin@123'), 'Admin Vận hành 01', 'platform_admin', null, TODAY_DATE_STR]));
    (await db.run(insertUser, ['usr-club-1', 'hung@clbkarate-mau.vn', hashPassword('Club@123'), 'HLV Nguyễn Văn Hùng', 'club_owner', 'acc-1', TODAY_DATE_STR]));
    (await db.run(insertUser, ['usr-club-2', 'bao@phuxuan-karate.vn', hashPassword('Club@123'), 'HLV Lê Đình Bảo', 'club_owner', 'acc-2', TODAY_DATE_STR]));
    (await db.run(insertUser, ['usr-coach-1', 'tuan.hlv@clbkarate-mau.vn', hashPassword('Coach@123'), 'HLV Trần Minh Tuấn', 'coach', 'acc-1', TODAY_DATE_STR]));

    // 3. Seed dữ liệu đầy đủ cho acc-1 (CLB Karate [Mẫu] — 60 võ sinh)
    const insertBelt = `
      INSERT INTO belt_ranks (id, club_id, name, color_key, sort_order, min_sessions_required)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    for (const b of INITIAL_BELT_RANKS) {
      (await db.run(insertBelt, [b.id, 'acc-1', b.name, b.colorKey, b.order, b.minSessionsRequired]));
      // Cũng tạo hệ đai riêng cho acc-2
      (await db.run(insertBelt, [`px-${b.id}`, 'acc-2', b.name, b.colorKey, b.order, b.minSessionsRequired]));
    }

    const insertCoach = `
      INSERT INTO coaches (id, club_id, name, rank, phone, role)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    for (const c of INITIAL_COACHES) {
      (await db.run(insertCoach, [c.id, 'acc-1', c.name, c.rank, c.phone, c.role]));
    }
    (await db.run(insertCoach, ['hlv-px-1', 'acc-2', 'HLV Lê Đình Bảo', 'Đai Đen 3 Đẳng', '0914 221 908', 'Chủ nhiệm CLB Karate Phú Xuân [Mẫu]']));

    const insertClass = `
      INSERT INTO classes (id, club_id, name, belt_range, coach_id, monthly_fixed_fee, schedule_summary, court, max_capacity)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    for (const cls of INITIAL_CLASSES) {
      (await db.run(insertClass, [cls.id, 'acc-1', cls.name, cls.beltRange, cls.coachId, cls.monthlyFixedFee, cls.scheduleSummary, cls.court, cls.maxCapacity]));
    }
    (await db.run(insertClass, ['cls-px-1', 'acc-2', 'Lớp Thiếu nhi Phú Xuân (Đai Trắng – Vàng)', 'Đai Trắng – Đai Vàng', 'hlv-px-1', 420000, 'Thứ 2, 4, 6 • 17:30 – 19:00', 'Sân Phú Xuân 1', 25]));

    const insertSlot = `
      INSERT INTO session_slots (id, club_id, class_id, day_of_week, start_time, end_time, court, coach_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    for (const s of INITIAL_SESSION_SLOTS) {
      (await db.run(insertSlot, [s.id, 'acc-1', s.classId, s.dayOfWeek, s.startTime, s.endTime, s.court, s.coachId]));
    }
    (await db.run(insertSlot, ['slot-px-1', 'acc-2', 'cls-px-1', 2, '17:30', '19:00', 'Sân Phú Xuân 1', 'hlv-px-1']));
    (await db.run(insertSlot, ['slot-px-2', 'acc-2', 'cls-px-1', 4, '17:30', '19:00', 'Sân Phú Xuân 1', 'hlv-px-1']));
    (await db.run(insertSlot, ['slot-px-3', 'acc-2', 'cls-px-1', 6, '17:30', '19:00', 'Sân Phú Xuân 1', 'hlv-px-1']));

    const insertStudent = `
      INSERT INTO students (
        id, club_id, code, full_name, birth_year, birth_date, gender, belt_id, class_id,
        parent_id, parent_name, parent_phone, medical_note, authorized_pickup, fee_status,
        sessions_this_month, absences_this_month, consecutive_absences, total_sessions_in_belt, parent_link_slug
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    for (const st of INITIAL_STUDENTS) {
      (await db.run(insertStudent, [st.id, 'acc-1', st.code, st.fullName, st.birthYear, st.birthDate, st.gender, st.beltId, st.classId, st.parentId, st.parentName, st.parentPhone, st.medicalNote, st.authorizedPickup, st.feeStatus, st.sessionsThisMonth, st.absencesThisMonth, st.consecutiveAbsences, st.totalSessionsInBelt, st.parentLinkSlug]));
    }
    // 3 võ sinh mẫu riêng cho CLB Phú Xuân (acc-2) để chứng minh tách biệt multi-tenant thật
    const pxStudents = [
      ['px-vs-01', 'PX2601', 'Lê Minh Khôi', 2016, '10/03/2016', 'Nam', 'px-belt-yellow', 'Anh Lê Quốc Toàn', '0905 711 201', 'paid'],
      ['px-vs-02', 'PX2602', 'Nguyễn Thảo Nhi', 2017, '22/07/2017', 'Nữ', 'px-belt-white', 'Chị Nguyễn Thị Lan', '0914 822 302', 'unpaid'],
      ['px-vs-03', 'PX2603', 'Trần Gia Lộc', 2015, '05/11/2015', 'Nam', 'px-belt-yellow', 'Anh Trần Văn Hải', '0935 933 403', 'overdue'],
    ] as const;
    for (const [id, code, name, yr, dob, g, beltId, pName, pPhone, fStatus] of pxStudents) {
      (await db.run(insertStudent, [id, 'acc-2', code, name, yr, dob, g, beltId, 'cls-px-1', `ph-${id}`, pName, pPhone, 'Bình thường', `${pName} (Phụ huynh)`, fStatus, 9, 1, 0, 19, `phuxuan-${id}`]));
    }

    const insertInv = `
      INSERT INTO tuition_invoices (id, club_id, invoice_code, month, student_id, class_id, due_date, status, paid_date, payment_method, reminder_stopped)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const insertLine = `
      INSERT INTO invoice_line_items (id, invoice_id, label, category, amount)
      VALUES (?, ?, ?, ?, ?)
    `;
    for (const inv of INITIAL_INVOICES) {
      (await db.run(insertInv, [inv.id, 'acc-1', inv.invoiceCode, inv.month, inv.studentId, inv.classId, inv.dueDate, inv.status, inv.paidDate ?? null, inv.paymentMethod ?? null, inv.reminderStopped ? 1 : 0]));
      for (const item of inv.items) {
        (await db.run(insertLine, [item.id, inv.id, item.label, item.category, item.amount]));
      }
    }
    for (const [id, , , , , , , , , fStatus] of pxStudents) {
      const invId = `inv-${id}`;
      (await db.run(insertInv, [invId, 'acc-2', `HP1226-${id.toUpperCase()}`, '12/2026', id, 'cls-px-1', '10/12/2026', fStatus, fStatus === 'paid' ? '01/12/2026' : null, fStatus === 'paid' ? 'Chuyển khoản VietQR' : null, fStatus === 'paid' ? 1 : 0]));
      (await db.run(insertLine, [`item-${invId}`, invId, 'Học phí cố định tháng 12/2026 (Lớp Thiếu nhi Phú Xuân)', 'fixed_tuition', 420000]));
    }

    const insertAttRec = `
      INSERT INTO attendance_records (id, club_id, date, class_id, session_time, coach_id, completed)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    const insertAttEntry = `
      INSERT INTO attendance_entries (record_id, student_id, status)
      VALUES (?, ?, ?)
    `;
    for (const rec of INITIAL_ATTENDANCE_RECORDS) {
      (await db.run(insertAttRec, [rec.id, 'acc-1', rec.date, rec.classId, rec.sessionTime, rec.coachId, rec.completed ? 1 : 0]));
      for (const [stId, status] of Object.entries(rec.entries)) {
        (await db.run(insertAttEntry, [rec.id, stId, status]));
      }
    }

    const insertMilestone = `
      INSERT INTO reminder_milestones (id, club_id, day_of_month, title, description, channel, enabled)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    for (const m of INITIAL_REMINDER_MILESTONES) {
      (await db.run(insertMilestone, [m.id, 'acc-1', m.dayOfMonth, m.title, m.description, m.channel, m.enabled ? 1 : 0]));
      (await db.run(insertMilestone, [`px-${m.id}`, 'acc-2', m.dayOfMonth, m.title, m.description, m.channel, m.enabled ? 1 : 0]));
    }

    const insertLog = `
      INSERT INTO reminder_logs (id, club_id, timestamp, student_id, student_name, parent_phone, channel, status, cost_vnd, note, provider_mode)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    for (const log of INITIAL_REMINDER_LOGS) {
      (await db.run(insertLog, [log.id, 'acc-1', log.timestamp, log.studentId, log.studentName, log.parentPhone, log.channel, log.status, log.costVnd, log.note, 'SANDBOX']));
    }

    const insertExam = `
      INSERT INTO belt_exams (id, club_id, title, exam_date, target_belt_ids_json, target_belt_label, exam_fee, min_sessions_required, status, location)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    for (const ex of INITIAL_BELT_EXAMS) {
      (await db.run(insertExam, [ex.id, 'acc-1', ex.title, ex.examDate, JSON.stringify(ex.targetBeltIds), ex.targetBeltLabel, ex.examFee, ex.minSessionsRequired, ex.status, ex.location]));
    }

    const insertAnn = `
      INSERT INTO announcements (id, club_id, date, title, content)
      VALUES (?, ?, ?, ?, ?)
    `;
    for (const a of INITIAL_ANNOUNCEMENTS) {
      (await db.run(insertAnn, [a.id, 'acc-1', a.date, a.title, a.content]));
    }
    (await db.run(insertAnn, ['ann-px-1', 'acc-2', TODAY_DATE_STR, 'Thông báo lịch tập tháng 12 — CLB Phú Xuân', 'Các võ sinh đi tập đúng giờ 17:30 các ngày Thứ 2, 4, 6.']));

    // Seed system_config
    const insertCfg = 'INSERT INTO system_config (key, value) VALUES (?, ?)';
    const defaultSysCfg: Record<string, string> = {
      zaloOaId: process.env.ZALO_OA_ID || 'OA-KARATE-PLATFORM-SANDBOX',
      zaloZnsTemplateId: process.env.ZALO_ZNS_TEMPLATE_ID || 'ZNS_HOCPHI_V2',
      smsBrandname: process.env.SMS_BRANDNAME || 'QLCLBVOTHUAT',
      smsProvider: 'VNPT / Viettel Brandname SMS (Dự phòng)',
      vietqrGateway: 'VietQR Napas 247 + Bank Webhook đối soát tự động',
      defaultReminderTemplate: INITIAL_CLUB_SETTINGS.reminderTemplate,
    };
    for (const [k, v] of Object.entries(defaultSysCfg)) {
      (await db.run(insertCfg, [k, v]));
    }

    // Seed audit logs
    const insertAudit = `
      INSERT INTO admin_audit_logs (id, timestamp, actor, action, target_club, detail)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    for (const a of INITIAL_ADMIN_AUDIT_LOGS) {
      (await db.run(insertAudit, [a.id, a.timestamp, a.actor, a.action, a.targetClub, a.detail]));
    }

    // Seed 1 consultation lead mẫu
    (await db.run(`
      INSERT INTO consultation_leads (id, created_at, contact_name, club_name, phone, city, student_size, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, ['lead-1', '02/12/2026 09:15', 'HLV Đỗ Văn Kiên', 'CLB Karate Hương Trà [Mẫu]', '0905 441 778', 'TP. Huế', '40 – 80 võ sinh', 'Mới']));
console.log('[DB] Khởi tạo SQLite hoàn tất.');
  
});
}


export async function ensureProductionBootstrap(): Promise<void> {
  const adminCount = (await db.get("SELECT COUNT(*) as cnt FROM users WHERE role = 'platform_admin'")) as { cnt: number };

  if (adminCount.cnt === 0) {
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@k-sport.net').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'KsportAdmin@2026';
    const today = new Intl.DateTimeFormat('vi-VN').format(new Date());
    (await db.run(`
      INSERT INTO users (id, email, password_hash, full_name, role, club_id, coach_id, created_at)
      VALUES (?, ?, ?, ?, 'platform_admin', NULL, NULL, ?)
    `, ['usr-admin-prod', adminEmail, hashPassword(adminPassword), 'Quản trị viên K-SPORT', today]));
    console.log(`[DB] Đã khởi tạo tài khoản Platform Admin mặc định: ${adminEmail}`);
  }
}
