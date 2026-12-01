import { NextResponse } from 'next/server';
import store from '@/lib/store';
import {
  createSessionToken,
  readBodySafe,
  sanitizeUser,
  setSessionCookie,
  verifyPassword,
} from '@/lib/auth';

export async function POST(req) {
  try {
    store.initAllStores();
    const body = await readBodySafe(req);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!username || !password) {
      return NextResponse.json(
        { ok: false, message: 'Username dan password wajib diisi.' },
        { status: 400 }
      );
    }

    const users = store.readUsers();
    const user = users.find((u) => u.username.toLowerCase() === username);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { ok: false, message: 'Username atau password salah.' },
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
      { ok: false, message: err.message || 'Gagal memproses login.' },
      { status: 400 }
    );
  }
}
