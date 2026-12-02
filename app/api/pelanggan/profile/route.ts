import { NextRequest, NextResponse } from 'next/server';
import { readUsers, writeUsers } from '@/lib/store';
import {
  createSessionToken,
  readBodySafe,
  requirePelanggan,
  sanitizeUser,
  setSessionCookie,
} from '@/lib/auth';
import { errorMessage, isValidEmail, normalizeEmail } from '@/lib/format';

export async function PUT(req: NextRequest) {
  const { session, errorResponse } = await requirePelanggan();
  if (errorResponse || !session) return errorResponse!;

  try {
    const body = await readBodySafe(req);
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = normalizeEmail(body.email);

    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, message: 'Nama lengkap minimal 2 karakter.' },
        { status: 400 }
      );
    }
    if (email && !isValidEmail(email)) {
      return NextResponse.json(
        { ok: false, message: 'Format email tidak valid.' },
        { status: 400 }
      );
    }

    const users = readUsers();
    const idx = users.findIndex((u) => u.id === session.id);
    if (idx === -1) {
      return NextResponse.json(
        { ok: false, message: 'Akun tidak ditemukan.' },
        { status: 404 }
      );
    }
    if (email && users.some((u) => u.id !== session.id && normalizeEmail(u.email) === email)) {
      return NextResponse.json(
        { ok: false, message: 'Email sudah digunakan oleh akun lain.' },
        { status: 409 }
      );
    }

    users[idx] = {
      ...users[idx],
      name,
      phone,
      email,
    };
    writeUsers(users);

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
      { ok: false, message: errorMessage(err, 'Gagal memperbarui profil.') },
      { status: 400 }
    );
  }
}
