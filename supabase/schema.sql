-- ============================================================================
-- K-SPORT CLB & Võ Đường (Supabase Postgres Schema)
-- Chạy file này trong Supabase SQL Editor hoặc để server tự khởi tạo khi boot
-- ============================================================================

CREATE TABLE IF NOT EXISTS clubs (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  club_name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL,
  owner_phone TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'TP. Huế',
  address TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  zalo_link TEXT NOT NULL DEFAULT '',
  bank_bin TEXT NOT NULL DEFAULT '970436',
  bank_name TEXT NOT NULL DEFAULT 'Vietcombank — CN Huế',
  bank_account_number TEXT NOT NULL DEFAULT '',
  bank_account_holder TEXT NOT NULL DEFAULT '',
  transfer_template TEXT NOT NULL DEFAULT 'HP {THANG} {MA_VS}',
  reminder_template TEXT NOT NULL DEFAULT '',
  absence_notice_template TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  features_json TEXT NOT NULL,
  monthly_fee INTEGER NOT NULL DEFAULT 0,
  package_id TEXT NOT NULL DEFAULT '',
  package_name TEXT NOT NULL DEFAULT '',
  max_students INTEGER NOT NULL DEFAULT 0,
  billing_cycle TEXT NOT NULL DEFAULT 'year',
  package_price INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL, -- 'platform_admin' | 'club_owner' | 'coach'
  club_id TEXT REFERENCES clubs(id) ON DELETE CASCADE,
  coach_id TEXT,
  account_status TEXT NOT NULL DEFAULT 'active',
  expires_at TEXT NOT NULL DEFAULT '31/03/2027',
  monthly_fee INTEGER NOT NULL DEFAULT 150000,
  last_login_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS belt_ranks (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color_key TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  min_sessions_required INTEGER NOT NULL DEFAULT 20
);

CREATE TABLE IF NOT EXISTS coaches (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rank TEXT NOT NULL,
  phone TEXT NOT NULL,
  role TEXT NOT NULL,
  birth_date TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  specialty TEXT NOT NULL DEFAULT 'Karate tổng hợp',
  certificate TEXT NOT NULL DEFAULT '',
  experience_years INTEGER NOT NULL DEFAULT 3,
  bio TEXT NOT NULL DEFAULT '',
  photo_data TEXT,
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  belt_range TEXT NOT NULL,
  coach_id TEXT NOT NULL,
  monthly_fixed_fee INTEGER NOT NULL,
  schedule_summary TEXT NOT NULL,
  court TEXT NOT NULL,
  max_capacity INTEGER NOT NULL DEFAULT 20
);

CREATE TABLE IF NOT EXISTS session_slots (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  court TEXT NOT NULL,
  coach_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  birth_year INTEGER NOT NULL,
  birth_date TEXT NOT NULL,
  gender TEXT NOT NULL,
  belt_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  parent_id TEXT NOT NULL,
  parent_name TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  medical_note TEXT NOT NULL DEFAULT 'Bình thường',
  authorized_pickup TEXT NOT NULL DEFAULT '',
  fee_status TEXT NOT NULL DEFAULT 'unpaid',
  sessions_this_month INTEGER NOT NULL DEFAULT 0,
  absences_this_month INTEGER NOT NULL DEFAULT 0,
  consecutive_absences INTEGER NOT NULL DEFAULT 0,
  total_sessions_in_belt INTEGER NOT NULL DEFAULT 0,
  parent_link_slug TEXT UNIQUE NOT NULL,
  photo_data TEXT
);

CREATE TABLE IF NOT EXISTS tuition_invoices (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  invoice_code TEXT NOT NULL,
  month TEXT NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id TEXT NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unpaid',
  paid_date TEXT,
  payment_method TEXT,
  reminder_stopped INTEGER NOT NULL DEFAULT 0,
  bank_tx_ref TEXT
);

CREATE TABLE IF NOT EXISTS invoice_line_items (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES tuition_invoices(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  category TEXT NOT NULL,
  amount INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  class_id TEXT NOT NULL,
  session_time TEXT NOT NULL,
  coach_id TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS attendance_entries (
  record_id TEXT NOT NULL REFERENCES attendance_records(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (record_id, student_id)
);

CREATE TABLE IF NOT EXISTS reminder_milestones (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  day_of_month INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  channel TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS reminder_logs (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  timestamp TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  cost_vnd INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL,
  provider_mode TEXT NOT NULL DEFAULT 'SANDBOX'
);

CREATE TABLE IF NOT EXISTS belt_exams (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  exam_date TEXT NOT NULL,
  target_belt_ids_json TEXT NOT NULL,
  target_belt_label TEXT NOT NULL,
  exam_fee INTEGER NOT NULL,
  min_sessions_required INTEGER NOT NULL,
  status TEXT NOT NULL,
  location TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS consultation_leads (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  club_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  student_size TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Mới',
  note TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'Form Website'
);

CREATE TABLE IF NOT EXISTS traffic_events (
  id SERIAL PRIMARY KEY,
  created_at TEXT NOT NULL,
  date_label TEXT NOT NULL,
  area TEXT NOT NULL,
  source TEXT NOT NULL,
  club_id TEXT,
  path TEXT NOT NULL DEFAULT '/',
  device TEXT NOT NULL DEFAULT 'Desktop'
);

CREATE TABLE IF NOT EXISTS bank_transactions (
  id TEXT PRIMARY KEY,
  received_at TEXT NOT NULL,
  club_id TEXT,
  invoice_id TEXT,
  bank_tx_ref TEXT UNIQUE NOT NULL,
  amount INTEGER NOT NULL,
  description TEXT NOT NULL,
  matched INTEGER NOT NULL DEFAULT 0,
  match_note TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS system_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target_club TEXT NOT NULL,
  detail TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS club_registrations (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  full_name TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  birth_year INTEGER NOT NULL,
  gender TEXT NOT NULL,
  belt_id TEXT NOT NULL,
  class_id TEXT NOT NULL,
  parent_name TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  medical_note TEXT NOT NULL DEFAULT 'Bình thường',
  authorized_pickup TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  photo_data TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_student_id TEXT,
  reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS coach_registrations (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  submitted_at TEXT NOT NULL,
  full_name TEXT NOT NULL,
  birth_date TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  rank TEXT NOT NULL,
  specialty TEXT NOT NULL DEFAULT 'Karate tổng hợp',
  certificate TEXT NOT NULL DEFAULT '',
  experience_years INTEGER NOT NULL DEFAULT 2,
  bio TEXT NOT NULL DEFAULT '',
  photo_data TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_coach_id TEXT,
  reviewed_at TEXT
);

CREATE TABLE IF NOT EXISTS belt_exam_candidates (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL REFERENCES belt_exams(id) ON DELETE CASCADE,
  club_id TEXT NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  current_belt_id TEXT NOT NULL,
  target_belt_id TEXT NOT NULL,
  eligibility TEXT NOT NULL DEFAULT 'eligible',
  exam_result TEXT NOT NULL DEFAULT 'pending',
  note TEXT NOT NULL DEFAULT '',
  UNIQUE(exam_id, student_id)
);

CREATE TABLE IF NOT EXISTS platform_payments (
  id TEXT PRIMARY KEY,
  paid_at TEXT NOT NULL,
  billing_month TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  target_name TEXT NOT NULL,
  club_id TEXT,
  club_name TEXT NOT NULL DEFAULT '',
  action_type TEXT NOT NULL DEFAULT 'renewal',
  months INTEGER NOT NULL DEFAULT 1,
  unit_price INTEGER NOT NULL DEFAULT 0,
  amount INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'Chuyển khoản',
  note TEXT NOT NULL DEFAULT '',
  recorded_by TEXT NOT NULL DEFAULT 'Admin Vận hành',
  package_id TEXT NOT NULL DEFAULT '',
  package_name TEXT NOT NULL DEFAULT '',
  billing_cycle TEXT NOT NULL DEFAULT ''
);

