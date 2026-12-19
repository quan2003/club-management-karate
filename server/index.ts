import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { db, initSchema, withTransaction } from './db';
import { ensureProductionBootstrap, hashPassword, seedDatabaseIfEmpty, verifyPassword } from './seed';
import {
  requireAdmin,
  requireAuth,
  requireClubAccess,
  requireClubOwner,
  signAuthToken,
  type AuthedRequest,
} from './services/authService';
import {
  getMessagingStatus,
  runBatchReminderSweep,
  sendAbsenceNotifications,
  sendTuitionReminder,
} from './services/messagingService';
import {
  buildVietQrImageUrl,
  processBankTransferWebhook,
} from './services/vietqrService';
import {
  ADMIN_TRAFFIC_CHART_DATA,
  ADMIN_TRAFFIC_SOURCES,
  CURRENT_MONTH_LABEL,
  INITIAL_BELT_RANKS,
  INITIAL_REMINDER_MILESTONES,
} from '../src/data/mockData';

// Nạp biến môi trường từ .env nếu tồn tại (không cần thêm package dotenv)
function loadEnvFile(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

async function bootstrapDatabase() {
  await initSchema();
  if (process.env.SEED_DEMO === 'true') {
    await seedDatabaseIfEmpty();
  } else {
    await ensureProductionBootstrap();
  }

// Đảm bảo dữ liệu mẫu có 2 HLV thuê riêng biệt (gắn đúng coach_id -> lớp dạy riêng) trên DB hiện có
{
  const hasClub1 = (await db.get("SELECT id FROM clubs WHERE id = 'acc-1'"));
  if (hasClub1) {
    // 1. HLV Trần Minh Tuấn (hlv-2): Lớp Căn bản (cls-1) & Lớp Trung cấp 1 (cls-2)
    const coach1 = (await db.get("SELECT id FROM users WHERE LOWER(email) = 'tuan.hlv@clbkarate-mau.vn'"));
    if (!coach1) {
      (await db.run(`
        INSERT INTO users (id, email, password_hash, full_name, role, club_id, coach_id, created_at)
        VALUES ('usr-coach-1', 'tuan.hlv@clbkarate-mau.vn', ?, 'HLV Trần Minh Tuấn', 'coach', 'acc-1', 'hlv-2', '03/12/2026')
      `, [hashPassword('Coach@123')]));
    } else {
      (await db.run("UPDATE users SET coach_id = 'hlv-2' WHERE LOWER(email) = 'tuan.hlv@clbkarate-mau.vn' AND (coach_id IS NULL OR coach_id = '')"));
    }

    // 2. HLV Phạm Quốc Bảo (hlv-3): phụ trách riêng Lớp Trung cấp 2 (cls-3) T2-T4-T6 19:00-20:30
    const hasCoachProfile3 = (await db.get("SELECT id FROM coaches WHERE id = 'hlv-3'"));
    if (!hasCoachProfile3) {
      (await db.run(`
        INSERT INTO coaches (id, club_id, name, rank, phone, role)
        VALUES ('hlv-3', 'acc-1', 'HLV Phạm Quốc Bảo', 'Đai Đen 3 Đẳng', '0935 772 410', 'HLV Phụ trách lớp Trung cấp 2')
      `));
      (await db.run("UPDATE classes SET coach_id = 'hlv-3' WHERE id = 'cls-3' AND club_id = 'acc-1'"));
      (await db.run("UPDATE session_slots SET coach_id = 'hlv-3' WHERE class_id = 'cls-3' AND club_id = 'acc-1'"));
      (await db.run("UPDATE attendance_records SET coach_id = 'hlv-3' WHERE class_id = 'cls-3' AND club_id = 'acc-1'"));
    }

    const coach2 = (await db.get("SELECT id FROM users WHERE LOWER(email) = 'bao.hlv@clbkarate-mau.vn'"));
    if (!coach2) {
      (await db.run(`
        INSERT INTO users (id, email, password_hash, full_name, role, club_id, coach_id, created_at)
        VALUES ('usr-coach-2', 'bao.hlv@clbkarate-mau.vn', ?, 'HLV Phạm Quốc Bảo', 'coach', 'acc-1', 'hlv-3', '03/12/2026')
      `, [hashPassword('Coach@123')]));
    }
  }

  // Tự đồng bộ danh sách thí sinh ban đầu cho các đợt thi lên đai chưa có bản ghi trong belt_exam_candidates
  const existingExams = (await db.all('SELECT id, club_id, target_belt_ids_json, min_sessions_required FROM belt_exams')) as {
      id: string;
      club_id: string;
      target_belt_ids_json: string;
      min_sessions_required: number;
    }[];

  for (const ex of existingExams) {
    const cnt = (await db.get('SELECT COUNT(*) as cnt FROM belt_exam_candidates WHERE exam_id = ?', [ex.id])) as { cnt: number };
    if (cnt.cnt > 0) continue;

    const targetBelts = new Set<string>(JSON.parse(ex.target_belt_ids_json));
    const clubBelts = (await db.all('SELECT id, sort_order FROM belt_ranks WHERE club_id = ? ORDER BY sort_order ASC', [ex.club_id])) as { id: string; sort_order: number }[];
    const matchingStudents = (await db.all('SELECT id, belt_id, total_sessions_in_belt FROM students WHERE club_id = ?', [ex.club_id])) as { id: string; belt_id: string; total_sessions_in_belt: number }[];

    const insCand = `
      INSERT OR IGNORE INTO belt_exam_candidates (
        id, exam_id, club_id, student_id, current_belt_id, target_belt_id, eligibility, exam_result, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', '')
    `;
    for (const st of matchingStudents) {
      if (!targetBelts.has(st.belt_id)) continue;
      const curIdx = clubBelts.findIndex((b) => b.id === st.belt_id);
      const nextBeltId = clubBelts[curIdx + 1]?.id ?? st.belt_id;
      const eligibility =
        st.total_sessions_in_belt >= ex.min_sessions_required ? 'eligible' : 'ineligible';
      (await db.run(insCand, [`cand-${ex.id}-${st.id}`, ex.id, ex.club_id, st.id, st.belt_id, nextBeltId, eligibility]));
    }
  }

  // Đảm bảo các cột gói dịch vụ CLB tồn tại trên DB cũ
  await db.exec(`
    ALTER TABLE clubs ADD COLUMN IF NOT EXISTS package_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE clubs ADD COLUMN IF NOT EXISTS package_name TEXT NOT NULL DEFAULT '';
    ALTER TABLE clubs ADD COLUMN IF NOT EXISTS max_students INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE clubs ADD COLUMN IF NOT EXISTS billing_cycle TEXT NOT NULL DEFAULT 'year';
    ALTER TABLE clubs ADD COLUMN IF NOT EXISTS package_price INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE platform_payments ADD COLUMN IF NOT EXISTS package_id TEXT NOT NULL DEFAULT '';
    ALTER TABLE platform_payments ADD COLUMN IF NOT EXISTS package_name TEXT NOT NULL DEFAULT '';
    ALTER TABLE platform_payments ADD COLUMN IF NOT EXISTS billing_cycle TEXT NOT NULL DEFAULT '';
  `);

  // Đảm bảo cấu hình hệ thống mặc định có Hotline 0336440523 và bảng gói dịch vụ CLB
  const upsertCfg = `
    INSERT OR IGNORE INTO system_config (key, value) VALUES (?, ?)
  `;
  (await db.run(upsertCfg, ['supportHotline', '0336440523']));
  (await db.run(upsertCfg, ['supportZalo', 'https://zalo.me/0336440523']));
  (await db.run(upsertCfg, ['defaultCoachMonthlyFee', '150000']));
  (await db.run(upsertCfg, ['defaultClubMonthlyFee', '300000']));
  (await db.run(upsertCfg, ['clubPackages', JSON.stringify([
    { id: 'pkg-lam-quen', name: 'Làm quen', maxStudents: 50, priceK: 499, billingCycle: 'year' },
    { id: 'pkg-khoi-dong', name: 'Khởi động', maxStudents: 100, priceK: 999, billingCycle: 'year' },
    { id: 'pkg-tang-toc', name: 'Tăng tốc', maxStudents: 200, priceK: 1999, billingCycle: 'year' },
    { id: 'pkg-but-pha', name: 'Bứt phá', maxStudents: 300, priceK: 2490, billingCycle: 'year' },
    { id: 'pkg-chuyen-nghiep', name: 'Chuyên nghiệp', maxStudents: 500, priceK: 2999, billingCycle: 'year' },
  ])]));

  // Seed dữ liệu doanh thu nền tảng ban đầu (nếu bảng platform_payments đang trống)
  const payCount = (await db.get('SELECT COUNT(*) as cnt FROM platform_payments')) as { cnt: number };
  if (payCount.cnt === 0) {
    const insPay = `
      INSERT INTO platform_payments (
        id, paid_at, billing_month, target_type, target_id, target_name,
        club_id, club_name, action_type, months, unit_price, amount,
        payment_method, note, recorded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const seedPays: [string, string, string, string, string, string, string | null, string, string, number, number, number, string, string][] = [
      ['pay-seed-1', '05/09/2026 09:15', '09/2026', 'club', 'acc-1', 'CLB Karate [Mẫu]', 'acc-1', 'CLB Karate [Mẫu]', 'renewal', 3, 300000, 900000, 'Chuyển khoản', 'Gia hạn 3 tháng CLB'],
      ['pay-seed-2', '12/10/2026 14:20', '10/2026', 'club', 'acc-2', 'CLB Karate Phú Xuân [Mẫu]', 'acc-2', 'CLB Karate Phú Xuân [Mẫu]', 'new_account', 3, 300000, 900000, 'Chuyển khoản', 'Cấp tài khoản mới 3 tháng'],
      ['pay-seed-3', '02/11/2026 10:05', '11/2026', 'coach', 'usr-coach-1', 'HLV Trần Minh Tuấn', 'acc-1', 'CLB Karate [Mẫu]', 'renewal', 2, 150000, 300000, 'Chuyển khoản', 'Gia hạn TK HLV 2 tháng'],
      ['pay-seed-4', '18/11/2026 16:40', '11/2026', 'club', 'acc-1', 'CLB Karate [Mẫu]', 'acc-1', 'CLB Karate [Mẫu]', 'renewal', 3, 300000, 900000, 'Chuyển khoản', 'Gia hạn CLB quý IV'],
      ['pay-seed-5', '01/12/2026 08:50', '12/2026', 'coach', 'usr-coach-1', 'HLV Trần Minh Tuấn', 'acc-1', 'CLB Karate [Mẫu]', 'renewal', 3, 150000, 450000, 'Chuyển khoản', 'Gia hạn TK HLV đến 03/2027'],
      ['pay-seed-6', '03/12/2026 11:10', '12/2026', 'coach', 'usr-coach-2', 'HLV Phạm Quốc Bảo', 'acc-1', 'CLB Karate [Mẫu]', 'new_account', 1, 150000, 150000, 'Tiền mặt', 'Cấp tài khoản HLV tháng 12'],
    ];
    for (const p of seedPays) {
      (await db.run(insPay, [...p, 'Admin Vận hành']));
    }
    // Đặt hạn dùng khác nhau cho 2 HLV mẫu để test cảnh báo sắp hết hạn
    (await db.run("UPDATE users SET expires_at = '15/12/2026', monthly_fee = 150000 WHERE id = 'usr-coach-2'"));
    (await db.run("UPDATE users SET expires_at = '31/03/2027', monthly_fee = 150000 WHERE id = 'usr-coach-1'"));
  }

  // Seed các lượt truy cập mẫu có cấu trúc cho 7 ngày gần nhất nếu traffic_events < 10 dòng
  const tfCount = (await db.get('SELECT COUNT(*) as cnt FROM traffic_events')) as { cnt: number };
  if (tfCount.cnt < 10) {
    const insTf = `
      INSERT INTO traffic_events (created_at, date_label, area, source, club_id, path, device)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const sources = ['Zalo chia sẻ', 'Truy cập trực tiếp', 'Facebook', 'Google Tìm kiếm'];
    const areas: { area: string; path: string; clubId: string | null; count: number }[] = [
      { area: 'landing', path: '/', clubId: null, count: 6 },
      { area: 'parent_link', path: '/ph/vs-01', clubId: 'acc-1', count: 8 },
      { area: 'club_public', path: '/clb/clb-karate-mau', clubId: 'acc-1', count: 4 },
      { area: 'registration', path: '/dang-ky/clb-karate-mau', clubId: 'acc-1', count: 2 },
    ];
    for (let dOffset = 6; dOffset >= 0; dOffset--) {
      const dt = new Date(now.getTime() - dOffset * 86400000);
      const dateLabel = `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}`;
      const fullDate = `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()}`;
      for (const a of areas) {
        const reps = Math.max(1, a.count - (dOffset % 3));
        for (let i = 0; i < reps; i++) {
          const src = sources[(dOffset + i) % sources.length];
          const dev = (dOffset + i) % 3 === 0 ? 'Desktop' : 'Mobile';
          (await db.run(insTf, [`${fullDate} ${pad(8 + ((i * 2) % 12))}:${pad((i * 11) % 60)}`, dateLabel, a.area, src, a.clubId, a.path, dev]));
        }
      }
    }
    (await db.run(insTf, [`${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} 09:25`, `${pad(now.getDate())}/${pad(now.getMonth() + 1)}`, 'contact_zalo', 'Nút Zalo 0336440523', null, '/', 'Mobile']));
    (await db.run(insTf, [`${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} 10:40`, `${pad(now.getDate())}/${pad(now.getMonth() + 1)}`, 'contact_call', 'Nút Gọi 0336440523', null, '/', 'Mobile']));
  }
}

}

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const WEBHOOK_SECRET = process.env.BANK_WEBHOOK_SECRET || 'demo-webhook-secret-2026';

const corsOrigin = process.env.CORS_ORIGIN?.trim();
if (corsOrigin) {
  app.use(cors({ origin: corsOrigin.split(',').map((s) => s.trim()), credentials: true }));
}
app.use(express.json({ limit: '5mb' }));

function todayStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function currentMonthStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function parseVnDate(str: string | null | undefined): Date | null {
  if (!str) return null;
  const parts = String(str).trim().split('/');
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts.map(Number);
  if (!dd || !mm || !yyyy) return null;
  const dt = new Date(yyyy, mm - 1, dd);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatVnDate(dt: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()}`;
}

function addMonthsToVnDate(baseVnDate: string | null | undefined, months: number): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const parsed = parseVnDate(baseVnDate);
  const start = parsed && parsed.getTime() > today.getTime() ? new Date(parsed.getTime()) : new Date(today.getTime());
  start.setMonth(start.getMonth() + Math.max(1, months));
  return formatVnDate(start);
}

function daysUntilVnDate(vnDate: string | null | undefined): number {
  if (String(vnDate || '').trim().toLowerCase() === 'vĩnh viễn') return 99999;
  const parsed = parseVnDate(vnDate);
  if (!parsed) return 365;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((parsed.getTime() - today.getTime()) / 86400000);
}

function nowStr(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function ensureClubWritable(clubId: string): Promise<{ ok: boolean; error?: string }> {
  const row = (await db.get('SELECT status FROM clubs WHERE id = ?', [clubId])) as { status: string } | undefined;
  if (!row) return { ok: false, error: 'Không tìm thấy tài khoản CLB.' };
  if (row.status === 'locked') {
    return { ok: false, error: 'Tài khoản CLB hiện đang bị khóa. Vui lòng liên hệ quản trị viên.' };
  }
  if (row.status === 'expired_readonly') {
    return { ok: false, error: 'Tài khoản CLB đang ở chế độ Hết hạn chỉ đọc — không thể chỉnh sửa dữ liệu.' };
  }
  return { ok: true };
}

async function writeAudit(actor: string, action: string, targetClub: string, detail: string): Promise<void> {
  (await db.run(`
    INSERT INTO admin_audit_logs (id, timestamp, actor, action, target_club, detail)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [`aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, nowStr(), actor, action, targetClub, detail]));
}

// ============================================================================
// 1. HEALTH & STATUS
// ============================================================================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    database: 'sqlite (node:sqlite)',
    messaging: getMessagingStatus(),
    webhookEndpoint: '/api/webhooks/bank-transfer',
  });
});

// ============================================================================
// 2. AUTHENTICATION (Tách biệt hoàn toàn Cổng CLB vs Cổng Admin Nền tảng)
// ============================================================================
app.post('/api/auth/login', async (req, res) => {
  const { email, password, portal } = req.body as {
    email?: string;
    password?: string;
    portal?: 'club' | 'admin';
  };
  if (!email || !password) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' });
    return;
  }

  const user = (await db.get('SELECT id, email, password_hash, full_name, role, club_id, coach_id, account_status, expires_at FROM users WHERE LOWER(email) = LOWER(?)', [email.trim()])) as
    | {
        id: string;
        email: string;
        password_hash: string;
        full_name: string;
        role: 'platform_admin' | 'club_owner' | 'coach';
        club_id: string | null;
        coach_id: string | null;
        account_status?: string;
        expires_at?: string;
      }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
    return;
  }

  // Kiểm tra tách biệt cổng đăng nhập giữa Admin và User CLB
  if (portal === 'admin' && user.role !== 'platform_admin') {
    res.status(403).json({
      error: 'Tài khoản CLB không có quyền vào cổng Admin nền tảng. Vui lòng đăng nhập tại trang Đăng nhập CLB (/login).',
    });
    return;
  }
  if (portal === 'club' && user.role === 'platform_admin') {
    res.status(403).json({
      error: 'Đây là cổng đăng nhập dành cho CLB. Quản trị viên nền tảng vui lòng đăng nhập tại /admin/login.',
    });
    return;
  }

  // Kiểm tra trạng thái khóa & hạn dùng riêng của tài khoản HLV
  if (user.role === 'coach') {
    if (user.account_status === 'locked') {
      res.status(403).json({
        error: 'Tài khoản HLV của bạn hiện đang bị khóa. Vui lòng liên hệ Admin qua Zalo/Hotline 0336 440 523 để được mở lại.',
      });
      return;
    }
    const coachDaysLeft = daysUntilVnDate(user.expires_at);
    if (user.account_status === 'expired' || coachDaysLeft < 0) {
      res.status(403).json({
        error: `Tài khoản HLV đã hết hạn sử dụng (${user.expires_at || ''}). Vui lòng liên hệ Admin qua Zalo/Hotline 0336 440 523 để gia hạn.`,
      });
      return;
    }
  }

  let clubName: string | null = null;
  if (user.club_id) {
    const club = (await db.get('SELECT status, club_name FROM clubs WHERE id = ?', [user.club_id])) as { status: string; club_name: string } | undefined;
    if (club?.status === 'locked') {
      res.status(403).json({
        error: `Tài khoản ${club.club_name} hiện đang bị khóa. Vui lòng liên hệ Admin qua Zalo/Hotline 0336 440 523.`,
      });
      return;
    }
    clubName = club?.club_name ?? null;
  }

  (await db.run('UPDATE users SET last_login_at = ? WHERE id = ?', [nowStr(), user.id]));

  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    clubId: user.club_id,
    coachId: user.coach_id ?? null,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      clubId: user.club_id,
      coachId: user.coach_id ?? null,
      clubName,
    },
  });
});


function addDaysToVnDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

async function createClubAccountForOwner(params: {
  email: string;
  passwordHash: string;
  fullName: string;
  clubName: string;
  phone?: string;
  city?: string;
}) {
  const id = `acc-${Date.now()}`;
  const slug = `clb-${Date.now().toString().slice(-6)}`;
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanFullName = params.fullName.trim();
  const cleanClubName = params.clubName.trim();
  const cleanPhone = (params.phone || '').trim();
  const cleanCity = (params.city || 'Việt Nam').trim();
  const expiresAt = addDaysToVnDate(14);
  const defaultFeatures = {
    autoTuition: true,
    zaloReminder: true,
    smsFallback: false,
    beltExamModule: true,
    parentLink: true,
    publicClubPage: true,
  };

  await withTransaction(async (db) => {
    (await db.run(`
      INSERT INTO clubs (
        id, slug, club_name, tagline, owner_name, owner_phone, city, address, email, zalo_link,
        bank_bin, bank_name, bank_account_number, bank_account_holder, transfer_template,
        reminder_template, absence_notice_template, created_at, expires_at, status, features_json, monthly_fee
      ) VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, '970436', 'Vietcombank', '', ?, 'HP {THANG} {MA_VS}', '', '', ?, ?, 'trial', ?, 300000)
    `, [id, slug, cleanClubName, cleanFullName, cleanPhone, cleanCity, cleanCity, cleanEmail, cleanPhone ? `zalo.me/${cleanPhone}` : '', cleanFullName.toUpperCase(), todayStr(), expiresAt, JSON.stringify(defaultFeatures)]));

    const userId = `usr-${id}`;
    (await db.run(`
      INSERT INTO users (id, email, password_hash, full_name, role, club_id, created_at, last_login_at)
      VALUES (?, ?, ?, ?, 'club_owner', ?, ?, ?)
    `, [userId, cleanEmail, params.passwordHash, cleanFullName, id, todayStr(), nowStr()]));

    const insBelt = `
      INSERT INTO belt_ranks (id, club_id, name, color_key, sort_order, min_sessions_required)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    for (const b of INITIAL_BELT_RANKS) {
      (await db.run(insBelt, [`${id}-${b.id}`, id, b.name, b.colorKey, b.order, b.minSessionsRequired]));
    }

    const insMilestone = `
      INSERT INTO reminder_milestones (id, club_id, day_of_month, title, description, channel, enabled)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    for (const m of INITIAL_REMINDER_MILESTONES) {
      (await db.run(insMilestone, [`${id}-${m.id}`, id, m.dayOfMonth, m.title, m.description, m.channel, m.enabled ? 1 : 0]));
    }
const token = signAuthToken({
      userId,
      email: cleanEmail,
      fullName: cleanFullName,
      role: 'club_owner',
      clubId: id,
      coachId: null,
    });

    return {
      token,
      user: {
        id: userId,
        email: cleanEmail,
        fullName: cleanFullName,
        role: 'club_owner' as const,
        clubId: id,
        coachId: null,
        clubName: cleanClubName,
      },
    };
  
});
}

app.post('/api/auth/register', async (req, res) => {
  const { email, password, fullName, clubName, phone, city } = req.body as {
    email?: string;
    password?: string;
    fullName?: string;
    clubName?: string;
    phone?: string;
    city?: string;
  };

  if (!email?.trim() || !password || !fullName?.trim() || !clubName?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ Tên CLB, Họ tên, Email và Mật khẩu.' });
    return;
  }
  if (!email.includes('@')) {
    res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Mật khẩu phải có tối thiểu 6 ký tự.' });
    return;
  }

  const existing = (await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email.trim()])) as { id: string } | undefined;
  if (existing) {
    res.status(409).json({ error: 'Email này đã được đăng ký. Vui lòng đăng nhập.' });
    return;
  }

  const result = await createClubAccountForOwner({
    email,
    passwordHash: hashPassword(password),
    fullName,
    clubName,
    phone,
    city,
  });
  res.status(201).json(result);
});

app.post('/api/auth/google', async (req, res) => {
  const { credential, clubName, phone, city } = req.body as { credential?: string; clubName?: string; phone?: string; city?: string };
  if (!credential?.trim()) {
    res.status(400).json({ error: 'Thiếu mã xác thực Google.' });
    return;
  }

  try {
    const tokenInfoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential.trim())}`,
      { signal: AbortSignal.timeout(6000) }
    );
    const verified = tokenInfoRes.ok
      ? ((await tokenInfoRes.json()) as { email?: string; name?: string; aud?: string })
      : null;

    const expectedClientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    if (!verified?.email || (expectedClientId && verified.aud !== expectedClientId)) {
      res.status(401).json({ error: 'Thông tin xác thực Google không hợp lệ.' });
      return;
    }

    const email = verified.email.trim().toLowerCase();
    const displayName = (verified.name || email.split('@')[0]).trim();

    const existing = (await db.get('SELECT id, email, full_name, role, club_id, coach_id, account_status, expires_at FROM users WHERE LOWER(email) = LOWER(?)', [email])) as
      | {
          id: string;
          email: string;
          full_name: string;
          role: 'platform_admin' | 'club_owner' | 'coach';
          club_id: string | null;
          coach_id: string | null;
          account_status?: string;
          expires_at?: string;
        }
      | undefined;

    if (existing) {
      if (existing.role === 'platform_admin') {
        res.status(403).json({
          error: 'Tài khoản quản trị viên nền tảng vui lòng đăng nhập tại /admin/login.',
        });
        return;
      }
      if (existing.role === 'coach') {
        if (existing.account_status === 'locked') {
          res.status(403).json({ error: 'Tài khoản HLV hiện đang bị khóa.' });
          return;
        }
        const coachDaysLeft = daysUntilVnDate(existing.expires_at);
        if (existing.account_status === 'expired' || coachDaysLeft < 0) {
          res.status(403).json({ error: 'Tài khoản HLV đã hết hạn sử dụng.' });
          return;
        }
      }

      let clubName: string | null = null;
      if (existing.club_id) {
        const club = (await db.get('SELECT status, club_name FROM clubs WHERE id = ?', [existing.club_id])) as { status: string; club_name: string } | undefined;
        if (club?.status === 'locked') {
          res.status(403).json({ error: `Tài khoản ${club.club_name} hiện đang bị khóa.` });
          return;
        }
        clubName = club?.club_name ?? null;
      }

      (await db.run('UPDATE users SET last_login_at = ? WHERE id = ?', [nowStr(), existing.id]));
      const token = signAuthToken({
        userId: existing.id,
        email: existing.email,
        fullName: existing.full_name,
        role: existing.role,
        clubId: existing.club_id,
        coachId: existing.coach_id ?? null,
      });
      res.json({
        token,
        user: {
          id: existing.id,
          email: existing.email,
          fullName: existing.full_name,
          role: existing.role,
          clubId: existing.club_id,
          coachId: existing.coach_id ?? null,
          clubName,
        },
      });
      return;
    }

    if (!clubName?.trim()) {
      res.json({
        needsClubSetup: true,
        profile: { email, fullName: displayName },
      });
      return;
    }

    const created = await createClubAccountForOwner({
      email,
      passwordHash: hashPassword(`g-${Date.now()}-${Math.random().toString(36).slice(2)}`),
      fullName: displayName,
      clubName: clubName.trim(),
      phone,
      city,
    });
    res.status(201).json(created);
  } catch {
    res.status(502).json({ error: 'Không thể kết nối máy chủ xác thực Google.' });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.auth });
});

