import { NextResponse } from 'next/server';
import store from '@/lib/store';
import {
  createSessionToken,
  readBodySafe,
  requirePelanggan,
  sanitizeUser,
  setSessionCookie,
} from '@/lib/auth';

export async function PUT(req) {
  const { session, errorResponse } = await requirePelanggan();
  if (errorResponse) return errorResponse;

  try {
    const body = await readBodySafe(req);
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim();

    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, message: 'Nama lengkap minimal 2 karakter.' },
        { status: 400 }
      );
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, message: 'Format email tidak valid.' },
        { status: 400 }
      );
    }

    const users = store.readUsers();
    const idx = users.findIndex((u) => u.id === session.id);
    if (idx === -1) {
      return NextResponse.json(
        { ok: false, message: 'Akun tidak ditemukan.' },
        { status: 404 }
      );
    }

    users[idx] = {
      ...users[idx],
      name,
      phone,
      email,
    };
    store.writeUsers(users);

    const token = createSessionToken(users[idx]);
    const res = NextResponse.json({
      ok: true,
      message: 'Profil berhasil diperbarui.',
      user: sanitizeUser(users[idx]),
    });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err.message || 'Gagal memperbarui profil.' },
      { status: 400 }
    );
  }
}
