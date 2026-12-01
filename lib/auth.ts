import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import type { PublicUser, SessionPayload, UserRecord, UserRole } from '@/lib/types';

declare global {
  var __kopiRuangSessionSecret: string | undefined;
}

export const ALLOWED_ROLES: readonly UserRole[] = ['Pelanggan', 'Kasir', 'Admin'];
export const SESSION_COOKIE_NAME = 'kopi_ruang_session';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (!globalThis.__kopiRuangSessionSecret) {
    globalThis.__kopiRuangSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalThis.__kopiRuangSessionSecret;
}

export function hashPassword(
  password: string,
  salt: string = crypto.randomBytes(16).toString('hex')
): string {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = String(storedHash).split(':');
  if (!salt || !key) return false;
  const keyBuffer = Buffer.from(key, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

export function createSessionToken(user: Pick<PublicUser, 'id' | 'username' | 'name' | 'role'>): string {
  const payload: SessionPayload = {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, signature] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: UserRecord | PublicUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    phone: user.phone || '',
    email: user.email || '',
    active: user.active !== false,
    createdAt: user.createdAt,
  };
}

export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function setSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    maxAge: 0,
  });
}

export type GuardResult =
  | { session: SessionPayload; errorResponse?: undefined }
  | { session?: undefined; errorResponse: NextResponse };

export async function requireAdmin(): Promise<GuardResult> {
  const session = await getServerSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, message: 'Sesi berakhir. Silakan login kembali.' },
        { status: 401 }
      ),
    };
  }
  if (session.role !== 'Admin') {
    return {
      errorResponse: NextResponse.json(
        { ok: false, message: 'Akses ditolak. Khusus Administrator.' },
        { status: 403 }
      ),
    };
  }
  return { session };
}

export async function requireKasir(): Promise<GuardResult> {
  const session = await getServerSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, message: 'Sesi berakhir. Silakan login kembali.' },
        { status: 401 }
      ),
    };
  }
  if (session.role !== 'Kasir' && session.role !== 'Admin') {
    return {
      errorResponse: NextResponse.json(
        { ok: false, message: 'Akses ditolak. Khusus Kasir atau Admin.' },
        { status: 403 }
      ),
    };
  }
  return { session };
}

export async function requirePelanggan(): Promise<GuardResult> {
  const session = await getServerSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { ok: false, message: 'Sesi berakhir. Silakan login kembali.' },
        { status: 401 }
      ),
    };
  }
  return { session };
}

export async function readBodySafe(req: NextRequest | Request): Promise<Record<string, unknown>> {
  try {
    const parsed = (await req.json()) as unknown;
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    throw new Error('Format JSON tidak valid');
  }
}

export function isAllowedRole(role: unknown): role is UserRole {
  return typeof role === 'string' && (ALLOWED_ROLES as readonly string[]).includes(role);
}

export function roleHomePath(role: UserRole | string): string {
  if (role === 'Admin') return '/admin';
  if (role === 'Kasir') return '/kasir';
  if (role === 'Pelanggan') return '/pelanggan';
  return '/dashboard';
}