app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
    return;
  }
  const user = (await db.get('SELECT id, password_hash FROM users WHERE id = ?', [req.auth!.userId])) as { id: string; password_hash: string } | undefined;
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác.' });
    return;
  }
  (await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(newPassword), user.id]));
  res.json({ ok: true, message: 'Đã đổi mật khẩu thành công.' });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

// ============================================================================
// 3. PUBLIC ENDPOINTS (Không cần đăng nhập)
// ============================================================================
app.post('/api/public/traffic', async (req, res) => {
  const { area, source, clubId, path: reqPath, device } = req.body as {
    area?: string;
    source?: string;
    clubId?: string;
    path?: string;
    device?: string;
  };
  const validAreas = new Set([
    'landing',
    'club_public',
    'parent_link',
    'registration',
    'contact_call',
    'contact_zalo',
  ]);
  const safeArea = area && validAreas.has(area) ? area : 'landing';
  const ua = String(req.headers['user-agent'] || '');
  const inferredDevice =
    device || (/mobile|android|iphone|ipad/i.test(ua) ? 'Mobile' : 'Desktop');
  (await db.run(`
    INSERT INTO traffic_events (created_at, date_label, area, source, club_id, path, device)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [nowStr(), todayStr().slice(0, 5), safeArea, source || 'Truy cập trực tiếp', clubId ?? null, reqPath || '/', inferredDevice]));
  res.json({ ok: true });
});

app.post('/api/public/consultations', async (req, res) => {
  const { name, clubName, phone, city, studentSize } = req.body as {
    name?: string;
    clubName?: string;
    phone?: string;
    city?: string;
    studentSize?: string;
  };
  if (!name?.trim() || !phone?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên và số điện thoại Zalo.' });
    return;
  }
  const id = `lead-${Date.now()}`;
  (await db.run(`
    INSERT INTO consultation_leads (id, created_at, contact_name, club_name, phone, city, student_size, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Mới')
  `, [id, nowStr(), name.trim(), clubName?.trim() || 'Chưa cung cấp tên CLB', phone.trim(), city?.trim() || 'Huế / Đà Nẵng', studentSize || '40 – 80 võ sinh']));
  res.status(201).json({ id, message: 'Đã lưu yêu cầu tư vấn thành công.' });
});

// Trang công khai của CLB — KHÔNG ĐĂNG NHẬP, KHÔNG FORM TẬP THỬ
app.get('/api/public/club/:slug', async (req, res) => {
  const club = (await db.get('SELECT * FROM clubs WHERE slug = ? OR id = ? LIMIT 1', [req.params.slug, req.params.slug])) as Record<string, unknown> | undefined;

  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy trang công khai của CLB này.' });
    return;
  }

  const clubId = String(club.id);
  (await db.run(`
    INSERT INTO traffic_events (created_at, date_label, area, source, club_id)
    VALUES (?, ?, 'club_public', 'Truy cập trực tiếp', ?)
  `, [nowStr(), todayStr().slice(0, 5), clubId]));

  const classes = (
    (await db.all('SELECT * FROM classes WHERE club_id = ?', [clubId])) as Record<string, unknown>[]
  ).map((c) => ({
    id: c.id,
    name: c.name,
    beltRange: c.belt_range,
    coachId: c.coach_id,
    monthlyFixedFee: c.monthly_fixed_fee,
    scheduleSummary: c.schedule_summary,
    court: c.court,
    maxCapacity: c.max_capacity,
  }));

  const coaches = (
    (await db.all('SELECT id, name, rank, role FROM coaches WHERE club_id = ?', [clubId])) as Record<string, unknown>[]
  ).map((c) => ({
    id: c.id,
    name: c.name,
    rank: c.rank,
    role: c.role,
  }));

  res.json({
    club: {
      clubName: club.club_name,
      tagline: club.tagline,
      address: club.address,
      phone: club.owner_phone,
      email: club.email,
      zaloLink: club.zalo_link,
    },
    classes,
    coaches,
  });
});

// Form đăng ký luyện tập chính thức dành cho phụ huynh (KHÔNG cần đăng nhập)
app.get('/api/public/register/:slug', async (req, res) => {
  const club = (await db.get('SELECT id, slug, club_name, tagline, address, owner_phone, email FROM clubs WHERE slug = ? OR id = ? LIMIT 1', [req.params.slug, req.params.slug])) as Record<string, unknown> | undefined;

  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy đường dẫn đăng ký của CLB này.' });
    return;
  }

  const clubId = String(club.id);
  const beltRanks = (
    (await db.all('SELECT id, name, color_key, sort_order FROM belt_ranks WHERE club_id = ? ORDER BY sort_order ASC', [clubId])) as Record<string, unknown>[]
  ).map((b) => ({
    id: b.id,
    name: b.name,
    colorKey: b.color_key,
    order: b.sort_order,
  }));

  const classes = (
    (await db.all('SELECT * FROM classes WHERE club_id = ?', [clubId])) as Record<string, unknown>[]
  ).map((c) => ({
    id: c.id,
    name: c.name,
    beltRange: c.belt_range,
    monthlyFixedFee: c.monthly_fixed_fee,
    scheduleSummary: c.schedule_summary,
    court: c.court,
  }));

  res.json({
    club: {
      id: club.id,
      slug: club.slug,
      clubName: club.club_name,
      tagline: club.tagline,
      address: club.address,
      phone: club.owner_phone,
      email: club.email,
    },
    beltRanks,
    classes,
  });
});

app.post('/api/public/register/:slug', async (req, res) => {
  const club = (await db.get('SELECT id, club_name FROM clubs WHERE slug = ? OR id = ? LIMIT 1', [req.params.slug, req.params.slug])) as { id: string; club_name: string } | undefined;

  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy CLB nhận hồ sơ đăng ký.' });
    return;
  }

  const body = req.body as {
    fullName?: string;
    birthDate?: string;
    gender?: string;
    beltId?: string;
    classId?: string;
    parentName?: string;
    parentPhone?: string;
    medicalNote?: string;
    authorizedPickup?: string;
    note?: string;
    photoData?: string | null;
  };

  if (!body.fullName?.trim() || !body.birthDate?.trim() || !body.parentName?.trim() || !body.parentPhone?.trim()) {
    res.status(400).json({ error: 'Vui lòng điền đầy đủ họ tên võ sinh, ngày sinh, họ tên phụ huynh và số điện thoại Zalo.' });
    return;
  }

  const yearMatch = body.birthDate.trim().match(/(\d{4})$/);
  const birthYear = yearMatch ? Number(yearMatch[1]) : 2016;
  const id = `reg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

  (await db.run(`
    INSERT INTO club_registrations (
      id, club_id, submitted_at, full_name, birth_date, birth_year, gender,
      belt_id, class_id, parent_name, parent_phone, medical_note, authorized_pickup,
      note, photo_data, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `, [id, club.id, nowStr(), body.fullName.trim(), body.birthDate.trim(), birthYear, body.gender === 'Nữ' ? 'Nữ' : 'Nam', body.beltId || 'belt-white', body.classId || 'cls-1', body.parentName.trim(), body.parentPhone.trim(), body.medicalNote?.trim() || 'Bình thường', body.authorizedPickup?.trim() || `${body.parentName.trim()} (Phụ huynh)`, body.note?.trim() || '', body.photoData || null]));

  res.status(201).json({
    id,
    clubName: club.club_name,
    message: `Đã gửi hồ sơ đăng ký của võ sinh ${body.fullName.trim()} tới Chủ nhiệm ${club.club_name}.`,
  });
});

// Form đăng ký ứng tuyển / nhập hồ sơ Huấn luyện viên mới (KHÔNG cần đăng nhập)
app.get('/api/public/register-coach/:slug', async (req, res) => {
  const club = (await db.get('SELECT id, slug, club_name, address, owner_phone, email FROM clubs WHERE slug = ? OR id = ? LIMIT 1', [req.params.slug, req.params.slug])) as Record<string, unknown> | undefined;
  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy CLB nhận hồ sơ HLV.' });
    return;
  }
  res.json({
    club: {
      id: club.id,
      slug: club.slug,
      clubName: club.club_name,
      address: club.address,
      phone: club.owner_phone,
      email: club.email,
    },
  });
});

app.post('/api/public/register-coach/:slug', async (req, res) => {
  const club = (await db.get('SELECT id, club_name FROM clubs WHERE slug = ? OR id = ? LIMIT 1', [req.params.slug, req.params.slug])) as { id: string; club_name: string } | undefined;
  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy CLB nhận hồ sơ HLV.' });
    return;
  }

  const body = req.body as {
    fullName?: string;
    birthDate?: string;
    phone?: string;
    email?: string;
    rank?: string;
    specialty?: string;
    certificate?: string;
    experienceYears?: number;
    bio?: string;
    photoData?: string | null;
  };

  if (!body.fullName?.trim() || !body.phone?.trim() || !body.email?.trim() || !body.rank?.trim()) {
    res.status(400).json({ error: 'Vui lòng điền đầy đủ họ tên, đẳng cấp đai, số điện thoại và email.' });
    return;
  }

  const id = `creg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  (await db.run(`
    INSERT INTO coach_registrations (
      id, club_id, submitted_at, full_name, birth_date, phone, email,
      rank, specialty, certificate, experience_years, bio, photo_data, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
  `, [id, club.id, nowStr(), body.fullName.trim(), body.birthDate?.trim() || '', body.phone.trim(), body.email.trim().toLowerCase(), body.rank.trim(), body.specialty?.trim() || 'Karate tổng hợp', body.certificate?.trim() || '', Number(body.experienceYears) || 2, body.bio?.trim() || '', body.photoData || null]));

  res.status(201).json({
    id,
    clubName: club.club_name,
    message: `Đã gửi hồ sơ đăng ký HLV tới Chủ nhiệm ${club.club_name}.`,
  });
});

// Link phụ huynh công khai — KHÔNG ĐĂNG NHẬP, chỉ trả về đúng võ sinh đó + anh/chị/em ruột cùng parent_id
app.get('/api/public/parent/:identifier', async (req, res) => {
  const ident = req.params.identifier;
  const studentRow = (await db.get('SELECT * FROM students WHERE id = ? OR parent_link_slug = ? LIMIT 1', [ident, ident])) as Record<string, unknown> | undefined;

  if (!studentRow) {
    res.status(404).json({ error: 'Không tìm thấy Link phụ huynh này.' });
    return;
  }

  const clubId = String(studentRow.club_id);
  const parentId = String(studentRow.parent_id);

  // Ghi nhận lượt mở Link phụ huynh
  (await db.run(`
    INSERT INTO traffic_events (created_at, date_label, area, source, club_id)
    VALUES (?, ?, 'parent_link', 'Zalo (chia sẻ link trực tiếp)', ?)
  `, [nowStr(), todayStr().slice(0, 5), clubId]));

  const club = (await db.get('SELECT * FROM clubs WHERE id = ?', [clubId])) as Record<string, unknown>;
  const siblings = (await db.all('SELECT id, full_name, code, parent_link_slug FROM students WHERE club_id = ? AND parent_id = ?', [clubId, parentId])) as { id: string; full_name: string; code: string; parent_link_slug: string }[];

  const cls = (await db.get('SELECT * FROM classes WHERE id = ? AND club_id = ?', [String(studentRow.class_id), clubId])) as Record<string, unknown>;
  const coach = (await db.get('SELECT * FROM coaches WHERE id = ? AND club_id = ?', [String(cls?.coach_id ?? ''), clubId])) as Record<string, unknown> | undefined;

  const belts = (await db.all('SELECT * FROM belt_ranks WHERE club_id = ? ORDER BY sort_order ASC', [clubId])) as { id: string; name: string; color_key: string; sort_order: number; min_sessions_required: number }[];
  const currentBelt = belts.find((b) => b.id === String(studentRow.belt_id));
  const nextBelt = currentBelt ? belts.find((b) => b.sort_order === currentBelt.sort_order + 1) : undefined;

  const slots = (await db.all('SELECT * FROM session_slots WHERE class_id = ? AND club_id = ? ORDER BY day_of_week ASC', [String(studentRow.class_id), clubId])) as Record<string, unknown>[];

  const invoiceRow = (await db.get('SELECT * FROM tuition_invoices WHERE student_id = ? AND club_id = ? ORDER BY month DESC LIMIT 1', [String(studentRow.id), clubId])) as Record<string, unknown> | undefined;

  const items = invoiceRow
    ? ((await db.all('SELECT id, label, category, amount FROM invoice_line_items WHERE invoice_id = ?', [String(invoiceRow.id)])) as { id: string; label: string; category: string; amount: number }[])
    : [];
  const totalAmount = items.reduce((s, i) => s + i.amount, 0);
  const transferNote = `HP ${String(invoiceRow?.month ?? CURRENT_MONTH_LABEL).replace('/', '')} ${String(studentRow.code)}`;
  const vietQrUrl = buildVietQrImageUrl({
    bankBin: String(club.bank_bin || '970436'),
    accountNumber: String(club.bank_account_number || ''),
    accountHolder: String(club.bank_account_holder || ''),
    amount: totalAmount,
    transferNote,
  });

  const announcements = (await db.all('SELECT id, date, title, content FROM announcements WHERE club_id = ? ORDER BY id ASC', [clubId]));

  res.json({
    club: {
      clubName: club.club_name,
      phone: club.owner_phone,
      bankBin: club.bank_bin || '970436',
      bankName: club.bank_name,
      bankAccountNumber: club.bank_account_number,
      bankAccountHolder: club.bank_account_holder,
    },
    student: {
      id: studentRow.id,
      code: studentRow.code,
      fullName: studentRow.full_name,
      parentLinkSlug: studentRow.parent_link_slug,
      sessionsThisMonth: studentRow.sessions_this_month,
      absencesThisMonth: studentRow.absences_this_month,
      totalSessionsInBelt: studentRow.total_sessions_in_belt,
    },
    siblings: siblings.map((s) => ({
      id: s.id,
      fullName: s.full_name,
      code: s.code,
      parentLinkSlug: s.parent_link_slug,
    })),
    classInfo: cls
      ? {
          name: cls.name,
          monthlyFixedFee: cls.monthly_fixed_fee,
          scheduleSummary: cls.schedule_summary,
        }
      : null,
    coach: coach ? { name: coach.name, rank: coach.rank, phone: coach.phone } : null,
    currentBelt: currentBelt
      ? {
          id: currentBelt.id,
          name: currentBelt.name,
          colorKey: currentBelt.color_key,
          minSessionsRequired: currentBelt.min_sessions_required,
        }
      : null,
    nextBelt: nextBelt ? { name: nextBelt.name } : null,
    slots: slots.map((s) => ({
      id: s.id,
      dayOfWeek: s.day_of_week,
      startTime: s.start_time,
      endTime: s.end_time,
      court: s.court,
    })),
    invoice: invoiceRow
      ? {
          id: invoiceRow.id,
          invoiceCode: invoiceRow.invoice_code,
          month: invoiceRow.month,
          dueDate: invoiceRow.due_date,
          status: invoiceRow.status,
          paidDate: invoiceRow.paid_date ?? undefined,
          paymentMethod: invoiceRow.payment_method ?? undefined,
          items,
          totalAmount,
          transferNote,
          vietQrUrl,
        }
      : null,
    announcements,
  });
});

// ============================================================================
// 4. WEBHOOK ĐỐI SOÁT NGÂN HÀNG TỰ ĐỘNG (Casso / SePay / VietQR)
// ============================================================================
app.post('/api/webhooks/bank-transfer', async (req, res) => {
  const incomingSecret = String(req.headers['x-webhook-secret'] || '');
  if (incomingSecret !== WEBHOOK_SECRET) {
    res.status(401).json({ error: 'Sai x-webhook-secret xác thực ngân hàng.' });
    return;
  }

  const { bankTxRef, amount, description, accountNumber } = req.body as {
    bankTxRef?: string;
    amount?: number;
    description?: string;
    accountNumber?: string;
  };

  if (!bankTxRef || !amount || !description) {
    res.status(400).json({ error: 'Thiếu trường bắt buộc: bankTxRef, amount, description.' });
    return;
  }

  const result = await processBankTransferWebhook({
    bankTxRef,
    amount,
    description,
    accountNumber,
  });
  res.json(result);
});

// ============================================================================
// 5. CLUB MANAGEMENT API (Multi-tenant scoped by req.auth.clubId)
// ============================================================================
async function buildClubBootstrap(clubId: string) {
  const club = (await db.get('SELECT * FROM clubs WHERE id = ?', [clubId])) as Record<string, unknown> | undefined;
  if (!club) return null;

  const beltRanks = (
    (await db.all('SELECT * FROM belt_ranks WHERE club_id = ? ORDER BY sort_order ASC', [clubId])) as Record<string, unknown>[]
  ).map((b) => ({
    id: b.id,
    name: b.name,
    colorKey: b.color_key,
    order: b.sort_order,
    minSessionsRequired: b.min_sessions_required,
  }));

  const coaches = (
    (await db.all('SELECT * FROM coaches WHERE club_id = ?', [clubId])) as Record<string, unknown>[]
  ).map((c) => ({
    id: c.id,
    name: c.name,
    rank: c.rank,
    phone: c.phone,
    role: c.role,
    birthDate: String(c.birth_date || ''),
    email: String(c.email || ''),
    specialty: String(c.specialty || 'Karate tổng hợp'),
    certificate: String(c.certificate || ''),
    experienceYears: Number(c.experience_years ?? 3),
    bio: String(c.bio || ''),
    photoData: (c.photo_data as string | null) ?? undefined,
    status: String(c.status || 'active'),
  }));

  const classes = (
    (await db.all('SELECT * FROM classes WHERE club_id = ?', [clubId])) as Record<string, unknown>[]
  ).map((c) => ({
    id: c.id,
    name: c.name,
    beltRange: c.belt_range,
    coachId: c.coach_id,
    monthlyFixedFee: c.monthly_fixed_fee,
    scheduleSummary: c.schedule_summary,
    court: c.court,
    maxCapacity: c.max_capacity,
  }));

  const sessionSlots = (
    (await db.all('SELECT * FROM session_slots WHERE club_id = ?', [clubId])) as Record<string, unknown>[]
  ).map((s) => ({
    id: s.id,
    classId: s.class_id,
    dayOfWeek: s.day_of_week,
    startTime: s.start_time,
    endTime: s.end_time,
    court: s.court,
    coachId: s.coach_id,
  }));

  const students = (
    (await db.all('SELECT * FROM students WHERE club_id = ? ORDER BY code ASC', [clubId])) as Record<string, unknown>[]
  ).map((s) => ({
    id: s.id,
    code: s.code,
    fullName: s.full_name,
    birthYear: s.birth_year,
    birthDate: s.birth_date,
    gender: s.gender,
    beltId: s.belt_id,
    classId: s.class_id,
    parentId: s.parent_id,
    parentName: s.parent_name,
    parentPhone: s.parent_phone,
    medicalNote: s.medical_note,
    authorizedPickup: s.authorized_pickup,
    feeStatus: s.fee_status,
    sessionsThisMonth: s.sessions_this_month,
    absencesThisMonth: s.absences_this_month,
    consecutiveAbsences: s.consecutive_absences,
    totalSessionsInBelt: s.total_sessions_in_belt,
    parentLinkSlug: s.parent_link_slug,
    photoData: (s.photo_data as string | null) ?? undefined,
  }));

  const rawInvoices = (await db.all('SELECT * FROM tuition_invoices WHERE club_id = ? ORDER BY invoice_code ASC', [clubId])) as Record<string, unknown>[];
  const lineStmt = 'SELECT id, label, category, amount FROM invoice_line_items WHERE invoice_id = ?';

  const invoices = (await Promise.all(rawInvoices.map(async (inv) => {
    const items = (await db.all(lineStmt, [String(inv.id)])) as {
      id: string;
      label: string;
      category: string;
      amount: number;
    }[];
    return {
      id: inv.id,
      invoiceCode: inv.invoice_code,
      month: inv.month,
      studentId: inv.student_id,
      classId: inv.class_id,
      items,
      dueDate: inv.due_date,
      status: inv.status,
      paidDate: inv.paid_date ?? undefined,
      paymentMethod: inv.payment_method ?? undefined,
      reminderStopped: inv.reminder_stopped === 1,
      bankTxRef: inv.bank_tx_ref ?? undefined,
    };
  })));

  const rawAtt = (await db.all('SELECT * FROM attendance_records WHERE club_id = ? ORDER BY id ASC', [clubId])) as Record<string, unknown>[];
  const entryStmt = 'SELECT student_id, status FROM attendance_entries WHERE record_id = ?';
  const attendanceRecords = (await Promise.all(rawAtt.map(async (rec) => {
    const entryRows = (await db.all(entryStmt, [String(rec.id)])) as { student_id: string; status: string }[];
    const entries: Record<string, string> = {};
    for (const r of entryRows) entries[r.student_id] = r.status;
    return {
      id: rec.id,
      date: rec.date,
      classId: rec.class_id,
      sessionTime: rec.session_time,
      coachId: rec.coach_id,
      entries,
      completed: rec.completed === 1,
    };
  })));

  const reminderMilestones = (
    (await db.all('SELECT * FROM reminder_milestones WHERE club_id = ? ORDER BY day_of_month ASC', [clubId])) as Record<string, unknown>[]
  ).map((m) => ({
    id: m.id,
    dayOfMonth: m.day_of_month,
    title: m.title,
    description: m.description,
    channel: m.channel,
    enabled: m.enabled === 1,
  }));

  const reminderLogs = (
    (await db.all('SELECT * FROM reminder_logs WHERE club_id = ? ORDER BY rowid DESC LIMIT 100', [clubId])) as Record<string, unknown>[]
  ).map((l) => ({
    id: l.id,
    timestamp: l.timestamp,
    studentId: l.student_id,
    studentName: l.student_name,
    parentPhone: l.parent_phone,
    channel: l.channel,
    status: l.status,
    costVnd: l.cost_vnd,
    note: l.note,
    providerMode: l.provider_mode,
  }));

  const candStmt = 'SELECT * FROM belt_exam_candidates WHERE exam_id = ? AND club_id = ? ORDER BY rowid ASC';
  const beltExams = (await Promise.all((
    (await db.all('SELECT * FROM belt_exams WHERE club_id = ? ORDER BY rowid DESC', [clubId])) as Record<string, unknown>[]
  ).map(async (e) => {
    const candRows = (await db.all(candStmt, [String(e.id), clubId])) as Record<string, unknown>[];
    return {
      id: e.id,
      title: e.title,
      examDate: e.exam_date,
      targetBeltIds: JSON.parse(String(e.target_belt_ids_json)),
      targetBeltLabel: e.target_belt_label,
      examFee: e.exam_fee,
      minSessionsRequired: e.min_sessions_required,
      status: e.status,
      location: e.location,
      candidates: candRows.map((c) => ({
        id: c.id,
        examId: c.exam_id,
        studentId: c.student_id,
        currentBeltId: c.current_belt_id,
        targetBeltId: c.target_belt_id,
        eligibility: c.eligibility,
        examResult: c.exam_result,
        note: String(c.note || ''),
      })),
    };
  })));

  const announcements = (await db.all('SELECT id, date, title, content FROM announcements WHERE club_id = ?', [clubId]));

  const bankTransactions = (await db.all('SELECT * FROM bank_transactions WHERE club_id = ? ORDER BY rowid DESC LIMIT 30', [clubId]));

  const registrations = (
    (await db.all('SELECT * FROM club_registrations WHERE club_id = ? ORDER BY rowid DESC', [clubId])) as Record<string, unknown>[]
  ).map((r) => ({
    id: r.id,
    submittedAt: r.submitted_at,
    fullName: r.full_name,
    birthDate: r.birth_date,
    birthYear: r.birth_year,
    gender: r.gender,
    beltId: r.belt_id,
    classId: r.class_id,
    parentName: r.parent_name,
    parentPhone: r.parent_phone,
    medicalNote: r.medical_note,
    authorizedPickup: r.authorized_pickup,
    note: r.note,
    photoData: (r.photo_data as string | null) ?? undefined,
    status: r.status,
    approvedStudentId: (r.approved_student_id as string | null) ?? undefined,
    reviewedAt: (r.reviewed_at as string | null) ?? undefined,
  }));

  const coachAccounts = (
    (await db.all("SELECT id, email, full_name, coach_id, created_at FROM users WHERE club_id = ? AND role = 'coach' ORDER BY rowid DESC", [clubId])) as Record<string, unknown>[]
  ).map((u) => ({
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    coachId: (u.coach_id as string | null) ?? null,
    createdAt: u.created_at,
  }));

  const coachRegistrations = (
    (await db.all('SELECT * FROM coach_registrations WHERE club_id = ? ORDER BY rowid DESC', [clubId])) as Record<string, unknown>[]
  ).map((r) => ({
    id: r.id,
    submittedAt: r.submitted_at,
    fullName: r.full_name,
    birthDate: r.birth_date,
    phone: r.phone,
    email: r.email,
    rank: r.rank,
    specialty: r.specialty,
    certificate: r.certificate,
    experienceYears: Number(r.experience_years ?? 2),
    bio: r.bio,
    photoData: (r.photo_data as string | null) ?? undefined,
    status: r.status,
    approvedCoachId: (r.approved_coach_id as string | null) ?? undefined,
    reviewedAt: (r.reviewed_at as string | null) ?? undefined,
  }));

  return {
    clubId,
    clubSlug: String(club.slug),
    clubStatus: club.status,
    clubFeatures: JSON.parse(String(club.features_json)),
    clubSettings: {
      clubName: club.club_name,
      tagline: club.tagline,
      address: club.address,
      phone: club.owner_phone,
      email: club.email,
      zaloLink: club.zalo_link,
      bankBin: club.bank_bin,
      bankName: club.bank_name,
      bankAccountNumber: club.bank_account_number,
      bankAccountHolder: club.bank_account_holder,
      transferTemplate: club.transfer_template,
      reminderTemplate: club.reminder_template,
      absenceNoticeTemplate: club.absence_notice_template,
    },
    beltRanks,
    coaches,
    classes,
    sessionSlots,
    students,
    invoices,
    attendanceRecords,
    reminderMilestones,
    reminderLogs,
    beltExams,
    announcements,
    bankTransactions,
    registrations,
    coachAccounts,
    coachRegistrations,
    messagingStatus: getMessagingStatus(),
  };
}

app.get('/api/club/bootstrap', requireClubAccess, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const data = await buildClubBootstrap(clubId);
  if (!data) {
    res.status(404).json({ error: 'Không tìm thấy dữ liệu CLB.' });
    return;
  }

  // Nếu là tài khoản Huấn luyện viên (role === 'coach') -> CHỈ trả đúng lớp, lịch dạy và ca điểm danh CỦA CHÍNH HLV ĐÓ
  if (req.auth!.role === 'coach') {
    const myCoachId = req.auth!.coachId;
    const mySlots = myCoachId
      ? data.sessionSlots.filter((s) => s.coachId === myCoachId)
      : [];
    const myClassIds = new Set<string>([
      ...(myCoachId
        ? data.classes.filter((c) => c.coachId === myCoachId).map((c) => String(c.id))
        : []),
      ...mySlots.map((s) => String(s.classId)),
    ]);
    const myClasses = data.classes
      .filter((c) => myClassIds.has(String(c.id)))
      .map((c) => ({ ...c, monthlyFixedFee: 0 }));
    const myAttendance = data.attendanceRecords.filter(
      (r) => (myCoachId && r.coachId === myCoachId) || myClassIds.has(String(r.classId))
    );
    const myStudents = data.students
      .filter((s) => myClassIds.has(String(s.classId)))
      .map((s) => ({
        ...s,
        parentName: '',
        parentPhone: '',
        authorizedPickup: '',
        feeStatus: 'paid',
      }));

    res.json({
      clubId: data.clubId,
      clubSlug: data.clubSlug,
      clubStatus: data.clubStatus,
      clubFeatures: data.clubFeatures,
      clubSettings: {
        clubName: data.clubSettings.clubName,
        tagline: '',
        address: data.clubSettings.address,
        phone: '',
        email: '',
        zaloLink: '',
        bankName: '',
        bankAccountNumber: '',
        bankAccountHolder: '',
        transferTemplate: '',
        reminderTemplate: '',
        absenceNoticeTemplate: '',
      },
      beltRanks: data.beltRanks,
      coaches: myCoachId ? data.coaches.filter((h) => h.id === myCoachId) : [],
      classes: myClasses,
      sessionSlots: mySlots,
      students: myStudents,
      invoices: [],
      attendanceRecords: myAttendance,
      reminderMilestones: [],
      reminderLogs: [],
      beltExams: [],
      announcements: [],
      bankTransactions: [],
      registrations: [],
      coachAccounts: [],
      coachRegistrations: [],
      messagingStatus: data.messagingStatus,
    });
    return;
  }

  res.json(data);
});

// === QUẢN LÝ HỒ SƠ HUẤN LUYỆN VIÊN (THÊM / SỬA / XÓA / DUYỆT ĐƠN / HLV TỰ CẬP NHẬT) ===
app.post('/api/club/coaches', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const b = req.body as {
    name?: string;
    rank?: string;
    phone?: string;
    role?: string;
    birthDate?: string;
    email?: string;
    specialty?: string;
    certificate?: string;
    experienceYears?: number;
    bio?: string;
    photoData?: string | null;
    createLogin?: boolean;
    loginPassword?: string;
  };
  if (!b.name?.trim() || !b.rank?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên và đẳng cấp đai của HLV.' });
    return;
  }

  const coachId = `hlv-${Date.now().toString().slice(-6)}`;
  const normalizedName = b.name.trim().startsWith('HLV ') ? b.name.trim() : `HLV ${b.name.trim()}`;
  const cleanEmail = (b.email || '').trim().toLowerCase();

  if (b.createLogin) {
    if (!cleanEmail || !b.loginPassword || b.loginPassword.length < 6) {
      res.status(400).json({ error: 'Để cấp tài khoản đăng nhập, cần nhập Email và mật khẩu tối thiểu 6 ký tự.' });
      return;
    }
    const exists = (await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [cleanEmail]));
    if (exists) {
      res.status(409).json({ error: 'Email đăng nhập này đã được sử dụng.' });
      return;
    }
  }

  await withTransaction(async (db) => {
    (await db.run(`
      INSERT INTO coaches (id, club_id, name, rank, phone, role, birth_date, email, specialty, certificate, experience_years, bio, photo_data, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
    `, [coachId, clubId, normalizedName, b.rank.trim(), b.phone?.trim() || '', b.role?.trim() || 'Huấn luyện viên giảng dạy', b.birthDate?.trim() || '', cleanEmail, b.specialty?.trim() || 'Karate tổng hợp', b.certificate?.trim() || '', Number(b.experienceYears) || 2, b.bio?.trim() || '', b.photoData || null]));

    if (b.createLogin && cleanEmail && b.loginPassword) {
      (await db.run(`
        INSERT INTO users (id, email, password_hash, full_name, role, club_id, coach_id, created_at)
        VALUES (?, ?, ?, ?, 'coach', ?, ?, ?)
      `, [`usr-coach-${Date.now()}`, cleanEmail, hashPassword(b.loginPassword), normalizedName, clubId, coachId, todayStr()]));
    }
res.status(201).json({ id: coachId });
  
});
});

app.put('/api/club/coaches/:id', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const b = req.body as Record<string, unknown>;
  const name = String(b.name || '').trim();
  (await db.run(`
    UPDATE coaches
    SET name = ?, rank = ?, phone = ?, role = ?, birth_date = ?, email = ?,
        specialty = ?, certificate = ?, experience_years = ?, bio = ?, photo_data = ?, status = ?
    WHERE id = ? AND club_id = ?
  `, [name, String(b.rank || '').trim(), String(b.phone || '').trim(), String(b.role || 'Huấn luyện viên giảng dạy').trim(), String(b.birthDate || '').trim(), String(b.email || '').trim().toLowerCase(), String(b.specialty || 'Karate tổng hợp').trim(), String(b.certificate || '').trim(), Number(b.experienceYears ?? 2), String(b.bio || '').trim(), typeof b.photoData === 'string' && b.photoData ? b.photoData : null, String(b.status || 'active'), req.params.id, clubId]));

  // Đồng bộ tên hiển thị trên tài khoản user gắn với coach_id này (nếu có)
  if (name) {
    (await db.run('UPDATE users SET full_name = ? WHERE coach_id = ? AND club_id = ?', [name, req.params.id, clubId]));
  }
  res.json({ ok: true });
});

app.delete('/api/club/coaches/:id', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const assignedClass = (await db.get('SELECT name FROM classes WHERE coach_id = ? AND club_id = ? LIMIT 1', [req.params.id, clubId])) as { name: string } | undefined;
  if (assignedClass) {
    res.status(400).json({
      error: `Không thể xóa HLV đang phụ trách "${assignedClass.name}". Hãy đổi HLV cho lớp trước.`,
    });
    return;
  }
  await withTransaction(async (db) => {
    (await db.run("DELETE FROM users WHERE coach_id = ? AND club_id = ? AND role = 'coach'", [req.params.id, clubId]));
    (await db.run('DELETE FROM coaches WHERE id = ? AND club_id = ?', [req.params.id, clubId]));
res.json({ ok: true });
  
});
});

// Duyệt đơn đăng ký HLV mới -> Tạo hồ sơ coaches + cấp tài khoản đăng nhập role='coach' (mật khẩu mặc định Coach@123)
app.post('/api/club/coach-registrations/:id/approve', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const reg = (await db.get('SELECT * FROM coach_registrations WHERE id = ? AND club_id = ?', [req.params.id, clubId])) as Record<string, unknown> | undefined;
  if (!reg) {
    res.status(404).json({ error: 'Không tìm thấy đơn đăng ký HLV.' });
    return;
  }
  if (reg.status === 'approved') {
    res.status(400).json({ error: 'Đơn đăng ký HLV này đã được duyệt trước đó.' });
    return;
  }

  const coachId = `hlv-${Date.now().toString().slice(-6)}`;
  const rawName = String(reg.full_name || '').trim();
  const normalizedName = rawName.startsWith('HLV ') ? rawName : `HLV ${rawName}`;
  const cleanEmail = String(reg.email || '').trim().toLowerCase();
  const tempPassword = (req.body as { password?: string })?.password || 'Coach@123';

  await withTransaction(async (db) => {
    (await db.run(`
      INSERT INTO coaches (id, club_id, name, rank, phone, role, birth_date, email, specialty, certificate, experience_years, bio, photo_data, status)
      VALUES (?, ?, ?, ?, ?, 'Huấn luyện viên giảng dạy', ?, ?, ?, ?, ?, ?, ?, 'active')
    `, [coachId, clubId, normalizedName, String(reg.rank), String(reg.phone), String(reg.birth_date || ''), cleanEmail, String(reg.specialty || 'Karate tổng hợp'), String(reg.certificate || ''), Number(reg.experience_years ?? 2), String(reg.bio || ''), (reg.photo_data as string | null) ?? null]));

    let loginCreated = false;
    if (cleanEmail) {
      const existingUser = (await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [cleanEmail]));
      if (!existingUser) {
        (await db.run(`
          INSERT INTO users (id, email, password_hash, full_name, role, club_id, coach_id, created_at)
          VALUES (?, ?, ?, ?, 'coach', ?, ?, ?)
        `, [`usr-coach-${Date.now()}`, cleanEmail, hashPassword(tempPassword), normalizedName, clubId, coachId, todayStr()]));
        loginCreated = true;
      }
    }

    (await db.run(`
      UPDATE coach_registrations
      SET status = 'approved', approved_coach_id = ?, reviewed_at = ?
      WHERE id = ?
    `, [coachId, nowStr(), reg.id]));
res.json({ ok: true, coachId, email: cleanEmail, loginCreated, tempPassword });
  
});
});

app.post('/api/club/coach-registrations/:id/reject', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  (await db.run(`
    UPDATE coach_registrations SET status = 'rejected', reviewed_at = ?
    WHERE id = ? AND club_id = ?
  `, [nowStr(), req.params.id, clubId]));
  res.json({ ok: true });
});

// HLV (role === 'coach') TỰ CẬP NHẬT thông tin cá nhân của chính mình (chỉ đúng coach_id của mình!)
app.put('/api/club/my-coach-profile', requireClubAccess, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const myCoachId = req.auth!.coachId;
  if (!myCoachId) {
    res.status(400).json({ error: 'Tài khoản của bạn chưa gắn với hồ sơ HLV.' });
    return;
  }
  const b = req.body as Record<string, unknown>;
  const name = String(b.name || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Họ tên không được để trống.' });
    return;
  }
  (await db.run(`
    UPDATE coaches
    SET name = ?, rank = ?, phone = ?, birth_date = ?, specialty = ?,
        certificate = ?, experience_years = ?, bio = ?, photo_data = ?
    WHERE id = ? AND club_id = ?
  `, [name, String(b.rank || '').trim(), String(b.phone || '').trim(), String(b.birthDate || '').trim(), String(b.specialty || 'Karate tổng hợp').trim(), String(b.certificate || '').trim(), Number(b.experienceYears ?? 2), String(b.bio || '').trim(), typeof b.photoData === 'string' && b.photoData ? b.photoData : null, myCoachId, clubId]));
  (await db.run('UPDATE users SET full_name = ? WHERE id = ?', [name, req.auth!.userId]));
  res.json({ ok: true });
});

// Quản lý tài khoản Huấn luyện viên (chỉ Chủ nhiệm CLB mới có quyền tạo/xóa — gắn chặt với coach_id)
app.post('/api/club/coach-accounts', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const { coachId, fullName, rank, phone, email, password } = req.body as {
    coachId?: string;
    fullName?: string;
    rank?: string;
    phone?: string;
    email?: string;
    password?: string;
  };
  if (!fullName?.trim() || !email?.trim() || !password || password.length < 6) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên HLV, email và mật khẩu (tối thiểu 6 ký tự).' });
    return;
  }
  const exists = (await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email.trim()]));
  if (exists) {
    res.status(409).json({ error: 'Email này đã tồn tại trên hệ thống.' });
    return;
  }

  let finalCoachId = coachId && coachId !== '__new__' ? coachId : '';
  await withTransaction(async (db) => {
    if (!finalCoachId) {
      finalCoachId = `hlv-${Date.now().toString().slice(-6)}`;
      (await db.run(`
        INSERT INTO coaches (id, club_id, name, rank, phone, role)
        VALUES (?, ?, ?, ?, ?, 'Huấn luyện viên giảng dạy')
      `, [finalCoachId, clubId, fullName.trim().startsWith('HLV ') ? fullName.trim() : `HLV ${fullName.trim()}`, rank?.trim() || 'Đai Đen 2 Đẳng', phone?.trim() || '0905 xxx xxx']));
    }

    const id = `usr-coach-${Date.now()}`;
    (await db.run(`
      INSERT INTO users (id, email, password_hash, full_name, role, club_id, coach_id, created_at)
      VALUES (?, ?, ?, ?, 'coach', ?, ?, ?)
    `, [id, email.trim().toLowerCase(), hashPassword(password), fullName.trim(), clubId, finalCoachId, todayStr()]));
res.status(201).json({
      id,
      coachId: finalCoachId,
      email: email.trim().toLowerCase(),
      fullName: fullName.trim(),
    });
  
});
});

app.delete('/api/club/coach-accounts/:id', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  (await db.run("DELETE FROM users WHERE id = ? AND club_id = ? AND role = 'coach'", [req.params.id, clubId]));
  res.json({ ok: true });
});

app.post('/api/club/coach-accounts/:id/reset-password', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const user = (await db.get("SELECT id, email, full_name FROM users WHERE id = ? AND club_id = ? AND role = 'coach'", [req.params.id, clubId])) as { id: string; email: string; full_name: string } | undefined;

  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản HLV này.' });
    return;
  }

  const requested = (req.body as { newPassword?: string })?.newPassword?.trim();
  const newPassword =
    requested && requested.length >= 6
      ? requested
      : `Coach@${Math.floor(1000 + Math.random() * 9000)}`;

  (await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(newPassword), user.id]));
  res.json({ ok: true, email: user.email, fullName: user.full_name, newPassword });
});

// Thêm võ sinh mới + tự tạo phiếu học phí cố định tháng hiện tại
app.post('/api/club/students', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const countRow = (await db.get('SELECT COUNT(*) as cnt FROM students WHERE club_id = ?', [clubId])) as { cnt: number };
  const nextNum = String(countRow.cnt + 1).padStart(2, '0');
  const id = `vs-${clubId}-${Date.now().toString().slice(-4)}`;
  const code = `VS26${nextNum}`;
  const slug = `${clubId}-${nextNum}-${Date.now().toString().slice(-3)}`;

  const cls = (await db.get('SELECT id, name, monthly_fixed_fee FROM classes WHERE id = ? AND club_id = ?', [String(body.classId), clubId])) as { id: string; name: string; monthly_fixed_fee: number } | undefined;

  if (!cls) {
    res.status(400).json({ error: 'Lớp học không thuộc CLB này.' });
    return;
  }

  await withTransaction(async (db) => {
    (await db.run(`
      INSERT INTO students (
        id, club_id, code, full_name, birth_year, birth_date, gender, belt_id, class_id,
        parent_id, parent_name, parent_phone, medical_note, authorized_pickup, fee_status,
        sessions_this_month, absences_this_month, consecutive_absences, total_sessions_in_belt, parent_link_slug, photo_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?)
    `, [id, clubId, code, String(body.fullName || '').trim(), Number(body.birthYear) || 2016, String(body.birthDate || '01/01/2016'), String(body.gender || 'Nam'), String(body.beltId), cls.id, String(body.parentId || `ph-${Date.now()}`), String(body.parentName || '').trim(), String(body.parentPhone || '0905 000 000').trim(), String(body.medicalNote || 'Bình thường').trim(), String(body.authorizedPickup || '').trim(), String(body.feeStatus || 'unpaid'), slug, typeof body.photoData === 'string' && body.photoData ? body.photoData : null]));

    const invId = `inv-${id}`;
    const invCode = `HP1226-${String(countRow.cnt + 1).padStart(3, '0')}`;
    const isPaid = body.feeStatus === 'paid';
    (await db.run(`
      INSERT INTO tuition_invoices (id, club_id, invoice_code, month, student_id, class_id, due_date, status, paid_date, payment_method, reminder_stopped)
      VALUES (?, ?, ?, ?, ?, ?, '10/12/2026', ?, ?, ?, ?)
    `, [invId, clubId, invCode, CURRENT_MONTH_LABEL, id, cls.id, isPaid ? 'paid' : 'unpaid', isPaid ? todayStr() : null, isPaid ? 'Tiền mặt' : null, isPaid ? 1 : 0]));

    (await db.run(`
      INSERT INTO invoice_line_items (id, invoice_id, label, category, amount)
      VALUES (?, ?, ?, 'fixed_tuition', ?)
    `, [`item-${invId}-fixed`, invId, `Học phí cố định tháng ${CURRENT_MONTH_LABEL} (${cls.name})`, cls.monthly_fixed_fee]));
res.status(201).json({ id, code });
  
});
});

// Cập nhật hồ sơ võ sinh

app.post('/api/club/students/import', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const { rows } = req.body as {
    rows?: Array<{
      fullName?: string;
      birthDate?: string;
      birthYear?: number;
      gender?: string;
      beltName?: string;
      className?: string;
      parentName?: string;
      parentPhone?: string;
      medicalNote?: string;
      feeStatus?: string;
    }>;
  };

  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'Danh sách import đang trống.' });
    return;
  }

  const existingClasses = (await db.all('SELECT id, name, monthly_fixed_fee FROM classes WHERE club_id = ?', [clubId])) as Array<{ id: string; name: string; monthly_fixed_fee: number }>;

  const clubBelts = (await db.all('SELECT id, name, sort_order FROM belt_ranks WHERE club_id = ? ORDER BY sort_order ASC', [clubId])) as Array<{ id: string; name: string; sort_order: number }>;

  const defaultBeltId = clubBelts[0]?.id || `${clubId}-belt-white`;
  const countRow = (await db.get('SELECT COUNT(*) as cnt FROM students WHERE club_id = ?', [clubId])) as { cnt: number };
  let runningCount = countRow.cnt;
  let imported = 0;
  let skipped = 0;

  try {
  await withTransaction(async (db) => {
    const ensureClass = async (requestedName?: string) => {
      const cleanName = (requestedName || '').trim();
      if (cleanName) {
        const found = existingClasses.find(
          (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
        );
        if (found) return found;
      } else if (existingClasses.length > 0) {
        return existingClasses[0];
      }

      const newClassName = cleanName || 'Lớp Cơ bản';
      const newClassId = `cls-${clubId}-${Date.now().toString().slice(-4)}-${existingClasses.length + 1}`;
      const defaultFee = 300000;
      (await db.run(`
        INSERT INTO classes (id, club_id, name, belt_range, coach_id, monthly_fixed_fee, schedule_summary, court, max_capacity)
        VALUES (?, ?, ?, 'Tất cả đai', '', ?, 'Chưa xếp lịch', 'Sân chính', 30)
      `, [newClassId, clubId, newClassName, defaultFee]));
      const created = { id: newClassId, name: newClassName, monthly_fixed_fee: defaultFee };
      existingClasses.push(created);
      return created;
    };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const fullName = String(row.fullName || '').trim();
      if (!fullName) {
        skipped++;
        continue;
      }

      runningCount++;
      const nextNum = String(runningCount).padStart(2, '0');
      const uniqueSuffix = `${Date.now().toString().slice(-4)}${i}`;
      const id = `vs-${clubId}-${uniqueSuffix}`;
      const code = `VS26${nextNum}`;
      const slug = `${clubId}-${nextNum}-${uniqueSuffix}`;

      const cls = await ensureClass(row.className);
      const matchedBelt = row.beltName
        ? clubBelts.find((b) => b.name.trim().toLowerCase() === String(row.beltName).trim().toLowerCase())
        : undefined;
      const beltId = matchedBelt?.id || defaultBeltId;

      const birthDate = String(row.birthDate || '').trim() || '01/01/2016';
      const parsedYear = Number(row.birthYear) || Number(birthDate.split('/').pop()) || 2016;
      const gender = String(row.gender || '').trim().toLowerCase().startsWith('nữ') || String(row.gender || '').trim().toLowerCase() === 'nu' ? 'Nữ' : 'Nam';
      const feeStatus = String(row.feeStatus || '').trim().toLowerCase() === 'paid' || String(row.feeStatus || '').trim().toLowerCase() === 'đã đóng' ? 'paid' : 'unpaid';

      (await db.run(`
        INSERT INTO students (
          id, club_id, code, full_name, birth_year, birth_date, gender, belt_id, class_id,
          parent_id, parent_name, parent_phone, medical_note, authorized_pickup, fee_status,
          sessions_this_month, absences_this_month, consecutive_absences, total_sessions_in_belt, parent_link_slug, photo_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, 0, 0, 0, 0, ?, NULL)
      `, [id, clubId, code, fullName, parsedYear, birthDate, gender, beltId, cls.id, `ph-${uniqueSuffix}`, String(row.parentName || '').trim(), String(row.parentPhone || '').trim() || '0900 000 000', String(row.medicalNote || '').trim() || 'Bình thường', feeStatus, slug]));

      const invId = `inv-${id}`;
      const invCode = `HP1226-${String(runningCount).padStart(3, '0')}`;
      const isPaid = feeStatus === 'paid';
      (await db.run(`
        INSERT INTO tuition_invoices (id, club_id, invoice_code, month, student_id, class_id, due_date, status, paid_date, payment_method, reminder_stopped)
        VALUES (?, ?, ?, ?, ?, ?, '10/12/2026', ?, ?, ?, ?)
      `, [invId, clubId, invCode, CURRENT_MONTH_LABEL, id, cls.id, isPaid ? 'paid' : 'unpaid', isPaid ? todayStr() : null, isPaid ? 'Tiền mặt' : null, isPaid ? 1 : 0]));

      (await db.run(`
        INSERT INTO invoice_line_items (id, invoice_id, label, category, amount)
        VALUES (?, ?, ?, 'fixed_tuition', ?)
      `, [`item-${invId}-fixed`, invId, `Học phí cố định tháng ${CURRENT_MONTH_LABEL} (${cls.name})`, cls.monthly_fixed_fee]));

      imported++;
    }
res.status(201).json({ imported, skipped });
  
  });
} catch (err) {

res.status(500).json({ error: err instanceof Error ? err.message : 'Lỗi khi import danh sách võ sinh.' });
  
}
});

app.put('/api/club/students/:id', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const body = req.body as Record<string, unknown>;
  (await db.run(`
    UPDATE students
    SET full_name = ?, birth_year = ?, birth_date = ?, gender = ?, belt_id = ?, class_id = ?,
        parent_name = ?, parent_phone = ?, medical_note = ?, authorized_pickup = ?, photo_data = ?
    WHERE id = ? AND club_id = ?
  `, [String(body.fullName || '').trim(), Number(body.birthYear) || 2016, String(body.birthDate || '01/01/2016'), String(body.gender || 'Nam'), String(body.beltId), String(body.classId), String(body.parentName || '').trim(), String(body.parentPhone || '').trim(), String(body.medicalNote || 'Bình thường').trim(), String(body.authorizedPickup || '').trim(), typeof body.photoData === 'string' && body.photoData ? body.photoData : null, req.params.id, clubId]));
  res.json({ ok: true });
});

// Duyệt đơn đăng ký từ phụ huynh -> Chuyển thẳng thành võ sinh chính thức (kèm ảnh thẻ 3x4) + Phiếu học phí cố định
app.post('/api/club/registrations/:id/approve', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const reg = (await db.get('SELECT * FROM club_registrations WHERE id = ? AND club_id = ?', [req.params.id, clubId])) as Record<string, unknown> | undefined;

  if (!reg) {
    res.status(404).json({ error: 'Không tìm thấy đơn đăng ký này.' });
    return;
  }
  if (reg.status === 'approved') {
    res.status(400).json({ error: 'Đơn đăng ký này đã được duyệt trước đó.' });
    return;
  }

  const overrides = req.body as { classId?: string; beltId?: string };
  const targetClassId = overrides.classId || String(reg.class_id);
  const targetBeltId = overrides.beltId || String(reg.belt_id);

  const cls = (await db.get('SELECT id, name, monthly_fixed_fee FROM classes WHERE id = ? AND club_id = ?', [targetClassId, clubId])) as { id: string; name: string; monthly_fixed_fee: number } | undefined;

  if (!cls) {
    res.status(400).json({ error: 'Lớp xếp cho võ sinh không hợp lệ.' });
    return;
  }

  const countRow = (await db.get('SELECT COUNT(*) as cnt FROM students WHERE club_id = ?', [clubId])) as { cnt: number };
  const nextNum = String(countRow.cnt + 1).padStart(2, '0');
  const studentId = `vs-${clubId}-${Date.now().toString().slice(-4)}`;
  const code = `VS26${nextNum}`;
  const slug = `${clubId}-${nextNum}-${Date.now().toString().slice(-3)}`;

  // Kiểm tra nếu SĐT phụ huynh đã có con khác trong CLB -> tự gom chung parent_id (anh/chị/em ruột!)
  const existingParent = (await db.get("SELECT parent_id FROM students WHERE club_id = ? AND REPLACE(parent_phone, ' ', '') = REPLACE(?, ' ', '') LIMIT 1", [clubId, String(reg.parent_phone)])) as { parent_id: string } | undefined;
  const parentId = existingParent?.parent_id ?? `ph-${Date.now()}`;

  await withTransaction(async (db) => {
    (await db.run(`
      INSERT INTO students (
        id, club_id, code, full_name, birth_year, birth_date, gender, belt_id, class_id,
        parent_id, parent_name, parent_phone, medical_note, authorized_pickup, fee_status,
        sessions_this_month, absences_this_month, consecutive_absences, total_sessions_in_belt, parent_link_slug, photo_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', 0, 0, 0, 0, ?, ?)
    `, [studentId, clubId, code, String(reg.full_name), Number(reg.birth_year), String(reg.birth_date), String(reg.gender), targetBeltId, cls.id, parentId, String(reg.parent_name), String(reg.parent_phone), String(reg.medical_note), String(reg.authorized_pickup), slug, (reg.photo_data as string | null) ?? null]));

    const invId = `inv-${studentId}`;
    const invCode = `HP1226-${String(countRow.cnt + 1).padStart(3, '0')}`;
    (await db.run(`
      INSERT INTO tuition_invoices (id, club_id, invoice_code, month, student_id, class_id, due_date, status, reminder_stopped)
      VALUES (?, ?, ?, ?, ?, ?, '10/12/2026', 'unpaid', 0)
    `, [invId, clubId, invCode, CURRENT_MONTH_LABEL, studentId, cls.id]));

    (await db.run(`
      INSERT INTO invoice_line_items (id, invoice_id, label, category, amount)
      VALUES (?, ?, ?, 'fixed_tuition', ?)
    `, [`item-${invId}-fixed`, invId, `Học phí cố định tháng ${CURRENT_MONTH_LABEL} (${cls.name})`, cls.monthly_fixed_fee]));

    (await db.run(`
      UPDATE club_registrations
      SET status = 'approved', approved_student_id = ?, reviewed_at = ?, class_id = ?, belt_id = ?
      WHERE id = ?
    `, [studentId, nowStr(), cls.id, targetBeltId, reg.id]));
res.json({ ok: true, studentId, code, parentLinkSlug: slug });
  
});
});

app.post('/api/club/registrations/:id/reject', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  (await db.run(`
    UPDATE club_registrations SET status = 'rejected', reviewed_at = ?
    WHERE id = ? AND club_id = ?
  `, [nowStr(), req.params.id, clubId]));
  res.json({ ok: true });
});

// Tạo ca tập mới — CHẶN ĐỎ khi trùng đồng thời: cùng Thứ + cùng Giờ + cùng HLV + cùng Sân
// (Khác sân hoặc khác HLV vẫn xếp lịch được để 1 CLB nhiều sân / nhiều HLV vận hành linh hoạt)
app.post('/api/club/session-slots', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const { classId, dayOfWeek, startTime, endTime, court, coachId } = req.body as {
    classId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    court: string;
    coachId: string;
  };

  const cleanCourt = (court || '').trim();
  if (!classId || !cleanCourt || !coachId) {
    res.status(400).json({ error: 'Vui lòng chọn đầy đủ lớp, sân tập và HLV.' });
    return;
  }

  const exactConflicts = (await db.all(`
      SELECT s.id, s.court, s.coach_id, c.name as class_name
      FROM session_slots s
      JOIN classes c ON c.id = s.class_id
      WHERE s.club_id = ? AND s.day_of_week = ? AND s.start_time = ?
        AND LOWER(TRIM(s.court)) = LOWER(?) AND s.coach_id = ?
    `, [clubId, dayOfWeek, startTime, cleanCourt, coachId])) as {
      id: string;
      court: string;
      coach_id: string;
      class_name: string;
    }[];

  if (exactConflicts.length > 0) {
    res.status(409).json({
      error: `Chồng ca! Cùng khung giờ, cùng HLV và cùng sân "${cleanCourt}" đã có ${exactConflicts.map((c) => c.class_name).join(', ')}.`,
      conflicts: exactConflicts,
    });
    return;
  }

  const id = `slot-${Date.now()}`;
  (await db.run(`
    INSERT INTO session_slots (id, club_id, class_id, day_of_week, start_time, end_time, court, coach_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [id, clubId, classId, dayOfWeek, startTime, endTime, cleanCourt, coachId]));
  res.status(201).json({ id });
});

app.put('/api/club/session-slots/:id', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const { classId, dayOfWeek, startTime, endTime, court, coachId } = req.body as {
    classId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    court: string;
    coachId: string;
  };
  const cleanCourt = (court || '').trim();

  const exactConflicts = (await db.all(`
      SELECT s.id, c.name as class_name
      FROM session_slots s
      JOIN classes c ON c.id = s.class_id
      WHERE s.club_id = ? AND s.id != ? AND s.day_of_week = ? AND s.start_time = ?
        AND LOWER(TRIM(s.court)) = LOWER(?) AND s.coach_id = ?
    `, [clubId, req.params.id, dayOfWeek, startTime, cleanCourt, coachId])) as {
      id: string;
      class_name: string;
    }[];

  if (exactConflicts.length > 0) {
    res.status(409).json({
      error: `Chồng ca! Cùng khung giờ, cùng HLV và cùng sân "${cleanCourt}" đã có ${exactConflicts.map((c) => c.class_name).join(', ')}.`,
    });
    return;
  }

  (await db.run(`
    UPDATE session_slots
    SET class_id = ?, day_of_week = ?, start_time = ?, end_time = ?, court = ?, coach_id = ?
    WHERE id = ? AND club_id = ?
  `, [classId, dayOfWeek, startTime, endTime, cleanCourt, coachId, req.params.id, clubId]));
  res.json({ ok: true });
});

app.delete('/api/club/session-slots/:id', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  (await db.run('DELETE FROM session_slots WHERE id = ? AND club_id = ?', [req.params.id, clubId]));
  res.json({ ok: true });
});

// Lưu điểm danh & báo phụ huynh khi vắng không phép (KHÔNG liên quan tiền)
app.put('/api/club/attendance/:recordId', requireClubAccess, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const recordId = req.params.recordId;
  const { entries, markComplete } = req.body as {
    entries: Record<string, 'present' | 'excused' | 'unexcused'>;
    markComplete: boolean;
  };

  const rec = (await db.get('SELECT id, date, class_id, session_time, coach_id FROM attendance_records WHERE id = ? AND club_id = ?', [recordId, clubId])) as
    | { id: string; date: string; class_id: string; session_time: string; coach_id: string }
    | undefined;

  if (!rec) {
    res.status(404).json({ error: 'Không tìm thấy ca điểm danh.' });
    return;
  }

  // Nếu là tài khoản HLV -> CHỈ được phép điểm danh các ca tập thuộc lớp mình dạy!
  if (req.auth!.role === 'coach') {
    const myCoachId = req.auth!.coachId;
    const cls = (await db.get('SELECT coach_id FROM classes WHERE id = ? AND club_id = ?', [rec.class_id, clubId])) as { coach_id: string } | undefined;
    const ownsRecord = myCoachId && (rec.coach_id === myCoachId || cls?.coach_id === myCoachId);
    if (!ownsRecord) {
      res.status(403).json({
        error: 'Bạn chỉ được phép điểm danh các ca tập thuộc lớp mình phụ trách.',
      });
      return;
    }
  }

  await withTransaction(async (db) => {
    (await db.run('UPDATE attendance_records SET completed = ? WHERE id = ?', [markComplete ? 1 : 0, recordId]));
    const upsert = `
      INSERT INTO attendance_entries (record_id, student_id, status)
      VALUES (?, ?, ?)
      ON CONFLICT(record_id, student_id) DO UPDATE SET status = excluded.status
    `;
    for (const [stId, status] of Object.entries(entries)) {
      (await db.run(upsert, [recordId, stId, status]));
    }

});

  let notifiedCount = 0;
  if (markComplete) {
    const unexcusedIds = Object.entries(entries)
      .filter(([, st]) => st === 'unexcused')
      .map(([id]) => id);
    notifiedCount = await sendAbsenceNotifications(clubId, rec.date, rec.session_time, unexcusedIds);
  }

  res.json({ ok: true, notifiedCount });
});

