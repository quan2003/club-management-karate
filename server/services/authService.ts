import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const AUTH_SECRET =
  process.env.AUTH_SECRET || 'karate-saas-dev-secret-change-in-production';

export interface AuthTokenPayload {
  userId: string;
  email: string;
  fullName: string;
  role: 'platform_admin' | 'club_owner' | 'coach';
  clubId: string | null;
  coachId: string | null;
  exp: number;
}

export interface AuthedRequest extends Request {
  auth?: AuthTokenPayload;
}

export function signAuthToken(payload: Omit<AuthTokenPayload, 'exp'>): string {
  const full: AuthTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 ngày
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8')
    ) as AuthTokenPayload;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Chưa đăng nhập hoặc thiếu token xác thực.' });
    return;
  }
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
    return;
  }
  req.auth = payload;
  next();
}

export function requireClubAccess(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (!req.auth) return;
    if (req.auth.role === 'platform_admin') {
      res.status(403).json({
        error: 'Tài khoản Admin nền tảng tách biệt với người dùng CLB. Vui lòng đăng nhập tài khoản CLB tại /login.',
      });
      return;
    }
    if (!req.auth.clubId) {
      res.status(403).json({ error: 'Tài khoản không gắn với CLB nào.' });
      return;
    }
    next();
  });
}

export function requireClubOwner(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  requireClubAccess(req, res, () => {
    if (!req.auth || req.auth.role !== 'club_owner') {
      res.status(403).json({
        error: 'Tài khoản Huấn luyện viên chỉ có quyền Điểm danh, không được truy cập chức năng quản trị/tài chính CLB.',
      });
      return;
    }
    next();
  });
}

export function requireAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  requireAuth(req, res, () => {
    if (!req.auth || req.auth.role !== 'platform_admin') {
      res.status(403).json({ error: 'Chỉ quản trị viên nền tảng mới có quyền truy cập.' });
      return;
    }
    next();
  });
}
