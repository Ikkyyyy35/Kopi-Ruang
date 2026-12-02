import { NextRequest, NextResponse } from 'next/server';
import { initAllStores, readUsers } from '@/lib/store';
import {
  createSessionToken,
  readBodySafe,
  sanitizeUser,
  setSessionCookie,
  verifyPassword,
} from '@/lib/auth';
import { errorMessage, normalizeEmail } from '@/lib/format';

export async function POST(req: NextRequest) {
  try {
    initAllStores();
    const body = await readBodySafe(req);
    const identifier = normalizeEmail(body.identifier || body.username || body.email);
    const password = String(body.password || '');

    if (!identifier || !password) {
      return NextResponse.json(
        { ok: false, message: 'Username atau email dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const users = readUsers();
    const user = users.find(
      (u) =>
        u.username.toLowerCase() === identifier ||
        Boolean(u.email && normalizeEmail(u.email) === identifier)
    );

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { ok: false, message: 'Username/email atau password salah.' },
        { status: 401 }
      );
    }

    if (user.active === false) {
      return NextResponse.json(
        { ok: false, message: 'Akun Anda sedang dinonaktifkan.' },
        { status: 403 }
      );
    }

    const token = createSessionToken(user);
    const res = NextResponse.json({
      ok: true,
      message: `Selamat datang kembali, ${user.name}!`,
      user: sanitizeUser(user),
    });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: errorMessage(err, 'Gagal memproses login.') },
      { status: 400 }
    );
  }
}