// Tạo hàng loạt phiếu học phí cố định theo tháng
app.post('/api/club/invoices/generate', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const month = String((req.body as { month?: string }).month || CURRENT_MONTH_LABEL);
  const existing = new Set(
    (
      (await db.all('SELECT student_id FROM tuition_invoices WHERE club_id = ? AND month = ?', [clubId, month])) as { student_id: string }[]
    ).map((r) => r.student_id)
  );

  const students = (await db.all('SELECT id, class_id FROM students WHERE club_id = ?', [clubId])) as { id: string; class_id: string }[];
  const classMap = new Map(
    (
      (await db.all('SELECT id, name, monthly_fixed_fee FROM classes WHERE club_id = ?', [clubId])) as { id: string; name: string; monthly_fixed_fee: number }[]
    ).map((c) => [c.id, c])
  );

  const missing = students.filter((s) => !existing.has(s.id));
  if (missing.length === 0) {
    res.json({ created: 0, month });
    return;
  }

  const cleanMonth = month.replace('/', '');
  await withTransaction(async (db) => {
    const insertInv = `
      INSERT INTO tuition_invoices (id, club_id, invoice_code, month, student_id, class_id, due_date, status, reminder_stopped)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'unpaid', 0)
    `;
    const insertLine = `
      INSERT INTO invoice_line_items (id, invoice_id, label, category, amount)
      VALUES (?, ?, ?, 'fixed_tuition', ?)
    `;

    missing.forEach(async (st, idx) => {
      const cls = classMap.get(st.class_id);
      if (!cls) return;
      const invId = `inv-${cleanMonth}-${st.id}`;
      const invCode = `HP${cleanMonth}-${String(idx + 1).padStart(3, '0')}`;
      (await db.run(insertInv, [invId, clubId, invCode, month, st.id, cls.id, `10/${month}`]));
      (await db.run(insertLine, [`item-${invId}-fixed`, invId, `Học phí cố định tháng ${month} (${cls.name})`, cls.monthly_fixed_fee]));
    });

});

  res.status(201).json({ created: missing.length, month });
});

