import crypto from 'crypto';
import { NextResponse } from 'next/server';
import store from '@/lib/store';
import {
  ALLOWED_ROLES,
  hashPassword,
  readBodySafe,
  sanitizeUser,
} from '@/lib/auth';

export async function POST(req) {
  try {
    store.initAllStores();
    const body = await readBodySafe(req);
    const name = String(body.name || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const role = ALLOWED_ROLES.includes(body.role) ? body.role : 'Pelanggan';
    const password = String(body.password || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (name.length < 2) {
      return NextResponse.json(
        { ok: false, message: 'Nama lengkap minimal 2 karakter.' },
        { status: 400 }
      );
    }
    if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
      return NextResponse.json(
        {
          ok: false,
          message:
            'Username harus 3-24 karakter (huruf kecil, angka, titik, garis bawah, atau strip).',
        },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { ok: false, message: 'Password minimal 6 karakter.' },
        { status: 400 }
      );
    }
    if (password !== confirmPassword) {
      return NextResponse.json(
        { ok: false, message: 'Konfirmasi password tidak cocok.' },
        { status: 400 }
      );
    }

    const users = store.readUsers();
    if (users.some((u) => u.username.toLowerCase() === username)) {
      return NextResponse.json(
        {
          ok: false,
          message: 'Username sudah terdaftar. Silakan gunakan username lain.',
        },
        { status: 409 }
      );
    }

    const newUser = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      name,
      username,
      role,
      active: true,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    store.writeUsers(users);

    return NextResponse.json(
      {
        ok: true,
        message: `Akun @${newUser.username} (${newUser.role}) berhasil dibuat! Silakan masuk dengan akun Anda.`,
        user: sanitizeUser(newUser),
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err.message || 'Gagal mendaftar.' },
      { status: 400 }
    );
  }
}