// Ghi nhận đã đóng học phí (Tiền mặt / Chuyển khoản) -> Tự dừng nhắc phí ngay!
app.post('/api/club/invoices/:id/mark-paid', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const invoiceId = req.params.id;
  const method = String((req.body as { method?: string }).method || 'Chuyển khoản VietQR');
  const inv = (await db.get('SELECT id, student_id, invoice_code FROM tuition_invoices WHERE id = ? AND club_id = ?', [invoiceId, clubId])) as { id: string; student_id: string; invoice_code: string } | undefined;

  if (!inv) {
    res.status(404).json({ error: 'Không tìm thấy phiếu học phí.' });
    return;
  }

  const st = (await db.get('SELECT full_name, parent_phone FROM students WHERE id = ?', [inv.student_id])) as { full_name: string; parent_phone: string } | undefined;

  await withTransaction(async (db) => {
    (await db.run(`
      UPDATE tuition_invoices
      SET status = 'paid', paid_date = ?, payment_method = ?, reminder_stopped = 1
      WHERE id = ?
    `, [todayStr(), method, invoiceId]));

    (await db.run(`UPDATE students SET fee_status = 'paid' WHERE id = ?`, [inv.student_id]));

    if (st) {
      (await db.run(`
        INSERT INTO reminder_logs (id, club_id, timestamp, student_id, student_name, parent_phone, channel, status, cost_vnd, note, provider_mode)
        VALUES (?, ?, ?, ?, ?, ?, 'Zalo ZNS', 'Đã dừng (đã đóng phí)', 0, ?, 'SYSTEM')
      `, [`log-paid-${Date.now()}`, clubId, nowStr(), inv.student_id, st.full_name, st.parent_phone, `Tự động dừng nhắc ngay sau khi ghi nhận đã đóng phiếu ${inv.invoice_code} (${method})`]));
    }

});

  res.json({ ok: true });
});

// Cộng khoản phụ tách dòng vào phiếu học phí
app.post('/api/club/invoices/:id/extra-items', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }

  const inv = (await db.get('SELECT id FROM tuition_invoices WHERE id = ? AND club_id = ?', [req.params.id, clubId]));
  if (!inv) {
    res.status(404).json({ error: 'Không tìm thấy phiếu học phí.' });
    return;
  }

  const { label, category, amount } = req.body as {
    label: string;
    category: string;
    amount: number;
  };
  const id = `extra-${Date.now()}`;
  (await db.run(`
    INSERT INTO invoice_line_items (id, invoice_id, label, category, amount)
    VALUES (?, ?, ?, ?, ?)
  `, [id, req.params.id, label.trim(), category || 'other', Math.round(Number(amount))]));
  res.status(201).json({ id });
});

// Giả lập Webhook ngân hàng báo tiền về cho đúng phiếu học phí này
app.post('/api/club/invoices/:id/simulate-bank-webhook', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const inv = (await db.get(`
      SELECT inv.id, inv.invoice_code, inv.month, st.code as student_code,
             (SELECT COALESCE(SUM(amount), 0) FROM invoice_line_items WHERE invoice_id = inv.id) as total
      FROM tuition_invoices inv
      JOIN students st ON st.id = inv.student_id
      WHERE inv.id = ? AND inv.club_id = ?
    `, [req.params.id, clubId])) as
    | { id: string; invoice_code: string; month: string; student_code: string; total: number }
    | undefined;

  if (!inv) {
    res.status(404).json({ error: 'Không tìm thấy phiếu học phí.' });
    return;
  }

  const txRef = `VCB${Date.now().toString().slice(-8)}`;
  const description = `HP ${inv.month.replace('/', '')} ${inv.student_code} ${inv.invoice_code}`;
  const result = await processBankTransferWebhook({
    bankTxRef: txRef,
    amount: inv.total,
    description,
  });
  res.json({ txRef, description, ...result });
});

// Nhắc phí tự động
app.patch('/api/club/reminders/milestones/:id/toggle', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  (await db.run(`
    UPDATE reminder_milestones SET enabled = CASE WHEN enabled = 1 THEN 0 ELSE 1 END
    WHERE id = ? AND club_id = ?
  `, [req.params.id, clubId]));
  res.json({ ok: true });
});

app.post('/api/club/reminders/send-one', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const { studentId, month } = req.body as { studentId: string; month?: string };
  try {
    const result = await sendTuitionReminder(clubId, studentId, month || CURRENT_MONTH_LABEL);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lỗi gửi tin nhắc' });
  }
});

app.post('/api/club/reminders/run-batch', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const month = String((req.body as { month?: string }).month || CURRENT_MONTH_LABEL);
  const summary = await runBatchReminderSweep(clubId, month);
  res.json(summary);
});

// Ghi nhận lượt nhắc Zalo cá nhân 0đ (1 chạm Copy & Mở Zalo) — vẫn áp dụng quy tắc cứng chặn nếu đã đóng phí
app.post('/api/club/reminders/log-manual-zalo', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const { studentId, month } = req.body as { studentId?: string; month?: string };
  if (!studentId) {
    res.status(400).json({ error: 'Thiếu mã võ sinh.' });
    return;
  }

  const targetMonth = month || CURRENT_MONTH_LABEL;
  const student = (await db.get('SELECT id, full_name, parent_phone FROM students WHERE id = ? AND club_id = ?', [studentId, clubId])) as { id: string; full_name: string; parent_phone: string } | undefined;

  const invoice = (await db.get('SELECT id, invoice_code, status, reminder_stopped FROM tuition_invoices WHERE student_id = ? AND club_id = ? AND month = ?', [studentId, clubId, targetMonth])) as
    | { id: string; invoice_code: string; status: string; reminder_stopped: number }
    | undefined;

  if (!student || !invoice) {
    res.status(404).json({ error: 'Không tìm thấy võ sinh hoặc phiếu học phí.' });
    return;
  }

  if (invoice.status === 'paid' || invoice.reminder_stopped === 1) {
    res.json({
      logged: false,
      stoppedBecausePaid: true,
      note: `Võ sinh ${student.full_name} đã đóng phí — hệ thống tự chặn nhắc.`,
    });
    return;
  }

  const totalRow = (await db.get('SELECT COALESCE(SUM(amount), 0) as total FROM invoice_line_items WHERE invoice_id = ?', [invoice.id])) as { total: number };
  const formattedTotal = `${totalRow.total.toLocaleString('vi-VN')}đ`;
  const note = `Nhắc Zalo 1 chạm miễn phí (0đ) — phiếu ${invoice.invoice_code} (${formattedTotal})`;

  (await db.run(`
    INSERT INTO reminder_logs (id, club_id, timestamp, student_id, student_name, parent_phone, channel, status, cost_vnd, note, provider_mode)
    VALUES (?, ?, ?, ?, ?, ?, 'Zalo cá nhân (0đ)', 'Đã gửi', 0, ?, 'FREE_1TAP')
  `, [`log-free-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, clubId, nowStr(), student.id, student.full_name, student.parent_phone, note]));

  res.json({ logged: true, stoppedBecausePaid: false, costVnd: 0, note });
});

// Thi lên đai (Tạo / Sửa / Xóa đợt thi & Thêm / Sửa / Xóa võ sinh trong đợt thi)
app.post('/api/club/belt-exams', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const b = req.body as {
    title: string;
    examDate: string;
    targetBeltIds: string[];
    targetBeltLabel: string;
    examFee: number;
    minSessionsRequired: number;
    status: string;
    location: string;
    autoPopulate?: boolean;
  };
  const id = `exam-${Date.now()}`;
  const minSessions = Math.round(Number(b.minSessionsRequired)) || 18;

  await withTransaction(async (db) => {
    (await db.run(`
      INSERT INTO belt_exams (id, club_id, title, exam_date, target_belt_ids_json, target_belt_label, exam_fee, min_sessions_required, status, location)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [id, clubId, b.title, b.examDate, JSON.stringify(b.targetBeltIds), b.targetBeltLabel, Math.round(Number(b.examFee)), minSessions, b.status || 'Sắp diễn ra', b.location]));

    if (b.autoPopulate !== false) {
      const targetSet = new Set(b.targetBeltIds);
      const clubBelts = (await db.all('SELECT id, sort_order FROM belt_ranks WHERE club_id = ? ORDER BY sort_order ASC', [clubId])) as { id: string; sort_order: number }[];
      const matching = (
        (await db.all('SELECT id, belt_id, total_sessions_in_belt FROM students WHERE club_id = ?', [clubId])) as { id: string; belt_id: string; total_sessions_in_belt: number }[]
      ).filter((s) => targetSet.has(s.belt_id));

      const insCand = `
        INSERT OR IGNORE INTO belt_exam_candidates (
          id, exam_id, club_id, student_id, current_belt_id, target_belt_id, eligibility, exam_result, note
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', '')
      `;
      for (const st of matching) {
        const curIdx = clubBelts.findIndex((x) => x.id === st.belt_id);
        const nextBeltId = clubBelts[curIdx + 1]?.id ?? st.belt_id;
        const elig = st.total_sessions_in_belt >= minSessions ? 'eligible' : 'ineligible';
        (await db.run(insCand, [`cand-${id}-${st.id}`, id, clubId, st.id, st.belt_id, nextBeltId, elig]));
      }
    }
res.status(201).json({ id });
  
});
});

app.put('/api/club/belt-exams/:id', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const b = req.body as {
    title: string;
    examDate: string;
    targetBeltLabel: string;
    examFee: number;
    minSessionsRequired: number;
    status: string;
    location: string;
  };
  (await db.run(`
    UPDATE belt_exams
    SET title = ?, exam_date = ?, target_belt_label = ?, exam_fee = ?,
        min_sessions_required = ?, status = ?, location = ?
    WHERE id = ? AND club_id = ?
  `, [b.title, b.examDate, b.targetBeltLabel, Math.round(Number(b.examFee)), Math.round(Number(b.minSessionsRequired)), b.status, b.location, req.params.id, clubId]));
  res.json({ ok: true });
});

app.delete('/api/club/belt-exams/:id', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  (await db.run('DELETE FROM belt_exams WHERE id = ? AND club_id = ?', [req.params.id, clubId]));
  res.json({ ok: true });
});

// Thêm võ sinh vào danh sách đợt thi lên đai
app.post('/api/club/belt-exams/:id/candidates', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const exam = (await db.get('SELECT id FROM belt_exams WHERE id = ? AND club_id = ?', [req.params.id, clubId]));
  if (!exam) {
    res.status(404).json({ error: 'Không tìm thấy đợt thi lên đai.' });
    return;
  }

  const { studentId, targetBeltId, eligibility, note } = req.body as {
    studentId?: string;
    targetBeltId?: string;
    eligibility?: string;
    note?: string;
  };
  if (!studentId) {
    res.status(400).json({ error: 'Vui lòng chọn võ sinh cần thêm vào đợt thi.' });
    return;
  }

  const student = (await db.get('SELECT id, belt_id FROM students WHERE id = ? AND club_id = ?', [studentId, clubId])) as { id: string; belt_id: string } | undefined;
  if (!student) {
    res.status(404).json({ error: 'Không tìm thấy võ sinh này trong CLB.' });
    return;
  }

  const dup = (await db.get('SELECT id FROM belt_exam_candidates WHERE exam_id = ? AND student_id = ?', [req.params.id, studentId]));
  if (dup) {
    res.status(409).json({ error: 'Võ sinh này đã có trong danh sách đợt thi.' });
    return;
  }

  const id = `cand-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  (await db.run(`
    INSERT INTO belt_exam_candidates (
      id, exam_id, club_id, student_id, current_belt_id, target_belt_id, eligibility, exam_result, note
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `, [id, req.params.id, clubId, student.id, student.belt_id, targetBeltId || student.belt_id, eligibility || 'eligible', (note || '').trim()]));
  res.status(201).json({ id });
});

// Sửa thông tin võ sinh trong đợt thi (đai đích, xét điều kiện, kết quả thi, ghi chú + tùy chọn nâng đai khi Đạt)
app.put('/api/club/belt-exams/:examId/candidates/:candId', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  const cand = (await db.get('SELECT id, student_id FROM belt_exam_candidates WHERE id = ? AND exam_id = ? AND club_id = ?', [req.params.candId, req.params.examId, clubId])) as
    | { id: string; student_id: string }
    | undefined;
  if (!cand) {
    res.status(404).json({ error: 'Không tìm thấy võ sinh trong đợt thi này.' });
    return;
  }

  const { targetBeltId, eligibility, examResult, note, upgradeStudentBelt } = req.body as {
    targetBeltId?: string;
    eligibility?: string;
    examResult?: string;
    note?: string;
    upgradeStudentBelt?: boolean;
  };

  await withTransaction(async (db) => {
    (await db.run(`
      UPDATE belt_exam_candidates
      SET target_belt_id = ?, eligibility = ?, exam_result = ?, note = ?
      WHERE id = ?
    `, [targetBeltId || 'belt-yellow', eligibility || 'eligible', examResult || 'pending', (note || '').trim(), cand.id]));

    if (upgradeStudentBelt && examResult === 'passed' && targetBeltId) {
      (await db.run('UPDATE students SET belt_id = ? WHERE id = ? AND club_id = ?', [targetBeltId, cand.student_id, clubId]));
    }
res.json({ ok: true });
  
});
});

// Xóa võ sinh khỏi đợt thi lên đai
app.delete('/api/club/belt-exams/:examId/candidates/:candId', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const writable = await ensureClubWritable(clubId);
  if (!writable.ok) {
    res.status(403).json({ error: writable.error });
    return;
  }
  (await db.run('DELETE FROM belt_exam_candidates WHERE id = ? AND exam_id = ? AND club_id = ?', [req.params.candId, req.params.examId, clubId]));
  res.json({ ok: true });
});

app.post('/api/club/belt-exams/:id/apply-fee', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const exam = (await db.get('SELECT * FROM belt_exams WHERE id = ? AND club_id = ?', [req.params.id, clubId])) as
    | {
        id: string;
        exam_date: string;
        exam_fee: number;
      }
    | undefined;

  if (!exam) {
    res.status(404).json({ error: 'Không tìm thấy đợt thi lên đai.' });
    return;
  }

  const eligible = (await db.all(`
      SELECT student_id FROM belt_exam_candidates
      WHERE exam_id = ? AND club_id = ? AND eligibility IN ('eligible', 'special')
    `, [exam.id, clubId])) as { student_id: string }[];

  let addedCount = 0;
  await withTransaction(async (db) => {
    for (const row of eligible) {
      const inv = (await db.get('SELECT id FROM tuition_invoices WHERE student_id = ? AND club_id = ? AND month = ?', [row.student_id, clubId, CURRENT_MONTH_LABEL])) as { id: string } | undefined;
      if (!inv) continue;
      const already = (await db.get(`SELECT id FROM invoice_line_items WHERE invoice_id = ? AND category = 'belt_exam'`, [inv.id]));
      if (already) continue;
      (await db.run(`
        INSERT INTO invoice_line_items (id, invoice_id, label, category, amount)
        VALUES (?, ?, ?, 'belt_exam', ?)
      `, [`exam-fee-${row.student_id}-${Date.now()}`, inv.id, `Phí thi lên đai (${exam.exam_date})`, exam.exam_fee]));
      addedCount += 1;
    }

});

  res.json({ addedCount, examFee: exam.exam_fee });
});

// Cài đặt CLB & Hệ cấp đai
app.put('/api/club/settings', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const s = req.body as Record<string, string>;
  (await db.run(`
    UPDATE clubs
    SET club_name = ?, tagline = ?, address = ?, owner_phone = ?, email = ?, zalo_link = ?,
        bank_bin = ?, bank_name = ?, bank_account_number = ?, bank_account_holder = ?,
        transfer_template = ?, reminder_template = ?, absence_notice_template = ?
    WHERE id = ?
  `, [s.clubName, s.tagline || '', s.address, s.phone, s.email, s.zaloLink, s.bankBin || '970436', s.bankName, s.bankAccountNumber, s.bankAccountHolder, s.transferTemplate, s.reminderTemplate, s.absenceNoticeTemplate, clubId]));
  res.json({ ok: true });
});

app.put('/api/club/belt-ranks', requireClubOwner, async (req: AuthedRequest, res) => {
  const clubId = req.auth!.clubId!;
  const ranks = req.body as {
    id: string;
    name: string;
    colorKey: string;
    order: number;
    minSessionsRequired: number;
  }[];
  await withTransaction(async (db) => {
    (await db.run('DELETE FROM belt_ranks WHERE club_id = ?', [clubId]));
    const ins = `
      INSERT INTO belt_ranks (id, club_id, name, color_key, sort_order, min_sessions_required)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    for (const r of ranks) {
      (await db.run(ins, [r.id, clubId, r.name, r.colorKey, r.order, r.minSessionsRequired]));
    }

});
  res.json({ ok: true });
});

// ============================================================================
// 6. PLATFORM ADMIN API (/api/admin/* — Quản trị CLB, TK HLV, Doanh thu, Truy cập, Liên hệ)
// ============================================================================
app.get('/api/admin/bootstrap', requireAdmin, async (_req, res) => {
  const cfgRows = (await db.all('SELECT key, value FROM system_config')) as {
    key: string;
    value: string;
  }[];
  const systemConfig: Record<string, string> = {};
  for (const r of cfgRows) systemConfig[r.key] = r.value;

  const defaultCoachFee = Number(systemConfig.defaultCoachMonthlyFee || 150000);
  const defaultClubFee = Number(systemConfig.defaultClubMonthlyFee || 300000);

  const clubs = (await Promise.all((
    (await db.all('SELECT * FROM clubs ORDER BY rowid ASC')) as Record<string, unknown>[]
  ).map(async (c) => {
    const clubId = String(c.id);
    const cnt = (await db.get('SELECT COUNT(*) as cnt FROM students WHERE club_id = ?', [clubId])) as { cnt: number };
    const coachAccCnt = (await db.get("SELECT COUNT(*) as cnt FROM users WHERE club_id = ? AND role = 'coach'", [clubId])) as { cnt: number };
    const ownerRow = (await db.get("SELECT email FROM users WHERE club_id = ? AND role = 'club_owner' LIMIT 1", [clubId])) as { email: string } | undefined;
    const daysLeft = daysUntilVnDate(String(c.expires_at || ''));
    return {
      id: clubId,
      slug: c.slug,
      clubName: c.club_name,
      ownerName: c.owner_name,
      ownerPhone: c.owner_phone,
      ownerEmail: ownerRow?.email || c.email || '',
      city: c.city,
      createdAt: c.created_at,
      expiresAt: c.expires_at,
      status: c.status,
      monthlyFee: Number(c.monthly_fee ?? 0),
      packageId: String(c.package_id || ''),
      packageName: String(c.package_name || ''),
      maxStudents: Number(c.max_students || 0),
      billingCycle: (String(c.billing_cycle || 'year') === 'lifetime' ? 'lifetime' : 'year') as 'year' | 'lifetime',
      packagePrice: Number(c.package_price || 0),
      studentCount: cnt.cnt,
      coachAccountCount: coachAccCnt.cnt,
      daysRemaining: daysLeft,
      isExpiringSoon: daysLeft >= 0 && daysLeft <= 15 && c.status !== 'locked',
      features: JSON.parse(String(c.features_json)),
    };
  })));

  // Toàn bộ tài khoản HLV trên tất cả các CLB
  const coachUsers = (await Promise.all((
    (await db.all(`
        SELECT
          u.id, u.email, u.full_name, u.club_id, u.coach_id, u.created_at,
          u.account_status, u.expires_at, u.monthly_fee, u.last_login_at,
          c.club_name,
          ch.name as coach_name, ch.phone as coach_phone, ch.rank as coach_rank
        FROM users u
        LEFT JOIN clubs c ON c.id = u.club_id
        LEFT JOIN coaches ch ON ch.id = u.coach_id
        WHERE u.role = 'coach'
        ORDER BY u.rowid DESC
      `)) as Record<string, unknown>[]
  ).map(async (u) => {
    const coachId = u.coach_id ? String(u.coach_id) : null;
    const classCnt = coachId
      ? ((await db.get('SELECT COUNT(*) as cnt FROM classes WHERE coach_id = ?', [coachId])) as { cnt: number }).cnt
      : 0;
    const expiresAt = String(u.expires_at || '31/03/2027');
    const daysLeft = daysUntilVnDate(expiresAt);
    const rawStatus = String(u.account_status || 'active');
    const effectiveStatus =
      rawStatus === 'locked'
        ? 'locked'
        : rawStatus === 'expired' || daysLeft < 0
        ? 'expired'
        : 'active';
    return {
      id: String(u.id),
      email: String(u.email),
      fullName: String(u.full_name),
      phone: String(u.coach_phone || ''),
      clubId: String(u.club_id || ''),
      clubName: String(u.club_name || 'Chưa gán CLB'),
      coachId,
      coachName: String(u.coach_name || u.full_name),
      coachRank: String(u.coach_rank || 'HLV'),
      classCount: classCnt,
      accountStatus: effectiveStatus as 'active' | 'locked' | 'expired',
      expiresAt,
      monthlyFee: Number(u.monthly_fee ?? defaultCoachFee),
      createdAt: String(u.created_at || ''),
      lastLoginAt: String(u.last_login_at || ''),
      daysRemaining: daysLeft,
      isExpiringSoon: effectiveStatus === 'active' && daysLeft >= 0 && daysLeft <= 15,
    };
  })));

  // Các hồ sơ HLV chưa có tài khoản đăng nhập (để Admin chọn cấp nhanh)
  const linkedCoachIds = new Set(coachUsers.map((u) => u.coachId).filter(Boolean));
  const coachesWithoutAccount = (
    (await db.all(`
        SELECT ch.id, ch.club_id, ch.name, ch.phone, ch.email, ch.rank, c.club_name
        FROM coaches ch
        LEFT JOIN clubs c ON c.id = ch.club_id
        ORDER BY c.club_name ASC, ch.name ASC
      `)) as Record<string, unknown>[]
  )
    .filter((ch) => !linkedCoachIds.has(String(ch.id)))
    .map((ch) => ({
      id: String(ch.id),
      clubId: String(ch.club_id),
      clubName: String(ch.club_name || ''),
      name: String(ch.name),
      phone: String(ch.phone || ''),
      email: String(ch.email || ''),
      rank: String(ch.rank || ''),
    }));

  // Thống kê truy cập THẬT 100% từ bảng traffic_events
  const allTraffic = (await db.all('SELECT id, created_at, date_label, area, source, club_id, path, device FROM traffic_events ORDER BY id DESC')) as {
      id: number;
      created_at: string;
      date_label: string;
      area: string;
      source: string;
      club_id: string | null;
      path: string;
      device: string;
    }[];

  const todayLabel = todayStr().slice(0, 5);
  const visitAreas = new Set(['landing', 'club_public', 'parent_link', 'registration']);
  const pageVisits = allTraffic.filter((t) => visitAreas.has(t.area));
  const contactCallClicks = allTraffic.filter((t) => t.area === 'contact_call').length;
  const contactZaloClicks = allTraffic.filter((t) => t.area === 'contact_zalo').length;

  // Xây biểu đồ 7 ngày gần nhất từ SQLite thật
  const last7Labels: string[] = [];
  const nowDt = new Date();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(nowDt.getTime() - i * 86400000);
    last7Labels.push(`${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}`);
  }
  const last7Set = new Set(last7Labels);

  const trafficChart = last7Labels.map((dateLabel) => {
    const dayEvents = pageVisits.filter((t) => t.date_label === dateLabel);
    return {
      date: dateLabel,
      landing: dayEvents.filter((t) => t.area === 'landing').length,
      clubPublic: dayEvents.filter((t) => t.area === 'club_public').length,
      parentLink: dayEvents.filter((t) => t.area === 'parent_link').length,
      registration: dayEvents.filter((t) => t.area === 'registration').length,
    };
  });

  // Nguồn truy cập thật
  const sourceCounts = new Map<string, number>();
  for (const t of pageVisits) {
    const s = t.source || 'Truy cập trực tiếp';
    sourceCounts.set(s, (sourceCounts.get(s) || 0) + 1);
  }
  const totalPageVisits = pageVisits.length;
  const trafficSources = Array.from(sourceCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([source, visits]) => ({
      source,
      visits,
      share: totalPageVisits > 0 ? Math.round((visits / totalPageVisits) * 100) : 0,
    }));

  const mobileCount = pageVisits.filter((t) => t.device === 'Mobile').length;
  const trafficSummary = {
    totalVisits: totalPageVisits,
    todayVisits: pageVisits.filter((t) => t.date_label === todayLabel).length,
    last7DaysVisits: pageVisits.filter((t) => last7Set.has(t.date_label)).length,
    landingVisits: pageVisits.filter((t) => t.area === 'landing').length,
    clubPublicVisits: pageVisits.filter((t) => t.area === 'club_public').length,
    parentLinkVisits: pageVisits.filter((t) => t.area === 'parent_link').length,
    registrationVisits: pageVisits.filter((t) => t.area === 'registration').length,
    contactCallClicks,
    contactZaloClicks,
    mobileShare: totalPageVisits > 0 ? Math.round((mobileCount / totalPageVisits) * 100) : 0,
    recentVisits: allTraffic.slice(0, 20).map((t) => ({
      id: t.id,
      createdAt: t.created_at,
      area: t.area,
      source: t.source,
      path: t.path || '/',
      device: t.device || 'Desktop',
    })),
  };

  // Thống kê doanh thu nền tảng từ bảng platform_payments
  const platformPayments = (
    (await db.all('SELECT * FROM platform_payments ORDER BY rowid DESC LIMIT 200')) as Record<string, unknown>[]
  ).map((p) => ({
    id: String(p.id),
    paidAt: String(p.paid_at),
    billingMonth: String(p.billing_month),
    targetType: String(p.target_type) as 'coach' | 'club',
    targetId: String(p.target_id),
    targetName: String(p.target_name),
    clubId: p.club_id ? String(p.club_id) : null,
    clubName: String(p.club_name || ''),
    actionType: String(p.action_type) as 'new_account' | 'renewal' | 'manual',
    months: Number(p.months || 1),
    unitPrice: Number(p.unit_price || 0),
    amount: Number(p.amount || 0),
    paymentMethod: String(p.payment_method || 'Chuyển khoản'),
    note: String(p.note || ''),
    recordedBy: String(p.recorded_by || 'Admin'),
    packageId: String(p.package_id || ''),
    packageName: String(p.package_name || ''),
    billingCycle: String(p.billing_cycle || ''),
  }));

  const curMonth = currentMonthStr();
  const totalRevenue = platformPayments.reduce((s, p) => s + p.amount, 0);
  const currentMonthRevenue = platformPayments
    .filter((p) => p.billingMonth === curMonth)
    .reduce((s, p) => s + p.amount, 0);
  const coachRevenue = platformPayments
    .filter((p) => p.targetType === 'coach')
    .reduce((s, p) => s + p.amount, 0);
  const clubRevenue = platformPayments
    .filter((p) => p.targetType === 'club')
    .reduce((s, p) => s + p.amount, 0);
  const annualPackageRevenue = platformPayments
    .filter((p) => p.billingCycle === 'year')
    .reduce((s, p) => s + p.amount, 0);
  const lifetimePackageRevenue = platformPayments
    .filter((p) => p.billingCycle === 'lifetime')
    .reduce((s, p) => s + p.amount, 0);

  const activeAnnualClubs = clubs.filter(
    (c) => c.status === 'active' && c.billingCycle === 'year' && c.packagePrice > 0
  );
  const activeLifetimeClubs = clubs.filter(
    (c) => c.status === 'active' && c.billingCycle === 'lifetime'
  );
  const estimatedAnnualArr = activeAnnualClubs.reduce((s, c) => s + c.packagePrice, 0);
  const estimatedMonthlyMrr = Math.round(estimatedAnnualArr / 12);

  // Biểu đồ doanh thu 6 tháng gần nhất
  const monthlyChart: {
    month: string;
    annualRevenue: number;
    lifetimeRevenue: number;
    coachRevenue: number;
    clubRevenue: number;
    total: number;
  }[] = [];
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(nowDt.getFullYear(), nowDt.getMonth() - i, 1);
    const mStr = `${pad2(dt.getMonth() + 1)}/${dt.getFullYear()}`;
    const mPays = platformPayments.filter((p) => p.billingMonth === mStr);
    const annRev = mPays.filter((p) => p.billingCycle === 'year').reduce((s, p) => s + p.amount, 0);
    const lifeRev = mPays.filter((p) => p.billingCycle === 'lifetime').reduce((s, p) => s + p.amount, 0);
    const cRev = mPays.filter((p) => p.targetType === 'coach').reduce((s, p) => s + p.amount, 0);
    const clRev = mPays.filter((p) => p.targetType === 'club').reduce((s, p) => s + p.amount, 0);
    monthlyChart.push({
      month: mStr,
      annualRevenue: annRev,
      lifetimeRevenue: lifeRev,
      coachRevenue: cRev,
      clubRevenue: clRev,
      total: mPays.reduce((s, p) => s + p.amount, 0),
    });
  }

  const expiringSoonClubs = clubs.filter((c) => c.isExpiringSoon).length;

  const revenueSummary = {
    currentMonth: curMonth,
    currentMonthRevenue,
    totalRevenue,
    estimatedMonthlyMrr,
    estimatedAnnualArr,
    annualPackageRevenue,
    lifetimePackageRevenue,
    activeAnnualClubsCount: activeAnnualClubs.length,
    activeLifetimeClubsCount: activeLifetimeClubs.length,
    coachRevenue,
    clubRevenue,
    transactionCount: platformPayments.length,
    expiringSoonCount: expiringSoonClubs,
    monthlyChart,
  };

  const reminderLogs = (
    (await db.all(`
        SELECT l.*, c.club_name
        FROM reminder_logs l
        LEFT JOIN clubs c ON c.id = l.club_id
        ORDER BY l.rowid DESC LIMIT 100
      `)) as Record<string, unknown>[]
  ).map((l) => ({
    id: l.id,
    timestamp: l.timestamp,
    clubName: l.club_name || 'CLB Karate [Mẫu]',
    studentId: l.student_id,
    studentName: l.student_name,
    parentPhone: l.parent_phone,
    channel: l.channel,
    status: l.status,
    costVnd: l.cost_vnd,
    note: l.note,
    providerMode: l.provider_mode,
  }));

  const auditLogs = (
    (await db.all('SELECT * FROM admin_audit_logs ORDER BY rowid DESC LIMIT 100')) as Record<string, unknown>[]
  ).map((a) => ({
    id: a.id,
    timestamp: a.timestamp,
    actor: a.actor,
    action: a.action,
    targetClub: a.target_club,
    detail: a.detail,
  }));

  const consultationLeads = (await db.all('SELECT * FROM consultation_leads ORDER BY rowid DESC LIMIT 100')) as Record<string, unknown>[];

  const totalLeads = consultationLeads.length;
  const newLeads = consultationLeads.filter((l) => l.status === 'Mới').length;
  const contactedLeads = consultationLeads.filter((l) => l.status === 'Đã liên hệ Zalo').length;
  const convertedLeads = consultationLeads.filter(
    (l) => l.status === 'Đã cấp dùng thử' || l.status === 'Đã chuyển đổi'
  ).length;

  const contactSummary = {
    hotline: systemConfig.supportHotline || '0336440523',
    totalLeads,
    newLeads,
    contactedLeads,
    convertedLeads,
    conversionRate: totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 100) : 0,
    callClicks: contactCallClicks,
    zaloClicks: contactZaloClicks,
  };

  const bankTransactions = (await db.all('SELECT * FROM bank_transactions ORDER BY rowid DESC LIMIT 50'));

  res.json({
    clubAccounts: clubs,
    coachUsers,
    coachesWithoutAccount,
    platformPayments,
    revenueSummary,
    trafficSummary,
    contactSummary,
    trafficChart,
    trafficSources: trafficSources.length > 0 ? trafficSources : ADMIN_TRAFFIC_SOURCES,
    systemConfig,
    reminderLogs,
    auditLogs,
    consultationLeads,
    bankTransactions,
    messagingStatus: getMessagingStatus(),
  });
});

// ---- QUẢN LÝ TÀI KHOẢN HUẤN LUYỆN VIÊN (Cấp mới, Gia hạn + Thu phí, Khóa/Mở, Reset MK, Thu hồi) ----
app.post('/api/admin/coaches/accounts', requireAdmin, async (req: AuthedRequest, res) => {
  const {
    clubId,
    coachId,
    fullName,
    phone,
    rank,
    email,
    password,
    monthlyFee,
    months,
    collectPayment,
    paymentMethod,
    note,
  } = req.body as {
    clubId?: string;
    coachId?: string;
    fullName?: string;
    phone?: string;
    rank?: string;
    email?: string;
    password?: string;
    monthlyFee?: number;
    months?: number;
    collectPayment?: boolean;
    paymentMethod?: string;
    note?: string;
  };

  if (!clubId) {
    res.status(400).json({ error: 'Vui lòng chọn CLB cho tài khoản HLV.' });
    return;
  }
  const club = (await db.get('SELECT id, club_name FROM clubs WHERE id = ?', [clubId])) as { id: string; club_name: string } | undefined;
  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy CLB đã chọn.' });
    return;
  }

  let resolvedCoachId = coachId || '';
  let resolvedName = (fullName || '').trim();
  let resolvedPhone = (phone || '').trim();
  let resolvedEmail = (email || '').trim().toLowerCase();

  if (resolvedCoachId) {
    const existingCoach = (await db.get('SELECT id, name, phone, email FROM coaches WHERE id = ? AND club_id = ?', [resolvedCoachId, clubId])) as { id: string; name: string; phone: string; email: string } | undefined;
    if (!existingCoach) {
      res.status(404).json({ error: 'Không tìm thấy hồ sơ HLV thuộc CLB này.' });
      return;
    }
    const alreadyLinked = (await db.get("SELECT id FROM users WHERE coach_id = ? AND role = 'coach'", [resolvedCoachId]));
    if (alreadyLinked) {
      res.status(409).json({ error: 'HLV này đã có tài khoản đăng nhập rồi.' });
      return;
    }
    resolvedName = resolvedName || existingCoach.name;
    resolvedPhone = resolvedPhone || existingCoach.phone;
    resolvedEmail = resolvedEmail || (existingCoach.email || '').trim().toLowerCase();
  } else {
    if (!resolvedName) {
      res.status(400).json({ error: 'Vui lòng nhập họ tên Huấn luyện viên.' });
      return;
    }
  }

  if (!resolvedEmail) {
    const slugName = resolvedName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .replace(/[^a-zA-Z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .toLowerCase();
    resolvedEmail = `${slugName || 'hlv'}.${Date.now().toString().slice(-4)}@clb-karate.vn`;
  }

  const emailTaken = (await db.get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [resolvedEmail]));
  if (emailTaken) {
    res.status(409).json({ error: `Email "${resolvedEmail}" đã tồn tại trên hệ thống.` });
    return;
  }

  const tempPassword = (password && password.trim().length >= 6)
    ? password.trim()
    : `Coach@${Math.floor(1000 + Math.random() * 9000)}`;
  const safeMonths = Math.max(1, Number(months) || 1);
  const safeFee = Math.max(0, Number(monthlyFee) || 150000);
  const expiresAt = addMonthsToVnDate(null, safeMonths);
  const userId = `usr-coach-${Date.now()}`;

  await withTransaction(async (db) => {
    if (!resolvedCoachId) {
      resolvedCoachId = `hlv-${Date.now()}`;
      (await db.run(`
        INSERT INTO coaches (id, club_id, name, rank, phone, email, role, status)
        VALUES (?, ?, ?, ?, ?, ?, 'Huấn luyện viên giảng dạy', 'active')
      `, [resolvedCoachId, clubId, resolvedName, (rank || 'Đai Đen 2 Đẳng').trim(), resolvedPhone || '0905 000 000', resolvedEmail]));
    }

    (await db.run(`
      INSERT INTO users (
        id, email, password_hash, full_name, role, club_id, coach_id,
        created_at, account_status, expires_at, monthly_fee
      ) VALUES (?, ?, ?, ?, 'coach', ?, ?, ?, 'active', ?, ?)
    `, [userId, resolvedEmail, hashPassword(tempPassword), resolvedName, clubId, resolvedCoachId, todayStr(), expiresAt, safeFee]));

    const totalAmount = safeFee * safeMonths;
    if (collectPayment !== false && totalAmount > 0) {
      (await db.run(`
        INSERT INTO platform_payments (
          id, paid_at, billing_month, target_type, target_id, target_name,
          club_id, club_name, action_type, months, unit_price, amount,
          payment_method, note, recorded_by
        ) VALUES (?, ?, ?, 'coach', ?, ?, ?, ?, 'new_account', ?, ?, ?, ?, ?, ?)
      `, [`pay-${Date.now()}`, nowStr(), currentMonthStr(), userId, resolvedName, clubId, club.club_name, safeMonths, safeFee, totalAmount, paymentMethod || 'Chuyển khoản', (note || '').trim() || `Cấp mới TK HLV (${safeMonths} tháng, hạn ${expiresAt})`, req.auth!.fullName]));
    }

    await writeAudit(
      req.auth!.fullName,
      'Cấp tài khoản HLV',
      club.club_name,
      `Cấp TK ${resolvedEmail} cho ${resolvedName} • ${safeMonths} tháng (hạn ${expiresAt}) • Phí ${safeFee.toLocaleString('vi-VN')}đ/tháng`
    );
res.status(201).json({
      id: userId,
      coachId: resolvedCoachId,
      email: resolvedEmail,
      tempPassword,
      fullName: resolvedName,
      phone: resolvedPhone,
      expiresAt,
      amount: collectPayment !== false ? totalAmount : 0,
    });
  
});
});

app.post('/api/admin/coaches/accounts/:userId/renew', requireAdmin, async (req: AuthedRequest, res) => {
  const { months, amount, monthlyFee, paymentMethod, note } = req.body as {
    months?: number;
    amount?: number;
    monthlyFee?: number;
    paymentMethod?: string;
    note?: string;
  };
  const user = (await db.get(`
      SELECT u.id, u.full_name, u.email, u.club_id, u.expires_at, u.monthly_fee, c.club_name
      FROM users u
      LEFT JOIN clubs c ON c.id = u.club_id
      WHERE u.id = ? AND u.role = 'coach'
    `, [req.params.userId])) as
    | {
        id: string;
        full_name: string;
        email: string;
        club_id: string | null;
        expires_at: string;
        monthly_fee: number;
        club_name: string | null;
      }
    | undefined;

  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản HLV.' });
    return;
  }

  const safeMonths = Math.max(1, Number(months) || 1);
  const unitPrice = monthlyFee !== undefined ? Math.max(0, Number(monthlyFee)) : Number(user.monthly_fee || 150000);
  const totalAmount = amount !== undefined ? Math.max(0, Number(amount)) : unitPrice * safeMonths;
  const nextExpires = addMonthsToVnDate(user.expires_at, safeMonths);

  await withTransaction(async (db) => {
    (await db.run(`
      UPDATE users SET expires_at = ?, account_status = 'active', monthly_fee = ?
      WHERE id = ?
    `, [nextExpires, unitPrice, user.id]));

    if (totalAmount > 0) {
      (await db.run(`
        INSERT INTO platform_payments (
          id, paid_at, billing_month, target_type, target_id, target_name,
          club_id, club_name, action_type, months, unit_price, amount,
          payment_method, note, recorded_by
        ) VALUES (?, ?, ?, 'coach', ?, ?, ?, ?, 'renewal', ?, ?, ?, ?, ?, ?)
      `, [`pay-${Date.now()}`, nowStr(), currentMonthStr(), user.id, user.full_name, user.club_id, user.club_name || '', safeMonths, unitPrice, totalAmount, paymentMethod || 'Chuyển khoản', (note || '').trim() || `Gia hạn TK HLV ${safeMonths} tháng (đến ${nextExpires})`, req.auth!.fullName]));
    }

    await writeAudit(
      req.auth!.fullName,
      'Gia hạn tài khoản HLV',
      user.club_name || user.full_name,
      `${user.full_name} (${user.email}) +${safeMonths} tháng -> hạn mới ${nextExpires} • Thu ${totalAmount.toLocaleString('vi-VN')}đ`
    );
res.json({ ok: true, expiresAt: nextExpires, amount: totalAmount });
  
});
});

app.patch('/api/admin/coaches/accounts/:userId', requireAdmin, async (req: AuthedRequest, res) => {
  const { accountStatus, monthlyFee, expiresAt } = req.body as {
    accountStatus?: 'active' | 'locked' | 'expired';
    monthlyFee?: number;
    expiresAt?: string;
  };
  const user = (await db.get(`
      SELECT u.id, u.full_name, u.email, u.account_status, u.monthly_fee, u.expires_at, c.club_name
      FROM users u
      LEFT JOIN clubs c ON c.id = u.club_id
      WHERE u.id = ? AND u.role = 'coach'
    `, [req.params.userId])) as
    | {
        id: string;
        full_name: string;
        email: string;
        account_status: string;
        monthly_fee: number;
        expires_at: string;
        club_name: string | null;
      }
    | undefined;

  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản HLV.' });
    return;
  }

  const nextStatus = accountStatus || user.account_status || 'active';
  const nextFee = monthlyFee !== undefined ? Math.max(0, Number(monthlyFee)) : Number(user.monthly_fee || 150000);
  const nextExp = expiresAt || user.expires_at || '31/03/2027';

  (await db.run(`
    UPDATE users SET account_status = ?, monthly_fee = ?, expires_at = ?
    WHERE id = ?
  `, [nextStatus, nextFee, nextExp, user.id]));

  await writeAudit(
    req.auth!.fullName,
    nextStatus === 'locked' ? 'Khóa tài khoản HLV' : 'Cập nhật tài khoản HLV',
    user.club_name || user.full_name,
    `${user.full_name} (${user.email}) • Trạng thái: ${nextStatus} • Phí: ${nextFee.toLocaleString('vi-VN')}đ/tháng • Hạn: ${nextExp}`
  );
  res.json({ ok: true });
});

app.post('/api/admin/coaches/accounts/:userId/reset-password', requireAdmin, async (req: AuthedRequest, res) => {
  const user = (await db.get(`
      SELECT u.id, u.full_name, u.email, c.club_name
      FROM users u
      LEFT JOIN clubs c ON c.id = u.club_id
      WHERE u.id = ? AND u.role = 'coach'
    `, [req.params.userId])) as { id: string; full_name: string; email: string; club_name: string | null } | undefined;

  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản HLV.' });
    return;
  }
  const tempPassword = `Coach@${Math.floor(1000 + Math.random() * 9000)}`;
  (await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(tempPassword), user.id]));

  await writeAudit(
    req.auth!.fullName,
    'Đặt lại mật khẩu HLV',
    user.club_name || user.full_name,
    `Cấp mật khẩu tạm mới cho ${user.full_name} (${user.email})`
  );
  res.json({ ok: true, tempPassword, email: user.email, fullName: user.full_name });
});

app.delete('/api/admin/coaches/accounts/:userId', requireAdmin, async (req: AuthedRequest, res) => {
  const user = (await db.get(`
      SELECT u.id, u.full_name, u.email, c.club_name
      FROM users u
      LEFT JOIN clubs c ON c.id = u.club_id
      WHERE u.id = ? AND u.role = 'coach'
    `, [req.params.userId])) as { id: string; full_name: string; email: string; club_name: string | null } | undefined;

  if (!user) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản HLV.' });
    return;
  }
  (await db.run("DELETE FROM users WHERE id = ? AND role = 'coach'", [user.id]));

  await writeAudit(
    req.auth!.fullName,
    'Thu hồi tài khoản HLV',
    user.club_name || user.full_name,
    `Đã thu hồi vĩnh viễn tài khoản đăng nhập ${user.email} của ${user.full_name}`
  );
  res.json({ ok: true });
});

// ---- QUẢN LÝ TÀI KHOẢN CLB ----
app.post('/api/admin/clubs', requireAdmin, async (req: AuthedRequest, res) => {
  const {
    clubName,
    ownerName,
    ownerPhone,
    city,
    expiresAt,
    status,
    monthlyFee,
    collectInitialPayment,
    months,
    packageId,
    packageName,
    maxStudents,
    billingCycle,
    packagePrice,
    years,
  } = req.body as {
    clubName: string;
    ownerName: string;
    ownerPhone: string;
    city: string;
    expiresAt: string;
    status: string;
    monthlyFee?: number;
    collectInitialPayment?: boolean;
    months?: number;
    packageId?: string;
    packageName?: string;
    maxStudents?: number;
    billingCycle?: 'year' | 'lifetime';
    packagePrice?: number;
    years?: number;
  };

  const id = `acc-${Date.now()}`;
  const slug = `clb-${Date.now().toString().slice(-6)}`;
  const ownerEmail = `owner.${slug}@clb-karate.vn`;
  const cycle: 'year' | 'lifetime' = billingCycle === 'lifetime' ? 'lifetime' : 'year';
  const safePkgPrice = Math.max(0, Number(packagePrice ?? monthlyFee) || 0);
  const safeYears = Math.max(1, Number(years) || 1);
  const safeMonths = cycle === 'lifetime' ? 0 : Math.max(1, Number(months) || safeYears * 12);
  const resolvedExp =
    cycle === 'lifetime'
      ? 'Vĩnh viễn'
      : expiresAt || addMonthsToVnDate(null, safeMonths);
  const defaultFeatures = {
    autoTuition: true,
    zaloReminder: true,
    smsFallback: false,
    beltExamModule: true,
    parentLink: true,
    publicClubPage: true,
  };

  await withTransaction(async (db) => {
    (await db.run(`
      INSERT INTO clubs (
        id, slug, club_name, tagline, owner_name, owner_phone, city, address, email, zalo_link,
        bank_bin, bank_name, bank_account_number, bank_account_holder, transfer_template,
        reminder_template, absence_notice_template, created_at, expires_at, status, features_json,
        monthly_fee, package_id, package_name, max_students, billing_cycle, package_price
      ) VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, '970436', 'Vietcombank', '', ?, 'HP {THANG} {MA_VS}', '', '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      id, slug, clubName.trim(), ownerName.trim(), ownerPhone.trim(), city || 'TP. Huế',
      `Địa chỉ ${city || 'TP. Huế'}`, ownerEmail, `zalo.me/${slug}`, ownerName.toUpperCase(),
      todayStr(), resolvedExp, status || 'trial', JSON.stringify(defaultFeatures),
      0, packageId || '', packageName || '', Number(maxStudents) || 0, cycle, safePkgPrice,
    ]));

    (await db.run(`
      INSERT INTO users (id, email, password_hash, full_name, role, club_id, created_at)
      VALUES (?, ?, ?, ?, 'club_owner', ?, ?)
    `, [`usr-${id}`, ownerEmail, hashPassword('Club@123'), ownerName.trim(), id, todayStr()]));

    // Khởi tạo hệ đai & mốc nhắc mặc định cho CLB mới
    const insBelt = `
      INSERT INTO belt_ranks (id, club_id, name, color_key, sort_order, min_sessions_required)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    for (const b of INITIAL_BELT_RANKS) {
      (await db.run(insBelt, [`${id}-${b.id}`, id, b.name, b.colorKey, b.order, b.minSessionsRequired]));
    }

    const insMilestone = `
      INSERT INTO reminder_milestones (id, club_id, day_of_month, title, description, channel, enabled)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    for (const m of INITIAL_REMINDER_MILESTONES) {
      (await db.run(insMilestone, [`${id}-${m.id}`, id, m.dayOfMonth, m.title, m.description, m.channel, m.enabled ? 1 : 0]));
    }

    if (collectInitialPayment && safePkgPrice > 0) {
      const amount = cycle === 'lifetime' ? safePkgPrice : safePkgPrice * safeYears;
      const pkgLabel = packageName ? `Gói ${packageName}` : 'Gói CLB';
      const cycleLabel = cycle === 'lifetime' ? 'Vĩnh viễn' : `${safeYears} năm, hạn ${resolvedExp}`;
      (await db.run(`
        INSERT INTO platform_payments (
          id, paid_at, billing_month, target_type, target_id, target_name,
          club_id, club_name, action_type, months, unit_price, amount,
          payment_method, note, recorded_by, package_id, package_name, billing_cycle
        ) VALUES (?, ?, ?, 'club', ?, ?, ?, ?, 'new_account', ?, ?, ?, 'Chuyển khoản', ?, ?, ?, ?, ?)
      `, [
        `pay-${Date.now()}`, nowStr(), currentMonthStr(), id, clubName.trim(), id, clubName.trim(),
        cycle === 'lifetime' ? 0 : safeYears * 12, safePkgPrice, amount,
        `Cấp tài khoản CLB mới (${pkgLabel} • ${cycleLabel})`, req.auth!.fullName,
        packageId || '', packageName || '', cycle,
      ]));
    }

    await writeAudit(
      req.auth!.fullName,
      'Tạo tài khoản CLB',
      clubName.trim(),
      `Tài khoản đăng nhập: ${ownerEmail} / mật khẩu tạm: Club@123 (${city})`
    );
res.status(201).json({ id, ownerEmail });
  
});
});

app.post('/api/admin/clubs/:id/renew', requireAdmin, async (req: AuthedRequest, res) => {
  const {
    months,
    years,
    amount,
    paymentMethod,
    note,
    packageId,
    packageName,
    maxStudents,
    billingCycle,
    packagePrice,
  } = req.body as {
    months?: number;
    years?: number;
    amount?: number;
    monthlyFee?: number;
    paymentMethod?: string;
    note?: string;
    packageId?: string;
    packageName?: string;
    maxStudents?: number;
    billingCycle?: 'year' | 'lifetime';
    packagePrice?: number;
  };
  const club = (await db.get(
    'SELECT id, club_name, expires_at, package_id, package_name, max_students, billing_cycle, package_price FROM clubs WHERE id = ?',
    [req.params.id]
  )) as {
    id: string;
    club_name: string;
    expires_at: string;
    package_id: string;
    package_name: string;
    max_students: number;
    billing_cycle: string;
    package_price: number;
  } | undefined;
  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy CLB.' });
    return;
  }

  const nextPkgId = packageId ?? club.package_id ?? '';
  const nextPkgName = packageName ?? club.package_name ?? '';
  const nextMaxStudents = maxStudents !== undefined ? Number(maxStudents) : Number(club.max_students || 0);
  const nextCycle: 'year' | 'lifetime' =
    (billingCycle ?? club.billing_cycle) === 'lifetime' ? 'lifetime' : 'year';
  const nextPkgPrice =
    packagePrice !== undefined ? Math.max(0, Number(packagePrice)) : Number(club.package_price || 0);
  const safeYears = Math.max(1, Number(years) || Math.round((Number(months) || 12) / 12) || 1);
  const safeMonths = nextCycle === 'lifetime' ? 0 : safeYears * 12;
  const totalAmount =
    amount !== undefined
      ? Math.max(0, Number(amount))
      : nextCycle === 'lifetime'
      ? nextPkgPrice
      : nextPkgPrice * safeYears;
  const nextExp =
    nextCycle === 'lifetime' ? 'Vĩnh viễn' : addMonthsToVnDate(club.expires_at, safeMonths);

  await withTransaction(async (db) => {
    (await db.run(`
      UPDATE clubs
      SET status = 'active', expires_at = ?, package_id = ?, package_name = ?, max_students = ?, billing_cycle = ?, package_price = ?
      WHERE id = ?
    `, [nextExp, nextPkgId, nextPkgName, nextMaxStudents, nextCycle, nextPkgPrice, club.id]));

    if (totalAmount > 0) {
      const pkgLabel = nextPkgName ? `Gói ${nextPkgName}` : 'Gói CLB';
      const cycleLabel = nextCycle === 'lifetime' ? 'Vĩnh viễn' : `${safeYears} năm (đến ${nextExp})`;
      (await db.run(`
        INSERT INTO platform_payments (
          id, paid_at, billing_month, target_type, target_id, target_name,
          club_id, club_name, action_type, months, unit_price, amount,
          payment_method, note, recorded_by, package_id, package_name, billing_cycle
        ) VALUES (?, ?, ?, 'club', ?, ?, ?, ?, 'renewal', ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        `pay-${Date.now()}`, nowStr(), currentMonthStr(), club.id, club.club_name, club.id, club.club_name,
        safeMonths, nextPkgPrice, totalAmount, paymentMethod || 'Chuyển khoản',
        (note || '').trim() || `Gia hạn / nâng cấp ${pkgLabel} • ${cycleLabel}`,
        req.auth!.fullName, nextPkgId, nextPkgName, nextCycle,
      ]));
    }

    await writeAudit(
      req.auth!.fullName,
      'Gia hạn CLB & Thu phí',
      club.club_name,
      `${nextPkgName || 'Gói CLB'} (${nextCycle === 'lifetime' ? 'Vĩnh viễn' : `${safeYears} năm`}) -> hạn mới ${nextExp} • Thu ${totalAmount.toLocaleString('vi-VN')}đ`
    );
res.json({ ok: true, expiresAt: nextExp, amount: totalAmount });
  
});
});

app.patch('/api/admin/clubs/:id/status', requireAdmin, async (req: AuthedRequest, res) => {
  const { status, expiresAt } = req.body as { status: string; expiresAt?: string };
  const club = (await db.get('SELECT club_name, expires_at FROM clubs WHERE id = ?', [req.params.id])) as { club_name: string; expires_at: string } | undefined;
  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy CLB.' });
    return;
  }
  const nextExp = expiresAt || club.expires_at;
  (await db.run('UPDATE clubs SET status = ?, expires_at = ? WHERE id = ?', [status, nextExp, req.params.id]));
  await writeAudit(
    req.auth!.fullName,
    expiresAt ? 'Gia hạn thủ công' : 'Đổi trạng thái tài khoản',
    club.club_name,
    `Trạng thái: ${status} • Hạn dùng: ${nextExp}`
  );
  res.json({ ok: true });
});

app.patch('/api/admin/clubs/:id/features', requireAdmin, async (req: AuthedRequest, res) => {
  const { featureKey } = req.body as { featureKey: string };
  const club = (await db.get('SELECT club_name, features_json FROM clubs WHERE id = ?', [req.params.id])) as { club_name: string; features_json: string } | undefined;
  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy CLB.' });
    return;
  }
  const features = JSON.parse(club.features_json) as Record<string, boolean>;
  features[featureKey] = !features[featureKey];
  (await db.run('UPDATE clubs SET features_json = ? WHERE id = ?', [JSON.stringify(features), req.params.id]));
  await writeAudit(
    req.auth!.fullName,
    features[featureKey] ? 'Bật tính năng' : 'Tắt tính năng',
    club.club_name,
    `Phân quyền "${featureKey}" -> ${features[featureKey] ? 'Bật' : 'Tắt'}`
  );
  res.json({ ok: true, features });
});

app.post('/api/admin/clubs/:id/reset-password', requireAdmin, async (req: AuthedRequest, res) => {
  const club = (await db.get('SELECT club_name, owner_phone FROM clubs WHERE id = ?', [req.params.id])) as { club_name: string; owner_phone: string } | undefined;
  if (!club) {
    res.status(404).json({ error: 'Không tìm thấy CLB.' });
    return;
  }
  const tempPassword = `Karate@${Math.floor(1000 + Math.random() * 9000)}`;
  (await db.run("UPDATE users SET password_hash = ? WHERE club_id = ? AND role = 'club_owner'", [hashPassword(tempPassword), req.params.id]));
  await writeAudit(
    req.auth!.fullName,
    'Đặt lại mật khẩu Chủ CLB',
    club.club_name,
    `Đã cấp mật khẩu tạm mới cho Chủ nhiệm CLB (${club.owner_phone})`
  );
  res.json({ ok: true, tempPassword });
});

// ---- DOANH THU NỀN TẢNG (Ghi nhận thu thủ công & Xóa phiếu nhập nhầm) ----
app.post('/api/admin/payments', requireAdmin, async (req: AuthedRequest, res) => {
  const {
    targetType,
    targetName,
    clubId,
    clubName,
    months,
    unitPrice,
    amount,
    paymentMethod,
    note,
    billingMonth,
    packageId,
    packageName,
    billingCycle,
  } = req.body as {
    targetType?: 'coach' | 'club';
    targetName?: string;
    clubId?: string;
    clubName?: string;
    months?: number;
    unitPrice?: number;
    amount?: number;
    paymentMethod?: string;
    note?: string;
    billingMonth?: string;
    packageId?: string;
    packageName?: string;
    billingCycle?: string;
  };
  if (!targetName?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập tên đối tượng nộp phí.' });
    return;
  }
  const safeAmount = Math.max(0, Number(amount) || 0);
  if (safeAmount <= 0) {
    res.status(400).json({ error: 'Số tiền phải lớn hơn 0.' });
    return;
  }
  const id = `pay-${Date.now()}`;
  const safeMonths = Math.max(0, Number(months) ?? 12);
  const safeUnit = Number(unitPrice) || safeAmount;
  (await db.run(`
    INSERT INTO platform_payments (
      id, paid_at, billing_month, target_type, target_id, target_name,
      club_id, club_name, action_type, months, unit_price, amount,
      payment_method, note, recorded_by, package_id, package_name, billing_cycle
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    id, nowStr(), billingMonth || currentMonthStr(), targetType || 'club', `manual-${Date.now()}`,
    targetName.trim(), clubId || null, (clubName || '').trim(), safeMonths, safeUnit, safeAmount,
    paymentMethod || 'Chuyển khoản', (note || '').trim(), req.auth!.fullName,
    packageId || '', packageName || '', billingCycle || 'year',
  ]));
  await writeAudit(
    req.auth!.fullName,
    'Ghi nhận doanh thu',
    clubName || targetName.trim(),
    `Thu ${safeAmount.toLocaleString('vi-VN')}đ (${targetType === 'club' ? 'CLB' : 'HLV'}: ${targetName.trim()})`
  );
  res.status(201).json({ id, ok: true });
});

app.delete('/api/admin/payments/:id', requireAdmin, async (req: AuthedRequest, res) => {
  const row = (await db.get('SELECT id, target_name, amount FROM platform_payments WHERE id = ?', [req.params.id])) as { id: string; target_name: string; amount: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy giao dịch.' });
    return;
  }
  (await db.run('DELETE FROM platform_payments WHERE id = ?', [row.id]));
  await writeAudit(
    req.auth!.fullName,
    'Xóa phiếu thu nền tảng',
    row.target_name,
    `Đã xóa giao dịch ${row.amount.toLocaleString('vi-VN')}đ`
  );
  res.json({ ok: true });
});

// ---- CẤU HÌNH HỆ THỐNG ----
app.put('/api/admin/system-config', requireAdmin, async (req: AuthedRequest, res) => {
  const body = req.body as Record<string, string>;
  const upsert = `
    INSERT INTO system_config (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `;
  for (const [k, v] of Object.entries(body)) {
    (await db.run(upsert, [k, String(v)]));
  }
  await writeAudit(req.auth!.fullName, 'Cập nhật cấu hình hệ thống', 'Toàn nền tảng', 'Lưu cấu hình Hotline, đơn giá, Zalo OA/ZNS, SMS và VietQR');
  res.json({ ok: true });
});

// ---- QUẢN LÝ LIÊN HỆ & TƯ VẤN ----
app.post('/api/admin/consultations', requireAdmin, async (req: AuthedRequest, res) => {
  const { contactName, clubName, phone, city, studentSize, channel, note } = req.body as {
    contactName?: string;
    clubName?: string;
    phone?: string;
    city?: string;
    studentSize?: string;
    channel?: string;
    note?: string;
  };
  if (!contactName?.trim() || !phone?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập tên người liên hệ và số điện thoại.' });
    return;
  }
  const id = `lead-${Date.now()}`;
  (await db.run(`
    INSERT INTO consultation_leads (id, created_at, contact_name, club_name, phone, city, student_size, status, note, channel)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Mới', ?, ?)
  `, [id, nowStr(), contactName.trim(), (clubName || 'Chưa cung cấp tên CLB').trim(), phone.trim(), (city || 'TP. Huế').trim(), studentSize || '40 – 80 võ sinh', (note || '').trim(), channel || 'Gọi Hotline 0336440523']));
  await writeAudit(req.auth!.fullName, 'Thêm liên hệ tư vấn', clubName || contactName.trim(), `SĐT: ${phone.trim()} (${channel || 'Hotline'})`);
  res.status(201).json({ id, ok: true });
});

app.patch('/api/admin/consultations/:id', requireAdmin, async (req: AuthedRequest, res) => {
  const { status, note } = req.body as { status?: string; note?: string };
  const lead = (await db.get('SELECT status, note FROM consultation_leads WHERE id = ?', [req.params.id])) as { status: string; note: string } | undefined;
  if (!lead) {
    res.status(404).json({ error: 'Không tìm thấy liên hệ.' });
    return;
  }
  (await db.run('UPDATE consultation_leads SET status = ?, note = ? WHERE id = ?', [status ?? lead.status, note !== undefined ? note : (lead.note || ''), req.params.id]));
  res.json({ ok: true });
});

app.delete('/api/admin/consultations/:id', requireAdmin, async (req: AuthedRequest, res) => {
  (await db.run('DELETE FROM consultation_leads WHERE id = ?', [req.params.id]));
  res.json({ ok: true });
});

const distDir = path.resolve(process.cwd(), 'dist');
const distIndexHtml = path.join(distDir, 'index.html');
if (fs.existsSync(distIndexHtml)) {
  app.use(
    express.static(distDir, {
      index: false,
      maxAge: '7d',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(distIndexHtml);
  });
}

async function startServer() {
  await bootstrapDatabase();
  const HOST = process.env.HOST || '0.0.0.0';
  app.listen(PORT, HOST, () => {
    console.log(`[K-SPORT CLB] Server chạy tại http://${HOST}:${PORT}`);
    console.log(`[K-SPORT CLB] Database: Supabase Postgres`);
    console.log(`[K-SPORT CLB] Static dist: ${fs.existsSync(distIndexHtml) ? 'ENABLED' : 'DEV-API-ONLY'}`);
    console.log(`[K-SPORT CLB] Zalo ZNS mode: ${getMessagingStatus().zaloMode} | SMS mode: ${getMessagingStatus().smsMode}`);
  });
}

startServer().catch((err) => {
  console.error('[K-SPORT CLB] Lỗi khởi động server:', err);
  process.exit(1);
});
